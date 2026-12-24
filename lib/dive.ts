'use client';
import { holdWindow, ramp, TOTAL } from './shots';
import { SCREEN_ASPECT } from './laptop';

/** The 3D -> 2D hand-off.
 *  The 2D site is a real DOM page (components/Site.tsx). While the camera walks up to the laptop on the reception
 *  counter, that page is mapped onto the laptop screen with a CSS homography (matrix3d computed from the screen's four
 *  projected corners, every frame, by components/Laptop.tsx), and clipped to the screen outline. As the camera dives
 *  into the screen, the mapping relaxes to the identity and the clip opens to the whole window: the page you saw on
 *  the laptop *is* the site. Scrolling back up plays it in reverse. */

let clipEl: HTMLElement | null = null;
let layerEl: HTMLElement | null = null;
export function bindDive(clip: HTMLElement | null, layer: HTMLElement | null) { clipEl = clip; layerEl = layer; }

const smooth = (t: number) => t * t * (3 - 2 * t);

/** the part of the page that the laptop screen shows: its full width from the top, in the screen's proportions. On wide
 *  windows that is taller than the window, so the page simply continues below (see the layer's height in applyDive) */
export function cropRect(W: number, H: number) {
  if (W / H > SCREEN_ASPECT) return { x: 0, y: 0, w: W, h: W / SCREEN_ASPECT };
  const ch = W / SCREEN_ASPECT; return { x: 0, y: (H - ch) / 2, w: W, h: ch };
}

/** progress marks of the hand-off (computed once) */
let marks: { show0: number; show1: number; open0: number } | null = null;
export function diveMarks() {
  if (!marks) {
    const desk = holdWindow('desk'), screen = holdWindow('screen');
    marks = { show0: desk.start - 0.55 / TOTAL, show1: desk.start - 0.1 / TOTAL, open0: screen.start - 0.25 / TOTAL };
  }
  return marks;
}

/** 8x8 linear solve (Gaussian elimination with partial pivoting) */
function solve(A: number[][], b: number[]) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / A[i][i];
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; }
  return x;
}

/** CSS matrix3d mapping the four src points onto the four dst points (projective) */
function homography(src: number[], dst: number[]) {
  const A: number[][] = [], b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const x = src[2 * i], y = src[2 * i + 1], u = dst[2 * i], v = dst[2 * i + 1];
    A.push([x, y, 1, 0, 0, 0, -x * u, -y * u]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -x * v, -y * v]); b.push(v);
  }
  const [a, bb, c, d, e, f, g, h] = solve(A, b);
  return `matrix3d(${a},${d},0,${g},${bb},${e},0,${h},0,0,1,0,${c},${f},0,1)`;
}

let lastHidden = true;
/** q: the screen corners in CSS px (top-left, top-right, bottom-right, bottom-left), or null if not drawable */
export function applyDive(q: number[] | null, p: number) {
  if (!clipEl || !layerEl) return;
  const { show0, show1, open0 } = diveMarks();
  const show = ramp(p, show0, show1);
  if (p >= 0.9999) {                                   // fully in the 2D site: plain page (Site.tsx scrolls it)
    if (clipEl.style.clipPath !== 'none') { clipEl.style.clipPath = 'none'; layerEl.style.transform = 'none'; layerEl.style.height = ''; }
    clipEl.style.opacity = '1'; clipEl.style.visibility = 'visible'; lastHidden = false;
    return;
  }
  if (!q || show <= 0) {
    if (!lastHidden) { clipEl.style.visibility = 'hidden'; lastHidden = true; }
    return;
  }
  lastHidden = false;
  const W = innerWidth, H = innerHeight;
  const e = smooth(ramp(p, open0, 1));
  const r = cropRect(W, H);
  const src = [r.x, r.y, r.x + r.w, r.y, r.x + r.w, r.y + r.h, r.x, r.y + r.h];
  const view = [0, 0, W, 0, W, H, 0, H];
  const dst = q.map((v, i) => v + (src[i] - v) * e);
  const clip = q.map((v, i) => v + (view[i] - v) * e);
  layerEl.style.height = `${Math.max(H, Math.ceil(r.y + r.h))}px`;
  layerEl.style.transform = homography(src, dst);
  clipEl.style.clipPath = `polygon(${clip[0]}px ${clip[1]}px, ${clip[2]}px ${clip[3]}px, ${clip[4]}px ${clip[5]}px, ${clip[6]}px ${clip[7]}px)`;
  clipEl.style.opacity = String(show);
  clipEl.style.visibility = 'visible';
}
