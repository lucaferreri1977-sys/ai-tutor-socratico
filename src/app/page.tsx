import React from 'react';
import { LandingPage } from '@/components/LandingPage';

export default function HomePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': 'https://www.socratetutor.it/#organization',
        name: 'Socrate Tutor',
        url: 'https://www.socratetutor.it',
        email: 'info@socratetutor.it',
        logo: 'https://www.socratetutor.it/icon.png',
        description:
          'Piattaforma italiana di tutoraggio scolastico con Intelligenza Artificiale e metodo socratico anti-copia per Scuola Media, Scuola Superiore e supporto allo studio DSA/BES.',
      },
      {
        '@type': 'WebSite',
        '@id': 'https://www.socratetutor.it/#website',
        url: 'https://www.socratetutor.it',
        name: 'Socrate: Tutor AI per lo Studio',
        inLanguage: 'it-IT',
        publisher: { '@id': 'https://www.socratetutor.it/#organization' },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': 'https://www.socratetutor.it/#app',
        name: 'Socrate: Tutor AI per lo Studio',
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web, iOS, Android',
        url: 'https://www.socratetutor.it',
        inLanguage: 'it-IT',
        publisher: { '@id': 'https://www.socratetutor.it/#organization' },
        audience: {
          '@type': 'EducationalAudience',
          educationalRole: 'student',
          audienceType: 'Studenti di Scuola Media, Scuola Superiore e ragazzi con DSA/BES (11-18 anni) e loro genitori',
        },
        description:
          'Tutor AI italiano con metodo socratico non disattivabile per scuola media e scuola superiore: guida lo studente passo dopo passo senza dare risposte pronte e trasforma foto o PDF del libro di testo in Riassunti PDF completi, Mappe Mentali a raggiera, Infografiche illustrate e Verifiche Miste con Pannello Genitori.',
        featureList: [
          'Blocco anti-copia lato server non disattivabile (Metodo Socratico)',
          'Riassunti PDF completi dal vero libro di testo con verifica copertura pagine',
          'Mappe Mentali vettoriali ad alto contrasto pronte da stampare (ideali anche per DSA/BES)',
          'Infografiche illustrate stile poster per lo studio',
          'Verifiche simulate miste (70% scelta multipla + 30% aperte) con voto in decimi e Mini-Test di Rivincita',
          'Stanze isolate per ogni materia di Scuola Media e Scuola Superiore con blocco anti-distrazione',
          'Pannello Genitori separato con statistiche, trascrizioni e gestione materie',
        ],
        offers: {
          '@type': 'Offer',
          price: '9.90',
          priceCurrency: 'EUR',
          description: '7 giorni di prova gratuita senza impegno e senza rinnovo automatico, poi 9,90 €/mese per 1 studente (IVA inclusa).',
          availability: 'https://schema.org/InStock',
          url: 'https://www.socratetutor.it/#lista-attesa',
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Socrate fa i compiti al posto dello studente?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'No. Socrate applica il metodo socratico fisso lato server: non fornisce mai soluzioni pronte o temi svolti, ma guida lo studente passo dopo passo senza salti logici finché non arriva al risultato con la propria testa.',
            },
          },
          {
            '@type': 'Question',
            name: 'Che differenza c’è tra Socrate, ChatGPT modalità Studio e NotebookLM?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Su ChatGPT un ragazzo può disattivare la modalità Studio in un clic e NotebookLM fornisce subito le risposte pronte. Socrate ha il blocco anti-copia non disattivabile, il Pannello Genitori con accesso riservato, le Verifiche Miste col voto in decimi e Mini-Test di Rivincita, e stanze scolastiche anti-distrazione per Medie e Superiori.',
            },
          },
          {
            '@type': 'Question',
            name: 'Mio figlio può usare Socrate per chiacchierare di videogiochi, social o argomenti non scolastici?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'No. Socrate è un’aula studio protetta e dedicata al 100% alla scuola, non una chat ludica: rifiuta automaticamente qualsiasi divagazione su videogiochi, social, serie TV o chiacchiere personali e riporta subito lo studente sui compiti.',
            },
          },
          {
            '@type': 'Question',
            name: 'Socrate funziona con i libri di testo scolastici cartacei?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Sì, consente di caricare foto delle pagine o PDF fino a 50 MB per generare riassunti PDF completi con verifica di copertura pagine, mappe mentali vettoriali, infografiche e verifiche simulate basate esattamente sul libro dello studente.',
            },
          },
          {
            '@type': 'Question',
            name: 'È adatto anche per studenti con DSA o BES?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Sì, è uno strumento compensativo di metodo di studio ideale per ragazzi di Medie e Superiori con DSA o BES: trasforma capitoli lunghi in mappe mentali a raggiera ad alto contrasto, infografiche visive e riassunti ordinati per parole chiave, guidando lo studente un passo alla volta senza ansia.',
            },
          },
          {
            '@type': 'Question',
            name: 'Quanto costa Socrate dopo i 7 giorni di prova gratuita?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'La prova dura 7 giorni gratuiti senza impegno e senza rinnovo automatico. Successivamente l’abbonamento costa 9,90 € per 30 giorni (IVA inclusa) per 1 studente, con accesso illimitato a tutte le materie, materiali PDF e Pannello Genitori, senza alcun rinnovo automatico.',
            },
          },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LandingPage />
    </>
  );
}
