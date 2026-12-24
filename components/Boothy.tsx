'use client';
import * as THREE from 'three';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import { B } from '@/lib/shots';
import { state, useStore } from '@/lib/store';

/** Boothy, the Exora mascot, greets visitors on the forecourt beside the glass doors, waving ("salam").
 *  Model: boothy/Boothy_wave.glb (baked from boothy.blend: 87k tris, one material, a 3-bone arm rig, action "Wave"). */
const URL = '/models/boothy.glb?v=3';
const HOME = B(3.3, -31.2, 0);            // on the path, right of the carpet, just in front of the doors (Blender coords)
const BASE_YAW = -0.25;                   // faces the path he is watching
const MAX_TURN = 0.75;                    // how far he turns towards the visitor (radians)

function BoothyModel() {
  const group = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF(URL, '/draco/');
  const { actions } = useAnimations(animations, group);
  const yaw = useRef(BASE_YAW);

  useMemo(() => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) { m.frustumCulled = false; }   // a skinned mesh's bounds don't follow the raised arm
    });
  }, [scene]);

  useEffect(() => {
    const a = actions.Wave ?? Object.values(actions)[0];
    a?.reset().setLoop(THREE.LoopRepeat, Infinity).play();
    return () => { a?.stop(); };
  }, [actions]);

  useFrame(({ camera }, dt) => {
    const g = group.current; if (!g) return;
    // only on the forecourt: once the camera is through the doors he is behind it
    g.visible = !state.site && camera.position.z > 27.5;
    if (!g.visible) return;
    const want = Math.atan2(camera.position.x - HOME.x, camera.position.z - HOME.z);
    const target = BASE_YAW + THREE.MathUtils.clamp(want - BASE_YAW, -MAX_TURN, MAX_TURN);
    yaw.current = THREE.MathUtils.damp(yaw.current, target, 2.5, dt);
    g.rotation.y = yaw.current;
  });

  return (
    <group ref={group} position={HOME} rotation={[0, BASE_YAW, 0]}>
      <primitive object={scene} />
    </group>
  );
}

/** loaded once the loading curtain is done, so he never slows the first load */
export default function Boothy() {
  const ready = useStore('ready');
  if (!ready) return null;
  return (
    <Suspense fallback={null}>
      <BoothyModel />
    </Suspense>
  );
}
