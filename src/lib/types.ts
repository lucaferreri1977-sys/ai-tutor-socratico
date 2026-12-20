export {
  SUBJECTS,
  MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
  HIGH_SCHOOL_TRACKS,
  getSubjectMeta,
  makeCustomSubjectId,
} from './subjects';
export type { SchoolLevel, HighSchoolTrackId, SubjectMeta } from './subjects';

import type { SchoolLevel, HighSchoolTrackId } from './subjects';
import { MIDDLE_SCHOOL_DEFAULT_SUBJECTS } from './subjects';

export type SubjectId = string;
export type StudentId = string;
export type UserRole = 'admin' | 'parent' | 'student' | 'alessio' | 'mattia';

export interface StudentProfile {
  id: StudentId;
  username?: string;
  name: string;
  avatar: string;
  schoolLevel: SchoolLevel;
  highSchoolTrack?: HighSchoolTrackId;
  grade: string;
  themeColor: string;
  welcomeMessage: string;
  subjects: SubjectId[];
}

export interface AuthSession {
  role: UserRole;
  familyId: string;
  familyName?: string;
  userId?: string;
  username?: string;
  name: string;
  avatar: string;
  token: string;
  // Per gli studenti
  studentId?: StudentId;
  schoolLevel?: SchoolLevel;
  highSchoolTrack?: HighSchoolTrackId;
  gradeLabel?: string;
  subjects?: SubjectId[];
  // Per i genitori: elenco dei figli della propria famiglia
  students?: StudentProfile[];
  // Scadenza prova gratuita (ISO) se presente
  expiresAt?: string | null;
}

export interface FamilyParentRecord {
  id: string;
  username: string;
  name: string;
  passwordHash: string;
}

export interface FamilyStudentRecord {
  id: string;
  username: string;
  name: string;
  avatar: string;
  passwordHash: string;
  schoolLevel: SchoolLevel;
  highSchoolTrack?: HighSchoolTrackId;
  gradeLabel: string;
  subjects: SubjectId[];
  // Abbonamento indipendente per singolo figlio (fallback sui campi famiglia per retrocompatibilità)
  plan?: 'trial' | 'active' | 'founder';
  status?: 'active' | 'suspended';
  expiresAt?: string | null;
  lastPaymentClickAt?: string | null;
  trialReminderSentAt?: string | null;
  trialExpiredEmailSentAt?: string | null;
  renewalReminderSentAt?: string | null;
  renewalExpiredEmailSentAt?: string | null;
}

export function resolveStudentSubscription(
  family: Pick<FamilyRecord, 'plan' | 'status' | 'expiresAt'>,
  student: Pick<FamilyStudentRecord, 'plan' | 'status' | 'expiresAt'>
): {
  plan: 'trial' | 'active' | 'founder';
  status: 'active' | 'suspended';
  expiresAt: string | null;
} {
  const plan = student.plan || family.plan || 'trial';
  const status = student.status || family.status || 'active';
  const expiresAt =
    student.expiresAt !== undefined ? student.expiresAt : family.expiresAt || null;
  return { plan, status, expiresAt };
}

export interface FamilyRecord {
  id: string;
  name: string;
  email?: string;
  plan: 'trial' | 'active' | 'founder';
  status: 'active' | 'suspended';
  expiresAt: string | null;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  lastPaymentClickAt?: string | null;
  trialReminderSentAt?: string | null;
  trialExpiredEmailSentAt?: string | null;
  renewalReminderSentAt?: string | null;
  renewalExpiredEmailSentAt?: string | null;
  // true non appena il primo figlio ha attivato la prova gratuita (impedisce di riavere 7 giorni gratis su figli successivi)
  trialUsed?: boolean;
  parents: FamilyParentRecord[];
  students: FamilyStudentRecord[];
}

// Famiglia integrata di default (Alessio & Mattia) per retrocompatibilità totale
export const DEFAULT_FAMILY_ID = 'default';

export const STUDENTS: Record<string, StudentProfile> = {
  alessio: {
    id: 'alessio',
    username: 'alessio',
    name: 'Alessio',
    avatar: '👦',
    schoolLevel: 'media',
    grade: '3ª Media',
    themeColor: 'sky',
    welcomeMessage: 'Ciao Alessio! Sono Socrate, pronto a darti una mano con i compiti. Cosa studiamo oggi?',
    subjects: MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
  },
  mattia: {
    id: 'mattia',
    username: 'mattia',
    name: 'Mattia',
    avatar: '🧒',
    schoolLevel: 'media',
    grade: '3ª Media',
    themeColor: 'indigo',
    welcomeMessage: 'Ciao Mattia! Sono Socrate, il tuo compagno di studio. Su quale argomento ci concentriamo?',
    subjects: MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
  },
};

