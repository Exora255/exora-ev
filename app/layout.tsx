import type { Metadata, Viewport } from 'next';
import { Archivo, Instrument_Serif, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const display = Archivo({ subsets: ['latin'], weight: ['400', '500', '700', '800', '900'], variable: '--f-display' });
const serif = Instrument_Serif({ subsets: ['latin'], weight: ['400'], style: ['normal', 'italic'], variable: '--f-serif' });
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--f-mono' });

export const metadata: Metadata = {
  title: 'Exora Events — Elevate your exhibition',
  description: 'Conception, fabrication et montage de stands d’exposition. Découvrez comment un logo devient architecture.',
};
export const viewport: Viewport = { themeColor: '#070b16' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`locked ${display.variable} ${serif.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
