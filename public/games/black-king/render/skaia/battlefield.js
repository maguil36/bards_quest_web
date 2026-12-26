// battlefield.js: the land beyond the arena. One displaced grid with a checker in the shader (cream and sky blue,
// 12 m squares), smooth hills, a winding river drawn in the same shader, cloud shadows, and fading into mist.
// Also the low-poly tree clusters and the pennants, merged into one toon mesh.
import * as THREE from '../../vendor/three.module.js';
import { mergeGeometries } from '../../vendor/addons/BufferGeometryUtils.js';
import { COLORS } from '../../data/visuals.js';
import { toonMaterial } from '../toon.js';
import { TERRAIN_HALF, TERRAIN_SEG, RIVER_W, MIST_NEAR, MIST_FAR, CASTLE_SITES, heightAt, riverZ, seeded, makePiece, GLSL_NOISE } from './layout.js';

const TERRAIN_VERT = `
varying vec3 vW;
varying vec3 vN;
void main() {
  vW = position;
  vN = normal;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;
const TERRAIN_FRAG = `
uniform vec3 uSun, uCam, uA, uB, uWA, uWB, uHor;
uniform float uTime, uFogNear, uFogFar;
varying vec3 vW;
varying vec3 vN;
${GLSL_NOISE}
float riverZ(float x) { return -20.0 + 34.0 * sin(0.018 * x + 0.4) + 9.0 * sin(0.053 * x + 1.1); }
void main() {
  vec3 N = normalize(vN);
  float dist = distance(vW, uCam);
  // Checker: 12 m squares, softened toward the mean colour with distance so it does not shimmer.
  vec2 q = floor(vW.xz / 12.0);
  float ch = mod(q.x + q.y, 2.0);
  vec3 base = mix(uA, uB, ch);
  base = mix(base, 0.5 * (uA + uB), smoothstep(90.0, 200.0, dist) * 0.7);
  // Three-step toon light from the sun.
  float nl = dot(N, uSun);
  float lit = mix(0.74, 1.0, smoothstep(0.05, 0.5, nl));
  // Slow cloud shadows, two octaves.
  vec2 cp = vW.xz * 0.012 + vec2(uTime * 0.012, uTime * 0.007);
  float cs = skNoise(cp) * 0.65 + skNoise(cp * 2.3 + 3.1) * 0.35;
  float sh = 1.0 - 0.2 * smoothstep(0.45, 0.75, cs);
  vec3 col = base * lit * sh;
  // River: the bed is cut in the height function, the water is painted here.
  float dr = abs(vW.z - riverZ(vW.x));
  float wv = 1.0 - smoothstep(${RIVER_W.toFixed(2)} - 0.4, ${RIVER_W.toFixed(2)}, dr);
  float ripple = 0.5 + 0.5 * sin(vW.x * 0.35 + vW.z * 0.5 + uTime * 1.6);
  vec3 water = mix(uWA, uWB, 0.3 + 0.3 * ripple + 0.2 * (1.0 - dr / ${RIVER_W.toFixed(2)}));
  water += vec3(1.0, 0.98, 0.9) * smoothstep(0.85, 1.0, ripple) * 0.25;
  col = mix(col, water, wv);
  // Mist: the land fades into the horizon colour far out.
  col = mix(col, uHor, smoothstep(uFogNear, uFogFar, dist));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

function terrainGeometry() {
  const S = TERRAIN_HALF * 2, N = TERRAIN_SEG, cell = S / N;
  const pos = new Float32Array((N + 1) * (N + 1) * 3);
  let k = 0;
  for (let j = 0; j <= N; j++) {
    for (let i = 0; i <= N; i++) {
      const x = -TERRAIN_HALF + i * cell, z = -TERRAIN_HALF + j * cell;
      pos[k++] = x; pos[k++] = heightAt(x, z); pos[k++] = z;
    }
  }
  const idx = [];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + 1, c = a + (N + 1), d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// A low-poly tree: a trunk and a faceted crown.
function treePieces(parts, rand, x, z) {
  const s = 0.8 + rand() * 0.7, y = heightAt(x, z);
  parts.push(makePiece(new THREE.CylinderGeometry(0.22 * s, 0.32 * s, 2.4 * s, 5), COLORS.trunk, { x, y: y + 1.2 * s, z, flat: true }));
  const crown = rand() < 0.6 ? COLORS.crownA : COLORS.crownB;
  parts.push(makePiece(new THREE.IcosahedronGeometry(1.7 * s, 0), crown, { x, y: y + 3.4 * s, z, sy: 1.2, flat: true, ry: rand() * 3 }));
}

function pennant(parts, rand, x, z, hex) {
  const y = heightAt(x, z);
  const h = 9 + rand() * 4;
  parts.push(makePiece(new THREE.CylinderGeometry(0.12, 0.14, h, 4), 0x8a7a6a, { x, y: y + h / 2, z, flat: true }));
  const flag = new THREE.BufferGeometry();
  // A triangle flag streaming from the top of the pole.
  flag.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 3.2, -0.5, 0.2, 0, -1.8, 0], 3));
  parts.push(makePiece(flag, hex, { x, y: y + h - 0.6, z, ry: rand() * Math.PI * 2, flat: true }));
}

