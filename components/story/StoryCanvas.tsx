'use client';
import * as THREE from 'three';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, ToneMapping } from '@react-three/postprocessing';
import { ShaderPass, ToneMappingMode } from 'postprocessing';
import { makeStudioEnv } from '@/lib/studioEnv';
import { easing } from 'maath';
import Stand from './Stand';
import { POS_CURVE, TGT_CURVE, curveParam, fovAt } from '@/lib/shots';
import { story } from '@/lib/story';
import { state, useStore } from '@/lib/store';
import { B, PLATFORM, logoPx } from '@/lib/plan';
import { logoRect, dimLabels } from '@/lib/screenRef';

function Environment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const env = makeStudioEnv(gl);
    scene.environment = env; scene.environmentIntensity = 0.8;
    return () => { env.dispose(); };
  }, [gl, scene]);
  return null;
}

/** navy blueprint floor: fine grid that fades once the lights come on */
function Floor() {
  const { mat, u } = useMemo(() => {
    const u = { uGrid: { value: 1 } };
    const mat = new THREE.MeshStandardMaterial({ color: '#060b1a', roughness: 0.6, metalness: 0.0 });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uGrid = u.uGrid;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uGrid;')
        .replace('#include <tonemapping_fragment>', `
          vec2 g = vW.xz;
          vec2 f1 = abs(fract(g * 2.0 - 0.5) - 0.5) / fwidth(g * 2.0);
          vec2 f2 = abs(fract(g * 0.5 - 0.5) - 0.5) / fwidth(g * 0.5);
          float minor = 1.0 - min(min(f1.x, f1.y), 1.0);
          float major = 1.0 - min(min(f2.x, f2.y), 1.0);
          float r = length(vW.xz);
          float fade = smoothstep(34.0, 6.0, r);
          vec3 lineCol = vec3(0.55, 0.62, 0.85);
          gl_FragColor.rgb += lineCol * (minor * 0.03 + major * 0.075) * fade * uGrid;
          gl_FragColor.rgb += vec3(0.04, 0.06, 0.13) * smoothstep(16.0, 0.0, r) * (0.4 + 0.6 * uGrid);
          #include <tonemapping_fragment>`);
    };
    return { mat, u };
  }, []);
  useFrame(() => { u.uGrid.value = 1 - 0.75 * story(state.progress, state.auto).light; });
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.002} receiveShadow material={mat}>
      <circleGeometry args={[70, 64]} />
    </mesh>
  );
}

type L = { light: THREE.Light; base: number; min: number };
function Lights({ low }: { low: boolean }) {
  const scene = useThree((s) => s.scene);
  const rig = useMemo(() => {
    const g = new THREE.Group(); const out: L[] = [];
    const add = (l: THREE.Light, min = 0) => { out.push({ light: l, base: l.intensity, min }); g.add(l); };
    add(new THREE.HemisphereLight(0xdfe6ff, 0x0a0f1e, 0.5), 0.35);
    const key = new THREE.DirectionalLight(0xffe2b8, 2.4);
    key.position.copy(B(-9, -12, 16)); key.target.position.set(0, 0, 0); g.add(key.target);
    key.castShadow = !low; key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 2, far: 45 });
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
    add(key, 0.45);
    const rim = new THREE.DirectionalLight(0x9fb6ff, 0.9); rim.position.copy(B(8, 12, 8)); add(rim, 0.6);
    [[-0.9, 0.9, 2.5, 6], [3.6, 2.0, 2.4, 4], [0.5, -2.9, 2.0, 3]].forEach(([x, y, z, i]) => {
      const p = new THREE.PointLight(0xffb978, i, 6.5, 2); p.position.copy(B(x, y, z)); add(p, 0);
    });
    const spot = new THREE.SpotLight(0xffe6c4, 60, 30, 0.5, 0.7, 1.6); spot.position.copy(B(6, -8, 12));
    spot.target.position.copy(B(0, 0.5, 1)); g.add(spot.target); add(spot, 0);
    return { g, out };
  }, [low]);
  useFrame(() => {
    const k = story(state.progress, state.auto).light;
    rig.out.forEach(({ light, base, min }) => { light.intensity = base * (min + (1 - min) * k); });
    scene.environmentIntensity = 0.55 + 0.45 * k;
  });
  return <primitive object={rig.g} />;
}

