// skaia.js: the Skaia set. Checkerboard arena with a glowing edge, gold-framed walls, floating islands and broken columns,
// a gradient sky with a sun, and layered clouds. Static parts are merged into a few meshes to keep draw calls low.
import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js';
import { COLORS } from '../data/visuals.js';
import { TUNING } from '../data/tuning.js';
import { toonMaterial } from './toon.js';

const SUN_DIR = new THREE.Vector3(-0.45, 1, 0.6).normalize();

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

// Bake a geometry with a transform and return it (non-indexed or indexed; all pieces use the same attributes).
function place(geo, x, y, z, { sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0 } = {}) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );
  const g = geo.clone();
  g.applyMatrix4(m);
  return g;
}

// All pieces must share attributes and indexing, so every piece is made non-indexed with position and normal only.
function merged(list) {
  const pieces = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.deleteAttribute('uv');
    return n;
  });
  return mergeGeometries(pieces, false);
}

function checkerTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const warm = '#' + COLORS.checkWarm.toString(16).padStart(6, '0');
  const cool = '#' + COLORS.checkCool.toString(16).padStart(6, '0');
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      g.fillStyle = (i + j) % 2 ? warm : cool;
      g.fillRect(i * 64, j * 64, 64, 64);
    }
  }
  // Thin seams so the grid reads at a distance.
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 3;
  for (let k = 0; k <= 4; k++) {
    g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64, 256); g.stroke();
    g.beginPath(); g.moveTo(0, k * 64); g.lineTo(256, k * 64); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set((TUNING.arena.half * 2) / 10, (TUNING.arena.half * 2) / 10);
  tex.anisotropy = 2;
  return tex;
}

function glowTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Edge glow: four bands inside the arena edge, gold at the edge and black inside (additive, so black is invisible).
function edgeGlow(half) {
  const band = 3.5;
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
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

function islandGeometry(rand, out) {
  const r = 4 + rand() * 9;
  const grass = place(new THREE.CylinderGeometry(r, r * 0.92, 1.4, 7 + Math.floor(rand() * 3)), 0, 0, 0);
  const rock = place(new THREE.ConeGeometry(r * 0.9, r * (1.6 + rand() * 1.2), 7), 0, -(r * 1.2), 0, { rx: Math.PI });
  out.grass.push(grass);
  out.stone.push(rock);
  if (rand() < 0.6) {
    const pieces = 1 + Math.floor(rand() * 2);
    for (let i = 0; i < pieces; i++) {
      const h = 3 + rand() * 9;
      out.stone.push(place(new THREE.CylinderGeometry(0.7, 0.85, h, 10), (rand() - 0.5) * r, 0.7 + h / 2, (rand() - 0.5) * r));
    }
  }
}

export function createSkaia(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const half = TUNING.arena.half;
  const rand = seeded(7);

  // Arena floor.
  const floorMat = new THREE.MeshBasicMaterial({ map: checkerTexture() });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);
  group.add(edgeGlow(half));

  // Gold frames on the walls and ceiling line.
  const h = TUNING.arena.wallHeight;
  const frame = [];
  const rail = 0.12;
  const rails = [0.1, h * 0.25, h * 0.5, h * 0.75, h];
  for (const y of rails) {
    frame.push(place(new THREE.BoxGeometry(half * 2, rail, rail), 0, y, -half));
    frame.push(place(new THREE.BoxGeometry(half * 2, rail, rail), 0, y, half));
    frame.push(place(new THREE.BoxGeometry(rail, rail, half * 2), -half, y, 0));
    frame.push(place(new THREE.BoxGeometry(rail, rail, half * 2), half, y, 0));
  }
  for (let t = -half; t <= half; t += 5) {
    frame.push(place(new THREE.BoxGeometry(rail, h, rail), t, h / 2, -half));
    frame.push(place(new THREE.BoxGeometry(rail, h, rail), t, h / 2, half));
    frame.push(place(new THREE.BoxGeometry(rail, h, rail), -half, h / 2, t));
    frame.push(place(new THREE.BoxGeometry(rail, h, rail), half, h / 2, t));
  }
  const frameMesh = new THREE.Mesh(merged(frame), new THREE.MeshBasicMaterial({ color: COLORS.wallGold }));
  group.add(frameMesh);

  // Islands and broken columns outside the arena.
  const set = { grass: [], stone: [] };
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + rand() * 0.4;
    const d = 75 + rand() * 110;
    const parts = { grass: [], stone: [] };
    islandGeometry(rand, parts);
    const y = -30 + rand() * 60;
    const x = Math.cos(ang) * d, z = Math.sin(ang) * d;
    for (const key of ['grass', 'stone']) {
      for (const g of parts[key]) {
        const moved = g.clone();
        moved.translate(x, y, z);
        set[key].push(moved);
      }
    }
  }
  const islandGrass = new THREE.Mesh(merged(set.grass), toonMaterial(COLORS.islandGrass, { owned: true }));
  const islandStone = new THREE.Mesh(merged(set.stone), toonMaterial(COLORS.islandStone));
  group.add(islandGrass, islandStone);

  // Sky: a gradient dome that follows the camera, with a sun sprite.
  const sky = new THREE.Group();
  scene.add(sky);
  const domeGeo = new THREE.SphereGeometry(380, 24, 12);
  const colors = [];
  const top = new THREE.Color(COLORS.skyTop), hor = new THREE.Color(COLORS.skyHorizon), bot = new THREE.Color(COLORS.skyBottom);
  const p = domeGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(-1, Math.min(1, p.getY(i) / 380));
    const c = t >= 0 ? hor.clone().lerp(top, Math.pow(t, 0.6)) : hor.clone().lerp(bot, Math.min(1, -t * 2.5));
    colors.push(c.r, c.g, c.b);
  }
  domeGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false }));
  dome.renderOrder = -10;
  sky.add(dome);
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,250,220,1)', 'rgba(255,230,160,0.55)'), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
  sun.position.copy(SUN_DIR).multiplyScalar(330);
  sun.scale.set(120, 120, 1);
  sky.add(sun);

  // Clouds: three slow layers, each one merged mesh.
  const clouds = [];
  const layers = [{ y: 45, r: 170, speed: 0.012, n: 14 }, { y: 70, r: 260, speed: 0.007, n: 16 }, { y: 100, r: 340, speed: 0.004, n: 18 }];
  for (const L of layers) {
    const parts = [];
    for (let i = 0; i < L.n; i++) {
      const a = (i / L.n) * Math.PI * 2 + rand() * 0.3;
      const rad = L.r * (0.85 + rand() * 0.25);
      const s = 10 + rand() * 14;
      for (let k = 0; k < 3; k++) {
        parts.push(place(new THREE.IcosahedronGeometry(s * (1 - k * 0.22), 0), Math.cos(a) * rad + (k - 1) * s * 0.7, L.y + rand() * 3, Math.sin(a) * rad, { sx: 1.6, sy: 0.6, sz: 1.1 }));
      }
    }
    const mesh = new THREE.Mesh(merged(parts), new THREE.MeshBasicMaterial({ color: COLORS.cloud, transparent: true, opacity: 0.92, fog: false }));
    mesh.userData.speed = L.speed;
    sky.add(mesh);
    clouds.push(mesh);
  }

  return {
    group,
    update(dt, camPos) {
      if (camPos) sky.position.copy(camPos);
      for (const c of clouds) c.rotation.y += c.userData.speed * dt;
    }
  };
}
