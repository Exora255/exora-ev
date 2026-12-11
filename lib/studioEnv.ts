import * as THREE from 'three';

/** Soft studio reflection environment: navy gradient dome + warm/cool softboxes (no harsh hotspots on brushed gold). */
export function makeStudioEnv(gl: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vP;
      void main(){
        float y = vP.y;
        vec3 ground = vec3(0.018, 0.022, 0.04), horizon = vec3(0.16, 0.17, 0.22), sky = vec3(0.30, 0.28, 0.27);
        vec3 c = y < 0.0 ? mix(horizon, ground, smoothstep(0.0, -0.35, y)) : mix(horizon, sky, smoothstep(0.0, 0.8, y));
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  scene.add(dome);
  const box = (w: number, h: number, color: THREE.ColorRepresentation, k: number, pos: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); scene.add(m);
  };
  box(22, 12, '#fff1dc', 2.2, [0, 30, 4]);          // overhead warm softbox
  box(10, 26, '#ffe2b8', 1.4, [-30, 8, 10]);        // key strip
  box(8, 22, '#c8d6ff', 0.9, [28, 6, -14]);         // cool rim strip
  box(30, 3, '#ffd59a', 0.8, [0, 4, -32]);          // low horizon line (gold glint)
  const pm = new THREE.PMREMGenerator(gl);
  const tex = pm.fromScene(scene, 0.02).texture;
  pm.dispose();
  scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  return tex;
}
