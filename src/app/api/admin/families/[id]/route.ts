import { NextRequest } from 'next/server';
import { getFirestoreDb, TUTOR_FAMILIES_COLLECTION } from '@/lib/firebase-admin';
import { isAdminAuthorized } from '@/lib/auth-check';
import { hashPassword } from '@/lib/auth-token';
import { validateStrongPassword } from '@/lib/password-policy';
import { sendChildDeletedEmails, sendNewChildActivatedEmail } from '@/lib/activation-email';
import {
  checkUsernamesAvailability,
  getFamilyById,
  normalizeUsername,
  sanitizeFamilyForAdmin,
} from '@/lib/families';
import {
  FamilyParentRecord,
  FamilyStudentRecord,
  HIGH_SCHOOL_TRACKS,
  HighSchoolTrackId,
  MIDDLE_SCHOOL_DEFAULT_SUBJECTS,
  SchoolLevel,
} from '@/lib/types';

export const runtime = 'nodejs';

interface ParentPatchInput {
  id?: string;
  username: string;
  name: string;
  password?: string; // Opzionale in modifica: se vuota mantiene password esistente
}

interface StudentPatchInput {
  id?: string;
  username: string;
  name: string;
  avatar?: string;
  password?: string; // Opzionale in modifica: se vuota mantiene password esistente
  schoolLevel: SchoolLevel;
  highSchoolTrack?: HighSchoolTrackId;
  gradeLabel?: string;
  subjects?: string[];
  accessDuration?: 'keep' | '7' | '14' | '30' | '90' | '365' | 'unlimited';
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdminAuthorized(req)) {
    return new Response(JSON.stringify({ error: 'Accesso riservato all’amministratore.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const { id } = await params;
    const existing = await getFamilyById(id);
    if (!existing) {
      return new Response(JSON.stringify({ error: 'Famiglia non trovata.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const body = (await req.json()) as {
      name?: string;
      email?: string;
      plan?: 'trial' | 'active' | 'founder';
      status?: 'active' | 'suspended';
      expiresAt?: string | null;
      extendDays?: number;
      notes?: string;
      parents?: ParentPatchInput[];
      students?: StudentPatchInput[];
    };

    const updated = { ...existing, updatedAt: new Date().toISOString() };

    if (typeof body.name === 'string' && body.name.trim()) {
      updated.name = body.name.trim();
    }
    if (typeof body.email === 'string') {
      updated.email = body.email.trim().toLowerCase();
    }
    if (body.plan) {
      updated.plan = body.plan;
    }
    if (body.status) {
      updated.status = body.status;
    }
    if (typeof body.notes === 'string') {
      updated.notes = body.notes.trim();
    }
    if (body.expiresAt !== undefined) {
      updated.expiresAt = body.expiresAt;
    }
    if (typeof body.extendDays === 'number' && body.extendDays > 0) {
      const baseTime =
        updated.expiresAt && new Date(updated.expiresAt).getTime() > Date.now()
          ? new Date(updated.expiresAt).getTime()
          : Date.now();
      updated.expiresAt = new Date(baseTime + body.extendDays * 24 * 60 * 60 * 1000).toISOString();
    }

    const existingParentsById = new Map((existing.parents || []).map((p) => [p.id, p]));
    const existingStudentsById = new Map((existing.students || []).map((s) => [s.id, s]));

    if (Array.isArray(body.parents)) {
      if (body.parents.length === 0) {
        return new Response(
          JSON.stringify({ error: 'Ogni famiglia deve avere almeno un genitore.' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const nextParents: FamilyParentRecord[] = [];
      for (let i = 0; i < body.parents.length; i++) {
        const p = body.parents[i];
        const prev = p.id ? existingParentsById.get(p.id) : undefined;
        const newPass = (p.password || '').trim();
        if (!prev && !newPass) {
          return new Response(
            JSON.stringify({ error: `Inserisci una password sicura per il nuovo genitore "${p.name}".` }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (newPass) {
          const pwdCheck = validateStrongPassword(newPass);
          if (!pwdCheck.valid) {
            return new Response(
              JSON.stringify({ error: `Password non valida per "${p.name}": ${pwdCheck.error}` }),
              { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
          }
        }

        nextParents.push({
          id: prev?.id || `par-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
          username: normalizeUsername(p.username),
          name: p.name.trim(),
          passwordHash: newPass ? hashPassword(newPass) : prev!.passwordHash,
        });
      }
      updated.parents = nextParents;
    }

    const newlyAddedStudentsForEmail: Array<{
      name: string;
      username: string;
      password: string;
      gradeLabel: string;
      plan: 'trial' | 'active' | 'founder';
      expiresAt: string | null;
    }> = [];

    if (Array.isArray(body.students)) {
      const nextStudents: FamilyStudentRecord[] = [];
      for (let i = 0; i < body.students.length; i++) {
        const s = body.students[i];
        const prev = s.id ? existingStudentsById.get(s.id) : undefined;
        const newPass = (s.password || '').trim();
        if (!prev && !newPass) {
          return new Response(
            JSON.stringify({ error: `Inserisci una password sicura per il nuovo studente "${s.name}".` }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (newPass) {
          const pwdCheck = validateStrongPassword(newPass);
          if (!pwdCheck.valid) {
            return new Response(
              JSON.stringify({ error: `Password non valida per "${s.name}": ${pwdCheck.error}` }),
              { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
          }
        }

        const schoolLevel: SchoolLevel = s.schoolLevel === 'superiore' ? 'superiore' : 'media';
        const track: HighSchoolTrackId | undefined =
          schoolLevel === 'superiore' ? s.highSchoolTrack || 'scientifico' : undefined;
        const subjects =
          Array.isArray(s.subjects) && s.subjects.length > 0
            ? s.subjects
            : schoolLevel === 'superiore'
              ? HIGH_SCHOOL_TRACKS[track || 'scientifico'].defaultSubjects
              : MIDDLE_SCHOOL_DEFAULT_SUBJECTS;

        // Calcola piano e scadenza per il singolo figlio in base alla scelta dell'admin
        const defaultNewPlan: 'active' | 'founder' =
          existing.plan === 'founder' ? 'founder' : 'active';
        const defaultNewExpires =
          defaultNewPlan === 'founder'
            ? null
            : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

        let nextPlan: 'trial' | 'active' | 'founder' = prev
          ? prev.plan || existing.plan
          : defaultNewPlan;
        let nextStatus: 'active' | 'suspended' = prev
          ? prev.status || existing.status
          : 'active';
        let nextExpiresAt: string | null = prev
          ? prev.expiresAt !== undefined
            ? prev.expiresAt
            : existing.expiresAt || null
          : defaultNewExpires;
        let nextPaymentClickAt: string | null = prev?.lastPaymentClickAt ?? null;

        if (s.accessDuration && s.accessDuration !== 'keep') {
          nextStatus = 'active';
          if (s.accessDuration === 'unlimited') {
            nextPlan = 'founder';
            nextExpiresAt = null;
            nextPaymentClickAt = null;
          } else if (s.accessDuration === '7' || s.accessDuration === '14') {
            nextPlan = 'trial';
            nextExpiresAt = new Date(
              Date.now() + Number(s.accessDuration) * 24 * 60 * 60 * 1000
            ).toISOString();
          } else {
            const days = Number(s.accessDuration);
            if (!Number.isNaN(days) && days > 0) {
              nextPlan = 'active';
              nextExpiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
              nextPaymentClickAt = null;
            }
          }
        }

        const resolvedGradeLabel =
          (s.gradeLabel || '').trim() ||
          (schoolLevel === 'superiore' ? HIGH_SCHOOL_TRACKS[track || 'scientifico'].label : 'Scuola Media');
        const normalizedStuUsername = normalizeUsername(s.username);

        if (!prev) {
          newlyAddedStudentsForEmail.push({
            name: s.name.trim(),
            username: normalizedStuUsername,
            password: newPass,
            gradeLabel: resolvedGradeLabel,
            plan: nextPlan,
            expiresAt: nextExpiresAt,
          });
        }

        nextStudents.push({
          id: prev?.id || `stu-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
          username: normalizedStuUsername,
          name: s.name.trim(),
          avatar: s.avatar || prev?.avatar || '🎓',
          passwordHash: newPass ? hashPassword(newPass) : prev!.passwordHash,
          schoolLevel,
          highSchoolTrack: track,
          gradeLabel: resolvedGradeLabel,
          subjects,
          plan: nextPlan,
          status: nextStatus,
          expiresAt: nextExpiresAt,
          lastPaymentClickAt: nextPaymentClickAt,
          trialReminderSentAt: prev?.trialReminderSentAt ?? null,
          trialExpiredEmailSentAt: prev?.trialExpiredEmailSentAt ?? null,
          renewalReminderSentAt: prev?.renewalReminderSentAt ?? null,
          renewalExpiredEmailSentAt: prev?.renewalExpiredEmailSentAt ?? null,
        });
      }
      updated.students = nextStudents;
      // Non azzerare mai trialUsed se era già true (impedisce abusi cancellando e ricreando figli)
      if (existing.trialUsed || nextStudents.length > 0) {
        updated.trialUsed = true;
      }
    }

    // Verifica unicità username escludendo la famiglia corrente
    const allUsernames = [
      ...(updated.parents || []).map((p) => p.username),
      ...(updated.students || []).map((s) => s.username),
    ];
    const availability = await checkUsernamesAvailability(allUsernames, id);
    if (!availability.ok) {
      return new Response(JSON.stringify({ error: availability.conflict }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const db = getFirestoreDb();
    await db.collection(TUTOR_FAMILIES_COLLECTION).doc(id).set(updated);

    // Se l'admin ha aggiunto uno o più NUOVI figli alla famiglia, invia automaticamente l'email di attivazione figlio al genitore
    let newChildEmailSent = false;
    if (newlyAddedStudentsForEmail.length > 0 && updated.email) {
      const emailRes = await sendNewChildActivatedEmail({
        toEmail: updated.email,
        familyName: updated.name,
        newStudents: newlyAddedStudentsForEmail,
      });
      newChildEmailSent = emailRes.sent;
    }

    // Se l'admin ha rimosso uno o più figli esistenti, invia le email di conferma eliminazione (genitore + admin)
    if (Array.isArray(body.students)) {
      const nextIds = new Set((updated.students || []).map((s) => s.id));
      const removedStudents = (existing.students || []).filter((s) => !nextIds.has(s.id));
      for (const removed of removedStudents) {
        await sendChildDeletedEmails({
          familyName: updated.name,
          parentEmail: updated.email,
          studentName: removed.name,
          studentUsername: removed.username,
          remainingStudentsCount: (updated.students || []).length,
        }).catch(() => {});
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        family: sanitizeFamilyForAdmin(updated),
        newChildEmailSent,
        newlyAddedCount: newlyAddedStudentsForEmail.length,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Admin PATCH family error:', error);
    return new Response(JSON.stringify({ error: 'Errore durante l’aggiornamento della famiglia.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdminAuthorized(req)) {
    return new Response(JSON.stringify({ error: 'Accesso riservato all’amministratore.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const { id } = await params;
    if (id === 'default') {
      return new Response(
        JSON.stringify({ error: 'La famiglia principale non può essere eliminata.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }
    const db = getFirestoreDb();
    await db.collection(TUTOR_FAMILIES_COLLECTION).doc(id).delete();
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Admin DELETE family error:', error);
    return new Response(JSON.stringify({ error: 'Errore durante l’eliminazione della famiglia.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
