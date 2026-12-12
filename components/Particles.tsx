'use client';
import * as THREE from 'three';
import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import { revealUniforms, REVEAL_GLSL } from '@/lib/reveal';
import { story, FREE } from '@/lib/story';
import { state } from '@/lib/store';

const vert = /* glsl */ `
  uniform float uMorph, uTime, uSize, uPR, uReveal, uShow; uniform vec2 uCenter;
  attribute vec3 aStart; attribute float aRand;
  varying vec3 vColor; varying float vAlpha;
  ${REVEAL_GLSL}
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  void main() {
    // swirling galaxy above the hall
    vec3 s = aStart;
    float r = length(s.xz);
    s.xz = rot(uTime * 0.6 / sqrt(r + 1.0) + aRand * 0.2) * s.xz;
    s.y += sin(uTime * 0.7 + aRand * 30.0) * 0.25;
    // staggered flight to the pavilion surface
    float m = smoothstep(0.0, 1.0, clamp(uMorph * 1.45 - aRand * 0.45, 0.0, 1.0));
    vec3 mid = mix(s, position, 0.5) + vec3(0.0, 3.0 * (1.0 - aRand), 0.0);
    vec3 p = mix(mix(s, mid, m), mix(mid, position, m), m);           // quadratic arc
    p += m * (1.0 - m) * vec3(sin(aRand * 91.0), 0.0, cos(aRand * 57.0)) * 1.5;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = min(uSize * uPR * (0.45 + aRand) * (20.0 / -mv.z), 14.0 * uPR);
    vColor = mix(vec3(1.0, 0.74, 0.42), color, m);
    float twinkle = 0.65 + 0.35 * sin(uTime * 2.0 + aRand * 40.0);
    float behindFront = smoothstep(-0.4, 1.0, revealDist(p) - uReveal);   // vanish where the real model appears
    vAlpha = twinkle * behindFront * max(uShow, step(0.001, uMorph));
  }`;
const frag = /* glsl */ `
  varying vec3 vColor; varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    if (a * vAlpha < 0.01) discard;
    gl_FragColor = vec4(vColor * 1.6, a * a * vAlpha * 0.7);
  }`;

export default function Particles({ structure, floor, low }: { structure: THREE.BufferGeometry; floor: THREE.BufferGeometry; low: boolean }) {
  const pr = useThree((s) => s.gl.getPixelRatio());

  const { geometry, material } = useMemo(() => {
    const N = low ? 14000 : 38000;
    const nFloor = Math.round(N * 0.18);
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), start = new Float32Array(N * 3), rnd = new Float32Array(N);
    const p = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
    const sample = (geo: THREE.BufferGeometry, from: number, to: number) => {
      const s = new MeshSurfaceSampler(new THREE.Mesh(geo)).build();
      for (let i = from; i < to; i++) {
        s.sample(p, n, c);
        pos.set([p.x, p.y, p.z], i * 3); col.set([c.r, c.g, c.b], i * 3);
      }
    };
    sample(structure, 0, N - nFloor);
    sample(floor, N - nFloor, N);
    for (let i = 0; i < N; i++) {
      const r = 1.5 + Math.pow(Math.random(), 0.75) * 10, a = Math.random() * Math.PI * 2;
      const h = 7 + (Math.random() + Math.random() + Math.random() - 1.5) * 2.0 * (1 - r / 14);
      start.set([Math.cos(a) * r, h, Math.sin(a) * r * 0.85], i * 3);
      rnd[i] = Math.random();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geometry.setAttribute('aStart', new THREE.BufferAttribute(start, 3));
    geometry.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 40);
    const material = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, vertexColors: true,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uShow: { value: 0 }, uMorph: { value: 0 }, uTime: { value: 0 }, uSize: { value: 5.5 }, uPR: { value: pr },
        uReveal: revealUniforms.uReveal, uCenter: revealUniforms.uCenter },
    });
    return { geometry, material };
  }, [structure, floor, low, pr]);

  useFrame((_, dt) => {
    const u = material.uniforms;
    u.uTime.value += Math.min(dt, 0.05);
    const s = state.free ? FREE : story(state.progress);
    u.uMorph.value = s.morph; u.uShow.value = s.show;
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}
