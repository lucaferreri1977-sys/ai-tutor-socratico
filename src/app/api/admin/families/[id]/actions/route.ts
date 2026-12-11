import { getFirestoreDb, TUTOR_FAMILIES_COLLECTION } from '@/lib/firebase-admin';
import { verifyAuthorizedSession, sessionReplacedResponse } from '@/lib/auth-check';
import { getFamilyById } from '@/lib/families';
import {
  sendPaymentReminderEmail,
  sendRenewalConfirmedEmail,
} from '@/lib/billing-email';

export const runtime = 'nodejs';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, replaced } = await verifyAuthorizedSession(req);
  if (replaced) return sessionReplacedResponse();
  if (!user || !user.isAdmin) {
    return new Response(JSON.stringify({ error: 'Accesso riservato all’amministratore.' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      action: 'send_paypal_invite' | 'renew_30_days';
      sendConfirmationEmail?: boolean;
    };

    const family = await getFamilyById(id);
    if (!family) {
      return new Response(JSON.stringify({ error: 'Famiglia non trovata.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (body.action === 'send_paypal_invite') {
      const res = await sendPaymentReminderEmail(family, 'manual_invite');
      if (!res.sent) {
        return new Response(
          JSON.stringify({ error: res.error || 'Impossibile inviare l’email PayPal.' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ ok: true, message: `Email con link PayPal inviata a ${family.email}.` }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (body.action === 'renew_30_days') {
      const now = Date.now();
      const currentExp = family.expiresAt ? new Date(family.expiresAt).getTime() : 0;
      const baseMs = Number.isNaN(currentExp) ? now : Math.max(now, currentExp);
      const newExpiresAt = new Date(baseMs + 30 * 24 * 60 * 60 * 1000).toISOString();

      const db = getFirestoreDb();
      await db
        .collection(TUTOR_FAMILIES_COLLECTION)
        .doc(family.id)
        .set(
          {
            plan: 'active',
            status: 'active',
            expiresAt: newExpiresAt,
            updatedAt: new Date().toISOString(),
            // Reset reminder flags for the new 30-day cycle
            renewalReminderSentAt: null,
            renewalExpiredEmailSentAt: null,
            lastPaymentClickAt: null,
          },
          { merge: true }
        );

      let emailSent = false;
      if (body.sendConfirmationEmail !== false && family.email) {
        const r = await sendRenewalConfirmedEmail(family, newExpiresAt);
        emailSent = r.sent;
      }

      return new Response(
        JSON.stringify({
          ok: true,
          expiresAt: newExpiresAt,
          emailSent,
          message: `Piano attivo fino al ${new Date(newExpiresAt).toLocaleDateString('it-IT')}${
            emailSent ? ' (email di conferma inviata)' : ''
          }.`,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ error: 'Azione non valida.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Admin family action error:', err);
    return new Response(JSON.stringify({ error: 'Errore esecuzione azione.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
