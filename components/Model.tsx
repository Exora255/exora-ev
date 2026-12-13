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
import LM_OBJECTS from '@/lib/lightmap-objects.json';
import { antiTile } from '@/lib/antitile';
import { DOOR_TRAVEL, FOLIAGE, isGlass, dressExt, patchBaked, patchLit, patchGlass, entUniforms } from '@/lib/entrance';

const URL = '/models/exora.glb?v=20';
let pavLm: THREE.Texture | null = null;           // the pavilion atlas (uv1); loaded with the model
let entLm: THREE.Texture | null = null;           // the entrance atlas (uv1)
const lmUniforms = { uLmLight: { value: 1 } };    // follows the story's "lumière" beat
const LM_V = 5;          // bump after re-baking the lightmaps
const ENT_LM_SCALE = 2;   // the entrance atlas stores irradiance / 2
const LM_SCALE = 4;      // the lightmaps store irradiance / 4 (sRGB encoded), see scripts/exora/lightmap_png.py   // bump after each Blender export (files are cached as immutable)
const TEX_V = 4;           // bump after re-running scripts/exora/prep_textures.py
const SLAB = 6;            // metres: one concrete texture tile = one slab between saw-cut joints
const CARPET_TILE = 0.75;  // metres covered by one carpet texture tile
const FABRIC = /^(Carpet_Burgundy|Rug_)/;   // the red carpet and the lounge rugs
const tex = (f: string, srgb: boolean, rep = 1) => {
  const t = new THREE.TextureLoader().load(`/textures/${f}.jpg?v=${TEX_V}`);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8;
  return t;
};
const PAVILION = ['Frame_', 'Panel_', 'Roof_Hood', 'Hood_Supports', 'Slats_', 'Platform_', 'Canopy_', 'LED_Frame', 'LED_Fascia',
  'LED_Canopy', 'LED_Reception', 'Reception_', 'Lounge_', 'Meeting_', 'Chandelier', 'Display_', 'Suite_', 'LED_Suite', 'Guest_'];
export const HALL_W = 64, HALL_D = 56;   // metres (enlarged from 38 x 32)
const PAV_FLOOR = ['Platform_Floor_Stone', 'Platform_Base'];

// "ours": everything that appears at the difference beat (the pavilion, its furniture, plants and guests)
const NEVER_OURS = ['Truss', 'Hall_', 'Ceiling', 'Light_Fixture', 'Carpet', 'Stand_', 'Visitor_', 'Outside', 'Ext_'];
const NO_SHADOW = /^(Hall_Skin|Hall_Ceiling|Hall_Pilasters|Ext_)/;   // single-sided skins, the ceiling (it would shade the whole hall) and the forecourt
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

const within = (o: THREE.Object3D, list: string[], names?: Set<string>) => {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (list.some((k) => p!.name.startsWith(k)) || names?.has(p.name)) return true;
  return false;
};

