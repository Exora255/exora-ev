'use client';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useProgress } from '@react-three/drei';
import { setState } from '@/lib/store';
import { lenisRef } from '@/lib/lenis';
import { startSound } from '@/lib/sound';
import Squeeze from './Squeeze';

/** Loading + entry gate (like an exhibition door): progress counter, then "avec / sans son". */
export default function Intro() {
  const { progress, active } = useProgress();
  const [shown, setShown] = useState(0);
  const [ready, setReady] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {        // smooth counter, never goes backwards
    const o = { v: shown };
    const tw = gsap.to(o, { v: progress, duration: 0.6, ease: 'power2.out', onUpdate: () => setShown((s) => Math.max(s, Math.round(o.v))) });
    return () => { tw.kill(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress]);

  useEffect(() => {
    if (progress >= 100 && !active) { const t = setTimeout(() => setReady(true), 700); return () => clearTimeout(t); }
  }, [progress, active]);

  const enter = (sound: boolean) => {
    if (sound) startSound();
    setState({ entered: true, sound });
    document.documentElement.classList.remove('locked');
    gsap.timeline()
      .to(root.current!.querySelectorAll('.intro-inner > *'), { y: -30, opacity: 0, stagger: 0.06, duration: 0.6, ease: 'power3.in' })
      .to(root.current, { opacity: 0, duration: 1.2, ease: 'power2.inOut' }, '-=0.2')
      .set(root.current, { display: 'none' })
      .add(() => lenisRef.current?.start());
  };

  return (
    <div className="intro" ref={root}>
      <div className="intro-inner">
        <p className="mono">PAVILLON D’EXPOSITION · EXPÉRIENCE 3D</p>
        <Squeeze as="h1" className="intro-word on" html="Exora" self />
        <div className="intro-bar"><span style={{ transform: `scaleX(${shown / 100})` }} /></div>
        {!ready ? (
          <p className="mono intro-pct">{String(shown).padStart(3, '0')}</p>
        ) : (
          <div className="intro-actions">
            <button className="btn btn-gold" onClick={() => enter(true)}>Entrer avec le son</button>
            <button className="btn btn-ghost" onClick={() => enter(false)}>Entrer sans son</button>
          </div>
        )}
        <p className="mono intro-note">Casque conseillé · Faites défiler pour avancer</p>
      </div>
    </div>
  );
}
