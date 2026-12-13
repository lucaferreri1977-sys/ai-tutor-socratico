'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  AuthSession,
  HIGH_SCHOOL_TRACKS,
  HighSchoolTrackId,
  MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
  SUBJECTS,
  SchoolLevel,
  getSubjectMeta,
  makeCustomSubjectId,
} from '@/lib/types';
import {
  Shield,
  Users,
  Mail,
  Plus,
  LogOut,
  Trash2,
  Edit3,
  Clock,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  GraduationCap,
  BookOpen,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  ArrowRight,
  X,
} from 'lucide-react';
import { formatDateTime } from '@/lib/date-utils';
import {
  PASSWORD_POLICY_DESCRIPTION,
  validateStrongPassword,
  generateStrongPassword,
} from '@/lib/password-policy';

interface AdminDashboardViewProps {
  currentUser: AuthSession;
  onLogout: () => void;
}

interface AdminFamilySummary {
  id: string;
  name: string;
  email: string;
  plan: 'trial' | 'active' | 'founder';
  status: 'active' | 'suspended';
  expiresAt: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  lastPaymentClickAt?: string | null;
  isBuiltIn?: boolean;
  sessionCount: number;
  messageCount?: number;
  quizCount: number;
  summaryCount?: number;
  infographicCount?: number;
  mindMapCount?: number;
  parents: Array<{ id: string; username: string; name: string }>;
  students: Array<{
    id: string;
    username: string;
    name: string;
    avatar: string;
    schoolLevel: SchoolLevel;
    highSchoolTrack?: HighSchoolTrackId;
    gradeLabel: string;
    subjects: string[];
    plan?: 'trial' | 'active' | 'founder';
    status?: 'active' | 'suspended';
    expiresAt?: string | null;
    lastPaymentClickAt?: string | null;
  }>;
}

interface WaitlistLead {
  id: string;
  email: string;
  schoolLevel: string;
  source: string;
  createdAt: string;
}

interface ParentFormRow {
  id?: string;
  name: string;
  username: string;
  password: string;
}

type StudentDurationOption = 'keep' | '7' | '14' | '30' | '90' | '365' | 'unlimited';

interface StudentFormRow {
  id?: string;
  name: string;
  username: string;
  password: string;
  avatar: string;
  schoolLevel: SchoolLevel;
  highSchoolTrack: HighSchoolTrackId;
  gradeLabel: string;
  subjects: string[];
  customSubjectInput: string;
  accessDuration: StudentDurationOption;
  currentExpirySummary?: string;
}

function makeEmptyParent(): ParentFormRow {
  return { name: '', username: '', password: '' };
}

function makeEmptyStudent(
  level: SchoolLevel = 'media',
  defaultDuration: StudentDurationOption = '30'
): StudentFormRow {
  return {
    name: '',
    username: '',
    password: '',
    avatar: '🎓',
    schoolLevel: level,
    highSchoolTrack: 'scientifico',
    gradeLabel: level === 'superiore' ? '1ª Superiore (Liceo Scientifico)' : 'Scuola Media',
    subjects:
      level === 'superiore'
        ? [...HIGH_SCHOOL_TRACKS.scientifico.defaultSubjects]
        : [...MIDDLE_SCHOOL_DEFAULT_SUBJECTS],
    customSubjectInput: '',
    accessDuration: defaultDuration,
  };
}

