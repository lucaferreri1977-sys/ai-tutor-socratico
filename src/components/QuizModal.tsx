'use client';

import React, { useState, useRef, useEffect } from 'react';
import { SubjectId, getSubjectMeta, StudentId, QuizQuestion, QuizAnswer, QuizTestRecord, ReinforcementRecapPoint } from '@/lib/types';
import { X, CheckCircle2, XCircle, Award, Sparkles, ArrowRight, RotateCcw, Loader2, ImagePlus, Trash2, Lightbulb, Trophy, Target, FileText, Paperclip } from 'lucide-react';
import { fireCelebrationConfetti } from '@/lib/confetti';
import { compressImage } from '@/lib/image-utils';
import { countPdfPages } from '@/lib/pdf-utils';
import { cleanTopicInput } from '@/lib/topic-utils';
import { parseQuizJson, shuffleQuizOptions } from '@/lib/quiz-parser';
import { QuizDiagramRenderer } from './QuizDiagramRenderer';
import {
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_MB,
  INLINE_PDF_THRESHOLD_BYTES,
  MAX_TOTAL_INLINE_BASE64_CHARS,
  formatFileSize,
  uploadFileToGemini,
} from '@/lib/gemini-upload';

interface QuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  subject: SubjectId;
  studentId: StudentId;
  studentName: string;
  authToken: string;
  onQuizCompleted?: (record: QuizTestRecord) => void;
}

interface AttachedFile {
  id: string;
  dataUrl: string;
  name: string;
  isPdf?: boolean;
  isCloud?: boolean;
  pageCount?: number | null;
}

