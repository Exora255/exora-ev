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
      <head>
        <link rel="preload" href="/models/exora.glb?v=21" as="fetch" crossOrigin="anonymous" />
        <link rel="preload" href="/draco/draco_decoder.wasm" as="fetch" crossOrigin="anonymous" />
        <link rel="preload" href="/draco/draco_wasm_wrapper.js" as="script" />
        <link rel="preload" href="/lightmaps/low/entrance.webp?v=6" as="image" />
      </head>
      <body>{children}</body>
    </html>
  );
}