function nearCastle(x, z) {
  for (const s of Object.values(CASTLE_SITES)) if (Math.hypot(x - s.x, z - s.z) < 55) return true;
  return false;
}

// Trees and pennants: one toon mesh with vertex colours.
function sceneryMesh(rand) {
  const parts = [];
  const clusters = 70;
  for (let i = 0; i < clusters; i++) {
    let x = 0, z = 0, ok = false;
    for (let tries = 0; tries < 8 && !ok; tries++) {
      const a = rand() * Math.PI * 2, r = 75 + Math.pow(rand(), 0.7) * 150;
      x = Math.cos(a) * r; z = Math.sin(a) * r;
      ok = Math.abs(z - riverZ(x)) > 10 && !nearCastle(x, z);
    }
    if (!ok) continue;
    const n = 1 + Math.floor(rand() * 3);
    for (let t = 0; t < n; t++) treePieces(parts, rand, x + (rand() - 0.5) * 9, z + (rand() - 0.5) * 9);
  }
  const flags = [COLORS.pennantGold, COLORS.pennantPurple];
  for (let i = 0; i < 18; i++) {
    const a = rand() * Math.PI * 2, r = 60 + rand() * 120;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(z - riverZ(x)) < 8 || nearCastle(x, z)) continue;
    pennant(parts, rand, x, z, flags[i % 2]);
  }
  const g = mergeGeometries(parts, false);
  const mat = toonMaterial(0xffffff, { owned: true });
  mat.vertexColors = true;
  mat.needsUpdate = true;
  return new THREE.Mesh(g, mat);
}

// Returns the terrain mesh and the scenery mesh. Uniforms come from the caller (shared with the clouds).
export function createBattlefield(parent, uniforms, seed = 11) {
  const rand = seeded(seed);
  const terrainUniforms = {
    uSun: uniforms.uSun, uCam: uniforms.uCam, uTime: uniforms.uTime,
    uA: { value: new THREE.Color(COLORS.terrainA) }, uB: { value: new THREE.Color(COLORS.terrainB) },
    uWA: { value: new THREE.Color(COLORS.waterA) }, uWB: { value: new THREE.Color(COLORS.waterB) },
    uHor: uniforms.uHor, uFogNear: { value: MIST_NEAR }, uFogFar: { value: MIST_FAR }
  };
  const terrain = new THREE.Mesh(terrainGeometry(), new THREE.ShaderMaterial({
    uniforms: terrainUniforms, vertexShader: TERRAIN_VERT, fragmentShader: TERRAIN_FRAG
  }));
  terrain.frustumCulled = false;
  const scenery = sceneryMesh(rand);
  parent.add(terrain, scenery);
  return { terrain, scenery };
}
