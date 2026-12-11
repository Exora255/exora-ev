import * as THREE from 'three';
import { B } from './plan';

export type Shot = {
  id: string; pos: [number, number, number]; target: [number, number, number]; fov: number;
  hold: number; travel?: number;
  kicker?: string; title?: string; text?: string; align?: 'left' | 'right' | 'center' | 'hero';
};

/** Camera script of the story (Blender coordinates). Held shots carry the chapter copy. */
export const SHOTS: Shot[] = [
  { id: 'hero', pos: [17, -21, 15], target: [0, 0.4, 0], fov: 32, hold: 1.0, travel: 1.1, align: 'hero',
    kicker: 'EXORA EVENTS — CONCEPTION & FABRICATION DE STANDS', title: 'Elevate your<br/><em>exhibition.</em>' },
  { id: 'plan', pos: [3.5, -9.5, 19], target: [0, 0.4, 0], fov: 36, hold: 0.9,
    kicker: '01 — LE PLAN', title: 'Tout commence<br/><em>par une ligne.</em>',
    text: 'Le nôtre commence par votre marque. Chaque courbe de ce stand est tracée à partir du logo Exora Events, au centimètre près.', align: 'left' },
  { id: 'structure', pos: [-12, -10.5, 4.8], target: [0.4, 0.6, 1.9], fov: 38, hold: 0.9,
    kicker: '02 — LA STRUCTURE', title: 'Le dessin<br/><em>prend du volume.</em>',
    text: 'Murs, comptoir, ruban, structure : chaque pièce est modélisée en 3D, puis calculée pour la fabrication en atelier.', align: 'right' },
  { id: 'montage', pos: [13, -12, 7.5], target: [0, 0.4, 1.9], fov: 38, hold: 1.4,
    kicker: '03 — LE MONTAGE', title: 'Chaque pièce<br/><em>trouve sa place.</em>',
    text: 'Plancher, cloisons laquées navy, ruban en or brossé, mobilier, végétal. Un montage pensé avant d’arriver sur le salon.', align: 'left' },
  { id: 'lumiere', pos: [9.5, -9.8, 2.0], target: [0, 0.6, 2.3], fov: 42, hold: 1.0,
    kicker: '04 — LA LUMIÈRE', title: 'Puis le stand<br/><em>s’allume.</em>',
    text: 'Lignes LED intégrées, écran de marque, éclairage chaud. Le moment où un volume devient un lieu.', align: 'right' },
  { id: 'via', pos: [4.5, -5.2, 1.7], target: [-0.6, 1.2, 1.5], fov: 46, hold: 0, travel: 0.7 },
  { id: 'lounge', pos: [1.6, -2.4, 1.5], target: [-1.0, 1.7, 1.45], fov: 50, hold: 1.0,
    kicker: '05 — L’EXPÉRIENCE', title: 'Un lieu où l’on<br/><em>a envie de rester.</em>',
    text: 'Salon en bouclé ivoire, fauteuils en velours navy, table en marbre, écran 2,8 m à l’image de la marque.', align: 'left' },
  { id: 'envol', pos: [-7.8, -7.4, 0.9], target: [1.0, 0.4, 3.0], fov: 40, hold: 1.0,
    kicker: '06 — L’ENVOL', title: 'Le ruban d’or<br/><em>prend son envol.</em>',
    text: 'Au sol il dessine l’accueil, puis il s’élève à 5 m au-dessus des visiteurs. Votre signature, littéralement : « Elevate your exhibition ».', align: 'right' },
  { id: 'ciel', pos: [-4.6, 0.345, 60], target: [-4.6, 0.35, 0], fov: 13.5, hold: 1.6, align: 'left',
    kicker: '07 — VU DU CIEL', title: 'Ce n’est pas un stand<br/><em>avec votre logo.</em>',
    text: 'C’est votre logo, devenu architecture.' },
];

const n = SHOTS.length;
const spans: { k: number; kind: 'hold' | 'move'; start: number; len: number }[] = [];
let acc = 0;
SHOTS.forEach((s, k) => {
  if (s.hold > 0) { spans.push({ k, kind: 'hold', start: acc, len: s.hold }); acc += s.hold; }
  if (k < n - 1) { const len = s.travel ?? 1; spans.push({ k, kind: 'move', start: acc, len }); acc += len; }
});
export const TOTAL = acc;

function hermite(t: number, m0: number, m1: number) {
  const t2 = t * t, t3 = t2 * t;
  return (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) + (t3 - t2) * m1;
}
export function curveParam(progress: number) {
  const x = THREE.MathUtils.clamp(progress, 0, 1) * TOTAL;
  const sp = spans.find((s) => x >= s.start && x <= s.start + s.len) ?? spans[spans.length - 1];
  if (sp.kind === 'hold') return sp.k / (n - 1);
  const t = (x - sp.start) / sp.len;
  const m0 = SHOTS[sp.k].hold > 0 ? 0 : 1, m1 = SHOTS[sp.k + 1].hold > 0 ? 0 : 1;
  return (sp.k + hermite(t, m0, m1)) / (n - 1);
}
export function holdWindow(id: string) {
  const k = SHOTS.findIndex((s) => s.id === id);
  const sp = spans.find((s) => s.k === k && s.kind === 'hold');
  const mv = spans.find((s) => s.k === k && s.kind === 'move');
  const start = (sp ? sp.start : mv ? mv.start : 0) / TOTAL;
  const end = sp ? (sp.start + sp.len) / TOTAL : start;
  return { start, end, moveEnd: mv ? (mv.start + mv.len) / TOTAL : 1 };
}
export const POS_CURVE = new THREE.CatmullRomCurve3(SHOTS.map((s) => B(...s.pos)), false, 'centripetal', 0.5);
export const TGT_CURVE = new THREE.CatmullRomCurve3(SHOTS.map((s) => B(...s.target)), false, 'centripetal', 0.5);
export function fovAt(u: number) {
  const f = u * (n - 1); const i = Math.min(Math.floor(f), n - 2); const t = f - i;
  return THREE.MathUtils.lerp(SHOTS[i].fov, SHOTS[i + 1].fov, t * t * (3 - 2 * t));
}
export const ramp = (p: number, a: number, b: number) => THREE.MathUtils.clamp((p - a) / (b - a), 0, 1);
