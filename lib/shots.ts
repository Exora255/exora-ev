import * as THREE from 'three';

/** Blender (Z-up) -> three (Y-up). All scene measurements below are the Blender ones (metres). */
export const B = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);

export type Shot = {
  id: string;
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
  hold: number;        // scroll length the camera rests on this shot (0 = pass-through waypoint)
  travel?: number;     // scroll length of the move to the next shot (default 1)
  title?: string;      // overlay copy (only for held shots)
  kicker?: string;
  text?: string;
  align?: 'left' | 'right' | 'center';
  shift?: [number, number];   // override of the picture shift (see shiftAt)
  card?: number;       // pass-through shots only: scroll length its text card stays up while the camera keeps moving
};

/** A walk: pass-through waypoints whose scroll length is proportional to the distance to the next one,
 *  so the camera keeps one steady pace (WALK_PACE scroll units per metre) from the first to `end`. */
const WALK_PACE = 0.085;
function walk(pts: (Omit<Shot, 'fov' | 'hold'> & { fov?: number })[], end: [number, number, number]): Shot[] {
  return pts.map((p, i) => {
    const nx = i < pts.length - 1 ? pts[i + 1].pos : end;
    return { fov: 54, ...p, hold: 0, travel: Math.hypot(nx[0] - p.pos[0], nx[1] - p.pos[1], nx[2] - p.pos[2]) * WALK_PACE };
  });
}

