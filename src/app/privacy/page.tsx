import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { LEGAL_INFO } from '@/lib/legal-config';

export const metadata: Metadata = {
  title: 'Informativa Privacy — Socrate Tutor',
  description: 'Informativa sul trattamento dei dati personali ai sensi dell’art. 13 del Regolamento (UE) 2016/679 (GDPR).',
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 py-10 sm:py-16 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-8">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-sky-600" />
            <span>Torna a Socrate</span>
          </Link>
        </div>

        <article className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-10 shadow-sm space-y-6 text-sm leading-relaxed">
          <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              <ShieldCheck className="w-4 h-4" />
              <span>Art. 13 Regolamento (UE) 2016/679 (GDPR)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              Informativa sulla Privacy
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ultimo aggiornamento: {LEGAL_INFO.lastUpdated}
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              1. Titolare del trattamento
            </h2>
            <p>
              Il Titolare del trattamento dei dati personali raccolti tramite il sito{' '}
              <strong>{LEGAL_INFO.siteUrl}</strong> è <strong>{LEGAL_INFO.controllerName}</strong> ({LEGAL_INFO.country}).
              Per qualsiasi richiesta relativa alla privacy o per esercitare i tuoi diritti puoi scrivere a:{' '}
              <a href={`mailto:${LEGAL_INFO.contactEmail}`} className="text-sky-600 dark:text-sky-400 underline font-semibold">
                {LEGAL_INFO.contactEmail}
              </a>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              2. Quali dati raccogliamo e perché
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>Lista d&apos;attesa / richiesta prova gratuita:</strong> indirizzo email del genitore o tutor, percorso scolastico selezionato, data del consenso e eventuale parametro di provenienza (es. <code>utm_source</code>). <em>Base giuridica:</em> consenso esplicito dell&apos;interessato (art. 6, par. 1, lett. a GDPR), utilizzato esclusivamente per inviarti l&apos;invito ai 7 giorni di prova gratuita.
              </li>
              <li>
                <strong>Utilizzo dell&apos;applicazione riservata (<code>/app</code>):</strong> credenziali tecniche di accesso, sessioni di studio, materiali caricati dallo studente (es. foto di pagine del libro di testo) e risultati delle verifiche simulate. <em>Base giuridica:</em> esecuzione del servizio richiesto (art. 6, par. 1, lett. b GDPR).
              </li>
              <li>
                <strong>Statistiche anonime sulla landing page:</strong> solo previo tuo consenso esplicito tramite il banner cookie, attiviamo Microsoft Clarity sulla sola pagina pubblica <code>/</code> (mai all&apos;interno dell&apos;area studio <code>/app</code>) per comprendere come migliorare la chiarezza della pagina.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              3. Tutela dei minori e divieto di dati sensibili
            </h2>
            <p>
              In conformità all&apos;art. 8 del GDPR e all&apos;art. 2-quinquies del Codice Privacy italiano, l&apos;iscrizione alla lista d&apos;attesa e l&apos;eventuale attivazione di un account su {LEGAL_INFO.brandName} sono riservate esclusivamente a <strong>genitori, tutori legali o utenti maggiorenni</strong>.
            </p>
            <p>
              Si raccomanda di caricare esclusivamente materiale didattico (pagine di libri di testo, quaderni, esercizi) e di <strong>non inserire dati personali sensibili o sanitari</strong> (es. certificazioni cliniche/DSA nominali, documenti di identità o foto di volti di minori).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              4. Fornitori tecnologici e trattamento AI
            </h2>
            <p>
              Per erogare il servizio ci avvaliamo di fornitori cloud selezionati che operano in qualità di Responsabili del trattamento:
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Vercel Inc.:</strong> hosting dell&apos;applicazione web e sicurezza dell&apos;infrastruttura.
              </li>
              <li>
                <strong>Google Cloud / Firebase Firestore:</strong> archiviazione protetta della lista d&apos;attesa e delle sessioni di studio.
              </li>
              <li>
                <strong>Google Gemini API (piano a pagamento):</strong> elaborazione delle spiegazioni socratiche, riassunti, mappe mentali, infografiche e verifiche. In base ai termini del piano a pagamento Google Gemini API, <strong>Google non utilizza i contenuti inviati dagli utenti per addestrare i propri modelli AI</strong> e i file caricati tramite Files API vengono rimossi automaticamente dopo 48 ore.
              </li>
              <li>
                <strong>Microsoft Clarity (solo su consenso):</strong> mappe di calore e metriche UX anonime limitate alla sola landing page pubblica.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              5. Conservazione dei dati
            </h2>
            <p>
              I dati della lista d&apos;attesa sono conservati fino all&apos;invio dell&apos;invito e comunque per un massimo di 12 mesi, salvo precedente richiesta di cancellazione o revoca del consenso. I dati dell&apos;area studio sono conservati per il tempo necessario a consentire lo storico didattico al genitore e possono essere cancellati su richiesta in qualsiasi momento.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              6. Diritti dell&apos;interessato
            </h2>
            <p>
              In qualsiasi momento puoi esercitare i diritti previsti dagli artt. 15–22 del GDPR (accesso, rettifica, cancellazione, limitazione, portabilità, opposizione e revoca del consenso) scrivendo a{' '}
              <a href={`mailto:${LEGAL_INFO.contactEmail}`} className="text-sky-600 dark:text-sky-400 underline font-semibold">
                {LEGAL_INFO.contactEmail}
              </a>
              . Hai inoltre il diritto di proporre reclamo al <strong>Garante per la protezione dei dati personali</strong> (www.garanteprivacy.it).
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
