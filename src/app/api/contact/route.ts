import { checkPublicRateLimit, rateLimitExceededResponse } from '@/lib/rate-limit';

export const runtime = 'nodejs';

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function POST(req: Request) {
  const rl = checkPublicRateLimit(req, 'contact', 6, 10 * 60 * 1000);
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSec);

  try {
    const body = (await req.json()) as {
      name?: string;
      email?: string;
      message?: string;
    };

    const name = String(body.name || '').trim().slice(0, 80);
    const email = String(body.email || '').trim().toLowerCase();
    const message = String(body.message || '').trim().slice(0, 2000);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(
        JSON.stringify({ error: 'Inserisci un indirizzo email valido così Luca può risponderti.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (message.length < 5) {
      return new Response(
        JSON.stringify({ error: 'Scrivi un breve messaggio (almeno 5 caratteri).' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const apiKey = process.env.RESEND_API_KEY?.trim();
    if (!apiKey) {
      return new Response(
        JSON.stringify({
          error: 'Servizio email temporaneamente non disponibile. Scrivimi a info@socratetutor.it.',
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const fromEmail =
      process.env.WAITLIST_FROM_EMAIL?.trim() || 'Socrate <info@socratetutor.it>';
    const notifyEmail = process.env.WAITLIST_NOTIFY_EMAIL?.trim() || 'info@socratetutor.it';

    const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:580px;margin:0 auto;padding:18px;color:#0f172a;">
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:22px;">
        <h2 style="margin:0 0 12px;font-size:18px;color:#0369a1;">💬 Nuovo messaggio dal sito Socrate (Filo diretto)</h2>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;font-size:13px;margin-bottom:14px;">
          <div><strong>Nome:</strong> ${escapeHtml(name || 'Non indicato')}</div>
          <div><strong>Email:</strong> ${escapeHtml(email)}</div>
        </div>
        <div style="white-space:pre-wrap;font-size:14px;line-height:1.65;color:#1e293b;background:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;padding:14px;">${escapeHtml(
          message
        )}</div>
        <p style="margin:14px 0 0;font-size:12px;color:#64748b;">
          Premi semplicemente <strong>Rispondi</strong> da questa email per rispondere direttamente a ${escapeHtml(email)}.
        </p>
      </div>
    </div>`;

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [notifyEmail],
        reply_to: email,
        subject: `💬 Messaggio diretto su Socrate da ${name || email}`,
        html,
      }),
    });

    if (!res.ok) {
      const txt = await res.text();
      console.error('Contact email Resend error:', txt);
      return new Response(
        JSON.stringify({
          error: 'Errore durante l’invio. Puoi scrivermi direttamente a info@socratetutor.it.',
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        ok: true,
        message: 'Messaggio inviato direttamente a Luca! Ti risponderò presto via email.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Contact POST error:', err);
    return new Response(
      JSON.stringify({ error: 'Errore imprevisto. Scrivimi a info@socratetutor.it.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
