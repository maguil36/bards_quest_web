// arena.js: the arena floor: a chessboard of polished marble, black and white (FLOOR.tile m a square), with hills that rise
// and sink (render/hills.js has the heights). The shader works out every pixel from its place: the squares, their veins,
// a thin gold inlay along the seams, the spirograph in the middle, the light on the slopes, and the sky mirrored in the
// polish, which is strongest on the black squares. The marble kerb is outside the walls, so it reads from above.
// It fills half the screen, so its noise comes from a picture (layout.js) and what a pixel does not need is skipped: this
// one surface was 40% of what a picture cost the graphics chip.
import * as THREE from '../../vendor/three.module.js';
import { mergeGeometries } from '../../vendor/addons/BufferGeometryUtils.js';
import { COLORS, FLOOR, SKY } from '../../data/visuals.js';
import { HILLS } from '../../data/field.js';
import { toonMaterial } from '../toon.js';
import { HILL_GLSL, hillUniforms } from '../hills.js';
import { HALF, canvasTexture, GLSL_NOISE_BAKED, noiseTexture } from './layout.js';

const FLOOR_VERT = `
varying vec3 vW;
${HILL_GLSL}
void main() {
  vW = position;
  vW.y += groundAt(position.xz).x;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const FLOOR_FRAG = `
uniform vec3 uWhite, uBlack, uVeinW, uVeinB, uGold, uGoldHi, uSky, uHor, uSun, uCam;
uniform float uTime, uTile, uInlayW, uEmblemSize, uEmblemOp, uGloss;
uniform sampler2D uEmblem;
varying vec3 vW;
${GLSL_NOISE_BAKED}
${HILL_GLSL}
void main() {
  vec2 p = vW.xz, q = p / uTile, cell = floor(q);
  vec3 g = vW.y > 0.0002 ? groundAt(p) : vec3(0.0);   // flat ground: no hill to ask
  vec3 N = normalize(vec3(-g.y, 1.0, -g.z)), V = normalize(uCam - vW);
  float dist = distance(vW, uCam), near = 1.0 - smoothstep(22.0, 58.0, dist);

  // Black or white. Averaged over the pixel, so the far squares melt into grey and do not shimmer.
  vec2 fw = fwidth(q) + 1e-4;
  vec2 tri = 2.0 * (abs(fract((q - 0.5 * fw) * 0.5) - 0.5) - abs(fract((q + 0.5 * fw) * 0.5) - 0.5)) / fw;
  float white = 0.5 - 0.5 * tri.x * tri.y;

  // Marble: every square is cut from another place in the stone, so the veins stop at its edges.
  vec2 stone = p + 41.0 * vec2(skHash(cell + 3.0), skHash(cell + 11.0));
  float vein = 0.0;
  if (near > 0.0) {   // too far off to see a vein
    float bend = skNoise(stone * 0.9) * 1.6 + skNoise(stone * 2.3) * 0.5;
    float v1 = abs(skNoise(stone * 0.42 + bend) - 0.5), v2 = abs(skNoise(stone * 1.15 + bend * 1.4 + 9.0) - 0.5);
    vein = (1.0 - smoothstep(0.0, 0.05, v1)) * 0.75 + (1.0 - smoothstep(0.0, 0.035, v2)) * 0.35;
  }
  float cloudy = skNoise(stone * 0.3 + 5.0);
  vec3 w = mix(uWhite * (0.95 + 0.07 * cloudy), uVeinW, vein * 0.5 * near);
  vec3 b = mix(uBlack * (0.75 + 0.6 * cloudy), uVeinB, vein * 0.42 * near);
  vec3 col = mix(b, w, white);

  // The seams: a worn edge to each square, and the gold between them.
  vec2 f = abs(fract(q + 0.5) - 0.5) * uTile;
  float ds = min(f.x, f.y), aa = max(fwidth(ds), 0.001);
  col *= 1.0 - 0.22 * near * (1.0 - smoothstep(uInlayW, uInlayW + 0.12, ds));
  float inlay = (1.0 - smoothstep(uInlayW - aa, uInlayW + aa, ds)) * min(1.0, uInlayW / aa);
  float shine = (1.0 - smoothstep(0.0, uInlayW * 0.5 + aa, ds)) * min(1.0, uInlayW / aa);
  col = mix(col, mix(uGold, uGoldHi, shine), inlay);
  // A gold frame round the board.
  float edge = ${HALF.toFixed(1)} - max(abs(p.x), abs(p.y)), ea = max(fwidth(edge), 0.001);
  float frame = max(1.0 - smoothstep(0.09, 0.09 + ea, abs(edge - 1.0)), 1.0 - smoothstep(0.04, 0.04 + ea, abs(edge - 1.4)));
  col = mix(col, uGold, frame * 0.9);
  // The spirograph in the middle.
  vec2 eu = p / uEmblemSize + 0.5;
  if (eu.x > 0.0 && eu.x < 1.0 && eu.y > 0.0 && eu.y < 1.0) col = mix(col, uGold, texture2D(uEmblem, eu).a * uEmblemOp);

  // The light on a slope, against that on the flat. A hill's foot is in its own shade a little.
  float steep = length(g.yz);
  float lit = clamp(dot(N, uSun) / uSun.y, 0.4, 1.3);
  col *= mix(1.0, lit, 0.8);
  col *= 1.0 - 0.22 * smoothstep(0.02, 0.2, steep) * (1.0 - smoothstep(0.0, 0.7, g.x));

  // Polish: the sky and the sun, mirrored.
  vec3 R = reflect(-V, N);
  R.y = abs(R.y);
  float cl = skNoise(R.xz / (R.y + 0.18) * 1.3 + uTime * 0.02) * 0.65 + skNoise(R.xz / (R.y + 0.18) * 3.1 - uTime * 0.03) * 0.35;
  vec3 sky = mix(uHor, uSky, pow(clamp(R.y, 0.0, 1.0), 0.55));
  sky = mix(sky, vec3(1.0), 0.7 * smoothstep(0.5, 0.72, cl));
  float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0);
  float mirror = uGloss * mix(0.03 + 0.28 * fres, 0.02 + 0.16 * fres, white);
  col = mix(col, sky, mirror);
  col += vec3(1.0, 0.95, 0.8) * pow(max(dot(R, uSun), 0.0), 260.0) * mix(0.9, 0.4, white);

  // Slow cloud shadows.
  vec2 cp = p * 0.03 + vec2(uTime * 0.02, uTime * 0.012);
  float cs = skNoise(cp) * 0.65 + skNoise(cp * 2.2 + 5.0) * 0.35;
  col *= 1.0 - 0.12 * smoothstep(0.45, 0.75, cs);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

