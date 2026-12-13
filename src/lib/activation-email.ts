import { getSubjectMeta } from './types';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface ActivationEmailParams {
  toEmail: string;
  familyName: string;
  trialDays: number | null;
  parents: Array<{ name: string; username: string; password: string }>;
  students: Array<{
    name: string;
    username: string;
    password: string;
    schoolLevel: 'media' | 'superiore';
    gradeLabel: string;
    subjects: string[];
  }>;
}

export async function sendFamilyActivationEmail(
  params: ActivationEmailParams
): Promise<{ sent: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, error: 'RESEND_API_KEY non configurata.' };
  }

  const fromEmail =
    process.env.WAITLIST_FROM_EMAIL?.trim() || 'Socrate <info@socratetutor.it>';
  const replyTo = process.env.WAITLIST_NOTIFY_EMAIL?.trim() || 'info@socratetutor.it';

  const parentRowsHtml = params.parents
    .map(
      (p) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-weight:700;color:#0f172a;">${escapeHtml(p.name)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-family:monospace;color:#0369a1;font-weight:700;">${escapeHtml(p.username)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-family:monospace;color:#0f172a;font-weight:700;">${escapeHtml(p.password)}</td>
      </tr>`
    )
    .join('');

  const studentBlocksHtml = params.students
    .map((s) => {
      const subjectNames = (s.subjects || [])
        .map((id) => {
          const meta = getSubjectMeta(id);
          return `${meta.emoji} ${escapeHtml(meta.name)}`;
        })
        .join(' &middot; ');

      return `
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px;margin-bottom:10px;">
        <div style="font-size:14px;font-weight:800;color:#0f172a;margin-bottom:6px;">
          🎓 ${escapeHtml(s.name)} <span style="font-weight:600;color:#64748b;font-size:12px;">(${s.schoolLevel === 'superiore' ? 'Scuola Superiore' : 'Scuola Media'} &bull; ${escapeHtml(s.gradeLabel)})</span>
        </div>
        <div style="font-size:13px;color:#334155;margin-bottom:8px;">
          Nome utente: <strong style="font-family:monospace;color:#0369a1;">${escapeHtml(s.username)}</strong> &nbsp;|&nbsp;
          Password: <strong style="font-family:monospace;color:#0f172a;">${escapeHtml(s.password)}</strong>
        </div>
        <div style="font-size:12px;color:#475569;line-height:1.5;">
          <strong>Materie iniziali configurate:</strong><br/>
          ${subjectNames}
        </div>
      </div>`;
    })
    .join('');

  const trialBanner = `Il tuo <strong>profilo Genitore è attivo da subito</strong> (e non scade mai!). Appena accedi all&apos;Area Genitori potrai creare in autonomia il profilo del tuo <strong>primo figlio</strong>, che avrà subito <strong>7 giorni di prova gratuita</strong> (chat socratica e verifiche sempre attive + fino a <strong>5 Riassunti PDF, 5 Mappe Mentali e 5 Infografiche illustrate</strong>) senza carta di credito e con <strong>nessun rinnovo automatico</strong>. Se poi deciderai di attivare il mese completo a pagamento (9,90 € / 30 giorni), tutti i limiti spariscono e avrai tutto illimitato.`;

  const html = `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:620px;margin:0 auto;padding:20px;color:#0f172a;">
    <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:20px;overflow:hidden;box-shadow:0 6px 24px rgba(15,23,42,0.06);">
      <div style="background:linear-gradient(135deg,#0284c7,#4f46e5);padding:24px 28px;color:#ffffff;">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
          <img src="https://www.socratetutor.it/socrate-logo.png?v=2" alt="Socrate" width="46" height="46" style="border-radius:12px;display:block;" />
          <span style="font-size:24px;font-weight:900;letter-spacing:-0.02em;">Socrate</span>
        </div>
        <h1 style="margin:0;font-size:21px;line-height:1.3;font-weight:800;">
          Il tuo accesso a Socrate è attivo!
        </h1>
        <p style="margin:6px 0 0;font-size:14px;opacity:0.92;">
          Benvenuto in Socrate, ${escapeHtml(params.familyName)}
        </p>
      </div>

      <div style="padding:24px 28px;font-size:14px;line-height:1.6;color:#334155;">
        <p style="margin-top:0;">Ciao! ${trialBanner}</p>

        <div style="text-align:center;margin:20px 0;">
          <a href="https://www.socratetutor.it/app" style="display:inline-block;background:linear-gradient(135deg,#0284c7,#4f46e5);color:#ffffff;text-decoration:none;font-weight:800;font-size:14px;padding:12px 26px;border-radius:12px;">
            Accedi a Socrate &rarr;
          </a>
        </div>

        <p style="font-size:12px;background:#fef3c7;border:1px solid #fde68a;color:#92400e;padding:10px 12px;border-radius:10px;margin:16px 0;">
          <strong>Nota importante:</strong> sia il <strong>Nome utente</strong> sia la <strong>Password</strong> distinguono <strong>MAIUSCOLE e minuscole</strong>. Per sicurezza è consentito 1 solo dispositivo connesso alla volta per ciascun utente.
        </p>

        <h2 style="font-size:15px;color:#0f172a;margin:20px 0 8px;">👨‍👩‍👦 1. Accesso Area Genitori</h2>
        <p style="margin:0 0 10px;font-size:13px;color:#475569;">
          Il tuo profilo <strong>Genitore non scade mai</strong>: puoi accedere in qualsiasi momento per seguire i progressi, consultare lo storico e gestire l&apos;abbonamento dei tuoi figli senza alcun rinnovo automatico.
        </p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
          <thead>
            <tr style="background:#f1f5f9;text-align:left;font-size:11px;text-transform:uppercase;color:#64748b;">
              <th style="padding:8px 10px;">Genitore</th>
              <th style="padding:8px 10px;">Nome utente</th>
              <th style="padding:8px 10px;">Password</th>
            </tr>
          </thead>
          <tbody>
            ${parentRowsHtml}
          </tbody>
        </table>

        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;margin-top:14px;font-size:13px;color:#334155;">
          <div style="font-weight:800;color:#0f172a;margin-bottom:8px;">🧭 Come orientarti nell&apos;Area Genitori (le 4 schede in alto)</div>
          <ul style="margin:0;padding-left:18px;line-height:1.65;">
            <li><strong>📊 Statistiche</strong>: panoramica in tempo reale (<em>Chat, Messaggi, Verifiche, Media voti, Riassunti, Infografiche, Mappe Mentali</em>) + la scheda di ogni figlio con i giorni rimasti e il pulsante per sbloccare o rinnovare 30 giorni quando preferisci.</li>
            <li><strong>🏅 Verifiche</strong>: l&apos;elenco di tutte le verifiche simulate svolte da tuo figlio, con voto in decimi e dettaglio di ogni domanda e risposta.</li>
            <li><strong>💬 Trascrizioni</strong>: tutte le conversazioni reali tra tuo figlio e Socrate, così vedi sempre cosa ha studiato e su cosa ha avuto dubbi.</li>
            <li><strong>📖 Materie</strong>: per scegliere la scuola (Media o indirizzo di Superiore), attivare o aggiungere qualsiasi materia specifica della sua classe e salvare subito.</li>
            <li><strong>👤+ Aggiungi figlio</strong>: il pulsante in alto nella barra per creare il tuo primo figlio gratis (7 giorni) oppure richiedere l&apos;attivazione di figli successivi (con stanza, materie e scadenza dedicate).</li>
          </ul>
        </div>

        <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;padding:14px 16px;margin-top:18px;font-size:13px;color:#0c4a6e;">
          <div style="font-weight:800;margin-bottom:6px;">🎁 2. Crea il tuo primo figlio e inizia i 7 giorni gratis!</div>
          <ol style="margin:0;padding-left:18px;line-height:1.65;">
            <li>Accedi su <strong>socratetutor.it/app</strong> con le credenziali <strong>Genitore</strong> qui sopra.</li>
            <li>Clicca sul pulsante <strong>Crea il 1° figlio gratis</strong> (o <strong>+ Aggiungi figlio</strong> in alto).</li>
            <li>Inserisci nome, nome utente, password e scuola (Media o Superiore): partiranno subito i <strong>7 giorni gratuiti</strong> (con fino a 5 Riassunti PDF, 5 Mappe Mentali e 5 Infografiche; passando poi al mese a pagamento da 9,90 € tutti i limiti spariscono e diventa tutto illimitato).</li>
          </ol>
          <p style="margin:8px 0 0;font-size:12px;color:#0369a1;">
            <strong>Importante:</strong> i 7 giorni di prova gratuita valgono solo per il <strong>primo figlio</strong> creato. Se vorrai aggiungere un secondo figlio, potrai richiederlo sempre da <strong>+ Aggiungi figlio</strong> con piano mensile senza limiti da 9,90 € / 30 giorni.
          </p>
        </div>

        <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;padding:14px 16px;margin-top:18px;font-size:13px;color:#0c4a6e;">
          <div style="font-weight:800;margin-bottom:6px;">📚 Come personalizzare le materie (soprattutto per le Superiori)</div>
          <ol style="margin:0;padding-left:18px;line-height:1.6;">
            <li>Accedi su <strong>socratetutor.it/app</strong> con le tue credenziali <strong>Genitore</strong>.</li>
            <li>Clicca sul tab <strong>Materie</strong> in alto.</li>
            <li>Scegli l’indirizzo della scuola superiore (o la 2ª lingua alle medie), spunta le materie desiderate oppure aggiungi qualsiasi materia specifica della sua classe e clicca <strong>Salva materie</strong>.</li>
          </ol>
        </div>

        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:14px 16px;margin-top:14px;font-size:13px;color:#166534;">
          <div style="font-weight:800;margin-bottom:6px;">💳 Come funzionano il rinnovo e il pagamento (nessun rinnovo automatico)</div>
          <ul style="margin:0;padding-left:18px;line-height:1.65;">
            <li><strong>Nessun addebito automatico:</strong> alla scadenza dei 7 giorni gratuiti (e alla fine di ogni mese da 30 giorni) non viene addebitato nulla in automatico.</li>
            <li><strong>Come attivare o rinnovare 30 giorni (9,90 € per profilo studente):</strong> puoi farlo in qualsiasi momento direttamente dalla scheda di tuo figlio dentro l&apos;<strong>Area Genitori</strong>, oppure dal link che riceverai via email 2 giorni prima della scadenza.</li>
            <li><strong>Modalità di pagamento:</strong> il pagamento avviene tramite <strong>PayPal</strong>: puoi pagare con il tuo account PayPal oppure selezionare direttamente <strong>carta di debito o credito</strong>. Appena confermato, il profilo viene sbloccato per 30 giorni senza limiti e ricevi subito un&apos;email di conferma.</li>
          </ul>
        </div>

        <p style="margin:20px 0 0;font-size:13px;color:#475569;">
          Hai domande, vuoi un consiglio su come iniziare o desideri attivare un profilo aggiuntivo per un secondo figlio? <strong>Rispondi direttamente a questa email</strong>: ti leggo personalmente!
        </p>
        <p style="margin:14px 0 0;font-size:13px;color:#0f172a;">
          Buon studio,<br/>
          <strong>Luca</strong>, <em>Papà e creatore di Socrate</em><br/>
          <a href="https://www.socratetutor.it" style="color:#0284c7;text-decoration:none;">www.socratetutor.it</a>
        </p>
      </div>
    </div>
  </div>`;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.toEmail],
        reply_to: replyTo,
        subject: '🦉 Il tuo accesso a Socrate è attivo! Credenziali e guida rapida',
        html,
      }),
    });

    if (!res.ok) {
      const txt = await res.text();
      console.error('Resend activation email failed:', txt);
      return { sent: false, error: 'Invio email fallito via Resend.' };
    }

    return { sent: true };
  } catch (err) {
    console.error('Resend activation email error:', err);
    return { sent: false, error: 'Errore di rete durante invio email.' };
  }
}

export interface NewChildActivationEmailParams {
  toEmail: string;
  familyName: string;
  newStudents: Array<{
    name: string;
    username: string;
    password: string;
    gradeLabel: string;
    plan: 'trial' | 'active' | 'founder';
    expiresAt: string | null;
  }>;
}

/**
 * Invia al genitore l'email di conferma attivazione quando l'amministratore aggiunge
 * uno o più nuovi figli alla famiglia (con credenziali di accesso e data di scadenza).
 */
export async function sendNewChildActivatedEmail(
  params: NewChildActivationEmailParams
): Promise<{ sent: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, error: 'RESEND_API_KEY non configurata.' };
  }
  if (!params.toEmail || !params.toEmail.includes('@') || params.newStudents.length === 0) {
    return { sent: false, error: 'Destinatario o studenti non validi.' };
  }

  const fromEmail =
    process.env.WAITLIST_FROM_EMAIL?.trim() || 'Socrate <info@socratetutor.it>';
  const replyTo =
    process.env.WAITLIST_NOTIFY_EMAIL?.trim() ||
    process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() ||
    'info@socratetutor.it';

  const namesList = params.newStudents.map((s) => s.name).join(', ');
  const isPlural = params.newStudents.length > 1;
  const isTrialEmail = params.newStudents.every((s) => s.plan === 'trial');
  const isFounderEmail = params.newStudents.every((s) => s.plan === 'founder' || !s.expiresAt);
  const activationDateStr = new Date().toLocaleDateString('it-IT', {
    timeZone: 'Europe/Rome',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const studentBlocksHtml = params.newStudents
    .map((s) => {
      const expStr = s.expiresAt
        ? new Date(s.expiresAt).toLocaleDateString('it-IT', {
            timeZone: 'Europe/Rome',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
          })
        : null;
      const expiryLabel =
        s.plan === 'founder' || !expStr
          ? `Attivato il ${activationDateStr} • Accesso Illimitato (Founder)`
          : s.plan === 'trial'
            ? `Prova gratuita 7 giorni: attivata il ${activationDateStr}, scade il ${expStr}`
            : `Abbonamento completo senza limiti: attivato il ${activationDateStr}, scade il ${expStr}`;
      return `
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;margin-bottom:10px;">
          <div style="font-weight:800;color:#0f172a;font-size:15px;margin-bottom:4px;">🎓 ${escapeHtml(s.name)} <span style="font-weight:500;color:#64748b;font-size:12px;">(${escapeHtml(s.gradeLabel)})</span></div>
          <div style="font-size:12.5px;color:${s.plan === 'trial' ? '#b45309' : '#059669'};font-weight:700;margin-bottom:8px;">${s.plan === 'trial' ? '⏳' : '✅'} ${escapeHtml(expiryLabel)}</div>
          <div style="font-size:13.5px;color:#334155;">Nome utente: <code style="background:#e2e8f0;padding:2px 7px;border-radius:6px;font-weight:700;color:#0f172a;">${escapeHtml(s.username)}</code></div>
          <div style="font-size:13.5px;color:#334155;margin-top:4px;">Password: <code style="background:#e2e8f0;padding:2px 7px;border-radius:6px;font-weight:700;color:#0f172a;">${escapeHtml(s.password)}</code></div>
        </div>`;
    })
    .join('');

  const headerTag = isTrialEmail
    ? 'Socrate • Prova gratuita 7 giorni attiva'
    : isFounderEmail
      ? 'Socrate • Profilo Illimitato attivo'
      : 'Socrate • Abbonamento mensile attivo';

  const headerTitle = isTrialEmail
    ? `🎉 Profilo di ${escapeHtml(namesList)} attivo: iniziano i 7 giorni gratuiti!`
    : isPlural
      ? `🎉 I profili di ${escapeHtml(namesList)} sono attivi senza limiti!`
      : `🎉 Il profilo di ${escapeHtml(namesList)} è attivo senza limiti!`;

  const planBannerHtml = isTrialEmail
    ? `<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:13px 16px;margin:14px 0;font-size:13px;color:#92400e;line-height:1.6;">
        <strong>⏳ Cosa include la prova gratuita di 7 giorni:</strong><br/>
        Chat socratica e verifiche sempre attive + fino a <strong>5 Riassunti PDF</strong>, <strong>5 Mappe Mentali</strong> e <strong>5 Infografiche illustrate</strong>.<br/>
        Quando vorrai attivare il mese a pagamento (<strong>9,90 € / 30 giorni</strong>, senza rinnovo automatico), <strong>tutti i limiti spariscono e diventa tutto illimitato</strong>!
      </div>`
    : `<div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:13px 16px;margin:14px 0;font-size:13px;color:#166534;line-height:1.6;">
        <strong>✅ Abbonamento completo senza limiti attivo:</strong><br/>
        Chat socratica, verifiche con voto in decimi, Riassunti PDF A4, Mappe Mentali e Infografiche illustrate sono tutti <strong>illimitati</strong> fino alla data di scadenza indicata sopra.
      </div>`;

  const emailSubject = isTrialEmail
    ? `🎉 Profilo di ${namesList} attivo: iniziano i 7 giorni gratuiti su Socrate!`
    : isPlural
      ? `🎉 Profili studente attivati senza limiti su Socrate (${namesList})`
      : `🎉 Profilo di ${namesList} attivo senza limiti su Socrate!`;

  const html = `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f1f5f9;padding:28px 16px;color:#0f172a;">
    <div style="max-width:580px;margin:0 auto;background:#ffffff;border-radius:20px;border:1px solid #e2e8f0;overflow:hidden;box-shadow:0 10px 25px rgba(15,23,42,0.06);">
      <div style="background:linear-gradient(135deg,#059669,#0284c7);padding:26px 28px;color:#ffffff;">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;opacity:0.9;">
          ${headerTag}
        </div>
        <h1 style="margin:6px 0 0;font-size:21px;line-height:1.25;font-weight:800;">
          ${headerTitle}
        </h1>
      </div>

      <div style="padding:26px 28px;font-size:14.5px;line-height:1.65;color:#334155;">
        <p style="margin-top:0;">
          Ciao <strong>${escapeHtml(params.familyName)}</strong>,<br/>
          ti confermiamo che ${isPlural ? 'i nuovi profili studente sono stati attivati' : `il profilo studente di <strong>${escapeHtml(namesList)}</strong> è stato attivato`} ed è già pronto per iniziare a studiare su <strong>Socrate</strong>!
        </p>

        ${planBannerHtml}

        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:11px 14px;margin:14px 0;font-size:12.5px;color:#334155;">
          <strong>Nota importante:</strong> Nome utente e Password distinguono <strong>MAIUSCOLE e minuscole</strong> (ti consigliamo di copiarli esattamente come indicati qui sotto).
        </div>

        <h2 style="font-size:14px;font-weight:800;color:#0f172a;margin:18px 0 10px;">
          Credenziali di accesso e validità
        </h2>
        ${studentBlocksHtml}

        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:15px 18px;margin:16px 0;">
          <div style="font-weight:800;color:#0f172a;font-size:13.5px;margin-bottom:8px;">
            🔑 Come accedere (in 30 secondi)
          </div>
          <ol style="margin:0;padding-left:18px;font-size:13px;line-height:1.7;color:#334155;">
            <li>Apri <a href="https://www.socratetutor.it/app" style="color:#0284c7;font-weight:700;text-decoration:none;">www.socratetutor.it/app</a> da computer, tablet o smartphone.</li>
            <li>Inserisci <strong>Nome utente</strong> e <strong>Password</strong> dello studente indicati sopra (rispettando maiuscole e minuscole).</li>
            <li>Scegli la <strong>materia</strong> dall&apos;elenco ed entra subito nell&apos;Aula Studio!</li>
          </ol>
        </div>

        <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:14px;padding:16px 18px;margin:16px 0;">
          <div style="font-weight:800;color:#0369a1;font-size:13.5px;margin-bottom:8px;">
            🏛️ Cosa può fare tuo figlio nelle Aule Studio di Socrate
          </div>
          <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.7;color:#1e293b;">
            <li><strong>Stanze dedicate per materia:</strong> ogni materia ha il proprio spazio ordinato (puoi aggiungerne o toglierne altre in qualsiasi momento dalla tua Area Genitori).</li>
            <li><strong>Chat con metodo socratico:</strong> Socrate non dà mai risposte pronte da copiare, ma guida passo passo con domande e suggerimenti per far capire davvero l&apos;argomento.</li>
            <li><strong>Foto delle pagine del libro e PDF:</strong> può scattare foto del quaderno/libro o caricare un capitolo in PDF per studiare esattamente sul programma della sua classe.</li>
            <li><strong>Riassunti PDF, Mappe Mentali e Infografiche:</strong> per generarli basta allegare le foto o il PDF e scrivere in chat a Socrate, ad esempio: <em>&ldquo;Socrate, creami un riassunto sulla base delle foto o del PDF che ti ho inviato&rdquo;</em> (oppure chiedere una mappa mentale o un&apos;infografica, o cliccare direttamente i pulsanti rapidi sotto gli allegati).</li>
            <li><strong>Verifiche con voto in decimi e Mini-Test di Rivincita:</strong> può simulare verifiche miste (scelta multipla e domande aperte) per allenarsi prima di interrogazioni e compiti in classe, ripassando subito gli errori.</li>
            <li><strong>100% concentrato sullo studio:</strong> l&apos;aula blocca automaticamente richieste fuori tema o distrazioni.</li>
          </ul>
        </div>

        <div style="text-align:center;margin:22px 0 16px;">
          <a href="https://www.socratetutor.it/app" style="display:inline-block;background:linear-gradient(135deg,#0284c7,#4f46e5);color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:14px 28px;border-radius:14px;">
            Accedi subito a Socrate →
          </a>
        </div>

        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:12px 15px;font-size:12.5px;color:#166534;">
          <strong>Nessun rinnovo automatico:</strong> alla scadenza non verrà addebitato nulla in automatico. Dalla tua Area Genitori potrai controllare in qualsiasi momento lo stato del profilo, le materie e i giorni rimasti.
        </div>

        <p style="margin:18px 0 0;font-size:13px;color:#0f172a;">
          Buon studio,<br/>
          <strong>Luca</strong> (Papà e creatore di Socrate)<br/>
          <a href="https://www.socratetutor.it" style="color:#0284c7;text-decoration:none;">www.socratetutor.it</a>
        </p>
      </div>
    </div>
  </div>`;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.toEmail],
        reply_to: replyTo,
        subject: emailSubject,
        html,
      }),
    });

    if (!res.ok) {
      const txt = await res.text();
      console.error('Resend new child activation email failed:', txt);
      return { sent: false, error: 'Invio email attivazione figlio fallito.' };
    }

    return { sent: true };
  } catch (err) {
    console.error('Resend new child activation email error:', err);
    return { sent: false, error: 'Errore di rete durante invio email.' };
  }
}

export interface ChildDeletedEmailParams {
  familyName: string;
  parentEmail?: string;
  studentName: string;
  studentUsername: string;
  remainingStudentsCount: number;
}

/**
 * Invia una doppia email quando un genitore elimina il profilo di un figlio:
 * 1) Email di conferma al genitore
 * 2) Email di notifica all'amministratore di Socrate
 */
export async function sendChildDeletedEmails(
  params: ChildDeletedEmailParams
): Promise<{ parentSent: boolean; adminSent: boolean }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return { parentSent: false, adminSent: false };

  const fromEmail =
    process.env.WAITLIST_FROM_EMAIL?.trim() || 'Socrate <info@socratetutor.it>';
  const adminEmail =
    process.env.WAITLIST_NOTIFY_EMAIL?.trim() ||
    process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() ||
    'info@socratetutor.it';

  const dateIt = new Date().toLocaleString('it-IT', {
    timeZone: 'Europe/Rome',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  let parentSent = false;
  let adminSent = false;

  // 1) Email di conferma al genitore
  if (params.parentEmail && params.parentEmail.includes('@')) {
    const parentHtml = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f1f5f9;padding:28px 16px;color:#0f172a;">
      <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:18px;border:1px solid #e2e8f0;overflow:hidden;">
        <div style="background:#0f172a;padding:22px 26px;color:#ffffff;">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#94a3b8;">
            Socrate • Area Genitori
          </div>
          <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;">
            Profilo di ${escapeHtml(params.studentName)} eliminato
          </h1>
        </div>
        <div style="padding:24px 26px;font-size:14px;line-height:1.65;color:#334155;">
          <p style="margin-top:0;">
            Ciao <strong>${escapeHtml(params.familyName)}</strong>,
          </p>
          <p>
            ti confermiamo che il profilo studente di <strong>${escapeHtml(params.studentName)}</strong> (<code>@${escapeHtml(params.studentUsername)}</code>) è stato eliminato correttamente il <strong>${escapeHtml(dateIt)}</strong>.
          </p>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 15px;font-size:13px;color:#475569;margin:14px 0;">
            • Le credenziali di accesso dello studente sono state disattivate subito.<br/>
            • Il tuo account Genitore rimane sempre attivo e accessibile.<br/>
            • Eventuali nuovi profili futuri potranno essere attivati dalla tua Area Genitori (la prova gratuita di 7 giorni è valida una sola volta per famiglia e non è riattivabile).
          </div>
          <p style="margin-bottom:0;font-size:13px;color:#0f172a;">
            Per qualsiasi necessità rispondi pure a questa email.<br/>
            <strong>Luca</strong> (Socrate)
          </p>
        </div>
      </div>
    </div>`;

    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [params.parentEmail],
          reply_to: adminEmail,
          subject: `Conferma eliminazione profilo ${params.studentName} su Socrate`,
          html: parentHtml,
        }),
      });
      parentSent = r.ok;
    } catch (err) {
      console.error('Child deleted parent email error:', err);
    }
  }

  // 2) Email di notifica all'amministratore
  const adminHtml = `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#f8fafc;color:#0f172a;">
    <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:22px;">
      <div style="font-size:18px;font-weight:800;color:#e11d48;margin-bottom:6px;">
        🗑️ Profilo figlio eliminato dal genitore
      </div>
      <p style="margin:0 0 14px;font-size:13.5px;color:#475569;">
        Un genitore ha eliminato un profilo studente dalla propria Area Genitori.
      </p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;font-size:13.5px;line-height:1.7;">
        <div><strong>Famiglia:</strong> ${escapeHtml(params.familyName)}</div>
        <div><strong>Email genitore:</strong> ${escapeHtml(params.parentEmail || 'Non indicata')}</div>
        <div><strong>Figlio eliminato:</strong> ${escapeHtml(params.studentName)} (@${escapeHtml(params.studentUsername)})</div>
        <div><strong>Figli rimasti in famiglia:</strong> ${params.remainingStudentsCount}</div>
        <div><strong>Data e ora:</strong> ${escapeHtml(dateIt)}</div>
      </div>
      <p style="margin:12px 0 0;font-size:12px;color:#64748b;">
        Nota anti-abuso: <code>trialUsed</code> è rimasto bloccato su <code>true</code> per questa famiglia.
      </p>
    </div>
  </div>`;

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [adminEmail],
        reply_to: params.parentEmail || adminEmail,
        subject: `🗑️ Figlio eliminato: ${params.studentName} (${params.familyName})`,
        html: adminHtml,
      }),
    });
    adminSent = r.ok;
  } catch (err) {
    console.error('Child deleted admin email error:', err);
  }

  return { parentSent, adminSent };
}
