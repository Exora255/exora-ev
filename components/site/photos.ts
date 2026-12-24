/** Pixel sizes of the project photos in public/projects (for <img width height> and for layout). The photos are small
 *  (480 to 800 px wide) and come in very different shapes, so the layouts read these instead of cropping blindly.
 *  A file that is not listed counts as 4:3. */
const SIZE: Record<string, readonly [number, number]> = {
  '/projects/catic-1.jpg': [800, 365], '/projects/catic-2.jpg': [720, 328], '/projects/catic-3.jpg': [480, 1050], '/projects/catic-4.jpg': [480, 1051],
  '/projects/comen-1.jpg': [800, 600], '/projects/comen-2.jpg': [800, 600], '/projects/comen-3.jpg': [480, 640],
  '/projects/ctiba-1.jpg': [480, 640], '/projects/ctiba-2.jpg': [480, 640], '/projects/ctiba-3.jpg': [480, 640],
  '/projects/kaspersky-1.jpg': [800, 600], '/projects/kaspersky-2.jpg': [800, 600], '/projects/kaspersky-3.jpg': [480, 640],
  '/projects/siel-1.jpg': [800, 600], '/projects/siel-2.jpg': [800, 600], '/projects/siel-3.jpg': [800, 600],
};

export const photoSize = (src: string): readonly [number, number] => SIZE[src] ?? [800, 600];