// The emblem: a seven-petal hypotrochoid inside two rings, in gold on transparent. bold: how thick its lines are (the
// launch pads show it small, render/fieldFx.js).
export function emblemTexture(size = 1024, bold = 1) {
  return canvasTexture(size, (g, s) => {
    const c = s / 2, line = (w) => { g.lineWidth = (w * bold * s) / 1024; };
    g.strokeStyle = COLORS.emblemGold;
    g.lineCap = 'round';
    line(4);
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
    for (const [radius, w] of [[0.92, 7], [0.97, 3], [0.1, 3]]) {
      line(w);
      g.beginPath(); g.arc(c, c, c * radius, 0, Math.PI * 2); g.stroke();
    }
  });
}

const BLOCK = 8, FINE = 6;   // m a block of the floor is wide, and the parts a side of one that a hill can lift

// The floor: a sheet for what is always flat, and a fine grid for each block that a hill's foot reaches. The sheet lies
// under all of it, a finger lower: without it single pixels of nothing show where fine and coarse edges meet.
export function floorGeometry() {
  const pos = [], idx = [], n = (HALF * 2) / BLOCK;
  const quad = (x, z, s, parts, y) => {
    const base = pos.length / 3, N1 = parts + 1;
    for (let j = 0; j <= parts; j++) for (let i = 0; i <= parts; i++) pos.push(x + (s * i) / parts, y, z + (s * j) / parts);
    for (let j = 0; j < parts; j++) {
      for (let i = 0; i < parts; i++) {
        const a = base + j * N1 + i;
        idx.push(a, a + N1, a + 1, a + 1, a + N1, a + N1 + 1);
      }
    }
  };
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = -HALF + i * BLOCK, z = -HALF + j * BLOCK;
      const lifts = HILLS.some((h) => {
        const dx = h.x - Math.max(x, Math.min(x + BLOCK, h.x)), dz = h.z - Math.max(z, Math.min(z + BLOCK, h.z));
        return Math.hypot(dx, dz) < h.foot;
      });
      quad(x, z, BLOCK, lifts ? FINE : 1, 0);
    }
  }
  quad(-HALF, -HALF, HALF * 2, 1, -0.02);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export function createArena(parent) {
  const colour = (hex) => ({ value: new THREE.Color(hex) });
  const uniforms = {
    ...hillUniforms,
    uWhite: colour(COLORS.tileWhite), uBlack: colour(COLORS.tileBlack), uVeinW: colour(COLORS.veinOnWhite), uVeinB: colour(COLORS.veinOnBlack),
    uGold: colour(COLORS.inlayGold), uGoldHi: colour(COLORS.inlayHi), uSky: colour(COLORS.skyTop), uHor: colour(COLORS.skyHorizon),
    uSun: { value: new THREE.Vector3(...SKY.sunDir).normalize() }, uCam: { value: new THREE.Vector3() }, uTime: { value: 0 },
    uTile: { value: FLOOR.tile }, uInlayW: { value: FLOOR.inlayWidth / 2 }, uGloss: { value: FLOOR.gloss },
    uEmblemSize: { value: FLOOR.emblemSize }, uEmblemOp: { value: FLOOR.emblemOpacity }, uEmblem: { value: emblemTexture() },
    uNoise: { value: noiseTexture() }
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
