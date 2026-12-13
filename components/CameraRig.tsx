'use client';
import * as THREE from 'three';
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { easing } from 'maath';
import { POS_CURVE, TGT_CURVE, curveParam, fovAt, shiftAt, diveBlend } from '@/lib/shots';
import { SCREEN_ASPECT } from '@/lib/laptop';
import { state, useStore } from '@/lib/store';

/** Scroll -> spline camera with holds, damped, with a light pointer parallax. */
export default function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const shift = useRef(new THREE.Vector2());
  const free = useStore('free');
  const look = useRef(TGT_CURVE.getPoint(0));
  const pos = useRef(new THREE.Vector3());
  const tgt = useRef(new THREE.Vector3());
  const mouse = useRef(new THREE.Vector2());
  const par = useRef(new THREE.Vector2());

  useEffect(() => {
    POS_CURVE.getPoint(0, camera.position);
    camera.lookAt(look.current);
    const onMove = (e: PointerEvent) => mouse.current.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [camera]);

  useFrame((_, dt) => {
    if (state.free) { if (camera.view?.enabled) camera.clearViewOffset(); return; }
    const u = curveParam(state.progress);
    // keep the subject beside the text card: shift the picture (on phones the cards sit at the bottom, so shift up)
    const [sx, sy] = shiftAt(u);
    const narrow = size.width < 760;
    const want = narrow ? new THREE.Vector2(0, sx !== 0 || sy !== 0 ? 0.14 : 0) : new THREE.Vector2(sx, sy);
    shift.current.x = THREE.MathUtils.damp(shift.current.x, want.x, 4, dt);
    shift.current.y = THREE.MathUtils.damp(shift.current.y, want.y, 4, dt);
    camera.setViewOffset(size.width, size.height, -shift.current.x * size.width, shift.current.y * size.height, size.width, size.height);
    POS_CURVE.getPoint(u, pos.current);
    TGT_CURVE.getPoint(u, tgt.current);
    // parallax proportional to the shot distance (a few cm inside, ~1 m on wide shots)
    par.current.lerp(mouse.current, 0.05);
    const dive = diveBlend(u);
    const d = pos.current.distanceTo(tgt.current) * 0.025 * (1 - dive);     // no parallax once we dive into the laptop screen
    const right = new THREE.Vector3().subVectors(tgt.current, pos.current).cross(camera.up).normalize();
    pos.current.addScaledVector(right, par.current.x * d).add(new THREE.Vector3(0, -par.current.y * d * 0.6, 0));
    easing.damp3(camera.position, pos.current, 0.28, dt);
    easing.damp3(look.current, tgt.current, 0.28, dt);
    camera.lookAt(look.current);
    // portrait windows: widen the lens during the dive so the screen's width (not its height) fills the frame at the end
    let fov = fovAt(u);
    const aspect = size.width / size.height;
    if (dive > 0 && aspect < SCREEN_ASPECT) {
      const wide = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * (SCREEN_ASPECT / aspect)));
      fov = THREE.MathUtils.lerp(fov, wide, dive);
    }
    camera.fov = dive > 0 ? fov : THREE.MathUtils.damp(camera.fov, fov, 6, dt);
    camera.updateProjectionMatrix();
  });

  return free ? (
    <OrbitControls makeDefault enableDamping target={look.current.clone()} maxPolarAngle={Math.PI * 0.49}
      minDistance={2} maxDistance={110} />
  ) : null;
}
