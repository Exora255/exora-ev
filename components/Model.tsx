'use client';
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { patchReveal, revealUniforms, type Kind } from '@/lib/reveal';
const ROAD = ['Carpet', 'LED_Carpet'];   // the red carpet keeps its colour: it is the road that leads to us
import { story, REVEAL_MAX, FREE } from '@/lib/story';
import { state } from '@/lib/store';
import Particles from './Particles';

const URL = '/models/exora.glb?v=4';   // bump after each Blender export (files are cached as immutable)
const PAVILION = ['Frame_', 'Panel_Burgundy', 'Roof_Hood', 'Hood_Supports', 'Pergola_', 'Slats_', 'Rear_Feature',
  'Platform_', 'Canopy_', 'LED_Frame', 'LED_Panel', 'LED_Hood', 'LED_Fascia', 'LED_Canopy', 'LED_Pergola',
  'LED_Platform', 'LED_Rear', 'LED_Reception', 'LED_Entrance', 'Reception_', 'Lounge_', 'Meeting_', 'Chandelier', 'Display_', 'Suite_', 'LED_Suite'];
export const HALL_W = 64, HALL_D = 56;   // metres (enlarged from 38 x 32)
const PAV_FLOOR = ['Platform_Floor_Stone', 'Platform_Base'];

// "ours": everything that appears at the difference beat (pavilion, its plants, the two networking lounges, totems)
const OURS_NAMES = ['Networking_', 'LED_Networking', 'Signage_Totem', 'LED_Totem'];
const NEVER_OURS = ['Truss', 'Hall_', 'Ceiling', 'Light_Fixture', 'Carpet', 'LED_Carpet', 'Bollard', 'Stand_', 'Outside'];
const LOUNGES = [[-11, -9.2], [4.5, 15.6]];   // Blender x, y
function isOurs(o: THREE.Mesh, g: THREE.BufferGeometry) {
  if (within(o, NEVER_OURS)) return false;
  if (within(o, PAVILION) || within(o, PAV_FLOOR) || within(o, OURS_NAMES)) return true;
  g.computeBoundingBox();
  const b = g.boundingBox!, c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
  if (Math.max(sz.x, sz.z) > 8) return false;
  const bx = c.x, by = -c.z;                      // three -> Blender plan coordinates
  if (Math.abs(bx) < 6.9 && by > -5.0 && by < 11.3) return true;     // platform: front pavilion + rear suite
  return LOUNGES.some(([x, y]) => Math.hypot(bx - x, by - y) < 3.2);
}

/** world bbox centre inside the glass vitrine of the projects room (Blender x 2.9..4.4, y 6.6..8.2, z 1.0..2.0) */
function inVitrine(g: THREE.BufferGeometry) {
  if (!g.boundingBox) g.computeBoundingBox();
  const c = g.boundingBox!.getCenter(new THREE.Vector3());
  return c.x > 2.9 && c.x < 4.4 && -c.z > 6.6 && -c.z < 8.2 && c.y > 1.02 && c.y < 2.0;
}

const within = (o: THREE.Object3D, list: string[]) => {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (list.some((k) => p!.name.startsWith(k))) return true;
  return false;
};

/** world-space copy keeping only position/normal/uv, with degenerate normals replaced (they produce NaN -> black bloom) */
function bake(o: THREE.Mesh) {
  const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) {
    const x = n.getX(i), y = n.getY(i), z = n.getZ(i), l = Math.hypot(x, y, z);
    if (!(l > 1e-6)) n.setXYZ(i, 0, 1, 0); else n.setXYZ(i, x / l, y / l, z / l);
  }
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  g.morphAttributes = {};
  return g;
}

/** pavilion surfaces (position + colour) used to seed the particle targets */
function sampleSource(o: THREE.Mesh, g: THREE.BufferGeometry) {
  const m = o.material as THREE.MeshStandardMaterial;
  const glow = m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0.05;
  const c = glow ? new THREE.Color(1.0, 0.72, 0.4) : m.color.clone().lerp(new THREE.Color(0.95, 0.72, 0.42), 0.45);
  const s = new THREE.BufferGeometry();
  s.setAttribute('position', g.attributes.position.clone());
  s.setIndex(g.index!.clone());
  const col = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < col.length; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; }
  s.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return s.toNonIndexed();
}

type Glow = { mat: THREE.MeshStandardMaterial; base: number; delay: number };
const isGlow = (m: THREE.MeshStandardMaterial) => !!m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0.05;

