// battlefield.js: the land beyond the arena. One displaced grid with a checker in the shader (black and white,
// 12 m squares), smooth hills, a winding river drawn in the same shader, cloud shadows, and fading into mist.
// The grid is cut into 10 x 10 tiles (46 m square), so those out of view or behind a hill are not drawn. The cells under
// the arena floor are left out. Also the low-poly tree clusters and the pennants, one item each.
import * as THREE from '../../vendor/three.module.js';
import { COLORS } from '../../data/visuals.js';
import {
  HALF, TERRAIN_HALF, TERRAIN_SEG, RIVER_W, MIST_NEAR, MIST_FAR, CASTLE_SITES, heightAt, riverZ, outside, seeded, makePiece,
  GLSL_NOISE,
} from './layout.js';
import { makeItem, weld } from './scenerySet.js';
import { toonMaterial } from '../toon.js';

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

// The terrain material, and the uniforms it shares with the clouds (the caller's).
function terrainMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSun: uniforms.uSun, uCam: uniforms.uCam, uTime: uniforms.uTime,
      uA: { value: new THREE.Color(COLORS.terrainA) }, uB: { value: new THREE.Color(COLORS.terrainB) },
      uWA: { value: new THREE.Color(COLORS.waterA) }, uWB: { value: new THREE.Color(COLORS.waterB) },
      uHor: uniforms.uHor, uFogNear: { value: MIST_NEAR }, uFogFar: { value: MIST_FAR }
    },
    vertexShader: TERRAIN_VERT, fragmentShader: TERRAIN_FRAG
  });
}

// The full grid, as the terrain was before tiles: heights, positions and normals (computed over the whole grid).
function fullGrid() {
  const S = TERRAIN_HALF * 2, N = TERRAIN_SEG, cell = S / N, N1 = N + 1;
  const h = new Float32Array(N1 * N1), pos = new Float32Array(N1 * N1 * 3);
  let k = 0;
  for (let j = 0; j <= N; j++) {
    for (let i = 0; i <= N; i++) {
      const x = -TERRAIN_HALF + i * cell, z = -TERRAIN_HALF + j * cell;
      h[j * N1 + i] = heightAt(x, z);
      pos[k++] = x; pos[k++] = h[j * N1 + i]; pos[k++] = z;
    }
  }
  const idx = [];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const a = j * N1 + i, b = a + 1, c = a + N1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { N, N1, cell, h, pos, normal: g.attributes.normal.array };
}

const TILE = 10;    // cells a side
const BLOCK = 2;    // cells a side of the blocks the horizon looks at

// A cell wholly inside the arena is under its floor: it is never seen.
function underFloor(G, i, j) {
  const x = -TERRAIN_HALF + i * G.cell, z = -TERRAIN_HALF + j * G.cell;
  return Math.max(Math.abs(x), Math.abs(x + G.cell), Math.abs(z), Math.abs(z + G.cell)) <= HALF;
}

