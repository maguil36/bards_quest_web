// layout.js: the shared geography of the Skaia set (hill heights, the river, castle sites) and the mesh helpers
// every landscape piece uses. Pieces come out non-indexed with position, normal and colour only, so they merge.
import * as THREE from '../../vendor/three.module.js';
import { mergeVertices } from '../../vendor/addons/BufferGeometryUtils.js';
import { TUNING } from '../../data/tuning.js';

export const HALF = TUNING.arena.half;            // 40: the arena is 80 x 80, centred on the origin
export const WALL_H = TUNING.arena.wallHeight;    // 24
export const TERRAIN_HALF = 230;                  // the battlefield runs out to here, then cloud mist takes over
export const TERRAIN_SEG = 100;
export const RIVER_W = 4.2;                       // half width of the water
export const MIST_NEAR = 150, MIST_FAR = 225;     // terrain fades into the horizon colour between these distances

// Castle sites. The gates face the arena (see yawToArena).
export const CASTLE_SITES = {
  prospit: { x: 170, z: -150, scale: 1 },
  derse: { x: -178, z: 128, scale: 1 }
};

export function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Yaw that turns a local +Z front towards the arena centre.
export function yawToArena(x, z) {
  return Math.atan2(-x, -z);
}

// The river's centre line along x.
export function riverZ(x) {
  return -20 + 34 * Math.sin(0.018 * x + 0.4) + 9 * Math.sin(0.053 * x + 1.1);
}

// Ground height. Flat at -0.3 inside the arena (the floor covers it) and out to 6 m past the walls, then smooth
// hills up to about 14 m. The river is cut below the water line.
export function heightAt(x, z) {
  const edge = Math.max(Math.abs(x), Math.abs(z));
  const rise = smooth(HALF + 6, HALF + 26, edge);
  const v = 0.55 * Math.sin(x * 0.031 + 1.3) * Math.cos(z * 0.027 - 0.4)
    + 0.3 * Math.sin(x * 0.07 - z * 0.05 + 2.1) + 0.18 * Math.cos(z * 0.11 + x * 0.03);
  let h = -0.3 + rise * 14 * smooth(-0.25, 0.85, v);
  const dr = Math.abs(z - riverZ(x));
  if (dr < 7) h = -1.3 + smooth(3.0, 7.0, dr) * (h + 1.3);
  return h;
}

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Turns a fresh geometry into a placed, painted piece. `flat` gives faceted normals (boxes, low-poly trees).
// The result is non-indexed, so pieces of any shape can be merged with mergeGeometries.
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
export function makePiece(geo, hex, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, shade = 1, flat = false } = {}) {
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  let g = flat ? (geo.index ? geo.toNonIndexed() : geo) : mergeVertices(geo);
  g.computeVertexNormals();
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  _p.set(x, y, z);
  _s.set(sx, sy, sz);
  _m.compose(_p, _q, _s);
  g.applyMatrix4(_m);
  if (g.index) g = g.toNonIndexed();
  const n = g.attributes.position.count;
  _c.set(hex);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = _c.r * shade; col[i * 3 + 1] = _c.g * shade; col[i * 3 + 2] = _c.b * shade;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// Soft round texture (petals, motes).
export function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// GLSL shared by the custom shaders: cheap value noise (two octaves at most) and the fog mix.
export const GLSL_NOISE = `
float skHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float skNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = skHash(i), b = skHash(i + vec2(1.0, 0.0)), c = skHash(i + vec2(0.0, 1.0)), d = skHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}`;
