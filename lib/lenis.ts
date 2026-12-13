'use client';
import type Lenis from 'lenis';
/** the single Lenis instance (created by <SmoothScroll/>) so the intro / buttons can start, stop and scroll it */
/** scroll length of the 3D tour (the 2D site follows it): progress 1 = the camera is inside the laptop screen */
export function tourEnd() {
  const s = document.querySelector<HTMLElement>('.scroller');
  return Math.max(1, (s ? s.offsetHeight : innerHeight) - innerHeight);
}
export const lenisRef: { current: Lenis | null } = { current: null };
