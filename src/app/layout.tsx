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
  title: 'Socrate — Tutor AI per lo Studio | Medie, Superiori e DSA senza copiare',
  description:
    'Socrate è il tutor AI italiano con metodo socratico per scuola media e scuola superiore: aiuta tuo figlio a ragionare senza dare risposte pronte e trasforma le pagine del libro in Riassunti PDF, Mappe Mentali, Infografiche e Verifiche Miste con Controllo Genitori.',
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
    'tutor AI scuola media',
    'tutor AI scuola superiore',
    'Socrate tutor',
    'AI per studiare senza copiare',
    'mappe mentali da libro di testo',
    'riassunti PDF scuola media e superiore',
    'verifiche simulate AI',
    'mappe concettuali DSA BES',
    'strumenti compensativi DSA AI',
    'metodo socratico AI',
    'alternativa ChatGPT per studiare',
  ],
  openGraph: {
    title: 'Socrate — L’Intelligenza Artificiale per studiare, senza mai copiare i compiti',
    description:
      'Trasforma le foto del libro di scuola in Riassunti PDF, Mappe Mentali, Infografiche illustrate e Verifiche simulate con correzione AI e Pannello Genitori. 7 giorni gratis.',
    url: 'https://www.socratetutor.it',
    siteName: 'Socrate Tutor',
    locale: 'it_IT',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Socrate — Tutor AI per lo Studio (Medie, Superiori e DSA)',
    description:
      'Metodo socratico anti-copia, Riassunti PDF, Mappe Mentali e Infografiche dal libro di testo, Verifiche simulate e Pannello Genitori.',
  },
  icons: {
    icon: [
      { url: '/favicon.ico?v=socrate_owl', sizes: 'any' },
      { url: '/icon.png?v=socrate_owl', sizes: '64x64', type: 'image/png' },
      { url: '/icon.svg?v=socrate_owl', type: 'image/svg+xml' },
    ],
    shortcut: '/favicon.ico?v=socrate_owl',
    apple: [
      { url: '/apple-icon.png?v=socrate_owl', sizes: '180x180', type: 'image/png' },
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
