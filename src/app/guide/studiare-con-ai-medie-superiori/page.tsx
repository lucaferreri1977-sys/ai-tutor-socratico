import React from 'react';
import type { Metadata } from 'next';
import { ALL_GUIDES, GuideLayout, type GuideFaqItem } from '@/components/GuideLayout';

const guide = ALL_GUIDES[1];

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
    q: 'Devo caricare l’intero libro di scuola su Socrate?',
    a: 'No! Basta fotografare o caricare in PDF solo le pagine del capitolo o dell’argomento che tuo figlio sta studiando in quel pomeriggio (anche una o poche pagine per volta). Può inoltre usare Socrate anche solo chattando, senza caricare alcun file.',
  },
  {
    q: 'Funziona per tutti gli indirizzi di Scuola Superiore?',
    a: 'Sì. Dal Pannello Genitori puoi scegliere il percorso (Scuola Media oppure Liceo Scientifico, Classico, Linguistico, Scienze Umane, Artistico, Istituto Tecnico o Professionale) e attivare o aggiungere liberamente tutte le materie del piano di studi di tuo figlio.',
  },
  {
    q: 'Come faccio a sapere se mio figlio sta davvero studiando o se si distrae?',
    a: 'Ogni materia ha una stanza separata e Socrate rifiuta conversazioni su videogiochi, social o svago, riportando sempre l’attenzione allo studio. Inoltre dal Pannello Genitori vedi le materie studiate, la media dei voti nelle verifiche simulate e la trascrizione completa delle chat.',
  },
];

export default function StudiareMedieSuperioriPage() {
  return (
    <GuideLayout guide={guide} faqs={FAQS}>
      <section className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Perché il vero libro di testo fa la differenza nello studio con l’AI
        </h2>
        <p>
          Uno dei limiti più grandi quando uno studente cerca spiegazioni online o usa una chat AI generica è la <strong>dispersione</strong>: i contenuti sono spesso troppo vaghi, usano una terminologia diversa da quella dell’insegnante oppure saltano date, formule e autori che invece sono sul capitolo da preparare per la verifica.
        </p>
        <p>
          Lavorare direttamente sulle <strong>pagine del libro scolastico</strong> — fotografate dal telefono o caricate in PDF — permette di restare fedeli al programma reale della classe, senza perdere tempo e senza inventare nozioni fuori tema.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Il metodo pomeridiano in 4 passi (Medie e Superiori)
        </h2>

        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              1. Chiarire i dubbi in chat con il metodo socratico
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Tuo figlio sceglie la stanza della materia (es. Matematica, Storia, Latino, Fisica o Inglese) e scrive il dubbio o l’esercizio su cui si è bloccato. Anche senza caricare nulla, Socrate dialoga con lui con domande guidate finché il concetto non diventa chiaro.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              2. Caricare le foto o il PDF delle pagine del capitolo
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Quando c’è un capitolo da studiare per un’interrogazione o una verifica, bastano le foto delle pagine del libro (o un PDF fino a 50 MB). Socrate legge ogni pagina caricata e mostra in modo trasparente la copertura completa (es. <em>«18 pagine su 18 analizzate»</em>).
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              3. Trasformare il capitolo in strumenti visivi pronti per il ripasso
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Dalle stesse pagine del libro lo studente può generare in un clic: <strong>Riassunti PDF A4</strong> ordinati e completi, <strong>Mappe Mentali</strong> a raggiera ad alto contrasto (perfette da stampare su un foglio A4 orizzontale) e <strong>Infografiche illustrate</strong> per fissare a colpo d’occhio date, cause-effetti e collegamenti.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              4. Mettersi alla prova con la Verifica Simulata e il ripasso degli errori
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Prima del giorno della verifica in classe, tuo figlio può simulare una prova mista (70% scelta multipla + 30% risposta aperta breve valutata sul significato) con suggerimenti guidati durante il test, voto finale in decimi e un <strong>mini-test di rivincita</strong> mirato solo sugli errori commessi.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Scuola Media vs Scuola Superiore: materie su misura e zero distrazioni
        </h2>
        <p>
          Alle <strong>scuole medie</strong> l’obiettivo principale è costruire un metodo di studio solido e l’autonomia pomeridiana su Italiano, Matematica, Storia, Geografia, Scienze e Lingue. Alle <strong>scuole superiori</strong> il carico cresce e cambia in base all’indirizzo: Fisica, Chimica, Latino, Filosofia, Economia, Informatica o materie tecniche.
        </p>
        <p>
          In Socrate ogni materia è una <strong>stanza isolata</strong>: se lo studente è nella stanza di Latino e chiede aiuto su un’equazione, Socrate lo invita gentilmente a spostarsi nella stanza di Matematica; se prova a parlare di videogiochi o svago, lo riporta subito allo studio. Dal <strong>Pannello Genitori</strong> puoi personalizzare in qualsiasi momento le materie attive per ciascun figlio.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Meno litigi sui compiti, più serenità in famiglia
        </h2>
        <p>
          Seguire i figli nei compiti dopo una giornata di lavoro spesso crea tensione in casa. Con un tutor socratico protetto, tuo figlio può provare a ragionare in autonomia senza paura di sbagliare davanti ai genitori, e tu puoi controllare in due minuti dal Pannello Genitori cosa ha studiato, quali verifiche ha svolto e quali argomenti hanno ancora bisogno di un piccolo rinforzo.
        </p>
      </section>
    </GuideLayout>
  );
}
