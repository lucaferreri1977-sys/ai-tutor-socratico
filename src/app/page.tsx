import React from 'react';
import { LandingPage } from '@/components/LandingPage';

export default function HomePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: 'Socrate — Tutor AI per lo Studio',
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web, iOS, Android',
        url: 'https://socratetutor.it',
        inLanguage: 'it',
        description:
          'Tutor AI italiano con metodo socratico per studenti di scuola media e superiore: guida allo studio senza fornire risposte pronte, genera Riassunti PDF, Mappe Mentali a raggiera, Infografiche illustrate e Verifiche Miste dal libro di testo con Pannello Genitori.',
        offers: {
          '@type': 'Offer',
          price: '9.90',
          priceCurrency: 'EUR',
          availability: 'https://schema.org/PreOrder',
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
              text: 'No. Socrate applica il metodo socratico fisso lato server: non fornisce mai soluzioni pronte o temi svolti, ma guida lo studente passo dopo passo a ragionare fino al risultato.',
            },
          },
          {
            '@type': 'Question',
            name: 'Che differenza c’è tra Socrate, ChatGPT modalità Studio e NotebookLM?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Su ChatGPT un ragazzo può disattivare la modalità Studio in un clic e NotebookLM fornisce subito le risposte pronte. Socrate ha il blocco anti-copia non disattivabile, il Pannello Genitori con accesso riservato, le Verifiche Miste col voto in decimi e Mini-Test di Rivincita, e stanze scolastiche anti-distrazione.',
            },
          },
          {
            '@type': 'Question',
            name: 'Socrate funziona con i libri di testo scolastici cartacei?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Sì, consente di caricare foto delle pagine o PDF fino a 50 MB per generare riassunti PDF completi, mappe mentali vettoriali, infografiche e verifiche simulate basate esattamente sul libro dello studente.',
            },
          },
          {
            '@type': 'Question',
            name: 'È adatto anche per studenti con DSA o BES?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Sì, crea automaticamente mappe mentali a raggiera ad alto contrasto, infografiche visive e schemi strutturati pronti da stampare in PDF.',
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
