'use client';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { SHOTS, TOTAL, holdWindow, ramp } from '@/lib/shots';
import { setState, state, useStore } from '@/lib/store';
import { lenisRef } from '@/lib/lenis';
import { jumpToSection } from '@/lib/enter';
import { startSound, stopSound } from '@/lib/sound';
import Squeeze from './Squeeze';

const CHAPTERS = SHOTS.filter((s) => s.title);
const FADE = 0.35 / TOTAL;     // a third of a scroll "unit" to fade a card in or out

export default function Overlay() {
  const cards = useRef<(HTMLElement | null)[]>([]);
  const bar = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const free = useStore('free');
  const sound = useStore('sound');
  const entered = useStore('entered');

  useEffect(() => {
    const wins = CHAPTERS.map((s) => holdWindow(s.id));
    let current = -1;
    const tick = () => {
      const p = state.progress;
      wins.forEach((w, i) => {
        const el = cards.current[i]; if (!el) return;
        const v = ramp(p, w.start - FADE, w.start) * (1 - (w.end >= 1 ? 0 : ramp(p, w.end, w.end + FADE)));
        el.style.opacity = String(v);
        el.style.visibility = v < 0.01 ? 'hidden' : 'visible';
        el.style.setProperty('--v', String(v));
        el.classList.toggle('on', v > 0.45 && (i > 0 || state.entered));   // the letters un-squeeze / squeeze out (see Squeeze); the welcome waits for the sound choice
      });
      let idx = 0; wins.forEach((w, i) => { if (p >= w.start - FADE) idx = i; });
      if (idx !== current && counter.current) { current = idx; counter.current.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(CHAPTERS.length).padStart(2, '0')}`; }
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      if (hint.current) hint.current.style.opacity = state.entered ? String(1 - ramp(p, 0, 0.02)) : '0';
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); };
  }, []);

  const toggleFree = () => {
    const f = !state.free;
    setState({ free: f });
    document.documentElement.classList.toggle('free', f);
    if (f) lenisRef.current?.stop(); else lenisRef.current?.start();
  };
  const toggleSound = () => { if (state.sound) stopSound(); else startSound(); setState({ sound: !state.sound }); };
  const restart = () => lenisRef.current?.scrollTo(0, { duration: 4 });

  return (
    <>
      <header className={`hud ${entered ? 'in' : ''}`}>
        <img className="brand" src="/site/exora-mark.webp?v=1" alt="Exora Events" width={196} height={168} />
        <button className={`hud-ico ${free ? 'on' : ''}`} onClick={toggleFree} aria-pressed={free} aria-label={free ? 'Back to the tour' : 'Explore freely'} data-tip={free ? 'Back to the tour' : 'Explore freely'}>
          <svg viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="2.2" /><ellipse cx="12" cy="12" rx="9.5" ry="4" /><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(60 12 12)" /><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(120 12 12)" /></svg>
        </button>
        <button className={`hud-ico snd ${sound ? 'on' : ''}`} onClick={toggleSound} aria-pressed={sound} aria-label={sound ? 'Turn the sound off' : 'Turn the sound on'} data-tip={sound ? 'Turn the sound off' : 'Turn the sound on'}>
          <svg viewBox="0 0 24 24" aria-hidden><path className="spk" d="M3.5 9.2v5.6h3.8l4.7 3.9V5.3L7.3 9.2H3.5z" />
            {sound ? <g className="bars"><path d="M15.5 9.5v5" /><path d="M18.2 7.5v9" /><path d="M20.9 10v4" /></g> : <path d="M16 9.5l5 5m0-5l-5 5" />}
          </svg>
        </button>
        <button className="hud-skip" onClick={() => jumpToSection('.s-intro')} aria-label="Skip the 3D and go to the website">
          Skip the 3D
          <svg viewBox="0 0 24 24" aria-hidden><path d="M5 5.5l6.5 6.5L5 18.5M12 5.5l6.5 6.5-6.5 6.5" /></svg>
        </button>
        <button className="hud-talk" onClick={() => setState({ chat: true })}>Let’s talk <span aria-hidden>↳</span></button>
      </header>

      <div className="cards">
        {CHAPTERS.map((s, i) => (
          <article key={s.id} ref={(el) => { cards.current[i] = el; }} className={`card ${s.align} ${i === 0 ? 'hero' : ''} ${s.id === 'plan' ? 'final' : ''}`}>
            <p className="mono kicker"><span>{s.kicker}</span></p>
            <Squeeze as={i === 0 ? 'h1' : 'h2'} html={s.title!} />
            {s.text && <Squeeze as="p" className="text" html={s.text} unit="word" />}
            {s.id === 'plan' && (
              <div className="cta">
                <button className="btn btn-gold" onClick={toggleFree}>Explore freely</button>
                <button className="btn btn-ghost" onClick={restart}>Replay the tour</button>
              </div>
            )}
          </article>
        ))}
      </div>

      <div className={`hint ${entered ? 'in' : ''}`} ref={hint}><span className="mono">SCROLL</span><i /></div>

      <footer className={`hud-bottom ${entered ? 'in' : ''}`}>
        <span className="mono" ref={counter}>01 / {String(CHAPTERS.length).padStart(2, '0')}</span>
        <div className="track"><div className="fill" ref={bar} /></div>
        <span className="mono">64 × 56 M · HALL</span>
      </footer>

      {free && <p className="free-help mono">DRAG TO TURN · SCROLL TO ZOOM · RIGHT-CLICK TO MOVE</p>}
    </>
  );
}
