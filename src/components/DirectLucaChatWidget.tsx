'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Send, Loader2 } from 'lucide-react';

interface LiveMessage {
  id: string;
  sender: 'visitor' | 'luca';
  text: string;
  createdAt: string;
}

const STORAGE_CHAT_ID = 'socrate_live_chat_id';
const STORAGE_NAME = 'socrate_live_chat_name';
const STORAGE_EMAIL = 'socrate_live_chat_email';

function getOrCreateChatId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = localStorage.getItem(STORAGE_CHAT_ID);
    if (existing && existing.length >= 8) return existing;
    const fresh = `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(STORAGE_CHAT_ID, fresh);
    return fresh;
  } catch {
    return `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

export function DirectLucaChatWidget() {
  const [open, setOpen] = useState(false);
  const [chatId, setChatId] = useState('');
  const [visitorName, setVisitorName] = useState('');
  const [visitorEmail, setVisitorEmail] = useState('');
  const [messages, setMessages] = useState<LiveMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showContactFields, setShowContactFields] = useState(true);
  const initializedFieldsRef = useRef(false);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = getOrCreateChatId();
    setChatId(id);
    try {
      const savedName = localStorage.getItem(STORAGE_NAME) || '';
      const savedEmail = localStorage.getItem(STORAGE_EMAIL) || '';
      if (savedName) setVisitorName(savedName);
      if (savedEmail) setVisitorEmail(savedEmail);
    } catch {
      // ignore
    }
  }, []);

  const fetchMessages = useCallback(async (id: string) => {
    if (!id) return;
    try {
      const res = await fetch(`/api/live-chat?chatId=${encodeURIComponent(id)}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { messages?: LiveMessage[] };
      if (Array.isArray(data.messages)) {
        setMessages(data.messages);
        if (!initializedFieldsRef.current) {
          initializedFieldsRef.current = true;
          if (data.messages.length > 0) {
            setShowContactFields(false);
          }
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Carica i messaggi e attiva polling leggero ogni 3 secondi mentre la chat è aperta
  useEffect(() => {
    if (!open || !chatId) return;
    fetchMessages(chatId);
    const interval = setInterval(() => {
      fetchMessages(chatId);
    }, 3000);
    return () => clearInterval(interval);
  }, [open, chatId, fetchMessages]);

  // Auto-scroll in fondo quando arrivano nuovi messaggi
  useEffect(() => {
    if (!open) return;
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = inputText.trim();
    if (!cleanText || sending || !chatId) return;

    setSending(true);
    setError(null);

    try {
      try {
        if (visitorName.trim()) localStorage.setItem(STORAGE_NAME, visitorName.trim());
        if (visitorEmail.trim()) localStorage.setItem(STORAGE_EMAIL, visitorEmail.trim());
      } catch {
        // ignore
      }

      const res = await fetch('/api/live-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId,
          visitorName: visitorName.trim(),
          visitorEmail: visitorEmail.trim(),
          text: cleanText,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        messages?: LiveMessage[];
        error?: string;
      };

      if (res.ok && data.ok) {
        setInputText('');
        setShowContactFields(false);
        if (Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      } else {
        setError(data.error || 'Impossibile inviare il messaggio. Scrivimi a info@socratetutor.it.');
      }
    } catch {
      setError('Errore di rete. Puoi scrivermi a info@socratetutor.it.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40">
      {open ? (
        <div className="w-[calc(100vw-2rem)] sm:w-[390px] max-h-[82vh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl shadow-slate-950/30 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Header */}
          <div className="px-4 py-3.5 bg-gradient-to-r from-sky-600 to-indigo-600 text-white flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/luca-avatar.png"
                alt="Luca, creatore di Socrate"
                className="w-10 h-10 rounded-full object-cover ring-2 ring-white/40 shadow-sm shrink-0"
              />
              <div className="min-w-0">
                <div className="text-sm font-extrabold leading-tight truncate">
                  Chat diretta con Luca
                </div>
                <div className="text-[11px] text-sky-100 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-300 shrink-0" />
                  <span className="truncate">Non è un chatbot • Rispondo io in persona</span>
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

          {/* Optional compact identity strip (collapsible) */}
          {showContactFields ? (
            <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200/80 dark:border-slate-800 space-y-2 shrink-0">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  placeholder="Il tuo nome (opz.)"
                  className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <input
                  type="email"
                  value={visitorEmail}
                  onChange={(e) => setVisitorEmail(e.target.value)}
                  placeholder="Email se offline (opz.)"
                  className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              {messages.length > 0 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        if (visitorName.trim()) localStorage.setItem(STORAGE_NAME, visitorName.trim());
                        if (visitorEmail.trim()) localStorage.setItem(STORAGE_EMAIL, visitorEmail.trim());
                      } catch {
                        // ignore
                      }
                      setShowContactFields(false);
                    }}
                    className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    ✓ Salva e chiudi
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="px-3.5 py-1.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
              <span className="truncate">
                {visitorName || visitorEmail
                  ? `In chat come: ${[visitorName, visitorEmail].filter(Boolean).join(' • ')}`
                  : 'Chat live attiva'}
              </span>
              <button
                type="button"
                onClick={() => setShowContactFields(true)}
                className="text-sky-600 dark:text-sky-400 font-bold hover:underline cursor-pointer shrink-0 ml-2"
              >
                Modifica dati
              </button>
            </div>
          )}

          {/* Live Messages Area */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3.5 space-y-2.5 min-h-[220px] max-h-[320px] bg-white dark:bg-slate-900"
          >
            {/* Welcome bubble from Luca */}
            <div className="max-w-[88%] px-3.5 py-2.5 rounded-2xl rounded-tl-sm bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 text-xs sm:text-[13px] text-slate-800 dark:text-slate-100 leading-relaxed">
              <div className="font-extrabold text-sky-700 dark:text-sky-400 text-[11px] mb-0.5">
                Luca • Creatore di Socrate
              </div>
              Ciao! Qui <strong>non c&apos;è nessun chatbot</strong>: scrivimi qui sotto e il messaggio arriva sul mio telefono. Ti rispondo in diretta appena lo leggo!
            </div>

            {messages.map((m) =>
              m.sender === 'visitor' ? (
                <div key={m.id} className="flex flex-col items-end">
                  <div className="max-w-[85%] px-3.5 py-2 rounded-2xl rounded-tr-sm bg-sky-600 text-white text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap shadow-2xs">
                    {m.text}
                  </div>
                </div>
              ) : (
                <div key={m.id} className="flex flex-col items-start">
                  <div className="max-w-[88%] px-3.5 py-2 rounded-2xl rounded-tl-sm bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-slate-900 dark:text-emerald-50 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap">
                    <div className="font-extrabold text-emerald-700 dark:text-emerald-300 text-[10px] mb-0.5">
                      Luca
                    </div>
                    {m.text}
                  </div>
                </div>
              )
            )}
          </div>

          {error && (
            <div className="px-3.5 py-2 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] border-t border-rose-200 dark:border-rose-800">
              {error}
            </div>
          )}

          {/* Input Form */}
          <form
            onSubmit={handleSend}
            className="p-2.5 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Scrivi un messaggio a Luca..."
              className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <button
              type="submit"
              disabled={sending || !inputText.trim()}
              aria-label="Invia messaggio"
              className="w-9 h-9 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 disabled:opacity-50 text-white flex items-center justify-center shrink-0 cursor-pointer shadow-xs transition-all"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group inline-flex items-center gap-2.5 pl-2 pr-4 py-1.5 rounded-full bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white shadow-xl shadow-slate-950/25 border border-white/15 transition-all cursor-pointer"
          aria-label="Chat diretta con Luca"
        >
          <span className="relative shrink-0">
            <img
              src="/luca-avatar.png"
              alt="Luca"
              className="w-8 h-8 rounded-full object-cover ring-2 ring-white/30"
            />
            <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400 ring-2 ring-slate-900 dark:ring-sky-600" />
            </span>
          </span>
          <span className="text-xs sm:text-sm font-extrabold whitespace-nowrap">
            Chat con Luca
          </span>
        </button>
      )}
    </div>
  );
}
