'use client';
import * as THREE from 'three';
import { Suspense, useEffect, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import Model from './Model';
import CameraRig from './CameraRig';
import Laptop from './Laptop';
import Boothy from './Boothy';
import gsap from 'gsap';
import { B } from '@/lib/shots';
import { story, FREE } from '@/lib/story';
import { setState, state } from '@/lib/store';

function Environment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pm.fromScene(room, 0.04).texture;
    room.dispose();
    scene.environment = env;
    return () => { env.dispose(); pm.dispose(); };
  }, [gl, scene]);
  return null;
}

type L = { light: THREE.Light; base: number };

/** minimal light setup so shaders compile fast on every device */
function Lights() {
  const scene = useThree((s) => s.scene);
  const lights = useMemo(() => {
    const out: L[] = [];
    const add = (l: THREE.Light) => out.push({ light: l, base: l.intensity });
    const g = new THREE.Group();
    const hemi = new THREE.HemisphereLight(0xfff0e0, 0x161214, 0.55); add(hemi); g.add(hemi);
    const key = new THREE.DirectionalLight(0xffd2a1, 1.6);
    key.position.copy(B(-16, -28, 44)); key.target.position.copy(B(0, 0, 0));
    add(key); g.add(key, key.target);
    // warm pavilion lights: only these follow the story (the hall is lit from the start)
    const warm: L[] = [];
    [[-0.5, 1.5, 13, 11], [-0.2, 7.4, 9, 10]].forEach(([x, y, base, dist]) => {
      const p = new THREE.PointLight(0xffb36b, base, dist, 2); p.position.copy(B(x, y, y > 5 ? 2.5 : 3.2)); warm.push({ light: p, base: p.intensity }); g.add(p);
    });
    return { g, out, warm };
  }, []);

  useFrame(() => {
    const s = state.free ? FREE : story(state.progress);
    lights.warm.forEach(({ light, base }, i) => { light.intensity = base * Math.max(0, Math.min(1, s.light * 1.3 - i * 0.06)); });
    // the hall stays lit for the tour, then steps back a little when the pavilion appears
    lights.out.forEach(({ light, base }) => { light.intensity = base * (1 - 0.35 * s.dim); });
    scene.environmentIntensity = 0.28;
  });
  return <primitive object={lights.g} />;
}

/** once the visitor is in the 2D site the canvas is hidden behind it: stop rendering until they scroll back */
function Pause() {
  const setFrameloop = useThree((s) => s.setFrameloop);
  useEffect(() => {
    let running = true;
    const tick = () => {
      const run = !state.site || state.free;
      if (run !== running) { running = run; setFrameloop(run ? 'always' : 'never'); }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [setFrameloop]);
  return null;
}

export default function Scene() {
  return (
    <Canvas
      className="webgl"
      dpr={[1, 1.35]}
      shadows={false}
      gl={{
        antialias: true,
        powerPreference: 'default',
        stencil: false,
        toneMapping: THREE.AgXToneMapping,
        toneMappingExposure: 1,
      }}
      camera={{ fov: 30, near: 0.1, far: 300 }}
      onCreated={({ gl }) => {
        gl.debug.checkShaderErrors = false;
        const el = gl.domElement;
        let timer: ReturnType<typeof setTimeout> | null = null;
        const onLost = (e: Event) => {
          e.preventDefault();
          timer = setTimeout(() => setState({ webglFailed: true }), 1200);
        };
        const onRestored = () => {
          if (timer) { clearTimeout(timer); timer = null; }
        };
        el.addEventListener('webglcontextlost', onLost, false);
        el.addEventListener('webglcontextrestored', onRestored, false);
      }}
    >
      <color attach="background" args={['#0b0a0b']} />
      <fog attach="fog" args={['#0b0a0b', 80, 190]} />
      <Environment />
      <Lights />
      <Suspense fallback={null}>
        <Model />
      </Suspense>
      <Boothy />
      <CameraRig />
      <Laptop />
      <Pause />
    </Canvas>
  );
}
