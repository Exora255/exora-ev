import * as THREE from 'three';

/**
 * Hides texture repetition on big surfaces (hall floor, carpets): every map is read twice, the second time rotated and
 * rescaled, and the two are blended by a soft noise; a large-scale noise then varies the colour a little, like wear.
 * Call it inside patchReveal's `extra` (it needs vRW, the world position the reveal patch provides).
 */
export function antiTile(shader: THREE.WebGLProgramParametersWithUniforms, macro = 0.25, macroScale = 0.12) {
  const at = (chunk: string, from: string, to: string) => chunk.split(from).join(to);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      float atHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float atNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(atHash(i), atHash(i + vec2(1, 0)), f.x), mix(atHash(i + vec2(0, 1)), atHash(i + vec2(1, 1)), f.x), f.y);
      }
      vec4 antiTile(sampler2D t, vec2 uv) {
        float k = smoothstep(0.3, 0.7, atNoise(uv * 0.85 + 3.1));
        vec2 uv2 = mat2(0.8, -0.6, 0.6, 0.8) * uv * 0.83 + vec2(0.37, 0.71);
        return mix(texture2D(t, uv), texture2D(t, uv2), k);
      }`)
    .replace('#include <map_fragment>', at(THREE.ShaderChunk.map_fragment, 'texture2D( map, vMapUv )', 'antiTile( map, vMapUv )') + `
      float atM = atNoise(vRW.xz * ${macroScale.toFixed(4)}) * 0.65 + atNoise(vRW.xz * ${(macroScale * 3.7).toFixed(4)}) * 0.35;
      diffuseColor.rgb *= 1.0 + (atM - 0.5) * ${(macro * 2).toFixed(3)};`)
    .replace('#include <normal_fragment_maps>', at(THREE.ShaderChunk.normal_fragment_maps, 'texture2D( normalMap, vNormalMapUv )', 'antiTile( normalMap, vNormalMapUv )'))
    .replace('#include <roughnessmap_fragment>', at(THREE.ShaderChunk.roughnessmap_fragment, 'texture2D( roughnessMap, vRoughnessMapUv )', 'antiTile( roughnessMap, vRoughnessMapUv )'));
}
