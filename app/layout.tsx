import type { Metadata, Viewport } from 'next';
import { Instrument_Serif, Inter_Tight, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

// display serif: narrow, high contrast, with a true italic (free, close to the reference site's own typeface)
const serif = Instrument_Serif({ subsets: ['latin'], weight: ['400'], style: ['normal', 'italic'], variable: '--f-serif' });
const sans = Inter_Tight({ subsets: ['latin'], weight: ['400', '500'], variable: '--f-sans' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['500'], variable: '--f-mono' });

export const metadata: Metadata = {
  title: 'Exora — Pavillon d’exposition',
  description: 'Une visite cinématique en 3D d’un pavillon d’exposition : lumière, architecture, lounges et réunions.',
};
export const viewport: Viewport = { themeColor: '#0b0a0b' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`locked ${serif.variable} ${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
