'use client';
import { useEffect } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { lenisRef } from '@/lib/lenis';
import { state } from '@/lib/store';

gsap.registerPlugin(ScrollTrigger);

/** Lenis drives the page; story progress is measured on the #story section each frame. */
export default function SmoothScroll() {
  useEffect(() => {
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    const lenis = new Lenis({ duration: 1.5, easing: (t) => 1 - Math.pow(1 - t, 4), wheelMultiplier: 0.85, touchMultiplier: 1.4 });
    lenisRef.current = lenis;
    (window as unknown as { __exora: unknown }).__exora = { state, lenis };
    if (!state.entered) lenis.stop();
    lenis.on('scroll', () => ScrollTrigger.update());
    const story = () => document.getElementById('story');
    const raf = (t: number) => {
      lenis.raf(t * 1000);
      const el = story();
      if (el) {
        const r = el.getBoundingClientRect();
        state.progress = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
      }
    };
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(raf); lenis.destroy(); lenisRef.current = null; };
  }, []);
  return null;
}
