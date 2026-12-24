import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Part } from './pavilion-parts';

/** The Exora stand on a black stage, for the site's opening section (components/site/Opening.tsx): complete and lit from
 *  the first picture, on a turntable over a lacquered floor, under light beams. The parts come from the tour's model with
 *  their baked light; the key light stays still while the stand turns, so light and shade travel over it. The canvas
 *  covers the whole section and is transparent, behind the page's words. The stand is fitted to the box `.in-stand`. */

const CENTER = 3.3;                       // the platform's middle (Blender y): the turntable's axis
const RADIUS = 10.35;                     // metres: from the axis to the platform's corners
const DIST = 44;                          // camera distance: long lens, calm perspective
const AUTO = (Math.PI * 2) / 34;          // one turn in 34 s
const START = -0.52;                      // first view: the front, seen from three quarters
const WIDE = 1.62;                        // above this shape (width / height) the height decides the framing
const AIM = 2.2;                          // metres: height of the picture's centre
const ROOF = 4.6;                         // metres: only the hanging sign and cables reach higher; they are not shown here
const DEG = Math.PI / 180;

export type Viewer = {
  play: (on: boolean) => void;
  leave: (p: number) => void;             // 0 = section in place, 1 = scrolled away
  turn: (rad: number) => void;            // keyboard
  dispose: () => void;
};
type Opts = { still: boolean; gone: () => boolean; onReady: () => void; onDrag: () => void; onLost: () => void };

/** beams in the haze, seen from the front: x and y in window heights from the top left corner. uS = middle of the stand */
const BEAMS = /* glsl */ `
uniform float uAsp, uTime, uGain; uniform vec2 uS, uP; varying vec2 vP;
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float beam(vec2 p, vec2 o, vec2 t, float w0, float w1) {
  vec2 d = t - o; float L = length(d); d /= L;
  vec2 v = p - o; float s = dot(v, d) / L, c = abs(v.x * d.y - v.y * d.x) / mix(w0, w1, clamp(s, 0.0, 1.3));
  return exp(-c * c * 2.4) * mix(1.0, 0.16, sqrt(clamp(s, 0.0, 1.0))) * (1.0 - smoothstep(0.8, 1.22, s));
}
void main() {
  vec2 p = vP;
  float haze = 0.55 + 0.75 * vn(p * vec2(2.6, 3.6) + vec2(uTime * 0.05, -uTime * 0.03)) * (0.6 + 0.8 * vn(p * 7.0 - uTime * 0.06));
  vec3 c = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    float f = float(i) / 5.0 * 2.0 - 1.0, sw = sin(uTime * (0.21 + 0.05 * float(i)) + float(i) * 1.7) * 0.05;
    float b = beam(p, vec2(uS.x + 0.06 + f * 0.7, -0.06), vec2(uS.x + f * 0.4 + sw, uS.y + 0.2), 0.008, 0.115);
    c += b * (mod(float(i), 2.0) < 0.5 ? vec3(1.0, 0.83, 0.56) : vec3(0.5, 0.66, 1.0));
  }
  c *= 0.8 * haze;
  // the follow spot: it goes where the visitor points
  vec2 q = p - uP;
  c += vec3(1.0, 0.93, 0.8) * (beam(p, vec2(mix(uP.x, uAsp * 0.42, 0.6), -0.1), uP, 0.01, 0.13) * 0.3 * haze + exp(-dot(q, q) * 34.0) * 0.17);
  // light hanging in the air behind the stand
  vec2 g = (p - uS) / vec2(0.95, 0.5);
  c += vec3(0.36, 0.42, 0.62) * exp(-dot(g, g) * 1.9) * 0.2 * haze;
  c *= uGain * mix(0.5, 1.0, smoothstep(0.5, 1.3, uAsp));      // a phone is narrow: the beams would fill it and grey the black
  gl_FragColor = vec4(c + (h21(gl_FragCoord.xy + fract(uTime)) - 0.5) / 200.0 * step(0.001, c.r + c.b), 0.0);
}`;

/** soft round falloff, used as the floor's transparency */
function falloff() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, '#fff'); r.addColorStop(0.5, '#e8e8e8'); r.addColorStop(0.72, '#7a7a7a'); r.addColorStop(0.88, '#1c1c1c'); r.addColorStop(1, '#000');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

/** The part without what hangs above the roof. In the platform's dark material, also without the joints between the
 *  tiles: thinner than a pixel from here, they would only flicker. The tour keeps its geometry, this one shares its data. */
