import { holdWindow, ramp } from './shots';

const W = Object.fromEntries(['hero', 'plan', 'structure', 'montage', 'lumiere', 'lounge', 'envol', 'ciel'].map((k) => [k, holdWindow(k)]));
const smooth = (t: number) => t * t * (3 - 2 * t);
export const PIECES = ['P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'P09', 'P10'];

/** Everything the 3D scene needs from the scroll position (deterministic: scrolling back rewinds). */
export function story(p: number, auto = 0) {
  const plan = Math.max(auto, smooth(ramp(p, 0, W.plan.start + (W.plan.end - W.plan.start) * 0.5)));
  const grow = smooth(ramp(p, W.plan.end, W.structure.end - 0.01));               // wireframe rises
  const a0 = W.structure.end - 0.01, a1 = W.montage.end - 0.015;                   // assembly window
  const assemble = PIECES.map((_, i) => {
    const s = a0 + (a1 - a0) * (i / PIECES.length) * 0.78;
    return ramp(p, s, s + (a1 - a0) * 0.3);
  });
  const wire = 1 - smooth(ramp(p, W.montage.start + 0.02, W.montage.end));        // wireframe fades as solids land
  const light = smooth(ramp(p, W.montage.end - 0.01, W.lumiere.start + (W.lumiere.end - W.lumiere.start) * 0.6));
  const sky = smooth(ramp(p, W.ciel.start + 0.005, W.ciel.start + (W.ciel.end - W.ciel.start) * 0.45));
  return { plan, grow, assemble, wire, light, sky };
}
export const WINDOWS = W;
