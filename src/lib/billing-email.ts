import crypto from 'crypto';
import type { FamilyRecord } from './types';

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getBillingSecret(): string {
  return (
    process.env.AUTH_TOKEN_SECRET?.trim() ||
    process.env.ADMIN_PASSWORD?.trim() ||
    'socrate-billing-fallback-secret-2026'
  );
}

export function signPayPalRedirect(familyId: string, studentId?: string): string {
  return crypto
    .createHmac('sha256', getBillingSecret())
    .update(`paypal-redirect:${familyId}:${studentId || ''}`)
    .digest('hex')
    .slice(0, 24);
}

export function verifyPayPalRedirectSignature(
  familyId: string,
  sig: string,
  studentId?: string
): boolean {
  if (!familyId || !sig) return false;
  const expected = signPayPalRedirect(familyId, studentId);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(sig, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function buildPayPalTrackedUrl(
  familyId: string,
  studentId?: string,
  studentLabel?: string
): string {
  const sig = signPayPalRedirect(familyId, studentId);
  const params = new URLSearchParams({
    familyId,
    sig,
  });
  if (studentId) params.set('studentId', studentId);
  if (studentLabel) params.set('label', studentLabel);
  return `https://www.socratetutor.it/api/billing/paypal-redirect?${params.toString()}`;
}

async function sendResendEmail(payload: {
  to: string[];
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<{ sent: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, error: 'RESEND_API_KEY non configurata.' };
  }
  const fromEmail =
    process.env.WAITLIST_FROM_EMAIL?.trim() || 'Socrate <info@socratetutor.it>';
  const replyTo =
    payload.replyTo || process.env.WAITLIST_NOTIFY_EMAIL?.trim() || 'info@socratetutor.it';

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: payload.to,
        reply_to: replyTo,
        subject: payload.subject,
        html: payload.html,
      }),
    });

    if (!res.ok) {
      const txt = await res.text();
      console.error('Resend billing email failed:', txt);
      return { sent: false, error: 'Invio email fallito via Resend.' };
    }
    return { sent: true };
  } catch (err) {
    console.error('Resend billing email error:', err);
    return { sent: false, error: 'Errore di rete durante invio email.' };
  }
}

export type PaymentEmailKind =
  | 'trial_ending'
  | 'trial_expired'
  | 'renewal_ending'
  | 'renewal_expired'
  | 'manual_invite';

