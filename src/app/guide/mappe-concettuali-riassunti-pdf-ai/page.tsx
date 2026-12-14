import React from 'react';
import type { Metadata } from 'next';
import { ALL_GUIDES, GuideLayout, type GuideFaqItem } from '@/components/GuideLayout';

const guide = ALL_GUIDES[4];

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
    q: 'Posso creare mappe concettuali e riassunti partendo dalle foto del libro di carta?',
    a: 'Sì. Basta scattare le foto delle pagine del libro con il telefono oppure caricare un file PDF nella stanza della materia. Socrate analizza tutte le pagine allegate e genera su richiesta il Riassunto Completo in PDF, la Mappa Concettuale/Mentale ad alto contrasto o l’Infografica illustrata.',
  },
  {
    q: 'I riassunti creati dall’AI saltano dettagli importanti del capitolo?',
    a: 'Questo è il difetto tipico dei riassuntini superficiali. Su Socrate il Riassunto Completo verifica esplicitamente tutte le pagine caricate e conserva definizioni, date, nomi chiave e formule del libro, così da offrire una base ordinata e fedele senza tagli arbitrari.',
  },
  {
    q: 'Le mappe create con l’AI sono utili anche per studenti con DSA o BES?',
    a: 'Sì. Le mappe sono progettate in formato orizzontale ad alto contrasto con parole chiave brevi e rami ben separati, pronte da stampare o consultare a schermo: riducono l’affaticamento visivo sui muri di testo e aiutano a rievocare i collegamenti durante le interrogazioni.',
  },
];

export default function MappeConcettualiRiassuntiPdfAiPage() {
  return (
    <GuideLayout guide={guide} faqs={FAQS}>
      <section className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Dal PDF o dalle foto del libro allo schema chiaro in pochi minuti
        </h2>
        <p>
          Una delle fatiche più grandi dello studio alle Medie e Superiori è trovarsi davanti a 15 o 20 pagine fitte di testo e non sapere da dove iniziare. Sempre più studenti e genitori cercano strumenti di <strong>intelligenza artificiale per fare riassunti da PDF</strong> e <strong>creare mappe concettuali online</strong>, soprattutto per organizzare lo studio prima di una verifica o supportare un percorso <strong>DSA/BES</strong>.
        </p>
        <p>
          Il segreto per far funzionare davvero questi strumenti non è sostituire lo studio con un “bignamino”, ma trasformare il capitolo del libro in una <strong>bussola visiva completa</strong> su cui ragionare, ripetere e mettersi alla prova.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          I 3 formati giusti e quando usare ciascuno
        </h2>

        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              1. Riassunto Completo in PDF (per capire e non perdere dettagli)
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Utile come prima lettura ordinata del capitolo. A differenza di un riassunto superficiale che taglia date o esempi, un Riassunto Completo ben fatto verifica la copertura di tutte le pagine caricate e organizza definizioni, formule e concetti chiave in sezioni pulite, pronte da stampare o studiare sul tablet.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              2. Mappa Concettuale e Mentale a raggiera (per collegare e ripetere)
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Una mappa efficace non deve contenere paragrafi lunghi: usa parole chiave brevi, colori ad alto contrasto e collegamenti gerarchici in una sola pagina orizzontale. È lo strumento ideale per ripetere ad alta voce in vista dell’interrogazione e per gli studenti con dislessia o difficoltà di memoria di lavoro.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              3. Infografica illustrata (per la memoria visiva)
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Perfetta per processi scientifici, linee del tempo storiche o confronti tra concetti: unisce sintesi visiva, date e schemi in un colpo d’occhio immediato da fissare nella memoria visiva.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Come evitare lo studio passivo: il passo decisivo dopo la mappa
        </h2>
        <p>
          Leggere soltanto un riassunto o guardare una mappa non basta per andare bene alla verifica. Il metodo più efficace in assoluto unisce <strong>materiali ordinati + studio attivo</strong>:
        </p>
        <ol className="list-decimal pl-5 space-y-2">
          <li>Carica le foto o il PDF del capitolo reale del tuo libro di scuola.</li>
          <li>Chiedi a Socrate il <strong>Riassunto Completo</strong> o la <strong>Mappa Concettuale/Mentale</strong> per avere subito chiara la struttura dell’argomento.</li>
          <li>Usa la <strong>chat guidata</strong> per chiarire i passaggi difficili senza farti dare risposte pronte.</li>
          <li>Fai una <strong>Verifica Simulata</strong> sullo stesso materiale (con domande chiuse e aperte) e completa il <strong>Mini-Test di Rivincita</strong> sugli eventuali errori: è lì che i concetti si fissano davvero.</li>
        </ol>
      </section>
    </GuideLayout>
  );
}
