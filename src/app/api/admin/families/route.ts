import { NextRequest } from 'next/server';
import {
  getFirestoreDb,
  TUTOR_FAMILIES_COLLECTION,
  TUTOR_SESSIONS_COLLECTION,
  TUTOR_QUIZZES_COLLECTION,
} from '@/lib/firebase-admin';
import { isAdminAuthorized } from '@/lib/auth-check';
import { hashPassword } from '@/lib/auth-token';
import { validateStrongPassword } from '@/lib/password-policy';
import { sendFamilyActivationEmail } from '@/lib/activation-email';
import {
  checkUsernamesAvailability,
  ensureDefaultFamilyRecord,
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
  accessDuration?: '7' | '14' | '30' | '90' | '365' | 'unlimited';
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
    await ensureDefaultFamilyRecord();
    const [families, sessionsSnap, quizzesSnap] = await Promise.all([
      listAllFamilies(),
      db.collection(TUTOR_SESSIONS_COLLECTION).select('familyId', 'studentId', 'messages').get(),
      db.collection(TUTOR_QUIZZES_COLLECTION).select('familyId', 'studentId').get(),
    ]);

    const sessionsByFamily: Record<string, number> = {};
    const messagesByFamily: Record<string, number> = {};
    const summariesByFamily: Record<string, number> = {};
    const infographicsByFamily: Record<string, number> = {};
    const mindMapsByFamily: Record<string, number> = {};

    sessionsSnap.docs.forEach((doc) => {
      const data = doc.data();
      const fid = (data.familyId as string) || 'default';
      sessionsByFamily[fid] = (sessionsByFamily[fid] || 0) + 1;

      const msgs = Array.isArray(data.messages) ? data.messages : [];
      messagesByFamily[fid] = (messagesByFamily[fid] || 0) + msgs.length;
      let hasDocInChat = false;
      let lastUserText = '';

      for (const m of msgs) {
        if (!m || typeof m !== 'object') continue;
        const content = typeof m.content === 'string' ? m.content : '';
        if (m.role === 'user') {
          lastUserText = content;
          if (m.imageUrl || (Array.isArray(m.imageUrls) && m.imageUrls.length > 0) || m.hasAttachments) {
            hasDocInChat = true;
          }
        } else if (m.role === 'assistant' && content.trim()) {
          const isMindMap =
            content.includes('```mindmap') ||
            /\b(mappa\s+mentale|mappa\s+concettuale)\b/i.test(lastUserText);
          const isInfographic =
            content.includes('```infographic') ||
            /\b(infografica|scheda\s+visiva)\b/i.test(lastUserText);
          const askedForSummary = /\b(riassunt\w*|sintes\w*|schem\w*|riassumi\w*|dispens\w*)\b/i.test(
            lastUserText
          );
          const hasSummaryMarker =
            /copertura verificata|verifica di copertura|sintesi didattica|dispensa completa/i.test(content);

          if (isMindMap) {
            mindMapsByFamily[fid] = (mindMapsByFamily[fid] || 0) + 1;
          } else if (isInfographic) {
            infographicsByFamily[fid] = (infographicsByFamily[fid] || 0) + 1;
          } else if (hasSummaryMarker || (hasDocInChat && askedForSummary) || (askedForSummary && content.length > 600)) {
            summariesByFamily[fid] = (summariesByFamily[fid] || 0) + 1;
          }
        }
      }
    });

    const quizzesByFamily: Record<string, number> = {};
    quizzesSnap.docs.forEach((doc) => {
      const fid = (doc.data().familyId as string) || 'default';
      quizzesByFamily[fid] = (quizzesByFamily[fid] || 0) + 1;
    });

    const enrichedFamilies = families.map((f) => ({
      ...sanitizeFamilyForAdmin(f),
      lastPaymentClickAt: f.lastPaymentClickAt || null,
      isBuiltIn: f.id === 'default',
      sessionCount: sessionsByFamily[f.id] || 0,
      messageCount: messagesByFamily[f.id] || 0,
      quizCount: quizzesByFamily[f.id] || 0,
      summaryCount: summariesByFamily[f.id] || 0,
      infographicCount: infographicsByFamily[f.id] || 0,
      mindMapCount: mindMapsByFamily[f.id] || 0,
    }));

    const totalMessages = Object.values(messagesByFamily).reduce((a, b) => a + b, 0);
    const totalSummaries = Object.values(summariesByFamily).reduce((a, b) => a + b, 0);
    const totalInfographics = Object.values(infographicsByFamily).reduce((a, b) => a + b, 0);
    const totalMindMaps = Object.values(mindMapsByFamily).reduce((a, b) => a + b, 0);

    return new Response(
      JSON.stringify({
        families: enrichedFamilies,
        overview: {
          totalFamilies: families.length,
          activeFamilies: families.filter(
            (f) => f.status === 'active' && (!f.expiresAt || new Date(f.expiresAt).getTime() > Date.now())
          ).length,
          totalStudents: families.reduce((acc, f) => acc + (f.students?.length || 0), 0),
          totalSessions: sessionsSnap.size,
          totalMessages,
          totalQuizzes: quizzesSnap.size,
          totalSummaries,
          totalInfographics,
          totalMindMaps,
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
      sendActivationEmail?: boolean;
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

    // Validazione campi obbligatori
    for (const p of parentsInput) {
      if (!p.name?.trim() || !p.username?.trim() || !p.password?.trim()) {
        return new Response(
          JSON.stringify({ error: 'Tutti i genitori devono avere nome, username e password.' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
      const pwdCheck = validateStrongPassword(p.password);
      if (!pwdCheck.valid) {
        return new Response(
          JSON.stringify({ error: `Password non valida per il genitore "${p.name}": ${pwdCheck.error}` }),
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
      const pwdCheck = validateStrongPassword(s.password);
      if (!pwdCheck.valid) {
        return new Response(
          JSON.stringify({ error: `Password non valida per lo studente "${s.name}": ${pwdCheck.error}` }),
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

      const familyPlanResolved: 'trial' | 'active' | 'founder' =
        body.plan || (expiresAt ? 'trial' : 'active');

      // Se l'admin ha scelto una durata specifica per questo singolo figlio, la rispettiamo
      let studentPlan: 'trial' | 'active' | 'founder';
      let studentExpiresAt: string | null;
      if (s.accessDuration === 'unlimited') {
        studentPlan = 'founder';
        studentExpiresAt = null;
      } else if (s.accessDuration === '7' || s.accessDuration === '14') {
        studentPlan = 'trial';
        studentExpiresAt = new Date(
          now.getTime() + Number(s.accessDuration) * 24 * 60 * 60 * 1000
        ).toISOString();
      } else if (s.accessDuration === '30' || s.accessDuration === '90' || s.accessDuration === '365') {
        studentPlan = 'active';
        studentExpiresAt = new Date(
          now.getTime() + Number(s.accessDuration) * 24 * 60 * 60 * 1000
        ).toISOString();
      } else {
        // Fallback: i 7 giorni di prova gratuita valgono SOLO per il primo figlio (idx === 0)
        const isTrialStudent = familyPlanResolved === 'trial' && idx === 0;
        studentPlan =
          familyPlanResolved === 'founder'
            ? 'founder'
            : isTrialStudent
              ? 'trial'
              : 'active';
        studentExpiresAt =
          studentPlan === 'founder'
            ? null
            : isTrialStudent
              ? expiresAt
              : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
      }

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
        plan: studentPlan,
        status: 'active',
        expiresAt: studentExpiresAt,
      };
    });

    const record: FamilyRecord = {
      id: familyId,
      name: familyName,
      email: (body.email || '').trim().toLowerCase(),
      plan: body.plan || (expiresAt ? 'trial' : 'active'),
      status: 'active',
      // Se 0 figli iniziali, il countdown di 7 giorni parte quando il genitore crea il 1° figlio!
      expiresAt: students.length > 0 ? expiresAt : null,
      trialUsed: students.length > 0,
      notes: (body.notes || '').trim(),
      createdAt: nowIso,
      updatedAt: nowIso,
      parents,
      students,
    };

    const db = getFirestoreDb();
    await db.collection(TUTOR_FAMILIES_COLLECTION).doc(familyId).set(record);

    // Rimuove automaticamente l'eventuale richiesta corrispondente dalla lista d'attesa
    if (record.email) {
      try {
        const waitlistDocId = Buffer.from(record.email).toString('base64url').slice(0, 120);
        await db.collection('socrate_waitlist').doc(waitlistDocId).delete();
        const extraSnap = await db
          .collection('socrate_waitlist')
          .where('email', '==', record.email)
          .get();
        for (const doc of extraSnap.docs) {
          await doc.ref.delete();
        }
      } catch (wlErr) {
        console.warn('Waitlist cleanup after family creation failed:', wlErr);
      }
    }

    // Invio email automatica di attivazione al genitore (se richiesta e se presente l'email)
    let emailStatus: { sent: boolean; error?: string } = { sent: false };
    if (body.sendActivationEmail !== false && record.email) {
      emailStatus = await sendFamilyActivationEmail({
        toEmail: record.email,
        familyName: record.name,
        trialDays: body.trialDays && Number(body.trialDays) > 0 ? Number(body.trialDays) : null,
        parents: parentsInput.map((p, idx) => ({
          name: p.name.trim(),
          username: parents[idx].username,
          password: p.password.trim(),
        })),
        students: studentsInput.map((s, idx) => ({
          name: s.name.trim(),
          username: students[idx].username,
          password: s.password.trim(),
          schoolLevel: students[idx].schoolLevel,
          gradeLabel: students[idx].gradeLabel,
          subjects: students[idx].subjects,
        })),
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        family: sanitizeFamilyForAdmin(record),
        activationEmailSent: emailStatus.sent,
        activationEmailError: emailStatus.error,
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