const v = new THREE.Vector3();
function project(p: THREE.Vector3, cam: THREE.Camera, w: number, h: number) {
  v.copy(p).project(cam); return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
}
const L0 = logoPx(0, 0, 1.6), L1 = logoPx(1489, 790, 1.6);
const DW = B(0, PLATFORM.cy - PLATFORM.d / 2 - 0.9, 0.0), DD = B(PLATFORM.w / 2 + 0.9, PLATFORM.cy, 0.0);

function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const look = useRef(TGT_CURVE.getPoint(0));
  const pos = useRef(new THREE.Vector3()), tgt = useRef(new THREE.Vector3());
  const mouse = useRef(new THREE.Vector2()), par = useRef(new THREE.Vector2());
  useEffect(() => {
    POS_CURVE.getPoint(0, camera.position); camera.lookAt(look.current);
    const onMove = (e: PointerEvent) => mouse.current.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [camera]);
  useFrame((_, dt) => {
    const u = curveParam(state.progress);
    POS_CURVE.getPoint(u, pos.current); TGT_CURVE.getPoint(u, tgt.current);
    const sky = story(state.progress).sky;
    par.current.lerp(mouse.current, 0.05);
    const d = pos.current.distanceTo(tgt.current) * 0.022 * (1 - sky);
    const right = new THREE.Vector3().subVectors(tgt.current, pos.current).cross(camera.up).normalize();
    pos.current.addScaledVector(right, par.current.x * d).y -= par.current.y * d * 0.6;
    easing.damp3(camera.position, pos.current, 0.3, dt);
    easing.damp3(look.current, tgt.current, 0.3, dt);
    camera.lookAt(look.current);
    camera.fov = THREE.MathUtils.damp(camera.fov, fovAt(u), 6, dt);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const a = project(L0, camera, size.width, size.height), b = project(L1, camera, size.width, size.height);
    Object.assign(logoRect, { x0: a.x, y0: a.y, x1: b.x, y1: b.y, ok: true });
    Object.assign(dimLabels.w, project(DW, camera, size.width, size.height));
    Object.assign(dimLabels.d, project(DD, camera, size.width, size.height));
  });
  return null;
}

/** NaN/Inf guard before bloom (a single bad pixel would be smeared over the frame) */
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

function ShadowManual() {
  const gl = useThree((s) => s.gl);
  useEffect(() => { gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; }, [gl]);
  return null;
}

export default function StoryCanvas({ low }: { low: boolean }) {
  const active = useStore('storyActive');
  const guard = useMemo(makeGuard, []);
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const bloom = q?.get('bloom') !== '0';
  const ms = q?.get('ms') ? Number(q.get('ms')) : 2;
  return (
    <Canvas className="webgl" dpr={low ? 1 : [1, 1.5]} shadows={!low} flat frameloop={active ? 'always' : 'never'}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }} camera={{ fov: 32, near: 0.1, far: 200 }}>
      <color attach="background" args={['#070b16']} />
      <fog attach="fog" args={['#070b16', 55, 150]} />
      <Environment />
      <ShadowManual />
      <Lights low={low} />
      <Floor />
      <Suspense fallback={null}><Stand low={low} /></Suspense>
      <CameraRig />
      {low || !bloom ? (
        <EffectComposer multisampling={low ? 0 : ms}><ToneMapping mode={ToneMappingMode.AGX} /></EffectComposer>
      ) : (
        <EffectComposer multisampling={ms}>
          <primitive object={guard} />
          <Bloom mipmapBlur luminanceThreshold={1.1} luminanceSmoothing={0.25} intensity={0.55} radius={0.6} />
          <ToneMapping mode={ToneMappingMode.AGX} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
