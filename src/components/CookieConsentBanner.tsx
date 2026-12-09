'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Script from 'next/script';
import { Cookie, ShieldCheck, X } from 'lucide-react';

export const COOKIE_CONSENT_KEY = 'socrate_cookie_consent';
export const OPEN_COOKIE_BANNER_EVENT = 'socrate-open-cookie-banner';

type ConsentValue = 'necessary' | 'all' | null;

const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID?.trim() || '';

export function openCookiePreferences() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(OPEN_COOKIE_BANNER_EVENT));
  }
}

export function CookieConsentBanner() {
  const [consent, setConsent] = useState<ConsentValue>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(COOKIE_CONSENT_KEY);
      if (saved === 'all' || saved === 'necessary') {
        setConsent(saved);
        setVisible(false);
      } else {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }

    const handleReopen = () => setVisible(true);
    window.addEventListener(OPEN_COOKIE_BANNER_EVENT, handleReopen);
    return () => window.removeEventListener(OPEN_COOKIE_BANNER_EVENT, handleReopen);
  }, []);

  const saveChoice = (value: 'necessary' | 'all') => {
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, value);
      localStorage.setItem(`${COOKIE_CONSENT_KEY}_at`, new Date().toISOString());
    } catch {
      // ignore
    }
    setConsent(value);
    setVisible(false);
  };

  return (
    <>
      {/* Blocco preventivo conforme al Garante Privacy: Microsoft Clarity si carica SOLO dopo consenso esplicito "all" */}
      {consent === 'all' && CLARITY_ID && (
        <Script id="microsoft-clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "${CLARITY_ID}");`}
        </Script>
      )}

      {visible && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Informativa sui cookie"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-50 sm:max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl shadow-slate-950/20 p-5 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400 flex items-center justify-center flex-shrink-0">
                <Cookie className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  La tua privacy su Socrate
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-500" />
                  <span>Nessun tracciamento senza consenso</span>
                </p>
              </div>
            </div>
            {/* La chiusura tramite X equivale al rifiuto dei cookie non tecnici (Linee Guida Garante) */}
            <button
              type="button"
              onClick={() => saveChoice('necessary')}
              aria-label="Chiudi e mantieni solo i cookie tecnici"
              title="Chiudi e mantieni solo i cookie tecnici"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Usiamo cookie tecnici necessari al funzionamento del sito e, solo con il tuo consenso, strumenti statistici anonimi (<strong>Microsoft Clarity</strong>) per migliorare la leggibilità di questa pagina. Puoi cambiare scelta in qualsiasi momento dalla{' '}
            <Link href="/cookie" className="text-sky-600 dark:text-sky-400 underline font-semibold">
              Cookie Policy
            </Link>{' '}
            o dall&apos;
            <Link href="/privacy" className="text-sky-600 dark:text-sky-400 underline font-semibold">
              Informativa Privacy
            </Link>
            .
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => saveChoice('necessary')}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              Solo tecnici
            </button>
            <button
              type="button"
              onClick={() => saveChoice('all')}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
            >
              Accetta tutti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
