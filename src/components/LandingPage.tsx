'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { CookieConsentBanner, openCookiePreferences } from './CookieConsentBanner';
import { SocrateLogo } from './SocrateLogo';
import { DirectLucaChatWidget } from './DirectLucaChatWidget';
import {
  ShieldCheck,
  BookOpen,
  Network,
  LayoutGrid,
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowRight,
  GraduationCap,
  FileCheck2,
  BarChart3,
  Lock,
  Loader2,
  ChevronDown,
  ZoomIn,
  X,
  ChevronLeft,
  ChevronRight,
  Eye,
  Menu,
  Paperclip,
  Download,
  Plus,
  MessageSquare,
  Mail,
} from 'lucide-react';

const REAL_EXAMPLES = [
  {
    id: 'infografica',
    badge: 'INFOGRAFICA ILLUSTRATA',
    title: "L'Universo e il Sistema Solare",
    meta: 'Scienze 3ª Media • 20 pagine → 1 poster A4',
    description:
      'Sintesi visiva illustrata con spaccato del Sole, Big Bang, leggi di Keplero, pianeti e linea del tempo pronta per il ripasso.',
    src: '/examples/scienze-infografica.jpg',
    aspect: 'landscape' as const,
    accent: 'emerald',
  },
  {
    id: 'mappa',
    badge: 'MAPPA MENTALE A RAGGIERA',
    title: "Mappa Mentale — L'Universo",
    meta: 'Scienze 3ª Media • 20 pagine → 1 pagina A4',
    description:
      'Diagramma vettoriale ad alto contrasto con 6 rami colorati e riferimento esatto alle pagine del libro (ideale anche per DSA/BES).',
    src: '/examples/scienze-mappa-mentale.jpg',
    aspect: 'landscape' as const,
    accent: 'indigo',
  },
  {
    id: 'riassunto-1',
    badge: 'DISPENSA / RIASSUNTO A4',
    title: 'Dispensa Completa — Pag. 1 di 8',
    meta: 'Copertura verificata: 20 pagine su 20',
    description:
      'Indice iniziale di verifica copertura pagina per pagina e spiegazione chiara con concetti chiave evidenziati.',
    src: '/examples/scienze-riassunto-p1.jpg',
    aspect: 'portrait' as const,
    accent: 'sky',
  },
  {
    id: 'riassunto-6',
    badge: 'DISPENSA / FORMULE NITIDE',
    title: 'Dispensa Completa — Pag. 6 di 8',
    meta: 'Leggi di Keplero e formule matematiche',
    description:
      'Impaginazione editoriale pronta per la stampa con formule matematiche e fisiche perfettamente formattate.',
    src: '/examples/scienze-riassunto-p6.jpg',
    aspect: 'portrait' as const,
    accent: 'sky',
  },
];

type HeroSlide =
  | {
      id: string;
      kind: 'chat';
      badge: string;
      messages: { role: 'user' | 'assistant'; text: string }[];
    }
  | {
      id: string;
      kind: 'artifact';
      badge: string;
      fileName: string;
      actionLabel: string;
      socrateIntro: string;
      previewSrc: string;
      previewAlt: string;
      cardTitle: string;
      cardMeta: string;
      ctaLabel: string;
      accent: 'sky' | 'indigo' | 'emerald';
      lightboxIdx: number;
    }
  | {
      id: string;
      kind: 'quiz';
      badge: string;
      userText: string;
      socrateIntro: string;
      questionLabel: string;
      questionText: string;
      hintText: string;
      scoreLabel: string;
      recoveryLabel: string;
    };

const HERO_CHAT_EXAMPLES: HeroSlide[] = [
  {
    id: 'matematica',
    kind: 'chat',
    badge: '📐 Matematica',
    messages: [
      { role: 'user', text: 'Non ho capito le equazioni… mi risolvi 3x + 5 = 20?' },
      {
        role: 'assistant',
        text: 'Partiamo senza salti: quale numero sommato a 5 fa 20?',
      },
      { role: 'user', text: '15!' },
      {
        role: 'assistant',
        text: 'Esatto! Quindi 3x = 15. Quale numero per 3 fa 15?',
      },
    ],
  },
  {
    id: 'storia',
    kind: 'chat',
    badge: '🏛️ Storia',
    messages: [
      { role: 'user', text: 'Non ricordo le cause della Rivoluzione Francese!' },
      {
        role: 'assistant',
        text: 'Nel 1789 chi pagava tutte le tasse mentre nobili e clero ne erano esentati?',
      },
      { role: 'user', text: 'Il Terzo Stato!' },
      {
        role: 'assistant',
        text: 'Esatto! Con tasse ingiuste e carestia, cosa esplose nel luglio 1789?',
      },
    ],
  },
  {
    id: 'italiano',
    kind: 'chat',
    badge: '✍️ Italiano',
    messages: [
      { role: 'user', text: 'Mi scrivi un tema sullo smartphone a scuola?' },
      {
        role: 'assistant',
        text: 'Lo scrivi tu, ma facciamo insieme la scaletta! Sei favorevole o contrario?',
      },
      { role: 'user', text: 'Contrario, perché distrae troppo.' },
      {
        role: 'assistant',
        text: 'Ottima tesi! Quale esempio concreto in classe puoi usare per dimostrarlo?',
      },
    ],
  },
  {
    id: 'focus',
    kind: 'chat',
    badge: '🛡️ Anti-distrazione',
    messages: [
      { role: 'user', text: 'Che trucco mi consigli per vincere su Fortnite?' },
      {
        role: 'assistant',
        text: 'Qui siamo concentrati al 100% sulla scuola! Da quale argomento ripartiamo?',
      },
      { role: 'user', text: 'Ok… ripassiamo il Present Perfect in Inglese?' },
      {
        role: 'assistant',
        text: 'Volentieri! Per un’esperienza senza data precisa, usi “I have been” o “I went”?',
      },
    ],
  },
  {
    id: 'riassunto-chat',
    kind: 'artifact',
    badge: '📄 Riassunto PDF',
    fileName: 'Scienze_Universo_20pag.pdf',
    actionLabel: 'Riassunto completo',
    socrateIntro: 'Ho analizzato 20 pagine su 20. Ecco la tua dispensa pronta:',
    previewSrc: '/examples/scienze-riassunto-p1.jpg',
    previewAlt: 'Anteprima reale di un Riassunto PDF generato in chat da Socrate',
    cardTitle: 'Dispensa Completa A4 (8 pagine)',
    cardMeta: 'Copertura verificata 20/20 • Formule nitide',
    ctaLabel: 'Crea PDF del Riassunto',
    accent: 'sky',
    lightboxIdx: 2,
  },
  {
    id: 'mappa-chat',
    kind: 'artifact',
    badge: '🧠 Mappa Mentale',
    fileName: 'Scienze_Universo_20pag.pdf',
    actionLabel: 'Mappa Mentale',
    socrateIntro: 'Ho organizzato i 6 temi principali in una mappa ad alto contrasto:',
    previewSrc: '/examples/scienze-mappa-mentale.jpg',
    previewAlt: 'Anteprima reale di una Mappa Mentale generata in chat da Socrate',
    cardTitle: 'Mappa Mentale a Raggiera (A4)',
    cardMeta: '6 rami colorati • Ideale anche per DSA/BES',
    ctaLabel: 'Crea PDF della Mappa Mentale',
    accent: 'indigo',
    lightboxIdx: 1,
  },
  {
    id: 'infografica-chat',
    kind: 'artifact',
    badge: '🎨 Infografica',
    fileName: 'Scienze_Universo_20pag.pdf',
    actionLabel: 'Infografica',
    socrateIntro: 'Ecco il poster visivo illustrato per memorizzare tutto a colpo d’occhio:',
    previewSrc: '/examples/scienze-infografica.jpg',
    previewAlt: 'Anteprima reale di una Infografica generata in chat da Socrate',
    cardTitle: 'Infografica Illustrata — L’Universo',
    cardMeta: 'Poster A4 visivo • Date, schemi e collegamenti',
    ctaLabel: 'Crea PDF dell’Infografica',
    accent: 'emerald',
    lightboxIdx: 0,
  },
  {
    id: 'verifica-chat',
    kind: 'quiz',
    badge: '📝 Verifica Simulata',
    userText: 'Mettiamoci alla prova! Avvia una Verifica Simulata su queste pagine.',
    socrateIntro: 'Verifica mista pronta (70% scelta multipla + 30% risposta aperta):',
    questionLabel: 'Domanda 14/20 • Risposta aperta',
    questionText: 'Spiega a parole tue cosa afferma la seconda legge di Keplero.',
    hintText: '💡 Suggerimento guidato: pensa alla velocità del pianeta vicino al Sole…',
    scoreLabel: 'Voto finale: 8,5 / 10',
    recoveryLabel: '🔁 Mini-Test di Rivincita sui 3 errori',
  },
];

