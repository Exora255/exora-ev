'use client';
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { patchReveal, revealUniforms, type Kind } from '@/lib/reveal';
const SHELL = ['Hall_Skin', 'Hall_Pilasters', 'Hall_Ceiling', 'Hall_Door_Frame'];   // the room itself
const ROAD = ['Carpet', 'LED_Carpet'];   // the red carpet keeps its colour: it is the road that leads to us
import { story, REVEAL_MAX, FREE } from '@/lib/story';
import { useThree } from '@react-three/fiber';
import { state } from '@/lib/store';

const URL = '/models/exora.glb?v=15';   // bump after each Blender export (files are cached as immutable)
const PAVILION = ['Frame_', 'Panel_', 'Roof_Hood', 'Hood_Supports', 'Slats_', 'Platform_', 'Canopy_', 'LED_Frame', 'LED_Fascia',
  'LED_Canopy', 'LED_Reception', 'Reception_', 'Lounge_', 'Meeting_', 'Chandelier', 'Display_', 'Suite_', 'LED_Suite', 'Guest_'];
export const HALL_W = 64, HALL_D = 56;   // metres (enlarged from 38 x 32)
const PAV_FLOOR = ['Platform_Floor_Stone', 'Platform_Base'];

// "ours": everything that appears at the difference beat (the pavilion, its furniture, plants and guests)
const NEVER_OURS = ['Truss', 'Hall_', 'Ceiling', 'Light_Fixture', 'Carpet', 'Stand_', 'Visitor_', 'Outside', 'Ext_'];
const NO_SHADOW = /^(Hall_Skin|Hall_Ceiling|Hall_Pilasters|Ext_)/;   // single-sided skins, the ceiling (it would shade the whole hall) and the forecourt
const DOOR_TRAVEL = 3.32;                                              // metres each glass leaf slides to open
function isOurs(o: THREE.Mesh, g: THREE.BufferGeometry) {
  if (within(o, NEVER_OURS)) return false;
  if (within(o, PAVILION) || within(o, PAV_FLOOR)) return true;
  g.computeBoundingBox();
  const b = g.boundingBox!, c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
  if (Math.max(sz.x, sz.z) > 8) return false;
  const bx = c.x, by = -c.z;                      // three -> Blender plan coordinates
  return Math.abs(bx) < 6.9 && by > -5.0 && by < 11.3;               // platform: front pavilion + rear suite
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

type Glow = { mat: THREE.MeshStandardMaterial; base: number; delay: number };
const isGlow = (m: THREE.MeshStandardMaterial) => !!m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0.05;

export default function Model({ low }: { low: boolean }) {
  const gltf = useGLTF(URL, '/draco/');

  const camera = useThree((s) => s.camera);
  const { root, glows, oursCasters, ceil, doors } = useMemo(() => {
    const scene = gltf.scene;
    scene.updateMatrixWorld(true);
    type Zone = 'main' | 'ceil' | 'doorL' | 'doorR' | 'flat';
    const groups = new Map<string, { mat: THREE.Material; kind: Kind; mini: boolean; zone: Zone; geos: THREE.BufferGeometry[] }>();
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material) || mesh.name.startsWith('Hall_Floor_Concrete')) return;
      if (/^(Carpet_Gold|Platform_Gold)/.test(mesh.name)) return;   // 2 cm gold piping: under a pixel wide from most cameras, it only flickers
      const g = bake(mesh);
      const kind: Kind = isOurs(mesh, g) ? 'ours' : within(mesh, ROAD) ? 'road' : within(mesh, SHELL) ? 'shell' : 'hall';
      const mini = kind === 'ours' && inVitrine(g);          // the 1:14 model: its LEDs must not bloom
      // zones: the ceiling hides when the camera is above it, each door leaf slides on its own, "flat" casts no shadow
      const zone: Zone = within(mesh, ['Hall_Ceiling']) ? 'ceil' : within(mesh, ['Ext_Door_L']) ? 'doorL' : within(mesh, ['Ext_Door_R']) ? 'doorR'
        : NO_SHADOW.test(mesh.name) || within(mesh, ['Ext_', 'Hall_Skin', 'Hall_Pilasters']) ? 'flat' : 'main';
      const key = mesh.material.uuid + ':' + kind + (mini ? ':mini' : '') + ':' + zone;
      const own = kind !== 'hall' || zone === 'doorL' || zone === 'doorR';          // these get their own copy of the material
      if (!groups.has(key)) groups.set(key, { mat: own ? mesh.material.clone() : mesh.material, kind, mini, zone, geos: [] });
      groups.get(key)!.geos.push(g);
    });
    const root = new THREE.Group();
    const glows: Glow[] = [];
    const oursCasters: THREE.Mesh[] = [];
    const ceil: THREE.Mesh[] = [];
    const doors: { mesh: THREE.Mesh; dir: number }[] = [];
    for (const { mat, kind, mini, zone, geos } of groups.values()) {
      const ours = kind === 'ours';
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      const m = mat as THREE.MeshStandardMaterial;
      if (mini && m.emissive) m.emissiveIntensity *= 0.06;
      if (m.name.startsWith('Suite_Print') || m.name.startsWith('Suite_Projects_Reel')) m.emissiveIntensity *= 0.35;   // prints: no bloom halo
      if (/Gold/.test(m.name)) { m.metalness = 0.45; m.roughness = 0.5; }   // brand gold: reads as gold in a dim hall without sparkling in the bloom
      if (m.name.startsWith('Stand_Screen')) m.emissiveIntensity = 0.95;                                                // competitor screens and lightboxes: lit, no halo
      if (m.name.startsWith('Stand_Print')) { m.emissiveIntensity = 0.16; m.roughness = 0.62; }
      if ((zone === 'doorL' || zone === 'doorR') && m.transparent) { m.opacity = 0.07; m.color.setScalar(0.5); }           // clearer glass in the entrance doors
      if (m.name.startsWith('Hall_Finish')) m.emissiveIntensity = 0.6;                                                  // walls: their light is painted in the texture
      if (m.name.startsWith('Hall_Ceiling_Coffer')) m.emissiveIntensity = 1.15;
      if (m.name.startsWith('Ext_Facade')) { m.emissiveIntensity = 0.8; m.color.setScalar(0.3); }                      // night: the painted washes carry the facade
      if (m.name.startsWith('Ext_Brass')) { m.emissive = m.color.clone(); m.emissiveIntensity = 0.22; }
      if (m.name.startsWith('Ext_Paving')) m.color.setScalar(0.75);
      if (m.name.startsWith('Ext_Zellige')) m.emissiveIntensity = 0.5;
      if (m.map && /^(Hall_Ceiling_Coffer|Ext_Paving|Ext_Zellige|Ext_Facade)/.test(m.name)) { m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.anisotropy = 16; }                         // printed walls read as lit by their own spots
      patchReveal(m, kind);
      const mesh = new THREE.Mesh(merged, m);
      const glowing = isGlow(m);
      mesh.castShadow = !glowing && !low && zone === 'main';
      if (zone === 'ceil') ceil.push(mesh);
      if (zone === 'doorL') doors.push({ mesh, dir: 1 }); if (zone === 'doorR') doors.push({ mesh, dir: -1 });   // three x = Blender x; left leaf goes to -x
      if (ours && mesh.castShadow) oursCasters.push(mesh);   // shadows only once the pavilion exists
      mesh.receiveShadow = !glowing;
      if (m.map && m.map.anisotropy < 8) m.map.anisotropy = /^(Stand_|Hall_Finish)/.test(m.name) ? 8 : 4;
      if (m.emissiveMap) m.emissiveMap.anisotropy = m.map ? m.map.anisotropy : 4;
      if (glowing && ours && !mini) glows.push({ mat: m, base: m.emissiveIntensity, delay: glows.length * 0.13 });
      root.add(mesh);
    }
    console.log('exora: draw groups', root.children.length);
    return { root, glows, oursCasters, ceil, doors };
  }, [gltf, low]);

  const floorMesh = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({ map: slabTexture(), roughness: 0.42, metalness: 0 });
    patchReveal(mat, 'hall');
    const m = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_D), mat);
    m.rotation.x = -Math.PI / 2; m.position.y = 0.002; m.receiveShadow = true;
    return m;
  }, []);

  // act 1: our plot is empty, taped off and marked "réservé"
  const reserved = useMemo(() => {
    const mat = new THREE.MeshBasicMaterial({ map: reservedTexture(), transparent: true, depthWrite: false, opacity: 1 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(PLOT.w, PLOT.d), mat);
    m.rotation.x = -Math.PI / 2; m.position.set(PLOT.cx, 0.012, -PLOT.cy); m.renderOrder = 2;
    return m;
  }, []);

  // night sky seen from the forecourt (and through the door): a dome with a faint warm horizon and a few stars
  const sky = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    const g = c.getContext('2d')!;
    const grd = g.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0, '#03050b'); grd.addColorStop(0.3, '#070d1c'); grd.addColorStop(0.46, '#131a30'); grd.addColorStop(0.5, '#241f2b');
    grd.addColorStop(0.515, '#0b0a0b'); grd.addColorStop(1, '#0b0a0b');
    g.fillStyle = grd; g.fillRect(0, 0, 1024, 512);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.SphereGeometry(230, 48, 24), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false }));
    m.renderOrder = -10; m.frustumCulled = false;
    // stars: points on the upper dome (a texture would be far too coarse at this size)
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pts: number[] = [];
    for (let i = 0; i < 700; i++) {
      const az = rnd() * Math.PI * 2, el = 0.1 + rnd() * 1.35, r = 225;
      pts.push(r * Math.cos(el) * Math.cos(az), r * Math.sin(el), r * Math.cos(el) * Math.sin(az));
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xfff1dc, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.6, depthWrite: false }));
    stars.frustumCulled = false; stars.renderOrder = -9;
    m.add(stars);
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
    (reserved.material as THREE.MeshBasicMaterial).opacity = s.reserved;
    reserved.visible = s.reserved > 0.01;
    // the ceiling is drawn only from below (the final plan looks down through it); the glass doors open as one walks up to them
    const above = camera.position.y > 10.9;
    for (const m of ceil) m.visible = !above;
    const open = THREE.MathUtils.smoothstep(-camera.position.z, -47, -37.5);          // Blender y of the camera: closed at -47, open at -37.5
    for (const d of doors) d.mesh.position.x = -d.dir * open * DOOR_TRAVEL;
    for (const g of glows) {
      const k = THREE.MathUtils.clamp((s.led - g.delay) / 0.45, 0, 1);
      g.mat.emissiveIntensity = g.base * k * k;
    }
  });

  return (
    <>
      <primitive object={root} />
      <primitive object={floorMesh} />
      <primitive object={reserved} />
      <primitive object={sky} />
    </>
  );
}

