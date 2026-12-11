import { getFirestoreDb, TUTOR_FAMILIES_COLLECTION } from '@/lib/firebase-admin';
import { listAllFamilies } from '@/lib/families';
import { sendPaymentReminderEmail } from '@/lib/billing-email';
import { DEFAULT_FAMILY_ID } from '@/lib/types';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  // Sicurezza opzionale via CRON_SECRET (impostata su Vercel)
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const authHeader = req.headers.get('authorization') || '';
    if (authHeader !== `Bearer ${cronSecret}`) {
      return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  try {
    const families = await listAllFamilies();
    const db = getFirestoreDb();
    const now = Date.now();
    const DAY_MS = 24 * 60 * 60 * 1000;

    const results: Array<{ familyId: string; email?: string; action: string; sent: boolean }> = [];

    for (const fam of families) {
      if (fam.id === DEFAULT_FAMILY_ID || fam.plan === 'founder' || fam.status === 'suspended') {
        continue;
      }
      if (!fam.email || !fam.expiresAt) continue;

      const expMs = new Date(fam.expiresAt).getTime();
      if (Number.isNaN(expMs)) continue;
      const msLeft = expMs - now;

      if (fam.plan === 'trial') {
        // Prova scaduta
        if (msLeft <= 0 && !fam.trialExpiredEmailSentAt) {
          const r = await sendPaymentReminderEmail(fam, 'trial_expired');
          if (r.sent) {
            await db
              .collection(TUTOR_FAMILIES_COLLECTION)
              .doc(fam.id)
              .set({ trialExpiredEmailSentAt: new Date().toISOString() }, { merge: true });
          }
          results.push({ familyId: fam.id, email: fam.email, action: 'trial_expired', sent: r.sent });
        } else if (msLeft > 0 && msLeft <= 2 * DAY_MS && !fam.trialReminderSentAt) {
          // Meno di 48 ore alla scadenza della prova
          const r = await sendPaymentReminderEmail(fam, 'trial_ending');
          if (r.sent) {
            await db
              .collection(TUTOR_FAMILIES_COLLECTION)
              .doc(fam.id)
              .set({ trialReminderSentAt: new Date().toISOString() }, { merge: true });
          }
          results.push({ familyId: fam.id, email: fam.email, action: 'trial_ending', sent: r.sent });
        }
      } else if (fam.plan === 'active') {
        // Piano mensile 30 gg scaduto
        if (msLeft <= 0 && !fam.renewalExpiredEmailSentAt) {
          const r = await sendPaymentReminderEmail(fam, 'renewal_expired');
          if (r.sent) {
            await db
              .collection(TUTOR_FAMILIES_COLLECTION)
              .doc(fam.id)
              .set({ renewalExpiredEmailSentAt: new Date().toISOString() }, { merge: true });
          }
          results.push({ familyId: fam.id, email: fam.email, action: 'renewal_expired', sent: r.sent });
        } else if (msLeft > 0 && msLeft <= 3 * DAY_MS && !fam.renewalReminderSentAt) {
          // Meno di 72 ore alla scadenza dei 30 giorni
          const r = await sendPaymentReminderEmail(fam, 'renewal_ending');
          if (r.sent) {
            await db
              .collection(TUTOR_FAMILIES_COLLECTION)
              .doc(fam.id)
              .set({ renewalReminderSentAt: new Date().toISOString() }, { merge: true });
          }
          results.push({ familyId: fam.id, email: fam.email, action: 'renewal_ending', sent: r.sent });
        }
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        checked: families.length,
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