const SCHOOL_OPTIONS = [
  'Scuola Media',
  'Scuola Superiore',
];

const FAQS = [
  {
    q: 'Come faccio a essere sicuro che Socrate non faccia i compiti al posto di mio figlio?',
    a: 'Socrate è programmato con una regola didattica fissa lato server (non disattivabile): rifiuta sempre di fornire soluzioni pronte, calcoli finali o temi svolti. Quando tuo figlio carica un esercizio, Socrate lo guida un micro-passaggio alla volta con domande mirate finché non arriva al risultato con la propria testa.',
  },
  {
    q: 'Che differenza c’è rispetto a ChatGPT (anche in modalità Studio) o NotebookLM?',
    a: 'NotebookLM e ChatGPT sono strumenti nati per adulti, non per ragazzi di 11–18 anni: su ChatGPT un ragazzo può spegnere la "modalità Studio" in un clic (o aprire una nuova chat per farsi risolvere subito l’esercizio), e NotebookLM fornisce direttamente le risposte pronte se richieste. Nessuno dei due offre il Pannello Genitori con accesso riservato per vedere voti, materie e trascrizioni, né le Verifiche Miste col voto in decimi e Mini-Test di Rivincita sugli errori, né un’aula studio divisa per materie con blocco anti-distrazioni. Socrate unisce tutto in un unico ambiente protetto pensato apposta per far studiare tuo figlio in autonomia.',
  },
  {
    q: 'Mio figlio può usare Socrate per chiacchierare di videogiochi, social o argomenti non scolastici?',
    a: 'No. Socrate è un’aula studio protetta e dedicata al 100% alla scuola, non una chat ludica: rifiuta automaticamente qualsiasi divagazione su videogiochi, social, serie TV o chiacchiere personali e riporta subito lo studente sui compiti della materia selezionata.',
  },
  {
    q: 'Funziona davvero con i libri di testo cartacei di mio figlio?',
    a: 'Sì! Basta fotografare le pagine del libro o caricare un PDF unico fino a 50 MB (anche 20–30 pagine di un intero capitolo). Socrate legge ogni singola pagina, mostra la verifica di copertura ("20 pagine su 20 analizzate") e basa riassunti, mappe, infografiche e verifiche fedelmente sul libro adottato dal professore.',
  },
  {
    q: 'È utile anche per ragazzi con DSA o BES?',
    a: 'Moltissimo. In un clic trasforma capitoli lunghi e fitti di testo in Mappe Mentali vettoriali a raggiera (1 pagina A4 orizzontale ad alto contrasto), Infografiche illustrate e dispense ordinate con parole chiave evidenziate — strumenti compensativi ideali per lo studio quotidiano.',
  },
  {
    q: 'Come funzionano le verifiche simulate?',
    a: 'Ogni verifica è in modalità mista (70% domande a scelta multipla + 30% domande a risposta aperta breve) per allenare sia il riconoscimento sia la capacità di spiegare a parole proprie. Socrate corregge le risposte aperte in tempo reale, assegna un voto in decimi e crea un Mini-Test di Rivincita mirato solo sugli errori.',
  },
  {
    q: 'Quanto costa dopo i 7 giorni di prova gratuita?',
    a: 'L’accesso anticipato prevede 7 giorni gratuiti senza carta di credito, poi 9,90 €/mese per 1 studente (tutte le materie, riassunti e mappe PDF, infografiche, verifiche miste e Pannello Genitori), disdicibile in qualsiasi momento con un clic. Meno di mezz’ora di ripetizioni private.',
  },
];

function trackClarityEvent(eventName: string) {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { clarity?: (cmd: string, arg: string) => void };
  try {
    w.clarity?.('event', eventName);
  } catch {
    // ignore
  }
}

