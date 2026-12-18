import * as THREE from 'three';
import ENT from './entrance-lights.json';

/**
 * The entrance (objects named "Ext_", scripts/exora/entrance.py) is a night scene with its own light:
 *  - stone, paving, carpet, planters: lit only by a lightmap baked in Cycles (scripts/exora/bake_entrance.py)
 *  - plants, metal work: lit by the same lamps, given here as a short list of point lights (no shadows), plus a cool night fill
 *  - glass: mostly reflection
 * None of them takes the hall's realtime lights or its bright environment as diffuse light: that is what made it look flat.
 */
export const DOOR_TRAVEL: number = ENT.doorTravel;   // metres each sliding leaf travels
const LIGHTS = ENT.lights as number[][];             // [x, y, z (Blender), r, g, b, intensity]
const N = LIGHTS.length;
const LOW_STEP = 2;                                  // low mode evaluates half the entrance lights for fast foliage shaders
const N_LOW = Math.ceil(N / LOW_STEP);

export const entUniforms = {
  uEntPos: { value: LIGHTS.map((l) => new THREE.Vector3(l[0], l[2], -l[1])) },
  uEntCol: { value: LIGHTS.map((l) => new THREE.Vector3(l[3], l[4], l[5]).multiplyScalar(l[6])) },
  uEntAmb: { value: new THREE.Vector3(0.016, 0.022, 0.038) },   // moonlit sky
  uEntExp: { value: 1 },                                        // exposure of the baked light
};

const makeEntGlsl = (step: number, count: number) => /* glsl */ `
  uniform vec3 uEntPos[${N}]; uniform vec3 uEntCol[${N}]; uniform vec3 uEntAmb; uniform float uEntExp;
  vec3 entLight(vec3 p, vec3 n, float wrap) {
    vec3 s = uEntAmb * (0.65 + 0.35 * n.y);
    for (int i = 0; i < ${count}; i++) {
      int k = i * ${step};
      vec3 d = uEntPos[k] - p; float r2 = dot(d, d);
      s += uEntCol[k] * ${step.toFixed(1)} * max((dot(n, d) * inversesqrt(r2) + wrap) / (1.0 + wrap), 0.0) / (r2 + 0.6);
    }
    return s;
  }`;

const GLSL_HIGH = makeEntGlsl(1, N);
const GLSL_LOW = makeEntGlsl(LOW_STEP, N_LOW);

type Shader = THREE.WebGLProgramParametersWithUniforms;

/** lightmapped surfaces: the bake is the only diffuse light, the hall's lamps leave no highlight outside */
export function patchBaked(shader: Shader) {
  Object.assign(shader.uniforms, entUniforms);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + GLSL_HIGH)
    .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #ifdef USE_LIGHTMAP
        irradiance = texture2D(lightMap, vLightMapUv).rgb * lightMapIntensity * uEntExp;
      #endif
      iblIrradiance = vec3(0.0); radiance = vec3(0.0);`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directDiffuse = vec3(0.0); reflectedLight.directSpecular = vec3(0.0);
      #ifdef USE_SHEEN
        sheenSpecularDirect = vec3(0.0);   // the hall's lamps do not reach outside
      #endif`);
}

/** plants and unbaked parts: the entrance's own lamps as point lights; wrap > 0 lets light round the foliage */
export const patchLit = (wrap: number, foliage: boolean, low = false) => (shader: Shader) => {
  Object.assign(shader.uniforms, entUniforms);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + (low ? GLSL_LOW : GLSL_HIGH))
    // scene.environment ignores material.envMapIntensity: the bright room is cut here (metal keeps a little so it still reads as metal)
    .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance = vec3(0.0); iblIrradiance = vec3(0.0); radiance *= step(0.2, material.metalness) * 1.2;')
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directDiffuse = vec3(0.0); reflectedLight.directSpecular = vec3(0.0);
      reflectedLight.indirectDiffuse = entLight(vRW, inverseTransformDirection(normal, viewMatrix), ${wrap.toFixed(2)}) * material.diffuseColor * uEntExp;`);
  // leaves are cards with normals leaning out of the crown: both faces take the same light
  if (foliage) {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;'));
    if (!low) {
      // far away the small mip levels average the leaves' alpha below the cut and the crown thins out: raise it with the mip level
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef USE_MAP
        { vec2 tsz = vec2(textureSize(map, 0)); vec2 ddx = dFdx(vMapUv) * tsz, ddy = dFdy(vMapUv) * tsz;
          diffuseColor.a *= 1.0 + 0.45 * max(0.0, 0.5 * log2(max(dot(ddx, ddx), dot(ddy, ddy)))); }
        #endif`);
    }
  }
};

