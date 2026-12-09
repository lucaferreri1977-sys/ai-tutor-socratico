import { getFirestoreDb } from '@/lib/firebase-admin';
import { getAuthorizedUser } from '@/lib/auth-check';

export const runtime = 'nodejs';

const WAITLIST_COLLECTION = 'socrate_waitlist';

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Invia una notifica email in tempo reale tramite Resend API (gratis fino a 3.000 email/mese).
 * Non blocca mai l'iscrizione se RESEND_API_KEY non è configurata o in caso di errore di rete.
 */
async function sendWaitlistNotificationEmail(lead: {
  email: string;
  schoolLevel: string;
  source: string;
  createdAt: string;
  alreadyRegistered: boolean;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const toEmail =
    process.env.WAITLIST_NOTIFY_EMAIL?.trim() ||
    process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() ||
    'info@socratetutor.it';
  const fromEmail =
    process.env.WAITLIST_FROM_EMAIL?.trim() || 'Socrate <onboarding@resend.dev>';

  if (!apiKey || !toEmail) return;

  const dateIt = new Date(lead.createdAt).toLocaleString('it-IT', {
    timeZone: 'Europe/Rome',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const subject = lead.alreadyRegistered
    ? `🦉 Aggiornamento lista d'attesa Socrate: ${lead.email}`
    : `🦉 Nuova richiesta prova gratuita su Socrate: ${lead.email}`;

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#f8fafc;color:#0f172a;">
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:24px;">
        <div style="font-size:20px;font-weight:800;margin-bottom:4px;color:#0284c7;">
          🦉 Nuova iscrizione su Socrate
        </div>
        <p style="margin:0 0 16px 0;font-size:13px;color:#64748b;">
          ${lead.alreadyRegistered ? 'Un utente già in lista ha aggiornato la sua richiesta.' : 'Un genitore ha richiesto i 7 giorni di prova gratuita!'}
        </p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <tr>
            <td style="padding:8px 0;color:#64748b;width:140px;"><strong>Email:</strong></td>
            <td style="padding:8px 0;color:#0f172a;font-weight:700;">${escapeHtml(lead.email)}</td>
          </tr>
          <tr>
            <td style="padding:8px 0;color:#64748b;"><strong>Percorso:</strong></td>
            <td style="padding:8px 0;color:#0f172a;">${escapeHtml(lead.schoolLevel)}</td>
          </tr>
          <tr>
            <td style="padding:8px 0;color:#64748b;"><strong>Provenienza:</strong></td>
            <td style="padding:8px 0;color:#0f172a;">${escapeHtml(lead.source)}</td>
          </tr>
          <tr>
            <td style="padding:8px 0;color:#64748b;"><strong>Data e ora:</strong></td>
            <td style="padding:8px 0;color:#0f172a;">${escapeHtml(dateIt)}</td>
          </tr>
        </table>
        <div style="margin-top:20px;padding-top:16px;border-top:1px solid #e2e8f0;">
          <a href="https://www.socratetutor.it/app" style="display:inline-block;padding:10px 18px;background:#0284c7;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:700;font-size:13px;">
            Apri Pannello Genitori →
          </a>
        </div>
      </div>
    </div>
  `;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: lead.email,
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn('Resend notification failed:', res.status, errText);
    }
  } catch (err) {
    console.warn('Resend notification error:', err);
  }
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
      await sendWaitlistNotificationEmail({
        email: rawEmail,
        schoolLevel,
        source,
        createdAt: now,
        alreadyRegistered: true,
      });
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

    await sendWaitlistNotificationEmail({
      email: rawEmail,
      schoolLevel,
      source,
      createdAt: now,
      alreadyRegistered: false,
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