/** world-space copy keeping only position/normal/uv, with degenerate normals replaced (they produce NaN -> black bloom) */
function bake(o: THREE.Mesh, lm = false) {
  const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', ...(lm ? ['uv1'] : [])].includes(k)) g.deleteAttribute(k);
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

/** a real loop-pile carpet: Poly Haven "dirty_carpet" fibres (neutral grey, tinted by the colour), its normal map and a
 *  fabric sheen, the soft glow a pile takes at grazing angles; one material per source material */
const fabrics = new Map<string, THREE.MeshPhysicalMaterial>();
function fabric(src: THREE.MeshStandardMaterial) {
  if (fabrics.has(src.uuid)) return fabrics.get(src.uuid)!;
  const red = src.name.startsWith('Carpet_Burgundy');
  const color = red ? new THREE.Color().setRGB(0.24, 0.014, 0.02) : src.color.clone().multiplyScalar(2);   // linear; the pile map averages 0.5
  const m = new THREE.MeshPhysicalMaterial({
    name: src.name, color, map: tex('pile_diff', true), normalMap: tex('pile_nor', false), roughness: 1, metalness: 0,
    sheen: 1, sheenRoughness: 0.5, sheenColor: red ? new THREE.Color().setRGB(0.32, 0.02, 0.03) : color.clone().multiplyScalar(0.8),   // a sheen of the pile's own colour: whitish turns red carpet pink
  });
  m.normalScale.set(0.9, 0.9);
  m.userData.carpet = true;
  fabrics.set(src.uuid, m);
  return m;
}

type Glow = { mat: THREE.MeshStandardMaterial; base: number; delay: number };
const isGlow = (m: THREE.MeshStandardMaterial) => !!m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0.05;

export default function Model({ low }: { low: boolean }) {
  const gltf = useGLTF(URL, '/draco/');
  if (!pavLm) {
    pavLm = new THREE.TextureLoader().load(`/lightmaps/pavilion.webp?v=${LM_V}`);
    pavLm.colorSpace = THREE.SRGBColorSpace; pavLm.flipY = false; pavLm.channel = 1; pavLm.anisotropy = 4;   // glTF convention, second UV set
    entLm = new THREE.TextureLoader().load(`/lightmaps/entrance.webp?v=${LM_V}`);
    entLm.colorSpace = THREE.SRGBColorSpace; entLm.flipY = false; entLm.channel = 1; entLm.anisotropy = 4;
  }

  const camera = useThree((s) => s.camera);
  const { root, glows, oursCasters, ceil, doors } = useMemo(() => {
    const scene = gltf.scene;
    scene.updateMatrixWorld(true);
    type Zone = 'main' | 'ceil' | 'doorL' | 'doorR' | 'flat';
    const groups = new Map<string, { mat: THREE.Material; kind: Kind; mini: boolean; zone: Zone; lm: boolean; ext: boolean; geos: THREE.BufferGeometry[] }>();
    const lmSet = new Set<string>(LM_OBJECTS as string[]);
    const ee = new URLSearchParams(location.search).get('ee');   // look-dev: exposure of the entrance's light
    if (ee) entUniforms.uEntExp.value = Number(ee);
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material) || mesh.name.startsWith('Hall_Floor_Concrete')) return;
      if (/^(Carpet_Gold|Platform_Gold)/.test(mesh.name)) return;   // 2 cm gold piping: under a pixel wide from most cameras, it only flickers
      if (within(mesh, ['Reception_Laptop'])) return;   // the counter keeps one laptop only: ours (components/Laptop.tsx), facing the visitor
      const lm = !!mesh.geometry.attributes.uv1 && within(mesh, [], lmSet);   // baked in Cycles (scripts/exora/bake_pavilion.py)
      const g = bake(mesh, lm);
      const kind: Kind = isOurs(mesh, g) ? 'ours' : within(mesh, ROAD) ? 'road' : within(mesh, SHELL) ? 'shell' : 'hall';
      const mini = kind === 'ours' && inVitrine(g);          // the 1:14 model: its LEDs must not bloom
      // zones: the ceiling hides when the camera is above it, each door leaf slides on its own, "flat" casts no shadow
      const zone: Zone = within(mesh, ['Hall_Ceiling']) ? 'ceil' : within(mesh, ['Ext_Door_L']) ? 'doorL' : within(mesh, ['Ext_Door_R']) ? 'doorR'
        : NO_SHADOW.test(mesh.name) || within(mesh, ['Ext_', 'Hall_Skin', 'Hall_Pilasters']) ? 'flat' : 'main';
      const ext = within(mesh, ['Ext_']);                    // the entrance: a night scene with its own light (lib/entrance.ts)
      const key = mesh.material.uuid + ':' + kind + (mini ? ':mini' : '') + ':' + zone + (lm ? ':lm' : '') + (ext ? ':ext' : '');
      const own = kind !== 'hall' || zone === 'doorL' || zone === 'doorR' || ext;   // these get their own copy of the material
      if (!groups.has(key)) groups.set(key, { mat: own || lm ? mesh.material.clone() : mesh.material, kind, mini, zone, lm, ext, geos: [] });
      groups.get(key)!.geos.push(g);
    });
    const root = new THREE.Group();
    const glows: Glow[] = [];
    const oursCasters: THREE.Mesh[] = [];
    const ceil: THREE.Mesh[] = [];
    const doors: { mesh: THREE.Mesh; dir: number }[] = [];
    for (const { mat, kind, mini, zone, lm, ext, geos } of groups.values()) {
      const ours = kind === 'ours';
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      let m = mat as THREE.MeshStandardMaterial;
      if (mini && m.emissive) m.emissiveIntensity *= 0.06;
      if (m.name.startsWith('Suite_Print') || m.name.startsWith('Suite_Projects_Reel')) m.emissiveIntensity *= 0.35;   // prints: no bloom halo
      if (/Gold/.test(m.name)) { m.metalness = 0.45; m.roughness = 0.5; }   // brand gold: reads as gold in a dim hall without sparkling in the bloom
      if (m.name.startsWith('Stand_Screen')) m.emissiveIntensity = 0.95;                                                // competitor screens and lightboxes: lit, no halo
      if (m.name.startsWith('Stand_Print')) { m.emissiveIntensity = 0.16; m.roughness = 0.62; }
      if (m.name.startsWith('Hall_Finish')) m.emissiveIntensity = 0.6;                                                  // walls: their light is painted in the texture
      if (m.name.startsWith('Hall_Ceiling_Coffer')) m.emissiveIntensity = 1.15;
      if (FABRIC.test(m.name)) m = fabric(m);
      if (m.userData.carpet) {   // planar UVs from the world position: the texture keeps its real size along the curves
        const p = merged.attributes.position as THREE.BufferAttribute, uv = merged.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CARPET_TILE, p.getZ(i) / CARPET_TILE);
        uv.needsUpdate = true;
      }
      if (m.map && /^(Hall_Ceiling_Coffer|Ext_Zellige)/.test(m.name)) { m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.anisotropy = 16; }                         // printed walls read as lit by their own spots
      if (ext) {
        dressExt(m, merged, tex);
        const glowing = isGlow(m);
        if (lm) {
          m.lightMap = entLm; m.lightMapIntensity = ENT_LM_SCALE * Math.PI;
          patchReveal(m, kind, (shader) => { patchBaked(shader); if (m.userData.carpet) antiTile(shader, 0.12, 0.6); }, m.userData.carpet ? 'entlmc' : 'entlm');
        } else if (isGlass(m.name)) patchReveal(m, kind, patchGlass, 'entglass');
        else if (FOLIAGE.test(m.name)) {
          // a crown lit from below lets the light through (every leaf shows a lit side); the low shrubs keep more shading
          const crown = m.name.startsWith('Ext_Tree');
          patchReveal(m, kind, patchLit(crown ? 2.2 : 0.9, true), crown ? 'entleaf' : 'entshrub');
        }
        else if (!glowing) patchReveal(m, kind, patchLit(0.25, false), 'entlit');
        else patchReveal(m, kind);
      } else if (lm) {
        // the baked light replaces all diffuse lighting; the realtime lights keep only their glossy highlights
        m.lightMap = pavLm; m.lightMapIntensity = LM_SCALE * Math.PI;
        patchReveal(m, kind, (shader) => {
          Object.assign(shader.uniforms, lmUniforms);
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float uLmLight;')
            .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
              #ifdef USE_LIGHTMAP
                irradiance = texture2D(lightMap, vLightMapUv).rgb * lightMapIntensity * uLmLight;
              #endif`)
            .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse = vec3(0.0);');
          if (m.userData.carpet) antiTile(shader, 0.12, 0.6);
        }, m.userData.carpet ? 'lmc' : 'lm');
      } else if (m.userData.carpet) patchReveal(m, kind, (shader) => antiTile(shader, 0.18, 0.35), 'carpet');
      else patchReveal(m, kind);
      const mesh = new THREE.Mesh(merged, m);
      const glowing = isGlow(m);
      mesh.castShadow = !glowing && !low && zone === 'main';
      if (zone === 'ceil') ceil.push(mesh);
      if (zone === 'doorL') doors.push({ mesh, dir: 1 }); if (zone === 'doorR') doors.push({ mesh, dir: -1 });   // three x = Blender x; left leaf goes to -x
      if (ours && mesh.castShadow) oursCasters.push(mesh);   // shadows only once the pavilion exists
      mesh.receiveShadow = !glowing && !ext;
      if (m.map && m.map.anisotropy < 8) m.map.anisotropy = /^(Stand_|Hall_Finish)/.test(m.name) ? 8 : 4;
      if (m.emissiveMap) m.emissiveMap.anisotropy = m.map ? m.map.anisotropy : 4;
      if (glowing && ours && !mini) glows.push({ mat: m, base: m.emissiveIntensity, delay: glows.length * 0.13 });
      root.add(mesh);
    }
    console.log('exora: draw groups', root.children.length);
    return { root, glows, oursCasters, ceil, doors };
  }, [gltf, low]);

  // the floor is lit by two lightmaps baked in Cycles (scripts/exora/bake_floor.py): act 1 without the pavilion, then with it.
  // They replace all diffuse light on the floor (no realtime shadows needed); the spots still leave glossy highlights.
  const { floorMesh, floorLm } = useMemo(() => {
    const load = (f: string) => {
      const t = new THREE.TextureLoader().load(f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
    };
    const lmA = load(`/lightmaps/floor_A.webp?v=${LM_V}`), lmB = load(`/lightmaps/floor_B.webp?v=${LM_V}`);
    const floorLm = { uLmB: { value: lmB }, uLmMix: { value: 0 } };
    // polished concrete (Poly Haven "smooth_concrete_floor", made grey, joint on the tile border): stains and scratches
    // in the colour, rougher scratches and joints in the roughness map, so the spots' reflections break up like on a real slab
    const [rx, ry] = [HALL_W / SLAB, HALL_D / SLAB];
    const fix = (t: THREE.Texture) => { t.repeat.set(rx, ry); t.anisotropy = 16; return t; };
    const mat = new THREE.MeshStandardMaterial({
      map: fix(tex('concrete_diff', true)), normalMap: fix(tex('concrete_nor', false)), roughnessMap: fix(tex('concrete_rough', false)),
      roughness: 1, metalness: 0, lightMap: lmA, lightMapIntensity: LM_SCALE * Math.PI,
    });
    mat.normalScale.set(0.6, 0.6);
    patchReveal(mat, 'hall', (shader) => {
      Object.assign(shader.uniforms, floorLm);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uLmB; uniform float uLmMix;')
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          #ifdef USE_LIGHTMAP
            vec3 lmT = mix(texture2D(lightMap, vLightMapUv).rgb, texture2D(uLmB, vLightMapUv).rgb, uLmMix);
            irradiance = lmT * lightMapIntensity;
          #endif`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse = vec3(0.0);')
        // saw-cut joints every SLAB metres, drawn from the world position (antialiased): darker and matte
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          vec2 jg = abs(fract(vRW.xz / ${SLAB.toFixed(1)} + 0.5) - 0.5) * ${SLAB.toFixed(1)};
          vec2 jw = fwidth(vRW.xz) * 0.75;
          vec2 jl = 1.0 - smoothstep(vec2(0.003), vec2(0.003) + jw, jg);
          float joint = max(jl.x, jl.y) * clamp(0.008 / max(jw.x + jw.y, 0.008), 0.0, 1.0);
          diffuseColor.rgb *= 1.0 - 0.65 * joint;
          roughnessFactor = mix(roughnessFactor, 1.0, joint);`);
      antiTile(shader, 0.22, 0.09);
    }, 'floor');
    const m = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_D), mat);
    m.rotation.x = -Math.PI / 2; m.position.y = 0.002; m.receiveShadow = false;
    return { floorMesh: m, floorLm };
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
    lmUniforms.uLmLight.value = 0.35 + 0.65 * s.light;                         // the pavilion's own lamps come on with the build
    floorLm.uLmMix.value = THREE.MathUtils.smoothstep(s.reveal, 0, REVEAL_MAX);   // the floor light follows the build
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

useGLTF.preload(URL, '/draco/');
