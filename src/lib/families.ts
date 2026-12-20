import crypto from 'crypto';
import { getFirestoreDb, TUTOR_FAMILIES_COLLECTION } from './firebase-admin';
import { hashPassword } from './auth-token';
import {
  DEFAULT_FAMILY_ID,
  FamilyRecord,
  FamilyParentRecord,
  FamilyStudentRecord,
  MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
  STUDENTS,
  StudentProfile,
  buildStudentProfileFromRecord,
} from './types';

// Case-sensitive: rimuove solo spazi iniziali/finali e interni, preservando MAIUSCOLE e minuscole
export function normalizeUsername(username: string): string {
  return username.trim().replace(/\s+/g, '');
}

export function getReservedUsernames(excludeFamilyId?: string): Set<string> {
  const adminUser = normalizeUsername(process.env.ADMIN_USERNAME || 'admin').toLowerCase();
  if (excludeFamilyId === DEFAULT_FAMILY_ID) {
    return new Set([adminUser, 'admin']);
  }
  return new Set([adminUser, 'admin', 'alessio', 'mattia', 'genitori']);
}

export function buildDefaultFamilySeed(): FamilyRecord {
  const randomFallback = () => crypto.randomBytes(16).toString('hex');
  const passAlessio = (process.env.PASSWORD_ALESSIO || '').trim() || randomFallback();
  const passMattia = (process.env.PASSWORD_MATTIA || '').trim() || randomFallback();
  const passParent =
    (process.env.PARENT_PASSWORD || process.env.PARENT_PIN || '').trim() || randomFallback();
  const now = new Date().toISOString();

  return {
    id: DEFAULT_FAMILY_ID,
    name: 'Famiglia Ferreri (Principale)',
    email: 'info@socratetutor.it',
    plan: 'founder',
    status: 'active',
    expiresAt: null,
    notes: 'Famiglia principale.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: now,
    parents: [
      {
        id: 'parent-default',
        username: 'genitori',
        name: 'Genitori',
        passwordHash: hashPassword(passParent),
      },
    ],
    students: [
      {
        id: 'alessio',
        username: 'alessio',
        name: 'Alessio',
        avatar: '👦',
        passwordHash: hashPassword(passAlessio),
        schoolLevel: 'media',
        gradeLabel: '3ª Media',
        subjects: [...MIDDLE_SCHOOL_DEFAULT_SUBJECTS],
      },
      {
        id: 'mattia',
        username: 'mattia',
        name: 'Mattia',
        avatar: '🧒',
        passwordHash: hashPassword(passMattia),
        schoolLevel: 'media',
        gradeLabel: '3ª Media',
        subjects: [...MIDDLE_SCHOOL_DEFAULT_SUBJECTS],
      },
    ],
  };
}

export async function ensureDefaultFamilyRecord(): Promise<FamilyRecord> {
  const db = getFirestoreDb();
  const ref = db.collection(TUTOR_FAMILIES_COLLECTION).doc(DEFAULT_FAMILY_ID);
  const snap = await ref.get();
  if (snap.exists) {
    return { id: snap.id, ...(snap.data() as Omit<FamilyRecord, 'id'>) };
  }
  const seed = buildDefaultFamilySeed();
  await ref.set(seed);
  return seed;
}

export async function listAllFamilies(): Promise<FamilyRecord[]> {
  const db = getFirestoreDb();
  const snap = await db.collection(TUTOR_FAMILIES_COLLECTION).get();
  return snap.docs
    .map((doc) => ({ id: doc.id, ...(doc.data() as Omit<FamilyRecord, 'id'>) }))
    .sort((a, b) => {
      if (a.id === DEFAULT_FAMILY_ID) return -1;
      if (b.id === DEFAULT_FAMILY_ID) return 1;
      const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tB - tA;
    });
}

export async function getFamilyById(familyId: string): Promise<FamilyRecord | null> {
  if (!familyId) return null;
  if (familyId === DEFAULT_FAMILY_ID) {
    return ensureDefaultFamilyRecord();
  }
  const db = getFirestoreDb();
  const doc = await db.collection(TUTOR_FAMILIES_COLLECTION).doc(familyId).get();
  if (!doc.exists) return null;
  return { id: doc.id, ...(doc.data() as Omit<FamilyRecord, 'id'>) };
}

export async function getFamilyStudentsForDisplay(familyId: string): Promise<StudentProfile[]> {
  const fam = await getFamilyById(familyId);
  if (fam && Array.isArray(fam.students) && fam.students.length > 0) {
    return fam.students.map(buildStudentProfileFromRecord);
  }
  if (familyId === DEFAULT_FAMILY_ID) {
    return [STUDENTS.alessio, STUDENTS.mattia];
  }
  return [];
}

export interface FoundAccount {
  type: 'parent' | 'student';
  family: FamilyRecord;
  parent?: FamilyParentRecord;
  student?: FamilyStudentRecord;
}

