'use client';
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { story, PIECES } from '@/lib/story';
import { state } from '@/lib/store';
import { B, PLATFORM, Z0 } from '@/lib/plan';

const URL = '/models/signature.glb?v=3';   // bump after each Blender export (files are cached as immutable)
const GOLD = new THREE.Color('#d4af37');

/** where each piece comes from before it lands (three coords, metres) */
const FLIGHT: Record<string, { off: [number, number, number]; spin: number; grow?: boolean }> = {
  P01: { off: [0, -2.2, 0], spin: 0 },
  P02: { off: [0, 9, 0], spin: 0.25 },
  P03: { off: [0, 0, 9], spin: -0.2 },
  P04: { off: [-10, 6, 2], spin: 0.45 },
  P05: { off: [9, 5, 3], spin: -0.4 },
  P06: { off: [0, 7.5, 0], spin: 0.8 },
  P07: { off: [0, 5, 0], spin: 0 },
  P08: { off: [-2, 6, 0], spin: 0.3 },
  P09: { off: [3, 6, -2], spin: -0.3 },
  P10: { off: [0, 0, 0], spin: 0, grow: true },
};

function bake(o: THREE.Mesh) {
  const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) {                      // degenerate normals -> NaN -> black bloom
    const x = n.getX(i), y = n.getY(i), z = n.getZ(i), l = Math.hypot(x, y, z);
    if (!(l > 1e-6)) n.setXYZ(i, 0, 1, 0); else n.setXYZ(i, x / l, y / l, z / l);
  }
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  g.morphAttributes = {};
  return g;
}

const isGlow = (m: THREE.MeshStandardMaterial) => !!m.emissiveMap || (m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0.05);

/** dithered "materialise" + gold rim while a piece is landing */
function patchFade(m: THREE.MeshStandardMaterial, u: { value: number }) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFade = u;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFade;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float hh = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
        if (hh > uFade) discard;`)
      .replace('#include <tonemapping_fragment>', `gl_FragColor.rgb += vec3(1.0, 0.72, 0.25) * (1.0 - uFade) * 1.6;
        #include <tonemapping_fragment>`);
  };
  m.customProgramCacheKey = () => 'fade';
}

