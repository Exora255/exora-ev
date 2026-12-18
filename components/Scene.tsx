'use client';
import * as THREE from 'three';
import { Suspense, useEffect, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, ToneMapping } from '@react-three/postprocessing';
import { ShaderPass, ToneMappingMode } from 'postprocessing';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import Model from './Model';
import CameraRig from './CameraRig';
import Laptop from './Laptop';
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

/** A single NaN/Inf pixel in the HDR buffer would be smeared over the whole frame by the bloom blur: zero them first. */
function makeGuard() {
  return new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { inputBuffer: { value: null } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `uniform sampler2D inputBuffer; varying vec2 vUv;
      void main(){ vec4 c = texture2D(inputBuffer, vUv);
        if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0);
        gl_FragColor = vec4(min(c.rgb, vec3(64.0)), 1.0); }`,
    depthWrite: false, depthTest: false,
  }), 'inputBuffer');
}

type L = { light: THREE.Light; base: number };

/** few, cheap lights (LED glow comes from emissive + bloom); all ramp up with the "lumière" beat */
function Lights({ low }: { low: boolean }) {
  const scene = useThree((s) => s.scene);
  const lights = useMemo(() => {
    const out: L[] = [];
    const add = (l: THREE.Light, extra?: THREE.Object3D) => { out.push({ light: l, base: l.intensity }); return extra; };
    const g = new THREE.Group();
    const hemi = new THREE.HemisphereLight(0xfff0e0, 0x161214, low ? 0.55 : 0.45); add(hemi); g.add(hemi);
    const key = new THREE.DirectionalLight(0xffd2a1, 1.6);
    key.position.copy(B(-16, -28, 44)); key.target.position.copy(B(0, 0, 0));
    key.castShadow = !low; key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 120 });
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    add(key); g.add(key, key.target);
    if (!low) {
      const fill = new THREE.DirectionalLight(0xd9e2ff, 0.35); fill.position.copy(B(15, 10, 18)); add(fill); g.add(fill);
    }
    // warm pavilion lights: only these follow the story (the hall is lit from the start)
    const warm: L[] = [];
    const warmList = low
      ? [[-0.5, 1.5, 13, 11], [-0.2, 7.4, 9, 10]]
      : [
          [-3.5, 1.6, 9, 7], [2.4, 1.8, 9, 7], [-0.7, -2.9, 9, 7], [4.1, -2.9, 9, 7],
          [-3.3, 7.4, 2.8, 7],   // softer over the boardroom table so laptops don't blow out
          [3.1, 7.4, 9, 7],
        ];
    warmList.forEach(([x, y, base, dist]) => {
      const p = new THREE.PointLight(0xffb36b, base, dist, 2); p.position.copy(B(x, y, y > 5 ? 2.5 : 3.2)); warm.push({ light: p, base: p.intensity }); g.add(p);
    });
    // cool white pools on the custom stands nearest to the tour (skipped in low mode to keep shader light count minimal)
    if (!low) {
      [[-19.5, -14.2], [-12.5, -14.5], [-19, -1.5], [-12, 1.5], [15.5, -14], [19.5, -1.5], [17, 10]].forEach(([x, y]) => {
        const s = new THREE.SpotLight(0xf4f6ff, 110, 17, 0.62, 0.6, 2);
        s.position.copy(B(x, y, 9.5)); s.target.position.copy(B(x, y, 0)); add(s); g.add(s, s.target);
      });
    }
    return { g, out, warm };
  }, [low]);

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

export default function Scene({ low }: { low: boolean }) {
  const guard = useMemo(makeGuard, []);
  const q = new URLSearchParams(location.search);
  const ms = q.get('ms') !== null ? Number(q.get('ms')) : (low ? 0 : 4);
  const bloom = q.get('bloom') !== '0';
  const sh = q.get('sh') !== '0' && !low;
  return (
    <Canvas
      className="webgl"
      dpr={low ? [1, 1.35] : [1, 1.75]}
      shadows={sh}
      flat={!low}
      gl={{
        antialias: low,
        powerPreference: low ? 'default' : 'high-performance',
        stencil: false,
        ...(low ? { toneMapping: THREE.AgXToneMapping, toneMappingExposure: 1 } : {}),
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
      <Lights low={low} />
      <Suspense fallback={null}>
        <Model low={low} />
      </Suspense>
      <CameraRig />
      <Laptop />
      <Pause />
      {low ? null : !bloom ? (
        <EffectComposer multisampling={ms}>
          <ToneMapping mode={ToneMappingMode.AGX} />
        </EffectComposer>
      ) : (
        <EffectComposer multisampling={ms}>
          <primitive object={guard} />
          <Bloom mipmapBlur luminanceThreshold={0.95} luminanceSmoothing={0.15} intensity={0.75} radius={0.7} />
          <ToneMapping mode={ToneMappingMode.AGX} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
