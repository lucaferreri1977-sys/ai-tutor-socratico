import { NextRequest } from 'next/server';
import { getFirestoreDb, TUTOR_FAMILIES_COLLECTION } from '@/lib/firebase-admin';
import { verifyAuthorizedSession, sessionReplacedResponse } from '@/lib/auth-check';
import { checkUsernamesAvailability, getFamilyById, normalizeUsername } from '@/lib/families';
import { hashPassword } from '@/lib/auth-token';
import { validateStrongPassword } from '@/lib/password-policy';
import { sendChildDeletedEmails, sendNewChildActivatedEmail } from '@/lib/activation-email';
import {
  FamilyStudentRecord,
  HIGH_SCHOOL_TRACKS,
  HighSchoolTrackId,
  MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
  SchoolLevel,
  buildStudentProfileFromRecord,
} from '@/lib/types';

export const runtime = 'nodejs';

// Permette al genitore di creare in autonomia IL SOLO PRIMO FIGLIO con 7 giorni di prova gratuita
export async function POST(req: NextRequest) {
  const { user, replaced } = await verifyAuthorizedSession(req);
  if (replaced) return sessionReplacedResponse();
  if (!user || !user.isParent) {
    return new Response(JSON.stringify({ error: 'Accesso riservato ai genitori.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const family = await getFamilyById(user.familyId);
    if (!family) {
      return new Response(JSON.stringify({ error: 'Famiglia non trovata.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Regola anti-abuso rigorosa: solo il PRIMO figlio in assoluto può usufruire dei 7 giorni gratuiti
    if (family.trialUsed || (family.students || []).length > 0) {
      return new Response(
        JSON.stringify({
          error:
            'La prova gratuita di 7 giorni è valida solo per il primo figlio. Per attivare un profilo aggiuntivo usa la richiesta con pagamento (9,90 € / 30 giorni).',
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const body = (await req.json()) as {
      name?: string;
      username?: string;
      password?: string;
      schoolLevel?: SchoolLevel;
      highSchoolTrack?: HighSchoolTrackId;
      gradeLabel?: string;
    };

    const name = String(body.name || '').trim();
    const username = normalizeUsername(String(body.username || ''));
    const password = String(body.password || '').trim();

    if (!name || !username || !password) {
      return new Response(
        JSON.stringify({ error: 'Inserisci nome, nome utente e password per tuo figlio.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const pwdCheck = validateStrongPassword(password);
    if (!pwdCheck.valid) {
      return new Response(
        JSON.stringify({ error: `Password non valida: ${pwdCheck.error}` }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const availability = await checkUsernamesAvailability([username]);
    if (!availability.ok) {
      return new Response(JSON.stringify({ error: availability.conflict }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const schoolLevel: SchoolLevel = body.schoolLevel === 'superiore' ? 'superiore' : 'media';
    const track: HighSchoolTrackId | undefined =
      schoolLevel === 'superiore' ? body.highSchoolTrack || 'scientifico' : undefined;
    const subjects =
      schoolLevel === 'superiore'
        ? HIGH_SCHOOL_TRACKS[track || 'scientifico'].defaultSubjects
        : MIDDLE_SCHOOL_DEFAULT_SUBJECTS;
    const defaultGrade =
      schoolLevel === 'superiore'
        ? HIGH_SCHOOL_TRACKS[track || 'scientifico'].label
        : 'Scuola Media';

    const now = new Date();
    const trialExpiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const newStudent: FamilyStudentRecord = {
      id: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      username,
      name,
      avatar: '🎓',
      passwordHash: hashPassword(password),
      schoolLevel,
      highSchoolTrack: track,
      gradeLabel: String(body.gradeLabel || '').trim() || defaultGrade,
      subjects,
      plan: family.plan === 'founder' ? 'founder' : 'trial',
      status: 'active',
      expiresAt: family.plan === 'founder' ? null : trialExpiresAt,
    };

    family.students = [newStudent];
    family.trialUsed = true;
    family.updatedAt = now.toISOString();

    const db = getFirestoreDb();
    await db.collection(TUTOR_FAMILIES_COLLECTION).doc(family.id).set(family);

    // Invia al genitore anche l'email di attivazione del 1° figlio con credenziali, istruzioni d'accesso e guida Aule Studio
    if (family.email) {
      await sendNewChildActivatedEmail({
        toEmail: family.email,
        familyName: family.name,
        newStudents: [
          {
            name: newStudent.name,
            username: newStudent.username,
            password,
            gradeLabel: newStudent.gradeLabel,
            plan: newStudent.plan || 'trial',
            expiresAt: newStudent.expiresAt || null,
          },
        ],
      }).catch(() => {});
    }

    return new Response(
      JSON.stringify({
        success: true,
        student: buildStudentProfileFromRecord(newStudent),
        students: family.students.map(buildStudentProfileFromRecord),
        expiresAt: newStudent.expiresAt,
      }),
      { status: 201, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Parent POST first trial student error:', error);
    return new Response(
      JSON.stringify({ error: 'Errore durante la creazione del profilo studente.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// Permette al genitore di personalizzare le materie (e l'indirizzo) dei propri figli
export async function PATCH(req: NextRequest) {
  const { user, replaced } = await verifyAuthorizedSession(req);
  if (replaced) return sessionReplacedResponse();
  if (!user || !user.isParent) {
    return new Response(JSON.stringify({ error: 'Accesso riservato ai genitori.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await req.json()) as {
      studentId?: string;
      subjects?: string[];
      schoolLevel?: SchoolLevel;
      highSchoolTrack?: HighSchoolTrackId;
      gradeLabel?: string;
    };

    if (!body.studentId || !Array.isArray(body.subjects) || body.subjects.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Seleziona almeno una materia per lo studente.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const family = await getFamilyById(user.familyId);
    if (!family) {
      return new Response(JSON.stringify({ error: 'Famiglia non trovata.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const idx = (family.students || []).findIndex((s) => s.id === body.studentId);
    if (idx === -1) {
      return new Response(JSON.stringify({ error: 'Studente non trovato in questa famiglia.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const cleanedSubjects = Array.from(
      new Set(body.subjects.map((s) => s.trim()).filter(Boolean))
    );

    const prev = family.students[idx];
    const nextLevel: SchoolLevel =
      body.schoolLevel === 'superiore' || body.schoolLevel === 'media'
        ? body.schoolLevel
        : prev.schoolLevel;

    family.students[idx] = {
      ...prev,
      schoolLevel: nextLevel,
      highSchoolTrack: nextLevel === 'superiore' ? body.highSchoolTrack || prev.highSchoolTrack : undefined,
      gradeLabel: typeof body.gradeLabel === 'string' && body.gradeLabel.trim() ? body.gradeLabel.trim() : prev.gradeLabel,
      subjects: cleanedSubjects,
    };
    family.updatedAt = new Date().toISOString();

    const db = getFirestoreDb();
    await db.collection(TUTOR_FAMILIES_COLLECTION).doc(family.id).set(family);

    return new Response(
      JSON.stringify({
        success: true,
        students: family.students.map(buildStudentProfileFromRecord),
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Parent PATCH student subjects error:', error);
    return new Response(JSON.stringify({ error: 'Errore nel salvataggio delle materie.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

// Permette al genitore di eliminare un proprio figlio dalla famiglia.
// ANTI-ABUSO: trialUsed resta SEMPRE true sulla famiglia, quindi eliminare il 1° figlio non riattiva MAI la prova gratuita di 7 giorni.
export async function DELETE(req: NextRequest) {
  const { user, replaced } = await verifyAuthorizedSession(req);
  if (replaced) return sessionReplacedResponse();
  if (!user || !user.isParent) {
    return new Response(JSON.stringify({ error: 'Accesso riservato ai genitori.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    let studentId = req.nextUrl.searchParams.get('studentId') || '';
    if (!studentId) {
      const body = (await req.json().catch(() => ({}))) as { studentId?: string };
      studentId = String(body.studentId || '').trim();
    }

    if (!studentId) {
      return new Response(JSON.stringify({ error: 'Specifica lo studente da eliminare.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const family = await getFamilyById(user.familyId);
    if (!family) {
      return new Response(JSON.stringify({ error: 'Famiglia non trovata.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const targetStudent = (family.students || []).find((s) => s.id === studentId);
    if (!targetStudent) {
      return new Response(JSON.stringify({ error: 'Profilo studente non trovato nella tua famiglia.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    family.students = (family.students || []).filter((s) => s.id !== studentId);
    // Blocco anti-abuso permanente: una volta eliminato un figlio, la famiglia non potrà mai più usufruire della prova gratuita di 7 giorni
    family.trialUsed = true;
    family.updatedAt = new Date().toISOString();

    const db = getFirestoreDb();
    await db.collection(TUTOR_FAMILIES_COLLECTION).doc(family.id).set(family);

    // Invia email di conferma al genitore + notifica all'amministratore
    await sendChildDeletedEmails({
      familyName: family.name,
      parentEmail: family.email,
      studentName: targetStudent.name,
      studentUsername: targetStudent.username,
      remainingStudentsCount: family.students.length,
    }).catch(() => {});

    return new Response(
      JSON.stringify({
        success: true,
        deletedStudentId: studentId,
        students: family.students.map(buildStudentProfileFromRecord),
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Parent DELETE student error:', error);
    return new Response(JSON.stringify({ error: 'Errore durante l’eliminazione del profilo.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