export function buildStudentProfileFromRecord(
  student: Pick<
    FamilyStudentRecord,
    'id' | 'username' | 'name' | 'avatar' | 'schoolLevel' | 'highSchoolTrack' | 'gradeLabel' | 'subjects'
  >
): StudentProfile {
  return {
    id: student.id,
    username: student.username,
    name: student.name,
    avatar: student.avatar || '🎓',
    schoolLevel: student.schoolLevel || 'media',
    highSchoolTrack: student.highSchoolTrack,
    grade: student.gradeLabel || (student.schoolLevel === 'superiore' ? 'Scuola Superiore' : 'Scuola Media'),
    themeColor: student.schoolLevel === 'superiore' ? 'indigo' : 'sky',
    welcomeMessage: `Ciao ${student.name}! Sono Socrate, il tuo tutor personale. Su quale argomento ci concentriamo oggi?`,
    subjects:
      Array.isArray(student.subjects) && student.subjects.length > 0
        ? student.subjects
        : MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
  };
}

export interface ChatSessionSummary {
  id: string;
  familyId?: string;
  studentId: StudentId;
  studentName: string;
  subject?: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

export interface QuizDiagram {
  type:
    | 'circle'
    | 'annulus'
    | 'sector'
    | 'inscribed_circle'
    | 'right_triangle'
    | 'triangle'
    | 'rectangle'
    | 'square'
    | 'trapezoid'
    | 'rhombus'
    | 'cartesian'
    | 'fraction_bar'
    | 'bar_chart'
    | 'timeline'
    | 'cause_effect'
    | 'wiki_image';
  caption?: string;
  // Geometria circolare
  radiusLabel?: string;
  diameterLabel?: string;
  outerRadiusLabel?: string;
  innerRadiusLabel?: string;
  angleDeg?: number;
  angleLabel?: string;
  sideLabel?: string;
  shaded?: 'circle' | 'outside' | 'inside';
  // Poligoni
  aLabel?: string;
  bLabel?: string;
  cLabel?: string;
  baseLabel?: string;
  heightLabel?: string;
  leftLabel?: string;
  rightLabel?: string;
  widthLabel?: string;
  diagonalLabel?: string;
  baseMajorLabel?: string;
  baseMinorLabel?: string;
  d1Label?: string;
  d2Label?: string;
  // Piano cartesiano
  points?: Array<{ label: string; x: number; y: number }>;
  connect?: boolean;
  // Frazioni visive
  numerator?: number;
  denominator?: number;
  // Grafico a barre (Scienze / Geografia / Statistica)
  bars?: Array<{ label: string; value: number }>;
  unit?: string;
  // Linea del tempo (Storia / Scienze / Letteratura)
  events?: Array<{ date: string; label: string }>;
  // Schema Causa -> Evento -> Conseguenza (Storia / Scienze / Geografia)
  cause?: string;
  event?: string;
  effect?: string;
  eventLabel?: string;
  // Immagine reale verificata da Wikipedia/Wikimedia (Opere d'arte, monumenti, personaggi storici)
  wikiQuery?: string;
}

export interface QuizQuestion {
  id: string;
  type?: 'multiple_choice' | 'open';
  question: string;
  diagram?: QuizDiagram | null;
  options: string[];
  correctOptionIndex: number;
  expectedAnswer?: string;
  explanation: string;
  hint?: string;
}

export interface QuizAnswer {
  questionIndex: number;
  questionType?: 'multiple_choice' | 'open';
  questionText: string;
  selectedOption: number;
  correctOption: number;
  userAnswerText?: string;
  expectedAnswer?: string;
  openStatus?: 'correct' | 'partial' | 'wrong';
  pointsEarned?: number;
  isCorrect: boolean;
  explanation: string;
  usedHint?: boolean;
}

export interface ReinforcementRecapPoint {
  concept: string;
  summary: string;
  tip?: string;
}

export interface QuizTestRecord {
  id: string;
  familyId?: string;
  studentId: StudentId;
  studentName: string;
  subject: SubjectId;
  subjectName: string;
  topic: string;
  score: number;
  maxScore: number;
  grade: number; // Voto in decimi (es. 8 o 10)
  percentage: number;
  answers: QuizAnswer[];
  feedback: string;
  completedAt: string;
  masteryCompleted?: boolean;
  reinforcementScore?: {
    recoveredCount: number;
    totalToRecover: number;
    completedAt: string;
  };
}
