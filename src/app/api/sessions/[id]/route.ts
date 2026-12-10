import { getFirestoreDb, TUTOR_SESSIONS_COLLECTION } from '@/lib/firebase-admin';
import { DEFAULT_FAMILY_ID } from '@/lib/types';
import { verifyAuthorizedSession, sessionReplacedResponse } from '@/lib/auth-check';

export const runtime = 'nodejs';

function belongsToFamily(docFamilyId: unknown, targetFamilyId: string): boolean {
  if (targetFamilyId === DEFAULT_FAMILY_ID) {
    return !docFamilyId || docFamilyId === DEFAULT_FAMILY_ID;
  }
  return docFamilyId === targetFamilyId;
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { user, replaced } = await verifyAuthorizedSession(req);
  if (replaced) return sessionReplacedResponse();
  if (!user) {
    return new Response(JSON.stringify({ error: 'Non autorizzato' }), { status: 401 });
  }

  try {
    const { id } = await params;
    const db = getFirestoreDb();
    const doc = await db.collection(TUTOR_SESSIONS_COLLECTION).doc(id).get();

    if (!doc.exists) {
      return new Response(JSON.stringify({ error: 'Sessione non trovata' }), { status: 404 });
    }

    const data = doc.data() || {};

    // Isolamento rigoroso per famiglia e studente
    if (!user.isAdmin) {
      if (!belongsToFamily(data.familyId, user.familyId)) {
        return new Response(JSON.stringify({ error: 'Accesso non consentito.' }), { status: 403 });
      }
      if (user.isStudent && data.studentId !== user.studentId) {
        return new Response(JSON.stringify({ error: 'Accesso non consentito.' }), { status: 403 });
      }
    }

    return new Response(JSON.stringify({ session: { id: doc.id, ...data } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error: unknown) {
    console.error('Error fetching session:', error);
    return new Response(JSON.stringify({ error: 'Errore nel recupero della sessione' }), { status: 500 });
  }
}

export async function DELETE() {
  // Lo storico delle chat non può essere eliminato per motivi di sicurezza e tutela didattica
  return new Response(
    JSON.stringify({
      error: 'La cancellazione dello storico chat è disabilitata per tutelare la sicurezza e la continuità didattica.',
    }),
    { status: 403, headers: { 'Content-Type': 'application/json' } }
  );
}
