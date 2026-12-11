'use client';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { setState, state, useStore } from '@/lib/store';
import { lenisRef } from '@/lib/lenis';
import { startSound, stopSound } from '@/lib/sound';
import LogoMark from './LogoMark';

const go = (id: string) => lenisRef.current?.scrollTo(`#${id}`, { duration: 2.2 });

export default function Header() {
  const entered = useStore('entered');
  const sound = useStore('sound');
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {          // solid header once the 3D story has scrolled away
    const tick = () => { const st = document.getElementById('story'); if (!st || !ref.current) return;
      ref.current.classList.toggle('solid', st.getBoundingClientRect().bottom < 90); };
    gsap.ticker.add(tick); return () => gsap.ticker.remove(tick);
  }, []);
  const toggleSound = () => { if (state.sound) stopSound(); else startSound(); setState({ sound: !state.sound }); };
  return (
    <header ref={ref} className={`hud ${entered ? 'in' : ''}`}>
      <button className="brand" onClick={() => lenisRef.current?.scrollTo(0, { duration: 3 })} aria-label="Exora Events — haut de page">
        <LogoMark variant="light" className="brand-mark" />
        <span>EXORA <b>EVENTS</b></span>
      </button>
      <nav>
        <button className="link" onClick={() => go('methode')}>MÉTHODE</button>
        <button className="link" onClick={() => go('projets')}>PROJETS</button>
        <button className="link" onClick={() => go('configurateur')}>CONFIGURATEUR</button>
        <button className="link" onClick={toggleSound}>{sound ? 'SON ●' : 'SON ○'}</button>
        <button className="pill" onClick={() => go('contact')}>Parlons de votre salon</button>
      </nav>
    </header>
  );
}
