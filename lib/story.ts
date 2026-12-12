import { holdWindow, ramp } from './shots';

/** Scroll-driven story beats (deterministic from progress, so scrolling back rewinds everything).
 *  Our pavilion is built and lit from the very first frame. Between "turn" and "difference" the other stands
 *  dim and lose their colour, so the eye lands on us. */
const T = holdWindow('turn');
const D = holdWindow('difference');

export const REVEAL_MAX = 22;       // metres: the pavilion plus its two networking lounges
const smooth = (t: number) => t * t * (3 - 2 * t);

export function story(p: number) {
  return {
    show: 0, morph: 1, reveal: REVEAL_MAX, revealDone: true, led: 1, light: 1,
    dim: smooth(ramp(p, T.start - 0.01, D.start)),                        // the others fade into the background
  };
}

/** values used in free exploration */
export const FREE = { show: 0, morph: 1, reveal: REVEAL_MAX, revealDone: true, led: 1, light: 1, dim: 0.55 };