export const SHOTS: Shot[] = [
  // ---- act 1: a short tour of the others, following the red carpet. Our plot is still empty ("réservé").
  { id: 'hero', pos: [6, -66, 48], target: [0, 0, 3], fov: 30, hold: 0.9, travel: 1.2,
    kicker: 'UN SALON · 43 EXPOSANTS', title: 'Un salon comme<br/><em>tous les autres</em>', align: 'left' },
  { id: 'entrance', pos: [1.8, -31, 1.8], target: [1.6, -19, 1.6], fov: 54, hold: 0.6, travel: 5 * WALK_PACE,   // 5 m to the first waypoint, at the walking pace
    kicker: '01 — LA VISITE', title: 'Suivez<br/><em>le tapis rouge</em>',
    text: 'Avant de vous montrer ce que nous faisons, regardons ce que tout le monde fait.', align: 'left' },
  // one continuous walk at eye height along the carpet, door -> our plot: no stop on the way, the cards pass by
  ...walk([
    { id: 'w1', pos: [1.8, -26, 1.75], target: [-3, -20.5, 1.6] },
    { id: 'w2', pos: [0.7, -22.4, 1.75], target: [-8, -22.3, 1.5] },
    { id: 'shell', pos: [-5, -21.5, 1.75], target: [-14, -23.2, 1.5], card: 1.1, shift: [-0.13, 0],
      kicker: '02 — LES STANDS ÉQUIPÉS', title: 'Trois cloisons,<br/><em>une enseigne.</em>',
      text: 'Une table, deux chaises, quelques affiches. Seul le nom change d’un stand à l’autre.', align: 'right' },
    { id: 'w4', pos: [-11.5, -21.5, 1.75], target: [-20.5, -23, 1.5], shift: [-0.13, 0] },
    { id: 'w5', pos: [-18, -21.5, 1.75], target: [-25.5, -20.5, 1.5] },
    { id: 'custom', pos: [-24.2, -20.2, 1.75], target: [-22, -13.5, 1.8], card: 0.95, shift: [0.13, 0],
      kicker: '03 — LES STANDS SUR MESURE', title: 'C’est propre.<br/><em>C’est déjà vu.</em>',
      text: 'Un mur imprimé, un comptoir, un écran. Du travail sérieux, et pourtant on passe devant sans ralentir.', align: 'left' },
    { id: 'w7', pos: [-25.5, -15, 1.75], target: [-22.5, -9, 1.8], shift: [0.13, 0] },
    { id: 'w8', pos: [-25.4, -11.5, 1.8], target: [-18, -5.5, 2.0] },
    { id: 'w9', pos: [-24.2, -8.3, 2.3], target: [-11, -4, 2.4] },
  ], [-17.5, -7.6, 4.0]),
  // ---- act 2: the difference
  { id: 'turn', pos: [-17.5, -7.6, 4.0], target: [-1, 2.2, 2.6], fov: 46, hold: 1.0, travel: 1.3,
    kicker: '04 — ET NOUS ?', title: 'Maintenant,<br/><em>regardez.</em>', align: 'right' },
  { id: 'difference', pos: [11, -22, 17], target: [0, 3, 1.4], fov: 38, hold: 0.9,
    kicker: '05 — LA DIFFÉRENCE', title: 'Voilà<br/><em>la différence.</em>',
    text: 'Pendant que les autres impriment des cloisons, nous dessinons un lieu : une architecture continue, des matières nobles, une seule ligne de lumière.', align: 'right' },
  { id: 'architecture', pos: [-16.5, -11.5, 7.5], target: [0.5, 0.5, 2], fov: 40, hold: 0.8, shift: [0.24, 0],
    kicker: '06 — ARCHITECTURE', title: 'Une silhouette<br/><em>continue</em>',
    text: 'Un cadre ivoire monte en diagonale et devient le bandeau horizontal. Un panneau bleu nuit laqué est incrusté dans la jambe inclinée.', align: 'left' },
  { id: 'facade', pos: [1.5, -16, 1.75], target: [1.5, 0, 2.3], fov: 50, hold: 0.8, shift: [-0.17, 0],
    kicker: '07 — FAÇADE', title: 'Accueil<br/><em>& lumière</em>',
    text: 'Un comptoir de 2,6 m traversé d’une diagonale bleu nuit, entre deux claustras en noyer.', align: 'right' },
  { id: 'lounge', pos: [2.35, -4.9, 1.25], target: [-1, -2.2, 0.75], fov: 50, hold: 0.8, travel: 0.7,
    kicker: '08 — LOUNGE', title: 'Un salon<br/><em>pour recevoir</em>',
    text: 'Bouclé ivoire, fauteuils enveloppants et marbre posé sur une base dorée.', align: 'left' },
  { id: 'via-in', pos: [1.9, -1.9, 1.7], target: [-2, 2, 1.6], fov: 54, hold: 0, travel: 0.6 },
  { id: 'meeting', pos: [3.3, -0.3, 1.6], target: [-3, 2.2, 1.5], fov: 58, hold: 0.8, travel: 0.6,
    kicker: '09 — CAFÉ', title: 'Sous les<br/><em>anneaux de lumière</em>',
    text: 'Des tables en marbre et des chaises à coque courbe. Derrière l’écran, deux salles privées.', align: 'right' },
  { id: 'via-wall', pos: [-1.2, 3.0, 4.0], target: [-3.5, 8.5, 1.2], fov: 60, hold: 0, travel: 0.6 },
  { id: 'boardroom', pos: [-1.25, 4.75, 2.25], target: [-4.4, 9.9, 1.15], fov: 64, hold: 0.9, travel: 0.6,
    kicker: '10 — SALLE DE RÉUNION', title: 'Une salle<br/><em>pour décider</em>',
    text: 'Une table de 4,2 m en marbre, neuf fauteuils en cuir, un écran 98 pouces et un ordinateur à chaque place. Au mur, notre signature en relief.', align: 'right' },
  { id: 'via-over', pos: [-0.2, 6.2, 4.3], target: [4.2, 8.2, 1.2], fov: 62, hold: 0, travel: 0.6 },
  { id: 'projects', pos: [0.45, 4.7, 2.2], target: [4.6, 9.3, 1.3], fov: 64, hold: 0.9, travel: 0.6,
    kicker: '11 — NOS PROJETS', title: 'Nos projets,<br/><em>en vitrine</em>',
    text: 'Une galerie pour montrer ce que nous avons construit : des tirages éclairés, un mur vidéo et la maquette du pavillon au 1/14.', align: 'left' },
  { id: 'via-out', pos: [2.6, 5.4, 4.7], target: [1, 1.5, 5], fov: 56, hold: 0, travel: 0.6 },
  { id: 'via-up', pos: [3.0, 0.3, 5.3], target: [0, 1.7, 6.6], fov: 52, hold: 0, travel: 0.8 },
  { id: 'canopy', pos: [7.8, -7.6, 2.5], target: [0.3, 1.4, 5.8], fov: 46, hold: 0.8,
    kicker: '12 — ENSEIGNE', title: 'Suspendue<br/><em>à la charpente</em>',
    text: 'Notre enseigne de 5,6 × 3,6 m flotte à 6,3 m du sol, accrochée par des câbles aux fermes du hall. On la voit depuis l’entrée.', align: 'left' },
  { id: 'via-side', pos: [9.5, 8, 5.6], target: [2, 13, 2], fov: 48, hold: 0, travel: 0.7 },
  { id: 'networking', pos: [-3, 23.3, 3.2], target: [-0.5, 10.8, 2.2], fov: 46, hold: 0.8, shift: [-0.17, 0],
    kicker: '13 — DE DOS AUSSI', title: 'On nous<br/><em>reconnaît</em>',
    text: 'Face à l’allée du fond, notre signature en relief. Autour, des dizaines de stands qui se ressemblent. Au centre, celui dont on se souvient.', align: 'right' },
  { id: 'plan', pos: [0.01, -3, 84], target: [0, 0, 0], fov: 42, hold: 1.2, shift: [0, 0.07],
    kicker: '14 — EUX, ET NOUS', title: 'Construisons votre<br/><em>prochain pavillon</em>', align: 'center' },
];

