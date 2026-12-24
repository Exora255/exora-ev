'use client';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useProgress } from '@react-three/drei';
import { setState } from '@/lib/store';
import { enterTour } from '@/lib/enter';
import Squeeze from './Squeeze';

/** Loading curtain (light, quiet): the brand, a full-width progress line, then the sound choice.
 *  The scene finishes loading and warming up behind it; it lifts only once the visitor has chosen. */
export default function Intro() {
  const { progress, active } = useProgress();
  const [shown, setShown] = useState(0);
  const [done, setDone] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);

  useEffect(() => {        // smooth counter, never goes backwards
    const o = { v: shown };
    const tw = gsap.to(o, { v: progress, duration: 0.6, ease: 'power2.out', onUpdate: () => setShown((s) => Math.max(s, Math.round(o.v))) });
    return () => { tw.kill(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress]);

  useEffect(() => {
    if (!(progress >= 100 && !active)) return;
    const t = setTimeout(() => { setDone(true); setState({ ready: true }); }, 450);   // ready: shaders warm up behind the curtain
    return () => clearTimeout(t);
  }, [progress, active]);

  const choose = (withSound: boolean) => {
    const el = root.current; if (!el || leaving.current) return;
    leaving.current = true;
    enterTour(withSound, 1500);
    gsap.timeline()
      .to(el.querySelectorAll('.ld-center > *, .ld-choice > *'), { y: -18, opacity: 0, stagger: 0.05, duration: 0.5, ease: 'power3.in' })
      .to(el, { opacity: 0, duration: 1.1, ease: 'power2.inOut' }, '-=0.1')
      .set(el, { display: 'none' });
  };

  const pct = String(shown).padStart(3, '0');
  return (
    <div className={`ld ${done ? 'done' : ''}`} ref={root}>
      <div className="ld-glow" aria-hidden><i /><i /></div>

      <div className="ld-center">
        <Squeeze as="h1" className="ld-word on" html="Exora" self />
        <p className="mono ld-tag">Exhibition stands &amp; pavilions<br />designed, built and installed for you</p>
      </div>

      <div className="ld-choice" aria-hidden={!done}>
        <button className="ld-sound" onClick={() => choose(true)} tabIndex={done ? 0 : -1}>
          <svg viewBox="0 0 24 24" aria-hidden><path d="M4 9v6h4l5 4V5L8 9H4z" /><path className="w" d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>
          Enter with sound
        </button>
        <button className="ld-mute" onClick={() => choose(false)} tabIndex={done ? 0 : -1}>
          <svg viewBox="0 0 24 24" aria-hidden><path d="M4 9v6h4l5 4V5L8 9H4z" /><path className="w" d="M16.5 9.5l5 5m0-5l-5 5" /></svg>
          Enter without sound
        </button>
      </div>

      <div className="ld-foot" aria-live="polite">
        <div className="ld-line"><span style={{ transform: `scaleX(${shown / 100})` }} /></div>
        <div className="ld-labels mono">
          <span>3D experience</span><span className="opt">loading…</span><span className="opt">one</span><span className="opt">moment</span>
          <span className="ld-pct">{pct}%</span><span>of</span><span>100%</span>
        </div>
      </div>
    </div>
  );
}
