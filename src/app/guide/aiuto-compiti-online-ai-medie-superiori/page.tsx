import React from 'react';
import type { Metadata } from 'next';
import { ALL_GUIDES, GuideLayout, type GuideFaqItem } from '@/components/GuideLayout';

const guide = ALL_GUIDES[3];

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
    q: 'Un’app di aiuto compiti online con l’AI può sostituire le ripetizioni private?',
    a: 'Per lo studio quotidiano, i dubbi del pomeriggio, i riassunti, le mappe e le simulazioni prima delle verifiche, un tutor AI guidato copre gran parte del lavoro di ogni giorno a un costo molto più accessibile (9,90 € per 30 giorni contro 20-30 € per una singola ora di ripetizioni). Nei casi di lacune profonde o percorsi clinici DSA, resta comunque un ottimo affiancamento quotidiano accanto agli insegnanti o agli specialisti.',
  },
  {
    q: 'Come faccio a essere sicuro che mio figlio non usi l’app per copiare i compiti?',
    a: 'Su Socrate il blocco anti-copia è fisso lato server e non può essere spento dallo studente: anche se chiede il risultato finale di un esercizio di matematica o un tema già scritto, il tutor rifiuta di dargli la soluzione pronta e lo guida con domande graduali finché non ci arriva da solo.',
  },
  {
    q: 'Funziona sia per la Scuola Media che per la Scuola Superiore?',
    a: 'Sì. Quando crei il profilo del ragazzo dal Pannello Genitori scegli Scuola Media o Scuola Superiore: Socrate adatta il linguaggio, la profondità delle spiegazioni e il livello delle verifiche simulate, con stanze separate per tutte le materie (matematica, italiano, storia, scienze, inglese, fisica e materie personalizzabili).',
  },
];

export default function AiutoCompitiOnlineAiPage() {
  return (
    <GuideLayout guide={guide} faqs={FAQS}>
      <section className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Perché sempre più famiglie cercano un aiuto compiti online con l’AI
        </h2>
        <p>
          Tra lavoro, impegni quotidiani e più figli da seguire, riuscire a sedersi al tavolo tutto il pomeriggio per spiegare matematica, storia o inglese è spesso impossibile. Allo stesso tempo, le <strong>ripetizioni private</strong> costano facilmente 20–30 € all’ora e non sono disponibili la sera prima di un’interrogazione o quando nasce un dubbio improvviso su un esercizio.
        </p>
        <p>
          Per questo moltissimi genitori e ragazzi cercano online un’<strong>app per studiare alle Medie e Superiori</strong> basata sull’Intelligenza Artificiale. Il problema è scegliere uno strumento che faccia davvero imparare, invece di trasformarsi in una macchina per copiare i compiti.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          La differenza tra un’app che “fa i compiti” e un vero aiuto compiti online
        </h2>
        <p>
          Se uno studente fotografa un problema o copia una domanda su un chatbot generico, riceve subito la risposta completa in tre secondi. Il compito sembra finito, ma in classe davanti al foglio bianco emergono subito i buchi di preparazione.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60 space-y-2">
            <h3 className="text-sm font-extrabold text-rose-700 dark:text-rose-400">
              AI generiche (rischio copia-incolla)
            </h3>
            <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <li>Danno il risultato pronto al primo messaggio.</li>
              <li>Nessun blocco contro distrazioni, videogiochi o temi fuori scuola.</li>
              <li>Il genitore non vede cosa ha studiato il figlio né dove ha sbagliato.</li>
            </ul>
          </div>
          <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60 space-y-2">
            <h3 className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
              Aiuto compiti guidato (Socrate)
            </h3>
            <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <li>Guida passo dopo passo con domande mirate senza mai dare soluzioni pronte.</li>
              <li>Ambiente 100% dedicato alla scuola, diviso in stanze per materia.</li>
              <li>Pannello Genitori separato con statistiche, voti e trascrizioni complete.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Cosa può fare tuo figlio ogni pomeriggio in un’unica aula studio
        </h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Matematica, Fisica e materie scientifiche:</strong> carica la foto dell’esercizio o scrive il testo e viene accompagnato un passaggio algebrico alla volta, capendo il perché di ogni formula.
          </li>
          <li>
            <strong>Storia, Scienze, Geografia e materie orali:</strong> dalle foto o dal PDF del proprio libro crea <strong>Riassunti Completi</strong>, <strong>Mappe Concettuali e Mentali</strong> e <strong>Infografiche visive</strong> da cui iniziare a studiare e ripetere ad alta voce.
          </li>
          <li>
            <strong>Inglese e lingue straniere:</strong> ripassa grammatica, tempi verbali e comprensione del testo con esempi pratici e dialoghi guidati.
          </li>
          <li>
            <strong>Allenamento prima della verifica:</strong> svolge simulazioni miste (domande chiuse e aperte) con voto in decimi e <strong>Mini-Test di Rivincita</strong> concentrato solo sugli errori commessi.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Controllo sereno per i genitori, senza dover stare sempre dietro le spalle
        </h2>
        <p>
          Dal <strong>Pannello Genitori</strong> puoi controllare in pochi secondi dal telefono quali materie ha aperto tuo figlio, quanti messaggi e verifiche ha completato, la sua media voti e quali lacune ha già recuperato. È il modo più semplice per dargli autonomia vera mantenendo la tua supervisione.
        </p>
      </section>
    </GuideLayout>
  );
}
