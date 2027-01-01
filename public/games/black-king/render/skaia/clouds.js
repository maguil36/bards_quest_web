// clouds.js: painted cumulus. Eight clouds are drawn once into a small atlas (canvas, at start-up) as a mask and a light
// value, and a shader turns the light value into three flat tones: white, pale blue and lavender. Each cloud on screen is
// one quad that faces the arena, so the outlines stay round at any distance and a whole sky costs a few hundred triangles.
// Three rings: far banks and near banks (they drift with the dome) and the arena clouds. Six of those carry a vision: a
// soft blue silhouette that fades in and out every 8 s.
import * as THREE from '../../vendor/three.module.js';
import { COLORS, SKY } from '../../data/visuals.js';
import { canvasTexture, seeded } from './layout.js';

const SUN_DIR = new THREE.Vector3(...SKY.sunDir).normalize();
const CW = 512, CH = 256, COLS = 2, ROWS = 4;   // atlas cells
const FLOOR_Y = 214;                            // the flat bottom of a cloud in its cell

// Red: the mask. Green: how much light a spot gets. Puffs go from the back (high and small) to the front (low and wide),
// each with its own shadow side, so the scallops show inside the cloud and not only on its edge.
function drawCloud(g, ox, oy, rand) {
  g.save();
  g.beginPath(); g.rect(ox, oy, CW, CH); g.clip();
  g.fillStyle = 'rgb(0,70,0)'; g.fillRect(ox, oy, CW, CH);
  const towers = 2 + Math.floor(rand() * 2), puffs = [];
  for (let k = 0; k < towers; k++) {
    const cx = CW * (0.26 + (0.48 * (k + 0.5)) / towers) + (rand() - 0.5) * 40, top = 50 + rand() * 60, half = 70 + rand() * 36;
    for (let row = 0; row < 3; row++) {
      const u = row / 2, y = top + (FLOOR_Y - 46 - top) * u + 18, wide = half * (0.3 + 0.8 * u), n = 1 + row;
      for (let i = 0; i < n; i++) {
        const q = n > 1 ? i / (n - 1) - 0.5 : 0;
        puffs.push({
          x: cx + q * 2 * wide + (rand() - 0.5) * 18, y: y + Math.abs(q) * 24 + (rand() - 0.5) * 10,
          r: 38 + 12 * u + rand() * 14,
        });
      }
    }
  }
  for (let i = 0; i < 7; i++) {   // the skirt: low puffs that taper off to both sides, all in shade
    const q = i / 6 - 0.5;
    puffs.push({
      x: CW / 2 + q * CW * 0.8, y: FLOOR_Y - 12 - 16 * (1 - Math.abs(q) * 2) + rand() * 5,
      r: 18 + 26 * (1 - Math.abs(q) * 1.7) + rand() * 6,
    });
  }
  puffs.sort((a, b) => a.y - b.y);
  g.beginPath(); g.rect(ox, oy, CW, FLOOR_Y); g.clip();
  const disc = (x, y, r, v) => {
    g.fillStyle = `rgb(255,${v},0)`; g.beginPath();
    g.arc(ox + x, oy + y, r, 0, Math.PI * 2); g.fill();
  };
  for (const p of puffs) {
    const low = Math.min(1, Math.max(0, (p.y - 130) / 60));   // the bottom of the cloud lies in its own shade
    disc(p.x, p.y, p.r, low > 0.6 ? 70 : 150);
    disc(p.x - p.r * 0.08, p.y - p.r * 0.12, p.r * 0.88, low > 0.6 ? 150 : 255);
  }
  // One soft shade over the lower part, so the tones step down the whole cloud and not puff by puff.
  g.globalCompositeOperation = 'multiply';
  const fall = g.createLinearGradient(0, oy + 130, 0, oy + FLOOR_Y);
  fall.addColorStop(0, 'rgb(255,255,255)'); fall.addColorStop(1, 'rgb(255,120,255)');
  g.fillStyle = fall; g.fillRect(ox, oy, CW, CH);
  g.restore();
}

