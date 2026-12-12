import { holdWindow, ramp } from './shots';

/** Scroll-driven story beats (all deterministic from progress, so scrolling back rewinds everything).
 *  Act 1: the hall and the ordinary stands are there from the start; our pavilion (and its lounges) is absent.
 *  Act 2 ("turn" -> "difference"): the other stands dim and lose their colour, a gold cloud rises above the empty
 *  platform, flies onto the pavilion surfaces, the pavilion materialises outward and its LED lines switch on. */
const T = holdWindow('turn');
const D = holdWindow('difference');
const gap = D.start - T.end;

export const REVEAL_MAX = 22;       // metres: the pavilion plus its two networking lounges
const smooth = (t: number) => t * t * (3 - 2 * t);

export function story(p: number) {
  const r = ramp(p, T.end + gap * 0.55, D.end);
  return {
    show: smooth(ramp(p, T.start - (T.end - T.start) * 0.4, T.start + (T.end - T.start) * 0.5)),  // gold cloud appears
    morph: smooth(ramp(p, T.end, T.end + gap * 0.8)),                     // gold cloud -> pavilion surfaces
    reveal: smooth(r) * REVEAL_MAX,
    revealDone: r >= 1,
    led: ramp(p, T.end + gap * 0.85, (D.start + D.end) / 2),              // LED lines switch on
    light: smooth(ramp(p, T.end + gap * 0.5, D.end)),                     // pavilion warm lights
    dim: smooth(ramp(p, T.start - 0.01, D.start)),                        // the others fade into the background
  };
}

/** values used in free exploration */
export const FREE = { show: 0, morph: 1, reveal: REVEAL_MAX, revealDone: true, led: 1, light: 1, dim: 0.55 };
