'use client';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useProgress } from '@react-three/drei';
import { setState, state } from '@/lib/store';
import { lenisRef } from '@/lib/lenis';
import { startSound } from '@/lib/sound';
import LogoMark from './LogoMark';

/** Loader: the mark draws itself in gold, then fills; entry with or without sound. */
export default function Intro() {
  const { progress, active } = useProgress();
  const [shown, setShown] = useState(0);
  const [ready, setReady] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const o = { v: shown };
    const tw = gsap.to(o, { v: progress, duration: 0.6, ease: 'power2.out', onUpdate: () => setShown((s) => Math.max(s, Math.round(o.v))) });
    return () => { tw.kill(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress]);
  useEffect(() => {
    if (progress >= 100 && !active) { const t = setTimeout(() => setReady(true), 600); return () => clearTimeout(t); }
  }, [progress, active]);

  const enter = (sound: boolean) => {
    if (sound) startSound();
    setState({ entered: true, sound });
    document.documentElement.classList.remove('locked');
    const auto = { v: 0 };
    gsap.timeline()
      .to(root.current!.querySelectorAll('.intro-anim'), { y: -24, opacity: 0, stagger: 0.05, duration: 0.55, ease: 'power3.in' })
      .to(root.current, { opacity: 0, duration: 1.1, ease: 'power2.inOut' }, '-=0.15')
      .set(root.current, { display: 'none' })
      .add(() => lenisRef.current?.start())
      .to(auto, { v: 0.42, duration: 4.5, ease: 'power2.inOut', onUpdate: () => { state.auto = auto.v; } }, '-=0.9');
  };

  return (
    <div className={`intro ${ready ? 'is-ready' : ''}`} ref={root} style={{ ['--p' as string]: shown / 100 }}>
      <div className="intro-grid" />
      <div className="intro-inner">
        <LogoMark variant="light" className="intro-mark intro-anim" />
        <p className="intro-word intro-anim">EXORA <b>EVENTS</b></p>
        <p className="mono intro-tag intro-anim">ELEVATE YOUR EXHIBITION</p>
        <div className="intro-foot intro-anim">
          {!ready ? (
            <p className="mono intro-pct">CHARGEMENT DE L’EXPÉRIENCE — {String(shown).padStart(3, '0')}%</p>
          ) : (
            <div className="intro-actions">
              <button className="btn btn-gold" onClick={() => enter(true)}>Entrer avec le son</button>
              <button className="btn btn-ghost" onClick={() => enter(false)}>Entrer sans son</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
