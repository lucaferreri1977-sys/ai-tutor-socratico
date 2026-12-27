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
  Play,
  Volume2,
} from 'lucide-react';

const REAL_EXAMPLES = [
  {
    id: 'infografica',
    badge: 'INFOGRAFICA ILLUSTRATA',
    title: "L'Universo e il Sistema Solare",
    meta: 'Scienze 3ª Media • 20 pagine → 1 poster illustrato',
    description:
      'Sintesi visiva illustrata con spaccato del Sole, Big Bang, leggi di Keplero, pianeti e linea del tempo pronta per il ripasso.',
    src: '/examples/scienze-infografica.jpg',
    aspect: 'landscape' as const,
    accent: 'emerald',
  },
  {
    id: 'mappa',
    badge: 'MAPPA MENTALE A RAGGIERA',
    title: "Mappa Mentale: L'Universo",
    meta: 'Scienze 3ª Media • 20 pagine → 1 pagina pronta da stampare',
    description:
      'Diagramma vettoriale ad alto contrasto con 6 rami colorati e riferimento esatto alle pagine del libro (ideale anche per DSA/BES).',
    src: '/examples/scienze-mappa-mentale.jpg',
    aspect: 'landscape' as const,
    accent: 'indigo',
  },
  {
    id: 'riassunto-1',
    badge: 'RIASSUNTO COMPLETO',
    title: "L'Universo e il Sistema Solare",
    meta: 'Copertura verificata: 20 pagine su 20',
    description:
      'Riassunto completo in PDF fedele al libro, pronto da stampare, con definizioni, date, formule nitide e nessun dettaglio perso.',
    src: '/examples/scienze-riassunto-p1.jpg',
    aspect: 'portrait' as const,
    accent: 'sky',
  },
  {
    id: 'riassunto-6',
    badge: 'RIASSUNTO / FORMULE NITIDE',
    title: 'Riassunto Completo',
    meta: 'Leggi di Keplero e formule matematiche',
    description:
      'Impaginazione editoriale pronta per la stampa con formule matematiche e fisiche perfettamente formattate.',
    src: '/examples/scienze-riassunto-p6.jpg',
    aspect: 'portrait' as const,
    accent: 'sky',
  },
];

interface HeroChatSlide {
  id: string;
  badge: string;
  subtitle?: string;
  kind?: 'chat' | 'quiz_geo' | 'video_demo';
  videoSrc?: string;
  posterSrc?: string;
  videoDuration?: string;
  videoTitle?: string;
  videoDescription?: string;
  messages: { role: 'user' | 'assistant'; text: string }[];
}

