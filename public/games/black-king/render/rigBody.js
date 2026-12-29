// rigBody.js: the stick figure's body: its primitives, the rage form built from them, and the geometry cache. Every
// figure of one height and build shares one body geometry per detail level, so only the bones are per figure.
// Level 0 is the full body (972 triangles). Levels 1 and 2 have fewer sides (612 and 324)
// and keep the same bones and joints.
import * as THREE from '../vendor/three.module.js';
import * as BGU from '../vendor/addons/BufferGeometryUtils.js';
import { BONE_NAMES, BONE_PARENT, REST_OFFSET } from '../anims/bones.js';

export const v = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- geometry helpers (rest pose, world space of the rig) ----

function fixGeo(g, bone) {
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { si[i * 4] = bone; sw[i * 4] = 1; }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  return g;
}

// A cylinder between two points.
export function segment(a, b, r0, r1 = r0, radial = 7) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, radial, 1, false);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

export function ball(p, r, w = 9, h = 7) {
  const g = new THREE.SphereGeometry(r, w, h);
  g.translate(p.x, p.y, p.z);
  return g;
}

export function box(p, size, rot = null) {
  const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
  if (rot) g.applyQuaternion(rot);
  g.translate(p.x, p.y, p.z);
  return g;
}

export function colored(g, c) {
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

// ---- the body ----

// Body builds: thickness only. The bones and their rest offsets are the same for all three.
const BUILDS = { normal: { torso: 1, limb: 1 }, heavy: { torso: 1.35, limb: 1.3 }, slim: { torso: 0.82, limb: 0.8 } };

// A ring of `sides` at a detail level keeps its outline's thickness: its radius grows by
// the mean of 1 and 1 / cos(PI / sides).
const fat = (sides) => (1 + 1 / Math.cos(Math.PI / sides)) / 2;
function ring(n, level) {
  if (!level) return { n, k: 1 };
  const m = level === 1 ? (n === 8 ? 6 : 5) : 4;
  return { n: m, k: fat(m) };
}

// The body's parts in rig space at rest, with their bone indices. Level 0 is the same body as always.
function bodyParts(s, build, level) {
  const bk = BUILDS[build];
  const T = s * bk.torso, L = s * bk.limb;
  const P = {};
  for (const name of BONE_NAMES) {
    const parent = BONE_PARENT[name];
    const base = parent ? P[parent] : new THREE.Vector3();
    P[name] = base.clone().add(new THREE.Vector3(...REST_OFFSET[name]).multiplyScalar(s));
  }
  const sp = (n) => P[n].clone();
  const idx = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));
  const geos = [];
  const seg = (a, b, r0, r1, n, bone) => { const q = ring(n, level); geos.push(fixGeo(segment(a, b, r0 * q.k, r1 * q.k, q.n), bone)); };
  // A ball: sides and rings at level 0; `lod` gives [sides, rings] for levels 1 and 2, or null where it is left out.
  const ballAt = (p, r, w, h, lod, bone) => {
    const res = level ? lod[level - 1] : [w, h];
    if (res) geos.push(fixGeo(ball(p, r * (level ? fat(res[0]) : 1), res[0], res[1]), bone));
  };
  const r = 0.05 * L;
  // Torso.
  seg(sp('hips'), sp('spine'), 0.12 * T, 0.11 * T, 8, idx.spine);
  seg(sp('spine'), sp('chest'), 0.11 * T, 0.14 * T, 8, idx.chest);
  seg(sp('chest'), sp('neck'), 0.13 * T, 0.05 * T, 8, idx.neck);
  seg(sp('hips'), sp('hips').add(v(0, 0.02 * T, 0)), 0.14 * T, 0.14 * T, 8, idx.hips);
  ballAt(sp('head').add(v(0, 0.1 * T, 0)), 0.12 * T, 12, 9, [[8, 6], [6, 4]], idx.head);
  geos.push(fixGeo(box(sp('head').add(v(0, 0.1 * T, 0.12 * T)), [0.04 * T, 0.04 * T, 0.06 * T]), idx.head));
  for (const side of ['L', 'R']) {
    ballAt(sp(`shoulder.${side}`), r * 1.1, 7, 5, [[5, 4], null], idx[`shoulder.${side}`]);
    seg(sp(`upperArm.${side}`), sp(`foreArm.${side}`), r, r * 0.9, 6, idx[`upperArm.${side}`]);
    ballAt(sp(`foreArm.${side}`), r * 0.95, 6, 5, [[5, 4], null], idx[`foreArm.${side}`]);
    seg(sp(`foreArm.${side}`), sp(`hand.${side}`), r * 0.9, r * 0.8, 6, idx[`foreArm.${side}`]);
    ballAt(sp(`hand.${side}`), r * 1.1, 6, 5, [[5, 4], [5, 4]], idx[`hand.${side}`]);
    seg(sp(`thigh.${side}`), sp(`shin.${side}`), 0.085 * L, 0.07 * L, 7, idx[`thigh.${side}`]);
    ballAt(sp(`shin.${side}`), 0.07 * L, 7, 5, [[5, 4], null], idx[`shin.${side}`]);
    seg(sp(`shin.${side}`), sp(`foot.${side}`), 0.065 * L, 0.055 * L, 6, idx[`shin.${side}`]);
    geos.push(fixGeo(box(sp(`foot.${side}`).add(v(0, -0.03 * L, 0.09 * L)), [0.1 * L, 0.07 * L, 0.2 * L]), idx[`foot.${side}`]));
  }
  return { geos, sp, idx, T, L };
}