// ------------------------------------------------------------------ scroll -> curve parameter
const n = SHOTS.length;
const spans: { k: number; kind: 'hold' | 'move'; start: number; len: number }[] = [];
let acc = 0;
SHOTS.forEach((s, k) => {
  if (s.hold > 0) { spans.push({ k, kind: 'hold', start: acc, len: s.hold }); acc += s.hold; }
  if (k < n - 1) { const len = s.travel ?? 1; spans.push({ k, kind: 'move', start: acc, len }); acc += len; }
});
export const TOTAL = acc;

/** cubic Hermite with zero velocity at held shots and full velocity through pass-through waypoints */
function hermite(t: number, m0: number, m1: number) {
  const t2 = t * t, t3 = t2 * t;
  return (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) + (t3 - t2) * m1;
}

/** progress (0..1) -> curve parameter u (0..1, index-based so u = k/(n-1) lands exactly on shot k) */
export function curveParam(progress: number) {
  const x = THREE.MathUtils.clamp(progress, 0, 1) * TOTAL;
  const sp = spans.find((s) => x >= s.start && x <= s.start + s.len) ?? spans[spans.length - 1];
  if (sp.kind === 'hold') return sp.k / (n - 1);
  const t = (x - sp.start) / sp.len;
  const m0 = SHOTS[sp.k].hold > 0 ? 0 : 1;
  const m1 = SHOTS[sp.k + 1].hold > 0 ? 0 : 1;
  return (sp.k + hermite(t, m0, m1)) / (n - 1);
}

/** where (in progress units) a shot's hold starts/ends — used by overlays and scene events */
export function holdWindow(id: string) {
  const k = SHOTS.findIndex((s) => s.id === id);
  const sp = spans.find((s) => s.k === k && s.kind === 'hold');
  const mv = spans.find((s) => s.k === k && s.kind === 'move');
  const start = (sp ? sp.start : mv ? mv.start : 0) / TOTAL;
  const end = (sp ? sp.start + sp.len : start * TOTAL + (SHOTS[k].card ?? 0)) / TOTAL;
  return { start, end, moveEnd: mv ? (mv.start + mv.len) / TOTAL : 1 };
}

export const POS_CURVE = new THREE.CatmullRomCurve3(SHOTS.map((s) => B(...s.pos)), false, 'centripetal', 0.5);
export const TGT_CURVE = new THREE.CatmullRomCurve3(SHOTS.map((s) => B(...s.target)), false, 'centripetal', 0.5);
export const FOVS = SHOTS.map((s) => s.fov);

export function fovAt(u: number) {
  const f = u * (n - 1); const i = Math.min(Math.floor(f), n - 2); const t = f - i;
  return THREE.MathUtils.lerp(FOVS[i], FOVS[i + 1], t * t * (3 - 2 * t));
}

/** Screen-space shift of the picture (fractions of the viewport), so the subject sits beside the text card and
 *  never under it: a card on the left pushes the picture to the right, a bottom card pushes it up. */
const RAW: ([number, number] | null)[] = SHOTS.map((s) =>
  s.shift ? s.shift : !s.title ? null : s.id === 'hero' ? [0, 0.1] : s.align === 'left' ? [0.15, 0] : s.align === 'right' ? [-0.15, 0] : [0, 0.12]);
const SHIFTS: [number, number][] = RAW.map((v, k) => {
  if (v) return v;                                   // pass-through waypoints: half-way between their neighbours
  let a = k, b = k;
  while (a > 0 && !RAW[a]) a--;
  while (b < n - 1 && !RAW[b]) b++;
  const A = RAW[a] ?? [0, 0], Bv = RAW[b] ?? [0, 0];
  return [(A[0] + Bv[0]) / 2, (A[1] + Bv[1]) / 2];
});
export function shiftAt(u: number): [number, number] {
  const f = u * (n - 1); const i = Math.min(Math.floor(f), n - 2); const t = f - i; const e = t * t * (3 - 2 * t);
  return [THREE.MathUtils.lerp(SHIFTS[i][0], SHIFTS[i + 1][0], e), THREE.MathUtils.lerp(SHIFTS[i][1], SHIFTS[i + 1][1], e)];
}

/** 0..1 ramp between two progress values */
export const ramp = (p: number, a: number, b: number) => THREE.MathUtils.clamp((p - a) / (b - a), 0, 1);
