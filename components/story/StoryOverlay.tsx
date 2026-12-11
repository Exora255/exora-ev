'use client';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { SHOTS, TOTAL, holdWindow, ramp } from '@/lib/shots';
import { story } from '@/lib/story';
import { state, useStore } from '@/lib/store';
import { logoRect, dimLabels } from '@/lib/screenRef';
import { PLATFORM } from '@/lib/plan';
import LogoMark from '../LogoMark';

const CHAPTERS = SHOTS.filter((s) => s.title);
const FADE = 0.32 / TOTAL;
const fmt = (m: number) => m.toFixed(2).replace('.', ',') + ' m';

export default function StoryOverlay() {
  const cards = useRef<(HTMLElement | null)[]>([]);
  const bar = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const reveal = useRef<HTMLDivElement>(null);
  const dimW = useRef<HTMLDivElement>(null), dimD = useRef<HTMLDivElement>(null);
  const entered = useStore('entered');

  useEffect(() => {
    const wins = CHAPTERS.map((s) => holdWindow(s.id));
    const planW = holdWindow('plan'), structW = holdWindow('structure');
    let current = -1;
    const tick = () => {
      const p = state.progress;
      wins.forEach((w, i) => {
        const el = cards.current[i]; if (!el) return;
        const inV = i === 0 ? 1 : ramp(p, w.start - FADE, w.start);
        const outV = w.end >= 0.999 ? 0 : ramp(p, w.end, w.end + FADE);
        const v = inV * (1 - outV);
        el.style.opacity = String(v);
        el.style.visibility = v < 0.01 ? 'hidden' : 'visible';
        el.style.setProperty('--v', String(v));
      });
      let idx = 0; wins.forEach((w, i) => { if (p >= w.start - FADE) idx = i; });
      if (idx !== current && counter.current) { current = idx; counter.current.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(CHAPTERS.length).padStart(2, '0')}`; }
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      if (hint.current) hint.current.style.opacity = String(1 - ramp(p, 0, 0.015));
      // dimension labels: with the plan, gone when the structure is up
      const dv = Math.min(story(p, state.auto).plan > 0.96 ? 1 : 0, 1) * (1 - ramp(p, structW.start, structW.start + FADE)) * ramp(p, 0.0, planW.start * 0.6 + 0.0001);
      for (const [el, l] of [[dimW.current, dimLabels.w], [dimD.current, dimLabels.d]] as const) {
        if (!el) continue;
        el.style.opacity = String(dv);
        el.style.transform = `translate(${l.x}px, ${l.y}px) translate(-50%, -50%)`;
      }
      // logo reveal, exactly over the stand seen from above
      const r = reveal.current;
      if (r && logoRect.ok) {
        const s = story(p).sky;
        r.style.opacity = String(s);
        r.style.visibility = s < 0.01 ? 'hidden' : 'visible';
        r.style.left = `${Math.min(logoRect.x0, logoRect.x1)}px`; r.style.top = `${Math.min(logoRect.y0, logoRect.y1)}px`;
        r.style.width = `${Math.abs(logoRect.x1 - logoRect.x0)}px`; r.style.height = `${Math.abs(logoRect.y1 - logoRect.y0)}px`;
        r.style.setProperty('--s', String(s));
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <div className="story-ui">
      <div className="reveal" ref={reveal}><LogoMark variant="outline" className="reveal-outline" /><LogoMark variant="brand" className="reveal-fill" /></div>
      <div className="dim mono" ref={dimW}>{fmt(PLATFORM.w)}</div>
      <div className="dim mono" ref={dimD}>{fmt(PLATFORM.d)} · {Math.round(PLATFORM.w * PLATFORM.d)} m²</div>

      {CHAPTERS.map((s, i) => (
        <article key={s.id} ref={(el) => { cards.current[i] = el; }} className={`card ${s.align}`}>
          <p className="mono kicker">{s.kicker}</p>
          {s.align === 'hero' ? <h1 dangerouslySetInnerHTML={{ __html: s.title! }} /> : <h2 dangerouslySetInnerHTML={{ __html: s.title! }} />}
          {s.text && <p className="text">{s.text}</p>}
        </article>
      ))}

      <div className={`hint ${entered ? 'in' : ''}`} ref={hint}><span className="mono">DÉFILER POUR CONSTRUIRE</span><i /></div>
      <div className={`story-foot ${entered ? 'in' : ''}`}>
        <span className="mono" ref={counter}>01 / {String(CHAPTERS.length).padStart(2, '0')}</span>
        <div className="track"><div className="fill" ref={bar} /></div>
        <span className="mono">STAND SIGNATURE · ÎLOT {Math.round(PLATFORM.w * PLATFORM.d)} M²</span>
      </div>
    </div>
  );
}
