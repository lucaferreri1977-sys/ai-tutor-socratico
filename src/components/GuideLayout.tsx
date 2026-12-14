import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, BookOpen, Clock, ShieldCheck, Sparkles } from 'lucide-react';
import { SocrateLogo } from '@/components/SocrateLogo';

export interface GuideFaqItem {
  q: string;
  a: string;
}

export interface GuideMeta {
  slug: string;
  href: string;
  category: string;
  title: string;
  shortTitle: string;
  description: string;
  readingTime: string;
  datePublished: string;
  dateModified: string;
}

export const ALL_GUIDES: GuideMeta[] = [
  {
    slug: 'metodo-socratico-ai',
    href: '/guide/metodo-socratico-ai',
    category: 'Metodo di Studio & AI',
    title: 'Metodo Socratico con l’AI: come studiare senza copiare i compiti',
    shortTitle: 'Metodo Socratico con l’AI',
    description:
      'Cos’è il metodo socratico applicato all’Intelligenza Artificiale, perché ChatGPT non basta per i ragazzi e come guidarli a ragionare passo dopo passo.',
    readingTime: '5 min di lettura',
    datePublished: '2026-12-11',
    dateModified: '2026-12-13',
  },
  {
    slug: 'studiare-con-ai-medie-superiori',
    href: '/guide/studiare-con-ai-medie-superiori',
    category: 'Scuola Media & Superiore',
    title: 'Come studiare con l’AI alle Medie e Superiori dal proprio libro di testo',
    shortTitle: 'Studiare con l’AI alle Medie e Superiori',
    description:
      'Guida pratica in 4 passi per trasformare le pagine del libro di scuola in riassunti PDF, mappe mentali, infografiche e verifiche simulate con voto.',
    readingTime: '5 min di lettura',
    datePublished: '2026-12-11',
    dateModified: '2026-12-13',
  },
  {
    slug: 'ai-studio-dsa-bes',
    href: '/guide/ai-studio-dsa-bes',
    category: 'Supporto DSA & BES',
    title: 'AI e supporto allo studio per ragazzi con DSA e BES: mappe, riassunti e autonomia',
    shortTitle: 'AI per lo studio con DSA e BES',
    description:
      'Come usare mappe concettuali e mentali ad alto contrasto, infografiche visive e spiegazioni guidate passo dopo passo per aiutare gli studenti con DSA e BES a studiare con più serenità.',
    readingTime: '5 min di lettura',
    datePublished: '2026-12-11',
    dateModified: '2026-12-14',
  },
  {
    slug: 'aiuto-compiti-online-ai-medie-superiori',
    href: '/guide/aiuto-compiti-online-ai-medie-superiori',
    category: 'Aiuto Compiti Online',
    title: 'Aiuto compiti online con l’AI per Medie e Superiori: come funziona senza copiare',
    shortTitle: 'Aiuto compiti online con l’AI',
    description:
      'Come usare un’app di aiuto compiti online con Intelligenza Artificiale per scuole medie e superiori: supporto quotidiano passo dopo passo, zero risposte copiate e Pannello Genitori.',
    readingTime: '5 min di lettura',
    datePublished: '2026-12-14',
    dateModified: '2026-12-14',
  },
  {
    slug: 'mappe-concettuali-riassunti-pdf-ai',
    href: '/guide/mappe-concettuali-riassunti-pdf-ai',
    category: 'Mappe & Riassunti da PDF',
    title: 'Come creare Mappe Concettuali e Riassunti da PDF o foto del libro con l’AI',
    shortTitle: 'Mappe Concettuali e Riassunti da PDF con AI',
    description:
      'Guida pratica per trasformare foto del libro o PDF in riassunti completi, mappe concettuali e mentali ad alto contrasto (ideali anche per DSA/BES) e verifiche di ripasso.',
    readingTime: '5 min di lettura',
    datePublished: '2026-12-14',
    dateModified: '2026-12-14',
  },
];

interface GuideLayoutProps {
  guide: GuideMeta;
  faqs: GuideFaqItem[];
  children: React.ReactNode;
}

