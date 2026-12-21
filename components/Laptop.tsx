'use client';
import * as THREE from 'three';
import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { B } from '@/lib/shots';
import { LAPTOP, SCREEN } from '@/lib/laptop';
import { applyDive } from '@/lib/dive';
import { story, REVEAL_MAX } from '@/lib/story';
import { state } from '@/lib/store';

/** what the screen shows from afar, before the real page (DOM) is laid over it: the same picture and words as the hero */
function screenTexture() {
  const c = document.createElement('canvas'); c.width = 1288; c.height = 800;
  const g = c.getContext('2d')!;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const css = getComputedStyle(document.documentElement);
  const serif = css.getPropertyValue('--f-serif') || 'Georgia, serif';
  const draw = (img?: HTMLImageElement) => {
    g.fillStyle = '#0b0a0b'; g.fillRect(0, 0, 1288, 800);
    if (img) {   // object-fit: cover, as in the page
      const k = Math.max(1288 / img.width, 800 / img.height), w = img.width * k, h = img.height * k;
      g.drawImage(img, (1288 - w) / 2 + 1288 * 0.14, (800 - h) / 2, w, h);   // slid right as in the page (--hx)
      const fade = g.createLinearGradient(1288 * 0.14, 0, 1288 * 0.48, 0);
      fade.addColorStop(0, '#0b0a0b'); fade.addColorStop(1, 'rgba(11,10,11,0)');
      g.fillStyle = fade; g.fillRect(0, 0, 1288 * 0.48, 800);
    }
    const sh = g.createLinearGradient(0, 0, 1288, 0);
    sh.addColorStop(0, 'rgba(8,8,10,.86)'); sh.addColorStop(0.3, 'rgba(8,8,10,.62)'); sh.addColorStop(0.62, 'rgba(8,8,10,0)');
    g.fillStyle = sh; g.fillRect(0, 0, 1288, 800);
    g.textAlign = 'left';
    g.fillStyle = 'rgba(245,238,229,.85)'; g.font = `400 40px ${serif}`; g.fillText('Exora', 56, 76);
    g.fillStyle = '#f5eee5'; g.font = `400 92px ${serif}`; g.fillText('DES STANDS', 56, 560);
    g.fillStyle = '#e3c48f'; g.font = `italic 400 92px ${serif}`; g.fillText('dont on se souvient.', 56, 650);
    t.needsUpdate = true;
  };
  draw();
  const img = new Image(); img.onload = () => draw(img); img.src = '/site/hero.jpg?v=2';
  return t;
}

const LOCAL = [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const;   // top-left, top-right, bottom-right, bottom-left

export default function Laptop() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { alu, dark, deck, glass } = useMemo(() => ({
    alu: new THREE.MeshStandardMaterial({ color: '#a7a9ae', metalness: 0.85, roughness: 0.34 }),
    dark: new THREE.MeshStandardMaterial({ color: '#0b0b0d', metalness: 0.2, roughness: 0.18 }),
    deck: new THREE.MeshStandardMaterial({ color: '#2b2c30', metalness: 0.5, roughness: 0.5 }),
    glass: new THREE.MeshBasicMaterial({ map: screenTexture() }),
  }), []);
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), view: new THREE.Vector3(), q: new Array<number>(8) }), []);
  const screenRef = useMemo(() => ({ current: null as THREE.Mesh | null }), []);
  const groupRef = useMemo(() => ({ current: null as THREE.Group | null }), []);

  useFrame(() => {
    const g = groupRef.current, scr = screenRef.current; if (!g || !scr) return;
    // the laptop belongs to our pavilion: it appears with it
    g.visible = state.free || story(state.progress).reveal >= REVEAL_MAX * 0.98;
    if (state.free || !g.visible) { applyDive(null, 0); return; }
    camera.updateMatrixWorld();
    scr.updateWorldMatrix(true, false);
    let ok = true;
    LOCAL.forEach(([sx, sy], i) => {
      const v = tmp.v.set((sx * SCREEN.w) / 2, (sy * SCREEN.h) / 2, 0).applyMatrix4(scr.matrixWorld);
      const viewZ = tmp.view.copy(v).applyMatrix4(camera.matrixWorldInverse).z;
      if (viewZ > -camera.near) ok = false;
      v.project(camera);
      tmp.q[2 * i] = ((v.x + 1) / 2) * innerWidth;
      tmp.q[2 * i + 1] = ((1 - v.y) / 2) * innerHeight;
    });
    applyDive(ok ? tmp.q : null, state.progress);
  });

  const L = LAPTOP;
  const p = B(L.x, L.y, L.z);
  const tilt = THREE.MathUtils.degToRad(-L.tilt);
  return (
    <group ref={(o) => { groupRef.current = o; }} position={p}>
      {/* base: faces +z in three = towards the visitor (Blender -y) */}
      <RoundedBox args={[L.baseW, L.baseH, L.baseD]} radius={0.005} smoothness={3} position={[0, L.baseH / 2, 0]} material={alu} />
      <mesh position={[0, L.baseH + 0.0004, -0.03]} rotation={[-Math.PI / 2, 0, 0]} material={deck}>
        <planeGeometry args={[0.29, 0.11]} />
      </mesh>
      <mesh position={[0, L.baseH + 0.0004, 0.068]} rotation={[-Math.PI / 2, 0, 0]} material={dark}>
        <planeGeometry args={[0.12, 0.072]} />
      </mesh>
      {/* lid, hinged at the back edge */}
      <group position={[0, L.baseH, -L.baseD / 2]} rotation={[tilt, 0, 0]}>
        <RoundedBox args={[L.baseW, L.lidH, L.lidT]} radius={0.0028} smoothness={3} position={[0, L.lidH / 2, -L.lidT / 2]} material={alu} />
        <mesh position={[0, L.lidH / 2, 0.0002]} material={dark}>
          <planeGeometry args={[L.baseW - 0.006, L.lidH - 0.006]} />
        </mesh>
        <mesh ref={(o) => { screenRef.current = o; }} position={[0, L.lidH / 2 + L.screenUp, 0.0005]} material={glass}>
          <planeGeometry args={[SCREEN.w, SCREEN.h]} />
        </mesh>
      </group>
    </group>
  );
}
