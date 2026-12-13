'use client';
import { useEffect } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { lenisRef, tourEnd } from '@/lib/lenis';
import { state } from '@/lib/store';
import { holdWindow } from '@/lib/shots';

gsap.registerPlugin(ScrollTrigger);

/** Lenis drives the scroll, GSAP's ticker drives Lenis, ScrollTrigger stays in sync. */
export default function SmoothScroll() {
  useEffect(() => {
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    const lenis = new Lenis({ duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4), wheelMultiplier: 0.9, touchMultiplier: 1.4 });
    lenisRef.current = lenis;
    (window as unknown as { __exora: unknown }).__exora = { state, lenis, holdWindow, tourEnd };   // debug handle
    if (!state.entered) lenis.stop();
    lenis.on('scroll', (e: Lenis) => { state.progress = Math.min(1, Math.max(0, e.scroll / tourEnd())); ScrollTrigger.update(); });
    const raf = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(raf); lenis.destroy(); lenisRef.current = null; };
  }, []);
  return null;
}
