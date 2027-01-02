'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { SubjectId, getSubjectMeta, MIDDLE_SCHOOL_DEFAULT_SUBJECTS, StudentId, STUDENTS, ChatSessionSummary, AuthSession, QuizTestRecord } from '@/lib/types';
import { ChatHeader } from '@/components/ChatHeader';
import { ChatMessage, MessageData } from '@/components/ChatMessage';
import { ChatInput } from '@/components/ChatInput';
import { SubjectRoomsSidebar } from '@/components/SubjectRoomsSidebar';
import { InitialWelcomeScreen } from '@/components/InitialWelcomeScreen';
import { QuizModal } from '@/components/QuizModal';
import { TestHistoryModal } from '@/components/TestHistoryModal';
import { ParentDashboardView } from '@/components/ParentDashboardView';
import { AdminDashboardView } from '@/components/AdminDashboardView';
import { LoginScreen } from '@/components/LoginScreen';
import { SocrateLogo } from '@/components/SocrateLogo';
import { fireCelebrationConfetti, shouldCelebrate } from '@/lib/confetti';
import { AlertCircle } from 'lucide-react';

export default function Home() {
  const [currentUser, setCurrentUser] = useState<AuthSession | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  // Student State (Alessio vs Mattia)
  const [currentStudent, setCurrentStudent] = useState<StudentId>('alessio');

  // Fixed Subject Room (null initially to show the welcome prompt screen!)
  const [currentSubject, setCurrentSubject] = useState<SubjectId | null>(null);

  // Active Chat Session
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageData[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);

  // Sidebar state
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Modals
  const [isQuizModalOpen, setIsQuizModalOpen] = useState(false);
  const [isTestHistoryOpen, setIsTestHistoryOpen] = useState(false);
  const [selectedQuizForModal, setSelectedQuizForModal] = useState<QuizTestRecord | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  // Saved sessions and quizzes for active student
  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [quizzes, setQuizzes] = useState<QuizTestRecord[]>([]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isStreaming]);

  // Set initial sidebar state based on screen width on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsSidebarOpen(window.innerWidth >= 1024);
    }
  }, []);

  // Check saved session on mount
  useEffect(() => {
    try {
      const savedAuth = localStorage.getItem('socrate_auth_session');
      if (savedAuth) {
        const parsed = JSON.parse(savedAuth) as AuthSession;
        if (parsed && parsed.role && parsed.token) {
          setCurrentUser(parsed);
          if (parsed.studentId) {
            setCurrentStudent(parsed.studentId);
          } else if (parsed.role === 'alessio' || parsed.role === 'mattia') {
            setCurrentStudent(parsed.role);
          }
        }
      }
    } catch {
      // LocalStorage fallback
    } finally {
      setIsCheckingAuth(false);
    }
  }, []);

  // Fetch student sessions from Firestore
  const fetchStudentSessions = useCallback(async (student: StudentId, token: string) => {
    try {
      const res = await fetch(`/api/sessions?studentId=${student}`, {
        headers: { 'x-user-auth': token, 'x-family-pin': token },
      });
      const data = await res.json();
      if (res.ok && data.sessions) {
        setSessions(data.sessions);
      }
    } catch (e) {
      console.error('Error fetching sessions:', e);
    }
  }, []);

  // Fetch student quizzes from Firestore
  const fetchStudentQuizzes = useCallback(async (student: StudentId, token: string) => {
    try {
      const res = await fetch(`/api/quiz?studentId=${student}`, {
        headers: { 'x-user-auth': token, 'x-family-pin': token },
      });
      const data = await res.json();
      if (res.ok && data.quizzes) {
        setQuizzes(data.quizzes);
      }
    } catch (e) {
      console.error('Error fetching quizzes:', e);
    }
  }, []);

  useEffect(() => {
    if (currentUser && currentUser.role !== 'admin' && currentUser.role !== 'parent') {
      fetchStudentSessions(currentStudent, currentUser.token);
      fetchStudentQuizzes(currentStudent, currentUser.token);
    }
  }, [currentUser, currentStudent, fetchStudentSessions, fetchStudentQuizzes]);

  // Login handler
  const handleLoginSuccess = (session: AuthSession) => {
    setSessionNotice(null);
    setCurrentUser(session);
    if (session.studentId) {
      setCurrentStudent(session.studentId);
    } else if (session.role === 'alessio' || session.role === 'mattia') {
      setCurrentStudent(session.role);
    }
  };

  // Logout / Switch User (accetta solo stringhe come notice, ignorando eventuali SyntheticEvent da onClick)
  const handleLogout = useCallback((notice?: unknown) => {
    try {
      localStorage.removeItem('socrate_auth_session');
    } catch {}
    const safeNotice = typeof notice === 'string' && notice.trim() ? notice : null;
    setSessionNotice(safeNotice);
    setCurrentUser(null);
    setCurrentSubject(null);
    setCurrentSessionId(null);
    setMessages([]);
    setSessions([]);
    setQuizzes([]);
    setIsTestHistoryOpen(false);
    setIsQuizModalOpen(false);
  }, []);

  // Controllo singola sessione attiva: se lo stesso utente accede da un altro dispositivo, scollega questo
  useEffect(() => {
    if (!currentUser?.token) return;
    let cancelled = false;

    const checkSession = async () => {
      try {
        const res = await fetch('/api/auth/session', {
          headers: { 'x-user-auth': currentUser.token },
        });
        if (cancelled) return;
        if (res.ok) {
          try {
            const data = await res.json();
            if (Array.isArray(data?.subjects) && data.subjects.length > 0) {
              setCurrentUser((prev) => {
                if (!prev) return prev;
                const prevKey = (prev.subjects || []).join('|');
                const nextKey = data.subjects.join('|');
                if (prevKey === nextKey && prev.gradeLabel === data.gradeLabel) return prev;
                const nextUser = {
                  ...prev,
                  subjects: data.subjects,
                  schoolLevel: data.schoolLevel || prev.schoolLevel,
                  gradeLabel: data.gradeLabel || prev.gradeLabel,
                };
                try {
                  localStorage.setItem('socrate_auth_session', JSON.stringify(nextUser));
                } catch {}
                return nextUser;
              });
            }
          } catch {}
          return;
        }
        if (res.status === 401) {
          let msg = 'Sessione scaduta. Effettua nuovamente il login.';
          try {
            const data = await res.json();
            if (data?.code === 'SESSION_REPLACED') {
              msg =
                'Sei stato disconnesso perché questo account ha effettuato l’accesso da un altro dispositivo. È consentita una sola sessione attiva per utente.';
            } else if (data?.error) {
              msg = data.error;
            }
          } catch {}
          handleLogout(msg);
        }
      } catch {
        // Ignora errori temporanei di rete
      }
    };

    checkSession();
    const interval = setInterval(checkSession, 25000);
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        checkSession();
      }
    };
    window.addEventListener('focus', checkSession);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener('focus', checkSession);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [currentUser?.token, handleLogout]);

  // Switch student
  const handleSelectStudent = (studentId: StudentId) => {
    if (studentId === currentStudent) return;
    setCurrentStudent(studentId);
    setCurrentSubject(null);
    setCurrentSessionId(null);
    setMessages([]);
    setApiError(null);
  };

  // Select Subject Room
  const handleSelectSubject = (subjectId: SubjectId) => {
    setCurrentSubject(subjectId);
    setCurrentSessionId(null);
    setMessages([]);
    setApiError(null);
    setIsQuizModalOpen(false);
  };

  // Reset / New Chat in current room
  const handleNewSession = () => {
    setCurrentSessionId(null);
    setMessages([]);
    setApiError(null);
  };

  // Load a session from history
  const handleLoadSession = async (sessionId: string) => {
    if (!currentUser) return;
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        headers: { 'x-user-auth': currentUser.token, 'x-family-pin': currentUser.token },
      });
      const data = await res.json();
      if (res.ok && data.session) {
        setCurrentSessionId(data.session.id);
        if (data.session.subject) {
          setCurrentSubject(data.session.subject as SubjectId);
        }
        setMessages(data.session.messages || []);
      }
    } catch (e) {
      console.error('Failed to load session:', e);
    }
  };

  // Real-time quiz completion callback
  const handleQuizCompleted = (newRecord: QuizTestRecord) => {
    setQuizzes((prev) => [newRecord, ...prev]);
  };

  // Save session to Firebase Firestore
  const saveSessionToCloud = async (sessionIdToSave: string, updatedMessages: MessageData[]) => {
    if (!currentUser || updatedMessages.length === 0 || !currentSubject) return;
    try {
      const studentDisplayName = currentUser.name || STUDENTS[currentStudent]?.name || currentStudent;
      await fetch('/api/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-auth': currentUser.token,
          'x-family-pin': currentUser.token,
        },
        body: JSON.stringify({
          id: sessionIdToSave,
          studentId: currentStudent,
          studentName: studentDisplayName,
          subject: currentSubject,
          messages: updatedMessages,
        }),
      });

      fetchStudentSessions(currentStudent, currentUser.token);
    } catch (e) {
      console.error('Failed to persist session to Firebase:', e);
    }
  };

  // Send message
  const handleSendMessage = async (
    text: string,
    fileOrFiles?: string | string[],
    fileNames?: string[]
  ) => {
    const files: string[] = Array.isArray(fileOrFiles)
      ? fileOrFiles
      : (fileOrFiles ? [fileOrFiles] : []);

    if ((!text.trim() && files.length === 0) || isStreaming || !currentUser || !currentSubject) return;

    setApiError(null);

    const now = new Date();
    const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const activeStudentProfile = STUDENTS[currentStudent] || {
      id: currentStudent,
      name: currentUser.name,
      avatar: currentUser.avatar || '🎓',
      schoolLevel: currentUser.schoolLevel || 'media',
      grade: currentUser.gradeLabel || 'Scuola Media',
      themeColor: 'sky',
      welcomeMessage: '',
      subjects: currentUser.subjects || MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
    };

    const userMessage: MessageData = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      imageUrl: files[0],
      imageUrls: files,
      fileNames: fileNames,
      timestamp: timeString,
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setIsStreaming(true);

    // Placeholder assistant message
    const assistantId = `assistant-${Date.now()}`;
    const assistantPlaceholder: MessageData = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: timeString,
    };

    setMessages([...newMessages, assistantPlaceholder]);

    // Ensure session ID exists
    const activeSessionId = currentSessionId || `session-${Date.now()}`;
    if (!currentSessionId) {
      setCurrentSessionId(activeSessionId);
    }

    try {
      // Mantieni gli allegati (foto e PDF) solo per il messaggio più recente che li contiene,
      // azzerando il payload nei messaggi precedenti per evitare accumuli di peso e 413
      const lastIndexWithAttachments = newMessages.reduce(
        (acc, m, idx) => ((m.imageUrls && m.imageUrls.length > 0) || m.imageUrl ? idx : acc),
        -1
      );

      const payloadMessages = newMessages.map((m, idx) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        imageUrl: idx === lastIndexWithAttachments ? m.imageUrl : undefined,
        imageUrls: idx === lastIndexWithAttachments ? m.imageUrls : undefined,
        fileNames: idx === lastIndexWithAttachments ? m.fileNames : undefined,
      }));

      const DONE_SENTINEL = '\u2063\u2063\u2063';
      const MAX_AUTO_CONTINUATIONS = 4;

      const stripSentinelForDisplay = (raw: string) =>
        raw
          .replace(/[\u2060\u2063]+/g, '')
          .replace(/\n?<!--SOCRATE_DONE-->/g, '')
          .replace(/\n?<!--SOCRATE_D[A-Z_>-]*$/, '');

      let accumulatedText = '';
      let isStreamComplete = false;
      let continuationCount = 0;
      let emptyRetryDone = false;

      while (!isStreamComplete && continuationCount <= MAX_AUTO_CONTINUATIONS) {
        const requestMessages =
          continuationCount === 0
            ? payloadMessages
            : [
                ...payloadMessages,
                {
                  id: `${assistantId}-part-${continuationCount}`,
                  role: 'assistant' as const,
                  content: accumulatedText,
                },
                {
                  id: `continue-${Date.now()}-${continuationCount}`,
                  role: 'user' as const,
                  content:
                    'La risposta precedente si è interrotta a metà per timeout del server. Continua ESATTAMENTE dalla parola in cui ti sei fermato (senza ripetere saluti, titoli o parti già scritte) e completa tutto il resto del riassunto/schema fino all\'ultima pagina.',
                },
              ];

        let response: Response | null = null;
        for (let attempt = 0; attempt < 2; attempt++) {
          response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-user-auth': currentUser.token,
              'x-family-pin': currentUser.token,
            },
            body: JSON.stringify({
              messages: requestMessages,
              subject: currentSubject,
              studentName: activeStudentProfile.name,
            }),
          });
          // Ritenta 1 volta automaticamente in caso di 502/503/504 transitorio prima dell'inizio stream
          if (attempt === 0 && (response.status === 502 || response.status === 503 || response.status === 504)) {
            await new Promise((r) => setTimeout(r, 1200));
            continue;
          }
          break;
        }
        if (!response) {
          throw new Error('Nessuna risposta ricevuta dal server.');
        }

        if (!response.ok) {
          if (continuationCount > 0 && accumulatedText.trim()) {
            // Se eravamo in una continuazione, mantieni almeno quanto già generato
            break;
          }
          if (response.status === 413) {
            throw new Error('I file o le foto allegate superano il limite di peso consentito dal server. Riprova con file più leggeri o meno pagine.');
          }
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || `Errore del server (${response.status})`);
        }

        if (!response.body) {
          if (continuationCount > 0 && accumulatedText.trim()) break;
          throw new Error('Nessun flusso di risposta ricevuto dal server.');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let segmentRaw = '';

        // Se è una continuazione e l'ultimo carattere non è spazio/a capo, aggiungi uno spazio pulito se serve
        const prefixText = accumulatedText;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          segmentRaw += chunk;

          const mergedVisible = stripSentinelForDisplay(prefixText + segmentRaw);
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantId ? { ...msg, content: mergedVisible } : msg
            )
          );
        }

        const hasDoneMarker = segmentRaw.includes(DONE_SENTINEL) || segmentRaw.includes('<!--SOCRATE_DONE-->');
        const cleanedSegment = segmentRaw.replace(/[\u2060\u2063]+/g, '').replace(/\n?<!--SOCRATE_DONE-->/g, '');
        accumulatedText = prefixText + cleanedSegment;

        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantId ? { ...msg, content: accumulatedText } : msg
          )
        );

        // Se il primo tentativo si è chiuso con 0 testo (es. interruzione di rete/timeout su PDF grande),
        // ritenta automaticamente 1 volta prima di segnalare errore.
        if (continuationCount === 0 && !cleanedSegment.trim() && !emptyRetryDone) {
          emptyRetryDone = true;
          await new Promise((r) => setTimeout(r, 1200));
          continue;
        }

        // Concludi se il server ha confermato la fine, se c'è un avviso ⚠️ o se non è arrivato nuovo testo
        if (hasDoneMarker || cleanedSegment.includes('⚠️') || !cleanedSegment.trim()) {
          isStreamComplete = true;
        } else {
          continuationCount++;
        }
      }

      // Se lo stream si è chiuso senza generare alcun testo
      if (!accumulatedText.trim()) {
        throw new Error(
          'La connessione si è interrotta prima di ricevere la risposta (può succedere con PDF molto pesanti). Riprova tra un attimo!'
        );
      }

      // Se la risposta contiene una segnalazione di crediti esauriti
      if (accumulatedText.includes('⚠️ I crediti') || accumulatedText.includes('prepayment credits')) {
        setApiError('Attenzione: i crediti dell\'API Google Gemini sono esauriti. Ricarica il credito su Google AI Studio per continuare.');
      }

      const completedMessages: MessageData[] = [
        ...newMessages,
        {
          id: assistantId,
          role: 'assistant',
          content: accumulatedText,
          timestamp: timeString,
        },
      ];

      // Save to Firebase Firestore in real-time
      saveSessionToCloud(activeSessionId, completedMessages);

      // Trigger celebration if student succeeded
      if (shouldCelebrate(accumulatedText)) {
        fireCelebrationConfetti();
      }
    } catch (err: unknown) {
      console.error('Chat error:', err);
      const errMsg = err instanceof Error ? err.message : 'Errore di connessione.';
      setApiError(errMsg);
      // Rimuovi il messaggio di Socrate solo se è vuoto per non lasciare righe mute
      setMessages((prev) => prev.filter((msg) => msg.id !== assistantId || msg.content.trim() !== ''));
    } finally {
      setIsStreaming(false);
    }
  };

  // Auth checking loader
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <SocrateLogo className="w-14 h-14 rounded-2xl animate-pulse" />
      </div>
    );
  }

  // If not logged in, show LoginScreen
  if (!currentUser) {
    return <LoginScreen onLoginSuccess={handleLoginSuccess} initialNotice={sessionNotice} />;
  }

  // Se l'utente autenticato è l'Admin, mostra il Pannello di Amministrazione completo
  if (currentUser.role === 'admin') {
    return (
      <AdminDashboardView
        currentUser={currentUser}
        onLogout={handleLogout}
      />
    );
  }

  // Se l'utente autenticato è il Genitore, mostra ESCLUSIVAMENTE la pagina statistiche dedicata ai genitori
  if (currentUser.role === 'parent') {
    return (
      <ParentDashboardView
        currentUser={currentUser}
        onLogout={handleLogout}
      />
    );
  }

  const activeStudentProfile = STUDENTS[currentStudent] || {
    id: currentStudent,
    name: currentUser.name,
    avatar: currentUser.avatar || '🎓',
    schoolLevel: currentUser.schoolLevel || 'media',
    grade: currentUser.gradeLabel || 'Scuola Media',
    themeColor: 'sky',
    welcomeMessage: `Ciao ${currentUser.name}!`,
    subjects: currentUser.subjects || MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
  };
  const allowedSubjects =
    currentUser.subjects && currentUser.subjects.length > 0
      ? currentUser.subjects
      : activeStudentProfile.subjects;
  const activeSubjectMeta = currentSubject ? getSubjectMeta(currentSubject) : null;
  const studentQuizzes = quizzes.filter((q) => q.studentId === currentStudent);

  return (
    <div className="flex h-[100dvh] max-h-[100dvh] w-full overflow-hidden bg-slate-100/60 dark:bg-slate-950">
      {/* Sidebar con Stanze delle Materie fisse e Cronologia senza eliminazione */}
      <SubjectRoomsSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        currentSubject={currentSubject}
        onSelectSubject={handleSelectSubject}
        sessions={sessions}
        currentSessionId={currentSessionId}
        onSelectSession={handleLoadSession}
        onNewSession={handleNewSession}
        onOpenQuiz={() => setIsQuizModalOpen(true)}
        onOpenTestHistory={() => {
          setSelectedQuizForModal(null);
          setIsTestHistoryOpen(true);
        }}
        onSelectQuizDetail={(quiz) => {
          setSelectedQuizForModal(quiz);
          setIsTestHistoryOpen(true);
        }}
        currentStudent={currentStudent}
        allowedSubjects={allowedSubjects}
        quizzes={quizzes}
      />

      {/* Main App Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-[100dvh] max-h-[100dvh] overflow-hidden">
        {/* Top Header */}
        <ChatHeader
          currentUser={currentUser}
          currentStudent={currentStudent}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          onLogout={handleLogout}
          onTitleClick={() => {
            if (typeof window !== 'undefined') {
              window.location.reload();
            }
          }}
          disabled={isStreaming}
        />

        {/* Error Alert Banner */}
        {apiError && (
          <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800/60 px-4 py-2 text-amber-800 dark:text-amber-300 text-xs sm:text-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 max-w-4xl mx-auto">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-600 dark:text-amber-400" />
              <span>{apiError}</span>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto px-2 sm:px-4 py-2 sm:py-3 flex flex-col min-h-0">
          <div className="flex-1 flex flex-col max-w-4xl w-full mx-auto">
            {/* 1. SE NESSUNA STANZA È SELEZIONATA: Schermata Iniziale di Benvenuto */}
            {!currentSubject || !activeSubjectMeta ? (
              <InitialWelcomeScreen
                studentName={activeStudentProfile.name}
                allowedSubjects={allowedSubjects}
                onSelectSubject={handleSelectSubject}
                onOpenSidebar={() => setIsSidebarOpen(true)}
              />
            ) : messages.length === 0 ? (
              /* 2. SE DENTRO UNA STANZA MA NESSUN MESSAGGIO: Schermata pulita solo icona e titolo */
              <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3 px-4 py-4 my-auto animate-in fade-in duration-200">
                <div className="space-y-2">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-3xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 flex items-center justify-center text-2xl sm:text-3xl mx-auto shadow-xs select-none">
                    {activeSubjectMeta.emoji}
                  </div>
                  <div>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                      {activeSubjectMeta.name}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
                      {activeSubjectMeta.description}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              /* 3. CONVERSAZIONE ATTIVA NELLA STANZA */
              <div className="py-4 space-y-2">
                {messages.map((message, idx) => {
                  const isLastAssistantStreaming =
                    isStreaming && idx === messages.length - 1 && message.role === 'assistant';
                  const priorMessages = messages.slice(0, idx);
                  const hasAttachedDocInChat = priorMessages.some(
                    (m) =>
                      m.role === 'user' &&
                      (!!m.imageUrl || (m.imageUrls && m.imageUrls.length > 0) || !!m.hasAttachments)
                  );
                  const prevUserMsg = [...priorMessages].reverse().find((m) => m.role === 'user');
                  const userText = prevUserMsg?.content || '';

                  const isMindMap =
                    message.content.includes('```mindmap') ||
                    /\b(mappa\s+mentale|mappa\s+concettuale)\b/i.test(userText);
                  const isInfographic =
                    message.content.includes('```infographic') ||
                    /\b(infografica|scheda\s+visiva)\b/i.test(userText);
                  const askedForWorksheet =
                    /\b(verifica|compito|esercizi|test\s+scritto|scheda\s+di\s+esercizi)\b/i.test(userText) &&
                    /\b(pdf|scritt[ao]|stamp\w*|genera\w*|crea\w*|prepara\w*|foglio)\b/i.test(userText);
                  const isWorksheetHeading = /^#\s+verifica\s+scritta/im.test(message.content);
                  const askedForSummary = /\b(riassunt\w*|sintes\w*|schem\w*|riassumi\w*)\b/i.test(
                    userText
                  );
                  const hasCoverageCheck = /copertura verificata|verifica di copertura/i.test(
                    message.content
                  );

                  let studyDocType: 'summary' | 'mindmap' | 'infographic' | 'worksheet' | null = null;
                  if (message.role === 'assistant') {
                    if (isMindMap) {
                      studyDocType = 'mindmap';
                    } else if (isInfographic) {
                      studyDocType = 'infographic';
                    } else if (isWorksheetHeading || askedForWorksheet) {
                      studyDocType = 'worksheet';
                    } else if (hasCoverageCheck || (hasAttachedDocInChat && askedForSummary)) {
                      studyDocType = 'summary';
                    }
                  }

                  return (
                    <ChatMessage
                      key={message.id}
                      message={message}
                      isStreaming={isLastAssistantStreaming && !message.content}
                      isGeneratingDoc={isLastAssistantStreaming && !!studyDocType}
                      subjectLabel={activeSubjectMeta?.name}
                      studyDocType={studyDocType}
                      authToken={currentUser.token}
                    />
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </main>

        {/* Bottom Chat Input */}
        {currentSubject && (
          <ChatInput
            onSendMessage={handleSendMessage}
            disabled={isStreaming}
            authToken={currentUser.token}
          />
        )}
      </div>

      {/* Quiz Modal con supporto foto del libro e senza titoli ridondanti */}
      {isQuizModalOpen && currentSubject && (
        <QuizModal
          key={`${currentStudent}-${currentSubject}`}
          isOpen={isQuizModalOpen}
          onClose={() => setIsQuizModalOpen(false)}
          subject={currentSubject}
          studentId={currentStudent}
          studentName={activeStudentProfile.name}
          authToken={currentUser.token}
          onQuizCompleted={handleQuizCompleted}
        />
      )}

      {/* Storico Test Modal accessibile da studenti e genitori */}
      <TestHistoryModal
        isOpen={isTestHistoryOpen}
        onClose={() => {
          setIsTestHistoryOpen(false);
          setSelectedQuizForModal(null);
        }}
        studentId={currentStudent}
        studentName={activeStudentProfile.name}
        quizzes={quizzes}
        currentSubject={currentSubject}
        selectedQuiz={selectedQuizForModal}
        onOpenNewTest={() => {
          setIsTestHistoryOpen(false);
          setSelectedQuizForModal(null);
          if (currentSubject) {
            setIsQuizModalOpen(true);
          }
        }}
      />
    </div>
  );
}
