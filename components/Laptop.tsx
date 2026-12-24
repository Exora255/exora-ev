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
import { INTRO } from '@/lib/site-content';

/** what the screen shows from afar, before the real page (DOM) is laid over it: the site's opening, with the still of the stand */
function screenTexture() {
  const c = document.createElement('canvas'); c.width = 1288; c.height = 800;
  const g = c.getContext('2d')!;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const css = getComputedStyle(document.documentElement);
  const serif = css.getPropertyValue('--f-serif') || 'Georgia, serif';
  const img = new Image(), mark = new Image();
  const draw = () => {   // the opening (components/site/Opening.tsx), lit
    g.fillStyle = '#000'; g.fillRect(0, 0, 1288, 800); g.textAlign = 'left';
    if (mark.complete && mark.naturalWidth) g.drawImage(mark, 50, 19, 40 * mark.naturalWidth / mark.naturalHeight, 40);
    g.fillStyle = '#f5eee5'; g.font = `400 46px ${serif}`; g.fillText(INTRO.lines.join(' '), 50, 138);
    const face = g.createLinearGradient(0, 160, 0, 296); face.addColorStop(0, '#fffaf0'); face.addColorStop(0.6, '#f1e6d3'); face.addColorStop(1, '#a3978a');
    g.fillStyle = face; g.font = `400 142px ${serif}`; g.fillText(INTRO.word, 47, 268);
    if (img.complete && img.naturalWidth) g.drawImage(img, 600, 118, 682, 476);
    t.needsUpdate = true;
  };
  draw();
  img.onload = mark.onload = draw; img.src = '/site/intro/stand.webp?v=4'; mark.src = '/site/exora-mark.webp?v=1';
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
