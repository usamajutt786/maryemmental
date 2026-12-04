import type { Metadata } from 'next';
import { Fraunces, Manrope, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-fraunces',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'KonzeptWerk — Ausschreibungs- & Konzeptplattform',
  description:
    'Eigenständige B2B-SaaS-Plattform für den deutschen Mittelstand zur Analyse öffentlicher Ausschreibungen, Pflege geprüfter Konzeptbibliotheken und Erstellung nachweisgestützter Vergabekonzepte.',
  openGraph: {
    title: 'KonzeptWerk — Ausschreibungs- & Konzeptplattform',
    description:
      'Öffentliche Ausschreibungen strukturiert analysieren, nachweisgestützte Konzepte erstellen und im Vier-Augen-Prinzip freigeben.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KonzeptWerk — Ausschreibungs- & Konzeptplattform',
    description:
      'Öffentliche Ausschreibungen strukturiert analysieren, nachweisgestützte Konzepte erstellen und im Vier-Augen-Prinzip freigeben.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="de"
      className={`${fraunces.variable} ${manrope.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body
        className="min-h-screen bg-[#F7F5FA] text-[#191224] dark:bg-[#100B19] dark:text-[#F4F1FA] antialiased selection:bg-[#D4A843]/30"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