export async function findAccountByUsername(rawUsername: string): Promise<FoundAccount | null> {
  const target = normalizeUsername(rawUsername);
  if (!target) return null;

  const families = await listAllFamilies();
  for (const family of families) {
    // Confronto STRICT case-sensitive sullo username
    const parent = (family.parents || []).find((p) => normalizeUsername(p.username) === target);
    if (parent) {
      return { type: 'parent', family, parent };
    }
    const student = (family.students || []).find((s) => normalizeUsername(s.username) === target);
    if (student) {
      return { type: 'student', family, student };
    }
  }
  return null;
}

export async function checkUsernamesAvailability(
  usernames: string[],
  excludeFamilyId?: string
): Promise<{ ok: boolean; conflict?: string }> {
  const reserved = getReservedUsernames(excludeFamilyId);
  const seenLower = new Set<string>();

  for (const u of usernames) {
    const norm = normalizeUsername(u);
    const lower = norm.toLowerCase();
    if (!norm || norm.length < 3) {
      return { ok: false, conflict: `Username "${u}" non valido (minimo 3 caratteri, senza spazi).` };
    }
    if (reserved.has(lower)) {
      return { ok: false, conflict: `Lo username "${norm}" è riservato dal sistema.` };
    }
    if (seenLower.has(lower)) {
      return { ok: false, conflict: `Lo username "${norm}" è duplicato nella stessa famiglia.` };
    }
    seenLower.add(lower);
  }

  const families = await listAllFamilies();
  for (const fam of families) {
    if (excludeFamilyId && fam.id === excludeFamilyId) continue;
    for (const p of fam.parents || []) {
      const existingLower = normalizeUsername(p.username).toLowerCase();
      if (seenLower.has(existingLower)) {
        return { ok: false, conflict: `Lo username "${p.username}" è già in uso da un'altra famiglia.` };
      }
    }
    for (const s of fam.students || []) {
      const existingLower = normalizeUsername(s.username).toLowerCase();
      if (seenLower.has(existingLower)) {
        return { ok: false, conflict: `Lo username "${s.username}" è già in uso da un'altra famiglia.` };
      }
    }
  }

  return { ok: true };
}

export function sanitizeFamilyForAdmin(family: FamilyRecord) {
  return {
    id: family.id,
    name: family.name,
    email: family.email || '',
    plan: family.plan,
    status: family.status,
    expiresAt: family.expiresAt || null,
    notes: family.notes || '',
    createdAt: family.createdAt,
    updatedAt: family.updatedAt,
    parents: (family.parents || []).map((p) => ({
      id: p.id,
      username: p.username,
      name: p.name,
    })),
    students: (family.students || []).map((s) => ({
      id: s.id,
      username: s.username,
      name: s.name,
      avatar: s.avatar,
      schoolLevel: s.schoolLevel,
      highSchoolTrack: s.highSchoolTrack,
      gradeLabel: s.gradeLabel,
      subjects: s.subjects,
      plan: s.plan || family.plan,
      status: s.status || family.status,
      expiresAt: s.expiresAt !== undefined ? s.expiresAt : family.expiresAt || null,
      lastPaymentClickAt: s.lastPaymentClickAt || null,
    })),
  };
}

/**
 * Legge in diretta da Firestore il livello scolastico aggiornato (Medie / Superiori + indirizzo)
 * dello studente, così eventuali modifiche dal Pannello Genitori hanno effetto immediato ovunque
 * senza dover rifare il login.
 */
export async function resolveLiveStudentSchoolContext(
  familyId: string | undefined,
  studentId: string | undefined,
  fallback?: { schoolLevel?: 'media' | 'superiore'; gradeLabel?: string }
): Promise<{ schoolLevel: 'media' | 'superiore'; gradeLabel: string }> {
  const defaultLevel: 'media' | 'superiore' =
    fallback?.schoolLevel === 'superiore' ? 'superiore' : 'media';
  const defaultGrade =
    fallback?.gradeLabel || (defaultLevel === 'superiore' ? 'Scuola Superiore' : 'Scuola Media');

  if (!familyId || !studentId || familyId === '__admin__') {
    return { schoolLevel: defaultLevel, gradeLabel: defaultGrade };
  }

  try {
    const family = await getFamilyById(familyId);
    const stu = family?.students?.find((s) => s.id === studentId);
    if (stu) {
      const liveLevel: 'media' | 'superiore' =
        stu.schoolLevel === 'superiore' ? 'superiore' : 'media';
      const liveGrade =
        stu.gradeLabel?.trim() || (liveLevel === 'superiore' ? 'Scuola Superiore' : 'Scuola Media');
      return { schoolLevel: liveLevel, gradeLabel: liveGrade };
    }
  } catch {
    // Fallback silenzioso al contesto del token in caso di errore temporaneo
  }

  return { schoolLevel: defaultLevel, gradeLabel: defaultGrade };
}
