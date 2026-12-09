import { getFirestoreDb } from '@/lib/firebase-admin';
import { getAuthorizedUser } from '@/lib/auth-check';

export const runtime = 'nodejs';

const WAITLIST_COLLECTION = 'socrate_waitlist';

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/**
 * POST /api/waitlist
 * Iscrizione pubblica alla lista d'attesa di Socrate (socratetutor.it).
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      email?: string;
      schoolLevel?: string;
      note?: string;
      source?: string;
      privacyAccepted?: boolean;
    };

    const rawEmail = (body.email || '').trim().toLowerCase();
    if (!isValidEmail(rawEmail)) {
      return new Response(
        JSON.stringify({ error: 'Inserisci un indirizzo email valido.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (body.privacyAccepted !== true) {
      return new Response(
        JSON.stringify({ error: 'Per proseguire devi accettare l’Informativa Privacy.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const schoolLevel = (body.schoolLevel || 'Scuola Media').slice(0, 80);
    const note = (body.note || '').trim().slice(0, 300);
    const source = (body.source || 'direct').slice(0, 120);

    const db = getFirestoreDb();
    // Chiave basata sull'email normalizzata per evitare duplicati
    const docId = Buffer.from(rawEmail).toString('base64url').slice(0, 120);
    const docRef = db.collection(WAITLIST_COLLECTION).doc(docId);
    const existing = await docRef.get();

    const now = new Date().toISOString();
    if (existing.exists) {
      await docRef.set(
        {
          schoolLevel,
          ...(note ? { note } : {}),
          updatedAt: now,
        },
        { merge: true }
      );
      return new Response(
        JSON.stringify({
          success: true,
          alreadyRegistered: true,
          message: 'Sei già in lista! Ti avviseremo appena apriremo i nuovi posti per Socrate.',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    await docRef.set({
      email: rawEmail,
      schoolLevel,
      note: note || null,
      source,
      privacyAccepted: true,
      privacyAcceptedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    return new Response(
      JSON.stringify({
        success: true,
        alreadyRegistered: false,
        message: 'Iscrizione confermata! Riceverai l\'invito prioritario con 7 giorni di prova gratuita.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err: unknown) {
    console.error('Waitlist POST error:', err);
    return new Response(
      JSON.stringify({ error: 'Si è verificato un errore durante l\'iscrizione. Riprova tra poco.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

/**
 * GET /api/waitlist
 * Accessibile SOLO al ruolo 'parent' nel Pannello Genitori per monitorare gli iscritti in tempo reale.
 */
export async function GET(req: Request) {
  const user = getAuthorizedUser(req);
  if (!user || user.role !== 'parent') {
    return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const db = getFirestoreDb();
    const snap = await db.collection(WAITLIST_COLLECTION).get();
    const leads = snap.docs
      .map((doc) => {
        const d = doc.data();
        return {
          id: doc.id,
          email: d.email || '',
          schoolLevel: d.schoolLevel || 'Non specificato',
          note: d.note || '',
          source: d.source || 'direct',
          createdAt: d.createdAt || '',
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return new Response(JSON.stringify({ leads, total: leads.length }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: unknown) {
    console.error('Waitlist GET error:', err);
    return new Response(JSON.stringify({ leads: [], total: 0 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
