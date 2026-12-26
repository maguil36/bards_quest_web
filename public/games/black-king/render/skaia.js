// skaia.js: the Skaia set. A chessboard floor with gold inlay and a moving cloud shadow, glassy wall and ceiling panels
// that wake up near her, floating islands with towers and statues, distant castles, a gradient sky with banks of cloud,
// a sun, far spirograph rings and drifting light motes. Each group is one merged mesh, so the scenery is a few draw calls.
import * as THREE from '../vendor/three.module.js';
import { mergeGeometries, mergeVertices } from '../vendor/addons/BufferGeometryUtils.js';
import { COLORS, SKY, FLOOR, WALLS, PETALS, EFFECTS } from '../data/visuals.js';
import { TUNING } from '../data/tuning.js';
import { toonMaterial } from './toon.js';

const SUN_DIR = new THREE.Vector3(...SKY.sunDir).normalize();
// Where the wall panels wake up. effects.update keeps it on her position each frame.
export const wallFocus = new THREE.Vector3();

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A piece: a geometry moved and painted. Output is non-indexed with position, normal and colour only, so pieces can merge.
const tmpColor = new THREE.Color();
function piece(geo, hex, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, shade = 1 } = {}) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute('uv');
  g.applyMatrix4(m);
  g.computeVertexNormals();
  const n = g.attributes.position.count;
  tmpColor.set(hex);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = tmpColor.r * shade; col[i * 3 + 1] = tmpColor.g * shade; col[i * 3 + 2] = tmpColor.b * shade;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function mergedPieces(list) {
  return mergeGeometries(list, false);
}

// A soft radial texture (used for the sun, motes and shadows).
function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function sunTexture() {
  return canvasTexture(256, (g, s) => {
    const c = s / 2;
    const grad = g.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0, 'rgba(255,252,235,1)');
    grad.addColorStop(0.18, 'rgba(255,240,190,0.95)');
    grad.addColorStop(0.45, 'rgba(255,220,130,0.35)');
    grad.addColorStop(1, 'rgba(255,220,130,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    // Soft rays: thin wedges that fade with distance.
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < SKY.sunRays; i++) {
      const a = (i / SKY.sunRays) * Math.PI * 2 + (i % 2) * 0.06;
      const w = i % 2 ? 0.035 : 0.06;
      const rg = g.createLinearGradient(c, c, c + Math.cos(a) * c, c + Math.sin(a) * c);
      rg.addColorStop(0, 'rgba(255,240,200,0.42)');
      rg.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = rg;
      g.beginPath();
      g.moveTo(c, c);
      g.lineTo(c + Math.cos(a - w) * c, c + Math.sin(a - w) * c);
      g.lineTo(c + Math.cos(a + w) * c, c + Math.sin(a + w) * c);
      g.closePath();
      g.fill();
    }
  });
}

