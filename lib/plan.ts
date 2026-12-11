import * as THREE from 'three';
/** Plan space (Blender, metres, Z-up) <-> three (Y-up). The stand was traced from the logo: 1 logo px = 1.12 cm. */
export const SC = 0.0112, CX = 740, CY = 400, Z0 = 0.14;
export const B = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);
export const logoPx = (px: number, py: number, z = Z0) => B((px - CX) * SC, (CY - py) * SC, z);
/** platform (rounded rectangle) */
export const PLATFORM = { w: 11.6, d: 10.2, cy: 0.35 };
