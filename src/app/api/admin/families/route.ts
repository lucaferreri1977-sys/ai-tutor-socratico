import { NextRequest } from 'next/server';
import {
  getFirestoreDb,
  TUTOR_FAMILIES_COLLECTION,
  TUTOR_SESSIONS_COLLECTION,
  TUTOR_QUIZZES_COLLECTION,
} from '@/lib/firebase-admin';
import { isAdminAuthorized } from '@/lib/auth-check';
import { hashPassword } from '@/lib/auth-token';
import {
  checkUsernamesAvailability,
  listAllFamilies,
  normalizeUsername,
  sanitizeFamilyForAdmin,
} from '@/lib/families';
import {
  FamilyRecord,
  FamilyParentRecord,
  FamilyStudentRecord,
  HIGH_SCHOOL_TRACKS,
  HighSchoolTrackId,
  MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
  SchoolLevel,
} from '@/lib/types';

export const runtime = 'nodejs';

interface ParentInput {
  id?: string;
  username: string;
  name: string;
  password: string;
}

interface StudentInput {
  id?: string;
  username: string;
  name: string;
  avatar?: string;
  password: string;
  schoolLevel: SchoolLevel;
  highSchoolTrack?: HighSchoolTrackId;
  gradeLabel?: string;
  subjects?: string[];
}

