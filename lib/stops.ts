import { lenisRef } from './lenis';

/** A section that stays in place while the scroll walks from stop to stop (the steps of the method). When the hand leaves
 *  the wheel between two stops, the page finishes the movement by itself, in the direction it was going: one notch is
 *  enough. Only the visitor's own scroll is finished: a button that travels through the section is left alone.
 *  `place`: where the section starts to hold and for how long (px); `stops`: shares of that length, ascending; `glide`: how
 *  long the page takes to finish a movement (s). */
export function createStops(place: () => { top: number; run: number }, stops: number[], glide = 1.15) {
  const end = stops.length - 1;
  let last = 0, dir = 1, hand = false;                          // hand: the visitor moved the page and nobody finished it yet
  const wheel = (e: WheelEvent) => { last = performance.now(); hand = true; if (e.deltaY) dir = Math.sign(e.deltaY); };
  const touch = () => { last = performance.now(); hand = true; };
  const press = (e: MouseEvent) => { if ((e.target as Element).closest?.('button, a')) hand = false; };
  addEventListener('wheel', wheel, { passive: true }); addEventListener('touchmove', touch, { passive: true }); addEventListener('click', press, true);
  const go = (i: number, duration = glide) => {
    const lenis = lenisRef.current; if (!lenis) return;
    const { top, run } = place(); hand = false;
    lenis.scrollTo(top + stops[Math.max(0, Math.min(end, i))] * run, { duration, easing: (t) => 1 - Math.pow(1 - t, 3) });
  };
  return {
    go,
    /** every frame, while the section is in place */
    tick() {
      const lenis = lenisRef.current; if (!lenis || lenis.isStopped) return;
      const now = performance.now();
      if (lenis.isScrolling === 'native') { last = now; hand = true; dir = lenis.direction || dir; }
      if (lenis.isTouching) last = now;                          // a finger resting on the screen still holds the page
      if (!hand || now - last < 200) return;
      const { top, run } = place(), f = ((lenis.isScrolling === 'smooth' ? lenis.targetScroll : lenis.scroll) - top) / run;   // where the glide will end
      if (f <= stops[0] || f >= stops[end]) return;             // before the first or after the last: the page is free
      let i = 0; while (stops[i + 1] <= f) i++;
      const k = (f - stops[i]) / (stops[i + 1] - stops[i]);
      if (k > 0.006 && k < 0.994) go(dir > 0 ? (k > 0.035 ? i + 1 : i) : (k < 0.965 ? i : i + 1));
    },
    dispose() { removeEventListener('wheel', wheel); removeEventListener('touchmove', touch); removeEventListener('click', press, true); },
  };
}