function cloudAtlas() {
  const rand = seeded(41);
  const tex = canvasTexture(CW * COLS, (g) => {
    for (let i = 0; i < COLS * ROWS; i++) drawCloud(g, (i % COLS) * CW, Math.floor(i / COLS) * CH, rand);
  });
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Shared uniforms for every cloud material, the visions and the battlefield.
export function cloudUniforms() {
  return {
    uSun: { value: SUN_DIR.clone() },
    uWhite: { value: new THREE.Color(COLORS.cloudLit) },
    uBlue: { value: new THREE.Color(COLORS.cloudShade) },
    uLav: { value: new THREE.Color(COLORS.cloudLavender) },
    uHor: { value: new THREE.Color(COLORS.fog) },
    uCam: { value: new THREE.Vector3() },
    uTime: { value: 0 },
    uAtlas: { value: cloudAtlas() }
  };
}

const VERT = `
attribute vec2 aTone;
varying vec2 vUv, vTone;
void main() { vUv = uv; vTone = aTone; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `
uniform sampler2D uAtlas; uniform vec3 uWhite, uBlue, uLav, uHor;
varying vec2 vUv, vTone;
void main() {
  vec4 t = texture2D(uAtlas, vUv);
  float a = smoothstep(0.35, 0.62, t.r);
  if (a < 0.01) discard;
  vec3 c = mix(uLav, uBlue, smoothstep(0.34, 0.46, t.g));
  c = mix(c, uWhite, smoothstep(0.66, 0.78, t.g));
  c *= mix(vec3(1.0), vec3(1.04, 0.96, 0.86), vTone.y);   // warmer toward the sun
  gl_FragColor = vec4(mix(c, uHor, vTone.x), a);
  #include <colorspace_fragment>
}`;

// One mesh of quads. list: { x, y, z, w, haze } with y at the flat bottom; every quad faces the middle of the arena.
function cloudMesh(list, uniforms, rand, order) {
  const pos = [], uv = [], tone = [], idx = [];
  for (const c of list.slice().sort((p, q) => Math.hypot(q.x, q.z) - Math.hypot(p.x, p.z))) {
    const l = Math.hypot(c.x, c.z) || 1, rx = c.z / l, rz = -c.x / l, h = c.w / 2,
      cell = Math.floor(rand() * COLS * ROWS), flip = rand() < 0.5;
    const u0 = (cell % COLS) / COLS, v1 = 1 - Math.floor(cell / COLS) / ROWS, base = pos.length / 3,
      drop = h * (1 - FLOOR_Y / CH);
    const warm = Math.pow(Math.max(0, (c.x * SUN_DIR.x + c.z * SUN_DIR.z) / (l * Math.hypot(SUN_DIR.x, SUN_DIR.z))), 3) * 0.8;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const k = (i - 0.5) * c.w;
      pos.push(c.x + rx * k, c.y - drop + j * h, c.z + rz * k);
      uv.push(u0 + (flip ? 1 - i : i) / COLS, v1 - (1 - j) / ROWS);
      tone.push(c.haze, warm);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aTone', new THREE.Float32BufferAttribute(tone, 2));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
  }));
  mesh.renderOrder = order;
  mesh.frustumCulled = false;
  return mesh;
}

// Sky banks: rings of cumulus round the dome, in the sky group (which follows the camera's ground position).
export function skyBanks(rand, uniforms) {
  return [[SKY.banksFar, -3], [SKY.banksNear, -2]].map(([L, order]) => {
    const list = Array.from({ length: L.count }, (_, i) => {
      const a = (i / L.count) * Math.PI * 2 + rand() * 0.3, r = L.radius * (0.94 + rand() * 0.12);
      return {
        x: Math.cos(a) * r, z: Math.sin(a) * r, y: L.low + rand() * (L.high - L.low),
        w: L.size * (0.7 + rand() * 0.6), haze: L.haze,
      };
    });
    const mesh = cloudMesh(list, uniforms, rand, order);
    mesh.userData.speed = L.speed;
    return mesh;
  });
}

// The arena clouds: nearer, higher, some with a vision. Returns the mesh and the biggest ones.
export function arenaSea(rand, uniforms) {
  const A = SKY.arenaClouds;
  const list = Array.from({ length: A.count }, (_, i) => {
    const a = (i / A.count) * Math.PI * 2 + rand() * 0.35, r = A.rMin + rand() * (A.rMax - A.rMin);
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: A.low + rand() * (A.high - A.low), w: A.size * (0.8 + rand() * 0.6), haze: 0 };
  });
  return { mesh: cloudMesh(list, uniforms, rand, -1), biggest: list.slice().sort((p, q) => q.w - p.w).slice(0, SKY.visionCount) };
}

// Vision atlas: six flat silhouettes drawn in blue tints, 3 x 2 cells of 256 px. No text.
const CELL = 256;
function drawVision(g, i) {
  const ox = (i % 3) * CELL, oy = Math.floor(i / 3) * CELL;
  g.save();
  g.translate(ox, oy);
  g.fillStyle = 'rgba(63,116,201,0.85)';
  g.strokeStyle = 'rgba(63,116,201,0.85)';
  g.lineCap = 'round';
  g.beginPath();
  if (i === 0) { // a girl with a whip
    g.arc(118, 62, 24, 0, Math.PI * 2);
    g.moveTo(92, 92); g.quadraticCurveTo(70, 150, 84, 230);
    g.lineTo(158, 230); g.quadraticCurveTo(176, 150, 146, 92);
    g.closePath();
    g.fill();
    g.beginPath(); g.lineWidth = 7;
    g.moveTo(150, 120); g.bezierCurveTo(220, 90, 170, 40, 228, 26); g.stroke();
  } else if (i === 1) { // a tower with a planet
    g.moveTo(96, 230); g.lineTo(96, 96); g.lineTo(88, 96);
    g.lineTo(128, 42); g.lineTo(168, 96); g.lineTo(160, 96);
    g.lineTo(160, 230); g.closePath();
    g.fill();
    g.beginPath(); g.arc(196, 62, 30, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.lineWidth = 6;
    g.ellipse(196, 62, 52, 12, -0.3, 0, Math.PI * 2); g.stroke();
  } else if (i === 2) { // a chess king
    g.fillRect(64, 214, 128, 22);
    g.moveTo(84, 214); g.lineTo(96, 120); g.lineTo(160, 120);
    g.lineTo(172, 214); g.closePath(); g.fill();
    g.fillRect(84, 104, 88, 22);
    g.fillRect(124, 30, 8, 46); g.fillRect(106, 46, 44, 9);
  } else if (i === 3) { // a ship
    g.moveTo(44, 152); g.lineTo(212, 152); g.lineTo(184, 194);
    g.lineTo(76, 194); g.closePath(); g.fill();
    g.fillRect(124, 40, 7, 112);
    g.beginPath(); g.moveTo(134, 50); g.lineTo(134, 142);
    g.lineTo(192, 142); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(122, 62); g.lineTo(122, 142);
    g.lineTo(66, 142); g.closePath(); g.fill();
  } else if (i === 4) { // a house on a pillar
    g.fillRect(118, 130, 22, 110);
    g.fillRect(78, 74, 100, 58);
    g.beginPath(); g.moveTo(66, 76); g.lineTo(190, 76);
    g.lineTo(128, 20); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath(); g.arc(128, 104, 9, 0, Math.PI * 2); g.fill();
  } else { // a meteor with a tail
    const grad = g.createLinearGradient(170, 70, 36, 220);
    grad.addColorStop(0, 'rgba(63,116,201,0.85)'); grad.addColorStop(1, 'rgba(63,116,201,0)');
    g.strokeStyle = grad; g.lineWidth = 22;
    g.beginPath(); g.moveTo(166, 74);
    g.lineTo(40, 218); g.stroke();
    g.fillStyle = 'rgba(63,116,201,0.85)';
    g.beginPath(); g.arc(170, 76, 28, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

// The atlas: 768 x 512, six cells in three columns and two rows.
export function visionAtlas() {
  const tex = canvasTexture(CELL * 3, (g) => {
    g.clearRect(0, 0, CELL * 3, CELL * 2);
    for (let i = 0; i < 6; i++) drawVision(g, i);
  });
  return tex;
}

// One quad per vision on its cloud, facing the arena centre. Each quad has its own cell and phase.
export function visionMesh(biggest, uniforms, atlas) {
  const pos = [], uvs = [], ph = [], loc = [], idx = [];
  biggest.forEach((c, i) => {
    const dx = -c.x, dz = -c.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = dx / len, nz = dz / len;
    const s = c.w * SKY.visionSize / 2;
    const ox = c.x + nx * 2, oz = c.z + nz * 2, oy = c.y + c.w * 0.17;
    const rx = -nz, rz = nx; // right vector on the ground plane
    const col = i % 3, row = Math.floor(i / 3);
    const u0 = col / 3, u1 = (col + 1) / 3;
    const v0 = 1 - (row + 1) / 2, v1 = 1 - row / 2;
    const base = pos.length / 3;
    const corners = [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]];
    const lc = [[0, 0], [1, 0], [1, 1], [0, 1]];
    corners.forEach(([a, b, u, v], k) => {
      pos.push(ox + rx * a * s, oy + b * s, oz + rz * a * s);
      uvs.push(u, v);
      ph.push(i * 1.3);
      loc.push(lc[k][0], lc[k][1]);
    });
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('aPhase', new THREE.Float32BufferAttribute(ph, 1));
  g.setAttribute('aLoc', new THREE.Float32BufferAttribute(loc, 2));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uAtlas: { value: atlas }, uTime: uniforms.uTime, uPeriod: { value: SKY.visionPeriod } },
    vertexShader: `
      attribute float aPhase; attribute vec2 aLoc;
      varying vec2 vUv; varying vec2 vLoc; varying float vPh;
      void main() {
        vUv = uv; vLoc = aLoc; vPh = aPhase;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D uAtlas; uniform float uTime; uniform float uPeriod;
      varying vec2 vUv; varying vec2 vLoc; varying float vPh;
      void main() {
        float t = fract((uTime + vPh) / uPeriod);
        float s = sin(3.14159265 * t);
        float fade = s * s;
        vec2 c = vLoc * 2.0 - 1.0;
        float soft = 1.0 - smoothstep(0.55, 0.98, length(c));
        vec4 tex = texture2D(uAtlas, vUv);
        gl_FragColor = vec4(tex.rgb, tex.a * fade * soft * 0.7);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.renderOrder = 2;
  return mesh;
}