export default function Model({ low }: { low: boolean }) {
  const gltf = useGLTF(URL, '/draco/');

  const { root, glows, oursCasters, structure, floor } = useMemo(() => {
    const scene = gltf.scene;
    scene.updateMatrixWorld(true);
    const groups = new Map<string, { mat: THREE.Material; kind: Kind; mini: boolean; geos: THREE.BufferGeometry[] }>();
    const sStruct: THREE.BufferGeometry[] = [], sFloor: THREE.BufferGeometry[] = [];
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material) || mesh.name.startsWith('Hall_Floor_Concrete')) return;
      const g = bake(mesh);
      if (within(mesh, PAV_FLOOR)) sFloor.push(sampleSource(mesh, g));
      else if (within(mesh, PAVILION)) sStruct.push(sampleSource(mesh, g));
      const kind: Kind = isOurs(mesh, g) ? 'ours' : within(mesh, ROAD) ? 'road' : 'hall';
      const mini = kind === 'ours' && inVitrine(g);          // the 1:14 model: its LEDs must not bloom
      const key = mesh.material.uuid + ':' + kind + (mini ? ':mini' : '');
      if (!groups.has(key)) groups.set(key, { mat: kind === 'hall' ? mesh.material : mesh.material.clone(), kind, mini, geos: [] });
      groups.get(key)!.geos.push(g);
    });
    const root = new THREE.Group();
    const glows: Glow[] = [];
    const oursCasters: THREE.Mesh[] = [];
    for (const { mat, kind, mini, geos } of groups.values()) {
      const ours = kind === 'ours';
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      const m = mat as THREE.MeshStandardMaterial;
      if (mini && m.emissive) m.emissiveIntensity *= 0.06;
      if (m.name.startsWith('Suite_Print') || m.name.startsWith('Suite_Projects_Reel')) m.emissiveIntensity *= 0.35;   // prints: no bloom halo
      patchReveal(m, kind);
      const mesh = new THREE.Mesh(merged, m);
      const glowing = isGlow(m);
      mesh.castShadow = !glowing && !low;
      if (ours && mesh.castShadow) oursCasters.push(mesh);   // shadows only once the pavilion exists
      mesh.receiveShadow = !glowing;
      if (m.map) m.map.anisotropy = 4;
      if (glowing && ours && !mini) glows.push({ mat: m, base: m.emissiveIntensity, delay: glows.length * 0.13 });
      root.add(mesh);
    }
    const structure = mergeGeometries(sStruct, false);
    const floor = mergeGeometries(sFloor, false);
    console.log('exora: draw groups', root.children.length);
    return { root, glows, oursCasters, structure: structure!, floor: floor! };
  }, [gltf, low]);

  const floorMesh = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({ map: slabTexture(), roughness: 0.42, metalness: 0 });
    patchReveal(mat, 'hall');
    const m = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_D), mat);
    m.rotation.x = -Math.PI / 2; m.position.y = 0.002; m.receiveShadow = true;
    return m;
  }, []);

  const shown = useRef(false);
  useFrame(() => {
    if (!shown.current) { shown.current = true; state.loaded = true; }
    const s = state.free ? FREE : story(state.progress);
    revealUniforms.uReveal.value = s.reveal;
    revealUniforms.uDim.value = s.dim;
    const cast = s.reveal >= REVEAL_MAX * 0.5;
    for (const m of oursCasters) m.castShadow = cast;
    revealUniforms.uEdge.value = 1 - THREE.MathUtils.smoothstep(s.reveal, REVEAL_MAX * 0.8, REVEAL_MAX);
    for (const g of glows) {
      const k = THREE.MathUtils.clamp((s.led - g.delay) / 0.45, 0, 1);
      g.mat.emissiveIntensity = g.base * k * k;
    }
  });

  return (
    <>
      <primitive object={root} />
      <primitive object={floorMesh} />
      <Particles structure={structure} floor={floor} low={low} />
    </>
  );
}

function slabTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(256, 256, 40, 256, 256, 380);
  grd.addColorStop(0, '#3a3938'); grd.addColorStop(1, '#2e2d2d');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.035})`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  g.strokeStyle = 'rgba(10,10,10,.85)'; g.lineWidth = 3; g.strokeRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(HALL_W / 6, HALL_D / 6); t.anisotropy = 8;
  return t;
}

useGLTF.preload(URL, '/draco/');
