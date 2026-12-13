import * as THREE from 'three';

/** Uniforms shared by every patched material.
 *  "ours" materials (pavilion + lounges) materialise along a radial front from the pavilion (uReveal).
 *  "hall" materials (the other stands, the hall, the carpet) are always there and fade toward a cold grey (uDim). */
export const revealUniforms = {
  uReveal: { value: 0 },
  uEdge: { value: 1 },
  uDim: { value: 0 },
  uCenter: { value: new THREE.Vector2(0, -1) },   // three x,z of Blender (0, 1): between the frame and the suite
};

/** distance used by both the materials and the particles */
export const REVEAL_GLSL = /* glsl */ `
  float revealDist(vec3 w) { return length(w.xz - uCenter) + max(w.y, 0.0) * 0.55; }
`;

export type Kind = 'ours' | 'hall' | 'road' | 'shell';   // shell = walls and ceiling of the hall: they step back less than the other stands

export function patchReveal(mat: THREE.Material, kind: Kind, extra?: (shader: THREE.WebGLProgramParametersWithUniforms) => void, key = '') {
  const ours = kind === 'ours';
  const m = mat as THREE.MeshStandardMaterial;
  if (m.userData.revealPatched) return;
  m.userData.revealPatched = true;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, revealUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRW; uniform float uReveal; uniform float uEdge; uniform float uDim; uniform vec2 uCenter;
        ${REVEAL_GLSL}
        #define DIM_K ${kind === 'road' ? '0.0' : kind === 'shell' ? '0.45' : '1.0'}`)
      .replace('#include <clipping_planes_fragment>', ours ? `#include <clipping_planes_fragment>
        float rv = uReveal - revealDist(vRW);
        if (rv < 0.0) discard;` : '#include <clipping_planes_fragment>')
      .replace('#include <tonemapping_fragment>', ours ? `
        gl_FragColor.rgb += vec3(1.0, 0.62, 0.3) * exp(-rv * 2.5) * 4.0 * uEdge;
        #include <tonemapping_fragment>` : `
        float lum = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        vec3 cold = mix(vec3(lum), gl_FragColor.rgb, 0.3) * vec3(0.88, 0.92, 1.0) * 0.5;   // keeps a hint of colour
        gl_FragColor.rgb = mix(gl_FragColor.rgb, cold, uDim * DIM_K);
        #include <tonemapping_fragment>`);
    extra?.(shader);
  };
  m.customProgramCacheKey = () => 'reveal-' + kind + (extra ? '-x' + key : '');
  m.needsUpdate = true;
}
