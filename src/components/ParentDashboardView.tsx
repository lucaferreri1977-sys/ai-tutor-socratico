'use client';

import React, { useState, useEffect } from 'react';
import {
  AuthSession,
  HIGH_SCHOOL_TRACKS,
  HighSchoolTrackId,
  MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
  QuizTestRecord,
  SUBJECTS,
  SchoolLevel,
  StudentProfile,
  getSubjectMeta,
  makeCustomSubjectId,
} from '@/lib/types';
import {
  ShieldCheck,
  BarChart3,
  Award,
  MessageSquare,
  LogOut,
  ChevronRight,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  BookOpen,
  Calendar,
  Sparkles,
  TrendingUp,
  Clock,
  UserPlus,
  X,
  Loader2,
  Trash2,
} from 'lucide-react';
import { MathMarkdown } from './MathMarkdown';
import { SocrateLogo } from './SocrateLogo';
import { formatDateTime } from '@/lib/date-utils';
import { generateStrongPassword } from '@/lib/password-policy';

interface ParentDashboardViewProps {
  currentUser: AuthSession;
  onLogout: () => void;
}

export function ParentDashboardView({ currentUser, onLogout }: ParentDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<'stats' | 'quizzes' | 'sessions' | 'subjects'>('stats');
  const [selectedStudentFilter, setSelectedStudentFilter] = useState<string>('all');
  const [analytics, setAnalytics] = useState<any>(null);
  const [quizzes, setQuizzes] = useState<QuizTestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewingQuiz, setViewingQuiz] = useState<QuizTestRecord | null>(null);
  const [viewingSession, setViewingSession] = useState<any | null>(null);
  const [loadingSession, setLoadingSession] = useState(false);

  // Stato gestione materie per figlio
  const [editableStudents, setEditableStudents] = useState<StudentProfile[]>(currentUser.students || []);
  const [customSubjectInputs, setCustomSubjectInputs] = useState<Record<string, string>>({});
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);
  const [subjectNotice, setSubjectNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Stato modale aggiunta figlio (1° figlio gratis 7 gg in autonomia vs 2°+ figlio con richiesta & PayPal)
  const [showAddChildModal, setShowAddChildModal] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<StudentProfile | null>(null);
  const [deletingStudent, setDeletingStudent] = useState(false);
  const [deleteStudentError, setDeleteStudentError] = useState<string | null>(null);
  const [newChildName, setNewChildName] = useState('');
  const [newChildUsername, setNewChildUsername] = useState('');
  const [newChildPassword, setNewChildPassword] = useState('');
  const [newChildSchool, setNewChildSchool] = useState<'Scuola Media' | 'Scuola Superiore'>('Scuola Media');
  const [newChildTrack, setNewChildTrack] = useState<HighSchoolTrackId>('scientifico');
  const [newChildGrade, setNewChildGrade] = useState('');
  const [newChildNotes, setNewChildNotes] = useState('');
  const [sendingChildReq, setSendingChildReq] = useState(false);
  const [childReqResult, setChildReqResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Fetch parent analytics and quizzes on mount
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [analyticsRes, quizRes] = await Promise.all([
          fetch('/api/parent/analytics', {
            headers: {
              'x-user-auth': currentUser.token,
              'x-family-pin': currentUser.token,
            },
          }),
          fetch('/api/quiz', {
            headers: {
              'x-user-auth': currentUser.token,
              'x-family-pin': currentUser.token,
            },
          }),
        ]);

        if (analyticsRes.ok) {
          const data = await analyticsRes.json();
          if (data.stats) {
            setAnalytics(data.stats);
            if (Array.isArray(data.stats.students)) {
              setEditableStudents(data.stats.students);
            }
          }
        }

        if (quizRes.ok) {
          const data = await quizRes.json();
          if (data.quizzes) setQuizzes(data.quizzes);
        }
      } catch (err) {
        console.error('Failed to fetch parent dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [currentUser.token, reloadTick]);

  // Load a single chat session transcript
  const loadSessionDetails = async (sessionId: string) => {
    setLoadingSession(true);
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        headers: {
          'x-user-auth': currentUser.token,
          'x-family-pin': currentUser.token,
        },
      });
      const data = await res.json();
      if (res.ok && data.session) {
        setViewingSession(data.session);
      }
    } catch (e) {
      console.error('Failed to load session details:', e);
    } finally {
      setLoadingSession(false);
    }
  };

  // Salva le materie modificate per un singolo figlio
  const handleSaveStudentSubjects = async (student: StudentProfile) => {
    setSavingStudentId(student.id);
    setSubjectNotice(null);
    try {
      const res = await fetch('/api/parent/students', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-user-auth': currentUser.token,
        },
        body: JSON.stringify({
          studentId: student.id,
          schoolLevel: student.schoolLevel,
          highSchoolTrack: student.highSchoolTrack,
          gradeLabel: student.grade,
          subjects: student.subjects,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubjectNotice({ type: 'err', text: data.error || 'Errore nel salvataggio delle materie.' });
        return;
      }
      if (Array.isArray(data.students)) {
        setEditableStudents(data.students);
      }
      setSubjectNotice({
        type: 'ok',
        text: `Materie aggiornate per ${student.name}! Le nuove stanze sono già attive nel suo profilo.`,
      });
    } catch {
      setSubjectNotice({ type: 'err', text: 'Errore di connessione durante il salvataggio.' });
    } finally {
      setSavingStudentId(null);
    }
  };

  // Elimina un figlio dalla famiglia (mantiene trialUsed = true in modo permanente lato server)
  const handleDeleteStudent = async () => {
    if (!studentToDelete || deletingStudent) return;
    setDeletingStudent(true);
    setDeleteStudentError(null);
    try {
      const res = await fetch('/api/parent/students', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-user-auth': currentUser.token,
        },
        body: JSON.stringify({ studentId: studentToDelete.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteStudentError(data.error || 'Impossibile eliminare il profilo.');
        return;
      }
      if (Array.isArray(data.students)) {
        setEditableStudents(data.students);
        try {
          const saved = localStorage.getItem('socrate_user');
          if (saved) {
            const parsed = JSON.parse(saved);
            parsed.students = data.students;
            localStorage.setItem('socrate_user', JSON.stringify(parsed));
          }
        } catch {
          // ignore
        }
      }
      if (selectedStudentFilter === studentToDelete.id) {
        setSelectedStudentFilter('all');
      }
      setStudentToDelete(null);
      setReloadTick((t) => t + 1);
    } catch {
      setDeleteStudentError('Errore di connessione. Riprova tra poco.');
    } finally {
      setDeletingStudent(false);
    }
  };

  // Filtered lists
  const filteredSessions =
    analytics?.allSessions?.filter((s: any) => {
      if (selectedStudentFilter === 'all') return true;
      return s.studentId === selectedStudentFilter;
    }) || [];

  const filteredQuizzes = quizzes.filter((q) => {
    if (selectedStudentFilter === 'all') return true;
    return q.studentId === selectedStudentFilter;
  });

  // Elenco dinamico dei figli della famiglia
  const familyStudents: StudentProfile[] = Array.isArray(analytics?.students)
    ? analytics.students
    : currentUser.students || [];

  const studentNamesSummary =
    familyStudents.length > 0
      ? familyStudents.map((s) => s.name).join(' e ')
      : 'i tuoi figli';

  const overallAvg =
    filteredQuizzes.length > 0
      ? (filteredQuizzes.reduce((acc, q) => acc + (q.grade || 0), 0) / filteredQuizzes.length).toFixed(1)
      : '-';

  const totalMessagesForFilter =
    selectedStudentFilter === 'all'
      ? Object.values(analytics?.byStudent || {}).reduce(
          (acc: number, entry: any) => acc + (entry?.totalMessages || 0),
          0
        )
      : analytics?.byStudent?.[selectedStudentFilter]?.totalMessages || 0;

  const totalSummariesForFilter =
    selectedStudentFilter === 'all'
      ? Object.values(analytics?.byStudent || {}).reduce(
          (acc: number, entry: any) => acc + (entry?.totalSummaries || 0),
          0
        )
      : analytics?.byStudent?.[selectedStudentFilter]?.totalSummaries || 0;

  const totalInfographicsForFilter =
    selectedStudentFilter === 'all'
      ? Object.values(analytics?.byStudent || {}).reduce(
          (acc: number, entry: any) => acc + (entry?.totalInfographics || 0),
          0
        )
      : analytics?.byStudent?.[selectedStudentFilter]?.totalInfographics || 0;

  const totalMindMapsForFilter =
    selectedStudentFilter === 'all'
      ? Object.values(analytics?.byStudent || {}).reduce(
          (acc: number, entry: any) => acc + (entry?.totalMindMaps || 0),
          0
        )
      : analytics?.byStudent?.[selectedStudentFilter]?.totalMindMaps || 0;

  const familyPlan = analytics?.familyPlan || null;
  const canCreateFreeTrialChild = Boolean(familyPlan?.canCreateFreeTrialChild);
  const daysLeft = familyPlan?.expiresAt
    ? Math.max(0, Math.ceil((new Date(familyPlan.expiresAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000)))
    : null;

  const handleCreateFirstTrialChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChildName.trim() || !newChildUsername.trim() || !newChildPassword.trim() || sendingChildReq) return;
    setSendingChildReq(true);
    setChildReqResult(null);

    try {
      const res = await fetch('/api/parent/students', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-auth': currentUser.token,
          'x-family-pin': currentUser.token,
        },
        body: JSON.stringify({
          name: newChildName.trim(),
          username: newChildUsername.trim(),
          password: newChildPassword.trim(),
          schoolLevel: newChildSchool === 'Scuola Superiore' ? 'superiore' : 'media',
          highSchoolTrack: newChildSchool === 'Scuola Superiore' ? newChildTrack : undefined,
          gradeLabel: newChildGrade.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setChildReqResult({
          ok: true,
          text: `Profilo di ${newChildName.trim()} creato e attivo subito per 7 giorni gratuiti! Può già accedere su socratetutor.it/app con username "${newChildUsername.trim()}" e la password che hai scelto.`,
        });
        setNewChildName('');
        setNewChildUsername('');
        setNewChildPassword('');
        setNewChildGrade('');
        setReloadTick((t) => t + 1);
      } else {
        setChildReqResult({
          ok: false,
          text: data.error || 'Impossibile creare il profilo. Controlla i dati inseriti.',
        });
      }
    } catch {
      setChildReqResult({
        ok: false,
        text: 'Errore di rete durante la creazione del profilo.',
      });
    } finally {
      setSendingChildReq(false);
    }
  };

  const handleRequestNewChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChildName.trim() || sendingChildReq) return;
    setSendingChildReq(true);
    setChildReqResult(null);

    const parentEmail = familyPlan?.familyEmail || 'info@socratetutor.it';
    const famName = familyPlan?.familyName || currentUser.name || 'Famiglia';
    const summaryText = [
      `Richiesta attivazione nuovo profilo studente dall'Area Genitori:`,
      `- Famiglia: ${famName}`,
      `- Nome nuovo figlio: ${newChildName.trim()}`,
      `- Percorso: ${newChildSchool}${newChildGrade.trim() ? ` (${newChildGrade.trim()})` : ''}`,
      newChildNotes.trim() ? `- Note: ${newChildNotes.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: famName,
          email: parentEmail,
          message: summaryText,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setChildReqResult({
          ok: true,
          text: `Completa ora il pagamento di 9,90 € tramite PayPal (dal tuo account PayPal, usando il saldo oppure i metodi di pagamento collegati): appena ricevuto, Luca attiverà il profilo di ${newChildName.trim()} per 30 giorni e ti invierà subito le credenziali via email.`,
        });
        setNewChildName('');
        setNewChildGrade('');
        setNewChildNotes('');
      } else {
        setChildReqResult({
          ok: false,
          text: data.error || 'Errore durante l’invio. Scrivici a info@socratetutor.it.',
        });
      }
    } catch {
      setChildReqResult({
        ok: false,
        text: 'Errore di rete. Scrivici direttamente a info@socratetutor.it.',
      });
    } finally {
      setSendingChildReq(false);
    }
  };

  // Aggregate subject stats
  const subjectFrequency: Record<string, number> = {};
  filteredSessions.forEach((s: any) => {
    const subj = s.subject || 'matematica';
    subjectFrequency[subj] = (subjectFrequency[subj] || 0) + 1;
  });

  const sortedSubjects = Object.entries(subjectFrequency).sort((a, b) => b[1] - a[1]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col text-slate-900 dark:text-slate-100">
      {/* Top Header dedicato ai Genitori */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-slate-100 leading-tight">
                  Area Genitori
                </h1>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                  Statistiche
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                Monitoraggio dello studio e verifiche di {studentNamesSummary}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>👨‍👩‍👦</span>
              <span className="hidden sm:inline">{currentUser.name || 'Genitori'}</span>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200/80 dark:border-slate-700 transition-colors cursor-pointer"
              title="Esci dall'Area Genitori"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Esci</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* VIEW 1: Quiz Detail Modal / Viewer */}
        {viewingQuiz ? (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div>
              <button
                type="button"
                onClick={() => setViewingQuiz(null)}
                className="inline-flex items-center gap-2 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold text-xs sm:text-sm border border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-sm active:scale-[0.98] transition-all cursor-pointer touch-manipulation select-none"
                aria-label="Torna alle verifiche"
              >
                <ArrowLeft className="w-4 h-4 text-sky-600 dark:text-sky-400 flex-shrink-0" />
                <span>Torna alle verifiche</span>
              </button>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500 flex items-center gap-2">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {viewingQuiz.studentName === 'Alessio' ? '👦 Alessio' : '🧒 Mattia'}
                  </span>
                  <span>&bull;</span>
                  <span>{viewingQuiz.subjectName}</span>
                  <span>&bull;</span>
                  <span className="truncate">{viewingQuiz.topic}</span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
                  <span className="text-3xl font-black text-sky-600 dark:text-sky-400">
                    Voto {viewingQuiz.grade}/10
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    ({viewingQuiz.score} su {viewingQuiz.maxScore} risposte esatte &bull; {viewingQuiz.percentage}%)
                  </span>
                  {viewingQuiz.masteryCompleted && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 dark:text-amber-300 bg-amber-100/90 dark:bg-amber-950/60 px-2.5 py-1 rounded-full border border-amber-300/80 dark:border-amber-800">
                      🏆 100% Recuperato col Ripasso
                    </span>
                  )}
                </div>
              </div>

              <span className="text-xs text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {formatDateTime(viewingQuiz.completedAt)}
              </span>
            </div>

            {viewingQuiz.feedback && (
              <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/40 text-amber-900 dark:text-amber-200 text-xs sm:text-sm">
                <strong>Giudizio del tutor:</strong> {viewingQuiz.feedback}
              </div>
            )}

            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Dettaglio Domande e Risposte:
              </h3>

              {viewingQuiz.answers?.map((ans, idx) => (
                <div
                  key={idx}
                  className={`p-4 rounded-2xl border text-xs sm:text-sm space-y-2 ${
                    ans.isCorrect
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-950 dark:text-emerald-200'
                      : 'bg-rose-50/60 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60 text-rose-950 dark:text-rose-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 font-semibold">
                    <span>
                      {idx + 1}. {ans.questionText}
                    </span>
                    {ans.isCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
                    )}
                  </div>

                  <div className="text-xs opacity-90">
                    {ans.isCorrect
                      ? '✅ Risposta corretta data dallo studente.'
                      : '❌ Risposta errata selezionata dallo studente.'}
                  </div>

                  <p className="text-xs opacity-80 pt-1.5 border-t border-slate-200/40 dark:border-slate-700/40">
                    <strong>Spiegazione didattica:</strong> {ans.explanation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : viewingSession ? (
          /* VIEW 2: Chat Session Transcript Viewer */
          <div className="space-y-4 animate-in fade-in duration-150">
            <div>
              <button
                type="button"
                onClick={() => setViewingSession(null)}
                className="inline-flex items-center gap-2 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold text-xs sm:text-sm border border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-sm active:scale-[0.98] transition-all cursor-pointer touch-manipulation select-none"
                aria-label="Torna all'elenco sessioni"
              >
                <ArrowLeft className="w-4 h-4 text-sky-600 dark:text-sky-400 flex-shrink-0" />
                <span>Torna all&apos;elenco sessioni</span>
              </button>
            </div>

            <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 flex items-center gap-2">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {viewingSession.studentName}
                  </span>
                  <span>&bull;</span>
                  <span>{getSubjectMeta(viewingSession.subject).name}</span>
                </div>
                <h3 className="font-bold text-base text-slate-900 dark:text-slate-100 mt-0.5">
                  {viewingSession.title}
                </h3>
              </div>
              <span className="text-xs text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {formatDateTime(viewingSession.updatedAt || viewingSession.createdAt)}
              </span>
            </div>

            {/* Transcript messages */}
            <div className="space-y-3 pt-2">
              {viewingSession.messages?.map((msg: any, idx: number) => {
                const isAssistant = msg.role === 'assistant';
                const rawText =
                  typeof msg.content === 'string' && msg.content.trim()
                    ? msg.content
                    : Array.isArray(msg.parts)
                    ? msg.parts
                        .filter((p: any) => p?.type === 'text' && typeof p.text === 'string')
                        .map((p: any) => p.text)
                        .join('\n')
                    : '';
                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                      isAssistant
                        ? 'bg-sky-50/70 dark:bg-sky-950/40 border border-sky-100 dark:border-sky-900/50'
                        : 'bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/50 ml-4'
                    }`}
                  >
                    <div className="font-bold text-xs mb-1.5 text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                      {isAssistant ? (
                        <>
                          <SocrateLogo className="w-4 h-4 rounded-sm" />
                          <span>Socrate (Tutor):</span>
                        </>
                      ) : (
                        <span>👤 {viewingSession.studentName}:</span>
                      )}
                    </div>
                    {rawText ? (
                      <div className="text-slate-800 dark:text-slate-100 break-words [overflow-wrap:anywhere] overflow-hidden">
                        <MathMarkdown
                          content={rawText}
                          className="text-xs sm:text-sm break-words [overflow-wrap:anywhere]"
                          subjectLabel={getSubjectMeta(viewingSession.subject).name}
                        />
                      </div>
                    ) : null}
                    {(msg.imageUrl || (msg.imageUrls && msg.imageUrls.length > 0)) && (
                      <div className="mt-2 text-xs text-sky-600 dark:text-sky-400 font-semibold">
                        📷 [{(msg.imageUrls?.length || 1) > 1 ? `${msg.imageUrls?.length} allegati caricati dallo studente` : 'Allegato del compito caricato dallo studente'}]
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* VIEW 3: Standard Dashboard Overview with Tabs and Filters */
          <>
            {/* Top Toolbar: Student Filter & Tab Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
              {/* Student Filter Switcher */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl text-xs font-semibold overflow-x-auto">
                {familyStudents.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSelectedStudentFilter('all')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      selectedStudentFilter === 'all'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    👥 Tutti ({familyStudents.length})
                  </button>
                )}
                {familyStudents.map((stu) => (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => setSelectedStudentFilter(stu.id)}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      selectedStudentFilter === stu.id
                        ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {stu.avatar || '🎓'} {stu.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setChildReqResult(null);
                    setShowAddChildModal(true);
                  }}
                  className="ml-1 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/70 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/70 transition-colors cursor-pointer whitespace-nowrap"
                  title="Richiedi l'aggiunta di un altro figlio"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Aggiungi figlio</span>
                </button>
              </div>

              {/* Navigation Tabs */}
              <div className="flex items-center gap-1 overflow-x-auto text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveTab('stats')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'stats'
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Statistiche</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('quizzes')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'quizzes'
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>Verifiche ({filteredQuizzes.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('sessions')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'sessions'
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Trascrizioni ({filteredSessions.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('subjects');
                    setSubjectNotice(null);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'subjects'
                      ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-900 dark:text-sky-300 font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Materie</span>
                </button>
              </div>
            </div>

            {loading ? (
              <div className="text-center py-20">
                <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-xs text-slate-400">Caricamento statistiche e verifiche...</p>
              </div>
            ) : (
              <>
                {/* TAB 1: STATS OVERVIEW */}
                {activeTab === 'stats' && (
                  <div className="space-y-6 animate-in fade-in duration-150">
                    {/* Banner di benvenuto quando il genitore deve ancora creare il 1° figlio gratis */}
                    {canCreateFreeTrialChild && (
                      <div className="p-6 rounded-3xl bg-gradient-to-br from-sky-600 via-indigo-600 to-sky-700 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] font-extrabold uppercase tracking-wider">
                            🎁 Primo figlio • 7 giorni gratis
                          </span>
                          <h2 className="text-lg sm:text-xl font-black">
                            Crea ora il profilo del tuo primo figlio!
                          </h2>
                          <p className="text-xs sm:text-sm text-sky-100 max-w-xl leading-relaxed">
                            Scegli tu nome, username, password e scuola: partiranno subito <strong>7 giorni di prova gratuita</strong> (chat illimitata, verifiche + fino a 5 Riassunti, 5 Mappe Mentali e 5 Infografiche) con countdown visibile e <strong>nessun rinnovo automatico</strong>.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setChildReqResult(null);
                            if (!newChildPassword) setNewChildPassword(generateStrongPassword());
                            setShowAddChildModal(true);
                          }}
                          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white text-sky-700 hover:bg-sky-50 font-extrabold text-sm shadow-md transition-all whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <UserPlus className="w-4 h-4" />
                          <span>Crea il 1° figlio gratis</span>
                        </button>
                      </div>
                    )}

                    {/* Statistiche Live a 7 KPI (inclusa Media Verifiche) */}
                    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            In tempo reale
                          </span>
                          <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                            Statistiche live di studio
                          </h2>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {selectedStudentFilter === 'all'
                            ? 'Riepilogo completo famiglia'
                            : `Filtro attivo: ${
                                familyStudents.find((s) => s.id === selectedStudentFilter)?.name ||
                                selectedStudentFilter
                              }`}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-3">
                        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 text-center">
                          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                            {filteredSessions.length}
                          </div>
                          <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                            💬 Chat
                          </div>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 text-center">
                          <div className="text-2xl sm:text-3xl font-black text-sky-600 dark:text-sky-400">
                            {totalMessagesForFilter}
                          </div>
                          <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                            ⚡ Messaggi
                          </div>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 text-center">
                          <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400">
                            {filteredQuizzes.length}
                          </div>
                          <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                            📝 Verifiche
                          </div>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 text-center">
                          <div className="flex items-baseline justify-center gap-0.5">
                            <span className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400">
                              {overallAvg}
                            </span>
                            {overallAvg !== '-' && (
                              <span className="text-xs font-bold text-amber-700/70 dark:text-amber-300/70">
                                /10
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-bold text-amber-800/80 dark:text-amber-300/90 mt-0.5">
                            ⭐ Media voti
                          </div>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 text-center">
                          <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400">
                            {totalSummariesForFilter}
                          </div>
                          <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                            📄 Riassunti
                          </div>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 text-center">
                          <div className="text-2xl sm:text-3xl font-black text-indigo-600 dark:text-indigo-400">
                            {totalInfographicsForFilter}
                          </div>
                          <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                            🎨 Infografiche
                          </div>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 text-center">
                          <div className="text-2xl sm:text-3xl font-black text-violet-600 dark:text-violet-400">
                            {totalMindMapsForFilter}
                          </div>
                          <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                            🧠 Mappe Mentali
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Breakdown dinamico + Stato abbonamento indipendente per ogni figlio */}
                    {familyStudents.length > 0 && (
                      <div className={`grid grid-cols-1 ${selectedStudentFilter === 'all' && familyStudents.length > 1 ? 'md:grid-cols-2' : ''} gap-4`}>
                        {familyStudents
                          .filter((stu) => selectedStudentFilter === 'all' || stu.id === selectedStudentFilter)
                          .map((stu) => {
                            const stuQuizzes = quizzes.filter((q) => q.studentId === stu.id);
                            const stuAvg =
                              stuQuizzes.length > 0
                                ? (
                                    stuQuizzes.reduce((acc, q) => acc + (q.grade || 0), 0) /
                                    stuQuizzes.length
                                  ).toFixed(1)
                                : '-';
                            const stuStats = analytics?.byStudent?.[stu.id];
                            const stuSub = analytics?.studentSubscriptions?.[stu.id];
                            const isUnlimited = stuSub && (stuSub.plan === 'founder' || (stuSub.plan === 'active' && !stuSub.expiresAt));
                            const isTrial = stuSub?.plan === 'trial';
                            const isExpired = Boolean(stuSub?.isExpired);
                            const expDateStr = stuSub?.expiresAt
                              ? new Date(stuSub.expiresAt).toLocaleDateString('it-IT')
                              : null;

                            return (
                              <div
                                key={stu.id}
                                className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3.5"
                              >
                                <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="text-2xl">{stu.avatar || '🎓'}</span>
                                    <div className="min-w-0">
                                      <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                                        {stu.name}
                                      </h3>
                                      <p className="text-[11px] text-slate-400 truncate">{stu.grade}</p>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDeleteStudentError(null);
                                      setStudentToDelete(stu);
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer shrink-0"
                                    title={`Elimina il profilo di ${stu.name}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">Elimina</span>
                                  </button>
                                </div>

                                {/* Stato Abbonamento & Rinnovo PayPal per singolo figlio */}
                                {stuSub && (
                                  <div className="space-y-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                      {isUnlimited ? (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/70 text-indigo-700 dark:text-indigo-300 font-bold text-[11px]">
                                          ♾️ Accesso Founder • Illimitato
                                        </span>
                                      ) : isExpired ? (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 font-bold text-[11px]">
                                          ⏸️ {isTrial ? 'Prova terminata' : 'Abbonamento scaduto'}{expDateStr ? ` (${expDateStr})` : ''}
                                        </span>
                                      ) : isTrial ? (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-300 font-bold text-[11px]">
                                          ⏳ Prova 7 giorni • {stuSub.daysLeft === 1 ? '1 giorno rimasto' : `${stuSub.daysLeft ?? 0} giorni rimasti`}{expDateStr ? ` (fino al ${expDateStr})` : ''}
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 font-bold text-[11px]">
                                          ✅ Abbonamento attivo • {stuSub.daysLeft === 1 ? '1 giorno rimasto' : `${stuSub.daysLeft ?? 0} giorni rimasti`}{expDateStr ? ` (fino al ${expDateStr})` : ''}
                                        </span>
                                      )}

                                      {!isUnlimited && (
                                        <span className="text-[10px] font-semibold text-slate-400">
                                          Nessun rinnovo automatico
                                        </span>
                                      )}
                                    </div>

                                    {isTrial && !isUnlimited && (
                                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        Usati in prova: <strong>{stuSub.usage?.summaries || 0}/5 Riassunti</strong> ·{' '}
                                        <strong>{stuSub.usage?.mindMaps || 0}/5 Mappe</strong> ·{' '}
                                        <strong>{stuSub.usage?.infographics || 0}/5 Infografiche</strong>
                                      </p>
                                    )}

                                    {!isUnlimited && stuSub.paypalUrl && (
                                      <a
                                        href={stuSub.paypalUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white text-xs font-extrabold shadow-xs transition-all"
                                      >
                                        <span>
                                          {isExpired
                                            ? `Riattiva ${stu.name} (+30 gg • 9,90 € PayPal)`
                                            : isTrial
                                            ? `Sblocca ${stu.name} senza limiti (30 gg • 9,90 € PayPal)`
                                            : `Rinnova ${stu.name} (+30 gg • 9,90 € PayPal)`}
                                        </span>
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      </a>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                      </div>
                    )}

                    {/* Materie Più Studiate */}
                    <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
                      <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-sky-600" />
                        <span>Materie Più Studiate</span>
                      </h3>

                      {sortedSubjects.length === 0 ? (
                        <p className="text-xs text-slate-400 py-4 text-center">
                          Nessuna sessione di studio registrata ancora.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
                          {sortedSubjects.map(([subjId, count]) => {
                            const meta = getSubjectMeta(subjId);
                            return (
                              <div
                                key={subjId}
                                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="text-xl select-none">{meta?.emoji || '📚'}</span>
                                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                    {meta?.name || subjId}
                                  </span>
                                </div>
                                <span className="px-2 py-0.5 rounded-lg bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300 text-xs font-bold flex-shrink-0">
                                  {count} {count === 1 ? 'sessione' : 'sessioni'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: QUIZZES AND TEST RESULTS */}
                {activeTab === 'quizzes' && (
                  <div className="space-y-3 animate-in fade-in duration-150">
                    {filteredQuizzes.length === 0 ? (
                      <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-2">
                        <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950 text-amber-600 flex items-center justify-center text-xl mx-auto">
                          📝
                        </div>
                        <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                          Nessuna verifica completata per questo filtro.
                        </p>
                        <p className="text-xs text-slate-400 max-w-sm mx-auto">
                          I ragazzi possono completare le verifiche direttamente dalle stanze di studio.
                        </p>
                      </div>
                    ) : (
                      filteredQuizzes.map((quiz) => {
                        const subjMeta = getSubjectMeta(quiz.subject);
                        const dateStr = formatDateTime(quiz.completedAt);

                        return (
                          <div
                            key={quiz.id}
                            onClick={() => setViewingQuiz(quiz)}
                            className="p-4 rounded-2xl bg-white dark:bg-slate-900 hover:bg-sky-50/50 dark:hover:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-700 transition-all cursor-pointer flex items-center justify-between gap-3 group shadow-2xs"
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                                <span className="font-bold text-slate-800 dark:text-slate-200">
                                  🎓 {quiz.studentName}
                                </span>
                                <span>&bull;</span>
                                <span>
                                  {subjMeta.emoji} {subjMeta.name}
                                </span>
                                <span>&bull;</span>
                                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                                  <Clock className="w-2.5 h-2.5" />
                                  {dateStr}
                                </span>
                              </div>
                              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {quiz.topic}
                              </h4>
                            </div>

                            <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
                              {quiz.masteryCompleted && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-950/60 px-2 py-0.5 rounded-lg border border-amber-300/60 dark:border-amber-800/50">
                                  🏆 100% Recuperato
                                </span>
                              )}
                              <div
                                className={`px-3 py-1 rounded-xl font-bold text-xs ${
                                  quiz.grade >= 8
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                    : quiz.grade >= 6
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                }`}
                              >
                                Voto {quiz.grade}/10
                              </div>
                              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {/* TAB 3: SESSIONS & TRANSCRIPTS */}
                {activeTab === 'sessions' && (
                  <div className="space-y-3 animate-in fade-in duration-150">
                    {filteredSessions.length === 0 ? (
                      <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-2">
                        <div className="w-12 h-12 rounded-2xl bg-sky-100 dark:bg-sky-950 text-sky-600 flex items-center justify-center text-xl mx-auto">
                          💬
                        </div>
                        <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                          Nessuna sessione trovata per questo filtro.
                        </p>
                      </div>
                    ) : (
                      filteredSessions.map((sess: any) => {
                        const subjMeta = getSubjectMeta(sess.subject);
                        const dateStr = formatDateTime(sess.updatedAt || sess.createdAt);

                        return (
                          <div
                            key={sess.id}
                            onClick={() => loadSessionDetails(sess.id)}
                            className="p-4 rounded-2xl bg-white dark:bg-slate-900 hover:bg-sky-50/50 dark:hover:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-700 transition-all cursor-pointer flex items-center justify-between gap-3 group shadow-2xs"
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                                <span className="font-bold text-slate-800 dark:text-slate-200">
                                  🎓 {sess.studentName}
                                </span>
                                <span>&bull;</span>
                                <span>
                                  {subjMeta.emoji} {subjMeta.name}
                                </span>
                                <span>&bull;</span>
                                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                                  <Clock className="w-2.5 h-2.5" />
                                  {dateStr}
                                </span>
                              </div>
                              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {sess.title}
                              </h4>
                            </div>

                            <div className="flex items-center gap-2 text-sky-600 dark:text-sky-400 text-xs font-semibold group-hover:translate-x-0.5 transition-transform flex-shrink-0">
                              <span>Trascrizione</span>
                              <ChevronRight className="w-4 h-4" />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {/* TAB 3 FINE */}

                {/* TAB 4: GESTIONE MATERIE DEI FIGLI */}
                {activeTab === 'subjects' && (
                  <div className="space-y-4 animate-in fade-in duration-150">
                    {subjectNotice && (
                      <div
                        className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-semibold ${
                          subjectNotice.type === 'ok'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                            : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200'
                        }`}
                      >
                        {subjectNotice.text}
                      </div>
                    )}

                    {editableStudents.map((stu) => {
                      const customVal = customSubjectInputs[stu.id] || '';
                      return (
                        <div
                          key={stu.id}
                          className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                            <div className="flex items-center gap-2.5">
                              <span className="text-2xl">{stu.avatar || '🎓'}</span>
                              <div>
                                <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                                  {stu.name}
                                </h3>
                                <p className="text-xs text-slate-500">
                                  Personalizza le stanze delle materie visibili nel profilo di {stu.name}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={savingStudentId === stu.id}
                              onClick={() => handleSaveStudentSubjects(stu)}
                              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs cursor-pointer"
                            >
                              {savingStudentId === stu.id ? 'Salvataggio...' : 'Salva materie'}
                            </button>
                          </div>

                          {/* Scuola Media / Superiore + Preset Indirizzo */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <select
                              value={stu.schoolLevel || 'media'}
                              onChange={(e) => {
                                const lvl = e.target.value as SchoolLevel;
                                const track = stu.highSchoolTrack || 'scientifico';
                                setEditableStudents((prev) =>
                                  prev.map((row) =>
                                    row.id === stu.id
                                      ? {
                                          ...row,
                                          schoolLevel: lvl,
                                          highSchoolTrack: lvl === 'superiore' ? track : undefined,
                                          grade:
                                            lvl === 'superiore'
                                              ? HIGH_SCHOOL_TRACKS[track].label
                                              : 'Scuola Media',
                                          subjects:
                                            lvl === 'superiore'
                                              ? [...HIGH_SCHOOL_TRACKS[track].defaultSubjects]
                                              : [...MIDDLE_SCHOOL_DEFAULT_SUBJECTS],
                                        }
                                      : row
                                  )
                                );
                              }}
                              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                            >
                              <option value="media">Scuola Media</option>
                              <option value="superiore">Scuola Superiore</option>
                            </select>

                            {stu.schoolLevel === 'superiore' && (
                              <select
                                value={stu.highSchoolTrack || 'scientifico'}
                                onChange={(e) => {
                                  const track = e.target.value as HighSchoolTrackId;
                                  setEditableStudents((prev) =>
                                    prev.map((row) =>
                                      row.id === stu.id
                                        ? {
                                            ...row,
                                            highSchoolTrack: track,
                                            grade: HIGH_SCHOOL_TRACKS[track].label,
                                            subjects: [...HIGH_SCHOOL_TRACKS[track].defaultSubjects],
                                          }
                                        : row
                                    )
                                  );
                                }}
                                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                              >
                                {Object.values(HIGH_SCHOOL_TRACKS).map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.label}
                                  </option>
                                ))}
                              </select>
                            )}

                            <input
                              type="text"
                              value={stu.grade}
                              onChange={(e) =>
                                setEditableStudents((prev) =>
                                  prev.map((row) =>
                                    row.id === stu.id ? { ...row, grade: e.target.value } : row
                                  )
                                )
                              }
                              placeholder="Classe (es. 2ª Media, 3ª Scientifico)"
                              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                            />
                          </div>

                          {/* Chip materie */}
                          <div className="space-y-2">
                            <p className="text-[11px] font-bold text-slate-500">
                              Materie attive ({stu.subjects.length}), clicca per aggiungere o rimuovere:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {Object.values(SUBJECTS).map((subj) => {
                                const active = stu.subjects.includes(subj.id);
                                return (
                                  <button
                                    key={subj.id}
                                    type="button"
                                    onClick={() => {
                                      setEditableStudents((prev) =>
                                        prev.map((row) => {
                                          if (row.id !== stu.id) return row;
                                          const exists = row.subjects.includes(subj.id);
                                          const next = exists
                                            ? row.subjects.filter((id) => id !== subj.id)
                                            : [...row.subjects, subj.id];
                                          return { ...row, subjects: next.length > 0 ? next : row.subjects };
                                        })
                                      );
                                    }}
                                    className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                                      active
                                        ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-sky-400'
                                    }`}
                                  >
                                    {subj.emoji} {subj.name}
                                  </button>
                                );
                              })}

                              {stu.subjects
                                .filter((id) => !SUBJECTS[id])
                                .map((customId) => {
                                  const meta = getSubjectMeta(customId);
                                  return (
                                    <button
                                      key={customId}
                                      type="button"
                                      onClick={() => {
                                        setEditableStudents((prev) =>
                                          prev.map((row) => {
                                            if (row.id !== stu.id) return row;
                                            const next = row.subjects.filter((id) => id !== customId);
                                            return { ...row, subjects: next.length > 0 ? next : row.subjects };
                                          })
                                        );
                                      }}
                                      className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white border border-indigo-600 cursor-pointer"
                                    >
                                      {meta.emoji} {meta.name} ×
                                    </button>
                                  );
                                })}
                            </div>

                            {/* Aggiungi materia personalizzata */}
                            <div className="flex items-center gap-2 pt-2">
                              <input
                                type="text"
                                value={customVal}
                                onChange={(e) =>
                                  setCustomSubjectInputs((prev) => ({ ...prev, [stu.id]: e.target.value }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    const clean = customVal.trim();
                                    if (!clean) return;
                                    const cid = makeCustomSubjectId(clean);
                                    setEditableStudents((prev) =>
                                      prev.map((row) =>
                                        row.id === stu.id && !row.subjects.includes(cid)
                                          ? { ...row, subjects: [...row.subjects, cid] }
                                          : row
                                      )
                                    );
                                    setCustomSubjectInputs((prev) => ({ ...prev, [stu.id]: '' }));
                                  }
                                }}
                                placeholder="Manca una materia specifica della tua scuola? Scrivila qui..."
                                className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const clean = customVal.trim();
                                  if (!clean) return;
                                  const cid = makeCustomSubjectId(clean);
                                  setEditableStudents((prev) =>
                                    prev.map((row) =>
                                      row.id === stu.id && !row.subjects.includes(cid)
                                        ? { ...row, subjects: [...row.subjects, cid] }
                                        : row
                                    )
                                  );
                                  setCustomSubjectInputs((prev) => ({ ...prev, [stu.id]: '' }));
                                }}
                                className="px-3.5 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-xs font-bold cursor-pointer"
                              >
                                + Aggiungi
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>
      {/* MODALE RICHIESTA NUOVO FIGLIO */}
      {showAddChildModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowAddChildModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-gradient-to-r from-sky-600 to-indigo-600 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5" />
                <h3 className="font-extrabold text-sm sm:text-base">
                  {canCreateFreeTrialChild
                    ? 'Crea il tuo primo figlio (7 giorni gratis)'
                    : 'Aggiungi un altro figlio'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddChildModal(false)}
                aria-label="Chiudi"
                className="p-1 rounded-xl hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              {canCreateFreeTrialChild ? (
                <>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    🎁 <strong>7 giorni di prova gratuita inclusi</strong> per il primo figlio (chat illimitata, verifiche + fino a 5 Riassunti, 5 Mappe e 5 Infografiche) con <strong>nessun rinnovo automatico</strong>. Potrai poi personalizzare tutte le materie dalla scheda <strong>Materie</strong>.
                  </p>

                  {childReqResult?.ok ? (
                    <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm space-y-2">
                      <div className="font-extrabold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>Profilo attivato per 7 giorni gratis!</span>
                      </div>
                      <p>{childReqResult.text}</p>
                    </div>
                  ) : (
                    <form onSubmit={handleCreateFirstTrialChild} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Nome del figlio *
                          </label>
                          <input
                            type="text"
                            required
                            value={newChildName}
                            onChange={(e) => setNewChildName(e.target.value)}
                            placeholder="Es. Marco"
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Nome utente (login) *
                          </label>
                          <input
                            type="text"
                            required
                            value={newChildUsername}
                            onChange={(e) => setNewChildUsername(e.target.value)}
                            placeholder="Es. Marco2012"
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Password sicura (min. 8 caratteri, maiuscola, numero e simbolo) *
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            required
                            value={newChildPassword}
                            onChange={(e) => setNewChildPassword(e.target.value)}
                            placeholder="Es. Studio2026!"
                            className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
                          />
                          <button
                            type="button"
                            onClick={() => setNewChildPassword(generateStrongPassword())}
                            className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            🔑 Genera
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setNewChildSchool('Scuola Media')}
                          className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            newChildSchool === 'Scuola Media'
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          Scuola Media
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewChildSchool('Scuola Superiore')}
                          className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            newChildSchool === 'Scuola Superiore'
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          Scuola Superiore
                        </button>
                      </div>

                      {newChildSchool === 'Scuola Superiore' && (
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Indirizzo Scuola Superiore
                          </label>
                          <select
                            value={newChildTrack}
                            onChange={(e) => setNewChildTrack(e.target.value as HighSchoolTrackId)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                          >
                            {Object.values(HIGH_SCHOOL_TRACKS).map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Classe (opzionale)
                        </label>
                        <input
                          type="text"
                          value={newChildGrade}
                          onChange={(e) => setNewChildGrade(e.target.value)}
                          placeholder="Es. 2ª Media oppure 1ª Liceo Scientifico"
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </div>

                      {childReqResult && !childReqResult.ok && (
                        <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
                          {childReqResult.text}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={
                          sendingChildReq ||
                          !newChildName.trim() ||
                          !newChildUsername.trim() ||
                          !newChildPassword.trim()
                        }
                        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-sky-600 hover:from-emerald-700 hover:to-sky-700 disabled:opacity-50 text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                      >
                        {sendingChildReq ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Creazione in corso...</span>
                          </>
                        ) : (
                          <span>Attiva profilo e inizia 7 giorni gratis</span>
                        )}
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Ogni figlio ha le sue stanze, materie, verifiche e scadenza indipendente. <strong>La prova gratuita di 7 giorni vale solo per il primo figlio</strong>: per un profilo aggiuntivo invia i dati qui sotto e completa il pagamento di <strong>9,90 € per 30 giorni</strong> (<strong>nessun rinnovo automatico</strong>).
                  </p>

              {childReqResult?.ok ? (
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm space-y-3">
                  <div className="font-extrabold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Dati ricevuti! Ultimo passo per l&apos;attivazione:</span>
                  </div>
                  <p>{childReqResult.text}</p>
                  {familyPlan?.newChildPaypalUrl && (
                    <a
                      href={familyPlan.newChildPaypalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-all"
                    >
                      <span>Completa pagamento su PayPal (9,90 € / 30 gg)</span>
                      <ChevronRight className="w-4 h-4" />
                    </a>
                  )}
                </div>
              ) : (
                <form onSubmit={handleRequestNewChild} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Nome del figlio *
                    </label>
                    <input
                      type="text"
                      required
                      value={newChildName}
                      onChange={(e) => setNewChildName(e.target.value)}
                      placeholder="Es. Sofia"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setNewChildSchool('Scuola Media')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        newChildSchool === 'Scuola Media'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      Scuola Media
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewChildSchool('Scuola Superiore')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        newChildSchool === 'Scuola Superiore'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      Scuola Superiore
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Classe / indirizzo (opzionale)
                    </label>
                    <input
                      type="text"
                      value={newChildGrade}
                      onChange={(e) => setNewChildGrade(e.target.value)}
                      placeholder="Es. 1ª Media oppure 2ª Liceo Scientifico"
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Note (opzionale)
                    </label>
                    <textarea
                      rows={2}
                      value={newChildNotes}
                      onChange={(e) => setNewChildNotes(e.target.value)}
                      placeholder="Es. seconda lingua straniera o richieste particolari..."
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
                    />
                  </div>

                  {childReqResult && !childReqResult.ok && (
                    <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
                      {childReqResult.text}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={sendingChildReq || !newChildName.trim()}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 disabled:opacity-50 text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    {sendingChildReq ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Invio richiesta...</span>
                      </>
                    ) : (
                      <span>Invia richiesta di attivazione</span>
                    )}
                  </button>
                </form>
              )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modale conferma eliminazione figlio */}
      {studentToDelete && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deletingStudent && setStudentToDelete(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-500" />
                <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                  Elimina profilo di {studentToDelete.name}
                </h3>
              </div>
              <button
                type="button"
                disabled={deletingStudent}
                onClick={() => setStudentToDelete(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Chiudi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Sei sicuro di voler eliminare il profilo di <strong>{studentToDelete.name}</strong>?
              </p>

              <div className="p-3.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200 space-y-1.5 leading-relaxed">
                <p>• Le credenziali di accesso di <strong>{studentToDelete.name}</strong> saranno disattivate subito.</p>
                <p>• Eventuali giorni residui di abbonamento attivo non sono rimborsabili.</p>
                <p>• La prova gratuita di 7 giorni è valida una sola volta per famiglia e <strong>non potrà essere riattivata</strong> creando un nuovo profilo.</p>
              </div>

              {deleteStudentError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  {deleteStudentError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={deletingStudent}
                  onClick={() => setStudentToDelete(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="button"
                  disabled={deletingStudent}
                  onClick={handleDeleteStudent}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                >
                  {deletingStudent ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Eliminazione...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Sì, elimina profilo</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