export function QuizModal({
  isOpen,
  onClose,
  subject,
  studentId,
  studentName,
  authToken,
  onQuizCompleted,
}: QuizModalProps) {
  const [topicInput, setTopicInput] = useState('');
  const [questionCount, setQuestionCount] = useState<number>(20);
  const [images, setImages] = useState<AttachedFile[]>([]);
  const [isProcessingImages, setIsProcessingImages] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{ label: string; progress: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Quiz state
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [openAnswerText, setOpenAnswerText] = useState('');
  const [isGradingOpen, setIsGradingOpen] = useState(false);
  const [currentOpenGrade, setCurrentOpenGrade] = useState<{
    status: 'correct' | 'partial' | 'wrong';
    score: 1 | 0.5 | 0;
    feedback: string;
  } | null>(null);
  const [isAnswerConfirmed, setIsAnswerConfirmed] = useState(false);
  const [userAnswers, setUserAnswers] = useState<QuizAnswer[]>([]);
  const [quizFinished, setQuizFinished] = useState(false);
  const [finalGrade, setFinalGrade] = useState<number | null>(null);
  const [sessionSeenQuestions, setSessionSeenQuestions] = useState<string[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [usedHintQuestions, setUsedHintQuestions] = useState<Record<number, boolean>>({});

  // Reinforcement (Mastery Mode) state
  const [reinforcementStage, setReinforcementStage] = useState<'idle' | 'recap' | 'testing' | 'success' | 'partial'>('idle');
  const [reinforcementRecap, setReinforcementRecap] = useState<ReinforcementRecapPoint[]>([]);
  const [reinforcementQuestions, setReinforcementQuestions] = useState<QuizQuestion[]>([]);
  const [reinforcementCurrentIndex, setReinforcementCurrentIndex] = useState(0);
  const [reinforcementSelectedOption, setReinforcementSelectedOption] = useState<number | null>(null);
  const [reinforcementIsConfirmed, setReinforcementIsConfirmed] = useState(false);
  const [reinforcementAnswers, setReinforcementAnswers] = useState<QuizAnswer[]>([]);
  const [reinforcementShowHint, setReinforcementShowHint] = useState(false);
  const [reinforcementUsedHintMap, setReinforcementUsedHintMap] = useState<Record<number, boolean>>({});
  const [reinforcementAttempt, setReinforcementAttempt] = useState(1);
  const [isReinforcementLoading, setIsReinforcementLoading] = useState(false);
  const [savedQuizRecord, setSavedQuizRecord] = useState<QuizTestRecord | null>(null);

  const handleReset = () => {
    setQuestions([]);
    setCurrentQuestionIndex(0);
    setSelectedOption(null);
    setOpenAnswerText('');
    setIsGradingOpen(false);
    setCurrentOpenGrade(null);
    setIsAnswerConfirmed(false);
    setUserAnswers([]);
    setQuizFinished(false);
    setFinalGrade(null);
    setImages([]);
    setTopicInput('');
    setError(null);
    setShowHint(false);
    setUsedHintQuestions({});
    // Reset reinforcement
    setReinforcementStage('idle');
    setReinforcementRecap([]);
    setReinforcementQuestions([]);
    setReinforcementCurrentIndex(0);
    setReinforcementSelectedOption(null);
    setReinforcementIsConfirmed(false);
    setReinforcementAnswers([]);
    setReinforcementShowHint(false);
    setReinforcementUsedHintMap({});
    setReinforcementAttempt(1);
    setIsReinforcementLoading(false);
    setSavedQuizRecord(null);
  };

  const handleClose = () => {
    handleReset();
    onClose();
  };

  // Se cambia materia o studente, resetta immediatamente per evitare contaminazioni tra materie
  useEffect(() => {
    handleReset();
    setSessionSeenQuestions([]);
  }, [subject, studentId]);

  if (!isOpen) return null;

  const subjectMeta = getSubjectMeta(subject);
  const MAX_FILES = 20;

  const handleImageFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    if (images.length + files.length > MAX_FILES) {
      alert(`Puoi allegare al massimo ${MAX_FILES} file per verifica.`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setIsProcessingImages(true);
    setUploadStatus(null);
    setError(null);

    try {
      const newImages: AttachedFile[] = [];
      let currentTotalInlineBytes = images.reduce(
        (acc, img) => acc + (img.dataUrl.startsWith('data:') ? img.dataUrl.length : 0),
        0
      );

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.size > MAX_FILE_SIZE_BYTES) {
          alert(
            `Il file "${file.name}" (${formatFileSize(file.size)}) supera il limite massimo consentito di ${MAX_FILE_SIZE_MB} MB.`
          );
          continue;
        }

        const isImage = file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(file.name);
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

        if (isImage) {
          setUploadStatus({ label: `Ottimizzazione "${file.name}"...`, progress: 25 });
          const compressedDataUrl = await compressImage(file);
          if (
            compressedDataUrl.length <= 2 * 1024 * 1024 &&
            currentTotalInlineBytes + compressedDataUrl.length <= MAX_TOTAL_INLINE_BASE64_CHARS
          ) {
            currentTotalInlineBytes += compressedDataUrl.length;
            newImages.push({
              id: `${Date.now()}-${i}-${Math.random().toString(36).substring(5)}`,
              dataUrl: compressedDataUrl,
              name: file.name,
              isPdf: false,
            });
          } else {
            const cloudRef = await uploadFileToGemini(file, authToken, (pct) => {
              setUploadStatus({ label: `Caricamento "${file.name}" (${pct}%)...`, progress: pct });
            });
            newImages.push({
              id: `${Date.now()}-${i}-${Math.random().toString(36).substring(5)}`,
              dataUrl: cloudRef,
              name: file.name,
              isPdf: false,
              isCloud: true,
            });
          }
        } else if (isPdf) {
          const detectedPages = await countPdfPages(file);
          const estimatedBase64 = Math.ceil(file.size * 1.37);
          if (
            file.size <= INLINE_PDF_THRESHOLD_BYTES &&
            currentTotalInlineBytes + estimatedBase64 <= MAX_TOTAL_INLINE_BASE64_CHARS
          ) {
            setUploadStatus({ label: `Lettura "${file.name}"...`, progress: 50 });
            const dataUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result as string);
              reader.onerror = (err) => reject(err);
              reader.readAsDataURL(file);
            });
            currentTotalInlineBytes += dataUrl.length;
            newImages.push({
              id: `${Date.now()}-${i}-${Math.random().toString(36).substring(5)}`,
              dataUrl,
              name: file.name,
              isPdf: true,
              pageCount: detectedPages,
            });
          } else {
            // PDF fino a 50 MB: caricamento a blocchi su Google Gemini Files API
            const cloudRef = await uploadFileToGemini(file, authToken, (pct) => {
              setUploadStatus({
                label: `Caricamento "${file.name}" (${formatFileSize(file.size)}${detectedPages ? ` • ${detectedPages} pag.` : ''}): ${pct}%`,
                progress: pct,
              });
            });
            newImages.push({
              id: `${Date.now()}-${i}-${Math.random().toString(36).substring(5)}`,
              dataUrl: cloudRef,
              name: file.name,
              isPdf: true,
              isCloud: true,
              pageCount: detectedPages,
            });
          }
        }
      }
      setImages((prev) => {
        const combined = [...prev, ...newImages];
        return combined.slice(0, MAX_FILES);
      });
    } catch (e) {
      console.error('Error processing files:', e);
      setError(
        e instanceof Error
          ? e.message
          : 'Impossibile caricare alcuni file. Riprova con JPG, PNG o PDF.'
      );
    } finally {
      setIsProcessingImages(false);
      setUploadStatus(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveImage = (idToRemove: string) => {
    setImages((prev) => prev.filter((img) => img.id !== idToRemove));
  };

  const handleStartQuiz = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/quiz/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-auth': authToken,
          'x-family-pin': authToken,
        },
        body: JSON.stringify({
          subject,
          studentId,
          topic: cleanTopicInput(topicInput) || undefined,
          images: images.length > 0 ? images.map((img) => img.dataUrl) : undefined,
          questionCount,
          excludeQuestions: sessionSeenQuestions.length > 0 ? sessionSeenQuestions : undefined,
        }),
      });

      if (!res.ok) {
        if (res.status === 413) {
          throw new Error('I file o le foto allegate superano il limite consentito dal server. Riprova con file più leggeri o meno pagine.');
        }
        if (res.status === 504) {
          throw new Error('La richiesta ha impiegato troppo tempo (504 Gateway Timeout). Riprova!');
        }
        let serverErrorMsg = `Impossibile generare il quiz (${res.status})`;
        try {
          const rawErrText = await res.text();
          if (rawErrText) {
            try {
              const parsedErr = JSON.parse(rawErrText);
              if (parsedErr.error) serverErrorMsg = parsedErr.error;
            } catch {
              if (rawErrText.length < 250) serverErrorMsg = rawErrText;
            }
          }
        } catch {
          // ignore
        }
        throw new Error(serverErrorMsg);
      }

      if (!res.body) {
        throw new Error('Nessun flusso di risposta ricevuto dal server.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let rawText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        rawText += decoder.decode(value, { stream: true });
      }

      if (rawText.includes('⚠️')) {
        const match = rawText.match(/⚠️\s*([^\n]+)/);
        throw new Error(match ? match[1] : 'Errore durante la generazione del quiz.');
      }

      const parsed = parseQuizJson<{ topic?: string; questions: QuizQuestion[] }>(rawText);

      if (!parsed.questions || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
        throw new Error('Formato quiz non valido restituito dall\'AI. Riprova a cliccare su Avvia Verifica!');
      }

      const randomizedQuestions = shuffleQuizOptions(parsed.questions);
      const generatedQuestions = randomizedQuestions.length > questionCount
        ? randomizedQuestions.slice(0, questionCount)
        : randomizedQuestions;

      setQuestions(generatedQuestions);
      setSessionSeenQuestions((prev) =>
        Array.from(new Set([...prev, ...generatedQuestions.map((q) => q.question)]))
      );
      setCurrentQuestionIndex(0);
      setSelectedOption(null);
      setIsAnswerConfirmed(false);
      setUserAnswers([]);
      setQuizFinished(false);
      setFinalGrade(null);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Errore nella generazione del test');
    } finally {
      setLoading(false);
    }
  };

  const getTotalEarnedPoints = (answersList: QuizAnswer[]) =>
    answersList.reduce(
      (sum, a) => sum + (typeof a.pointsEarned === 'number' ? a.pointsEarned : a.isCorrect ? 1 : 0),
      0
    );

  const handleConfirmAnswer = async () => {
    const currentQ = questions[currentQuestionIndex];
    if (!currentQ) return;

    const isOpenQuestion = currentQ.type === 'open';

    let answerRecord: QuizAnswer;

    if (isOpenQuestion) {
      const trimmed = openAnswerText.trim();
      if (!trimmed || isGradingOpen) return;

      setIsGradingOpen(true);
      setError(null);
      try {
        const res = await fetch('/api/quiz/grade-open', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-auth': authToken,
            'x-family-pin': authToken,
          },
          body: JSON.stringify({
            subject,
            question: currentQ.question,
            expectedAnswer: currentQ.expectedAnswer || currentQ.explanation,
            explanation: currentQ.explanation,
            studentAnswer: trimmed,
          }),
        });

        let graded: { status: 'correct' | 'partial' | 'wrong'; score: 1 | 0.5 | 0; feedback: string };
        if (res.ok) {
          graded = await res.json();
        } else {
          graded = {
            status: 'partial',
            score: 0.5,
            feedback: 'Non è stato possibile valutare automaticamente la risposta in questo momento. Confrontala con la risposta modello qui sotto.',
          };
        }

        setCurrentOpenGrade(graded);
        answerRecord = {
          questionIndex: currentQuestionIndex,
          questionType: 'open',
          questionText: currentQ.question,
          selectedOption: -1,
          correctOption: -1,
          userAnswerText: trimmed,
          expectedAnswer: currentQ.expectedAnswer || currentQ.explanation,
          openStatus: graded.status,
          pointsEarned: graded.score,
          isCorrect: graded.status === 'correct',
          explanation: graded.feedback,
          usedHint: !!usedHintQuestions[currentQuestionIndex],
        };
      } catch (err) {
        console.error('Error grading open answer:', err);
        const fallbackGrade = {
          status: 'partial' as const,
          score: 0.5 as const,
          feedback: 'Errore di rete nella correzione automatica. Confronta la tua risposta con quella modello qui sotto.',
        };
        setCurrentOpenGrade(fallbackGrade);
        answerRecord = {
          questionIndex: currentQuestionIndex,
          questionType: 'open',
          questionText: currentQ.question,
          selectedOption: -1,
          correctOption: -1,
          userAnswerText: trimmed,
          expectedAnswer: currentQ.expectedAnswer || currentQ.explanation,
          openStatus: 'partial',
          pointsEarned: 0.5,
          isCorrect: false,
          explanation: fallbackGrade.feedback,
          usedHint: !!usedHintQuestions[currentQuestionIndex],
        };
      } finally {
        setIsGradingOpen(false);
      }
    } else {
      if (selectedOption === null) return;
      const isCorrect = selectedOption === currentQ.correctOptionIndex;

      answerRecord = {
        questionIndex: currentQuestionIndex,
        questionType: 'multiple_choice',
        questionText: currentQ.question,
        selectedOption,
        correctOption: currentQ.correctOptionIndex,
        pointsEarned: isCorrect ? 1 : 0,
        isCorrect,
        explanation: currentQ.explanation,
        usedHint: !!usedHintQuestions[currentQuestionIndex],
      };
    }

    const nextAnswers = [...userAnswers, answerRecord];
    setUserAnswers(nextAnswers);
    setIsAnswerConfirmed(true);

    // If last question, finish and save
    if (currentQuestionIndex === questions.length - 1) {
      const totalPoints = getTotalEarnedPoints(nextAnswers);
      const calculatedGrade = Math.round((totalPoints / questions.length) * 10);
      setFinalGrade(calculatedGrade);

      if (calculatedGrade >= 7) {
        fireCelebrationConfetti();
      }

      saveQuizResultToCloud(totalPoints, calculatedGrade, nextAnswers);
    }
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
      setSelectedOption(null);
      setOpenAnswerText('');
      setCurrentOpenGrade(null);
      setIsAnswerConfirmed(false);
      setShowHint(false);
    } else {
      setQuizFinished(true);
    }
  };

  const saveQuizResultToCloud = async (correctCount: number, grade: number, answers: QuizAnswer[]) => {
    try {
      let feedback = '';
      if (grade >= 9) feedback = 'Livello eccellente! Hai una padronanza eccezionale di questo argomento.';
      else if (grade >= 7) feedback = 'Ottimo lavoro! Concetti ben compresi con pochissime incertezze.';
      else if (grade >= 6) feedback = 'Sufficiente: buone basi, ma ripassiamo insieme i punti dove hai sbagliato.';
      else feedback = 'C\'è ancora da lavorare: torna nella stanza di studio e fai domande a Socrate per chiarire i dubbi!';

      const effectiveTopic = cleanTopicInput(topicInput)
        || (images.length > 0 ? `Verifica da ${images.length} foto libro` : `Programma generale di ${subjectMeta.name}`);

      const record: QuizTestRecord = {
        id: `quiz-${Date.now()}`,
        studentId,
        studentName,
        subject,
        subjectName: subjectMeta.name,
        topic: effectiveTopic,
        score: correctCount,
        maxScore: questions.length,
        grade,
        percentage: Math.round((correctCount / questions.length) * 100),
        answers,
        feedback,
        completedAt: new Date().toISOString(),
      };

      setSavedQuizRecord(record);

      // Notify parent state for instant real-time history update
      if (onQuizCompleted) {
        onQuizCompleted(record);
      }

      // Save to Firebase
      await fetch('/api/quiz', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-auth': authToken,
          'x-family-pin': authToken,
        },
        body: JSON.stringify(record),
      });
    } catch (e) {
      console.error('Failed to save quiz to Firebase:', e);
    }
  };

  const handleStartReinforcement = async (isRetry = false) => {
    const missedList = isRetry
      ? reinforcementAnswers
          .filter((a) => !a.isCorrect)
          .map((a) => {
            const origQ = reinforcementQuestions[a.questionIndex];
            return {
              questionText: a.questionText,
              selectedOptionText: origQ && a.selectedOption !== null && origQ.options[a.selectedOption] ? origQ.options[a.selectedOption] : undefined,
              correctOptionText: origQ && a.correctOption !== null && origQ.options[a.correctOption] ? origQ.options[a.correctOption] : undefined,
              explanation: a.explanation,
            };
          })
      : userAnswers
          .filter((a) => !a.isCorrect)
          .map((a) => {
            const origQ = questions[a.questionIndex];
            const selectedText =
              a.questionType === 'open'
                ? a.userAnswerText
                : origQ && a.selectedOption !== null && origQ.options[a.selectedOption]
                ? origQ.options[a.selectedOption]
                : undefined;
            const correctText =
              a.questionType === 'open'
                ? a.expectedAnswer || origQ?.expectedAnswer
                : origQ && a.correctOption !== null && origQ.options[a.correctOption]
                ? origQ.options[a.correctOption]
                : undefined;
            return {
              questionText: a.questionText,
              selectedOptionText: selectedText,
              correctOptionText: correctText,
              explanation: a.explanation,
            };
          });

    if (missedList.length === 0) return;

    setIsReinforcementLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/quiz/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-auth': authToken,
          'x-family-pin': authToken,
        },
        body: JSON.stringify({
          subject,
          studentId,
          topic: cleanTopicInput(topicInput) || undefined,
          mode: 'reinforcement',
          missedQuestions: missedList,
        }),
      });

      if (!res.ok) {
        if (res.status === 504) {
          throw new Error('La richiesta ha impiegato troppo tempo (504 Gateway Timeout). Riprova!');
        }
        let serverErrorMsg = `Impossibile generare la scheda di ripasso (${res.status})`;
        try {
          const rawErrText = await res.text();
          if (rawErrText) {
            try {
              const parsedErr = JSON.parse(rawErrText);
              if (parsedErr.error) serverErrorMsg = parsedErr.error;
            } catch {
              if (rawErrText.length < 250) serverErrorMsg = rawErrText;
            }
          }
        } catch {
          // ignore
        }
        throw new Error(serverErrorMsg);
      }

      if (!res.body) {
        throw new Error('Nessun flusso di risposta ricevuto dal server.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let rawText = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        rawText += decoder.decode(value, { stream: true });
      }

      if (rawText.includes('⚠️')) {
        const match = rawText.match(/⚠️\s*([^\n]+)/);
        throw new Error(match ? match[1] : 'Errore durante la generazione del ripasso.');
      }

      const parsed = parseQuizJson<{
        topic?: string;
        recapPoints?: ReinforcementRecapPoint[];
        questions: QuizQuestion[];
      }>(rawText);

      if (!parsed.questions || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
        throw new Error('Formato quiz di recupero non valido restituito dall\'AI');
      }

      const randomizedReinforcementQuestions = shuffleQuizOptions(parsed.questions);

      setReinforcementRecap(parsed.recapPoints || []);
      setReinforcementQuestions(randomizedReinforcementQuestions);
      setReinforcementStage('recap');
      setReinforcementAttempt((prev) => (isRetry ? prev + 1 : 1));
    } catch (err: unknown) {
      console.error('Error starting reinforcement:', err);
      setError(err instanceof Error ? err.message : 'Errore nella generazione del ripasso');
    } finally {
      setIsReinforcementLoading(false);
    }
  };

  const handleLaunchReinforcementTest = () => {
    setReinforcementStage('testing');
    setReinforcementCurrentIndex(0);
    setReinforcementSelectedOption(null);
    setReinforcementIsConfirmed(false);
    setReinforcementAnswers([]);
    setReinforcementShowHint(false);
    setReinforcementUsedHintMap({});
  };

  const handleConfirmReinforcementAnswer = () => {
    if (reinforcementSelectedOption === null) return;
    const currentQ = reinforcementQuestions[reinforcementCurrentIndex];
    const isCorrect = reinforcementSelectedOption === currentQ.correctOptionIndex;

    const answerRecord: QuizAnswer = {
      questionIndex: reinforcementCurrentIndex,
      questionText: currentQ.question,
      selectedOption: reinforcementSelectedOption,
      correctOption: currentQ.correctOptionIndex,
      isCorrect,
      explanation: currentQ.explanation,
      usedHint: !!reinforcementUsedHintMap[reinforcementCurrentIndex],
    };

    const nextAnswers = [...reinforcementAnswers, answerRecord];
    setReinforcementAnswers(nextAnswers);
    setReinforcementIsConfirmed(true);
  };

  const handleNextReinforcementQuestion = () => {
    if (reinforcementCurrentIndex < reinforcementQuestions.length - 1) {
      setReinforcementCurrentIndex((prev) => prev + 1);
      setReinforcementSelectedOption(null);
      setReinforcementIsConfirmed(false);
      setReinforcementShowHint(false);
    } else {
      // Completed all reinforcement questions
      const allCorrect = reinforcementAnswers.every((a) => a.isCorrect);
      if (allCorrect) {
        fireCelebrationConfetti();
        setReinforcementStage('success');
        if (savedQuizRecord) {
          const updatedRecord: QuizTestRecord = {
            ...savedQuizRecord,
            masteryCompleted: true,
            reinforcementScore: {
              recoveredCount: reinforcementAnswers.length,
              totalToRecover: reinforcementQuestions.length,
              completedAt: new Date().toISOString(),
            },
          };
          setSavedQuizRecord(updatedRecord);
          if (onQuizCompleted) onQuizCompleted(updatedRecord);

          fetch('/api/quiz', {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              'x-user-auth': authToken,
              'x-family-pin': authToken,
            },
            body: JSON.stringify({
              id: savedQuizRecord.id,
              masteryCompleted: true,
              reinforcementScore: updatedRecord.reinforcementScore,
            }),
          }).catch((e) => console.error('Error updating mastery in cloud:', e));
        }
      } else {
        setReinforcementStage('partial');
      }
    }
  };

  const currentQ = questions[currentQuestionIndex];
  const progressPercent = questions.length > 0 ? ((currentQuestionIndex + 1) / questions.length) * 100 : 0;
  const currentReinforcementQ = reinforcementQuestions[reinforcementCurrentIndex];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header - Dinamico in base alla fase di verifica o ripasso */}
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/40">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl select-none">{subjectMeta.emoji}</span>
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">
                {reinforcementStage === 'idle'
                  ? `Verifica di ${subjectMeta.name}`
                  : reinforcementStage === 'recap'
                  ? `Scheda di Ripasso: ${subjectMeta.name}`
                  : reinforcementStage === 'testing'
                  ? `Mini-Test di Rivincita: ${subjectMeta.name}`
                  : reinforcementStage === 'success'
                  ? `Obiettivo Raggiunto: 100% Padronanza!`
                  : `Verifica dei Progressi: ${subjectMeta.name}`}
              </h2>
              <p className="text-xs text-slate-500">
                {reinforcementStage === 'idle'
                  ? `${questionCount} domande a risposta multipla con voto in decimi per ${studentName}`
                  : reinforcementStage === 'recap'
                  ? `Micro-ripasso concettuale per ${studentName} prima del mini-test di rivincita`
                  : reinforcementStage === 'testing'
                  ? `Domanda ${reinforcementCurrentIndex + 1} di ${reinforcementQuestions.length} per superare gli errori`
                  : reinforcementStage === 'success'
                  ? `Tutte le lacune sono state colmate con successo!`
                  : `Hai fatto progressi, verifichiamo gli ultimi dettagli`}
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Chiudi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* STEP 1: Quiz setup screen (Argomento + Numero Domande + Caricamento Foto Libro) */}
          {reinforcementStage === 'idle' && questions.length === 0 && !loading && !isReinforcementLoading && (
            <div className="space-y-4">
              {/* Selezione Numero Domande */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Quante domande vuoi fare?
                </label>
                <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                  {[
                    { count: 20, label: 'Standard (14 chiuse + 6 aperte)' },
                    { count: 30, label: 'Approfondito (21 chiuse + 9 aperte)' },
                  ].map((opt) => (
                    <button
                      key={opt.count}
                      type="button"
                      onClick={() => setQuestionCount(opt.count)}
                      className={`py-2.5 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 border touch-manipulation ${
                        questionCount === opt.count
                          ? 'bg-sky-600 text-white border-sky-600 shadow-xs ring-2 ring-sky-500/20'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-300 dark:hover:border-sky-700'
                      }`}
                    >
                      <span className="text-base font-black">{opt.count}</span>
                      <span className="text-[11px] font-medium opacity-90">
                        {opt.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Argomento Opzionale */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Argomento o capitolo specifico (opzionale):
                </label>
                <input
                  type="text"
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  placeholder={`Es. ${
                    subject === 'matematica'
                      ? 'Equazioni, Teorema di Pitagora, frazioni...'
                      : subject === 'scienze'
                      ? 'Il sistema solare, fotosintesi, apparato circolatorio...'
                      : 'Capitolo o pagine da verificare'
                  }`}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-sky-500"
                />
                <p className="text-[11px] text-slate-400">
                  💡 Il numero di domande ({questionCount}) è fissato dai pulsanti in alto. Qui indica solo l&apos;argomento didattico (es. Teorema di Pitagora).
                </p>
              </div>

              {/* Sezione Caricamento Foto del Libro / Documenti PDF */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <span>Foto delle pagine del libro o documenti PDF (opzionale):</span>
                  </label>
                  {images.length > 0 && (
                    <span className="text-[11px] font-medium text-sky-600 dark:text-sky-400">
                      {images.length} {images.length === 1 ? 'allegato caricato' : 'allegati caricati'}
                    </span>
                  )}
                </div>

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => handleImageFiles(e.target.files)}
                  accept="image/*,application/pdf"
                  multiple
                  className="hidden"
                />

                {/* Previews Grid if files are uploaded */}
                {images.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between px-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-sky-700 dark:text-sky-300">
                        {images.length} / {MAX_FILES} file allegati (foto / PDF)
                      </span>
                      <button
                        type="button"
                        onClick={() => setImages([])}
                        className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer font-medium"
                      >
                        Rimuovi tutti
                      </button>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
                      {images.map((img, index) => {
                        const pdfNumber = images.slice(0, index + 1).filter((f) => f.isPdf).length;
                        const photoNumber = images.slice(0, index + 1).filter((f) => !f.isPdf).length;
                        return img.isPdf || img.isCloud || img.dataUrl.startsWith('data:application/pdf') || img.dataUrl.startsWith('gemini-file:') ? (
                          <div
                            key={img.id}
                            title={img.name}
                            className={`relative group aspect-3/4 rounded-xl overflow-hidden border-2 p-2 flex flex-col justify-between items-center text-center shadow-2xs ${
                              img.isPdf
                                ? 'border-emerald-400/70 bg-emerald-50/80 dark:bg-emerald-950/35'
                                : 'border-sky-400/60 bg-sky-50/80 dark:bg-sky-950/40'
                            }`}
                          >
                            <div className="flex flex-col items-center justify-center flex-1 w-full pt-1">
                              <FileText className={`w-7 h-7 mb-1 flex-shrink-0 ${img.isPdf ? 'text-emerald-600 dark:text-emerald-400' : 'text-sky-600 dark:text-sky-400'}`} />
                              <span className="text-[11px] font-extrabold text-slate-900 dark:text-white" title={img.name}>
                                {img.isPdf ? `PDF ${pdfNumber}` : `Foto ${photoNumber}`}
                              </span>
                              <span className="text-[9px] text-slate-500 dark:text-slate-400 truncate max-w-full px-0.5" title={img.name}>
                                {img.name}
                              </span>
                              <span className={`mt-1 px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                img.isPdf
                                  ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300'
                              }`}>
                                {img.isPdf
                                  ? `✓ ${img.pageCount ? `${img.pageCount} pag.` : 'PDF'}${img.isCloud ? ' • Pronto' : ''}`
                                  : '✓ Foto Cloud'}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(img.id)}
                              className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-xs opacity-90 hover:opacity-100 transition-opacity cursor-pointer"
                              title="Rimuovi documento"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <div
                            key={img.id}
                            title={img.name || `Foto ${photoNumber}`}
                            className="relative group aspect-3/4 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-black/5 dark:bg-white/5"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={img.dataUrl}
                              alt={`Foto ${photoNumber}`}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-1.5 text-center">
                              <span className="text-[10px] text-white font-medium">
                                Foto {photoNumber}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(img.id)}
                              className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-xs opacity-90 hover:opacity-100 transition-opacity cursor-pointer"
                              title="Rimuovi foto"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}

                      {/* Add More Button */}
                      {images.length < MAX_FILES && (
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isProcessingImages}
                          className="aspect-3/4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-sky-500 dark:hover:border-sky-400 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 flex flex-col items-center justify-center gap-1 text-slate-500 hover:text-sky-600 transition-all cursor-pointer"
                        >
                          <Paperclip className="w-5 h-5" />
                          <span className="text-[10px] font-semibold">+ Altro file</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Empty State Upload Trigger */}
                {images.length === 0 && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isProcessingImages}
                    className="w-full py-4 px-4 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-sky-500 dark:hover:border-sky-400 hover:bg-sky-50/40 dark:hover:bg-slate-800/60 transition-all flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer group"
                  >
                    <div className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <Paperclip className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Aggiungi foto o documenti PDF del libro / appunti (fino a 50 MB)
                    </span>
                    <span className="text-[11px] text-slate-400 max-w-xs">
                      Carica un file PDF o scatta foto alle pagine del libro: Socrate baserà le domande direttamente su quel testo e formule!
                    </span>
                  </button>
                )}

                {/* Upload / Processing Progress */}
                {isProcessingImages && (
                  <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 space-y-1.5 text-xs text-sky-700 dark:text-sky-300">
                    <div className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
                      <span className="font-medium truncate">
                        {uploadStatus?.label || 'Elaborazione file in corso...'}
                      </span>
                    </div>
                    {uploadStatus && uploadStatus.progress > 0 && (
                      <div className="w-full h-1.5 bg-sky-200/70 dark:bg-sky-900 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-sky-600 dark:bg-sky-400 transition-all duration-300"
                          style={{ width: `${Math.min(100, uploadStatus.progress)}%` }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
                  {error}
                </div>
              )}

              {/* Pulsante Unico di Avvio */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleStartQuiz}
                  disabled={isProcessingImages}
                  className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-sky-500/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  {images.length > 0
                    ? `Avvia Verifica da ${images.length} ${images.length === 1 ? 'allegato' : 'allegati'} (${questionCount} domande)`
                    : `Avvia Verifica (${questionCount} domande)`}
                </button>
              </div>
            </div>
          )}

          {/* LOADING STATE */}
          {reinforcementStage === 'idle' && loading && (
            <div className="text-center py-12 space-y-4">
              <Loader2 className="w-10 h-10 text-sky-600 animate-spin mx-auto" />
              <div className="space-y-1">
                <p className="font-bold text-sm text-slate-800 dark:text-slate-200">
                  {images.length > 0
                    ? 'Socrate sta leggendo i documenti/foto e preparando il test...'
                    : 'Socrate sta componendo il tuo test...'}
                </p>
                <p className="text-xs text-slate-500">
                  {images.length > 0
                    ? `Analisi del materiale didattico caricato e generazione di ${questionCount} domande per ${subjectMeta.name}`
                    : `Generazione di ${questionCount} domande didattiche per ${subjectMeta.name}`}
                </p>
              </div>
            </div>
          )}

          {/* STEP 2: ACTIVE QUESTION SCREEN */}
          {reinforcementStage === 'idle' && questions.length > 0 && !quizFinished && currentQ && (
            <div className="space-y-5 animate-in fade-in duration-200">
              {/* Progress bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                  <div className="flex items-center gap-2">
                    <span>Domanda {currentQuestionIndex + 1} di {questions.length}</span>
                    {currentQ.type === 'open' ? (
                      <span className="px-2 py-0.5 rounded-full bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800 text-[10px] font-bold">
                        ✍️ Risposta aperta
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-[10px] font-bold">
                        Scelta multipla
                      </span>
                    )}
                  </div>
                  <span>{Math.round(progressPercent)}% completato</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-sky-500 to-indigo-600 transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Question card */}
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-3">
                <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 leading-snug">
                  {currentQ.question}
                </h3>

                {currentQ.diagram && (
                  <QuizDiagramRenderer diagram={currentQ.diagram} authToken={authToken} />
                )}

                {/* Pulsante o Box Suggerimento Maieutico */}
                {!isAnswerConfirmed && (
                  <div className="pt-0.5">
                    {!showHint ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowHint(true);
                          setUsedHintQuestions((prev) => ({ ...prev, [currentQuestionIndex]: true }));
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-200/80 dark:border-amber-800/60 transition-all cursor-pointer shadow-2xs group"
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-amber-500 group-hover:scale-110 transition-transform" />
                        <span>Suggerimento</span>
                      </button>
                    ) : (
                      <div className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-950 dark:text-amber-100 text-xs animate-in fade-in duration-200 space-y-1">
                        <div className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                          <span>Suggerimento di Socrate:</span>
                        </div>
                        <p className="leading-relaxed opacity-95">
                          {currentQ.hint || 'Rileggi con attenzione il testo della domanda e prova a collegare i concetti chiave con le regole studiate.'}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Options (Multiple Choice) OR Open Text Area */}
              {currentQ.type === 'open' ? (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {subject === 'matematica'
                      ? 'Scrivi la regola/definizione a parole oppure il risultato numerico:'
                      : 'Scrivi qui la tua risposta con parole tue (1–2 frasi chiare):'}
                  </label>
                  <textarea
                    value={openAnswerText}
                    onChange={(e) => setOpenAnswerText(e.target.value)}
                    disabled={isAnswerConfirmed || isGradingOpen}
                    rows={3}
                    placeholder={
                      subject === 'matematica'
                        ? 'Es. 12 oppure enuncia la regola a parole...'
                        : 'Scrivi la tua risposta qui...'
                    }
                    className="w-full p-3.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-violet-500 disabled:opacity-75 resize-none leading-relaxed"
                  />
                </div>
              ) : (
                <div className="space-y-2.5">
                  {currentQ.options.map((option, idx) => {
                    const isSelected = selectedOption === idx;
                    const isCorrect = idx === currentQ.correctOptionIndex;
                    let optionStyle = 'border-slate-200/80 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-700 bg-white dark:bg-slate-900';

                    if (isAnswerConfirmed) {
                      if (isCorrect) {
                        optionStyle = 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200';
                      } else if (isSelected && !isCorrect) {
                        optionStyle = 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
                      } else {
                        optionStyle = 'opacity-40 border-slate-200 dark:border-slate-800';
                      }
                    } else if (isSelected) {
                      optionStyle = 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200 ring-2 ring-sky-500/20';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isAnswerConfirmed}
                        onClick={() => setSelectedOption(idx)}
                        className={`w-full p-3.5 rounded-2xl border text-left text-xs sm:text-sm font-medium transition-all flex items-center justify-between gap-3 cursor-pointer ${optionStyle}`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold text-xs flex items-center justify-center flex-shrink-0">
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span>{option}</span>
                        </div>

                        {isAnswerConfirmed && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        )}
                        {isAnswerConfirmed && isSelected && !isCorrect && (
                          <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Explanation after confirmation */}
              {isAnswerConfirmed && currentQ.type === 'open' && currentOpenGrade && (
                <div className={`p-4 rounded-2xl border text-xs sm:text-sm animate-in fade-in duration-200 space-y-2 ${
                  currentOpenGrade.status === 'correct'
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    : currentOpenGrade.status === 'partial'
                    ? 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                    : 'bg-rose-50/70 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                }`}>
                  <div className="font-bold flex items-center gap-1.5">
                    {currentOpenGrade.status === 'correct' ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Risposta esatta! (+1 punto)</span>
                      </>
                    ) : currentOpenGrade.status === 'partial' ? (
                      <>
                        <Lightbulb className="w-4 h-4 text-amber-600" />
                        <span>Quasi! Risposta parzialmente corretta (+0,5 punti)</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-600" />
                        <span>Risposta non corretta (0 punti)</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed opacity-95">{currentOpenGrade.feedback}</p>
                  {currentQ.expectedAnswer && (
                    <div className="pt-2 border-t border-current/15 text-xs">
                      <span className="font-bold">Risposta modello: </span>
                      <span className="opacity-90">{currentQ.expectedAnswer}</span>
                    </div>
                  )}
                </div>
              )}

              {isAnswerConfirmed && currentQ.type !== 'open' && (
                <div className={`p-4 rounded-2xl border text-xs sm:text-sm animate-in fade-in duration-200 space-y-1.5 ${
                  selectedOption === currentQ.correctOptionIndex
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    : 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                }`}>
                  <div className="font-bold flex items-center gap-1.5">
                    {selectedOption === currentQ.correctOptionIndex ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Risposta esatta! Ben fatto!</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-600" />
                        <span>Spiegazione didattica di Socrate:</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed opacity-90">{currentQ.explanation}</p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-2">
                {!isAnswerConfirmed ? (
                  <button
                    type="button"
                    disabled={
                      currentQ.type === 'open'
                        ? !openAnswerText.trim() || isGradingOpen
                        : selectedOption === null
                    }
                    onClick={handleConfirmAnswer}
                    className="w-full py-3 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    {isGradingOpen ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Socrate sta valutando la tua risposta...</span>
                      </>
                    ) : (
                      <span>Conferma Risposta</span>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>{currentQuestionIndex < questions.length - 1 ? 'Prossima Domanda' : 'Vedi Votazione Finale'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: FINAL SCORE & EVALUATION SCREEN */}
          {reinforcementStage === 'idle' && quizFinished && finalGrade !== null && (
            <div className="space-y-6 text-center animate-in zoom-in-95 duration-200 py-2">
              <div className="space-y-1">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-400 to-amber-600 text-white mx-auto flex items-center justify-center text-2xl shadow-lg shadow-amber-500/25">
                  <Award className="w-7 h-7" />
                </div>
                <h3 className="font-extrabold text-xl text-slate-900 dark:text-slate-100">
                  Verifica Completata!
                </h3>
                <p className="text-xs text-slate-500">
                  Risultato per {studentName} in <strong>{subjectMeta.name}</strong>
                </p>
              </div>

              {/* Big Grade Card */}
              <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-50 to-sky-50 dark:from-slate-800/80 dark:to-slate-800/40 border border-slate-200/80 dark:border-slate-700 shadow-xs max-w-sm mx-auto space-y-3">
                {/* Valutazione in Decimi */}
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400">
                    Valutazione Scolastica
                  </span>
                  <div className="flex items-center justify-center gap-2">
                    <span className="text-4xl font-black text-sky-600 dark:text-sky-400">
                      Voto {finalGrade}
                    </span>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                      su 10
                    </span>
                  </div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    {finalGrade >= 9
                      ? '🌟 Eccellente!'
                      : finalGrade >= 8
                      ? '👏 Ottimo Lavoro!'
                      : finalGrade >= 7
                      ? '👍 Buono'
                      : finalGrade >= 6
                      ? '👌 Sufficiente'
                      : '📚 Da ripassare'}
                  </div>
                </div>

                {/* Punteggio Totale vs Precisione */}
                <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-around text-center">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                      Punteggio Ottenuto
                    </span>
                    <span className="text-sm font-black text-slate-800 dark:text-slate-100">
                      {getTotalEarnedPoints(userAnswers)} su {questions.length} pt
                    </span>
                  </div>
                  <div className="w-px h-7 bg-slate-200 dark:bg-slate-700" />
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                      Precisione
                    </span>
                    <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                      {Math.round((getTotalEarnedPoints(userAnswers) / questions.length) * 100)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Question Summary Review */}
              <div className="text-left space-y-2 pt-1">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Riepilogo risposte:
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {userAnswers.map((ans, i) => (
                    <div
                      key={i}
                      className={`p-3 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                        ans.isCorrect
                          ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                          : ans.openStatus === 'partial'
                          ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                          : 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="font-semibold flex items-center gap-1.5 flex-wrap">
                          <span>{i + 1}. {ans.questionText}</span>
                          {ans.questionType === 'open' && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300">
                              Aperta
                            </span>
                          )}
                          {ans.usedHint && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-100/80 dark:bg-amber-950/60 px-1.5 py-0.5 rounded-md border border-amber-300/60 dark:border-amber-800/50 flex-shrink-0">
                              <Lightbulb className="w-2.5 h-2.5 text-amber-500" />
                              Con suggerimento
                            </span>
                          )}
                        </div>
                        {ans.questionType === 'open' && ans.userAnswerText && (
                          <p className="text-[11px] opacity-90">
                            <strong>La tua risposta:</strong> {ans.userAnswerText}
                          </p>
                        )}
                        <p className="text-[11px] opacity-80">{ans.explanation}</p>
                      </div>
                      {ans.isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                      ) : ans.openStatus === 'partial' ? (
                        <Lightbulb className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Action buttons */}
              <div className="pt-2 space-y-2.5">
                {userAnswers.some((a) => !a.isCorrect) && !savedQuizRecord?.masteryCompleted && (
                  <button
                    type="button"
                    disabled={isReinforcementLoading}
                    onClick={() => handleStartReinforcement(false)}
                    className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-indigo-600 hover:from-amber-600 hover:via-orange-600 hover:to-indigo-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-amber-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 group"
                  >
                    <Sparkles className="w-4 h-4 text-amber-200 group-hover:scale-110 transition-transform" />
                    <span>
                      Ripassa gli errori e punta al 10/10 ({userAnswers.filter((a) => !a.isCorrect).length}{' '}
                      {userAnswers.filter((a) => !a.isCorrect).length === 1 ? 'lacuna' : 'lacune'})
                    </span>
                  </button>
                )}

                {savedQuizRecord?.masteryCompleted && (
                  <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center justify-center gap-2">
                    <Trophy className="w-4 h-4 text-emerald-600" />
                    <span>Hai già completato il ripasso con padronanza al 100%!</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full py-3 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Avvia un&apos;altra verifica</span>
                </button>
              </div>
            </div>
          )}

          {/* REINFORCEMENT LOADING STATE */}
          {isReinforcementLoading && (
            <div className="text-center py-12 space-y-4">
              <Loader2 className="w-10 h-10 text-amber-500 animate-spin mx-auto" />
              <div className="space-y-1">
                <p className="font-bold text-sm text-slate-800 dark:text-slate-200">
                  Socrate sta preparando la scheda di ripasso mirata...
                </p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Analisi delle risposte errate, estrazione dei concetti chiave e composizione di nuove domande su misura.
                </p>
              </div>
            </div>
          )}

          {/* REINFORCEMENT VIEW 1: SCHEDA DI RIPASSO MIRATO */}
          {reinforcementStage === 'recap' && !isReinforcementLoading && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/20 border border-amber-200 dark:border-amber-800/60 flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs flex-shrink-0 mt-0.5">
                  <Lightbulb className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                    Scheda di Ripasso di Socrate
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Nessun problema per gli errori! Sbagliare è il modo migliore per imparare. Leggi con calma i concetti e le regole qui sotto prima di fare il mini-test di rivincita.
                  </p>
                </div>
              </div>

              {/* Cards dei punti da ripassare */}
              <div className="space-y-3">
                {reinforcementRecap.map((point, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200/90 dark:border-amber-900/50 shadow-2xs space-y-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 font-bold text-xs flex items-center justify-center flex-shrink-0">
                        {idx + 1}
                      </span>
                      <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                        {point.concept}
                      </h4>
                    </div>

                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {point.summary}
                    </p>

                    {point.tip && (
                      <div className="p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-800/40 text-amber-950 dark:text-amber-100 text-xs flex items-start gap-2">
                        <Lightbulb className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <span className="font-semibold text-amber-800 dark:text-amber-300">
                            Il trucco di Socrate:
                          </span>{' '}
                          <span className="opacity-95">{point.tip}</span>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="pt-2 space-y-2">
                <button
                  type="button"
                  onClick={handleLaunchReinforcementTest}
                  className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-sky-600 hover:from-emerald-700 hover:to-sky-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-emerald-500/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Target className="w-4 h-4" />
                  <span>
                    Inizia il Mini-Test di Rivincita ({reinforcementQuestions.length}{' '}
                    {reinforcementQuestions.length === 1 ? 'domanda' : 'domande'})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setReinforcementStage('idle')}
                  className="w-full py-2.5 px-4 rounded-xl text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-semibold text-xs transition-colors cursor-pointer text-center"
                >
                  Torna alla schermata del punteggio
                </button>
              </div>
            </div>
          )}

          {/* REINFORCEMENT VIEW 2: ACTIVE REINFORCEMENT QUESTION SCREEN */}
          {reinforcementStage === 'testing' && !isReinforcementLoading && currentReinforcementQ && (
            <div className="space-y-5 animate-in fade-in duration-200">
              {/* Progress bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                  <span className="flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-400">
                    <Target className="w-3.5 h-3.5" />
                    <span>Mini-Test di Rivincita &bull; Domanda {reinforcementCurrentIndex + 1} di {reinforcementQuestions.length}</span>
                  </span>
                  <span>{Math.round(((reinforcementCurrentIndex + 1) / reinforcementQuestions.length) * 100)}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all duration-300"
                    style={{ width: `${((reinforcementCurrentIndex + 1) / reinforcementQuestions.length) * 100}%` }}
                  />
                </div>
              </div>

              {/* Question card */}
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-3">
                <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 leading-snug">
                  {currentReinforcementQ.question}
                </h3>

                {currentReinforcementQ.diagram && (
                  <QuizDiagramRenderer
                    diagram={currentReinforcementQ.diagram}
                    authToken={authToken}
                  />
                )}

                {/* Suggerimento maieutico */}
                {!reinforcementIsConfirmed && (
                  <div className="pt-0.5">
                    {!reinforcementShowHint ? (
                      <button
                        type="button"
                        onClick={() => {
                          setReinforcementShowHint(true);
                          setReinforcementUsedHintMap((prev) => ({ ...prev, [reinforcementCurrentIndex]: true }));
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-200/80 dark:border-amber-800/60 transition-all cursor-pointer shadow-2xs group"
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-amber-500 group-hover:scale-110 transition-transform" />
                        <span>Suggerimento</span>
                      </button>
                    ) : (
                      <div className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-950 dark:text-amber-100 text-xs animate-in fade-in duration-200 space-y-1">
                        <div className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                          <span>Suggerimento di Socrate:</span>
                        </div>
                        <p className="leading-relaxed opacity-95">
                          {currentReinforcementQ.hint || 'Rivedi i concetti della scheda di ripasso e applicali passo dopo passo.'}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Options */}
              <div className="space-y-2.5">
                {currentReinforcementQ.options.map((option, idx) => {
                  const isSelected = reinforcementSelectedOption === idx;
                  const isCorrect = idx === currentReinforcementQ.correctOptionIndex;
                  let optionStyle = 'border-slate-200/80 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-700 bg-white dark:bg-slate-900';

                  if (reinforcementIsConfirmed) {
                    if (isCorrect) {
                      optionStyle = 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200';
                    } else if (isSelected && !isCorrect) {
                      optionStyle = 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
                    } else {
                      optionStyle = 'opacity-40 border-slate-200 dark:border-slate-800';
                    }
                  } else if (isSelected) {
                    optionStyle = 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 ring-2 ring-amber-500/20';
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={reinforcementIsConfirmed}
                      onClick={() => setReinforcementSelectedOption(idx)}
                      className={`w-full p-3.5 rounded-2xl border text-left text-xs sm:text-sm font-medium transition-all flex items-center justify-between gap-3 cursor-pointer ${optionStyle}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold text-xs flex items-center justify-center flex-shrink-0">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span>{option}</span>
                      </div>

                      {reinforcementIsConfirmed && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      )}
                      {reinforcementIsConfirmed && isSelected && !isCorrect && (
                        <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Explanation after confirmation */}
              {reinforcementIsConfirmed && (
                <div
                  className={`p-4 rounded-2xl border text-xs sm:text-sm animate-in fade-in duration-200 space-y-1.5 ${
                    reinforcementSelectedOption === currentReinforcementQ.correctOptionIndex
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                      : 'bg-rose-50/70 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    {reinforcementSelectedOption === currentReinforcementQ.correctOptionIndex ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Risposta esatta! Hai fatto tuo questo concetto!</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-600" />
                        <span>Socrate spiega:</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed opacity-90">{currentReinforcementQ.explanation}</p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-2">
                {!reinforcementIsConfirmed ? (
                  <button
                    type="button"
                    disabled={reinforcementSelectedOption === null}
                    onClick={handleConfirmReinforcementAnswer}
                    className="w-full py-3 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white font-bold text-xs sm:text-sm transition-colors cursor-pointer"
                  >
                    Conferma Risposta
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNextReinforcementQuestion}
                    className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-md shadow-emerald-500/20"
                  >
                    <span>
                      {reinforcementCurrentIndex < reinforcementQuestions.length - 1
                        ? 'Prossima Domanda'
                        : 'Vedi Risultato del Ripasso'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* REINFORCEMENT VIEW 3: 100% MASTERY SUCCESS CELEBRATION */}
          {reinforcementStage === 'success' && !isReinforcementLoading && (
            <div className="space-y-6 text-center animate-in zoom-in-95 duration-200 py-2">
              <div className="space-y-2">
                <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-amber-400 via-amber-500 to-emerald-500 text-white mx-auto flex items-center justify-center text-3xl shadow-xl shadow-amber-500/25">
                  <Trophy className="w-8 h-8" />
                </div>
                <h3 className="font-extrabold text-xl text-slate-900 dark:text-slate-100">
                  Obiettivo Raggiunto: 100% Padronanza!
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Grandissimo lavoro {studentName}! Hai risposto correttamente a tutte le domande del ripasso. Le lacune sono state completamente colmate!
                </p>
              </div>

              {/* Badge & Achievement Card */}
              <div className="p-5 rounded-3xl bg-gradient-to-br from-emerald-50 via-teal-50 to-sky-50 dark:from-emerald-950/30 dark:via-teal-950/20 dark:to-sky-950/30 border border-emerald-200 dark:border-emerald-800 shadow-xs max-w-sm mx-auto space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Verifica Recuperata con Successo!</span>
                </div>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                  10/10 Padronanza
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Tutti i concetti sono ora chiari e salvati nel tuo percorso didattico.
                </p>
              </div>

              {/* Summary of answered questions */}
              <div className="text-left space-y-2 pt-1 max-w-md mx-auto">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Domande di recupero superate:
                </div>
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {reinforcementAnswers.map((ans, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="truncate min-w-0 font-medium">
                        {i + 1}. {ans.questionText}
                      </div>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="pt-2 space-y-2.5">
                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full py-3 px-4 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-sky-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Avvia una nuova verifica</span>
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full py-2.5 px-4 rounded-xl text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-semibold text-xs transition-colors cursor-pointer text-center"
                >
                  Concludi e chiudi
                </button>
              </div>
            </div>
          )}

          {/* REINFORCEMENT VIEW 4: PARTIAL REINFORCEMENT RESULTS */}
          {reinforcementStage === 'partial' && !isReinforcementLoading && (
            <div className="space-y-5 text-center animate-in zoom-in-95 duration-200 py-2">
              <div className="space-y-1.5">
                <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center mx-auto text-2xl">
                  <Target className="w-7 h-7" />
                </div>
                <h3 className="font-extrabold text-lg text-slate-900 dark:text-slate-100">
                  Stai facendo ottimi progressi!
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Hai risposto correttamente a {reinforcementAnswers.filter((a) => a.isCorrect).length} su{' '}
                  {reinforcementQuestions.length} domande di recupero.
                </p>
              </div>

              {/* Question list review */}
              <div className="text-left space-y-2 pt-1 max-w-md mx-auto">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Esito del mini-test:
                </div>
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {reinforcementAnswers.map((ans, i) => (
                    <div
                      key={i}
                      className={`p-3 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                        ans.isCorrect
                          ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                          : 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="font-semibold truncate">
                          {i + 1}. {ans.questionText}
                        </div>
                        <p className="text-[11px] opacity-80">{ans.explanation}</p>
                      </div>
                      {ans.isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Action buttons with safety valve */}
              <div className="pt-2 space-y-2">
                {reinforcementAttempt < 2 ? (
                  <button
                    type="button"
                    onClick={() => handleStartReinforcement(true)}
                    className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-600 hover:to-indigo-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-amber-500/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>
                      Riprova il ripasso sulle ultime lacune (
                      {reinforcementAnswers.filter((a) => !a.isCorrect).length}{' '}
                      {reinforcementAnswers.filter((a) => !a.isCorrect).length === 1 ? 'concetto' : 'concetti'})
                    </span>
                  </button>
                ) : (
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <p className="font-bold text-slate-800 dark:text-slate-200">
                      💡 Consiglio didattico di Socrate:
                    </p>
                    <p>
                      Hai già affrontato 2 round di ripasso intenso. Fai una breve pausa oppure torna nella stanza di studio e fai domande a Socrate per chiarire i passaggi più complessi!
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Avvia una nuova verifica</span>
                </button>

                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full py-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-medium text-xs transition-colors cursor-pointer text-center"
                >
                  Chiudi e torna allo studio
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
