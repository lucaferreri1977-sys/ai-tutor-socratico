'use client';

import React, { useState } from 'react';
import { MessageCircle, X, Send, Loader2, CheckCircle2, Mail } from 'lucide-react';
import { SocrateLogo } from './SocrateLogo';

export function DirectLucaChatWidget() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !message.trim() || sending) return;
    setSending(true);
    setResult(null);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (res.ok && data.ok) {
        setResult({
          ok: true,
          text: data.message || 'Messaggio inviato direttamente a Luca! Ti risponderò presto via email.',
        });
        setMessage('');
      } else {
        setResult({
          ok: false,
          text: data.error || 'Errore durante l’invio. Puoi scrivermi a info@socratetutor.it.',
        });
      }
    } catch {
      setResult({
        ok: false,
        text: 'Errore di rete. Puoi scrivermi direttamente a info@socratetutor.it.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40">
      {open ? (
        <div className="w-[calc(100vw-2rem)] sm:w-96 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl shadow-slate-950/30 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Header */}
          <div className="px-4 py-3.5 bg-gradient-to-r from-sky-600 to-indigo-600 text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <SocrateLogo className="w-9 h-9 rounded-xl shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-extrabold leading-tight truncate">
                  Scrivi a Luca (filo diretto)
                </div>
                <div className="text-[11px] text-sky-100 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-300 shrink-0" />
                  <span className="truncate">Non è un chatbot • Ti rispondo io di persona</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Chiudi chat diretta con Luca"
              className="p-1.5 rounded-xl hover:bg-white/15 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl p-3">
              Ciao! Sono <strong>Luca</strong>, il papà che ha creato Socrate. Qui <strong>non c&apos;è nessun bot automatico</strong>: il tuo messaggio arriva dritto alla mia casella e ti rispondo personalmente via email.
            </p>

            {result?.ok ? (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs space-y-2">
                <div className="flex items-center gap-2 font-extrabold text-sm">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Messaggio inviato!</span>
                </div>
                <p>{result.text}</p>
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="text-xs font-bold underline cursor-pointer"
                >
                  Invia un altro messaggio
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-2.5">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Il tuo nome (opzionale)"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="La tua email (per risponderti) *"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <textarea
                  required
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Scrivimi qualsiasi dubbio su Socrate, sulle materie o sulla prova gratuita..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
                />

                {result && !result.ok && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
                    {result.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={sending || !email.trim() || !message.trim()}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-all"
                >
                  {sending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Invio in corso...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Invia direttamente a Luca</span>
                    </>
                  )}
                </button>
              </form>
            )}

            <div className="pt-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Oppure scrivimi via email:</span>
              <a
                href="mailto:info@socratetutor.it"
                className="inline-flex items-center gap-1 font-bold text-sky-600 dark:text-sky-400 hover:underline"
              >
                <Mail className="w-3 h-3" />
                <span>info@socratetutor.it</span>
              </a>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group inline-flex items-center gap-2.5 pl-3.5 pr-4 py-2.5 rounded-full bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white shadow-xl shadow-slate-950/25 border border-white/15 transition-all cursor-pointer"
          aria-label="Scrivi direttamente a Luca"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
          </span>
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span className="text-xs sm:text-sm font-extrabold whitespace-nowrap">
            Scrivi a Luca
          </span>
          <span className="hidden sm:inline text-[11px] text-sky-200 dark:text-sky-100 font-medium">
            • no chatbot
          </span>
        </button>
      )}
    </div>
  );
}