export async function sendPaymentReminderEmail(
  family: FamilyRecord,
  kind: PaymentEmailKind,
  targetStudent?: { id: string; name: string; expiresAt?: string | null }
): Promise<{ sent: boolean; error?: string }> {
  if (!family.email) {
    return { sent: false, error: 'La famiglia non ha un indirizzo email configurato.' };
  }

  const payUrl = buildPayPalTrackedUrl(family.id, targetStudent?.id, targetStudent?.name);
  const rawExpires = targetStudent?.expiresAt ?? family.expiresAt;
  const expiresLabel = rawExpires
    ? new Date(rawExpires).toLocaleDateString('it-IT', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    : 'a breve';
  const targetDisplay = targetStudent
    ? `il profilo di <strong>${escapeHtml(targetStudent.name)}</strong> (${escapeHtml(family.name)})`
    : `<strong>${escapeHtml(family.name)}</strong>`;
  const noteReference = targetStudent
    ? `Socrate - ${family.name} (${targetStudent.name})`
    : `Socrate - ${family.name}`;

  let subject = '';
  let heading = '';
  let intro = '';
  let ctaLabel = 'Attiva 30 giorni con PayPal (9,90 €) →';

  switch (kind) {
    case 'trial_ending':
      subject = `🦉 La prova gratuita di ${targetStudent?.name || 'Socrate'} scade tra poco (nessun rinnovo automatico)`;
      heading = 'La prova gratuita sta per terminare';
      intro = `La prova gratuita di 7 giorni per ${targetDisplay} scadrà il <strong>${expiresLabel}</strong>. Se si è trovato bene, puoi attivare 30 giorni di accesso completo (senza limiti su Riassunti, Mappe e Infografiche) con un semplice pagamento di <strong>9,90 €</strong> su PayPal.`;
      break;
    case 'trial_expired':
      subject = `🦉 Prova gratuita di ${targetStudent?.name || 'Socrate'} terminata — riattiva quando vuoi`;
      heading = 'La prova gratuita è terminata';
      intro = `I 7 giorni di prova gratuita per ${targetDisplay} si sono conclusi. Tutti i materiali, le chat e le verifiche restano al sicuro (e la tua Area Genitori resta sempre accessibile): se vuoi continuare per altri 30 giorni senza limiti, puoi riattivare l&apos;accesso in 1 clic con PayPal (<strong>9,90 €</strong>).`;
      ctaLabel = 'Riattiva 30 giorni con PayPal (9,90 €) →';
      break;
    case 'renewal_ending':
      subject = `🦉 Il mese su Socrate di ${targetStudent?.name || family.name} scade tra 3 giorni (nessun rinnovo automatico)`;
      heading = 'I 30 giorni su Socrate stanno per scadere';
      intro = `I 30 giorni di accesso completo per ${targetDisplay} scadranno il <strong>${expiresLabel}</strong>. Su Socrate <strong>non esiste alcun rinnovo automatico</strong>: se desideri proseguire per altri 30 giorni, puoi rinnovare liberamente cliccando qui sotto.`;
      ctaLabel = 'Rinnova altri 30 giorni con PayPal (9,90 €) →';
      break;
    case 'renewal_expired':
      subject = `🦉 Profilo ${targetStudent?.name || 'Socrate'} in pausa — rinnova quando vuoi (nessun addebito automatico)`;
      heading = 'Il periodo di 30 giorni è terminato';
      intro = `Il periodo mensile per ${targetDisplay} è terminato ed è stato messo in pausa (nessun addebito automatico! La tua Area Genitori resta comunque sempre aperta). Quando vuoi riprendere a studiare mantenendo tutto lo storico salvato, ti basta rinnovare altri 30 giorni qui sotto.`;
      ctaLabel = 'Rinnova 30 giorni con PayPal (9,90 €) →';
      break;
    case 'manual_invite':
    default:
      subject = `🦉 Attiva o rinnova ${targetStudent?.name || 'Socrate'} (9,90 € / 30 giorni — nessun rinnovo automatico)`;
      heading = 'Attiva 30 giorni completi su Socrate';
      intro = `Ecco il link diretto per attivare o rinnovare <strong>30 giorni completi</strong> per ${targetDisplay} a <strong>9,90 €</strong> (chat, verifiche, Riassunti PDF, Mappe Mentali e Infografiche senza limiti).`;
      break;
  }

  const html = `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;padding:20px;color:#0f172a;">
    <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:20px;overflow:hidden;box-shadow:0 6px 24px rgba(15,23,42,0.06);">
      <div style="background:linear-gradient(135deg,#0284c7,#4f46e5);padding:22px 26px;color:#ffffff;">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
          <img src="https://www.socratetutor.it/socrate-logo.png?v=2" alt="Socrate" width="42" height="42" style="border-radius:10px;display:block;" />
          <span style="font-size:22px;font-weight:900;">Socrate</span>
        </div>
        <h1 style="margin:0;font-size:20px;font-weight:800;line-height:1.3;">${heading}</h1>
      </div>

      <div style="padding:24px 26px;font-size:14px;line-height:1.65;color:#334155;">
        <p style="margin-top:0;">Ciao!</p>
        <p>${intro}</p>

        <div style="background:#f0fdf4;border:1px solid #bbf7d0;color:#166534;border-radius:12px;padding:12px 14px;font-size:13px;margin:16px 0;">
          ✅ <strong>Nessun rinnovo automatico:</strong> su Socrate non salviamo la tua carta e non ci sono addebiti automatici. Paghi 9,90 € solo per i 30 giorni che scegli di attivare.
        </div>

        <div style="text-align:center;margin:22px 0;">
          <a href="${payUrl}" style="display:inline-block;background:linear-gradient(135deg,#0284c7,#4f46e5);color:#ffffff;text-decoration:none;font-weight:800;font-size:14px;padding:13px 26px;border-radius:12px;">
            ${ctaLabel}
          </a>
        </div>

        <p style="font-size:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;color:#475569;">
          💡 <strong>Nota per PayPal:</strong> se puoi, indica nelle note del pagamento <strong>${escapeHtml(
            noteReference
          )}</strong>. Appena ricevo la notifica da PayPal attivo subito i 30 giorni e ti mando conferma via email!
        </p>

        <p style="margin:18px 0 0;font-size:13px;color:#475569;">
          Hai domande o vuoi darmi un feedback su come si è trovato tuo figlio? <strong>Rispondi direttamente a questa email</strong>: ti leggo personalmente.
        </p>
        <p style="margin:14px 0 0;font-size:13px;color:#0f172a;">
          A presto,<br/>
          <strong>Luca</strong> &mdash; <em>Papà e creatore di Socrate</em><br/>
          <a href="https://www.socratetutor.it" style="color:#0284c7;text-decoration:none;">www.socratetutor.it</a>
        </p>
      </div>
    </div>
  </div>`;

  return sendResendEmail({
    to: [family.email],
    subject,
    html,
  });
}

export async function sendPaymentClickNotificationToAdmin(
  family: FamilyRecord,
  studentLabel?: string
): Promise<{ sent: boolean; error?: string }> {
  const adminEmail = process.env.WAITLIST_NOTIFY_EMAIL?.trim() || 'info@socratetutor.it';
  const nowStr = new Date().toLocaleString('it-IT', { timeZone: 'Europe/Rome' });

  const html = `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:18px;color:#0f172a;">
    <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:22px;">
      <h2 style="margin:0 0 10px;font-size:18px;color:#0369a1;">💳 Un genitore ha appena cliccato il link PayPal!</h2>
      <p style="margin:0 0 12px;font-size:14px;color:#334155;">
        La seguente famiglia ha appena aperto il tuo link di pagamento PayPal (9,90 € / 30 gg):
      </p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px;font-size:13px;line-height:1.7;">
        <div><strong>Famiglia:</strong> ${escapeHtml(family.name)}</div>
        ${studentLabel ? `<div><strong>Profilo studente:</strong> ${escapeHtml(studentLabel)}</div>` : ''}
        <div><strong>Email:</strong> ${escapeHtml(family.email || 'Non indicata')}</div>
        <div><strong>Orario clic:</strong> ${escapeHtml(nowStr)}</div>
      </div>
      <p style="margin:14px 0 0;font-size:13px;color:#475569;">
        Appena ricevi la conferma di accredito da PayPal, entra nel <a href="https://www.socratetutor.it/app" style="color:#0284c7;font-weight:700;">Pannello Admin</a> e clicca <strong>✅ +30 gg</strong> sul profilo corrispondente!
      </p>
    </div>
  </div>`;

  return sendResendEmail({
    to: [adminEmail],
    subject: `💳 PayPal cliccato da: ${family.name}${studentLabel ? ` → ${studentLabel}` : ''}`,
    html,
  });
}

export async function sendRenewalConfirmedEmail(
  family: FamilyRecord,
  newExpiresAt: string,
  studentName?: string
): Promise<{ sent: boolean; error?: string }> {
  if (!family.email) return { sent: false };
  const expiresLabel = new Date(newExpiresAt).toLocaleDateString('it-IT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const targetText = studentName
    ? `il profilo di <strong>${escapeHtml(studentName)}</strong> (${escapeHtml(family.name)})`
    : `<strong>${escapeHtml(family.name)}</strong>`;

  const html = `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:580px;margin:0 auto;padding:20px;color:#0f172a;">
    <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:20px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#059669,#0284c7);padding:22px 26px;color:#ffffff;">
        <h1 style="margin:0;font-size:20px;font-weight:800;">✅ Socrate attivato per 30 giorni!</h1>
      </div>
      <div style="padding:24px 26px;font-size:14px;line-height:1.65;color:#334155;">
        <p style="margin-top:0;">Ciao! Ho ricevuto il pagamento e ho attivato il piano completo per ${targetText}.</p>
        <p>
          Tutte le funzioni (chat socratica, verifiche simulate, Riassunti PDF, Mappe Mentali e Infografiche senza limiti) sono attive fino al <strong>${expiresLabel}</strong>.
        </p>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;color:#166534;border-radius:12px;padding:12px 14px;font-size:13px;margin:16px 0;">
          ✅ <strong>Nessun rinnovo automatico:</strong> 3 giorni prima della scadenza riceverai un semplice promemoria e potrai decidere liberamente se rinnovare.
        </div>
        <div style="text-align:center;margin:20px 0;">
          <a href="https://www.socratetutor.it/app" style="display:inline-block;background:linear-gradient(135deg,#0284c7,#4f46e5);color:#ffffff;text-decoration:none;font-weight:800;font-size:14px;padding:12px 24px;border-radius:12px;">
            Vai a Socrate &rarr;
          </a>
        </div>
        <p style="margin:14px 0 0;font-size:13px;color:#0f172a;">
          Grazie di cuore per la fiducia e buon studio!<br/>
          <strong>Luca</strong> &mdash; <em>Papà e creatore di Socrate</em>
        </p>
      </div>
    </div>
  </div>`;

  return sendResendEmail({
    to: [family.email],
    subject: `✅ Socrate attivato per ${studentName || family.name}! 30 giorni completi sbloccati`,
    html,
  });
}