function trim(g: THREE.BufferGeometry, joints: boolean) {
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, keep: number[] = [];
  const flat = (y: number) => y > 0.12 && y < 0.17;
  for (let i = 0; i < n; i += 3) {
    const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2, ya = p.getY(a), yb = p.getY(b), yc = p.getY(c);
    if (Math.max(ya, yb, yc) < ROOF && !(joints && flat(ya) && flat(yb) && flat(yc))) keep.push(a, b, c);
  }
  const out = new THREE.BufferGeometry();
  for (const k in g.attributes) out.setAttribute(k, g.attributes[k]);
  out.setIndex(keep);
  return out;
}

/** the dark line where the platform meets the floor */
function contact() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 296;
  const g = c.getContext('2d')!;
  g.filter = 'blur(11px)'; g.fillStyle = '#000'; g.fillRect(28, 28, 200, 240);
  return new THREE.CanvasTexture(c);
}

/** a thin band along a rounded rectangle */
function outline(w: number, d: number, r: number, half: number) {
  const pts: [number, number, number, number][] = [], arc = 10;   // x, z, normal x, normal z
  for (const [cx, cz, a0] of [[w / 2 - r, d / 2 - r, 0], [-w / 2 + r, d / 2 - r, 1], [-w / 2 + r, -d / 2 + r, 2], [w / 2 - r, -d / 2 + r, 3]])
    for (let i = 0; i <= arc; i++) { const a = (a0 + i / arc) * Math.PI / 2, x = Math.cos(a), z = Math.sin(a); pts.push([cx + x * r, cz + z * r, x, z]); }
  pts.push(pts[0]);
  const pos: number[] = [], ix: number[] = [];
  pts.forEach((p, i) => { for (const s of [-half, half]) pos.push(p[0] + p[2] * s, 0, p[1] + p[3] * s); if (i) { const k = 2 * i; ix.push(k - 2, k - 1, k, k - 1, k + 1, k, k - 2, k, k - 1, k - 1, k, k + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
  return g;
}

export async function createStand(canvas: HTMLCanvasElement, parts: Part[], opts: Opts): Promise<Viewer> {
  const column = canvas.closest('section')?.querySelector<HTMLElement>('.in-stand') ?? canvas.parentElement!;   // the stand is fitted to this box
  const gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'default', stencil: false });
  gl.debug.checkShaderErrors = false;
  gl.toneMapping = THREE.AgXToneMapping;
  gl.toneMappingExposure = 1.2;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(gl), room = new RoomEnvironment();
  const env = pm.fromScene(room, 0.04).texture;
  room.dispose(); pm.dispose();
  scene.environment = env; scene.environmentIntensity = 0.15;
  scene.add(new THREE.HemisphereLight(0xe8ecff, 0x0c0b0a, 0.1));

  // key: a warm lamp high on the left, a little behind: the shadows come forward, over the floor and towards us
  const key = new THREE.DirectionalLight(0xffdcb2, 4.8);
  key.position.set(-20, 18, -9); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 3.5; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.035;
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 4, far: 56 });
  scene.add(key, key.target);
  // fill: a wide soft one from the front, so the face of the stand never goes grey; rim: a cool one behind on the right
  const fill = new THREE.DirectionalLight(0xfff1e2, 0.5); fill.position.set(7, 9, 22); scene.add(fill);
  const rim = new THREE.DirectionalLight(0x7fa4ff, 3); rim.position.set(18, 8, -16); scene.add(rim);

  const table = new THREE.Group(); scene.add(table);
  const stand = new THREE.Group(); stand.position.z = CENTER; table.add(stand);
  const mirror = new THREE.Group(); mirror.position.z = CENTER; mirror.scale.y = -1; table.add(mirror);
  // the stand's own lamps turn with it
  for (const [x, y, z, power, reach] of [[-0.5, 3.2, -1.5, 34, 11], [-2.9, 2.4, -7.2, 22, 8], [2.6, 2.4, -7.2, 22, 8]]) {
    const p = new THREE.PointLight(0xffb978, power, reach, 2); p.position.set(x, y, z); stand.add(p);
  }

  const mats: THREE.Material[] = [];
  const textures = new Set<THREE.Texture>();
  /** a plain copy of a tour material (the tour's reveal shader stays behind); `below` = its reflection in the floor */
  const copy = (part: Part, below: boolean) => {
    const m = part.material.clone();
    m.emissiveIntensity = part.glow * (/screen/i.test(part.material.name) ? 1.5 : 1);
    m.onBeforeCompile = (shader) => {
      if (part.lit) {
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
            #ifdef USE_LIGHTMAP
              irradiance = texture2D(lightMap, vLightMapUv).rgb * lightMapIntensity * 0.4;
            #endif`);
      }
      if (below) {                       // it fades with height, like in a satin floor
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvUp = -(modelMatrix * vec4(transformed, 1.0)).y;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;')
          .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vUp > 5.5) discard;')
          .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= 0.5 * exp(-vUp * 0.62);');
      }
    };
    m.customProgramCacheKey = () => `stand-${part.lit ? 'baked' : 'plain'}${below ? '-below' : ''}`;
    if (below) { m.transparent = true; m.depthWrite = true; }
    mats.push(m);
    return m;
  };
  const own: THREE.BufferGeometry[] = [];
  for (const part of parts) {
    const geometry = trim(part.geometry, part.material.name === 'Graphite_Grey');
    if (!geometry.index!.count) continue;
    own.push(geometry);
    const m = copy(part, false);
    for (const v of Object.values(m)) if (v instanceof THREE.Texture) textures.add(v);
    const see = m.transparent || (m as unknown as THREE.MeshPhysicalMaterial).transmission > 0;
    const a = new THREE.Mesh(geometry, m); a.castShadow = !see; a.receiveShadow = true; stand.add(a);
    if (!see) { const b = new THREE.Mesh(geometry, copy(part, true)); b.renderOrder = 2; mirror.add(b); }
  }

  // black lacquer: a pool of light that takes the shadow and is gone before the edge of the picture
  const fall = falloff(), dark = contact();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(15.5, 72), new THREE.MeshStandardMaterial({
    color: 0x191716, roughness: 0.55, metalness: 0, transparent: true, opacity: 0.95, alphaMap: fall, depthTest: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.renderOrder = 1; scene.add(floor);
  const foot = new THREE.Mesh(new THREE.PlaneGeometry(13.5 * 1.28, 15.6 * 1.233), new THREE.MeshBasicMaterial({ map: dark, transparent: true, opacity: 0.62, depthWrite: false }));
  foot.rotation.x = -Math.PI / 2; foot.position.y = 0.006; foot.renderOrder = 3; table.add(foot);
  // a gold line around the plot
  const plot = new THREE.Mesh(outline(14.6, 16.7, 0.9, 0.045), new THREE.MeshBasicMaterial({ color: 0xe3b86b, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  plot.position.y = 0.012; plot.renderOrder = 4; table.add(plot);

  // the beams: once behind everything, once more, faintly, in front of the stand
  const show = { uAsp: { value: 1 }, uTime: { value: 0 }, uS: { value: new THREE.Vector2() }, uP: { value: new THREE.Vector2(0.7, 0.4) } };
  const air = (front: boolean) => {
    const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: front, uniforms: { ...show, uGain: { value: front ? 0.3 : 1 } },
      vertexShader: 'uniform float uAsp; varying vec2 vP; void main() { vP = vec2((position.x * 0.5 + 0.5) * uAsp, 0.5 - position.y * 0.5); gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: BEAMS,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = front ? 50 : -50; scene.add(q); mats.push(m); own.push(q.geometry);
  };
  air(false); air(true);

  const cam = new THREE.PerspectiveCamera(20, 1, 8, 110);
  let yaw = START, vel = 0, pitch = 17, pitchTo = 17, away = 0, awayTo = 0, w = 0, h = 0, ready = false, dead = false;
  let seen = -9999;                                             // when the pointer last moved
  // thin gold and LED lines need more than one sample per pixel; big windows and slow machines get fewer
  let slow = false;
  const ratio = () => (slow ? 1 : Math.min(2, Math.max(devicePixelRatio || 1, 1.5), Math.max(1, Math.sqrt(2.6e6 / (w * h)))));
  const frame = () => {
    const nw = canvas.clientWidth, nh = canvas.clientHeight, col = column.clientWidth, tall = column.clientHeight, x = column.offsetLeft, y = column.offsetTop;
    if (!nw || !nh) return false;
    if (nw !== w || nh !== h) {
      w = nw; h = nh;
      gl.setPixelRatio(ratio());
      gl.setSize(w, h, false);
    }
    const tanH = (RADIUS * 1.075) / DIST;                       // the platform's corners always fit the width
    cam.aspect = col / tall; cam.fov = (2 * Math.atan(tanH / Math.min(cam.aspect, WIDE))) / DEG;
    cam.setViewOffset(col, tall, -x, -y, w, h);                  // the canvas is the whole stage, the stand is fitted to its box
    show.uAsp.value = w / h; show.uS.value.set((x + col / 2) / h, (y + tall / 2) / h);
    const e = (pitch + away * 11) * DEG;
    cam.position.set(0, AIM + Math.sin(e) * DIST, Math.cos(e) * DIST); cam.lookAt(0, AIM, 0); cam.updateProjectionMatrix();
    table.rotation.y = yaw;
    return true;
  };
  const draw = () => { if (!frame()) return false; gl.render(scene, cam); return true; };

  // ---- drag: sideways turns the stand, up and down tips the view a little; it keeps its swing when released
  let grab: { id: number; x: number; y: number; t: number } | null = null;
  const down = (e: PointerEvent) => {
    if (e.button !== 0 || !ready) return;
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp }; vel = 0;
    canvas.setPointerCapture(e.pointerId); canvas.classList.add('held');
  };
  const move = (e: PointerEvent) => {
    if (!grab || e.pointerId !== grab.id) return;
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y, dt = Math.max(8, e.timeStamp - grab.t) / 1000;
    const d = (dx / Math.max(320, column.clientWidth)) * 4.2;
    yaw += d; vel = vel * 0.6 + (d / dt) * 0.4;
    if (e.pointerType === 'mouse') pitchTo = Math.min(22, Math.max(8, pitchTo + dy * 0.09));
    grab.x = e.clientX; grab.y = e.clientY; grab.t = e.timeStamp;
    if (Math.abs(dx) > 0) opts.onDrag();
  };
  const up = (e: PointerEvent) => {
    if (!grab || e.pointerId !== grab.id) return;
    if (e.timeStamp - grab.t > 90) vel = 0;                     // held still before letting go: no throw
    vel = Math.max(-5, Math.min(5, vel)); grab = null; canvas.classList.remove('held');
  };
  const aim = new THREE.Vector2(0.7, 0.4), stage = canvas.closest<HTMLElement>('section') ?? canvas;
  const point = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || !h) return; const b = canvas.getBoundingClientRect(); aim.set((e.clientX - b.left) / h, (e.clientY - b.top) / h); seen = performance.now(); };
  stage.addEventListener('pointermove', point, { passive: true });
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  let gone = false;                                             // context lost: the still picture stays for good
  const lost = () => { gone = true; run = false; cancelAnimationFrame(raf); opts.onLost(); };
  canvas.addEventListener('webglcontextlost', lost);

  let run = false, raf = 0, last = 0, n = 0, spent = 0;
  const loop = (t: number) => {
    if (!run || dead) return;
    raf = requestAnimationFrame(loop);
    const real = t - last, dt = Math.min(0.05, real / 1000 || 0.016); last = t;
    if (!slow && real < 400) { spent += real; if (++n === 60) { if (spent / n > 27) { slow = true; w = 0; } n = 0; spent = 0; } }
    if (!grab) {
      const rest = opts.still ? 0 : AUTO;
      vel += (rest - vel) * (1 - Math.exp(-dt * 1.5));
      yaw += vel * dt;
    }
    show.uTime.value += dt;
    if (t - seen > 2500) aim.set(show.uAsp.value * (0.3 + 0.24 * Math.sin(show.uTime.value * 0.42)), 0.36);   // nobody points: it sweeps over the word
    show.uP.value.lerp(aim, 1 - Math.exp(-dt * 4));
    pitch += (pitchTo - pitch) * (1 - Math.exp(-dt * 9)); away += (awayTo - away) * (1 - Math.exp(-dt * 7));
    draw();
  };

  // shaders are compiled off the main thread and textures sent four per frame: the tour may still be playing
  frame();
  await gl.compileAsync(scene, cam);
  let sent = 0;
  for (const t of textures) {
    if (dead || gone || opts.gone()) break;
    if (t.image) gl.initTexture(t);
    if (++sent % 4 === 0) await new Promise((r) => requestAnimationFrame(r));
  }
  while (!dead && !gone && !opts.gone() && !draw()) await new Promise((r) => setTimeout(r, 200));   // the page may be hidden for now
  if (gl.getContext().isContextLost()) { gone = true; opts.onLost(); }
  if (!dead && !gone && !opts.gone()) { ready = true; opts.onReady(); }

  return {
    play(on) { if (on === run || dead || gone || !ready) return; run = on; if (on) { last = performance.now(); raf = requestAnimationFrame(loop); } else cancelAnimationFrame(raf); },
    leave(p) { awayTo = p; },
    turn(rad) { yaw += rad; vel = 0; if (!run) draw(); },
    dispose() {
      dead = true; run = false; cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('webglcontextlost', lost); stage.removeEventListener('pointermove', point);
      mats.forEach((m) => m.dispose()); [floor, foot, plot].forEach((o) => { o.geometry.dispose(); (o.material as THREE.Material).dispose(); });
      own.forEach((g) => g.dispose()); fall.dispose(); dark.dispose(); env.dispose(); gl.dispose();
    },
  };
}
