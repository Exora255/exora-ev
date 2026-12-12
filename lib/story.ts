import { holdWindow, ramp } from './shots';

/** Scroll-driven story beats (deterministic from progress, so scrolling back rewinds everything).
 *  Act 1: our plot is empty and marked "réservé" while the camera tours the other stands.
 *  "Maintenant, regardez." : the pavilion builds outward from its centre, its lights come on,
 *  and the other stands step back (dimmer, less colour) so the eye stays on us. */
const T = holdWindow('turn');
const D = holdWindow('difference');
const T_LEN = T.end - T.start;

export const REVEAL_MAX = 15.5;     // metres from the reveal centre: platform corners + the height of the canopy
const smooth = (t: number) => t * t * (3 - 2 * t);

export type Beat = { reveal: number; led: number; light: number; dim: number; reserved: number };

export function story(p: number): Beat {
  const r = smooth(ramp(p, T.start + T_LEN * 0.55, D.start - (D.start - T.end) * 0.3));
  return {
    reveal: r * REVEAL_MAX,
    led: ramp(p, T.end + (D.start - T.end) * 0.45, D.start + 0.004),     // LED lines switch on once the walls are up
    light: smooth(ramp(r, 0.25, 1)),                                     // warm interior light follows the build
    dim: smooth(ramp(p, T.end, D.start)),                                // the others fade into the background
    reserved: 1 - smooth(ramp(p, T.start + T_LEN * 0.35, T.start + T_LEN * 0.8)),
  };
}

/** values used in free exploration */
export const FREE: Beat = { reveal: REVEAL_MAX, led: 1, light: 1, dim: 0.5, reserved: 0 };