function getFamilyStatusInfo(family: AdminFamilySummary) {
  if (family.status === 'suspended') {
    return { label: 'Sospesa', color: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' };
  }
  if (!family.expiresAt) {
    return { label: 'Attiva (Illimitata)', color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' };
  }
  const msLeft = new Date(family.expiresAt).getTime() - Date.now();
  if (msLeft <= 0) {
    return { label: 'Prova scaduta', color: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' };
  }
  const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));
  return {
    label: `Prova attiva (${daysLeft}g rimasti)`,
    color: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  };
}

export function AdminDashboardView({ currentUser, onLogout }: AdminDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<'families' | 'waitlist'>('families');
  const [families, setFamilies] = useState<AdminFamilySummary[]>([]);
  const [overview, setOverview] = useState<{
    totalFamilies: number;
    activeFamilies: number;
    totalStudents: number;
    totalSessions: number;
    totalMessages?: number;
    totalQuizzes: number;
    totalSummaries?: number;
    totalInfographics?: number;
    totalMindMaps?: number;
  } | null>(null);
  const [waitlistLeads, setWaitlistLeads] = useState<WaitlistLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedbackBanner, setFeedbackBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Modal Crea / Modifica Famiglia
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFamilyId, setEditingFamilyId] = useState<string | null>(null);
  const [familyName, setFamilyName] = useState('');
  const [familyEmail, setFamilyEmail] = useState('');
  const [trialDays, setTrialDays] = useState<string>('7');
  const [familyNotes, setFamilyNotes] = useState('');
  const [sendActivationEmail, setSendActivationEmail] = useState(true);
  const [parentsForm, setParentsForm] = useState<ParentFormRow[]>([makeEmptyParent()]);
  const [studentsForm, setStudentsForm] = useState<StudentFormRow[]>([makeEmptyStudent('media')]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Box riepilogo credenziali appena create (per copiarle su WhatsApp/email)
  const [createdCredentialsText, setCreatedCredentialsText] = useState<string | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const headers = { 'x-user-auth': currentUser.token };
      const [famRes, waitRes] = await Promise.all([
        fetch('/api/admin/families', { headers }),
        fetch('/api/waitlist', { headers }),
      ]);
      if (famRes.ok) {
        const data = await famRes.json();
        setFamilies(data.families || []);
        setOverview(data.overview || null);
      }
      if (waitRes.ok) {
        const data = await waitRes.json();
        setWaitlistLeads(data.leads || []);
      }
    } catch (err) {
      console.error('Admin fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [currentUser.token]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const openCreateModal = (prefill?: { email?: string; schoolLevel?: SchoolLevel }) => {
    setEditingFamilyId(null);
    const defaultName = prefill?.email ? `Famiglia ${prefill.email.split('@')[0]}` : '';
    setFamilyName(defaultName);
    setFamilyEmail(prefill?.email || '');
    setTrialDays('7');
    setFamilyNotes('');
    setSendActivationEmail(true);
    setParentsForm([makeEmptyParent()]);
    // Di default 0 figli: il genitore crea il 1° figlio in autonomia dalla sua Area Genitori con 7 giorni gratis!
    setStudentsForm([]);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (fam: AdminFamilySummary) => {
    setEditingFamilyId(fam.id);
    setFamilyName(fam.name);
    setFamilyEmail(fam.email || '');
    setTrialDays(fam.expiresAt ? 'keep' : 'unlimited');
    setFamilyNotes(fam.notes || '');
    setParentsForm(
      fam.parents.map((p) => ({
        id: p.id,
        name: p.name,
        username: p.username,
        password: '',
      }))
    );
    setStudentsForm(
      fam.students.map((s) => {
        const exp = s.expiresAt !== undefined ? s.expiresAt : fam.expiresAt;
        const plan = s.plan || fam.plan;
        const summary =
          plan === 'founder' || !exp
            ? 'Illimitato'
            : `${plan === 'trial' ? 'Prova' : 'Attivo'} fino al ${new Date(exp).toLocaleDateString('it-IT')}`;
        return {
          id: s.id,
          name: s.name,
          username: s.username,
          password: '',
          avatar: s.avatar || '🎓',
          schoolLevel: s.schoolLevel || 'media',
          highSchoolTrack: s.highSchoolTrack || 'scientifico',
          gradeLabel: s.gradeLabel || '',
          subjects: [...(s.subjects || MIDDLE_SCHOOL_DEFAULT_SUBJECTS)],
          customSubjectInput: '',
          accessDuration: 'keep',
          currentExpirySummary: summary,
        };
      })
    );
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSaveFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!familyName.trim()) {
      setFormError('Inserisci il nome della famiglia.');
      return;
    }
    if (parentsForm.length === 0) {
      setFormError('Serve almeno un genitore.');
      return;
    }

    // Validazione criteri di sicurezza password (lato client immediato)
    for (const p of parentsForm) {
      const pwd = p.password.trim();
      if (!p.id && !pwd) {
        setFormError(`Inserisci una password sicura per il genitore "${p.name || 'nuovo'}".`);
        return;
      }
      if (pwd) {
        const check = validateStrongPassword(pwd);
        if (!check.valid) {
          setFormError(`Password non valida per il genitore "${p.name || p.username}": ${check.error}`);
          return;
        }
      }
    }
    for (const s of studentsForm) {
      const pwd = s.password.trim();
      if (!s.id && !pwd) {
        setFormError(`Inserisci una password sicura per lo studente "${s.name || 'nuovo'}".`);
        return;
      }
      if (pwd) {
        const check = validateStrongPassword(pwd);
        if (!check.valid) {
          setFormError(`Password non valida per lo studente "${s.name || s.username}": ${check.error}`);
          return;
        }
      }
    }

    setSaving(true);
    try {
      const headers = {
        'Content-Type': 'application/json',
        'x-user-auth': currentUser.token,
      };

      const isEdit = !!editingFamilyId;
      const url = isEdit ? `/api/admin/families/${editingFamilyId}` : '/api/admin/families';
      const method = isEdit ? 'PATCH' : 'POST';

      const payload: Record<string, unknown> = {
        name: familyName.trim(),
        email: familyEmail.trim(),
        notes: familyNotes.trim(),
        parents: parentsForm.map((p) => ({
          id: p.id,
          name: p.name.trim(),
          username: p.username.trim(),
          password: p.password.trim(),
        })),
        students: studentsForm.map((s) => ({
          id: s.id,
          name: s.name.trim(),
          username: s.username.trim(),
          password: s.password.trim(),
          avatar: s.avatar,
          schoolLevel: s.schoolLevel,
          highSchoolTrack: s.schoolLevel === 'superiore' ? s.highSchoolTrack : undefined,
          gradeLabel: s.gradeLabel.trim(),
          subjects: s.subjects,
          accessDuration: s.accessDuration,
        })),
      };

      if (!isEdit) {
        // Il profilo genitore non scade mai: l'abbonamento è gestito per singolo figlio
        payload.trialDays = null;
        payload.plan = 'active';
        payload.sendActivationEmail = sendActivationEmail;
      }

      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setFormError(data.error || 'Errore nel salvataggio della famiglia.');
        return;
      }

      // Genera riepilogo credenziali per nuova creazione o se sono state aggiornate password in modifica
      const updatedParentsWithPwd = parentsForm.filter((p) => p.password.trim().length > 0);
      const updatedStudentsWithPwd = studentsForm.filter((s) => s.password.trim().length > 0);

      if (!isEdit) {
        const lines: string[] = [
          `Ciao! Ecco le credenziali per accedere a Socrate (https://www.socratetutor.it/app) — attenzione: Nome utente e Password distinguono MAIUSCOLE e minuscole:`,
          ``,
          `👨‍👩‍👦 Accesso Genitore (Pannello di controllo):`,
          ...parentsForm.map((p) => `• Nome utente: ${p.username.trim()} | Password: ${p.password.trim()}`),
          ``,
          `🎓 Accesso Studente:`,
          ...studentsForm.map(
            (s) =>
              `• ${s.name.trim()} — Nome utente: ${s.username.trim()} | Password: ${s.password.trim()}`
          ),
          ``,
          trialDays !== 'unlimited'
            ? `La prova gratuita dura ${trialDays} giorni senza alcun vincolo. Buon studio!`
            : `Accesso attivo! Buon studio!`,
        ];
        setCreatedCredentialsText(lines.join('\n'));
      } else if (updatedParentsWithPwd.length > 0 || updatedStudentsWithPwd.length > 0) {
        const lines: string[] = [
          `Credenziali aggiornate per ${familyName.trim()} (Nome utente e Password sono case-sensitive):`,
          ...updatedParentsWithPwd.map(
            (p) => `• Genitore ${p.name.trim()} — Username: ${p.username.trim()} | Nuova password: ${p.password.trim()}`
          ),
          ...updatedStudentsWithPwd.map(
            (s) => `• Studente ${s.name.trim()} — Username: ${s.username.trim()} | Nuova password: ${s.password.trim()}`
          ),
        ];
        setCreatedCredentialsText(lines.join('\n'));
      }

      setIsModalOpen(false);
      const pwdUpdatedCount = updatedParentsWithPwd.length + updatedStudentsWithPwd.length;
      const emailSuffix = !isEdit
        ? data.activationEmailSent
          ? ' Email di attivazione inviata al genitore!'
          : familyEmail.trim() && sendActivationEmail
            ? ' (Email non inviata: usa il testo qui sotto)'
            : ''
        : '';
      const newChildSuffix =
        isEdit && data.newChildEmailSent
          ? ' Email di attivazione del nuovo figlio inviata al genitore!'
          : '';
      setFeedbackBanner({
        type: 'ok',
        text: isEdit
          ? `Famiglia "${familyName}" aggiornata${pwdUpdatedCount > 0 ? ` (${pwdUpdatedCount} password salvate)` : ''}.${newChildSuffix}`
          : `Famiglia "${familyName}" creata con successo!${emailSuffix}`,
      });
      await fetchAll();
    } catch {
      setFormError('Errore di rete durante il salvataggio.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPatch = async (familyId: string, body: Record<string, unknown>, okText: string) => {
    try {
      const res = await fetch(`/api/admin/families/${familyId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-user-auth': currentUser.token,
        },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setFeedbackBanner({ type: 'ok', text: okText });
        await fetchAll();
      } else {
        const data = await res.json();
        setFeedbackBanner({ type: 'err', text: data.error || 'Operazione fallita.' });
      }
    } catch {
      setFeedbackBanner({ type: 'err', text: 'Errore di connessione.' });
    }
  };

  const handleDeleteWaitlistLead = async (lead: WaitlistLead) => {
    if (!window.confirm(`Vuoi eliminare "${lead.email}" dalla lista d'attesa?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/waitlist?id=${encodeURIComponent(lead.id)}`, {
        method: 'DELETE',
        headers: { 'x-user-auth': currentUser.token },
      });
      if (res.ok) {
        setWaitlistLeads((prev) => prev.filter((item) => item.id !== lead.id));
        setFeedbackBanner({ type: 'ok', text: `Richiesta di "${lead.email}" eliminata dalla lista d'attesa.` });
      } else {
        const data = await res.json().catch(() => ({}));
        setFeedbackBanner({ type: 'err', text: data.error || 'Errore durante l’eliminazione.' });
      }
    } catch {
      setFeedbackBanner({ type: 'err', text: 'Errore di rete durante l’eliminazione.' });
    }
  };

  const handleDeleteFamily = async (fam: AdminFamilySummary) => {
    if (!window.confirm(`Vuoi davvero eliminare la famiglia "${fam.name}"? Gli account non potranno più accedere.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/families/${fam.id}`, {
        method: 'DELETE',
        headers: { 'x-user-auth': currentUser.token },
      });
      if (res.ok) {
        setFeedbackBanner({ type: 'ok', text: `Famiglia "${fam.name}" eliminata.` });
        await fetchAll();
      }
    } catch {
      setFeedbackBanner({ type: 'err', text: 'Errore durante l’eliminazione.' });
    }
  };

  const toggleStudentSubject = (studentIdx: number, subjectId: string) => {
    setStudentsForm((prev) =>
      prev.map((s, idx) => {
        if (idx !== studentIdx) return s;
        const exists = s.subjects.includes(subjectId);
        const nextSubjects = exists
          ? s.subjects.filter((id) => id !== subjectId)
          : [...s.subjects, subjectId];
        return { ...s, subjects: nextSubjects.length > 0 ? nextSubjects : s.subjects };
      })
    );
  };

  const addCustomSubject = (studentIdx: number) => {
    setStudentsForm((prev) =>
      prev.map((s, idx) => {
        if (idx !== studentIdx) return s;
        const clean = s.customSubjectInput.trim();
        if (!clean) return s;
        const customId = makeCustomSubjectId(clean);
        if (s.subjects.includes(customId)) return { ...s, customSubjectInput: '' };
        return {
          ...s,
          subjects: [...s.subjects, customId],
          customSubjectInput: '',
        };
      })
    );
  };

  const allCatalogSubjects = Object.values(SUBJECTS);

  const handleBillingAction = async (
    familyId: string,
    action: 'send_paypal_invite' | 'renew_30_days',
    confirmMessage?: string,
    studentId?: string
  ) => {
    if (confirmMessage && !window.confirm(confirmMessage)) return;
    setFeedbackBanner(null);
    try {
      const res = await fetch(`/api/admin/families/${familyId}/actions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-auth': currentUser.token,
        },
        body: JSON.stringify({ action, studentId, sendConfirmationEmail: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackBanner({ type: 'err', text: data.error || 'Errore durante l’operazione.' });
        return;
      }
      setFeedbackBanner({ type: 'ok', text: data.message || 'Operazione completata.' });
      await fetchAll();
    } catch {
      setFeedbackBanner({ type: 'err', text: 'Errore di rete durante l’operazione.' });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-sky-500 flex items-center justify-center text-white shadow-md">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold leading-tight">Pannello Admin Socrate</h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Gestione famiglie, credenziali, materie e lista d’attesa
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchAll}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              title="Aggiorna"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuova Famiglia</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 text-xs font-semibold cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Esci</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Feedback Banner */}
        {feedbackBanner && (
          <div
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-sm font-medium ${
              feedbackBanner.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedbackBanner.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedbackBanner.text}</span>
            </div>
            <button type="button" onClick={() => setFeedbackBanner(null)} className="opacity-70 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Box credenziali appena generate */}
        {createdCredentialsText && (
          <div className="p-4 sm:p-5 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-sky-900 dark:text-sky-100">
                📋 Credenziali pronte da inviare al genitore (WhatsApp / Email)
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(createdCredentialsText);
                    setCopiedCreds(true);
                    setTimeout(() => setCopiedCreds(false), 2500);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
                >
                  {copiedCreds ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCreds ? 'Copiato!' : 'Copia testo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCreatedCredentialsText(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <pre className="text-xs bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-sky-200/80 dark:border-slate-800 whitespace-pre-wrap font-mono text-slate-700 dark:text-slate-200">
              {createdCredentialsText}
            </pre>
          </div>
        )}

        {/* KPI Cards: Utenti & Waitlist */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500">Famiglie totali</p>
            <p className="text-2xl font-black mt-1">{overview?.totalFamilies ?? 0}</p>
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
              {overview?.activeFamilies ?? 0} attive ora
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500">Studenti registrati</p>
            <p className="text-2xl font-black mt-1">{overview?.totalStudents ?? 0}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Medie &amp; Superiori</p>
          </div>
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500">Lista d’attesa</p>
            <p className="text-2xl font-black mt-1 text-sky-600 dark:text-sky-400">{waitlistLeads.length}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Richieste dalla landing</p>
          </div>
        </div>

        {/* KPI Globali Attività — Stesso layout live della Home Page */}
        <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                In tempo reale
              </span>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                Statistiche live di Socrate
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Dati reali aggiornati direttamente dalla piattaforma
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-center space-y-0.5">
              <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums">
                {(overview?.totalSessions ?? 0).toLocaleString('it-IT')}
              </div>
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">💬 Chat</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-center space-y-0.5">
              <div className="text-2xl sm:text-3xl font-black text-sky-600 dark:text-sky-400 tabular-nums">
                {(overview?.totalMessages ?? 0).toLocaleString('it-IT')}
              </div>
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">⚡ Messaggi</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-center space-y-0.5">
              <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
                {(overview?.totalQuizzes ?? 0).toLocaleString('it-IT')}
              </div>
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">📝 Verifiche</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-center space-y-0.5">
              <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {(overview?.totalSummaries ?? 0).toLocaleString('it-IT')}
              </div>
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">📄 Riassunti</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-center space-y-0.5">
              <div className="text-2xl sm:text-3xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
                {(overview?.totalInfographics ?? 0).toLocaleString('it-IT')}
              </div>
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">🎨 Infografiche</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-center space-y-0.5">
              <div className="text-2xl sm:text-3xl font-black text-violet-600 dark:text-violet-400 tabular-nums">
                {(overview?.totalMindMaps ?? 0).toLocaleString('it-IT')}
              </div>
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">🧠 Mappe Mentali</div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('families')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'families'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Famiglie ({families.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('waitlist')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'waitlist'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <Mail className="w-4 h-4" />
            <span>Lista d’attesa ({waitlistLeads.length})</span>
          </button>
        </div>

        {/* TAB 1: FAMIGLIE */}
        {activeTab === 'families' && (
          <div className="space-y-4">
            {loading ? (
              <div className="py-12 text-center text-sm text-slate-500">Caricamento famiglie...</div>
            ) : families.length === 0 ? (
              <div className="py-14 px-6 text-center rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 space-y-3">
                <div className="text-4xl">👨‍👩‍👧‍👦</div>
                <h2 className="text-lg font-bold">Nessuna famiglia esterna ancora creata</h2>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Clicca su <strong>Nuova Famiglia</strong> per attivare la prima prova gratuita di 7 giorni con accesso genitore e almeno un figlio.
                </p>
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Crea prima famiglia</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {families.map((fam) => {
                  const statusInfo = getFamilyStatusInfo(fam);
                  return (
                    <div
                      key={fam.id}
                      className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold">{fam.name}</h3>
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusInfo.color}`}>
                              {statusInfo.label}
                            </span>
                            {fam.lastPaymentClickAt && !fam.isBuiltIn && fam.plan !== 'founder' && (
                              <span
                                className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300"
                                title={`Cliccato il ${formatDateTime(fam.lastPaymentClickAt)}`}
                              >
                                💳 Ha cliccato PayPal
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                            {fam.email && <span>📧 {fam.email}</span>}
                            <span>💬 {fam.sessionCount} chat</span>
                            <span>⚡ {fam.messageCount ?? 0} messaggi</span>
                            <span>📝 {fam.quizCount} verifiche</span>
                            <span>📄 {fam.summaryCount ?? 0} riassunti</span>
                            <span>🎨 {fam.infographicCount ?? 0} infografiche</span>
                            <span>🧠 {fam.mindMapCount ?? 0} mappe mentali</span>
                            {fam.expiresAt && <span>⏳ Scade: {formatDateTime(fam.expiresAt)}</span>}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {!fam.isBuiltIn && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleBillingAction(
                                    fam.id,
                                    'renew_30_days',
                                    `Confermi l'attivazione/rinnovo di +30 giorni (senza limiti) per ${fam.name} con email di conferma?`
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shadow-2xs"
                                title="Attiva o rinnova +30 giorni (rimuove limiti prova e invia conferma)"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Attiva +30 gg</span>
                              </button>
                              {fam.email && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleBillingAction(
                                      fam.id,
                                      'send_paypal_invite',
                                      `Inviare l'email con il link PayPal (9,90 € / 30 gg) a ${fam.email}?`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-xs font-bold cursor-pointer"
                                  title="Invia email con link PayPal tracciato"
                                >
                                  <Mail className="w-3.5 h-3.5" />
                                  <span>Link PayPal</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickPatch(fam.id, { extendDays: 7, status: 'active' }, `Prova estesa di +7 giorni per ${fam.name}`)
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 hover:bg-sky-100 text-xs font-bold cursor-pointer"
                              >
                                <Clock className="w-3.5 h-3.5" />
                                <span>+7 gg</span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(fam)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Modifica</span>
                          </button>
                          {!fam.isBuiltIn && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickPatch(
                                    fam.id,
                                    { status: fam.status === 'active' ? 'suspended' : 'active' },
                                    fam.status === 'active' ? `Famiglia ${fam.name} sospesa.` : `Famiglia ${fam.name} riattivata.`
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 text-xs font-semibold cursor-pointer"
                              >
                                {fam.status === 'active' ? (
                                  <>
                                    <PauseCircle className="w-3.5 h-3.5" />
                                    <span>Sospendi</span>
                                  </>
                                ) : (
                                  <>
                                    <PlayCircle className="w-3.5 h-3.5" />
                                    <span>Riattiva</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteFamily(fam)}
                                className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                title="Elimina famiglia"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Genitori & Figli */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Genitori ({fam.parents.length})
                          </p>
                          <div className="space-y-1">
                            {fam.parents.map((p) => (
                              <div
                                key={p.id}
                                className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs"
                              >
                                <span className="font-semibold">👨‍👩‍👦 {p.name}</span>
                                <code className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px]">
                                  @{p.username}
                                </code>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Figli ({fam.students.length})
                          </p>
                          <div className="space-y-1.5">
                            {fam.students.map((s) => {
                              const stuExp = s.expiresAt !== undefined ? s.expiresAt : fam.expiresAt;
                              const stuPlan = s.plan || fam.plan;
                              const isStuUnlimited = stuPlan === 'founder' || !stuExp;
                              const msLeft = stuExp ? new Date(stuExp).getTime() - Date.now() : null;
                              const stuExpired = msLeft !== null && msLeft <= 0;
                              const daysLeft = msLeft !== null ? Math.ceil(msLeft / (1000 * 60 * 60 * 24)) : null;
                              const daysExpiredAgo =
                                msLeft !== null && msLeft <= 0
                                  ? Math.max(0, Math.floor(Math.abs(msLeft) / (1000 * 60 * 60 * 24)))
                                  : null;
                              const expDateStr = stuExp
                                ? new Date(stuExp).toLocaleDateString('it-IT')
                                : null;

                              return (
                                <div
                                  key={s.id}
                                  className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-2"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-semibold">
                                      {s.avatar} {s.name}{' '}
                                      <span className="text-[11px] font-normal text-slate-500">
                                        ({s.schoolLevel === 'superiore' ? 'Superiore' : 'Media'} · {s.gradeLabel})
                                      </span>
                                    </span>
                                    <code className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px]">
                                      @{s.username}
                                    </code>
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/60">
                                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                      <span
                                        className={`px-2 py-0.5 rounded-full font-bold ${
                                          isStuUnlimited
                                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                                            : stuExpired
                                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                            : stuPlan === 'trial'
                                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                        }`}
                                      >
                                        {isStuUnlimited
                                          ? '♾️ Illimitato (Founder)'
                                          : stuExpired
                                          ? `⏸️ Scaduto${daysExpiredAgo ? ` da ${daysExpiredAgo} gg` : ''}${expDateStr ? ` (${expDateStr})` : ''}`
                                          : stuPlan === 'trial'
                                          ? `⏳ Prova • ${daysLeft === 1 ? '1 giorno rimasto' : `${daysLeft} giorni rimasti`} (fino al ${expDateStr})`
                                          : `✅ Attivo • ${daysLeft === 1 ? '1 giorno rimasto' : `${daysLeft} giorni rimasti`} (fino al ${expDateStr})`}
                                      </span>
                                      {s.lastPaymentClickAt && !isStuUnlimited && (
                                        <span className="px-2 py-0.5 rounded-full font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                                          💳 Clic PayPal
                                        </span>
                                      )}
                                    </div>

                                    {!isStuUnlimited && (
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleBillingAction(
                                              fam.id,
                                              'renew_30_days',
                                              `Attivare/rinnovare +30 giorni per ${s.name} (${fam.name}) con email di conferma?`,
                                              s.id
                                            )
                                          }
                                          className="px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                                        >
                                          ✅ +30 gg
                                        </button>
                                        {fam.email && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleBillingAction(
                                                fam.id,
                                                'send_paypal_invite',
                                                `Inviare l'email di pagamento PayPal per ${s.name} a ${fam.email}?`,
                                                s.id
                                              )
                                            }
                                            className="px-2 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-200 text-[10px] font-bold cursor-pointer"
                                          >
                                            📧 Invia mail pagamento
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap gap-1">
                                    {(s.subjects || []).map((subjId) => {
                                      const meta = getSubjectMeta(subjId);
                                      return (
                                        <span
                                          key={subjId}
                                          className="px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px]"
                                        >
                                          {meta.emoji} {meta.name}
                                        </span>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: WAITLIST */}
        {activeTab === 'waitlist' && (
          <div className="space-y-3">
            {waitlistLeads.length === 0 ? (
              <div className="py-12 text-center rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-500">
                Nessuna richiesta in lista d’attesa al momento.
              </div>
            ) : (
              waitlistLeads.map((lead) => {
                const isHighSchool = lead.schoolLevel.toLowerCase().includes('superiore');
                return (
                  <div
                    key={lead.id}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold">{lead.email}</p>
                      <p className="text-xs text-slate-500">
                        Percorso: <strong>{lead.schoolLevel}</strong> · Registrato: {formatDateTime(lead.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          openCreateModal({
                            email: lead.email,
                            schoolLevel: isHighSchool ? 'superiore' : 'media',
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
                      >
                        <span>Attiva prova</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteWaitlistLead(lead)}
                        className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                        title={`Elimina ${lead.email} dalla lista d'attesa`}
                        aria-label={`Elimina ${lead.email} dalla lista d'attesa`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </main>

      {/* MODAL CREA / MODIFICA FAMIGLIA */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-bold">
                {editingFamilyId ? 'Modifica Famiglia' : 'Nuova Famiglia di Prova'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveFamily} className="flex-1 overflow-y-auto p-6 space-y-6">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  {formError}
                </div>
              )}

              <div className="p-3 rounded-xl bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-800/60 text-[11px] text-sky-900 dark:text-sky-200 leading-relaxed">
                <strong>Sicurezza credenziali:</strong> sia <strong>Username</strong> che <strong>Password</strong> sono <strong>case-sensitive</strong> (distinguono MAIUSCOLE e minuscole). Requisiti password: {PASSWORD_POLICY_DESCRIPTION}
              </div>

              {/* Dati Famiglia (il profilo genitore non scade mai: la durata è impostata per singolo figlio) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500">Nome Famiglia *</label>
                  <input
                    type="text"
                    required
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    placeholder="es. Famiglia Rossi"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500">Email Genitore</label>
                  <input
                    type="email"
                    value={familyEmail}
                    onChange={(e) => setFamilyEmail(e.target.value)}
                    placeholder="genitore@email.it"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 -mt-2">
                Il profilo genitore non scade mai: la durata dell&apos;accesso si imposta singolarmente su ciascun figlio qui sotto.
              </p>

              {/* GENITORI (minimo 1) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <span>👨‍👩‍👦 Genitori</span>
                    <span className="text-[11px] font-normal text-slate-500">(almeno 1 con username e password)</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setParentsForm((prev) => [...prev, makeEmptyParent()])}
                    className="text-xs font-bold text-sky-600 hover:text-sky-700 cursor-pointer"
                  >
                    + Aggiungi genitore
                  </button>
                </div>

                {parentsForm.map((p, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-2.5 relative"
                  >
                    <input
                      type="text"
                      required
                      value={p.name}
                      onChange={(e) =>
                        setParentsForm((prev) => prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row)))
                      }
                      placeholder="Nome (es. Marco Rossi)"
                      className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={p.username}
                      onChange={(e) =>
                        setParentsForm((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, username: e.target.value } : row))
                        )
                      }
                      placeholder="Username login (es. marco.rossi)"
                      className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        required={!p.id}
                        value={p.password}
                        onChange={(e) =>
                          setParentsForm((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, password: e.target.value } : row))
                          )
                        }
                        placeholder={p.id ? 'Nuova password sicura (vuoto = mantieni)' : 'Password sicura (es. Socrate26!)'}
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setParentsForm((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, password: generateStrongPassword() } : row))
                          )
                        }
                        title="Genera password sicura"
                        className="px-2 py-2 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        🔑
                      </button>
                      {parentsForm.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setParentsForm((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* FIGLI (facoltativi in creazione: il genitore può creare il 1° figlio gratis in autonomia) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold flex flex-wrap items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-sky-600" />
                    <span>Figli / Studenti</span>
                    <span className="text-[11px] font-normal text-slate-500">
                      (facoltativi in creazione: il genitore può aggiungere il 1° figlio gratis in autonomia)
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      const editingFam = editingFamilyId
                        ? families.find((f) => f.id === editingFamilyId)
                        : null;
                      const defaultDur: StudentDurationOption =
                        editingFam?.isBuiltIn || editingFam?.plan === 'founder'
                          ? 'unlimited'
                          : !editingFamilyId && studentsForm.length === 0
                            ? '7'
                            : '30';
                      setStudentsForm((prev) => [makeEmptyStudent('media', defaultDur), ...prev]);
                    }}
                    className="text-xs font-bold text-sky-600 hover:text-sky-700 cursor-pointer shrink-0"
                  >
                    + Aggiungi figlio
                  </button>
                </div>

                {studentsForm.map((s, idx) => (
                  <div
                    key={s.id || `new-${idx}`}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                        {s.id ? `Studente: ${s.name || `#${idx + 1}`}` : '✨ Nuovo studente'}
                        {s.currentExpirySummary && (
                          <span className="ml-2 font-normal text-[11px] text-slate-400">
                            ({s.currentExpirySummary})
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-2.5">
                        <select
                          value={s.accessDuration}
                          onChange={(e) => {
                            const val = e.target.value as StudentDurationOption;
                            setStudentsForm((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, accessDuration: val } : row))
                            );
                          }}
                          aria-label={`Durata accesso Studente #${idx + 1}`}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                        >
                          {s.id && <option value="keep">Mantieni scadenza attuale</option>}
                          <option value="7">Prova gratuita 7 giorni</option>
                          <option value="14">Prova estesa 14 giorni</option>
                          <option value="30">Attivo 30 giorni</option>
                          <option value="90">Attivo 90 giorni</option>
                          <option value="365">Attivo 1 anno</option>
                          <option value="unlimited">Illimitato (Founder)</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              s.id &&
                              !window.confirm(
                                `Vuoi davvero rimuovere il profilo di "${s.name || 'questo studente'}"? Al salvataggio le credenziali saranno disattivate e verrà inviata l'email di conferma.`
                              )
                            ) {
                              return;
                            }
                            setStudentsForm((prev) => prev.filter((_, i) => i !== idx));
                          }}
                          className="text-xs font-semibold text-rose-500 hover:underline cursor-pointer"
                        >
                          Rimuovi
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        required
                        value={s.name}
                        onChange={(e) =>
                          setStudentsForm((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                          )
                        }
                        placeholder="Nome figlio (es. Sofia)"
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                      <input
                        type="text"
                        required
                        value={s.username}
                        onChange={(e) =>
                          setStudentsForm((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, username: e.target.value } : row))
                          )
                        }
                        placeholder="Username login (es. sofia.r)"
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          required={!s.id}
                          value={s.password}
                          onChange={(e) =>
                            setStudentsForm((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, password: e.target.value } : row))
                            )
                          }
                          placeholder={s.id ? 'Nuova password sicura (opzionale)' : 'Password sicura (es. Studio26!)'}
                          className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setStudentsForm((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, password: generateStrongPassword() } : row))
                            )
                          }
                          title="Genera password sicura"
                          className="px-2 py-2 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-[11px] font-bold cursor-pointer shrink-0"
                        >
                          🔑
                        </button>
                      </div>
                    </div>

                    {/* Scuola Media vs Superiore */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <select
                        value={s.schoolLevel}
                        onChange={(e) => {
                          const lvl = e.target.value as SchoolLevel;
                          setStudentsForm((prev) =>
                            prev.map((row, i) => {
                              if (i !== idx) return row;
                              return {
                                ...row,
                                schoolLevel: lvl,
                                gradeLabel:
                                  lvl === 'superiore'
                                    ? HIGH_SCHOOL_TRACKS[row.highSchoolTrack].label
                                    : 'Scuola Media',
                                subjects:
                                  lvl === 'superiore'
                                    ? [...HIGH_SCHOOL_TRACKS[row.highSchoolTrack].defaultSubjects]
                                    : [...MIDDLE_SCHOOL_DEFAULT_SUBJECTS],
                              };
                            })
                          );
                        }}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                      >
                        <option value="media">Scuola Media</option>
                        <option value="superiore">Scuola Superiore</option>
                      </select>

                      {s.schoolLevel === 'superiore' && (
                        <select
                          value={s.highSchoolTrack}
                          onChange={(e) => {
                            const track = e.target.value as HighSchoolTrackId;
                            setStudentsForm((prev) =>
                              prev.map((row, i) => {
                                if (i !== idx) return row;
                                return {
                                  ...row,
                                  highSchoolTrack: track,
                                  gradeLabel: HIGH_SCHOOL_TRACKS[track].label,
                                  subjects: [...HIGH_SCHOOL_TRACKS[track].defaultSubjects],
                                };
                              })
                            );
                          }}
                          className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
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
                        value={s.gradeLabel}
                        onChange={(e) =>
                          setStudentsForm((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, gradeLabel: e.target.value } : row))
                          )
                        }
                        placeholder="Classe (es. 2ª Media o 3ª Scientifico)"
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                    </div>

                    {/* Selettore Materie */}
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Stanze materie attive ({s.subjects.length}) — clicca per attivare/disattivare:</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {allCatalogSubjects.map((subj) => {
                          const active = s.subjects.includes(subj.id);
                          return (
                            <button
                              key={subj.id}
                              type="button"
                              onClick={() => toggleStudentSubject(idx, subj.id)}
                              className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                                active
                                  ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-sky-400'
                              }`}
                            >
                              {subj.emoji} {subj.name}
                            </button>
                          );
                        })}

                        {/* Eventuali materie personalizzate già aggiunte */}
                        {s.subjects
                          .filter((id) => !SUBJECTS[id])
                          .map((customId) => {
                            const meta = getSubjectMeta(customId);
                            return (
                              <button
                                key={customId}
                                type="button"
                                onClick={() => toggleStudentSubject(idx, customId)}
                                className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-indigo-600 text-white border border-indigo-600 cursor-pointer"
                              >
                                {meta.emoji} {meta.name} ×
                              </button>
                            );
                          })}
                      </div>

                      {/* Aggiungi materia custom */}
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={s.customSubjectInput}
                          onChange={(e) =>
                            setStudentsForm((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, customSubjectInput: e.target.value } : row
                              )
                            )
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addCustomSubject(idx);
                            }
                          }}
                          placeholder="Manca una materia? Scrivila qui (es. Elettrotecnica, Diritto Privato)..."
                          className="flex-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => addCustomSubject(idx)}
                          className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-xs font-bold cursor-pointer"
                        >
                          + Aggiungi
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {!editingFamilyId && (
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendActivationEmail}
                    onChange={(e) => setSendActivationEmail(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  <span>
                    <strong>Invia automaticamente l’email di attivazione</strong> al genitore con credenziali, materie iniziali e guida per personalizzare le materie nell’Area Genitori.
                  </span>
                </label>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-sm font-bold shadow-sm cursor-pointer"
                >
                  {saving ? 'Salvataggio...' : editingFamilyId ? 'Salva modifiche' : 'Crea Famiglia'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
