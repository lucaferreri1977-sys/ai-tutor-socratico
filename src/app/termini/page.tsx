import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowLeft, FileText } from 'lucide-react';
import { LEGAL_INFO } from '@/lib/legal-config';

export const metadata: Metadata = {
  title: 'Termini e Condizioni d’Uso — Socrate Tutor',
  description: 'Termini e condizioni di utilizzo del sito e del servizio didattico Socrate.',
};

export default function TermsPage() {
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
              <FileText className="w-4 h-4" />
              <span>Condizioni Generali</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              Termini e Condizioni d&apos;Uso
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ultimo aggiornamento: {LEGAL_INFO.lastUpdated}
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              1. Natura del servizio
            </h2>
            <p>
              <strong>{LEGAL_INFO.brandName}</strong> ({LEGAL_INFO.siteUrl}) è uno strumento digitale di supporto allo studio basato su Intelligenza Artificiale e metodo socratico. Il servizio è progettato per affiancare gli studenti nello studio quotidiano, ma <strong>non sostituisce la scuola, gli insegnanti, i libri di testo né percorsi specialistici</strong> (inclusi supporti clinici o diagnostici per DSA/BES).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              2. Requisiti di accesso e responsabilità genitoriale
            </h2>
            <p>
              L&apos;iscrizione alla lista d&apos;attesa e l&apos;eventuale attivazione di un profilo studente sono consentite esclusivamente a soggetti maggiorenni (genitori o tutori legali), i quali mantengono la supervisione sull&apos;utilizzo del servizio da parte dello studente minore tramite l&apos;apposito Pannello Genitori.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              3. Contenuti generati dall&apos;Intelligenza Artificiale
            </h2>
            <p>
              I riassunti, le mappe mentali, le infografiche e le verifiche sono generati tramite modelli di Intelligenza Artificiale. Pur adottando controlli di qualità e verifica di copertura delle pagine, l&apos;AI può occasionalmente generare imprecisioni: è sempre responsabilità dello studente e del genitore verificare i contenuti rispetto al libro di testo e alle indicazioni dei docenti. Il Titolare non garantisce specifici risultati o voti scolastici.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              4. Materiali caricati dagli utenti e diritto d&apos;autore
            </h2>
            <p>
              Le fotografie o i file PDF di pagine di libri caricati nell&apos;area studio sono elaborati esclusivamente per <strong>uso personale e privato di studio</strong> del singolo studente e non vengono mai pubblicati, rivenduti o condivisi con altri utenti. L&apos;utente dichiara di avere il legittimo possesso del materiale caricato e si impegna a non caricare contenuti illeciti o dati personali sensibili/sanitari.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              5. Proprietà intellettuale e anteprime
            </h2>
            <p>
              Il marchio {LEGAL_INFO.brandName}, il codice, la grafica e le anteprime dimostrative pubblicate su {LEGAL_INFO.domain} sono di proprietà di {LEGAL_INFO.controllerName} e non possono essere copiati, scaricati o riutilizzati a fini commerciali senza autorizzazione scritta.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              6. Contatti e legge applicabile
            </h2>
            <p>
              I presenti Termini sono regolati dalla legge italiana. Per informazioni o segnalazioni scrivi a{' '}
              <a href={`mailto:${LEGAL_INFO.contactEmail}`} className="text-sky-600 dark:text-sky-400 underline font-semibold">
                {LEGAL_INFO.contactEmail}
              </a>
              .
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
