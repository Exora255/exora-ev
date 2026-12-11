'use client';
import * as THREE from 'three';
import { useEffect, useMemo } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, RoundedBox, ContactShadows } from '@react-three/drei';
import { makeStudioEnv } from '@/lib/studioEnv';

export type StandType = 'lineaire' | 'angle' | 'peninsule' | 'ilot';
export type Cfg = {
  type: StandType; size: [number, number]; h: number; main: string; accent: 'or' | 'argent' | 'noyer';
  name: string; logo: string | null;
  counter: boolean; lounge: boolean; screen: boolean; plants: boolean; led: boolean; ring: boolean;
};

const ACCENTS = {
  or: { color: '#d4af37', metalness: 1, roughness: 0.28 },
  argent: { color: '#c9ccd2', metalness: 1, roughness: 0.25 },
  noyer: { color: '#5b3a22', metalness: 0, roughness: 0.55 },
};
const T = 0.1;          // wall thickness
const FL = 0.1;         // platform height

function useMats(cfg: Cfg) {
  return useMemo(() => {
    const main = new THREE.MeshStandardMaterial({ color: cfg.main, roughness: 0.32, metalness: 0 });
    const accent = new THREE.MeshStandardMaterial(ACCENTS[cfg.accent]);
    const floor = new THREE.MeshStandardMaterial({ color: '#ebe7df', roughness: 0.3 });
    const ivory = new THREE.MeshStandardMaterial({ color: '#f3efe6', roughness: 0.55 });
    const fabric = new THREE.MeshStandardMaterial({ color: '#e4dccf', roughness: 0.9 });
    const fabric2 = new THREE.MeshStandardMaterial({ color: cfg.main, roughness: 0.85 });
    const led = new THREE.MeshStandardMaterial({ color: '#000', emissive: new THREE.Color(1, 0.75, 0.42), emissiveIntensity: 4 });
    const leaf = new THREE.MeshStandardMaterial({ color: '#35603a', roughness: 0.75 });
    const pot = new THREE.MeshStandardMaterial({ color: '#2a2a2c', roughness: 0.5 });
    const steel = new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.4, metalness: 0.8 });
    return { main, accent, floor, ivory, fabric, fabric2, led, leaf, pot, steel };
  }, [cfg.main, cfg.accent]);
}

function useLogoTexture(url: string | null) {
  const invalidate = useThree((s) => s.invalidate);
  return useMemo(() => {
    const t = new THREE.TextureLoader().load(url || '/brand/exora_logo.png', (tx) => { tx.needsUpdate = true; invalidate(); });
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }, [url, invalidate]);
}

