import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import 'katex/dist/katex.min.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://www.socratetutor.it'),
  title: 'Socrate: Aiuto Compiti Online e Tutor AI per Medie, Superiori e DSA',
  description:
    'Aiuto compiti online e tutor AI italiano per scuole medie, superiori e DSA/BES: guida tuo figlio passo dopo passo senza copiare e crea riassunti da PDF, mappe concettuali e mentali, infografiche e verifiche con Pannello Genitori.',
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
    },
  },
  keywords: [
    'aiuto compiti online',
    'aiuto compiti e ripetizioni',
    'app per studiare alle medie',
    'app per studiare ai',
    'intelligenza artificiale per studiare e fare riassunti',
    'riassunti da pdf ai',
    'mappe concettuali ai',
    'mappe concettuali per dsa',
    'mappe mentali da libro di testo',
    'tutor AI scuola media',
    'tutor AI scuola superiore',
    'AI per studiare senza copiare',
    'verifiche simulate AI',
    'strumenti compensativi DSA BES AI',
    'metodo socratico AI',
    'Socrate tutor',
  ],
  openGraph: {
    title: 'Socrate: Aiuto Compiti Online e Tutor AI per Medie, Superiori e DSA',
    description:
      'Aiuto compiti guidato senza risposte pronte: trasforma foto e PDF del libro di scuola in Riassunti Completi, Mappe Concettuali e Mentali, Infografiche e Verifiche simulate con Pannello Genitori. 7 giorni gratis senza impegno.',
    url: 'https://www.socratetutor.it',
    siteName: 'Socrate Tutor',
    locale: 'it_IT',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Socrate: Aiuto Compiti Online e Tutor AI (Medie, Superiori e DSA)',
    description:
      'Aiuto compiti anti-copia, Riassunti da PDF, Mappe Concettuali e Mentali dal libro di testo, Verifiche simulate e Pannello Genitori.',
  },
  icons: {
    icon: [
      { url: '/favicon.ico?v=socrate_v2', sizes: 'any' },
      { url: '/icon.png?v=socrate_v2', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: '/favicon.ico?v=socrate_v2',
    apple: [
      { url: '/apple-icon.png?v=socrate_v2', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="it"
      className={`${geistSans.variable} ${geistMono.variable} min-h-[100dvh] antialiased scroll-smooth`}
    >
      <body className="min-h-[100dvh] flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans">
        {children}
      </body>
    </html>
  );
}
