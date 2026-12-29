// arena.js: the arena floor at y = 0. Polished light and blue tiles (8 m), fine gold inlay along the seams, a large
// spirograph emblem in the middle, painted scuffs, a faint fresnel tint of the sky and drifting cloud shadows.
// All of it runs in one shader on a 2 m grid, so the inlay stays sharp at any distance. The marble kerb is outside
// the walls, so it reads from above without touching the play space.
import * as THREE from '../../vendor/three.module.js';
import { mergeGeometries } from '../../vendor/addons/BufferGeometryUtils.js';
import { COLORS, FLOOR } from '../../data/visuals.js';
import { toonMaterial } from '../toon.js';
import { HALF, canvasTexture, GLSL_NOISE } from './layout.js';

const FLOOR_VERT = `
varying vec3 vW;
void main() {
  vW = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;
const FLOOR_FRAG = `
uniform vec3 uA, uB, uGold, uGoldHi, uSky, uCam;
uniform float uTime, uTile, uInlayW, uEmblemSize, uEmblemOp, uScuff, uFresnel;
uniform sampler2D uEmblem;
varying vec3 vW;
${GLSL_NOISE}
void main() {
  vec2 p = vW.xz;
  // Tiles: warm and cool, a little jitter per tile so the board is not flat.
  vec2 tq = floor(p / uTile);
  float ch = mod(tq.x + tq.y, 2.0);
  float jit = 0.97 + 0.06 * skHash(tq + 7.0);
  vec3 base = mix(uA, uB, ch) * jit;
  // Inlay: the distance to the nearest seam, anti-aliased with fwidth.
  vec2 f = abs(fract(p / uTile + 0.5) - 0.5) * uTile;
  float ds = min(f.x, f.y);
  float aa = max(fwidth(ds), 0.001);
  float inl = 1.0 - smoothstep(uInlayW - aa, uInlayW + aa, ds);
  float hi = 1.0 - smoothstep(uInlayW * 0.35 - aa, uInlayW * 0.35 + aa, ds);
  base = mix(base, mix(uGold, uGoldHi, hi), inl);
  // Scuffs and worn patches: noise at two scales, darkening only a little.
  float sc = skNoise(p * 0.55) * 0.6 + skNoise(p * 1.7 + 4.0) * 0.4;
  base *= 1.0 - uScuff * smoothstep(0.55, 0.8, sc);
  // Emblem: the spirograph texture, centred.
  vec2 eu = p / uEmblemSize + 0.5;
  if (eu.x > 0.0 && eu.x < 1.0 && eu.y > 0.0 && eu.y < 1.0) {
    vec4 em = texture2D(uEmblem, eu);
    base = mix(base, uGold, em.a * uEmblemOp);
  }
  // Fresnel tint of the sky, from the viewing angle.
  vec3 V = normalize(uCam - vW);
  float fr = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
  base = mix(base, uSky, fr * uFresnel);
  // Slow cloud shadows.
  vec2 cp = p * 0.03 + vec2(uTime * 0.02, uTime * 0.012);
  float cs = skNoise(cp) * 0.65 + skNoise(cp * 2.2 + 5.0) * 0.35;
  base *= 1.0 - 0.14 * smoothstep(0.45, 0.75, cs);
  gl_FragColor = vec4(base, 1.0);
  #include <colorspace_fragment>
}`;

// The emblem: a seven-petal hypotrochoid inside two rings, drawn in gold on transparent.
function emblemTexture() {
  return canvasTexture(512, (g, s) => {
    const c = s / 2;
    g.strokeStyle = COLORS.emblemGold;
    g.fillStyle = COLORS.emblemGold;
    g.lineWidth = 3;
    g.lineCap = 'round';
    const R = 7, r = 2, d = 5, k = (R - r) / r;
    g.beginPath();
    for (let i = 0; i <= 900; i++) {
      const t = (i / 900) * Math.PI * 2 * r;
      const x = (R - r) * Math.cos(t) + d * Math.cos(k * t);
      const y = (R - r) * Math.sin(t) - d * Math.sin(k * t);
      const px = c + x * (c * 0.085), py = c + y * (c * 0.085);
      if (i) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.stroke();
    g.lineWidth = 6;
    g.beginPath(); g.arc(c, c, c * 0.92, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3;
    g.beginPath(); g.arc(c, c, c * 0.78, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(c, c, c * 0.12, 0, Math.PI * 2); g.fill();
  });
}

// The floor: a flat quad, two triangles. The shader works out every pixel from its world position.
function floorGeometry() {
  const g = new THREE.PlaneGeometry(HALF * 2, HALF * 2, 1, 1);
  g.rotateX(-Math.PI / 2);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  return g;
}

export function createArena(parent) {
  const uniforms = {
    uA: { value: new THREE.Color(COLORS.tileWarm) }, uB: { value: new THREE.Color(COLORS.tileCool) },
    uGold: { value: new THREE.Color(COLORS.inlayGold) }, uGoldHi: { value: new THREE.Color(COLORS.inlayHi) },
    uSky: { value: new THREE.Color(COLORS.skyTop) }, uCam: { value: new THREE.Vector3() }, uTime: { value: 0 },
    uTile: { value: FLOOR.tile }, uInlayW: { value: FLOOR.inlayWidth / 2 },
    uEmblemSize: { value: FLOOR.emblemSize }, uEmblemOp: { value: FLOOR.emblemOpacity },
    uScuff: { value: FLOOR.scuffs }, uFresnel: { value: FLOOR.fresnel },
    uEmblem: { value: emblemTexture() }
  };
  const floor = new THREE.Mesh(floorGeometry(), new THREE.ShaderMaterial({
    uniforms, vertexShader: FLOOR_VERT, fragmentShader: FLOOR_FRAG
  }));
  floor.frustumCulled = false;
  floor.matrixAutoUpdate = false;
  parent.add(floor);

  // The kerb: four marble boxes just outside the walls, top at kerbHeight.
  const kw = FLOOR.kerbWidth, kh = FLOOR.kerbHeight, ext = HALF + kw / 2, L = HALF * 2 + kw * 2;
  const kerbParts = [
    [0, kh / 2, ext, L, kh, kw], [0, kh / 2, -ext, L, kh, kw],
    [ext, kh / 2, 0, kw, kh, L - kw * 2], [-ext, kh / 2, 0, kw, kh, L - kw * 2]
  ];
  const kerbGeo = mergeBoxes(kerbParts);
  const kerb = new THREE.Mesh(kerbGeo, toonMaterial(COLORS.kerb));
  kerb.matrixAutoUpdate = false;
  parent.add(kerb);
  return { floor, kerb, uniforms };
}

// Boxes merged into one geometry (flat shading, one colour from the material).
function mergeBoxes(list) {
  const parts = list.map(([x, y, z, sx, sy, sz]) => {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    g.translate(x, y, z);
    const out = g.toNonIndexed();
    out.computeVertexNormals();
    return out;
  });
  return mergeGeometries(parts, false);
}
