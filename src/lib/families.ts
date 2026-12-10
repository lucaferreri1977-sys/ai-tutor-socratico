import { getFirestoreDb, TUTOR_FAMILIES_COLLECTION } from './firebase-admin';
import {
  DEFAULT_FAMILY_ID,
  FamilyRecord,
  FamilyParentRecord,
  FamilyStudentRecord,
  STUDENTS,
  StudentProfile,
  buildStudentProfileFromRecord,
} from './types';

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase().replace(/\s+/g, '');
}

export function getReservedUsernames(): Set<string> {
  const adminUser = normalizeUsername(process.env.ADMIN_USERNAME || 'admin');
  return new Set([adminUser, 'admin', 'alessio', 'mattia', 'genitori']);
}

export async function listAllFamilies(): Promise<FamilyRecord[]> {
  const db = getFirestoreDb();
  const snap = await db.collection(TUTOR_FAMILIES_COLLECTION).get();
  return snap.docs
    .map((doc) => ({ id: doc.id, ...(doc.data() as Omit<FamilyRecord, 'id'>) }))
    .sort((a, b) => {
      const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tB - tA;
    });
}

export async function getFamilyById(familyId: string): Promise<FamilyRecord | null> {
  if (!familyId || familyId === DEFAULT_FAMILY_ID) return null;
  const db = getFirestoreDb();
  const doc = await db.collection(TUTOR_FAMILIES_COLLECTION).doc(familyId).get();
  if (!doc.exists) return null;
  return { id: doc.id, ...(doc.data() as Omit<FamilyRecord, 'id'>) };
}

export async function getFamilyStudentsForDisplay(familyId: string): Promise<StudentProfile[]> {
  if (familyId === DEFAULT_FAMILY_ID) {
    return [STUDENTS.alessio, STUDENTS.mattia];
  }
  const fam = await getFamilyById(familyId);
  if (!fam) return [];
  return (fam.students || []).map(buildStudentProfileFromRecord);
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
  const reserved = getReservedUsernames();
  const seen = new Set<string>();

  for (const u of usernames) {
    const norm = normalizeUsername(u);
    if (!norm || norm.length < 3) {
      return { ok: false, conflict: `Username "${u}" non valido (minimo 3 caratteri, senza spazi).` };
    }
    if (reserved.has(norm)) {
      return { ok: false, conflict: `Lo username "${norm}" è riservato dal sistema.` };
    }
    if (seen.has(norm)) {
      return { ok: false, conflict: `Lo username "${norm}" è duplicato nella stessa famiglia.` };
    }
    seen.add(norm);
  }

  const families = await listAllFamilies();
  for (const fam of families) {
    if (excludeFamilyId && fam.id === excludeFamilyId) continue;
    for (const p of fam.parents || []) {
      const existing = normalizeUsername(p.username);
      if (seen.has(existing)) {
        return { ok: false, conflict: `Lo username "${existing}" è già in uso da un'altra famiglia.` };
      }
    }
    for (const s of fam.students || []) {
      const existing = normalizeUsername(s.username);
      if (seen.has(existing)) {
        return { ok: false, conflict: `Lo username "${existing}" è già in uso da un'altra famiglia.` };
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
    })),
  };
}