const lineVert = /* glsl */ `
  attribute float aOrder; varying float vOrder; varying float vY;
  void main() { vOrder = aOrder; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const planFrag = /* glsl */ `
  uniform float uDraw, uAlpha; uniform vec3 uColor; varying float vOrder;
  void main() {
    if (vOrder > uDraw) discard;
    float head = smoothstep(uDraw - 0.04, uDraw, vOrder);          // bright drawing head
    gl_FragColor = vec4(uColor * (1.4 + head * 3.0), uAlpha * (0.75 + head));
  }`;
const wireFrag = /* glsl */ `
  uniform float uGrow, uAlpha; uniform vec3 uColor; varying float vY;
  void main() {
    if (vY > uGrow) discard;
    float front = smoothstep(uGrow - 0.5, uGrow, vY);
    gl_FragColor = vec4(uColor * (1.0 + front * 4.0), uAlpha * (0.5 + front * 0.5));
  }`;

type Piece = { key: string; obj: THREE.Group; center: THREE.Vector3; fade: { value: number }; glows: { m: THREE.MeshStandardMaterial; base: number }[] };

export default function Stand({ low }: { low: boolean }) {
  const gltf = useGLTF(URL, '/draco/');
  const gl = useThree((s) => s.gl);

  const { pieces, plan, wire, planMat, wireMat } = useMemo(() => {
    const scene = gltf.scene; scene.updateMatrixWorld(true);
    const pieces: Piece[] = [];
    const planSegs: number[] = [], wireSegs: number[] = [];
    for (const key of PIECES) {
      const root = scene.children.find((c) => c.name.startsWith(key));
      if (!root) continue;
      const groups = new Map<string, { mat: THREE.MeshStandardMaterial; geos: THREE.BufferGeometry[] }>();
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || Array.isArray(mesh.material)) return;
        const g = bake(mesh); const m = mesh.material as THREE.MeshStandardMaterial;
        if (!groups.has(m.uuid)) groups.set(m.uuid, { mat: m, geos: [] });
        groups.get(m.uuid)!.geos.push(g);
      });
      const box = new THREE.Box3();
      const merged: { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }[] = [];
      for (const { mat, geos } of groups.values()) {
        const geo = mergeGeometries(geos, false); geos.forEach((g) => g.dispose());
        if (!geo) continue;
        geo.computeBoundingBox(); box.union(geo.boundingBox!);
        merged.push({ geo, mat });
      }
      const center = box.getCenter(new THREE.Vector3()); center.y = key === 'P10' ? box.min.y : center.y;
      const obj = new THREE.Group(); obj.position.copy(center);
      const fade = { value: 0 }; const glows: Piece['glows'] = [];
      for (const { geo, mat } of merged) {
        const m = mat.clone();
        const glow = isGlow(m);
        
        if (m.map) m.map.anisotropy = 4;
        if (!glow && (m.name || '').includes('Gold')) { m.roughness = 0.3; m.envMapIntensity = 1.7; }
        if ('anisotropy' in m) (m as THREE.MeshPhysicalMaterial).anisotropy = 0;   // no tangents -> artefacts
        if (glow) m.emissiveIntensity = Math.min(m.emissiveIntensity, 6);
        if (glow) glows.push({ m, base: Math.min(m.emissiveIntensity || 1, 6) });
        patchFade(m, fade);
        // lines: edges of the structure (not plants, not LED tubes, not cables)
        if (key !== 'P10' && !glow && !(m.name || '').includes('Steel')) {
          const e = new THREE.EdgesGeometry(geo, key === 'P08' || key === 'P09' ? 50 : 28);
          const a = e.attributes.position.array as Float32Array;
          for (let i = 0; i < a.length; i += 6) {
            wireSegs.push(a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5]);
            const dx = a[i] - a[i + 3], dz = a[i + 2] - a[i + 5];
            if (dx * dx + dz * dz > 0.0016 && key !== 'P06') planSegs.push(a[i], a[i + 2], a[i + 3], a[i + 5]);
          }
          e.dispose();
        }
        geo.translate(-center.x, -center.y, -center.z);
        const mesh = new THREE.Mesh(geo, m);
        mesh.castShadow = !glow && !low; mesh.receiveShadow = !glow;
        obj.add(mesh);
      }
      obj.visible = false;
      pieces.push({ key, obj, center, fade, glows });
    }

    // ---- plan drawing: flattened edges, deduplicated, ordered by a clockwise sweep around the centre
    const seen = new Set<string>(); const pp: number[] = [], po: number[] = [];
    const y = 0.006;
    for (let i = 0; i < planSegs.length; i += 4) {
      const [x1, z1, x2, z2] = planSegs.slice(i, i + 4);
      const k1 = `${Math.round(x1 * 50)},${Math.round(z1 * 50)}`, k2 = `${Math.round(x2 * 50)},${Math.round(z2 * 50)}`;
      const key = k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1;
      if (seen.has(key)) continue; seen.add(key);
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      const ord = ((Math.atan2(mz, mx) + Math.PI) / (Math.PI * 2)) * 0.85 + Math.min(1, Math.hypot(mx, mz) / 8) * 0.12;
      pp.push(x1, y, z1, x2, y, z2); po.push(ord, ord);
    }
    // dimension lines around the platform (drawn last)
    const hw = PLATFORM.w / 2, hd = PLATFORM.d / 2, off = 0.9, t = 0.25;
    const c0 = B(-hw, PLATFORM.cy - hd - off, 0), c1 = B(hw, PLATFORM.cy - hd - off, 0);
    const d0 = B(hw + off, PLATFORM.cy - hd, 0), d1 = B(hw + off, PLATFORM.cy + hd, 0);
    const dims = [[c0, c1], [c0.clone().add(new THREE.Vector3(0, 0, -t)), c0.clone().add(new THREE.Vector3(0, 0, t))],
      [c1.clone().add(new THREE.Vector3(0, 0, -t)), c1.clone().add(new THREE.Vector3(0, 0, t))],
      [d0, d1], [d0.clone().add(new THREE.Vector3(-t, 0, 0)), d0.clone().add(new THREE.Vector3(t, 0, 0))],
      [d1.clone().add(new THREE.Vector3(-t, 0, 0)), d1.clone().add(new THREE.Vector3(t, 0, 0))]];
    dims.forEach(([a, b]) => { pp.push(a.x, y, a.z, b.x, y, b.z); po.push(0.97, 0.97); });
    const plan = new THREE.BufferGeometry();
    plan.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
    plan.setAttribute('aOrder', new THREE.Float32BufferAttribute(po, 1));
    const wire = new THREE.BufferGeometry();
    wire.setAttribute('position', new THREE.Float32BufferAttribute(wireSegs, 3));
    wire.setAttribute('aOrder', new THREE.Float32BufferAttribute(new Float32Array(wireSegs.length / 3), 1));
    const common = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: lineVert };
    const planMat = new THREE.ShaderMaterial({ ...common, fragmentShader: planFrag,
      uniforms: { uDraw: { value: 0 }, uAlpha: { value: 1 }, uColor: { value: GOLD.clone() } } });
    const wireMat = new THREE.ShaderMaterial({ ...common, fragmentShader: wireFrag,
      uniforms: { uGrow: { value: 0 }, uAlpha: { value: 1 }, uColor: { value: GOLD.clone() } } });
    console.log('signature: pieces', pieces.length, 'plan segs', po.length / 2, 'wire segs', wireSegs.length / 6);
    return { pieces, plan, wire, planMat, wireMat };
  }, [gltf, low]);

  const last = useRef('');
  useFrame(() => {
    const s = story(state.progress, state.auto);
    planMat.uniforms.uDraw.value = s.plan * 1.001;
    planMat.uniforms.uAlpha.value = 0.25 + 0.75 * s.wire;
    wireMat.uniforms.uGrow.value = Z0 + s.grow * 6.5 - 0.05;
    wireMat.uniforms.uAlpha.value = s.wire * 0.9;
    let sig = '';
    pieces.forEach((pc, i) => {
      const a = s.assemble[i];
      const e = 1 - Math.pow(1 - a, 3);
      const f = FLIGHT[pc.key];
      pc.obj.visible = a > 0.001;
      pc.fade.value = Math.min(1, a * 2.2);
      if (f.grow) pc.obj.scale.setScalar(Math.max(0.001, e));
      pc.obj.position.set(pc.center.x + f.off[0] * (1 - e), pc.center.y + f.off[1] * (1 - e), pc.center.z + f.off[2] * (1 - e));
      pc.obj.rotation.y = f.spin * (1 - e);
      for (const g of pc.glows) g.m.emissiveIntensity = g.base * Math.max(0.02, s.light * s.light);
      sig += a.toFixed(3);
    });
    if (sig !== last.current) { last.current = sig; gl.shadowMap.needsUpdate = true; }
  });

  return (
    <>
      {pieces.map((p) => <primitive key={p.key} object={p.obj} />)}
      <lineSegments geometry={plan} material={planMat} frustumCulled={false} renderOrder={2} />
      <lineSegments geometry={wire} material={wireMat} frustumCulled={false} renderOrder={3} />
    </>
  );
}

useGLTF.preload(URL, '/draco/');