// The shared geometries. Nothing disposes them.
const bodies = new Map(), rages = new Map();
const buildName = (build) => (BUILDS[build] ? build : 'normal');

// The body of a stick figure of scale s (its height / 1.7) and build, at a detail level (0 full, 1, 2).
export function bodyGeometry(s, build = 'normal', level = 0) {
  const name = buildName(build), key = `${s}|${name}|${level}`;
  let g = bodies.get(key);
  if (!g) {
    g = BGU.mergeGeometries(bodyParts(s, name, level).geos.map((x) => (x.index ? x.toNonIndexed() : x)), false);
    g.userData.shared = true;
    bodies.set(key, g);
  }
  return g;
}

// The rage body of a stick figure of scale s and build (full detail only).
export function rageBody(s, build = 'normal') {
  const name = buildName(build), key = `${s}|${name}`;
  let g = rages.get(key);
  if (!g) {
    const { geos, sp, idx, T, L } = bodyParts(s, name, 0);
    g = rageGeometry(geos, { sp, idx, T, L });
    g.userData.shared = true;
    rages.set(key, g);
  }
  return g;
}

// ---- rage form (Discordant Crescendo) ----
// Same bones, same skin weights, same height: only the body geometry changes. The rage geometry is the normal body
// recoloured dark violet, with gold and magenta cracks, a spiky crown, a torn coat tail and blade-like shards on the
// back. Glb rigs have no rage mesh yet, so they get a tint (rig.js).
const RAGE = { body: [0.1, 0.05, 0.16], crack: [1, 0.74, 0.3], edge: [0.95, 0.22, 0.85], wing: [0.22, 0.07, 0.32], crown: [0.9, 0.3, 0.75] };
// A cone standing on point a and pointing along dir.
function spikeAlong(a, dir, len, rad, sides) {
  const g = new THREE.ConeGeometry(rad, len, sides);
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
  return g.translate(a.x, a.y, a.z);
}

// A flat blade standing on point a, its long side along dir.
function bladeAlong(a, dir, len, w, depth) {
  const g = new THREE.BoxGeometry(w, len, depth);
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
  return g.translate(a.x, a.y, a.z);
}

// A thin bar along the segment a to b.
function barBetween(a, b, w) {
  const d = new THREE.Vector3().subVectors(b, a);
  return bladeAlong(a, d, d.length(), w, w);
}

// The rage body: every base part recoloured, then the extras. Same skin weights as the normal
// body, so the pose carries over.
function rageGeometry(baseGeos, { sp, idx, T, L }) {
  const parts = [];
  const add = (g, bone, c) => parts.push(colored(fixGeo(g.index ? g.toNonIndexed() : g, bone), c));
  for (const g of baseGeos) parts.push(colored(g.index ? g.toNonIndexed() : g, RAGE.body));
  const head = sp('head');
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const dir = v(Math.cos(a) * 0.45, 1, Math.sin(a) * 0.45);
    const base = v(head.x + Math.cos(a) * 0.085 * T, head.y + 0.16 * T, head.z + Math.sin(a) * 0.085 * T);
    add(spikeAlong(base, dir, 0.2 * T, 0.035 * T, 5), idx.head, RAGE.crown);
  }
  // Coat tail hanging behind the hips, with three points along its hem.
  const hips = sp('hips');
  const tailTop = v(hips.x, hips.y - 0.02 * L, hips.z - 0.12 * L);
  add(bladeAlong(tailTop, v(0, -1, -0.25), 0.62 * L, 0.3 * T, 0.05 * L), idx.hips, RAGE.wing);
  for (const x of [-0.1 * T, 0, 0.1 * T]) {
    const hem = v(hips.x + x, hips.y - 0.6 * L, hips.z - 0.2 * L);
    add(spikeAlong(hem, v(0, -1, -0.4), 0.22 * L, 0.04 * L, 4), idx.hips, RAGE.edge);
  }
  // Blade-like shards on the back, two rows of two per side.
  const chest = sp('chest');
  for (const side of [-1, 1]) {
    for (const [dy, tilt] of [[0.12, 0.7], [0.2, 0.9]]) {
      const base = v(chest.x + side * 0.08 * T, chest.y + dy * T, chest.z - 0.1 * T);
      add(bladeAlong(base, v(side * tilt, 0.8, -0.7), 0.55 * T, 0.03 * T, 0.2 * T), idx.chest, RAGE.wing);
    }
  }
  // Cracks: a bar down the torso and along each limb segment, gold on limbs and magenta on the torso.
  add(barBetween(sp('hips'), sp('chest'), 0.035 * T), idx.spine, RAGE.edge);
  add(barBetween(sp('chest'), sp('neck'), 0.03 * T), idx.chest, RAGE.edge);
  for (const side of ['L', 'R']) {
    add(barBetween(sp(`upperArm.${side}`), sp(`foreArm.${side}`), 0.035 * L), idx[`upperArm.${side}`], RAGE.crack);
    add(barBetween(sp(`thigh.${side}`), sp(`shin.${side}`), 0.04 * L), idx[`thigh.${side}`], RAGE.crack);
    add(barBetween(sp(`shin.${side}`), sp(`foot.${side}`), 0.035 * L), idx[`shin.${side}`], RAGE.crack);
  }
  return BGU.mergeGeometries(parts, false);
}
