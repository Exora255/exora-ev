import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

// Self-hosted fonts (originally Instrument Serif, Inter Tight, IBM Plex Mono from Google Fonts)
// Avoids build-time Google Fonts network/loader failures in CI (e.g. Cloudflare builds)
const serif = localFont({
  src: [
    { path: './fonts/instrument-serif-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/instrument-serif-italic.woff2', weight: '400', style: 'italic' },
  ],
  variable: '--f-serif',
  display: 'swap',
});
const sans = localFont({
  src: './fonts/inter-tight.woff2',
  weight: '400 500',
  style: 'normal',
  variable: '--f-sans',
  display: 'swap',
});
const mono = localFont({
  src: './fonts/ibm-plex-mono-500.woff2',
  weight: '500',
  style: 'normal',
  variable: '--f-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Exora Events — Exhibition stands and pavilions',
  description: 'Exora Events designs, builds and installs custom exhibition stands and pavilions. Walk through a trade show in 3D, then see how we work.',
};
export const viewport: Viewport = { themeColor: '#0b0a0b' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`locked ${serif.variable} ${sans.variable} ${mono.variable}`}>
      <head>
        <link rel="preload" href="/models/exora.glb?v=24" as="fetch" crossOrigin="anonymous" />
        <link rel="preload" href="/draco/draco_decoder.wasm" as="fetch" crossOrigin="anonymous" />
        <link rel="preload" href="/draco/draco_wasm_wrapper.js" as="script" />
        <link rel="preload" href="/lightmaps/low/entrance.webp?v=6" as="image" />
      </head>
      <body>{children}</body>
    </html>
  );
}
