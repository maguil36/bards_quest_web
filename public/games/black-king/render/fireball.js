// fireball.js: a drawn-looking explosion. A lumpy ball in flat bands of colour with an inked edge, which swells fast,
// cools from white through orange to smoke, and breaks up into holes. One draw call each, from a small fixed pool.
import * as THREE from '../vendor/three.module.js';

const VERT = `
uniform float t, seed;
varying float vN; varying vec3 vNor, vView;
float lump(vec3 p) {
  return sin(p.x * 3.1 + seed) * sin(p.y * 2.7 + seed * 1.7) * sin(p.z * 3.3 + seed * 0.6) + 0.5 * sin(p.x * 6.3 - seed) * sin(p.y * 7.1 + t * 3.0) * sin(p.z * 5.9 + seed);
}
void main() {
  vN = lump(position);
  vec3 p = position * (1.0 + 0.24 * vN + 0.1 * t);
  p.y += t * 0.35;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vNor = normalMatrix * normalize(normal + 0.5 * vec3(lump(position + vec3(0.12, 0.0, 0.0)) - vN, lump(position + vec3(0.0, 0.12, 0.0)) - vN, lump(position + vec3(0.0, 0.0, 0.12)) - vN) * -4.0);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
uniform float t;
varying float vN; varying vec3 vNor, vView;
void main() {
  vec3 N = normalize(vNor), V = normalize(vView);
  float face = clamp(dot(N, V), 0.0, 1.0);
  if (vN * 0.5 + 0.5 < (t - 0.3) * 1.35) discard;
  float heat = 1.12 - t * 1.5 + vN * 0.32 + (face - 0.6) * 0.5 + N.y * 0.08;
  vec3 c = heat > 0.92 ? vec3(1.0, 0.97, 0.8) : heat > 0.62 ? vec3(1.0, 0.8, 0.28) : heat > 0.34 ? vec3(0.98, 0.5, 0.14) : heat > 0.12 ? vec3(0.76, 0.24, 0.16) : vec3(0.32, 0.26, 0.34);
  if (face < 0.26) c = vec3(0.13, 0.08, 0.17);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

export function createFireballs(scene, count = 4) {
  const geo = new THREE.IcosahedronGeometry(1, 5);
  const pool = Array.from({ length: count }, () => {
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { t: { value: 0 }, seed: { value: 0 } } });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, mat, t: 1, total: 0.6, radius: 1 };
  });
  let next = 0;
  return {
    spawn(pos, radius, total = 0.6) {
      const b = pool[next++ % count];
      b.t = 0; b.total = total; b.radius = radius;
      b.mat.uniforms.seed.value = Math.random() * 20;
      b.mesh.position.set(pos.x, pos.y, pos.z);
      b.mesh.rotation.y = Math.random() * 6;
      b.mesh.visible = true;
    },
    update(dt) {
      for (const b of pool) {
        if (!b.mesh.visible) continue;
        b.t += dt / b.total;
        if (b.t >= 1) { b.mesh.visible = false; continue; }
        b.mat.uniforms.t.value = b.t;
        const k = 1 - Math.pow(1 - Math.min(1, b.t / 0.35), 3);
        b.mesh.scale.setScalar(b.radius * (0.25 + 0.75 * k));
      }
    },
    reset() { for (const b of pool) b.mesh.visible = false; }
  };
}