export async function GET(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return new Response(JSON.stringify({ error: 'Accesso riservato all’amministratore.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const db = getFirestoreDb();
    const [families, sessionsSnap, quizzesSnap] = await Promise.all([
      listAllFamilies(),
      db.collection(TUTOR_SESSIONS_COLLECTION).select('familyId', 'studentId').get(),
      db.collection(TUTOR_QUIZZES_COLLECTION).select('familyId', 'studentId').get(),
    ]);

    const sessionsByFamily: Record<string, number> = {};
    sessionsSnap.docs.forEach((doc) => {
      const fid = (doc.data().familyId as string) || 'default';
      sessionsByFamily[fid] = (sessionsByFamily[fid] || 0) + 1;
    });

    const quizzesByFamily: Record<string, number> = {};
    quizzesSnap.docs.forEach((doc) => {
      const fid = (doc.data().familyId as string) || 'default';
      quizzesByFamily[fid] = (quizzesByFamily[fid] || 0) + 1;
    });

    const enrichedFamilies = families.map((f) => ({
      ...sanitizeFamilyForAdmin(f),
      isBuiltIn: false,
      sessionCount: sessionsByFamily[f.id] || 0,
      quizCount: quizzesByFamily[f.id] || 0,
    }));

    // Includi anche la Famiglia di default integrata (Alessio & Mattia) così è sempre visibile nel Pannello Admin
    const builtInDefaultFamily = {
      id: 'default',
      name: 'Famiglia Ferreri (Principale)',
      email: 'info@socratetutor.it',
      plan: 'founder' as const,
      status: 'active' as const,
      expiresAt: null,
      notes: 'Famiglia principale configurata tramite variabili d’ambiente.',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: new Date().toISOString(),
      isBuiltIn: true,
      sessionCount: sessionsByFamily['default'] || 0,
      quizCount: quizzesByFamily['default'] || 0,
      parents: [
        { id: 'parent-default', username: 'genitori', name: 'Genitori' },
      ],
      students: [
        {
          id: 'alessio',
          username: 'alessio',
          name: 'Alessio',
          avatar: '👦',
          schoolLevel: 'media' as const,
          gradeLabel: '3ª Media',
          subjects: MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
        },
        {
          id: 'mattia',
          username: 'mattia',
          name: 'Mattia',
          avatar: '🧒',
          schoolLevel: 'media' as const,
          gradeLabel: '3ª Media',
          subjects: MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
        },
      ],
    };

    const allFamiliesForAdmin = [builtInDefaultFamily, ...enrichedFamilies];

    return new Response(
      JSON.stringify({
        families: allFamiliesForAdmin,
        overview: {
          totalFamilies: allFamiliesForAdmin.length,
          activeFamilies:
            1 +
            families.filter(
              (f) => f.status === 'active' && (!f.expiresAt || new Date(f.expiresAt).getTime() > Date.now())
            ).length,
          totalStudents: 2 + families.reduce((acc, f) => acc + (f.students?.length || 0), 0),
          totalSessions: sessionsSnap.size,
          totalQuizzes: quizzesSnap.size,
          defaultFamilySessions: sessionsByFamily['default'] || 0,
          defaultFamilyQuizzes: quizzesByFamily['default'] || 0,
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Admin GET families error:', error);
    return new Response(JSON.stringify({ error: 'Errore nel caricamento delle famiglie.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return new Response(JSON.stringify({ error: 'Accesso riservato all’amministratore.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await req.json()) as {
      name?: string;
      email?: string;
      plan?: 'trial' | 'active' | 'founder';
      trialDays?: number | null;
      notes?: string;
      parents?: ParentInput[];
      students?: StudentInput[];
    };

    const familyName = (body.name || '').trim();
    if (!familyName) {
      return new Response(JSON.stringify({ error: 'Inserisci il nome della famiglia.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const parentsInput = Array.isArray(body.parents) ? body.parents : [];
    const studentsInput = Array.isArray(body.students) ? body.students : [];

    if (parentsInput.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Ogni famiglia deve avere almeno un genitore con username e password.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (studentsInput.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Ogni famiglia deve avere almeno un figlio con username e password.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Validazione campi obbligatori
    for (const p of parentsInput) {
      if (!p.name?.trim() || !p.username?.trim() || !p.password?.trim()) {
        return new Response(
          JSON.stringify({ error: 'Tutti i genitori devono avere nome, username e password.' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (p.password.trim().length < 4) {
        return new Response(
          JSON.stringify({ error: `La password per il genitore "${p.name}" deve avere almeno 4 caratteri.` }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    for (const s of studentsInput) {
      if (!s.name?.trim() || !s.username?.trim() || !s.password?.trim()) {
        return new Response(
          JSON.stringify({ error: 'Tutti i figli devono avere nome, username e password.' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (s.password.trim().length < 4) {
        return new Response(
          JSON.stringify({ error: `La password per lo studente "${s.name}" deve avere almeno 4 caratteri.` }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    const allUsernames = [
      ...parentsInput.map((p) => p.username),
      ...studentsInput.map((s) => s.username),
    ];
    const availability = await checkUsernamesAvailability(allUsernames);
    if (!availability.ok) {
      return new Response(JSON.stringify({ error: availability.conflict }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const familyId = `fam-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    let expiresAt: string | null = null;
    if (body.trialDays && Number(body.trialDays) > 0) {
      const exp = new Date(now.getTime() + Number(body.trialDays) * 24 * 60 * 60 * 1000);
      expiresAt = exp.toISOString();
    }

    const parents: FamilyParentRecord[] = parentsInput.map((p, idx) => ({
      id: p.id || `par-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      username: normalizeUsername(p.username),
      name: p.name.trim(),
      passwordHash: hashPassword(p.password.trim()),
    }));

    const students: FamilyStudentRecord[] = studentsInput.map((s, idx) => {
      const schoolLevel: SchoolLevel = s.schoolLevel === 'superiore' ? 'superiore' : 'media';
      const track: HighSchoolTrackId | undefined =
        schoolLevel === 'superiore' ? s.highSchoolTrack || 'scientifico' : undefined;

      let subjects = Array.isArray(s.subjects) && s.subjects.length > 0 ? s.subjects : [];
      if (subjects.length === 0) {
        subjects =
          schoolLevel === 'superiore'
            ? HIGH_SCHOOL_TRACKS[track || 'scientifico'].defaultSubjects
            : MIDDLE_SCHOOL_DEFAULT_SUBJECTS;
      }

      const defaultGrade =
        schoolLevel === 'superiore'
          ? HIGH_SCHOOL_TRACKS[track || 'scientifico'].label
          : 'Scuola Media';

      return {
        id: s.id || `stu-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        username: normalizeUsername(s.username),
        name: s.name.trim(),
        avatar: s.avatar || (idx % 2 === 0 ? '🎓' : '🦊'),
        passwordHash: hashPassword(s.password.trim()),
        schoolLevel,
        highSchoolTrack: track,
        gradeLabel: (s.gradeLabel || '').trim() || defaultGrade,
        subjects,
      };
    });

    const record: FamilyRecord = {
      id: familyId,
      name: familyName,
      email: (body.email || '').trim().toLowerCase(),
      plan: body.plan || (expiresAt ? 'trial' : 'active'),
      status: 'active',
      expiresAt,
      notes: (body.notes || '').trim(),
      createdAt: nowIso,
      updatedAt: nowIso,
      parents,
      students,
    };

    const db = getFirestoreDb();
    await db.collection(TUTOR_FAMILIES_COLLECTION).doc(familyId).set(record);

    return new Response(
      JSON.stringify({
        success: true,
        family: sanitizeFamilyForAdmin(record),
      }),
      { status: 201, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Admin POST family error:', error);
    return new Response(JSON.stringify({ error: 'Errore durante la creazione della famiglia.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