export function LandingPage() {
  const [email, setEmail] = useState('');
  const [schoolLevel, setSchoolLevel] = useState(SCHOOL_OPTIONS[0]);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [hasExistingSession, setHasExistingSession] = useState(false);
  const [utmSource, setUtmSource] = useState('direct');
  const [activeExampleIdx, setActiveExampleIdx] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [liveStats, setLiveStats] = useState<{
    totalSessions: number;
    totalMessages: number;
    totalQuizzes: number;
    totalSummaries: number;
    totalInfographics: number;
    totalMindMaps: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/stats/public')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data.totalSessions === 'number') {
          setLiveStats(data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // La transizione automatica del carosello è sincronizzata esattamente con la barra di avanzamento (10s, in pausa al passaggio mouse)
  const HERO_SLIDE_DURATION_MS = 10000;

  const navItems = [
    { id: 'perche-socrate', label: 'Perché Socrate' },
    { id: 'funzioni', label: 'Funzionalità' },
    { id: 'esempi-reali', label: 'Esempi reali' },
    { id: 'lista-attesa', label: 'Prezzi' },
    { id: 'faq', label: 'Domande frequenti' },
  ];

  const scrollToSection = (id: string, closeMobileMenu = false) => {
    if (closeMobileMenu) {
      setMobileMenuOpen(false);
    }
    const doScroll = () => {
      const el = document.getElementById(id);
      if (!el) return;
      const headerOffset = 84;
      const targetTop = Math.max(0, el.getBoundingClientRect().top + window.scrollY - headerOffset);
      window.scrollTo({ top: targetTop, behavior: 'smooth' });
    };
    if (closeMobileMenu) {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(doScroll);
      });
    } else {
      doScroll();
    }
  };

  useEffect(() => {
    if (activeExampleIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveExampleIdx(null);
      if (e.key === 'ArrowRight') {
        setActiveExampleIdx((i) => (i === null ? null : (i + 1) % REAL_EXAMPLES.length));
      }
      if (e.key === 'ArrowLeft') {
        setActiveExampleIdx((i) =>
          i === null ? null : (i - 1 + REAL_EXAMPLES.length) % REAL_EXAMPLES.length
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeExampleIdx]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('socrate_user');
      if (saved) setHasExistingSession(true);
      const params = new URLSearchParams(window.location.search);
      const src = params.get('utm_source') || params.get('ref') || document.referrer || 'direct';
      if (src) setUtmSource(src.slice(0, 120));
    } catch {
      // ignore
    }
  }, []);

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !privacyAccepted || submitting) return;

    setSubmitting(true);
    setSubmitResult(null);

    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          schoolLevel,
          source: utmSource,
          privacyAccepted: true,
        }),
      });

      const data = (await res.json()) as { message?: string; error?: string };
      if (res.ok) {
        setSubmitResult({
          ok: true,
          message:
            data.message ||
            'Iscrizione confermata! Riceverai l’invito prioritario con 7 giorni di prova gratuita.',
        });
        setEmail('');
        trackClarityEvent('waitlist_submit_success');
      } else {
        setSubmitResult({
          ok: false,
          message: data.error || 'Controlla l’indirizzo email e riprova.',
        });
      }
    } catch {
      setSubmitResult({
        ok: false,
        message: 'Errore di connessione. Riprova tra un istante.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div id="top" className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Cookie Banner conforme al Garante Privacy (carica Microsoft Clarity SOLO previo consenso) */}
      <CookieConsentBanner />
      {/* Widget Filo diretto con Luca (non è un chatbot) */}
      <DirectLucaChatWidget />
      {/* NAVBAR */}
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-[72px] sm:h-20 flex items-center justify-between gap-2 sm:gap-4">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              if (window.location.hash) {
                window.history.replaceState(null, '', window.location.pathname + window.location.search);
              }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 sm:gap-3 group cursor-pointer shrink-0"
          >
            <SocrateLogo className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl group-hover:scale-105 transition-transform" />
            <div className="leading-tight">
              <span className="font-black text-xl sm:text-2xl tracking-tight text-slate-900 dark:text-white block whitespace-nowrap">
                Socrate
              </span>
              <span className="block text-[11px] sm:text-xs font-semibold text-sky-600 dark:text-sky-400 -mt-0.5 whitespace-nowrap">
                Il tuo tutor AI per lo studio
              </span>
            </div>
          </a>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold text-slate-600 dark:text-slate-300">
            {navItems.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.id);
                }}
                className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <Link
              href="/app"
              className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              {hasExistingSession ? 'Vai all’App →' : 'Accedi'}
            </Link>
            <a
              href="#lista-attesa"
              onClick={(e) => {
                e.preventDefault();
                trackClarityEvent('cta_nav_click');
                scrollToSection('lista-attesa', true);
              }}
              className="inline-flex items-center px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-sky-500/20 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              Prova Gratis
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Chiudi menu' : 'Apri menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet dropdown menu (< 1024px) — absolute overlay so it never shifts page layout or breaks scroll */}
        {mobileMenuOpen && (
          <div className="lg:hidden absolute left-0 right-0 top-full z-50 border-t border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md shadow-xl">
            <nav className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-col gap-1">
              {navItems.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(item.id, true);
                  }}
                  className="px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                >
                  {item.label}
                </a>
              ))}
              <Link
                href="/app"
                onClick={() => setMobileMenuOpen(false)}
                className="sm:hidden mt-1 inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                {hasExistingSession ? 'Vai all’App →' : 'Accedi'}
              </Link>
            </nav>
          </div>
        )}
      </header>

      {/* HERO SECTION */}
      <section className="relative overflow-hidden pt-12 pb-16 sm:pt-18 sm:pb-24">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-sky-100/70 via-slate-50 to-slate-50 dark:from-sky-950/40 dark:via-slate-950 dark:to-slate-950" />

        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Copy */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-500/40 text-amber-900 dark:text-amber-200 text-xs font-bold">
              <SocrateLogo className="w-5 h-5 rounded-md" />
              <span>Nato da un papà per i propri figli • Medie, Superiori e supporto DSA</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white leading-[1.12]">
              L&apos;Intelligenza Artificiale per studiare,{' '}
              <span className="bg-gradient-to-r from-sky-600 to-indigo-600 dark:from-sky-400 dark:via-cyan-300 dark:to-indigo-400 bg-clip-text text-transparent">
                senza mai copiare i compiti.
              </span>
            </h1>

            {/* Authentic Founder Quote */}
            <blockquote className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border-l-4 border-sky-500 shadow-sm text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
              &ldquo;Ho creato <strong>Socrate</strong> perché volevo permettere ai miei figli di usare l&apos;AI per studiare meglio, ma con la sicurezza che <strong>non avessero mai le risposte pronte</strong> — evitando compiti copiati e incollati e veri buchi nell&apos;apprendimento.&rdquo;
            </blockquote>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Tuo figlio <strong>dialoga in chat</strong> con domande guidate (<strong>metodo socratico</strong>) per capire davvero, e dalle pagine del libro genera <strong>Riassunti PDF</strong>, <strong>Mappe Mentali</strong>, <strong>Infografiche</strong> e <strong>Verifiche</strong> — tutto sotto il tuo controllo.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <a
                href="#lista-attesa"
                onClick={() => trackClarityEvent('cta_hero_click')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white font-extrabold text-sm sm:text-base shadow-lg shadow-sky-500/25 transition-all"
              >
                <Sparkles className="w-4 h-4" />
                <span>Richiedi 7 giorni gratis</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#funzioni"
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-sm border border-slate-200 dark:border-slate-800 transition-colors"
              >
                Scopri come funziona
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400 font-medium pt-1">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                Zero risposte copiate
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                100% solo studio
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                Senza carta
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                Pannello Genitori
              </span>
            </div>
          </div>

          {/* Right Interactive Product Showcase Card (Fixed-size Carousel) */}
          <div className="lg:col-span-5">
            <div
              onMouseEnter={() => setHeroPaused(true)}
              onMouseLeave={() => setHeroPaused(false)}
              onTouchStart={(e) => {
                const t = e.touches[0];
                if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
              }}
              onTouchEnd={(e) => {
                const start = touchStartRef.current;
                const t = e.changedTouches[0];
                touchStartRef.current = null;
                if (!start || !t) return;
                const dx = t.clientX - start.x;
                const dy = t.clientY - start.y;
                if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
                  if (dx < 0) {
                    setHeroSlideIdx((prev) => (prev + 1) % HERO_CHAT_EXAMPLES.length);
                  } else {
                    setHeroSlideIdx((prev) => (prev - 1 + HERO_CHAT_EXAMPLES.length) % HERO_CHAT_EXAMPLES.length);
                  }
                }
              }}
              className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-900/5 p-5 sm:p-6 space-y-4 touch-pan-y"
            >
              <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3 min-w-0">
                  <SocrateLogo className="w-10 h-10 rounded-xl" />
                  <div className="min-w-0">
                    <div className="text-base font-extrabold text-slate-900 dark:text-white truncate leading-tight">
                      Socrate • Aula Studio
                    </div>
                    <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold truncate">
                      ● Metodo Socratico attivo
                    </div>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
                  {HERO_CHAT_EXAMPLES[heroSlideIdx].badge}
                </span>
              </div>

              {/* Simulated Socratic Chat & Real Workflow Carousel — Fixed height */}
              <div className="h-[296px] sm:h-[305px] flex flex-col justify-center overflow-hidden">
                {(() => {
                  const slide = HERO_CHAT_EXAMPLES[heroSlideIdx];
                  if (slide.kind === 'chat') {
                    return (
                      <div
                        key={slide.id}
                        className="w-full flex flex-col gap-3 text-sm sm:text-[15px] animate-in fade-in duration-300"
                      >
                        {slide.messages.map((msg, mIdx) =>
                          msg.role === 'user' ? (
                            <div
                              key={mIdx}
                              className="ml-auto max-w-[90%] px-4 py-2.5 rounded-2xl rounded-tr-sm bg-sky-600 text-white font-medium leading-snug shadow-xs"
                            >
                              {msg.text}
                            </div>
                          ) : (
                            <div
                              key={mIdx}
                              className="max-w-[95%] px-4 py-2.5 rounded-2xl rounded-tl-sm bg-slate-100 dark:bg-slate-800/95 border border-slate-200/70 dark:border-slate-700/70 text-slate-800 dark:text-slate-100 leading-snug"
                            >
                              <span className="inline-flex items-center gap-1.5 font-bold text-sky-700 dark:text-sky-400 mr-1.5 align-middle">
                                <SocrateLogo className="w-4 h-4 rounded-sm inline-block" />
                                <span>Socrate:</span>
                              </span>
                              <span>{msg.text}</span>
                            </div>
                          )
                        )}
                      </div>
                    );
                  }

                  if (slide.kind === 'artifact') {
                    const theme =
                      slide.accent === 'emerald'
                        ? {
                            cardBorder: 'border-emerald-200 dark:border-emerald-800/80',
                            iconBg: 'bg-emerald-600 text-white',
                            badgeBg: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
                            btnBg: 'bg-emerald-600 hover:bg-emerald-700',
                            activeChip: 'bg-emerald-600 text-white border-emerald-600',
                            Icon: LayoutGrid,
                            readyLabel: 'INFOGRAFICA ILLUSTRATA PRONTO',
                          }
                        : slide.accent === 'indigo'
                        ? {
                            cardBorder: 'border-indigo-200 dark:border-indigo-800/80',
                            iconBg: 'bg-indigo-600 text-white',
                            badgeBg: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
                            btnBg: 'bg-indigo-600 hover:bg-indigo-700',
                            activeChip: 'bg-indigo-600 text-white border-indigo-600',
                            Icon: Network,
                            readyLabel: 'MAPPA MENTALE PRONTO',
                          }
                        : {
                            cardBorder: 'border-sky-200 dark:border-sky-800/80',
                            iconBg: 'bg-sky-600 text-white',
                            badgeBg: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
                            btnBg: 'bg-sky-600 hover:bg-sky-700',
                            activeChip: 'bg-sky-600 text-white border-sky-600',
                            Icon: BookOpen,
                            readyLabel: 'RIASSUNTO COMPLETO PRONTO',
                          };
                    const DocIcon = theme.Icon;

                    return (
                      <div
                        key={slide.id}
                        className="w-full flex flex-col gap-2.5 animate-in fade-in duration-300"
                      >
                        {/* Real ChatInput attachment + 1-tap "Crea subito:" bar */}
                        <div className="p-2.5 rounded-2xl bg-slate-100/90 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                              <Paperclip className="w-3 h-3 text-sky-500 shrink-0" />
                              <span className="truncate">{slide.fileName}</span>
                            </span>
                            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0">
                              ✓ Allegato
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-200/80 dark:border-slate-700/80">
                            <span className="text-[10px] font-semibold text-slate-400 mr-0.5">Crea subito:</span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-bold ${
                                slide.accent === 'sky'
                                  ? theme.activeChip
                                  : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              <BookOpen className="w-2.5 h-2.5" />
                              Riassunto completo
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-bold ${
                                slide.accent === 'indigo'
                                  ? theme.activeChip
                                  : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              <Network className="w-2.5 h-2.5" />
                              Mappa Mentale
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-bold ${
                                slide.accent === 'emerald'
                                  ? theme.activeChip
                                  : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              <LayoutGrid className="w-2.5 h-2.5" />
                              Infografica
                            </span>
                          </div>
                        </div>

                        {/* Exact real StudyDocumentCard rendered in chat */}
                        <div className={`rounded-2xl border-2 ${theme.cardBorder} bg-white dark:bg-slate-900 p-3.5 shadow-sm space-y-3`}>
                          <div className="flex items-start gap-3">
                            <div className={`w-9 h-9 rounded-xl ${theme.iconBg} flex items-center justify-center shrink-0 shadow-xs`}>
                              <DocIcon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-extrabold tracking-wider ${theme.badgeBg}`}>
                                  <FileCheck2 className="w-2.5 h-2.5" />
                                  {theme.readyLabel}
                                </span>
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold">
                                  <CheckCircle2 className="w-2.5 h-2.5" />
                                  20 pagine su 20
                                </span>
                              </div>
                              <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-snug truncate">
                                {slide.cardTitle}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {slide.cardMeta}
                              </div>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveExampleIdx(slide.lightboxIdx)}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-white font-bold text-xs shadow-xs transition-all cursor-pointer ${theme.btnBg}`}
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{slide.ctaLabel}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveExampleIdx(slide.lightboxIdx)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                            >
                              <ZoomIn className="w-3.5 h-3.5" />
                              <span>Anteprima reale</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  // slide.kind === 'quiz' — Real sidebar "Verifiche" tab + QuizModal flow (NOT in chat)
                  return (
                    <div
                      key={slide.id}
                      className="w-full flex flex-col gap-2.5 animate-in fade-in duration-300"
                    >
                      {/* Real Sidebar tab switch: Chat vs Verifiche + "+ Avvia verifica" */}
                      <div className="p-2 rounded-2xl bg-slate-100/90 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-200/80 dark:bg-slate-900/90 text-[11px] font-bold">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-slate-500 dark:text-slate-400">
                            <MessageSquare className="w-3 h-3" />
                            Chat
                          </span>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-400 shadow-2xs">
                            <FileCheck2 className="w-3 h-3" />
                            Verifiche
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-[11px] font-bold whitespace-nowrap">
                          <Plus className="w-3 h-3" />
                          Avvia verifica in Scienze
                        </span>
                      </div>

                      {/* Real QuizModal preview card */}
                      <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border-2 border-amber-200/90 dark:border-amber-500/35 shadow-sm space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                          <span>{slide.questionLabel}</span>
                          <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800">
                            70% Scelta multipla • 30% Aperta
                          </span>
                        </div>
                        <p className="text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                          {slide.questionText}
                        </p>
                        <div className="px-2.5 py-1.5 rounded-lg bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/60 text-[11px] text-amber-800 dark:text-amber-200 leading-snug">
                          {slide.hintText}
                        </div>
                        <div className="pt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 dark:border-slate-800">
                          <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold">
                            {slide.scoreLabel}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold">
                            {slide.recoveryLabel}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Carousel Controls (nessun finto campo chat per evitare clic a vuoto) */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() =>
                    setHeroSlideIdx((prev) => (prev - 1 + HERO_CHAT_EXAMPLES.length) % HERO_CHAT_EXAMPLES.length)
                  }
                  aria-label="Esempio precedente"
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-1.5">
                  {HERO_CHAT_EXAMPLES.map((example, idx) => {
                    const isActive = idx === heroSlideIdx;
                    return (
                      <button
                        key={example.id}
                        type="button"
                        onClick={() => setHeroSlideIdx(idx)}
                        aria-label={`Mostra esempio ${example.badge}`}
                        className={`relative h-2 rounded-full overflow-hidden transition-all cursor-pointer ${
                          isActive
                            ? 'w-9 bg-slate-200 dark:bg-slate-700/90'
                            : 'w-2 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400'
                        }`}
                      >
                        {isActive && (
                          <span
                            key={`progress-${heroSlideIdx}`}
                            onAnimationEnd={() =>
                              setHeroSlideIdx((prev) => (prev + 1) % HERO_CHAT_EXAMPLES.length)
                            }
                            className="block h-full w-full rounded-full bg-sky-600 dark:bg-sky-400 origin-left"
                            style={{
                              animation: `socrateProgressFill ${HERO_SLIDE_DURATION_MS}ms linear forwards`,
                              animationPlayState: heroPaused ? 'paused' : 'running',
                            }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setHeroSlideIdx((prev) => (prev + 1) % HERO_CHAT_EXAMPLES.length)}
                  aria-label="Esempio successivo"
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS IN 3 STEPS + REAL NUMBERS TRUST STRIP */}
      <section className="py-12 sm:py-16 bg-slate-50 dark:bg-slate-950 border-t border-slate-200/70 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Semplice fin dal primo pomeriggio
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              Come funziona Socrate in 3 passi
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-700/60 text-amber-700 dark:text-amber-300 font-black text-sm flex items-center justify-center">
                1
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Chatti subito o carichi il libro
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Tuo figlio può iniziare subito a chattare con Socrate su qualsiasi dubbio o argomento, oppure caricare foto o PDF del suo libro scolastico (fino a 50 MB).
              </p>
            </div>

            <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2.5">
              <div className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-700/60 text-sky-700 dark:text-sky-300 font-black text-sm flex items-center justify-center">
                2
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Studia guidato, senza copiare
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Socrate spiega passo dopo passo senza dare soluzioni pronte e genera Riassunti PDF, Mappe Mentali, Infografiche e Verifiche.
              </p>
            </div>

            <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700/60 text-emerald-700 dark:text-emerald-300 font-black text-sm flex items-center justify-center">
                3
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Tu controlli in 30 secondi
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Dal tuo Pannello Genitori vedi materie studiate, voti delle verifiche, trascrizioni complete e personalizzi le materie.
              </p>
            </div>
          </div>

          {/* Real-time live stats box from Firestore */}
          <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold uppercase tracking-wider">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  In tempo reale
                </span>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  Statistiche live di Socrate
                </h3>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Dati reali aggiornati direttamente dalla piattaforma
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-center space-y-0.5">
                <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums">
                  {liveStats ? liveStats.totalSessions.toLocaleString('it-IT') : '—'}
                </div>
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">💬 Chat</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-center space-y-0.5">
                <div className="text-2xl sm:text-3xl font-black text-sky-600 dark:text-sky-400 tabular-nums">
                  {liveStats ? liveStats.totalMessages.toLocaleString('it-IT') : '—'}
                </div>
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">⚡ Messaggi</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-center space-y-0.5">
                <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
                  {liveStats ? liveStats.totalQuizzes.toLocaleString('it-IT') : '—'}
                </div>
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">📝 Verifiche</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-center space-y-0.5">
                <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {liveStats ? liveStats.totalSummaries.toLocaleString('it-IT') : '—'}
                </div>
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">📄 Riassunti</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-center space-y-0.5">
                <div className="text-2xl sm:text-3xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
                  {liveStats ? liveStats.totalInfographics.toLocaleString('it-IT') : '—'}
                </div>
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">🎨 Infografiche</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-center space-y-0.5">
                <div className="text-2xl sm:text-3xl font-black text-violet-600 dark:text-violet-400 tabular-nums">
                  {liveStats ? liveStats.totalMindMaps.toLocaleString('it-IT') : '—'}
                </div>
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">🧠 Mappe Mentali</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* COMPARISON: CHATGPT / NOTEBOOKLM vs SOCRATE */}
      <section id="perche-socrate" className="py-16 sm:py-20 bg-white dark:bg-slate-900/50 border-y border-slate-200/80 dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              Il confronto reale
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white">
              Perché ChatGPT (anche modalità Studio) e NotebookLM non bastano per tuo figlio
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Sono strumenti straordinari per gli adulti, ma lasciati in mano a un ragazzo non sono progettati per impedirgli di copiare né per farti seguire i suoi progressi.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Generic AI Card */}
            <div className="p-6 sm:p-7 rounded-3xl bg-rose-50/50 dark:bg-rose-950/20 border-2 border-rose-200/80 dark:border-rose-900/60 space-y-4">
              <div className="flex items-center gap-2.5 text-rose-700 dark:text-rose-400 font-extrabold text-base">
                <XCircle className="w-5 h-5" />
                <span>ChatGPT (mod. Studio) e NotebookLM</span>
              </div>
              <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <li className="flex items-start gap-2.5">
                  <XCircle className="w-4 h-4 text-rose-500 mt-0.5 flex-shrink-0" />
                  <span><strong>Modalità Studio aggirabile in 1 clic:</strong> su ChatGPT basta spegnerla o aprire una nuova chat per farsi dare subito esercizio risolto o tema pronto.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <XCircle className="w-4 h-4 text-rose-500 mt-0.5 flex-shrink-0" />
                  <span><strong>NotebookLM dà risposte pronte:</strong> ottimo per riassunti tra adulti, ma se un ragazzo chiede la soluzione gliela scrive subito senza farlo ragionare.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <XCircle className="w-4 h-4 text-rose-500 mt-0.5 flex-shrink-0" />
                  <span><strong>Nessun Pannello Genitori:</strong> non puoi vedere quali materie ha studiato, quali errori ha commesso né leggere le trascrizioni.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <XCircle className="w-4 h-4 text-rose-500 mt-0.5 flex-shrink-0" />
                  <span><strong>Niente verifiche scolastiche complete:</strong> nessuna simulazione col voto in decimi, correzione AI di risposte aperte o ripasso mirato sugli errori.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <XCircle className="w-4 h-4 text-rose-500 mt-0.5 flex-shrink-0" />
                  <span><strong>Zero protezioni anti-distrazione:</strong> basta una domanda per passare dallo studio a videogiochi, meme o argomenti a caso.</span>
                </li>
              </ul>
            </div>

            {/* Socrate Card */}
            <div className="p-6 sm:p-7 rounded-3xl bg-emerald-50/60 dark:bg-emerald-950/20 border-2 border-emerald-300 dark:border-emerald-800 space-y-4 shadow-sm">
              <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-400 font-extrabold text-base">
                <CheckCircle2 className="w-5 h-5" />
                <span>Socrate — Aula Studio Protetta</span>
              </div>
              <ul className="space-y-3 text-sm text-slate-800 dark:text-slate-200">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <span><strong>Blocco Anti-Copia non disattivabile:</strong> il metodo socratico è fisso — tuo figlio non può spegnerlo né ottenere risposte pronte.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <span><strong>Tutto integrato dal vero libro:</strong> un solo PDF o foto (fino a 50 MB) crea Tutor guidato, Riassunto PDF con verifica <em>20/20</em>, Mappa Mentale A4 e Infografica.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <span><strong>Pannello Genitori con accesso riservato:</strong> controlli materie, media voti, trascrizioni complete e lacune recuperate dal tuo telefono.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <span><strong>Verifiche Miste + Mini-Test di Rivincita:</strong> 70% domande chiuse + 30% aperte valutate sul significato, voto in decimi e ripasso mirato sugli errori.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <span><strong>Stanze per materia e zero distrazioni:</strong> ambiente 100% scolastico che riporta subito il ragazzo sui compiti se prova a divagare.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* CORE FEATURES: SOCRATIC METHOD + LEARNING REINFORCEMENT + STUDY ASSETS */}
      <section id="funzioni" className="py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              Tutto in un&apos;unica aula studio protetta
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white">
              Dal dialogo socratico fino alla verifica: tutto per studiare davvero
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Socrate nasce come tutor di dialogo guidato e si evolve in un laboratorio completo di studio, mappe e verifiche con rinforzo sugli errori.
            </p>
          </div>

          {/* Pillar 1 Hero Card: Chat & Metodo Socratico spiegato semplice */}
          <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950/90 to-slate-900 text-white border border-sky-500/30 shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-300/40 text-amber-200 text-xs font-extrabold uppercase tracking-wider">
                <SocrateLogo className="w-4 h-4 rounded-sm" />
                Il cuore di Socrate • Chat con Metodo Socratico
              </span>
              <h3 className="text-xl sm:text-2xl font-black leading-tight">
                Dialoga in chat su qualsiasi dubbio: cos&apos;è il metodo socratico in parole semplici
              </h3>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                Il <strong>metodo socratico</strong> è il modo in cui insegna un bravo professore di ripetizioni: invece di scrivere la soluzione pronta, <strong>ti fa le domande giuste un passo alla volta</strong> finché non capisci il &ldquo;perché&rdquo; e arrivi al risultato con la tua testa. Su Socrate tuo figlio può <strong>chattare liberamente su qualsiasi argomento o esercizio</strong> (anche senza caricare pagine del libro), partendo dalle basi senza salti logici.
              </p>
            </div>
            <div className="flex flex-wrap md:flex-col gap-2 shrink-0 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-sky-100">
                <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
                Domande guidate passo passo
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-sky-100">
                <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
                Funziona anche solo in chat
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-sky-100">
                <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
                100% scuola, zero distrazioni
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border-2 border-violet-200/80 dark:border-violet-800/60 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-12 h-12 rounded-2xl bg-violet-100 dark:bg-violet-950 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <span className="px-2.5 py-1 rounded-full bg-violet-100 dark:bg-violet-950/70 text-violet-700 dark:text-violet-300 text-[11px] font-extrabold">
                  Learning Reinforcement
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Verifiche Simulate con Suggerimenti e Rinforzo sugli Errori
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Mettersi alla prova prima del compito in classe con simulazioni miste (70% scelta multipla + 30% <strong>risposta aperta valutata sul significato</strong>) e voto in decimi. Se tuo figlio si blocca può chiedere un <strong>suggerimento mirato durante la verifica</strong>; alla fine Socrate attiva il <strong>Learning Reinforcement</strong>: un ripasso mirato e un <strong>Mini-Test di Rivincita</strong> esclusivamente sugli errori commessi, finché non colma ogni lacuna.
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                <FileCheck2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Riassunti PDF con verifica di copertura pagine
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Quando serve preparare un capitolo intero, carica foto o PDF delle pagine del libro (fino a 50 MB). Socrate elenca esplicitamente tutte le pagine analizzate (<em>&ldquo;20 pagine su 20 analizzate&rdquo;</em>) e genera una dispensa PDF impaginata e pronta da stampare, con formule nitide e zero tagli.
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Network className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Mappe Mentali a raggiera e Infografiche illustrate
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Con un solo clic trasforma il capitolo in una <strong>Mappa Mentale vettoriale A4 orizzontale</strong> (ideale anche per studenti con DSA/BES) oppure in un&apos;<strong>Infografica illustrata stile poster</strong> per fissare visivamente date, schemi e collegamenti.
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <BarChart3 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Pannello Genitori separato con accesso dedicato
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Dal tuo pannello riservato vedi l&apos;andamento per materia, la media dei voti, le trascrizioni complete delle chat, le risposte alle verifiche e se ha completato il ripasso delle lacune. In più puoi personalizzare le materie dei tuoi figli in qualsiasi momento.
              </p>
            </div>
          </div>

          {/* Dedicated DSA / BES Study Support Highlight */}
          <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-sky-50 via-white to-indigo-50 dark:from-sky-950/40 dark:via-slate-900 dark:to-indigo-950/30 border border-sky-200/80 dark:border-sky-800/60 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
            <div className="space-y-2 max-w-3xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-100 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200 text-xs font-extrabold">
                <Sparkles className="w-3.5 h-3.5" />
                Supporto ideale anche per ragazzi con DSA / BES
              </span>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                Strumenti compensativi chiari dal libro di testo, senza sovraccarico
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Per gli studenti delle <strong>Medie e Superiori con DSA o BES</strong>, affrontare capitoli lunghi e fitti di testo è spesso la barriera più grande. Socrate li aiuta a studiare con serenità trasformando le pagine del libro in <strong>Mappe Mentali ad alto contrasto</strong>, <strong>Infografiche visive</strong> e <strong>riassunti ordinati per parole chiave</strong>, guidandoli un micro-passaggio alla volta con indizi progressivi e zero ansia da prestazione.
              </p>
            </div>
            <div className="flex flex-wrap md:flex-col gap-2 shrink-0 text-xs font-bold text-slate-700 dark:text-slate-200">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                Mappe visive A4 pronte
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                1 passo alla volta
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                Verifiche guidate senza ansia
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* REAL EXAMPLES SHOWCASE (NON-DOWNLOADABLE PROTECTED PREVIEWS) */}
      <section
        id="esempi-reali"
        className="py-16 sm:py-24 bg-white dark:bg-slate-900/50 border-t border-slate-200/80 dark:border-slate-800 select-none"
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100/80 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-extrabold uppercase tracking-wider">
              <Eye className="w-3.5 h-3.5" />
              Esempi reali generati da Socrate
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white">
              Guarda cosa crea Socrate da 20 pagine di un vero libro di Scienze
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Abbiamo caricato un intero capitolo di 3ª Media (<em>&ldquo;L&apos;Universo e il Sistema Solare&rdquo;</em>, 20 pagine). Ecco l&apos;Infografica, la Mappa Mentale e la Dispensa generati in autonomia — clicca per ingrandire l&apos;anteprima.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {REAL_EXAMPLES.slice(0, 3).map((ex, idx) => (
              <div
                key={ex.id}
                onClick={() => {
                  setActiveExampleIdx(idx);
                  trackClarityEvent(`example_open_${ex.id}`);
                }}
                className="group cursor-pointer rounded-3xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-500 shadow-sm hover:shadow-xl transition-all overflow-hidden flex flex-col"
              >
                {/* Protected Preview Thumbnail */}
                <div className="relative aspect-[16/11] bg-white overflow-hidden border-b border-slate-200 dark:border-slate-800">
                  <img
                    src={ex.src}
                    alt={`${ex.badge} — ${ex.title}`}
                    draggable={false}
                    loading="lazy"
                    className={`w-full h-full pointer-events-none select-none transition-transform duration-300 group-hover:scale-[1.03] ${
                      ex.aspect === 'portrait' ? 'object-cover object-top' : 'object-contain bg-white p-1.5'
                    }`}
                  />
                  {/* Transparent anti-save shield */}
                  <div
                    className="absolute inset-0 z-10 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent opacity-80 group-hover:opacity-100 transition-opacity flex items-end justify-between p-3"
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900/80 text-white text-[10px] font-bold backdrop-blur-xs">
                      <Lock className="w-3 h-3" />
                      Solo anteprima
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 text-slate-900 text-[11px] font-extrabold shadow-sm">
                      <ZoomIn className="w-3.5 h-3.5 text-sky-600" />
                      Ingrandisci
                    </span>
                  </div>
                </div>

                {/* Card Meta */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <span
                      className={`inline-block text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                        ex.accent === 'emerald'
                          ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                          : ex.accent === 'indigo'
                          ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                          : 'bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300'
                      }`}
                    >
                      {ex.badge}
                    </span>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {ex.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {ex.description}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    <span>{ex.meta}</span>
                    <span className="text-sky-600 dark:text-sky-400 group-hover:translate-x-0.5 transition-transform">
                      Apri →
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <p className="text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            <span>
              Anteprime protette e non scaricabili. Con l&apos;abbonamento Socrate, tuo figlio genera e stampa i PDF puliti (senza filigrana) dai propri libri scolastici.
            </span>
          </p>
        </div>
      </section>

      {/* PRICING + WAITLIST CTA SECTION */}
      <section id="lista-attesa" className="py-16 sm:py-24 bg-gradient-to-b from-sky-50/80 to-indigo-50/70 dark:from-slate-900 dark:to-slate-950 border-y border-sky-200/70 dark:border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
          {/* Founder Story & Transparent Pricing Note */}
          <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-500/30 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5">
              <SocrateLogo className="w-8 h-8 rounded-xl" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Nato in casa, testato sul campo ogni pomeriggio
              </span>
            </div>
            <div className="space-y-2.5 text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed">
              <p>
                &ldquo;Socrate non nasce in un ufficio marketing: l&apos;ho costruito prima di tutto per i miei due figli, migliorandolo giorno dopo giorno sulle loro vere verifiche, sui loro libri di scuola e sulle difficoltà reali del pomeriggio. Dopo mesi di utilizzo e oltre cento sessioni di studio, vedendo quanto li aiutava a ragionare da soli senza copiare, ho deciso di condividerlo anche con altri genitori.
              </p>
              <p>
                Dopo i <strong>7 giorni di prova gratuita</strong>, l&apos;abbonamento è di <strong>9,90 €/mese</strong>: serve a coprire i costi reali dei motori di Intelligenza Artificiale di alta qualità che lavorano dietro le quinte su ogni chat, mappa e verifica, mantenendo Socrate un ambiente <strong>100% pulito, privato e senza pubblicità</strong> per i nostri ragazzi.&rdquo;
              </p>
            </div>
            <div className="flex items-center gap-3 pt-1">
              <img
                src="/luca-avatar.png"
                alt="Luca, papà e creatore di Socrate"
                className="w-11 h-11 rounded-full object-cover ring-2 ring-amber-300/80 dark:ring-amber-400/50 shadow-sm shrink-0"
              />
              <div className="leading-tight">
                <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  Luca Ferreri
                </p>
                <p className="text-xs italic text-slate-500 dark:text-slate-400">
                  Papà e creatore di Socrate
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-white dark:bg-slate-900 border-2 border-sky-200 dark:border-sky-800 shadow-xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
            {/* Left Pricing Info */}
            <div className="md:col-span-5 p-6 sm:p-8 bg-gradient-to-br from-slate-900 via-indigo-950 to-sky-900 text-white flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <span className="inline-block px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[11px] font-extrabold uppercase tracking-wider">
                  7 giorni gratis • Senza carta
                </span>
                <h2 className="text-2xl sm:text-3xl font-black leading-tight">
                  9,90 €/mese
                  <span className="block text-sm font-semibold text-sky-200 mt-1">
                    dopo 7 giorni di prova gratuita • 1 studente
                  </span>
                </h2>

                {/* Visual price anchor vs private tutoring */}
                <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-3 text-slate-300">
                    <span>1 ora di ripetizioni private</span>
                    <span className="line-through font-bold whitespace-nowrap shrink-0">20–30 €</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-amber-300 font-extrabold text-sm">
                    <span>Socrate (1 mese, tutte le materie)</span>
                    <span className="whitespace-nowrap shrink-0">9,90 €</span>
                  </div>
                </div>
              </div>

              <ul className="space-y-2.5 text-xs sm:text-sm text-sky-50">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-300 flex-shrink-0" />
                  <span>Tutte le materie (Medie e Superiori)</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-300 flex-shrink-0" />
                  <span>Riassunti, Mappe e Infografiche PDF</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-300 flex-shrink-0" />
                  <span>Verifiche Miste + Pannello Genitori</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-300 flex-shrink-0" />
                  <span>Nessun rinnovo automatico, paghi solo se vuoi continuare</span>
                </li>
              </ul>

              <p className="text-[11px] text-sky-200/90 leading-relaxed pt-2 border-t border-white/10">
                Nei 7 giorni gratuiti: chat illimitata, verifiche + fino a <strong>5 Riassunti, 5 Mappe e 5 Infografiche</strong> per testare tutto con calma.
              </p>
            </div>

            {/* Right Waitlist Form */}
            <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-5">
              <div className="space-y-1.5">
                <h3 className="text-xl font-black text-slate-900 dark:text-white">
                  Prenota la tua prova gratuita
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Stiamo aprendo Socrate alle prime famiglie italiane. Lascia la tua email per ricevere l&apos;invito prioritario con 7 giorni gratis (senza carta di credito).
                </p>
              </div>

              {submitResult?.ok ? (
                <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 space-y-2">
                  <div className="flex items-center gap-2 font-extrabold text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>Sei nella lista prioritaria!</span>
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed">{submitResult.message}</p>
                </div>
              ) : (
                <form onSubmit={handleWaitlistSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="waitlist-email" className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      La tua email (genitore o tutor)
                    </label>
                    <input
                      id="waitlist-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nome@esempio.it"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Per quale percorso ti interessa?
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {SCHOOL_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setSchoolLevel(opt)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer text-left ${
                            schoolLevel === opt
                              ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-400'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Explicit GDPR Consent Checkbox (not pre-checked) */}
                  <label className="flex items-start gap-2.5 text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-relaxed cursor-pointer select-none">
                    <input
                      type="checkbox"
                      required
                      checked={privacyAccepted}
                      onChange={(e) => setPrivacyAccepted(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500 flex-shrink-0"
                    />
                    <span>
                      Dichiaro di essere maggiorenne, di aver letto l&apos;
                      <Link href="/privacy" className="text-sky-600 dark:text-sky-400 underline font-semibold">
                        Informativa Privacy
                      </Link>{' '}
                      e i{' '}
                      <Link href="/termini" className="text-sky-600 dark:text-sky-400 underline font-semibold">
                        Termini d&apos;Uso
                      </Link>
                      , e acconsento a ricevere l&apos;invito ai 7 giorni gratuiti.
                    </span>
                  </label>

                  {submitResult && !submitResult.ok && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
                      {submitResult.message}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || !email.trim() || !privacyAccepted}
                    className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 disabled:opacity-50 text-white font-extrabold text-sm shadow-md shadow-sky-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Registrazione in corso...</span>
                      </>
                    ) : (
                      <>
                        <span>Prenota i tuoi 7 giorni gratis</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Zero spam. Useremo la tua email solo per inviarti l&apos;invito a provare Socrate.</span>
                  </p>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ SECTION */}
      <section id="faq" className="py-16 sm:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="text-center space-y-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              Domande frequenti
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              Tutto quello che chiedono i genitori
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-bold text-sm text-slate-900 dark:text-white cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 flex-shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <div
                    className={
                      isOpen
                        ? 'px-5 pb-4 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-100 dark:border-slate-800 pt-3'
                        : 'hidden'
                    }
                  >
                    {item.a}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="py-12 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8 text-xs text-slate-500 dark:text-slate-400">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            {/* Col 1: Brand */}
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <SocrateLogo className="w-8 h-8 rounded-xl" />
                <div className="leading-tight">
                  <span className="block text-sm font-black text-slate-900 dark:text-white">Socrate</span>
                  <span className="block text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                    Il tuo tutor AI per lo studio
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm">
                L&apos;Intelligenza Artificiale progettata per aiutare gli studenti di Medie e Superiori a capire davvero con il metodo socratico — senza mai copiare i compiti.
              </p>
              <a
                href="mailto:info@socratetutor.it"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>info@socratetutor.it</span>
              </a>
            </div>

            {/* Col 2: Guide allo studio */}
            <div className="md:col-span-4 space-y-3">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900 dark:text-slate-200">
                Guide allo studio
              </h3>
              <ul className="space-y-2.5">
                <li>
                  <Link
                    href="/guide/metodo-socratico-ai"
                    className="inline-flex items-center gap-1.5 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    <span>Metodo Socratico con l&apos;AI</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href="/guide/studiare-con-ai-medie-superiori"
                    className="inline-flex items-center gap-1.5 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    <span>Studiare con l&apos;AI alle Medie e Superiori</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href="/guide/ai-studio-dsa-bes"
                    className="inline-flex items-center gap-1.5 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    <span>AI e supporto DSA / BES</span>
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 3: Informazioni legali */}
            <div className="md:col-span-3 space-y-3">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900 dark:text-slate-200">
                Informazioni legali
              </h3>
              <ul className="space-y-2.5">
                <li>
                  <Link href="/privacy" className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link href="/cookie" className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors">
                    Cookie Policy
                  </Link>
                </li>
                <li>
                  <Link href="/termini" className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors">
                    Termini d&apos;Uso
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={openCookiePreferences}
                    className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                  >
                    Gestisci cookie
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3">
            <span>© {new Date().getFullYear()} Socrate Tutor • Tutti i diritti riservati</span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              Progettato in Italia
            </span>
          </div>
        </div>
      </footer>

      {/* PROTECTED EXAMPLE LIGHTBOX (NO DOWNLOAD, CONTEXT MENU BLOCKED) */}
      {activeExampleIdx !== null && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 select-none"
          onClick={() => setActiveExampleIdx(null)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div
            className="relative w-full max-w-5xl max-h-[92dvh] bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300">
                    {REAL_EXAMPLES[activeExampleIdx].badge}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    <Lock className="w-3 h-3" />
                    Solo anteprima • Non scaricabile
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate mt-0.5">
                  {REAL_EXAMPLES[activeExampleIdx].title} — {REAL_EXAMPLES[activeExampleIdx].meta}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveExampleIdx(null)}
                aria-label="Chiudi anteprima"
                className="p-2 rounded-xl bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer flex-shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Protected Image Viewport */}
            <div className="relative flex-1 overflow-auto bg-slate-100 dark:bg-slate-950 p-3 sm:p-5 flex items-start justify-center">
              <div className="relative inline-block max-w-full rounded-xl overflow-hidden shadow-lg bg-white">
                <img
                  src={REAL_EXAMPLES[activeExampleIdx].src}
                  alt={REAL_EXAMPLES[activeExampleIdx].title}
                  draggable={false}
                  className="block max-w-full h-auto max-h-[68dvh] object-contain pointer-events-none select-none"
                />
                {/* Transparent anti-right-click & anti-drag shield */}
                <div
                  className="absolute inset-0 z-10"
                  onContextMenu={(e) => e.preventDefault()}
                />
              </div>
            </div>

            {/* Bottom Switcher */}
            <div className="px-4 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {REAL_EXAMPLES.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveExampleIdx(idx)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      idx === activeExampleIdx
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-sky-400'
                    }`}
                  >
                    {idx === 0
                      ? 'Infografica'
                      : idx === 1
                      ? 'Mappa Mentale'
                      : idx === 2
                      ? 'Riassunto (Pag. 1)'
                      : 'Riassunto (Pag. 6)'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setActiveExampleIdx(
                      (activeExampleIdx - 1 + REAL_EXAMPLES.length) % REAL_EXAMPLES.length
                    )
                  }
                  aria-label="Esempio precedente"
                  className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-sky-400 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveExampleIdx((activeExampleIdx + 1) % REAL_EXAMPLES.length)
                  }
                  aria-label="Esempio successivo"
                  className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-sky-400 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