/** glass: what it reflects stays visible however clear it is */
export function patchGlass(shader: Shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance *= 1.6;')
    .replace('#include <opaque_fragment>', `
    totalSpecular = reflectedLight.indirectSpecular;
    float gA = clamp(diffuseColor.a + dot(totalSpecular, vec3(0.3333)) * 1.6, 0.0, 1.0);
    outgoingLight = (totalDiffuse * diffuseColor.a + totalSpecular) / max(gA, 1e-3);
    diffuseColor.a = gA;
    #include <opaque_fragment>`);
}

/** box-projected UVs from the world position: stone textures keep their real size on every face (three: y up) */
export function boxUV(geo: THREE.BufferGeometry, tile: number) {
  const p = geo.attributes.position as THREE.BufferAttribute, n = geo.attributes.normal as THREE.BufferAttribute, uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) / tile, p.getZ(i) / tile);
    else if (ax > az) uv.setXY(i, p.getZ(i) / tile, p.getY(i) / tile);
    else uv.setXY(i, p.getX(i) / tile, p.getY(i) / tile);
  }
  uv.needsUpdate = true;
}

export const FOLIAGE = /^Ext_(Tree_Leaves|Shrub|Flower)/;
export const isGlass = (name: string) => name.startsWith('Glass_Clear');

/** real stone on the entrance's flat-coloured materials (textures: scripts/exora/prep_textures.py) */
export function dressExt(m: THREE.MeshStandardMaterial, geo: THREE.BufferGeometry, tex: (f: string, srgb: boolean) => THREE.Texture, maxAniso = 8, low = false) {
  const stone = (f: string, tile: number, rough: number, nrm: number, roughMap = false) => {
    m.map = tex(f + '_diff', true);
    if (!low) {
      m.normalMap = tex(f + '_nor', false); m.normalScale.set(nrm, nrm);
      if (roughMap) { m.roughnessMap = tex(f + '_rough', false); m.roughness = 1; } else m.roughness = rough;
    } else {
      m.normalMap = null; m.roughnessMap = null; m.roughness = rough;
    }
    for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = maxAniso;
    m.color.setScalar(1); m.metalness = 0;
    boxUV(geo, tile);
  };
  const n = m.name;
  if (n.startsWith('Ext_Stone')) stone('stone', 1.5, 0.5, 0.7);                     // cream limestone: portal, path, planters, pots
  else if (n.startsWith('Ext_Facade_Stone')) { stone('facade', 2.3, 0.42, 0.8); m.color.setRGB(1.9, 1.64, 1.3); }   // dark granite cladding; neutral so the warm washes read warm
  else if (n.startsWith('Ext_Paving')) stone('paving', 2.0, 0.6, 0.9, true);        // forecourt setts
  else if (FOLIAGE.test(n)) {
    // alpha-tested cards; with MSAA the cut-out edge is smoothed (alpha to coverage)
    m.transparent = false; m.alphaTest = low ? 0.35 : 0.3; m.alphaToCoverage = !low; m.depthWrite = true; m.side = THREE.DoubleSide;
    m.roughness = 0.7; m.metalness = 0; m.normalMap = null;
    // the scans are darker and yellower than the living plant under a warm lamp
    if (n.startsWith('Ext_Tree_Leaves')) m.color.setRGB(1.1, 1.75, 2.2);
    else if (n.startsWith('Ext_Shrub')) m.color.setRGB(0.5, 0.74, 0.46);
    else m.color.setRGB(1.0, 1.1, 1.0);
  } else if (isGlass(n)) {
    m.transparent = true; m.opacity = 0.1; m.color.setRGB(0.02, 0.025, 0.03); m.roughness = 0.04; m.metalness = 0; m.depthWrite = false;
  }
  if (n.startsWith('Ext_Brass')) { m.metalness = 0.35; m.roughness = 0.4; }
  // the safety marking etched in the glass: a faint frosted square, not a lamp
  if (n.startsWith('Ext_Glass_Frost')) { m.transparent = true; m.opacity = 0.22; m.color.setScalar(0.3); m.depthWrite = false; }
  if (n.startsWith('Ext_Tree_Twig')) m.color.setScalar(0.55);   // thin twigs must not outshine the leaves they carry
}
