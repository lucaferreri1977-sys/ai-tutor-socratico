import crypto from 'crypto';
import { getFirestoreDb, TUTOR_FAMILIES_COLLECTION } from '@/lib/firebase-admin';
import { listAllFamilies } from '@/lib/families';
import { sendPaymentReminderEmail } from '@/lib/billing-email';
import { DEFAULT_FAMILY_ID, resolveStudentSubscription } from '@/lib/types';

export const runtime = 'nodejs';

function safeBearerEquals(provided: string, expected: string): boolean {
  const hashA = crypto.createHash('sha256').update(provided).digest();
  const hashB = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return new Response(JSON.stringify({ error: 'CRON_SECRET non configurato.' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const authHeader = req.headers.get('authorization') || '';
  if (!safeBearerEquals(authHeader, `Bearer ${cronSecret}`)) {
    return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const families = await listAllFamilies();
    const db = getFirestoreDb();
    const now = Date.now();
    const DAY_MS = 24 * 60 * 60 * 1000;

    const results: Array<{
      familyId: string;
      studentId: string;
      action: string;
      sent: boolean;
    }> = [];

    for (const fam of families) {
      if (fam.id === DEFAULT_FAMILY_ID || fam.plan === 'founder' || fam.status === 'suspended') {
        continue;
      }
      if (!fam.email || !Array.isArray(fam.students) || fam.students.length === 0) continue;

      let familyDirty = false;
      const updatedStudents = [...fam.students];

      for (let i = 0; i < updatedStudents.length; i++) {
        const stu = updatedStudents[i];
        const sub = resolveStudentSubscription(fam, stu);
        if (sub.plan === 'founder' || sub.status === 'suspended' || !sub.expiresAt) continue;

        const expMs = new Date(sub.expiresAt).getTime();
        if (Number.isNaN(expMs)) continue;
        const msLeft = expMs - now;

        if (sub.plan === 'trial') {
          if (msLeft <= 0 && !stu.trialExpiredEmailSentAt) {
            const r = await sendPaymentReminderEmail(fam, 'trial_expired', {
              id: stu.id,
              name: stu.name,
              expiresAt: sub.expiresAt,
            });
            if (r.sent) {
              updatedStudents[i] = { ...stu, trialExpiredEmailSentAt: new Date().toISOString() };
              familyDirty = true;
            }
            results.push({
              familyId: fam.id,
              studentId: stu.id,
              action: 'trial_expired',
              sent: r.sent,
            });
          } else if (msLeft > 0 && msLeft <= 2 * DAY_MS && !stu.trialReminderSentAt) {
            const r = await sendPaymentReminderEmail(fam, 'trial_ending', {
              id: stu.id,
              name: stu.name,
              expiresAt: sub.expiresAt,
            });
            if (r.sent) {
              updatedStudents[i] = { ...stu, trialReminderSentAt: new Date().toISOString() };
              familyDirty = true;
            }
            results.push({
              familyId: fam.id,
              studentId: stu.id,
              action: 'trial_ending',
              sent: r.sent,
            });
          }
        } else if (sub.plan === 'active') {
          if (msLeft <= 0 && !stu.renewalExpiredEmailSentAt) {
            const r = await sendPaymentReminderEmail(fam, 'renewal_expired', {
              id: stu.id,
              name: stu.name,
              expiresAt: sub.expiresAt,
            });
            if (r.sent) {
              updatedStudents[i] = { ...stu, renewalExpiredEmailSentAt: new Date().toISOString() };
              familyDirty = true;
            }
            results.push({
              familyId: fam.id,
              studentId: stu.id,
              action: 'renewal_expired',
              sent: r.sent,
            });
          } else if (msLeft > 0 && msLeft <= 3 * DAY_MS && !stu.renewalReminderSentAt) {
            const r = await sendPaymentReminderEmail(fam, 'renewal_ending', {
              id: stu.id,
              name: stu.name,
              expiresAt: sub.expiresAt,
            });
            if (r.sent) {
              updatedStudents[i] = { ...stu, renewalReminderSentAt: new Date().toISOString() };
              familyDirty = true;
            }
            results.push({
              familyId: fam.id,
              studentId: stu.id,
              action: 'renewal_ending',
              sent: r.sent,
            });
          }
        }
      }

      if (familyDirty) {
        await db
          .collection(TUTOR_FAMILIES_COLLECTION)
          .doc(fam.id)
          .set({ students: updatedStudents }, { merge: true });
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        checkedFamilies: families.length,
        sentCount: results.filter((r) => r.sent).length,
        results,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Cron check-expirations error:', err);
    return new Response(JSON.stringify({ error: 'Errore controllo scadenze.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