function shadowTexture() {
  return canvasTexture(128, (g, s) => {
    // Several soft blobs make a cloud shape, which tiles across the floor.
    const blobs = [[0.3, 0.35, 0.28], [0.62, 0.5, 0.32], [0.45, 0.72, 0.22], [0.8, 0.25, 0.2]];
    for (const [x, y, r] of blobs) {
      const grad = g.createRadialGradient(x * s, y * s, 0, x * s, y * s, r * s);
      grad.addColorStop(0, 'rgba(40,30,60,0.9)');
      grad.addColorStop(1, 'rgba(40,30,60,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, s, s);
    }
  });
}

// Chessboard: each tile has its own colour jitter and darkens toward the arena edge. Subdivided, so the shading is smooth.
function floorGeometry(half, rand) {
  const T = FLOOR.tile, n = Math.round((half * 2) / T), sub = 3;
  const warm = new THREE.Color(COLORS.tileWarm), cool = new THREE.Color(COLORS.tileCool);
  const pos = [], col = [], nrm = [], idx = [];
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const base = (i + j) % 2 ? warm : cool;
      const jit = 1 + (rand() - 0.5) * 2 * FLOOR.jitter;
      const x0 = -half + i * T, z0 = -half + j * T;
      const b = pos.length / 3;
      for (let a = 0; a <= sub; a++) {
        for (let k = 0; k <= sub; k++) {
          const x = x0 + (a / sub) * T, z = z0 + (k / sub) * T;
          // Edge darkening: 0 in the middle, FLOOR.edgeDarken at the outer ring.
          const edge = Math.max(Math.abs(x) / half, Math.abs(z) / half);
          const dark = 1 - FLOOR.edgeDarken * Math.pow(Math.max(0, (edge - 0.55) / 0.45), 1.6);
          c.copy(base).multiplyScalar(jit * dark);
          pos.push(x, 0, z);
          col.push(c.r, c.g, c.b);
          nrm.push(0, 1, 0);
        }
      }
      for (let a = 0; a < sub; a++) {
        for (let k = 0; k < sub; k++) {
          const p0 = b + a * (sub + 1) + k, p1 = p0 + 1, p2 = p0 + (sub + 1), p3 = p2 + 1;
          idx.push(p0, p1, p2, p1, p3, p2);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

// Gold inlay between the big squares: a bevelled strip along each seam, raised a little.
function inlayGeometry(half) {
  const T = FLOOR.tile, w = FLOOR.inlayWidth / 2, b = FLOOR.inlayBevel, h = FLOOR.inlayHeight;
  const gold = new THREE.Color(COLORS.inlayGold), hi = new THREE.Color(COLORS.inlayHi);
  // Cross-section: edge (dark gold), bevel up, bright top, bevel down, edge.
  const profile = [[-w - b, 0, gold], [-w, h, gold], [-w * 0.3, h, hi], [w * 0.3, h, hi], [w, h, gold], [w + b, 0, gold]];
  const parts = [];
  const strip = () => {
    const pos = [], col = [], idx = [];
    const segs = Math.round((half * 2) / 4);
    for (let s = 0; s <= segs; s++) {
      const t = -half + (s / segs) * half * 2;
      for (const [o, y, c] of profile) {
        pos.push(t, y, o);
        col.push(c.r, c.g, c.b);
      }
    }
    const P = profile.length;
    for (let s = 0; s < segs; s++) {
      for (let k = 0; k < P - 1; k++) {
        const a = s * P + k, bb = a + P;
        idx.push(a, bb, a + 1, a + 1, bb, bb + 1);
      }
    }
    return { pos, col, idx };
  };
  // Lines along x at each seam z, and lines along z at each seam x.
  for (let k = 1; k * T < half * 2; k++) {
    const s = -half + k * T;
    for (const axis of ['x', 'z']) {
      const geo = strip();
      const p = geo.pos;
      for (let i = 0; i < p.length; i += 3) {
        // The strip runs along the first axis; the profile offsets along the second.
        const along = p[i], up = p[i + 1], across = p[i + 2];
        if (axis === 'x') { p[i] = along; p[i + 1] = up; p[i + 2] = s + across; }
        else { p[i] = s + across; p[i + 1] = up; p[i + 2] = along; }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(geo.col, 3));
      g.setIndex(geo.idx);
      g.computeVertexNormals();
      parts.push(g);
    }
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
}

// Glassy panels for the walls and ceiling. Each panel is one quad with local uv; the shader draws its rim.
function panelGeometry(half, h) {
  const P = 4;
  const pos = [], nrm = [], uv = [], idx = [];
  const wall = (origin, u, v, normal) => {
    const nu = Math.max(1, Math.round(Math.hypot(...u) / P)), nv = Math.max(1, Math.round(Math.hypot(...v) / P));
    for (let a = 0; a < nu; a++) {
      for (let b = 0; b < nv; b++) {
        const base = pos.length / 3;
        for (let [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const s = (a + i) / nu, t = (b + j) / nv;
          pos.push(origin[0] + u[0] * s + v[0] * t, origin[1] + u[1] * s + v[1] * t, origin[2] + u[2] * s + v[2] * t);
          nrm.push(...normal);
          uv.push(i, j);
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
  };
  const L = half * 2;
  wall([-half, 0, -half], [L, 0, 0], [0, h, 0], [0, 0, 1]);
  wall([-half, 0, half], [L, 0, 0], [0, h, 0], [0, 0, -1]);
  wall([-half, 0, -half], [0, 0, L], [0, h, 0], [1, 0, 0]);
  wall([half, 0, -half], [0, 0, L], [0, h, 0], [-1, 0, 0]);
  wall([-half, h, -half], [L, 0, 0], [0, 0, L], [0, -1, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

const PANEL_VERT = `
varying vec3 vWorld;
varying vec3 vN;
varying vec2 vUv;
void main() {
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  vN = normal;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;
const PANEL_FRAG = `
uniform vec3 uFocus;
uniform vec3 uColor;
uniform float uTime;
uniform float uIdle;
uniform float uActive;
uniform float uFadeNear;
uniform float uFadeFar;
varying vec3 vWorld;
varying vec3 vN;
varying vec2 vUv;
void main() {
  float d = distance(vWorld, uFocus);
  float near = 1.0 - smoothstep(uFadeNear, uFadeFar, d);
  float a = mix(uIdle, uActive, near);
  vec3 V = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - abs(dot(normalize(vN), V)), 2.5);
  vec2 e = min(vUv, 1.0 - vUv);
  float rim = 1.0 - smoothstep(0.03, 0.09, min(e.x, e.y));
  float sheen = 0.5 + 0.5 * sin(vWorld.x * 0.7 + vWorld.y * 0.5 + vWorld.z * 0.6 - uTime * 0.9);
  vec3 col = uColor * (0.6 + 0.4 * sheen) + vec3(1.0, 0.97, 0.85) * fres * 0.4 + vec3(1.0, 0.9, 0.5) * rim * 0.8;
  gl_FragColor = vec4(col, a * (0.3 + 0.7 * max(rim, fres)));
  #include <colorspace_fragment>
}`;

// Soft, pale rock with layered tiers; grass lip; trees, statues and columns all share the one merged island mesh.
function islandParts(rand, parts) {
  const r = 4 + rand() * 9;
  const rock = '#b9b0c4';
  const grass = COLORS.islandGrass;
  parts.push(piece(new THREE.CylinderGeometry(r, r * 0.92, 1.4, 9 + Math.floor(rand() * 3)), grass, { y: 0 }));
  // Grass lip hanging over the rock.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rand() * 0.4;
    parts.push(piece(new THREE.ConeGeometry(r * 0.2, 2 + rand() * 1.5, 5), grass, { x: Math.cos(a) * r * 0.9, y: -0.6, z: Math.sin(a) * r * 0.9, rx: Math.PI, shade: 0.9 }));
  }
  // Layered rock: three tiers narrowing downwards.
  let y = -0.7, rr = r * 0.9;
  for (let k = 0; k < 3; k++) {
    const hh = r * (0.8 + rand() * 0.5) * (1 - k * 0.22);
    parts.push(piece(new THREE.ConeGeometry(rr, hh, 8), rock, { y: y - hh / 2, rx: Math.PI, shade: 1 - k * 0.08 }));
    y -= hh * 0.9;
    rr *= 0.62;
  }
  // Trees: a trunk and a squashed crown, on the grass.
  const trees = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < trees; i++) {
    const a = rand() * Math.PI * 2, d = rand() * r * 0.6;
    const tx = Math.cos(a) * d, tz = Math.sin(a) * d, s = 0.8 + rand() * 0.6;
    parts.push(piece(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 1.6 * s, 6), '#8a6a4a', { x: tx, y: 0.7 + 0.8 * s, z: tz }));
    parts.push(piece(new THREE.IcosahedronGeometry(1.1 * s, 1), '#7fc46e', { x: tx, y: 2.1 * s + 0.7, z: tz, sy: 0.9 }));
  }
  // Chess-piece statue, a pawn or a rook.
  if (rand() < 0.7) {
    const a = rand() * Math.PI * 2, d = r * 0.35;
    const sx = Math.cos(a) * d, sz = Math.sin(a) * d;
    if (rand() < 0.5) {
      const prof = [[0.01, 0], [0.7, 0], [0.7, 0.2], [0.45, 0.35], [0.28, 0.6], [0.36, 0.8], [0.5, 1.0], [0.4, 1.15], [0.2, 1.25], [0.01, 1.35]].map(([x, yy]) => new THREE.Vector2(x, yy));
      parts.push(piece(new THREE.LatheGeometry(prof, 12), '#f4efe6', { x: sx, y: 0.7, z: sz, sx: 1.2, sy: 1.2, sz: 1.2 }));
    } else {
      parts.push(piece(new THREE.BoxGeometry(1.1, 2.6, 1.1), '#f4efe6', { x: sx, y: 0.7 + 1.3, z: sz }));
      for (let c = 0; c < 4; c++) {
        const cx = (c % 2 ? 0.35 : -0.35), cz = (c < 2 ? 0.35 : -0.35);
        parts.push(piece(new THREE.BoxGeometry(0.28, 0.4, 0.28), '#f4efe6', { x: sx + cx, y: 0.7 + 2.8, z: sz + cz }));
      }
    }
  }
  // Broken column: a shaft with a jagged top and a fallen drum.
  if (rand() < 0.5) {
    const a = rand() * Math.PI * 2, d = r * 0.5;
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d, h = 3 + rand() * 4;
    parts.push(piece(new THREE.CylinderGeometry(0.55, 0.65, h, 10), '#f1ead8', { x: cx, y: 0.7 + h / 2, z: cz }));
    parts.push(piece(new THREE.CylinderGeometry(0.75, 0.75, 0.3, 10), '#e4dcc8', { x: cx, y: 0.85, z: cz }));
    parts.push(piece(new THREE.CylinderGeometry(0.62, 0.62, 0.9, 10), '#e9e0c9', { x: cx + 1.6, y: 0.5, z: cz - 0.8, rz: Math.PI / 2, ry: rand() }));
  }
}

// A distant castle silhouette: towers, a keep and a few spires, all in one colour.
function castleParts(rand, parts, hex, { x, z, scale, yaw }) {
  const towers = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < towers; i++) {
    const h = (6 + rand() * 14) * scale, w = (2 + rand() * 3) * scale;
    const ox = (i - towers / 2) * w * 1.3 + (rand() - 0.5) * w;
    parts.push(piece(new THREE.BoxGeometry(w, h, w), hex, { x: ox, y: h / 2, z: 0 }));
    parts.push(piece(new THREE.ConeGeometry(w * 0.75, w * (1.2 + rand()), 6), hex, { x: ox, y: h + w * 0.6, z: 0 }));
  }
  parts.push(piece(new THREE.BoxGeometry(14 * scale, 4 * scale, 3 * scale), hex, { x: 0, y: 2 * scale, z: 0 }));
  // Move the set to its bearing and turn it to face the arena.
  const rot = new THREE.Matrix4().makeRotationY(yaw);
  const tr = new THREE.Matrix4().makeTranslation(x, 0, z);
  const m = tr.multiply(rot);
  // The set's pieces are the last towers * 2 + 1 entries.
  for (let i = parts.length - towers * 2 - 1; i < parts.length; i++) parts[i] = parts[i].clone().applyMatrix4(m);
}

// Cumulus bank: clusters of puffs. Vertex colour is lit on top and shaded underneath.
function cloudBank(rand, count, radius, height, size) {
  const lit = new THREE.Color(COLORS.cloudLit), shade = new THREE.Color(COLORS.cloudShade);
  const parts = [];
  const n = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand() * 0.25;
    const rad = radius * (0.9 + rand() * 0.2);
    const cx = Math.cos(a) * rad, cz = Math.sin(a) * rad, cy = height + rand() * 4;
    const puffs = 4 + Math.floor(rand() * 3);
    for (let k = 0; k < puffs; k++) {
      const s = size * (0.45 + rand() * 0.55);
      const ox = (k - puffs / 2) * size * 0.45 + (rand() - 0.5) * size * 0.3;
      const oy = (rand() - 0.3) * size * 0.25;
      // The icosahedron comes non-indexed; merge its vertices so the normals can be smooth.
      const g = mergeVertices(new THREE.IcosahedronGeometry(s, 2).deleteAttribute('uv'));
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(cx + ox, cy + oy, cz + ox * 0.4), new THREE.Quaternion(), new THREE.Vector3(1.5, 0.62, 1.25)));
      g.computeVertexNormals();
      const p = g.attributes.position, nn = g.attributes.normal;
      const col = new Float32Array(p.count * 3);
      for (let v = 0; v < p.count; v++) {
        n.fromBufferAttribute(nn, v);
        const t = THREE.MathUtils.smoothstep(n.y, -0.35, 0.55);
        const c = shade.clone().lerp(lit, t);
        col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      parts.push(g.index ? g.toNonIndexed() : g);
    }
  }
  return mergeGeometries(parts, false);
}

// Far spirograph rings: a few flower-like curves as one LineSegments.
function spirographRings(rand) {
  const pos = [];
  const seg = 120;
  for (let r = 0; r < SKY.ringCount; r++) {
    const R = SKY.ringRadius[0] + rand() * (SKY.ringRadius[1] - SKY.ringRadius[0]);
    const k = 5 + Math.floor(rand() * 6), a = 6 + rand() * 10, h = 60 + rand() * 90;
    const yaw = rand() * Math.PI * 2;
    let px = null, py = null, pz = null;
    for (let i = 0; i <= seg; i++) {
      const t = (i / seg) * Math.PI * 2;
      const rr = R + a * Math.cos(k * t);
      const x = Math.cos(t + yaw) * rr, z = Math.sin(t + yaw) * rr, y = h + a * 0.5 * Math.sin(k * t);
      if (px !== null) pos.push(px, py, pz, x, y, z);
      px = x; py = y; pz = z;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

export function createSkaia(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const half = TUNING.arena.half;
  const wallH = TUNING.arena.wallHeight;
  const rand = seeded(7);

  // Floor: chessboard, gold inlay, edge glow, cloud shadow.
  const floorMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.FrontSide });
  group.add(new THREE.Mesh(floorGeometry(half, rand), floorMat));
  const inlay = new THREE.Mesh(inlayGeometry(half), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  group.add(inlay);
  const shadowTex = shadowTexture();
  shadowTex.wrapS = shadowTex.wrapT = THREE.RepeatWrapping;
  shadowTex.repeat.set(2, 2);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: FLOOR.shadowOpacity, depthWrite: false, color: 0x2a1f40 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  shadow.renderOrder = 1;
  group.add(shadow);
  group.add(edgeGlowMesh(half));

  // Walls and ceiling: glassy panels, faint until she is near.
  const panelColor = new THREE.Color(COLORS.wallPanel);
  const panelUniforms = {
    uFocus: { value: new THREE.Vector3() }, uColor: { value: panelColor }, uTime: { value: 0 },
    uIdle: { value: WALLS.idleAlpha }, uActive: { value: WALLS.activeAlpha },
    uFadeNear: { value: 2 }, uFadeFar: { value: WALLS.fadeFar }
  };
  const panels = new THREE.Mesh(panelGeometry(half, wallH), new THREE.ShaderMaterial({
    uniforms: panelUniforms, vertexShader: PANEL_VERT, fragmentShader: PANEL_FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide
  }));
  panels.renderOrder = 3;
  group.add(panels);

  // Islands with their towers, trees, statues and columns: one merged mesh with vertex colours.
  const islandPieces = [];
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + rand() * 0.4;
    const d = 75 + rand() * 110;
    const parts = [];
    islandParts(rand, parts);
    const y = -30 + rand() * 60;
    const x = Math.cos(ang) * d, z = Math.sin(ang) * d;
    for (const g of parts) {
      g.translate(x, y, z);
      islandPieces.push(g);
    }
  }
  const islandMat = toonMaterial(0xffffff, { owned: true });
  islandMat.vertexColors = true;
  islandMat.needsUpdate = true;
  group.add(new THREE.Mesh(mergedPieces(islandPieces), islandMat));

  // Sky: a gradient dome, cloud banks, a sun, castles and far rings. All follow the camera's position.
  const sky = new THREE.Group();
  scene.add(sky);
  const R = 380;
  const domeGeo = new THREE.SphereGeometry(R, 24, 12);
  const colors = [];
  const zen = new THREE.Color(SKY.zenith), top = new THREE.Color(SKY.top), hor = new THREE.Color(SKY.horizon), bot = new THREE.Color(SKY.bottom);
  const p = domeGeo.attributes.position;
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(-1, Math.min(1, p.getY(i) / R));
    if (t >= 0) {
      c.copy(hor).lerp(top, Math.min(1, t * 2.4));
      c.lerp(zen, Math.max(0, t - 0.3) * 1.2);
    } else {
      c.copy(hor).lerp(bot, Math.min(1, -t * 2.5));
    }
    colors.push(c.r, c.g, c.b);
  }
  domeGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false }));
  dome.renderOrder = -10;
  sky.add(dome);

  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTexture(), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
  sun.position.copy(SUN_DIR).multiplyScalar(SKY.sunDistance);
  sun.scale.set(SKY.sunSize, SKY.sunSize, 1);
  sun.renderOrder = -5;
  sky.add(sun);

  const banks = [];
  for (const L of [SKY.banksFar, SKY.banksNear]) {
    const mesh = new THREE.Mesh(cloudBank(rand, L.count, L.radius, L.height, L.size), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    mesh.userData.speed = L.speed;
    sky.add(mesh);
    banks.push(mesh);
  }

  const rings = new THREE.LineSegments(spirographRings(rand), new THREE.LineBasicMaterial({ color: COLORS.spiro, transparent: true, opacity: SKY.ringOpacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sky.add(rings);

  // Castles: a dark set near one side and a pale set far off, both silhouettes.
  const dark = [], light = [];
  castleParts(rand, dark, COLORS.castleDark, { x: 150, z: -190, scale: 1.4, yaw: 0.6 });
  castleParts(rand, light, COLORS.castleLight, { x: -260, z: 170, scale: 2.0, yaw: -0.4 });
  sky.add(new THREE.Mesh(mergedPieces(dark), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
  sky.add(new THREE.Mesh(mergedPieces(light), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));

  // Petals and light motes: one Points object, moved in place.
  const N = EFFECTS.petalCount;
  const ppos = new Float32Array(N * 3), pvel = new Float32Array(N * 3), pcol = new Float32Array(N * 3);
  const petal = new THREE.Color(COLORS.petal), mote = new THREE.Color(COLORS.mote);
  for (let i = 0; i < N; i++) {
    ppos[i * 3] = (rand() - 0.5) * PETALS.spread * 2;
    ppos[i * 3 + 1] = rand() * PETALS.height;
    ppos[i * 3 + 2] = (rand() - 0.5) * PETALS.spread * 2;
    pvel[i * 3] = (rand() - 0.5) * PETALS.drift;
    pvel[i * 3 + 1] = -PETALS.speed * (0.4 + rand() * 0.6);
    pvel[i * 3 + 2] = (rand() - 0.5) * PETALS.drift;
    const cc = i % 3 ? petal : mote;
    pcol[i * 3] = cc.r; pcol[i * 3 + 1] = cc.g; pcol[i * 3 + 2] = cc.b;
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  pg.setAttribute('color', new THREE.BufferAttribute(pcol, 3));
  const petals = new THREE.Points(pg, new THREE.PointsMaterial({ size: PETALS.size, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true }));
  petals.frustumCulled = false;
  group.add(petals);
  const spreadHalf = PETALS.spread;

  return {
    group,
    // camPos moves the sky with the camera. focusPos (default: wallFocus) is where the wall panels wake up.
    update(dt, camPos, focusPos) {
      if (camPos) sky.position.copy(camPos);
      for (const b of banks) b.rotation.y += b.userData.speed * dt;
      rings.rotation.y += 0.002 * dt;
      shadowTex.offset.x += FLOOR.shadowSpeed[0] * dt / (half * 2);
      shadowTex.offset.y += FLOOR.shadowSpeed[1] * dt / (half * 2);
      panelUniforms.uTime.value += dt;
      panelUniforms.uFocus.value.copy(focusPos || wallFocus);
      for (let i = 0; i < N; i++) {
        const k = i * 3;
        ppos[k] += pvel[k] * dt;
        ppos[k + 1] += pvel[k + 1] * dt;
        ppos[k + 2] += pvel[k + 2] * dt;
        if (ppos[k + 1] < 0) { ppos[k + 1] += PETALS.height; }
        if (ppos[k] > spreadHalf) ppos[k] -= spreadHalf * 2; else if (ppos[k] < -spreadHalf) ppos[k] += spreadHalf * 2;
        if (ppos[k + 2] > spreadHalf) ppos[k + 2] -= spreadHalf * 2; else if (ppos[k + 2] < -spreadHalf) ppos[k + 2] += spreadHalf * 2;
      }
      pg.attributes.position.needsUpdate = true;
    }
  };
}

// Edge glow: four bands inside the arena edge, gold at the edge and black inside (additive, so black is invisible).
function edgeGlowMesh(half) {
  const band = 2.4;
  const gold = new THREE.Color(COLORS.edgeGlow);
  const pos = [], col = [], idx = [];
  const quad = (o0, o1, i0, i1) => {
    const base = pos.length / 3;
    for (const [x, z] of [o0, o1, i0, i1]) pos.push(x, 0.04, z);
    col.push(gold.r, gold.g, gold.b, gold.r, gold.g, gold.b, 0, 0, 0, 0, 0, 0);
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  };
  const h = half, b = band;
  quad([-h, -h], [h, -h], [-h + b, -h + b], [h - b, -h + b]);
  quad([-h, h], [h, h], [-h + b, h - b], [h - b, h - b]);
  quad([-h, -h], [-h, h], [-h + b, -h + b], [-h + b, h - b]);
  quad([h, -h], [h, h], [h - b, -h + b], [h - b, h - b]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

let dotTex = null;
function softDot() {
  if (!dotTex) {
    dotTex = canvasTexture(64, (g, s) => {
      const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.8)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, s, s);
    });
  }
  return dotTex;
}