export function GuideLayout({ guide, faqs, children }: GuideLayoutProps) {
  const baseUrl = 'https://www.socratetutor.it';
  const pageUrl = `${baseUrl}${guide.href}`;
  const otherGuides = ALL_GUIDES.filter((g) => g.slug !== guide.slug);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        '@id': `${pageUrl}#article`,
        headline: guide.title,
        description: guide.description,
        inLanguage: 'it-IT',
        mainEntityOfPage: pageUrl,
        datePublished: guide.datePublished,
        dateModified: guide.dateModified,
        author: {
          '@type': 'Person',
          name: 'Luca',
          description: 'Papà e creatore di Socrate Tutor',
        },
        publisher: {
          '@type': 'Organization',
          name: 'Socrate Tutor',
          url: baseUrl,
          logo: {
            '@type': 'ImageObject',
            url: `${baseUrl}/socrate-logo.png`,
          },
        },
        image: `${baseUrl}/opengraph-image`,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: `${baseUrl}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: guide.shortTitle,
            item: pageUrl,
          },
        ],
      },
      ...(faqs.length > 0
        ? [
            {
              '@type': 'FAQPage',
              '@id': `${pageUrl}#faq`,
              mainEntity: faqs.map((item) => ({
                '@type': 'Question',
                name: item.q,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: item.a,
                },
              })),
            },
          ]
        : []),
    ],
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Sticky Header */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-white/85 dark:bg-slate-950/85 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <SocrateLogo className="w-9 h-9 rounded-xl shadow-sm" />
            <div className="leading-tight">
              <span className="block font-black text-base tracking-tight text-slate-900 dark:text-white">
                Socrate
              </span>
              <span className="block text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                Il tuo tutor AI per lo studio
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Torna alla Home</span>
            </Link>
            <Link
              href="/#lista-attesa"
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-all whitespace-nowrap"
            >
              <span>Prova Gratis</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 py-10 sm:py-14 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto space-y-10">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Link href="/" className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-slate-400 dark:text-slate-500">Guide allo studio</span>
            <span>/</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">{guide.shortTitle}</span>
          </nav>

          {/* Article Container */}
          <article className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-10 shadow-sm space-y-8">
            <header className="space-y-4 border-b border-slate-200 dark:border-slate-800 pb-6">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800/70 font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{guide.category}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 font-medium">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{guide.readingTime}</span>
                </span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white leading-tight">
                {guide.title}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {guide.description}
              </p>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                A cura di <strong className="text-slate-700 dark:text-slate-200">Luca</strong>, papà e creatore di Socrate
              </p>
            </header>

            <div className="space-y-8 text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed">
              {children}
            </div>

            {/* FAQ Section inside Article */}
            {faqs.length > 0 && (
              <section className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  Domande frequenti
                </h2>
                <div className="space-y-3">
                  {faqs.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-1.5"
                    >
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                        {item.q}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.a}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </article>

          {/* CTA Card */}
          <section className="rounded-3xl p-6 sm:p-8 bg-gradient-to-br from-slate-900 via-indigo-950 to-sky-900 text-white border border-sky-500/30 shadow-lg space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-200 text-xs font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>7 giorni gratis senza impegno • Nessun rinnovo automatico</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black leading-tight">
              Metti alla prova Socrate con tuo figlio per 7 giorni
            </h2>
            <p className="text-sm text-sky-100/90 leading-relaxed max-w-2xl">
              Richiedi i 7 giorni di prova gratuita per il primo figlio (chat e verifiche illimitate, fino a 5 Riassunti PDF, 5 Mappe Mentali e 5 Infografiche), senza impegno e senza rinnovo automatico. Se poi vorrai continuare, con 9,90 € per 30 giorni avrai tutto illimitato.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/#lista-attesa"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-500 hover:from-sky-300 hover:to-indigo-400 text-white font-extrabold text-sm shadow-md transition-all"
              >
                <span>Richiedi 7 giorni gratis</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/#esempi-reali"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-sm transition-colors"
              >
                <span>Guarda gli esempi reali</span>
              </Link>
            </div>
          </section>

          {/* Other Guides */}
          <section className="space-y-4">
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              Altre guide utili per genitori e studenti
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {otherGuides.map((g) => (
                <Link
                  key={g.slug}
                  href={g.href}
                  className="group p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-500 transition-colors space-y-2"
                >
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                    {g.category}
                  </span>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors leading-snug">
                    {g.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {g.description}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-8 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <Link href="/" className="flex items-center gap-2">
            <SocrateLogo className="w-6 h-6 rounded-lg" />
            <span className="font-bold text-slate-800 dark:text-slate-200">Socrate</span>
            <span>• Tutor AI Socratico per lo Studio</span>
          </Link>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <a
              href="mailto:info@socratetutor.it"
              className="hover:text-sky-600 dark:hover:text-sky-400 font-semibold"
            >
              info@socratetutor.it
            </a>
            <Link href="/privacy" className="hover:text-sky-600 dark:hover:text-sky-400">
              Privacy
            </Link>
            <Link href="/cookie" className="hover:text-sky-600 dark:hover:text-sky-400">
              Cookie
            </Link>
            <Link href="/termini" className="hover:text-sky-600 dark:hover:text-sky-400">
              Termini
            </Link>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              Progettato in Italia
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
