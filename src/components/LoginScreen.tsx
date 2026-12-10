'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AuthSession } from '@/lib/types';
import {
  Lock,
  ArrowLeft,
  Eye,
  EyeOff,
  ShieldCheck,
  Sparkles,
  User,
  KeyRound,
  ArrowRight,
} from 'lucide-react';

interface LoginScreenProps {
  onLoginSuccess: (session: AuthSession) => void;
  initialNotice?: string | null;
}

export function LoginScreen({ onLoginSuccess, initialNotice = null }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(initialNotice);
  const [loading, setLoading] = useState(false);
  const [remember, setRemember] = useState(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Inserisci sia il nome utente che la password per continuare.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          password: password.trim(),
        }),
      });

      const data = await res.json();

      if (res.ok && data.success && data.user) {
        const session: AuthSession = {
          role: data.user.role,
          familyId: data.user.familyId || 'default',
          familyName: data.user.familyName,
          userId: data.user.userId,
          username: data.user.username,
          name: data.user.name,
          avatar: data.user.avatar,
          token: data.user.token,
          studentId: data.user.studentId,
          schoolLevel: data.user.schoolLevel,
          highSchoolTrack: data.user.highSchoolTrack,
          gradeLabel: data.user.gradeLabel,
          subjects: data.user.subjects,
          students: data.user.students,
          expiresAt: data.user.expiresAt,
        };

        if (remember) {
          localStorage.setItem('socrate_auth_session', JSON.stringify(session));
        }

        onLoginSuccess(session);
      } else {
        setError(data.error || 'Credenziali non valide. Controlla i dati inseriti.');
      }
    } catch {
      setError('Errore di connessione. Controlla la rete e riprova.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-100 via-white to-indigo-100 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/40 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full space-y-4">
        {/* Back to Landing Page */}
        <div className="flex justify-start">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold border border-slate-200/80 dark:border-slate-800 shadow-xs transition-all"
          >
            <ArrowLeft className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span>Torna alla home</span>
          </Link>
        </div>

        {/* Neutral Login Card (Zero private names exposed) */}
        <div className="w-full bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl border border-sky-100 dark:border-slate-800 space-y-6 animate-in fade-in zoom-in-95">
          {/* Brand Socrate */}
          <div className="space-y-2 text-center">
            <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-sky-400 to-indigo-600 mx-auto flex items-center justify-center text-3xl shadow-lg shadow-sky-500/25 select-none">
              🦉
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                Accedi a Socrate
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Area riservata studenti e genitori
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-left">
            {/* Username / Email */}
            <div className="space-y-1.5">
              <label
                htmlFor="socrate-username"
                className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Nome utente o Email
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="socrate-username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Inserisci il tuo nome utente"
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 outline-none text-sm text-slate-900 dark:text-slate-100 transition-all"
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label
                htmlFor="socrate-password"
                className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Password di accesso
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="socrate-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Inserisci la tua password"
                  className="w-full pl-10 pr-11 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 outline-none text-sm text-slate-900 dark:text-slate-100 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label={showPassword ? 'Nascondi password' : 'Mostra password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Remember me */}
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span>Resta connesso su questo dispositivo</span>
            </label>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
                <Lock className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !username.trim() || !password.trim()}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-sky-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <span>Verifica in corso...</span>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Entra nell&apos;Aula Studio</span>
                </>
              )}
            </button>
          </form>

          {/* CTA for new parents/visitors */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-center space-y-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Non hai ancora un account Socrate?
            </p>
            <Link
              href="/#lista-attesa"
              className="inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Richiedi 7 giorni di prova gratuita</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
