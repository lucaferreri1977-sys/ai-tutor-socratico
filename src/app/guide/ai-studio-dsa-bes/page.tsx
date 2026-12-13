import React from 'react';
import type { Metadata } from 'next';
import { ALL_GUIDES, GuideLayout, type GuideFaqItem } from '@/components/GuideLayout';

const guide = ALL_GUIDES[2];

export const metadata: Metadata = {
  title: `${guide.title} | Socrate`,
  description: guide.description,
  alternates: {
    canonical: `https://www.socratetutor.it${guide.href}`,
  },
  openGraph: {
    title: `${guide.title} | Socrate`,
    description: guide.description,
    url: `https://www.socratetutor.it${guide.href}`,
    type: 'article',
    locale: 'it_IT',
    siteName: 'Socrate Tutor',
  },
};

const FAQS: GuideFaqItem[] = [
  {
    q: 'Socrate è uno strumento clinico o diagnostico per i DSA?',
    a: 'No. Socrate è uno strumento educativo di supporto al metodo di studio: non sostituisce specialisti, logopedisti, tutor dell’apprendimento o il Piano Didattico Personalizzato (PDP) della scuola, ma aiuta il ragazzo nello studio quotidiano a casa con mappe, riassunti visivi e spiegazioni graduali.',
  },
  {
    q: 'Perché le mappe mentali e le infografiche aiutano i ragazzi con dislessia o difficoltà di attenzione?',
    a: 'Perché riducono il carico di lettura su blocchi lunghi e fitti di testo, organizzando i concetti chiave in gerarchie visive chiare, con parole chiave brevi e colori ad alto contrasto facili da ricordare e ripercorrere durante un’interrogazione.',
  },
  {
    q: 'Posso stampare le mappe e i riassunti creati da Socrate?',
    a: 'Sì. Le Mappe Mentali sono progettate ad alto contrasto in formato orizzontale pronto per la stampa e i Riassunti sono scaricabili in PDF impaginato, così lo studente può tenerli sul banco o nel quaderno per ripassare con ordine.',
  },
];

export default function AiStudioDsaBesPage() {
  return (
    <GuideLayout guide={guide} faqs={FAQS}>
      <section className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Studiare con DSA o BES: la fatica non è mancanza di impegno
        </h2>
        <div className="p-4 sm:p-5 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/60 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          <strong>Una premessa personale:</strong> ho progettato Socrate da papà che vive da vicino, nella propria famiglia, cosa significa studiare ogni pomeriggio con un DSA e difficoltà di attenzione. So bene che la fatica sui libri non è mai pigrizia, e che bastano gli strumenti giusti, un ritmo calmo e un po&apos; di ordine visivo per vedere un ragazzo ritrovare sicurezza e autonomia.
        </div>
        <p>
          Per un ragazzo con <strong>DSA</strong> (dislessia, disgrafia, disortografia, discalculia) o <strong>BES</strong> (Bisogni Educativi Speciali), aprire un capitolo di venti pagine fitte di testo può generare subito stanchezza, blocco e frustrazione. Il problema non è la capacità di capire, ma il tempo e l’energia necessari per estrarre i concetti chiave, organizzare gli appunti e preparare una mappa chiara.
        </p>
        <p>
          Quando l’Intelligenza Artificiale viene progettata pensando davvero agli studenti, e non come una scorciatoia per copiare, può alleggerire proprio quella fatica iniziale, restituendo al ragazzo <strong>autonomia, ordine e fiducia</strong>.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          4 strumenti pratici che aiutano davvero nello studio quotidiano
        </h2>

        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              1. Mappe Mentali a raggiera ad alto contrasto
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Partendo dalle foto delle pagine del vero libro scolastico, Socrate costruisce una mappa mentale vettoriale ordinata in una singola pagina orizzontale, con rami chiari, parole chiave brevi e colori ben distinti, ideale da consultare a schermo o stampare.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              2. Infografiche visive stile poster
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Molti studenti con DSA memorizzano molto meglio attraverso la memoria visiva che attraverso lunghi paragrafi. Le infografiche trasformano eventi storici, processi scientifici o regole grammaticali in uno schema illustrato immediato da ricordare.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              3. Riassunti PDF strutturati per parole chiave
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Invece di muri di testo indistinti, i riassunti PDF di Socrate dividono il capitolo in sezioni pulite con titoli chiari, elenchi puntati e concetti evidenziati, verificando di non aver saltato nessuna delle pagine caricate.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              4. Spiegazioni a micro-passi e verifiche senza ansia da prestazione
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Nella chat socratica Socrate non ha mai fretta, non giudica e non fa salti logici: spezza ogni esercizio in passaggi brevi e chiari. E nelle verifiche simulate valuta la comprensione del concetto (non la forma perfetta), offrendo suggerimenti guidati e un mini-ripasso mirato solo sugli errori.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Un ambiente calmo, protetto e senza distrazioni
        </h2>
        <p>
          Per un ragazzo che fatica a mantenere la concentrazione, studiare su strumenti pieni di notifiche, pubblicità o divagazioni rende il pomeriggio ancora più difficile. Socrate è <strong>100% dedicato allo studio</strong>, senza pubblicità e con stanze separate per ogni materia, mentre il genitore mantiene visibilità serena sui progressi dal proprio pannello dedicato.
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 italic">
          Nota: Socrate è uno strumento compensativo digitale a supporto del metodo di studio domestico; non costituisce uno strumento medico o diagnostico e non sostituisce il supporto di specialisti o il PDP scolastico.
        </p>
      </section>
    </GuideLayout>
  );
}