function useNameTexture(name: string, colorHex: string) {
  return useMemo(() => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 192;
    const g = c.getContext('2d')!;
    const fam = getComputedStyle(document.documentElement).getPropertyValue('--f-display').trim() || 'sans-serif';
    g.fillStyle = colorHex; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 120px ${fam}`;
    const txt = (name || 'VOTRE MARQUE').toUpperCase();
    const w = g.measureText(txt).width; const s = Math.min(1, 1900 / w);
    g.save(); g.translate(1024, 100); g.scale(s, 1); g.fillText(txt, 0, 0); g.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }, [name, colorHex]);
}

function screenTexture(logo: THREE.Texture) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 576;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 1024, 576); gr.addColorStop(0, '#0b1a3a'); gr.addColorStop(1, '#1d3566');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 576);
  g.strokeStyle = 'rgba(212,175,55,.55)'; g.lineWidth = 2;
  for (let k = 0; k < 14; k++) { g.beginPath(); for (let x = 0; x <= 1024; x += 16) g.lineTo(x, 330 + Math.sin(x / 120 + k * 0.5) * (40 + k * 4)); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const img = logo.image as HTMLImageElement | undefined;
  if (img && img.width) { const s = 240 / img.height; g.fillStyle = 'rgba(243,239,230,.92)'; g.beginPath(); g.roundRect(512 - img.width * s / 2 - 30, 70, img.width * s + 60, 300, 24); g.fill(); g.drawImage(img, 512 - img.width * s / 2, 100, img.width * s, 240); }
  return t;
}

/** logo on an ivory badge (works on any wall colour) */
function LogoBadge({ tex, w, pos, rot = 0 }: { tex: THREE.Texture; w: number; pos: [number, number, number]; rot?: number }) {
  const img = tex.image as HTMLImageElement | undefined;
  const ar = img && img.width ? img.height / img.width : 0.725;
  const h = w * ar;
  return (
    <group position={pos} rotation-y={rot}>
      <RoundedBox args={[w + 0.3, h + 0.3, 0.04]} radius={0.06} smoothness={3} position-z={0.02}>
        <meshStandardMaterial color="#f3efe6" roughness={0.5} />
      </RoundedBox>
      <mesh position-z={0.045}><planeGeometry args={[w, h]} /><meshStandardMaterial map={tex} transparent roughness={0.5} /></mesh>
    </group>
  );
}

function Plant({ pos, s = 1, M }: { pos: [number, number, number]; s?: number; M: ReturnType<typeof useMats> }) {
  // slender olive-like tree: trunk + soft canopy of overlapping spheres
  const leaves = useMemo(() => [...Array(16)].map((_, i) => {
    const a = i * 2.39996, r = 0.12 + (i % 5) * 0.045, y = 1.15 + (i % 6) * 0.14 + Math.sin(i) * 0.05;
    return [Math.cos(a) * r, y, Math.sin(a) * r, 0.13 + (i % 4) * 0.025] as const;
  }), []);
  return (
    <group position={pos} scale={s}>
      <mesh material={M.pot} position-y={0.3} castShadow><cylinderGeometry args={[0.22, 0.17, 0.6, 32]} /></mesh>
      <mesh material={M.accent} position-y={0.6}><torusGeometry args={[0.215, 0.012, 8, 48]} /></mesh>
      <mesh material={M.steel} position-y={0.95}><cylinderGeometry args={[0.018, 0.028, 0.75, 8]} /></mesh>
      {leaves.map(([x, y, z, r], i) => <mesh key={i} material={M.leaf} position={[x, y, z]} scale={[1, 0.8, 1]} castShadow><icosahedronGeometry args={[r, 2]} /></mesh>)}
    </group>
  );
}

function Stand({ cfg }: { cfg: Cfg }) {
  const M = useMats(cfg);
  const logo = useLogoTexture(cfg.logo);
  const nameTex = useNameTexture(cfg.name, ACCENTS[cfg.accent].color);
  const scr = useMemo(() => screenTexture(logo), [logo, logo.image]);
  const [w, d] = cfg.size; const h = cfg.h;
  const back = cfg.type !== 'ilot';
  const left = cfg.type === 'lineaire' || cfg.type === 'angle';
  const right = cfg.type === 'lineaire';
  const zb = -d / 2 + T / 2;
  const small = w * d < 12;
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => { invalidate(); }, [cfg, invalidate]);

  return (
    <group>
      {/* platform */}
      <mesh material={M.main} position-y={FL / 2 - 0.005} castShadow receiveShadow><boxGeometry args={[w + 0.04, FL - 0.01, d + 0.04]} /></mesh>
      <mesh material={M.floor} position-y={FL - 0.005} receiveShadow><boxGeometry args={[w, 0.01, d]} /></mesh>
      {cfg.led && <>
        <mesh material={M.led} position={[0, 0.02, d / 2 + 0.03]}><boxGeometry args={[w + 0.06, 0.015, 0.015]} /></mesh>
        <mesh material={M.led} position={[w / 2 + 0.03, 0.02, 0]}><boxGeometry args={[0.015, 0.015, d + 0.06]} /></mesh>
        <mesh material={M.led} position={[-w / 2 - 0.03, 0.02, 0]}><boxGeometry args={[0.015, 0.015, d + 0.06]} /></mesh>
      </>}

      {/* walls */}
      {back && <group>
        <mesh material={M.main} position={[0, FL + h / 2, zb]} castShadow receiveShadow><boxGeometry args={[w, h, T]} /></mesh>
        <mesh material={M.accent} position={[-w / 2 + 0.6, FL + h / 2, zb + T / 2 + 0.01]}><boxGeometry args={[0.12, h, 0.02]} /></mesh>
        <mesh position={[0, FL + h - 0.32, zb + T / 2 + 0.012]}><planeGeometry args={[Math.min(w * 0.8, 6), Math.min(w * 0.8, 6) * 192 / 2048]} /><meshStandardMaterial map={nameTex} transparent metalness={cfg.accent === 'noyer' ? 0 : 0.6} roughness={0.3} /></mesh>
        <LogoBadge tex={logo} w={Math.min(1.5, w * 0.3)} pos={[cfg.screen && w >= 5 ? -w * 0.2 : 0, FL + h * 0.5, zb + T / 2]} />
        {cfg.led && <mesh material={M.led} position={[0, FL + h - 0.02, zb + T / 2 + 0.01]}><boxGeometry args={[w, 0.02, 0.02]} /></mesh>}
        {cfg.screen && w >= 5 && <mesh position={[w * 0.22, FL + h * 0.5, zb + T / 2 + 0.03]}>
          <planeGeometry args={[Math.min(2.4, w * 0.3), Math.min(2.4, w * 0.3) * 9 / 16]} />
          <meshStandardMaterial map={scr} emissiveMap={scr} emissive="#ffffff" emissiveIntensity={1.1} color="#000" />
        </mesh>}
      </group>}
      {left && <mesh material={M.main} position={[-w / 2 + T / 2, FL + h / 2, 0]} castShadow receiveShadow><boxGeometry args={[T, h, d]} /></mesh>}
      {right && <mesh material={M.main} position={[w / 2 - T / 2, FL + h / 2, 0]} castShadow receiveShadow><boxGeometry args={[T, h, d]} /></mesh>}
      {left && cfg.screen && w < 5 && <mesh position={[-w / 2 + T + 0.02, FL + h * 0.55, -d * 0.1]} rotation-y={Math.PI / 2}>
        <planeGeometry args={[1.6, 0.9]} /><meshStandardMaterial map={scr} emissiveMap={scr} emissive="#ffffff" emissiveIntensity={1.1} color="#000" />
      </mesh>}

      {/* island: central double-sided totem */}
      {!back && <group>
        <mesh material={M.main} position={[0, FL + (h + 0.4) / 2, -d * 0.12]} castShadow receiveShadow><boxGeometry args={[Math.min(3, w * 0.35), h + 0.4, 0.5]} /></mesh>
        <mesh material={M.accent} position={[0, FL + h + 0.38, -d * 0.12]}><boxGeometry args={[Math.min(3, w * 0.35) + 0.02, 0.06, 0.52]} /></mesh>
        <LogoBadge tex={logo} w={Math.min(1.4, w * 0.25)} pos={[0, FL + h * 0.6, -d * 0.12 + 0.25]} />
        <LogoBadge tex={logo} w={Math.min(1.4, w * 0.25)} pos={[0, FL + h * 0.6, -d * 0.12 - 0.25]} rot={Math.PI} />
      </group>}

      {/* counter */}
      {cfg.counter && <group position={[w / 2 - Math.min(1.3, w * 0.25) - 0.3, FL, d / 2 - 0.65]}>
        <RoundedBox args={[Math.min(2.0, w * 0.4), 1.0, 0.6]} radius={0.05} smoothness={3} position-y={0.5} material={M.main} castShadow />
        <mesh material={M.accent} position-y={1.02}><boxGeometry args={[Math.min(2.0, w * 0.4) + 0.04, 0.04, 0.64]} /></mesh>
        <mesh material={M.accent} position={[0, 0.5, 0.305]}><boxGeometry args={[Math.min(2.0, w * 0.4) * 0.8, 0.05, 0.01]} /></mesh>
      </group>}

      {/* lounge */}
      {cfg.lounge && <group position={[cfg.type === 'ilot' ? -w * 0.22 : -w * 0.12, FL, cfg.type === 'ilot' ? d * 0.18 : -d * 0.1]}>
        <RoundedBox args={[1.9, 0.42, 0.85]} radius={0.1} smoothness={3} position={[0, 0.21, -0.35]} material={M.fabric} castShadow />
        <RoundedBox args={[1.9, 0.5, 0.2]} radius={0.08} smoothness={3} position={[0, 0.55, -0.72]} material={M.fabric} castShadow />
        {!small && <>
          <RoundedBox args={[0.75, 0.42, 0.75]} radius={0.12} smoothness={3} position={[-1.35, 0.21, 0.55]} material={M.fabric2} castShadow />
          <RoundedBox args={[0.75, 0.42, 0.75]} radius={0.12} smoothness={3} position={[1.35, 0.21, 0.55]} material={M.fabric2} castShadow />
        </>}
        <mesh material={M.ivory} position={[0, 0.38, 0.45]} castShadow><cylinderGeometry args={[0.42, 0.42, 0.04, 48]} /></mesh>
        <mesh material={M.accent} position={[0, 0.18, 0.45]}><cylinderGeometry args={[0.05, 0.2, 0.36, 24]} /></mesh>
      </group>}

      {cfg.plants && <>
        <Plant M={M} pos={[cfg.type === 'ilot' ? w / 2 - 0.5 : -w / 2 + 0.55, FL, cfg.type === 'ilot' ? -d / 2 + 0.5 : -d / 2 + 0.55]} />
        <Plant M={M} pos={[cfg.type === 'lineaire' ? w / 2 - 0.5 : w / 2 - 0.45, FL, cfg.type === 'lineaire' ? -d / 2 + 0.55 : d / 2 - 0.45]} s={0.8} />
      </>}

      {/* suspended ring */}
      {cfg.ring && <group position={[0, FL + h + 1.4, 0]}>
        <mesh material={M.main} castShadow><cylinderGeometry args={[Math.min(w, d) * 0.36, Math.min(w, d) * 0.36, 0.7, 64, 1, true]} /></mesh>
        <mesh material={M.accent} position-y={-0.37} rotation-x={Math.PI / 2}><torusGeometry args={[Math.min(w, d) * 0.36, 0.03, 8, 96]} /></mesh>
        {cfg.led && <mesh material={M.led} position-y={-0.39} rotation-x={Math.PI / 2}><torusGeometry args={[Math.min(w, d) * 0.36 - 0.03, 0.012, 6, 96]} /></mesh>}
        {[0, 1, 2, 3].map((k) => <mesh key={k} material={M.steel} position={[Math.cos(k * Math.PI / 2) * Math.min(w, d) * 0.36, 2.5, Math.sin(k * Math.PI / 2) * Math.min(w, d) * 0.36]}><cylinderGeometry args={[0.006, 0.006, 4.4]} /></mesh>)}
      </group>}
    </group>
  );
}

/** keep the whole stand in frame when its size changes */
function CamFit({ span }: { span: number }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  useEffect(() => {
    const t = controls?.target ?? new THREE.Vector3(0, 1.2, 0);
    const dir = camera.position.clone().sub(t).normalize();
    const to = t.clone().add(dir.multiplyScalar(span * 1.45 + 4.5));
    const from = camera.position.clone(); let k = 0; let raf = 0;
    const step = () => { k = Math.min(1, k + 0.04); const e = 1 - Math.pow(1 - k, 3);
      camera.position.lerpVectors(from, to, e); controls?.update(); if (k < 1) raf = requestAnimationFrame(step); };
    step();
    return () => cancelAnimationFrame(raf);
  }, [span, camera, controls]);
  return null;
}

function Env() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const env = makeStudioEnv(gl); scene.environment = env; scene.environmentIntensity = 1.0;
    return () => { env.dispose(); };
  }, [gl, scene]);
  return null;
}

export default function ConfigCanvas({ cfg, active, low }: { cfg: Cfg; active: boolean; low: boolean }) {
  const span = Math.max(cfg.size[0], cfg.size[1]);
  return (
    <Canvas className="config-canvas" dpr={low ? 1 : [1, 1.75]} shadows frameloop={active ? 'always' : 'never'}
      gl={{ antialias: true, preserveDrawingBuffer: true, alpha: true, toneMapping: THREE.AgXToneMapping, toneMappingExposure: 1.1 }}
      camera={{ position: [span * 0.9 + 2, span * 0.55 + 2.5, span + 3], fov: 35, near: 0.1, far: 200 }}>
      <Env />
      <hemisphereLight args={['#fff4e6', '#1a2340', 0.6]} />
      <directionalLight position={[6, 10, 7]} intensity={2.2} color="#ffe9cc" castShadow shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-bias={-0.0004} />
      <directionalLight position={[-8, 5, -6]} intensity={0.6} color="#a9bcff" />
      <Stand cfg={cfg} />
      <CamFit span={span} />
      <ContactShadows position={[0, 0.001, 0]} scale={span * 2.4} blur={2.6} opacity={0.65} far={6} resolution={512} />
      <OrbitControls makeDefault target={[0, 1.2, 0]} autoRotate autoRotateSpeed={0.55} enableDamping
        minDistance={span * 0.6 + 2} maxDistance={span * 2.6 + 6} maxPolarAngle={Math.PI * 0.48} />
    </Canvas>
  );
}
