'use client';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useProgress } from '@react-three/drei';
import { setState } from '@/lib/store';
import Squeeze from './Squeeze';

/** Loading curtain: the brand and a counter while the model loads. It then lifts on the door of the hall,
 *  where the welcome card and the two "enter" buttons wait (see Overlay). */
export default function Intro() {
  const { progress, active } = useProgress();
  const [shown, setShown] = useState(0);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {        // smooth counter, never goes backwards
    const o = { v: shown };
    const tw = gsap.to(o, { v: progress, duration: 0.6, ease: 'power2.out', onUpdate: () => setShown((s) => Math.max(s, Math.round(o.v))) });
    return () => { tw.kill(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress]);

  useEffect(() => {
    if (!(progress >= 100 && !active)) return;
    const t = setTimeout(() => {
      const el = root.current; if (!el) return;
      gsap.timeline()
        .to(el.querySelectorAll('.intro-inner > *'), { y: -24, opacity: 0, stagger: 0.04, duration: 0.45, ease: 'power3.in' })
        .add(() => setState({ ready: true }), '-=0.1')
        .to(el, { opacity: 0, duration: 0.9, ease: 'power2.inOut' }, '-=0.15')
        .set(el, { display: 'none' });
    }, 200);
    return () => clearTimeout(t);
  }, [progress, active]);

  return (
    <div className="intro" ref={root}>
      <div className="intro-inner">
        <p className="mono">PAVILLON D’EXPOSITION · EXPÉRIENCE 3D</p>
        <Squeeze as="h1" className="intro-word on" html="Exora" self />
        <div className="intro-bar"><span style={{ transform: `scaleX(${shown / 100})` }} /></div>
        <p className="mono intro-pct">{String(shown).padStart(3, '0')}</p>
      </div>
    </div>
  );
}
