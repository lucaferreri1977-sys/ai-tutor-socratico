import React from 'react';
import type { Metadata } from 'next';
import { CheckCircle2, XCircle } from 'lucide-react';
import { ALL_GUIDES, GuideLayout, type GuideFaqItem } from '@/components/GuideLayout';

const guide = ALL_GUIDES[0];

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
    q: 'Cos’è il metodo socratico spiegato in parole semplici?',
    a: 'È un modo di insegnare basato sulle domande guidate: invece di consegnare subito la soluzione pronta, il tutor aiuta lo studente a ragionare un micro-passaggio alla volta finché non arriva alla risposta con la propria testa.',
  },
  {
    q: 'Mio figlio può convincere Socrate a dargli comunque la risposta pronta?',
    a: 'No. A differenza delle chat AI generiche, su Socrate il blocco anti-copia è integrato nel sistema e non può essere disattivato dallo studente. Anche se insiste o chiede "dammi solo il risultato", Socrate resta fermo sul metodo guidato.',
  },
  {
    q: 'Il metodo socratico funziona anche se mio figlio non ha capito la spiegazione in classe?',
    a: 'Sì, anzi è proprio lì che dà il meglio: Socrate non fa salti logici. Parte dalle basi con esempi semplicissimi e si assicura che ogni piccolo passaggio sia chiaro prima di andare avanti.',
  },
];

export default function MetodoSocraticoAiPage() {
  return (
    <GuideLayout guide={guide} faqs={FAQS}>
      <section className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Il grande dubbio dei genitori: l’AI aiuta a studiare o fa copiare?
        </h2>
        <p>
          Sempre più ragazzi delle scuole medie e superiori usano l’Intelligenza Artificiale per i compiti del pomeriggio. Il problema non è la tecnologia in sé, ma <strong>come viene usata</strong>: se un ragazzo copia l’esercizio in una chat generica e ottiene il risultato svolto in due secondi, finisce i compiti in fretta ma arriva alla verifica in classe con veri buchi nell’apprendimento.
        </p>
        <p>
          Allo stesso tempo, vietare completamente l’AI è poco realistico: usata nel modo giusto, può essere il miglior tutor pomeridiano che uno studente abbia mai avuto. La chiave si chiama <strong>metodo socratico</strong>.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Cos’è il metodo socratico applicato all’Intelligenza Artificiale
        </h2>
        <p>
          Prende il nome dal filosofo greco Socrate, che insegnava facendo domande mirate invece di impartire lezioni passive. Applicato allo studio con l’AI significa una regola semplicissima: <strong>l’AI non sostituisce mai il ragionamento dello studente</strong>, ma lo accompagna passo dopo passo con piccoli indizi e verifiche di comprensione.
        </p>
        <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-3">
          <p className="text-xs font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Esempio reale in Matematica (senza salti logici)
          </p>
          <div className="space-y-2 text-xs sm:text-sm">
            <p>
              <strong className="text-sky-700 dark:text-sky-400">Studente:</strong> «Non ho capito le equazioni in classe… mi risolvi <code>3x + 5 = 20</code>?»
            </p>
            <p>
              <strong className="text-slate-900 dark:text-white">Socrate:</strong> «Partiamo dal ragionamento, senza salti: se ti chiedessi <em>quale numero sommato a 5 fa 20</em>, cosa risponderesti?»
            </p>
            <p>
              <strong className="text-sky-700 dark:text-sky-400">Studente:</strong> «15!»
            </p>
            <p>
              <strong className="text-slate-900 dark:text-white">Socrate:</strong> «Esatto! Quindi ora sai che <code>3x = 15</code>. Quale numero moltiplicato per 3 fa 15?»
            </p>
          </div>
        </div>
        <p>
          In pochi secondi lo studente non ha soltanto trovato <code>x = 5</code>: ha <strong>capito il meccanismo</strong> senza salti logici e saprà applicarlo da solo in classe il giorno della verifica.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Perché ChatGPT (anche in modalità Studio) non basta per un ragazzo
        </h2>
        <p>
          Molti genitori si chiedono: <em>«Non posso semplicemente dire a mio figlio di usare ChatGPT senza copiare?»</em>. Chi ha figli tra gli 11 e i 18 anni conosce la risposta: basta un clic per uscire dalla modalità guidata, aprire una nuova chat e farsi scrivere il tema o l’esercizio completo.
        </p>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800/70 text-slate-900 dark:text-white">
                <th className="p-3.5 font-extrabold">Caratteristica</th>
                <th className="p-3.5 font-extrabold">Chat AI generiche</th>
                <th className="p-3.5 font-extrabold text-sky-700 dark:text-sky-400">Socrate Tutor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              <tr>
                <td className="p-3.5 font-semibold text-slate-900 dark:text-white">Blocco anti-copia</td>
                <td className="p-3.5 text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                    Aggirabile in 1 clic aprendo una nuova chat
                  </span>
                </td>
                <td className="p-3.5 text-slate-800 dark:text-slate-200 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    Sempre attivo, non disattivabile dallo studente
                  </span>
                </td>
              </tr>
              <tr>
                <td className="p-3.5 font-semibold text-slate-900 dark:text-white">Focus 100% sullo studio</td>
                <td className="p-3.5 text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                    Parla di videogiochi, svago e qualsiasi tema
                  </span>
                </td>
                <td className="p-3.5 text-slate-800 dark:text-slate-200 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    Stanze dedicate per materia, zero distrazioni
                  </span>
                </td>
              </tr>
              <tr>
                <td className="p-3.5 font-semibold text-slate-900 dark:text-white">Verifiche con voto e recupero errori</td>
                <td className="p-3.5 text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                    Non strutturato su voto in decimi e ripasso mirato
                  </span>
                </td>
                <td className="p-3.5 text-slate-800 dark:text-slate-200 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    Verifiche miste con suggerimenti e mini-test di rivincita
                  </span>
                </td>
              </tr>
              <tr>
                <td className="p-3.5 font-semibold text-slate-900 dark:text-white">Controllo del genitore</td>
                <td className="p-3.5 text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                    Nessun pannello genitori separato
                  </span>
                </td>
                <td className="p-3.5 text-slate-800 dark:text-slate-200 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    Pannello Genitori con voti, materie e trascrizioni
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Dal dialogo al rinforzo sugli errori: imparare davvero prima della verifica
        </h2>
        <p>
          Capire una spiegazione è il primo passo, ma la memoria si consolida quando ci si mette alla prova. Per questo su Socrate il metodo socratico si completa con il <strong>rinforzo dell’apprendimento (learning reinforcement)</strong>:
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Suggerimenti mirati durante la verifica:</strong> se lo studente si blocca su una domanda, può chiedere un piccolo indizio guidato invece di tirare a indovinare.
          </li>
          <li>
            <strong>Valutazione sul ragionamento:</strong> nelle domande a risposta aperta non conta imparare a memoria le parole del libro, ma dimostrare di aver capito il concetto.
          </li>
          <li>
            <strong>Mini-test di rivincita sugli errori:</strong> alla fine della prova Socrate genera un breve ripasso mirato solo sulle domande sbagliate, trasformando ogni errore in un punto di forza.
          </li>
        </ul>
      </section>
    </GuideLayout>
  );
}
