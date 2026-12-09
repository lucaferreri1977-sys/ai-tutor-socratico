'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Cookie, Settings2 } from 'lucide-react';
import { LEGAL_INFO } from '@/lib/legal-config';
import { CookieConsentBanner, openCookiePreferences } from '@/components/CookieConsentBanner';

export default function CookiePolicyPage() {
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
              <Cookie className="w-4 h-4" />
              <span>Linee Guida Garante Privacy</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              Cookie Policy
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ultimo aggiornamento: {LEGAL_INFO.lastUpdated}
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              1. Cosa sono i cookie e tecnologie simili
            </h2>
            <p>
              I cookie e lo storage locale del browser (<code>localStorage</code>) sono piccoli dati salvati sul tuo dispositivo per permettere il corretto funzionamento del sito (ad esempio ricordare la tua scelta sui cookie o mantenere attiva la sessione di studio) e, solo con il tuo consenso, analizzare in forma aggregata come viene navigata la landing page.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              2. Categorie utilizzate su {LEGAL_INFO.domain}
            </h2>
            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white">
                  <tr>
                    <th className="p-3 font-bold border-b border-slate-200 dark:border-slate-700">Tipologia</th>
                    <th className="p-3 font-bold border-b border-slate-200 dark:border-slate-700">Finalità</th>
                    <th className="p-3 font-bold border-b border-slate-200 dark:border-slate-700">Consenso</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  <tr>
                    <td className="p-3 font-semibold">Tecnici / Necessari</td>
                    <td className="p-3 text-slate-600 dark:text-slate-300">
                      Memorizzazione della preferenza cookie (<code>socrate_cookie_consent</code>) e mantenimento della sessione autenticata nell&apos;area riservata <code>/app</code> (<code>socrate_auth_session</code>).
                    </td>
                    <td className="p-3 font-semibold text-emerald-600 dark:text-emerald-400">Sempre attivi</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold">Analitici opzionali (Microsoft Clarity)</td>
                    <td className="p-3 text-slate-600 dark:text-slate-300">
                      Mappe di calore e statistiche anonime di navigazione attive <strong>solo sulla landing page pubblica</strong> (mai dentro <code>/app</code>) per migliorare chiarezza e leggibilità.
                    </td>
                    <td className="p-3 font-semibold text-sky-600 dark:text-sky-400">Bloccati finché non accetti</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              3. Modifica o revoca del consenso
            </h2>
            <p>
              Puoi rivedere o revocare in qualsiasi momento la tua scelta sui cookie analitici cliccando il pulsante qui sotto:
            </p>
            <button
              type="button"
              onClick={openCookiePreferences}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Settings2 className="w-4 h-4" />
              <span>Gestisci preferenze cookie</span>
            </button>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              4. Contatti
            </h2>
            <p>
              Per domande o richieste relative ai cookie o ai tuoi dati personali scrivi a{' '}
              <a href={`mailto:${LEGAL_INFO.contactEmail}`} className="text-sky-600 dark:text-sky-400 underline font-semibold">
                {LEGAL_INFO.contactEmail}
              </a>{' '}
              oppure consulta l&apos;
              <Link href="/privacy" className="text-sky-600 dark:text-sky-400 underline font-semibold">
                Informativa Privacy
              </Link>
              .
            </p>
          </section>
        </article>
      </div>
      <CookieConsentBanner />
    </main>
  );
}
