import type * as THREE from 'three';

/** The Exora stand as the tour builds it (components/Model.tsx): merged geometries in hall coordinates with their
 *  materials. The site's opening section (lib/stand-viewer.ts) draws the same parts on a turntable, so the stand is
 *  downloaded and prepared once. `glow` is the emissive strength before the tour's story starts to animate it. */
export type Part = { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial; glow: number; lit: boolean };
export const pavilion: { parts: Part[] | null } = { parts: null };
