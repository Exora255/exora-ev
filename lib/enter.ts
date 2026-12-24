'use client';
import { holdWindow } from './shots';
import { setState, state } from './store';
import { lenisRef, tourEnd } from './lenis';
import { startSound } from './sound';

const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** The visitor chose sound or silence: unlock the scroll, then (after `delay` ms, while the welcome title settles)
 *  walk in to the first station on our own. */
export function enterTour(withSound: boolean, delay = 0) {
  if (withSound) startSound();
  setState({ entered: true, sound: withSound });
  document.documentElement.classList.remove('locked');
  const lenis = lenisRef.current; if (!lenis) return;
  lenis.start();
  setTimeout(() => {
    if (lenis.scroll > 4) return;     // the visitor already started scrolling on their own
    lenis.scrollTo(holdWindow('hall').start * tourEnd() + 2, { duration: 5.2, easing: inOut });
  }, delay);
}

/** From the 3D tour straight to a section of the 2D site: a short black veil hides the cut, then the page is there. */
export function jumpToSection(sel: string) {
  const t = document.querySelector<HTMLElement>(`.site-inner ${sel}`); const lenis = lenisRef.current;
  if (!t || !lenis) return;
  const veil = document.createElement('div');
  veil.className = 'veil';
  document.body.appendChild(veil);
  requestAnimationFrame(() => veil.classList.add('on'));
  setTimeout(() => {
    if (state.free) {     // free exploration locks the scroll: leaving the tour leaves it too
      setState({ free: false });
      document.documentElement.classList.remove('free');
      lenis.start();
    }
    lenis.scrollTo(tourEnd() + t.offsetTop, { immediate: true, force: true });
    setTimeout(() => { veil.classList.remove('on'); setTimeout(() => veil.remove(), 700); }, 350);
  }, 450);
}
