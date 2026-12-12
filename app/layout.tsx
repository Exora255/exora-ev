import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Manrope, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const serif = Cormorant_Garamond({ subsets: ['latin'], weight: ['300', '400', '500'], style: ['normal', 'italic'], variable: '--f-serif' });
const sans = Manrope({ subsets: ['latin'], weight: ['300', '400', '500'], variable: '--f-sans' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400'], variable: '--f-mono' });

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