/** the pavilion platform footprint (Blender metres): x -6.75..6.75, y -4.5..11.1 */
const PLOT = { w: 13.5, d: 15.6, cx: 0, cy: 3.3 };

/** floor marking of the empty plot: tape outline, corner brackets and a stencilled label (top of the canvas = back of the hall) */
function reservedTexture() {
  const S = 96;                                       // pixels per metre
  const c = document.createElement('canvas'); c.width = PLOT.w * S; c.height = Math.round(PLOT.d * S);
  const g = c.getContext('2d')!; const W = c.width, H = c.height;
  const grd = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, H * 0.62);
  grd.addColorStop(0, 'rgba(255,236,205,0.10)'); grd.addColorStop(1, 'rgba(255,236,205,0)');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(236,228,214,0.62)'; g.lineWidth = 7; g.setLineDash([58, 40]);
  g.strokeRect(22, 22, W - 44, H - 44);
  g.setLineDash([]); g.lineWidth = 12; g.strokeStyle = 'rgba(214,180,96,0.9)';
  const L = 150;
  for (const [x, y, dx, dy] of [[22, 22, 1, 1], [W - 22, 22, -1, 1], [22, H - 22, 1, -1], [W - 22, H - 22, -1, -1]] as const) {
    g.beginPath(); g.moveTo(x + dx * L, y); g.lineTo(x, y); g.lineTo(x, y + dy * L); g.stroke();
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(236,228,214,0.6)'; g.font = '500 62px ui-monospace, monospace';
  g.fillText('E M P L A C E M E N T', W / 2, H * 0.6 - 150);
  g.fillStyle = 'rgba(214,180,96,0.92)'; g.font = '300 250px Georgia, serif';
  g.fillText('Réservé', W / 2, H * 0.6);
  g.fillStyle = 'rgba(236,228,214,0.5)'; g.font = '500 46px ui-monospace, monospace';
  g.fillText('A · 01   —   13,5 × 15,6 M', W / 2, H * 0.6 + 170);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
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
