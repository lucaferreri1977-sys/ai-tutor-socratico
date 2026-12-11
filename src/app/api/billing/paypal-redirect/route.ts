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
  const studentId = (url.searchParams.get('studentId') || '').trim() || undefined;
  const label = (url.searchParams.get('label') || '').trim() || undefined;
  const sig = (url.searchParams.get('sig') || '').trim();

  const paypalTarget =
    process.env.PAYPAL_PAYMENT_URL?.trim() || 'https://www.socratetutor.it/#lista-attesa';

  if (familyId && sig && verifyPayPalRedirectSignature(familyId, sig, studentId)) {
    try {
      const family = await getFamilyById(familyId);
      if (family) {
        const nowIso = new Date().toISOString();
        const db = getFirestoreDb();
        let resolvedLabel = label;

        if (studentId && Array.isArray(family.students)) {
          const updatedStudents = family.students.map((s) => {
            if (s.id === studentId) {
              if (!resolvedLabel) resolvedLabel = s.name;
              return { ...s, lastPaymentClickAt: nowIso };
            }
            return s;
          });
          await db
            .collection(TUTOR_FAMILIES_COLLECTION)
            .doc(family.id)
            .set({ lastPaymentClickAt: nowIso, students: updatedStudents }, { merge: true });
        } else {
          await db
            .collection(TUTOR_FAMILIES_COLLECTION)
            .doc(family.id)
            .set({ lastPaymentClickAt: nowIso }, { merge: true });
        }

        await sendPaymentClickNotificationToAdmin(family, resolvedLabel);
      }
    } catch (err) {
      console.error('PayPal redirect tracking error:', err);
    }
  }

  return NextResponse.redirect(paypalTarget, { status: 302 });
}