// One tile: its cells outside the arena floor, with the normals of the whole grid, so the seams do not show.
function tileGeometry(G, ti, tj) {
  const pos = [], nrm = [], idx = [], vid = new Map();
  const vertex = (i, j) => {
    const k = j * G.N1 + i;
    if (!vid.has(k)) {
      vid.set(k, pos.length / 3);
      pos.push(G.pos[k * 3], G.pos[k * 3 + 1], G.pos[k * 3 + 2]);
      nrm.push(G.normal[k * 3], G.normal[k * 3 + 1], G.normal[k * 3 + 2]);
    }
    return vid.get(k);
  };
  for (let j = tj * TILE; j < (tj + 1) * TILE; j++) {
    for (let i = ti * TILE; i < (ti + 1) * TILE; i++) {
      if (underFloor(G, i, j)) continue;
      const a = vertex(i, j), b = vertex(i + 1, j), c = vertex(i, j + 1), d = vertex(i + 1, j + 1);
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

// The tile in blocks, each a circle on the map and its highest point. A tile is hidden when all its blocks are, which is
// far more often than when one circle around all of it is.
function tileParts(G, ti, tj) {
  const parts = [], side = BLOCK * G.cell;
  for (let j = tj * TILE; j < (tj + 1) * TILE; j += BLOCK) {
    for (let i = ti * TILE; i < (ti + 1) * TILE; i += BLOCK) {
      let top = -Infinity, open = false;
      for (let v = 0; v <= BLOCK; v++) {
        for (let u = 0; u <= BLOCK; u++) top = Math.max(top, G.h[(j + v) * G.N1 + i + u]);
      }
      for (let v = 0; v < BLOCK; v++) {
        for (let u = 0; u < BLOCK; u++) open = open || !underFloor(G, i + u, j + v);
      }
      if (open) {
        parts.push({
          x: -TERRAIN_HALF + i * G.cell + side / 2, z: -TERRAIN_HALF + j * G.cell + side / 2,
          r: side * Math.SQRT1_2, top,
        });
      }
    }
  }
  return parts;
}

// One level each: hills this gentle look wrong with fewer triangles at any distance the player can have from them.
function terrainTiles(G) {
  const items = [], T = TERRAIN_SEG / TILE;
  for (let tj = 0; tj < T; tj++) {
    for (let ti = 0; ti < T; ti++) {
      const parts = tileParts(G, ti, tj);
      if (!parts.length) continue;   // all of it is under the arena floor
      items.push({ ...makeItem(`tile_${ti}_${tj}`, 'tile', [tileGeometry(G, ti, tj)], [0]), parts });
    }
  }
  return items;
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

// Tree clusters and pennants, one item each. Each cluster has 1 to 3 trees.
function sceneryItems(rand) {
  const items = [];
  const clusters = 70;
  for (let i = 0; i < clusters; i++) {
    let x = 0, z = 0, ok = false;
    for (let tries = 0; tries < 8 && !ok; tries++) {
      const a = rand() * Math.PI * 2, r = 75 + Math.pow(rand(), 0.7) * 150;
      [x, z] = outside(Math.cos(a) * r, Math.sin(a) * r, 9);
      ok = Math.abs(z - riverZ(x)) > 10 && !nearCastle(x, z);
    }
    if (!ok) continue;
    const n = 1 + Math.floor(rand() * 3);
    const parts = [];
    for (let t = 0; t < n; t++) treePieces(parts, rand, x + (rand() - 0.5) * 9, z + (rand() - 0.5) * 9);
    items.push(makeItem(`trees_${i}`, 'trees', [weld(parts)], [0]));
  }
  const flags = [COLORS.pennantGold, COLORS.pennantPurple];
  for (let i = 0; i < 18; i++) {
    const a = rand() * Math.PI * 2, r = 60 + rand() * 120;
    const [x, z] = outside(Math.cos(a) * r, Math.sin(a) * r, 4);
    if (Math.abs(z - riverZ(x)) < 8 || nearCastle(x, z)) continue;
    const parts = [];
    pennant(parts, rand, x, z, flags[i % 2]);
    items.push(makeItem(`pennant_${i}`, 'pennant', [weld(parts)], [0]));
  }
  return items;
}

// The landscape beyond the arena: terrain tiles (drawn with `terrainMaterial`) and the props (trees and pennants,
// toon material with vertex colours). Uniforms come from the caller (shared with the clouds).
export function createBattlefield(uniforms, seed = 11) {
  const rand = seeded(seed);
  const G = fullGrid();
  const tiles = terrainTiles(G);
  const props = sceneryItems(rand);
  const propMaterial = toonMaterial(0xffffff, { owned: true });
  propMaterial.vertexColors = true;
  // Mist by the distance from the eye, as the terrain has it. Three's own goes by depth, so a castle cleared up as it slid
  // to the edge of the screen, and its picture (impostors.js) could not carry the mist.
  const toon = propMaterial.onBeforeCompile;
  propMaterial.onBeforeCompile = (shader) => {
    toon(shader);
    shader.vertexShader = shader.vertexShader.replace('#include <fog_vertex>', 'vFogDepth = length(mvPosition.xyz);');
  };
  propMaterial.customProgramCacheKey = () => 'landscape-prop';
  propMaterial.needsUpdate = true;
  return { tiles, props, terrainMaterial: terrainMaterial(uniforms), propMaterial };
}
