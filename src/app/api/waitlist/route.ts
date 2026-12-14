import { getFirestoreDb } from '@/lib/firebase-admin';
import { getAuthorizedUser } from '@/lib/auth-check';
import { checkPublicRateLimit, rateLimitExceededResponse } from '@/lib/rate-limit';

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
 * Invia l'email automatica di conferma/benvenuto al genitore che si iscrive.
 * Attiva solo quando WAITLIST_FROM_EMAIL è configurata con un dominio verificato (es. Socrate <info@socratetutor.it>).
 */
async function sendParentWelcomeEmail(lead: {
  email: string;
  schoolLevel: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.WAITLIST_FROM_EMAIL?.trim();
  const replyToEmail =
    process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || 'info@socratetutor.it';

  // Con onboarding@resend.dev Resend non permette l'invio a indirizzi esterni
  if (!apiKey || !fromEmail || fromEmail.includes('onboarding@resend.dev')) return;

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:580px;margin:0 auto;padding:24px;background:#f8fafc;color:#0f172a;">
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:18px;padding:28px;">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:18px;">
          <img src="https://www.socratetutor.it/socrate-logo.png?v=2" alt="Socrate" width="44" height="44" style="border-radius:12px;display:block;" />
          <div>
            <div style="font-size:19px;font-weight:800;color:#0f172a;line-height:1.2;">Socrate</div>
            <div style="font-size:12px;color:#0284c7;font-weight:700;">Il tutor AI per studiare senza copiare</div>
          </div>
        </div>

        <h1 style="font-size:20px;font-weight:800;color:#0f172a;margin:0 0 12px 0;">
          Richiesta confermata! Sei in lista per i 7 giorni <span style="white-space:nowrap;">gratuiti 🎉</span>
        </h1>

        <p style="font-size:14px;line-height:1.65;color:#334155;margin:0 0 14px 0;">
          Ciao! Abbiamo ricevuto la tua richiesta di accesso prioritario a <strong>Socrate</strong> per il percorso <strong>${escapeHtml(lead.schoolLevel)}</strong>.
        </p>

        <p style="font-size:14px;line-height:1.65;color:#334155;margin:0 0 16px 0;">
          Appena si libera il prossimo slot di accesso ti invieremo direttamente qui le tue credenziali per provare <strong>Socrate gratis per 7 giorni</strong> (chat e verifiche illimitate, fino a <strong>5 Riassunti PDF, 5 Mappe Mentali e 5 Infografiche</strong>), senza impegno e senza alcun rinnovo automatico. Se poi vorrai attivare il mese a pagamento (9,90 € / 30 giorni), tutti i limiti spariranno e avrai tutto illimitato.
        </p>

        <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:14px;padding:16px 18px;margin:0 0 18px 0;">
          <div style="font-size:12px;font-weight:800;color:#0369a1;text-transform:uppercase;letter-spacing:0.4px;margin-bottom:8px;">
            Cosa potrà fare tuo figlio fin dal primo giorno:
          </div>
          <ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.65;color:#1e293b;">
            <li><strong>Studio guidato anti-copia:</strong> Socrate non dà risposte pronte, ma fa ragionare passo dopo passo.</li>
            <li><strong>Dal vero libro di testo:</strong> allega foto o PDF e chiedi in chat a Socrate (es. <em>&ldquo;Socrate, creami un riassunto sulla base delle foto o del PDF che ti ho inviato&rdquo;</em>) per generare Riassunti PDF completi, Mappe Mentali a raggiera e Infografiche illustrate.</li>
            <li><strong>Verifiche simulate &amp; Pannello Genitori:</strong> test misti (domande chiuse + aperte) con controllo completo dal tuo account genitore.</li>
          </ul>
        </div>

        <p style="font-size:13.5px;line-height:1.6;color:#475569;margin:0 0 18px 0;">
          Se hai una domanda o vuoi raccontarmi in quale materia tuo figlio fa più fatica, <strong>rispondi pure direttamente a questa email</strong>: ti leggo personalmente!
        </p>

        <p style="font-size:14px;color:#0f172a;margin:0;">
          A prestissimo,<br />
          <strong>Luca</strong>, <em>Papà e creatore di Socrate</em><br />
          <a href="https://www.socratetutor.it" style="color:#0284c7;text-decoration:none;font-size:13px;">www.socratetutor.it</a>
        </p>

        <div style="margin-top:22px;padding-top:14px;border-top:1px solid #e2e8f0;font-size:11px;color:#94a3b8;line-height:1.5;">
          Ricevi questa email perché hai richiesto l'invito alla prova gratuita su socratetutor.it.
          Puoi chiedere la cancellazione in qualsiasi momento rispondendo a questa email o consultando la nostra
          <a href="https://www.socratetutor.it/privacy" style="color:#64748b;">Informativa Privacy</a>.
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
        to: [lead.email],
        reply_to: replyToEmail,
        subject: '🦉 Richiesta confermata! I tuoi 7 giorni gratuiti su Socrate',
        html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn('Resend parent welcome email failed:', res.status, errText);
    }
  } catch (err) {
    console.warn('Resend parent welcome email error:', err);
  }
}

/**
 * POST /api/waitlist
 * Iscrizione pubblica alla lista d'attesa di Socrate (socratetutor.it).
 */
export async function POST(req: Request) {
  const rl = checkPublicRateLimit(req, 'waitlist', 8, 10 * 60 * 1000);
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSec);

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

    await Promise.all([
      sendWaitlistNotificationEmail({
        email: rawEmail,
        schoolLevel,
        source,
        createdAt: now,
        alreadyRegistered: false,
      }),
      sendParentWelcomeEmail({
        email: rawEmail,
        schoolLevel,
      }),
    ]);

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
 * Accessibile SOLO all'Amministratore nel Pannello Admin per monitorare gli iscritti in tempo reale.
 */
export async function GET(req: Request) {
  const user = getAuthorizedUser(req);
  if (!user || !user.isAdmin) {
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

/**
 * DELETE /api/waitlist
 * Permette all'Amministratore di eliminare una richiesta dalla lista d'attesa.
 */
export async function DELETE(req: Request) {
  const user = getAuthorizedUser(req);
  if (!user || !user.isAdmin) {
    return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const url = new URL(req.url);
    let leadId = url.searchParams.get('id') || '';
    if (!leadId) {
      const body = (await req.json().catch(() => ({}))) as { id?: string };
      leadId = String(body.id || '').trim();
    }

    if (!leadId) {
      return new Response(JSON.stringify({ error: 'ID richiesta mancante.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const db = getFirestoreDb();
    await db.collection(WAITLIST_COLLECTION).doc(leadId).delete();

    return new Response(JSON.stringify({ success: true, deletedId: leadId }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: unknown) {
    console.error('Waitlist DELETE error:', err);
    return new Response(JSON.stringify({ error: 'Errore durante l’eliminazione dalla lista d’attesa.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
