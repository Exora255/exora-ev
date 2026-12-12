'use client';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SHOTS, TOTAL, holdWindow, ramp } from '@/lib/shots';
import { setState, state, useStore } from '@/lib/store';
import { lenisRef } from '@/lib/lenis';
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
  const ready = useStore('ready');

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
        el.classList.toggle('on', v > 0.45 && (i > 0 || state.ready));     // the letters un-squeeze / squeeze out (see Squeeze); the welcome waits for the curtain
      });
      let idx = 0; wins.forEach((w, i) => { if (p >= w.start - FADE) idx = i; });
      if (idx !== current && counter.current) { current = idx; counter.current.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(CHAPTERS.length).padStart(2, '0')}`; }
      if (hint.current) hint.current.style.opacity = state.entered ? String(1 - ramp(p, 0, 0.02)) : '0';
    };
    gsap.ticker.add(tick);
    const st = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (self) => gsap.set(bar.current, { scaleX: self.progress }) });
    return () => { gsap.ticker.remove(tick); st.kill(); };
  }, []);

  /** the visitor pushes the door: unlock the scroll, then walk in to the first station on our own */
  const enter = (withSound: boolean) => {
    if (withSound) startSound();
    setState({ entered: true, sound: withSound });
    document.documentElement.classList.remove('locked');
    const lenis = lenisRef.current; if (!lenis) return;
    lenis.start();
    const max = document.documentElement.scrollHeight - innerHeight;
    lenis.scrollTo(holdWindow('hall').start * max + 2, { duration: 5.2, easing: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
  };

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
        <span className="brand">Exora</span>
        <nav>
          <button className="link" onClick={toggleSound}>{sound ? 'SON ●' : 'SON ○'}</button>
          <button className="link" onClick={toggleFree}>{free ? 'REVENIR AU PARCOURS' : 'EXPLORER LIBREMENT'}</button>
        </nav>
      </header>

      <div className="cards">
        {CHAPTERS.map((s, i) => (
          <article key={s.id} ref={(el) => { cards.current[i] = el; }} className={`card ${s.align} ${i === 0 ? 'hero' : ''} ${s.id === 'plan' ? 'final' : ''}`}>
            <p className="mono kicker"><span>{s.kicker}</span></p>
            <Squeeze as={i === 0 ? 'h1' : 'h2'} html={s.title!} />
            {s.text && <Squeeze as="p" className="text" html={s.text} unit="word" />}
            {i === 0 && !entered && (
              <div className={`cta ${ready ? 'in' : ''}`}>
                <button className="btn btn-gold" onClick={() => enter(true)}>Entrer avec le son</button>
                <button className="btn btn-ghost" onClick={() => enter(false)}>Entrer sans le son</button>
              </div>
            )}
            {s.id === 'plan' && (
              <div className="cta">
                <button className="btn btn-gold" onClick={toggleFree}>Explorer librement</button>
                <button className="btn btn-ghost" onClick={restart}>Revoir le parcours</button>
              </div>
            )}
          </article>
        ))}
      </div>

      <div className={`hint ${entered ? 'in' : ''}`} ref={hint}><span className="mono">DÉFILER</span><i /></div>

      <footer className={`hud-bottom ${entered ? 'in' : ''}`}>
        <span className="mono" ref={counter}>01 / {String(CHAPTERS.length).padStart(2, '0')}</span>
        <div className="track"><div className="fill" ref={bar} /></div>
        <span className="mono">64 × 56 M · HALL</span>
      </footer>

      {free && <p className="free-help mono">GLISSER POUR TOURNER · MOLETTE POUR ZOOMER · CLIC DROIT POUR DÉPLACER</p>}
    </>
  );
}
