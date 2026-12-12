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
};

export const SHOTS: Shot[] = [
  // ---- act 1: the tour of the ordinary stands, following the red carpet (our pavilion is not there yet)
  { id: 'hero', pos: [6, -66, 48], target: [0, 0, 3], fov: 30, hold: 0.9, travel: 1.2,
    kicker: 'UN SALON · 36 STANDS', title: 'Un salon comme<br/><em>tous les autres</em>', align: 'left' },
  { id: 'entrance', pos: [1.8, -31, 3.4], target: [1.8, -19, 1.6], fov: 52, hold: 0.6, travel: 0.9,
    kicker: '01 — LA VISITE', title: 'Suivez<br/><em>le tapis rouge</em>',
    text: 'Avant de vous montrer ce que nous faisons, faisons le tour de ce que tout le monde fait.', align: 'left' },
  { id: 'front', pos: [-3, -20.4, 3.9], target: [-12, -25, 1.3], fov: 52, hold: 0.7, travel: 0.6,
    kicker: '02 — STAND N° 1', title: 'Un mur, un comptoir,<br/><em>un écran.</em>',
    text: 'Une cloison grise, une table, trois chaises. C’est vraiment ça que vous voulez ?', align: 'right' },
  { id: 'via-sw', pos: [-23.5, -20, 4.0], target: [-26, -10, 2], fov: 54, hold: 0, travel: 0.6 },
  { id: 'left', pos: [-25.8, -15, 4.0], target: [-29, -6, 1.2], fov: 54, hold: 0.7, travel: 0.9,
    kicker: '03 — STAND N° 7', title: 'Encore<br/><em>le même.</em>',
    text: 'Même cloison, même moquette, mêmes chaises. Copier, coller, répéter.', align: 'right' },
  { id: 'left-2', pos: [-25.8, 3, 4.2], target: [-25, 17, 1.2], fov: 56, hold: 0.7, travel: 0.6,
    kicker: '04 — STAND N° 12', title: 'Vous l’auriez<br/><em>remarqué ?</em>',
    text: 'Le visiteur passe devant sans ralentir. Rien ne l’arrête, rien ne reste en mémoire.', align: 'right' },
  { id: 'via-nw', pos: [-23, 20.5, 4.2], target: [-10, 22, 2], fov: 56, hold: 0, travel: 0.6 },
  { id: 'back', pos: [-14, 21.9, 4.4], target: [8, 23.5, 1.3], fov: 56, hold: 0.7, travel: 1.0,
    kicker: '05 — STAND N° 21', title: 'C’est ce que<br/><em>tout le monde fait.</em>',
    text: 'Des partenaires sérieux, un travail correct. Et pourtant, d’un stand à l’autre, on ne fait plus la différence.', align: 'left' },
  { id: 'via-ne', pos: [24, 19.5, 4.3], target: [26, 6, 2], fov: 56, hold: 0, travel: 0.6 },
  { id: 'right', pos: [26, 13, 4.4], target: [27, -3, 1.2], fov: 56, hold: 0.7, travel: 0.9,
    kicker: '06 — STAND N° 30', title: 'Fatigant,<br/><em>non ?</em>',
    text: 'Trente-six stands, une seule idée. Votre marque mérite mieux qu’une case de plus dans l’allée.', align: 'left' },
  // ---- act 2: the difference
  { id: 'turn', pos: [24, -8.5, 5.4], target: [1, -0.5, 4.2], fov: 46, hold: 0.8, travel: 1.3,
    kicker: '07 — ET NOUS ?', title: 'Maintenant,<br/><em>regardez.</em>', align: 'left' },
  { id: 'difference', pos: [11, -22, 17], target: [0, 3, 1.4], fov: 38, hold: 0.9,
    kicker: '08 — LA DIFFÉRENCE', title: 'Voilà<br/><em>la différence.</em>',
    text: 'Pendant que les autres posent des cloisons, nous dessinons un lieu. Des milliers de points de lumière se posent, puis les lignes LED à 2700 K s’allument une à une.', align: 'right' },
  { id: 'architecture', pos: [-15, -10, 7], target: [0, 0.5, 2], fov: 38, hold: 0.8,
    kicker: '09 — ARCHITECTURE', title: 'Une silhouette<br/><em>continue</em>',
    text: 'Un cadre ivoire monte en diagonale et devient le bandeau horizontal. Un panneau bordeaux laqué est incrusté dans la jambe inclinée.', align: 'left' },
  { id: 'facade', pos: [2, -12, 1.7], target: [1, 0, 1.9], fov: 50, hold: 0.8,
    kicker: '10 — FAÇADE', title: 'Accueil<br/><em>& lumière</em>',
    text: 'Un comptoir de 2,6 m traversé d’une diagonale bordeaux, entre des claustras en noyer et une pergola à lames.', align: 'right' },
  { id: 'lounge', pos: [2.35, -4.9, 1.25], target: [-1, -2.2, 0.75], fov: 50, hold: 0.8, travel: 0.7,
    kicker: '11 — LOUNGE', title: 'Deux salons<br/><em>premium</em>',
    text: 'Bouclé ivoire, fauteuils enveloppants, poufs ronds et marbre posé sur une base champagne.', align: 'left' },
  { id: 'via-in', pos: [1.9, -1.9, 1.7], target: [-2, 2, 1.6], fov: 54, hold: 0, travel: 0.6 },
  { id: 'meeting', pos: [3.3, -0.3, 1.6], target: [-3, 2.2, 1.5], fov: 58, hold: 0.8, travel: 0.6,
    kicker: '12 — CAFÉ', title: 'Sous les<br/><em>anneaux de lumière</em>',
    text: 'Six tables en marbre et des chaises à coque courbe. Derrière l’écran bordeaux et or, deux salles privées.', align: 'right' },
  { id: 'via-wall', pos: [-1.2, 3.0, 4.0], target: [-3.5, 8.5, 1.2], fov: 60, hold: 0, travel: 0.6 },
  { id: 'boardroom', pos: [-1.25, 4.75, 2.25], target: [-4.4, 9.9, 1.15], fov: 64, hold: 0.9, travel: 0.6,
    kicker: '13 — SALLE DE RÉUNION', title: 'Une salle<br/><em>pour décider</em>',
    text: 'Une table de 4,2 m en marbre, neuf fauteuils en cuir, un écran 98 pouces et un ordinateur à chaque place. Au mur, notre signature en relief.', align: 'right' },
  { id: 'via-over', pos: [-0.2, 6.2, 4.3], target: [4.2, 8.2, 1.2], fov: 62, hold: 0, travel: 0.6 },
  { id: 'projects', pos: [0.45, 4.7, 2.2], target: [4.6, 9.3, 1.3], fov: 64, hold: 0.9, travel: 0.6,
    kicker: '14 — NOS PROJETS', title: 'Nos projets,<br/><em>en vitrine</em>',
    text: 'Une galerie pour montrer ce que nous avons construit : des tirages éclairés, un mur vidéo et la maquette du pavillon au 1/14.', align: 'left' },
  { id: 'via-out', pos: [2.6, 5.4, 4.7], target: [1, 1.5, 5], fov: 56, hold: 0, travel: 0.6 },
  { id: 'via-up', pos: [3.0, 0.3, 5.3], target: [0, 1.7, 6.6], fov: 52, hold: 0, travel: 0.8 },
  { id: 'canopy', pos: [7.8, -7.6, 2.5], target: [0.3, 1.4, 5.8], fov: 46, hold: 0.8,
    kicker: '15 — CANOPY', title: 'Suspendu<br/><em>à la charpente</em>',
    text: 'Un anneau bordeaux de 5,6 × 3,6 m flotte à 6,3 m du sol. Il est accroché par des câbles aux fermes du hall.', align: 'left' },
  { id: 'via-side', pos: [9.5, 8, 5.6], target: [2, 13, 2], fov: 48, hold: 0, travel: 0.7 },
  { id: 'networking', pos: [-5.5, 21.5, 4.4], target: [1.2, 10.8, 1.9], fov: 46, hold: 0.8,
    kicker: '16 — DE DOS AUSSI', title: 'On nous<br/><em>reconnaît</em>',
    text: 'Face à l’allée, notre signature en relief et un lounge circulaire qui prolonge le pavillon. Autour, trente-six stands qui se ressemblent. Au centre, celui dont on se souvient.', align: 'right' },
  { id: 'plan', pos: [0.01, -3, 84], target: [0, 0, 0], fov: 40, hold: 1.2,
    kicker: '17 — EUX, ET NOUS', title: 'Construisons votre<br/><em>prochain pavillon</em>', align: 'center' },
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
  const end = (sp ? sp.start + sp.len : start * TOTAL) / TOTAL;
  return { start, end, moveEnd: mv ? (mv.start + mv.len) / TOTAL : 1 };
}

export const POS_CURVE = new THREE.CatmullRomCurve3(SHOTS.map((s) => B(...s.pos)), false, 'centripetal', 0.5);
export const TGT_CURVE = new THREE.CatmullRomCurve3(SHOTS.map((s) => B(...s.target)), false, 'centripetal', 0.5);
export const FOVS = SHOTS.map((s) => s.fov);

export function fovAt(u: number) {
  const f = u * (n - 1); const i = Math.min(Math.floor(f), n - 2); const t = f - i;
  return THREE.MathUtils.lerp(FOVS[i], FOVS[i + 1], t * t * (3 - 2 * t));
}

/** 0..1 ramp between two progress values */
export const ramp = (p: number, a: number, b: number) => THREE.MathUtils.clamp((p - a) / (b - a), 0, 1);