const HERO_CHAT_EXAMPLES: HeroChatSlide[] = [
  {
    id: 'video-socratico',
    badge: '▶ Video Demo',
    subtitle: 'Metodo Socratico dal vivo',
    kind: 'video_demo',
    videoSrc: '/videos/demo-socratico.mp4',
    posterSrc: '/videos/demo-socratico-poster.jpg',
    videoDuration: '0:43',
    videoTitle: 'Anti-copia e blocco distrazioni in azione',
    videoDescription:
      'Equazione 3x + 5 = 20 passo dopo passo + test su Fortnite. Tocca per guardare in grande.',
    messages: [],
  },
  {
    id: 'matematica',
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
    id: 'verifica-geometria',
    badge: '📝 Geometria',
    subtitle: 'Verifica con figura',
    kind: 'quiz_geo',
    messages: [],
  },
  {
    id: 'storia',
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
    q: 'Studiare dai riassunti e dalle mappe non rischia di essere superficiale?',
    a: 'È una domanda giustissima. Un riassuntino breve letto passivamente non basta per andare bene a scuola: per questo Socrate lavora in modo diverso. Primo, il Riassunto Completo copre tutte le pagine del capitolo caricato (con verifica esplicita di copertura, es. "20 pagine su 20"), senza tagliare date, formule o concetti. Secondo, mappe, infografiche e riassunti servono come bussola iniziale per togliere la fatica meccanica, così tuo figlio può dedicare le energie allo studio attivo: ragionare passo dopo passo in chat con Socrate e mettersi alla prova con le verifiche simulate a risposta aperta e il Mini-Test di Rivincita sugli errori.',
  },
  {
    q: 'Mio figlio può usare Socrate per chiacchierare di videogiochi, social o argomenti non scolastici?',
    a: 'No. Socrate è un’aula studio protetta e dedicata al 100% alla scuola, non una chat ludica: rifiuta automaticamente qualsiasi divagazione su videogiochi, social, serie TV o chiacchiere personali e riporta subito lo studente sui compiti della materia selezionata.',
  },
  {
    q: 'Funziona davvero con i libri di testo cartacei di mio figlio?',
    a: 'Sì! Basta fotografare le pagine del libro o caricare un PDF unico fino a 50 MB (anche 20–30 pagine di un intero capitolo). Socrate legge ogni singola pagina, mostra la verifica di copertura ("20 pagine su 20 analizzate") e basa riassunti, mappe, infografiche e verifiche fedelmente sui soli argomenti e formule presenti nelle pagine caricate, senza inserire nozioni non ancora studiate in classe.',
  },
  {
    q: 'Mio figlio può esercitarsi anche su carta a penna e non solo davanti allo schermo?',
    a: 'Sì! Oltre alle verifiche interattive, tuo figlio può chiedere in chat una Verifica Scritta in PDF pronta da stampare (senza soluzioni), basata solo sugli argomenti del libro allegato. Una volta svolta a mano su carta come in classe, basta inviare la foto del foglio a Socrate: conferma gli esercizi giusti, segnala quelli da rivedere senza mai regalare soluzioni né formule pronte e propone un mini-esercizio gemello su ogni errore per fissare la regola.',
  },
  {
    q: 'È utile anche per ragazzi con DSA o BES?',
    a: 'Moltissimo. In un clic trasforma capitoli lunghi e fitti di testo in Mappe Mentali vettoriali a raggiera ad alto contrasto (pronte da stampare), Infografiche illustrate e riassunti ordinati con parole chiave evidenziate, strumenti compensativi ideali per lo studio quotidiano.',
  },
  {
    q: 'Come funzionano le verifiche simulate?',
    a: 'Ogni verifica è a libro chiuso in modalità mista (70% domande a scelta multipla + 30% domande a risposta aperta breve) e resta fedele al 100% alle pagine caricate. Quando serve, Socrate disegna figure geometriche pulite con numeri sempre nuovi, grafici, schemi causa-effetto, linee del tempo o immagini storiche di riferimento. Alla fine assegna il voto in decimi e crea un Mini-Test di Rivincita mirato solo sugli errori.',
  },
  {
    q: 'Quanto costa dopo i 7 giorni di prova gratuita?',
    a: 'La prova gratuita dura 7 giorni per il primo figlio senza impegno (chat e verifiche illimitate, fino a 5 Riassunti PDF, 5 Mappe Mentali e 5 Infografiche). Poi, se decidi di continuare, sono 9,90 € per 30 giorni per studente con accesso illimitato a tutto e nessun rinnovo automatico: decidi tu ogni mese se rinnovare. Meno di mezz’ora di ripetizioni private.',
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
  const [activeVideoSlide, setActiveVideoSlide] = useState<HeroChatSlide | null>(null);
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
    if (activeExampleIdx === null && activeVideoSlide === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveExampleIdx(null);
        setActiveVideoSlide(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeExampleIdx, activeVideoSlide]);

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
            <SocrateLogo className="w-12 h-12 rounded-2xl group-hover:scale-105 transition-transform" />
            <div className="leading-tight">
              <span className="font-black text-2xl tracking-tight text-slate-900 dark:text-white block whitespace-nowrap">
                Socrate
              </span>
              <span className="block text-xs font-semibold text-sky-600 dark:text-sky-400 -mt-0.5 whitespace-nowrap">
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
              className="inline-flex items-center px-4 py-2.5 sm:py-2 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap shrink-0"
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
              className="hidden sm:inline-flex items-center px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-sky-500/20 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              Prova Gratis
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Chiudi menu' : 'Apri menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center p-2.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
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
              <a
                href="#lista-attesa"
                onClick={(e) => {
                  e.preventDefault();
                  trackClarityEvent('cta_nav_click');
                  scrollToSection('lista-attesa', true);
                }}
                className="sm:hidden mt-1 inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white text-sm font-bold shadow-md shadow-sky-500/20 cursor-pointer"
              >
                Prova Gratis (7 giorni)
              </a>
            </nav>
          </div>
        )}
      </header>

      {/* HERO SECTION */}
      <section className="relative overflow-hidden pt-9 pb-14 sm:pt-12 sm:pb-20">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-sky-100/70 via-slate-50 to-slate-50 dark:from-sky-950/40 dark:via-slate-950 dark:to-slate-950" />

        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Copy */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3.5">
              <div className="inline-flex items-center justify-center text-center w-full sm:w-auto px-4 py-1.5 rounded-full bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-500/40 text-amber-900 dark:text-amber-200 text-xs font-bold">
                <span>Nato da un papà per i propri figli • Medie, Superiori e supporto DSA/BES</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white leading-[1.12]">
                L&apos;Intelligenza Artificiale per studiare,{' '}
                <span className="bg-gradient-to-r from-sky-600 to-indigo-600 dark:from-sky-400 dark:via-cyan-300 dark:to-indigo-400 bg-clip-text text-transparent">
                  senza mai copiare i compiti.
                </span>
              </h1>
            </div>

            {/* Authentic Founder Quote */}
            <blockquote className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border-l-4 border-sky-500 shadow-sm text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
              &ldquo;Ho creato <strong>Socrate</strong> perché volevo permettere ai miei tre figli di usare l&apos;AI per studiare meglio, ma con la sicurezza che <strong>non avessero mai le risposte pronte</strong>, evitando compiti copiati e incollati e veri buchi nell&apos;apprendimento.&rdquo;
            </blockquote>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Tuo figlio <strong>dialoga in chat</strong> con domande guidate (<strong>metodo socratico</strong>) per capire davvero, e dalle pagine del libro genera <strong>Riassunti PDF</strong>, <strong>Mappe Mentali</strong>, <strong>Infografiche</strong> e <strong>Verifiche</strong>, tutto sotto il tuo controllo.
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

            <div className="grid grid-cols-2 w-fit mx-auto sm:w-auto sm:mx-0 sm:flex sm:flex-wrap items-center gap-x-6 sm:gap-x-4 gap-y-2.5 text-xs text-slate-500 dark:text-slate-400 font-medium pt-1">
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
                Mappe e Verifiche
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
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') setHeroPaused(true);
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === 'mouse') setHeroPaused(false);
              }}
              onTouchStart={(e) => {
                setHeroPaused(true);
                const t = e.touches[0];
                if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
              }}
              onTouchEnd={(e) => {
                setHeroPaused(false);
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
              onTouchCancel={() => {
                setHeroPaused(false);
                touchStartRef.current = null;
              }}
              className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-900/5 p-5 sm:p-6 space-y-4 touch-pan-y"
            >
              <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-100 dark:border-slate-800">
                <div className="min-w-0">
                  <div className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-tight">
                    Esempi reali
                  </div>
                  <div className="text-xs sm:text-sm text-emerald-600 dark:text-emerald-400 font-semibold truncate">
                    {HERO_CHAT_EXAMPLES[heroSlideIdx].subtitle || 'Come aiuta a ragionare'}
                  </div>
                </div>
                <span className="px-3 sm:px-3.5 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
                  {HERO_CHAT_EXAMPLES[heroSlideIdx].badge}
                </span>
              </div>

              {/* Simulated Socratic Chat, Video Demo & Visual Quiz Carousel (fixed height so slides NEVER jump) */}
              <div className="h-[340px] sm:h-[315px] flex flex-col justify-center overflow-hidden">
                {HERO_CHAT_EXAMPLES[heroSlideIdx].kind === 'video_demo' ? (
                  <button
                    key={HERO_CHAT_EXAMPLES[heroSlideIdx].id}
                    type="button"
                    onClick={() => {
                      trackClarityEvent('video_demo_play');
                      setActiveVideoSlide(HERO_CHAT_EXAMPLES[heroSlideIdx]);
                    }}
                    className="w-full h-full flex flex-col gap-3 text-left group cursor-pointer animate-in fade-in duration-300"
                  >
                    <div className="relative flex-1 min-h-0 w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700/80 bg-slate-950 shadow-inner">
                      <img
                        src={HERO_CHAT_EXAMPLES[heroSlideIdx].posterSrc}
                        alt={HERO_CHAT_EXAMPLES[heroSlideIdx].videoTitle || 'Video dimostrativo Socrate'}
                        className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-slate-950/10" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-xl shadow-sky-500/40 ring-4 ring-white/30 group-hover:scale-110 transition-transform flex items-center justify-center">
                          <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-white ml-0.5" />
                        </span>
                      </div>
                      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/80 backdrop-blur-sm border border-white/15 text-[11px] font-bold text-white">
                          <Volume2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <span>Con voce e sottotitoli</span>
                        </span>
                        {HERO_CHAT_EXAMPLES[heroSlideIdx].videoDuration && (
                          <span className="px-2.5 py-1 rounded-full bg-slate-950/80 backdrop-blur-sm border border-white/15 text-[11px] font-extrabold text-white">
                            {HERO_CHAT_EXAMPLES[heroSlideIdx].videoDuration}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="px-0.5 space-y-0.5 shrink-0">
                      <div className="text-sm sm:text-[15px] font-extrabold text-slate-900 dark:text-white leading-snug group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                        {HERO_CHAT_EXAMPLES[heroSlideIdx].videoTitle}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug line-clamp-2">
                        {HERO_CHAT_EXAMPLES[heroSlideIdx].videoDescription}
                      </p>
                    </div>
                  </button>
                ) : HERO_CHAT_EXAMPLES[heroSlideIdx].kind === 'quiz_geo' ? (
                  <div
                    key={HERO_CHAT_EXAMPLES[heroSlideIdx].id}
                    className="w-full h-full flex flex-col gap-3.5 animate-in fade-in duration-300"
                  >
                    <div className="flex-1 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 p-3 sm:p-4 flex items-center gap-3.5 sm:gap-5">
                      <svg
                        viewBox="0 0 140 140"
                        className="w-[158px] h-[158px] sm:w-[168px] sm:h-[168px] shrink-0"
                        role="img"
                        aria-label="Esempio di figura geometrica: cerchio di raggio 6 cm"
                      >
                        <circle
                          cx="70"
                          cy="70"
                          r="67"
                          className="fill-sky-100/80 dark:fill-sky-900/40 stroke-sky-600 dark:stroke-sky-400"
                          strokeWidth="2.8"
                        />
                        <circle cx="70" cy="70" r="3.5" className="fill-slate-800 dark:fill-slate-100" />
                        <text x="60" y="75" textAnchor="end" className="fill-slate-700 dark:fill-slate-200 text-[12.5px] font-bold">
                          O
                        </text>
                        <line
                          x1="70"
                          y1="70"
                          x2="137"
                          y2="70"
                          className="stroke-rose-600 dark:stroke-rose-400"
                          strokeWidth="2.8"
                        />
                        <text
                          x="103"
                          y="59"
                          textAnchor="middle"
                          className="fill-rose-700 dark:fill-rose-300 text-[13px] font-extrabold"
                        >
                          r = 6 cm
                        </text>
                      </svg>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <span className="inline-block text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                          Domanda 3 di 20
                        </span>
                        <p className="text-[15px] sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                          Calcola l&apos;area del cerchio con r&nbsp;=&nbsp;6&nbsp;cm (&pi;&nbsp;=&nbsp;3,14).
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-[13px] font-semibold">
                      <div className="px-3.5 py-3 sm:py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                        A. 18,84 cm²
                      </div>
                      <div className="px-3.5 py-3 sm:py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                        B. 37,68 cm²
                      </div>
                      <div className="px-3.5 py-3 sm:py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                        C. 113,04 cm²
                      </div>
                      <div className="px-3.5 py-3 sm:py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                        D. 36 cm²
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    key={HERO_CHAT_EXAMPLES[heroSlideIdx].id}
                    className="w-full flex flex-col gap-3 text-sm sm:text-[15px] animate-in fade-in duration-300"
                  >
                    {HERO_CHAT_EXAMPLES[heroSlideIdx].messages.map((msg, mIdx) =>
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
                )}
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
                              animationPlayState:
                                heroPaused || activeVideoSlide !== null ? 'paused' : 'running',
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
                <span>Socrate: Aula Studio Protetta</span>
              </div>
              <ul className="space-y-3 text-sm text-slate-800 dark:text-slate-200">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <span><strong>Blocco Anti-Copia non disattivabile:</strong> metodo socratico fisso: niente risposte pronte, blocca tentativi a caso e non regala neppure la formula già pronta.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <span><strong>Fedele al 100% alle sole pagine caricate:</strong> da foto o PDF del libro crea Tutor guidato, Riassunto Completo, Mappa Mentale e Infografica senza mai inserire argomenti non studiati.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <span><strong>Pannello Genitori con accesso riservato:</strong> controlli materie, media voti, trascrizioni complete e aggiorni scuola (Medie/Superiori) o materie con effetto immediato.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <span><strong>Verifiche Miste (anche su carta in PDF!) + Rivincita:</strong> a libro chiuso con figure geometriche, schemi e immagini storiche, voto in decimi e correzione guidata anche via foto del foglio svolto.</span>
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
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-amber-400/15 border border-amber-300/40 text-amber-200 text-xs font-extrabold uppercase tracking-wider">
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
                Verifiche Simulate (anche su carta!) con Figure e Rinforzo Errori
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Simulazioni a libro chiuso fedeli al 100% alle pagine caricate (70% scelta multipla + 30% <strong>risposta aperta valutata sul significato</strong>), arricchite quando serve da <strong>figure geometriche con numeri nuovi, grafici, linee del tempo, schemi causa-effetto e immagini storiche</strong>. Vuoi farlo esercitare a penna? Può anche stampare una <strong>Verifica Scritta in PDF senza soluzioni</strong> e inviare la foto del foglio svolto per la <strong>correzione socratica con mini-esercizi gemelli</strong> sugli errori.
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                <FileCheck2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Riassunti completi, non &ldquo;bignamini&rdquo; (zero tagli)
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Quando serve preparare un capitolo intero, carica foto o PDF delle pagine del libro. Socrate non crea riassuntini superficiali che saltano i pezzi: verifica tutte le pagine caricate e genera un <strong>Riassunto Completo in PDF</strong> fedele al libro, pronto da stampare, con definizioni, date, formule nitide e nessun dettaglio perso.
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
                Con un solo clic trasforma il capitolo in una <strong>Mappa Mentale vettoriale orizzontale</strong> (pronta da stampare, ideale anche per studenti con DSA/BES) oppure in un&apos;<strong>Infografica illustrata stile poster</strong> per fissare visivamente date, schemi e collegamenti.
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
                Dal tuo pannello riservato vedi l&apos;andamento per materia, la media dei voti, le trascrizioni complete delle chat, le risposte alle verifiche e se ha completato il ripasso delle lacune. In più puoi personalizzare materie e cambiare livello scolastico (Medie o Superiori) in qualsiasi momento con adeguamento immediato su tutta l&apos;app.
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
                <strong>Conosco da vicino, nella mia stessa famiglia, quanto possano essere faticosi i pomeriggi sui libri quando ci sono un DSA o difficoltà di attenzione.</strong> Per gli studenti delle <strong>Medie e Superiori con DSA o BES</strong>, affrontare capitoli lunghi e fitti di testo è spesso la barriera più grande. Socrate li aiuta a studiare con serenità trasformando le pagine del libro in <strong>Mappe Mentali ad alto contrasto</strong>, <strong>Infografiche visive</strong> e <strong>riassunti ordinati per parole chiave</strong>, guidandoli un micro-passaggio alla volta con indizi progressivi e zero ansia da prestazione.
              </p>
            </div>
            <div className="flex flex-wrap md:flex-col gap-2 shrink-0 text-xs font-bold text-slate-700 dark:text-slate-200">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                Mappe visive pronte da stampare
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
              Abbiamo caricato un intero capitolo di 3ª Media (<em>&ldquo;L&apos;Universo e il Sistema Solare&rdquo;</em>, 20 pagine). Ecco l&apos;Infografica, la Mappa Mentale e il Riassunto Completo generati in autonomia. Clicca per ingrandire l&apos;anteprima.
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
                    alt={`${ex.badge}: ${ex.title}`}
                    draggable={false}
                    loading="lazy"
                    className={`w-full h-full pointer-events-none select-none transition-transform duration-300 group-hover:scale-[1.03] ${
                      ex.aspect === 'portrait' ? 'object-cover object-top' : 'object-contain bg-white p-1.5'
                    }`}
                  />
                  {/* Transparent anti-save shield */}
                  <div
                    className="absolute inset-0 z-10 bg-gradient-to-t from-slate-950/30 via-transparent to-transparent opacity-80 group-hover:opacity-100 transition-opacity flex items-end justify-end p-3"
                    onContextMenu={(e) => e.preventDefault()}
                  >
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
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Nato in casa, testato sul campo ogni pomeriggio
              </span>
            </div>
            <div className="space-y-2.5 text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed">
              <p>
                &ldquo;Socrate non nasce in un ufficio marketing: l&apos;ho costruito prima di tutto per i miei tre figli. Tra lavoro e impegni di ogni giorno non riuscivo ad affiancarli tutto il pomeriggio sui libri, e cercavo un supporto efficace che non facesse i compiti al posto loro, ma li guidasse passo dopo passo lasciandomi sempre il controllo su come stavano andando. Dopo mesi di utilizzo sulle loro vere verifiche e oltre cento sessioni di studio, vedendo quanto li aiutava a ragionare da soli senza copiare, ho deciso di condividerlo anche con altri genitori.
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
                  Luca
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
                  7 giorni gratis senza impegno
                </span>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-sky-200">
                    dopo la prova gratuita • 1 studente
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-black leading-tight">
                    9,90 €/mese
                  </h2>
                  <p className="text-xs font-semibold text-amber-200/90">
                    Nessun rinnovo automatico
                  </p>
                </div>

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
                Nei 7 giorni gratuiti: chat e verifiche illimitate, fino a <strong>5 Riassunti, 5 Mappe e 5 Infografiche</strong> per testare tutto con calma.
              </p>
            </div>

            {/* Right Waitlist Form */}
            <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-5">
              <div className="space-y-1.5">
                <h3 className="text-xl font-black text-slate-900 dark:text-white">
                  Prenota la tua prova gratuita
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Stiamo aprendo Socrate alle prime famiglie italiane. Lascia la tua email per ricevere l&apos;invito prioritario con 7 giorni gratis, senza impegno e senza rinnovo automatico.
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
                L&apos;Intelligenza Artificiale progettata per aiutare gli studenti di Medie e Superiori a capire davvero con il metodo socratico, senza mai copiare i compiti.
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
                <li>
                  <Link
                    href="/guide/aiuto-compiti-online-ai-medie-superiori"
                    className="inline-flex items-center gap-1.5 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    <span>Aiuto compiti online con l&apos;AI</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href="/guide/mappe-concettuali-riassunti-pdf-ai"
                    className="inline-flex items-center gap-1.5 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    <span>Mappe Concettuali e Riassunti da PDF</span>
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

      {/* CINEMA VIDEO DEMO MODAL */}
      {activeVideoSlide && activeVideoSlide.videoSrc && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
          onClick={() => setActiveVideoSlide(null)}
        >
          <div
            className="relative w-full max-w-5xl bg-slate-900 rounded-3xl border border-slate-700/80 shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-slate-900/95">
              <div className="min-w-0 flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-extrabold uppercase tracking-wider shrink-0">
                  <Volume2 className="w-3.5 h-3.5" />
                  Demo reale
                </span>
                <span className="text-sm sm:text-base font-bold text-white truncate">
                  {activeVideoSlide.videoTitle}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideoSlide(null)}
                aria-label="Chiudi video"
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 16:9 Video Player */}
            <div className="bg-black w-full">
              <video
                src={activeVideoSlide.videoSrc}
                poster={activeVideoSlide.posterSrc}
                controls
                autoPlay
                playsInline
                preload="metadata"
                className="w-full aspect-video max-h-[75dvh] bg-black block"
              />
            </div>

            {/* Bottom CTA strip */}
            <div className="px-4 sm:px-6 py-3.5 border-t border-slate-800 bg-slate-900/95 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-slate-300 text-center sm:text-left">
                Vuoi provarlo direttamente con i compiti di tuo figlio?
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveVideoSlide(null);
                  trackClarityEvent('cta_video_modal_click');
                  scrollToSection('lista-attesa');
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-sky-500/20 transition-all cursor-pointer shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                <span>Richiedi 7 giorni gratis</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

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
                <span className="text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 inline-block">
                  {REAL_EXAMPLES[activeExampleIdx].badge}
                </span>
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
                  className="block max-w-full h-auto max-h-[78dvh] object-contain pointer-events-none select-none"
                />
                {/* Transparent anti-right-click & anti-drag shield */}
                <div
                  className="absolute inset-0 z-10"
                  onContextMenu={(e) => e.preventDefault()}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
