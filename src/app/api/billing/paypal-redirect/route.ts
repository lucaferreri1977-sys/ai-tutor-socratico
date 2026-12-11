import { NextResponse } from 'next/server';
import { getFirestoreDb, TUTOR_FAMILIES_COLLECTION } from '@/lib/firebase-admin';
import { getFamilyById } from '@/lib/families';
import {
  verifyPayPalRedirectSignature,
  sendPaymentClickNotificationToAdmin,
} from '@/lib/billing-email';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const familyId = (url.searchParams.get('familyId') || '').trim();
  const sig = (url.searchParams.get('sig') || '').trim();

  const paypalTarget =
    process.env.PAYPAL_PAYMENT_URL?.trim() || 'https://www.socratetutor.it/#lista-attesa';

  if (familyId && sig && verifyPayPalRedirectSignature(familyId, sig)) {
    try {
      const family = await getFamilyById(familyId);
      if (family) {
        const db = getFirestoreDb();
        await db
          .collection(TUTOR_FAMILIES_COLLECTION)
          .doc(family.id)
          .set(
            { lastPaymentClickAt: new Date().toISOString() },
            { merge: true }
          );
        await sendPaymentClickNotificationToAdmin(family);
      }
    } catch (err) {
      console.error('PayPal redirect tracking error:', err);
    }
  }

  return NextResponse.redirect(paypalTarget, { status: 302 });
}
