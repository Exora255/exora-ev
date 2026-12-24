'use client';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import gsap from 'gsap';
import { state } from '@/lib/store';
import { pavilion } from '@/lib/pavilion-parts';
import { INTRO } from '@/lib/site-content';
import type { Viewer } from '@/lib/stand-viewer';
import './opening.css';

/** First section of the 2D site, a black stage: the title on the left; beside it, never over it, the stand of the 3D tour,
 *  complete and lit, turning slowly (lib/stand-viewer.ts). It is also what the laptop shows while the camera dives into
 *  its screen. A still picture of the same view stands in until the live stand is ready, and stays without WebGL. */
const POSTER = '/site/intro/stand.webp?v=4';
const WARM = 0.45;                         // tour progress at which the stand is prepared, long before the laptop

export default function Opening({ onContact, onStory }: { onContact: () => void; onStory: () => void }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<Viewer | null>(null);
  const [live, setLive] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const sec = root.current!, cv = canvas.current!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let asked = false, gone = false;
    const build = async () => {
      try {
        const { createStand } = await import('@/lib/stand-viewer');
        if (gone || !pavilion.parts) return;
        const v = await createStand(cv, pavilion.parts, {
          still, gone: () => gone, onReady: () => setLive(true), onDrag: () => setTouched(true), onLost: () => setLive(false),
        });
        if (gone) v.dispose(); else viewer.current = v;
      } catch (e) { console.warn('exora: stand viewer unavailable, still picture kept', e); }
    };
    const tick = () => {
      if (!asked && pavilion.parts && !state.webglFailed && !state.free && (state.site || state.progress > WARM)) { asked = true; void build(); }
      const r = sec.getBoundingClientRect(), H = innerHeight;
      const seen = state.site && !state.free && !document.hidden && r.bottom > 0 && r.top < H;
      viewer.current?.play(seen);
      if (!seen) {
        // back in the tour: the laptop must show the page in place, not scrolled away
        if (!state.site && sec.style.getPropertyValue('--away') !== '0') { sec.style.setProperty('--away', '0'); viewer.current?.leave(0); }
        return;
      }
      const p = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height)));
      viewer.current?.leave(p);
      sec.style.setProperty('--away', p.toFixed(4));
    };
    gsap.ticker.add(tick);
    return () => { gone = true; gsap.ticker.remove(tick); viewer.current?.dispose(); viewer.current = null; };
  }, []);

  const keys = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!d || !viewer.current) return;
    e.preventDefault(); viewer.current.turn(d * 0.16); setTouched(true);
  };

  return (
    <section className="s-intro" ref={root} data-live={live}>
      <div className="in-top">
        <nav className="s-nav">
          <img className="brand" src="/site/exora-mark.webp?v=1" alt="Exora Events" width={196} height={168} />
          <button className="btn btn-pill" onClick={onContact}>Let’s talk <span>↳</span></button>
        </nav>
      </div>

      <div className="in-head" lang={INTRO.lang}>
        <h1 className="in-h">
          <span className="in-line">{INTRO.lines.map((l) => <span key={l}>{l} </span>)}</span>
          <span className="in-word"><span>{INTRO.word}</span></span>
        </h1>
      </div>

      <div className="in-stage">
        <canvas ref={canvas} />
      </div>
      <div className="in-stand" tabIndex={live ? 0 : -1} role="img" aria-label={INTRO.alt} onKeyDown={keys} lang={INTRO.lang}>
        <img className="in-poster" src={POSTER} alt="" width={1434} height={1000} decoding="async" draggable={false} />
      </div>

      <div className="in-copy" lang={INTRO.lang}>
        <p className="in-lead">{INTRO.text}</p>
        <button className="in-cta" onClick={onStory}><span>{INTRO.cta}</span><i aria-hidden="true">↓</i></button>
      </div>
      <p className={`in-hint ${touched ? 'used' : ''}`} aria-hidden="true">
        <svg viewBox="0 0 44 16"><path d="M8 3L3 8l5 5M36 3l5 5-5 5M3.5 8h13M27.500 8h13" /><circle cx="22" cy="8" r="2.600" /></svg>
        {INTRO.hint}
      </p>
    </section>
  );
}
