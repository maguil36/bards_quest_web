// rig.js: stick-figure characters, weapon meshes, the whip rope, GLB loading and rig export.
// One character is one merged SkinnedMesh (rigid skinning, one bone per part), plus one mesh per weapon.
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/addons/GLTFLoader.js';
import { GLTFExporter } from '../vendor/addons/GLTFExporter.js';
import * as BGU from '../vendor/addons/BufferGeometryUtils.js';
import { BONE_NAMES, BONE_PARENT, REST_OFFSET, POSED_BONES, canonicalName } from '../anims/bones.js';

const BASE_HEIGHT = 1.7;
const ROPE_POINTS = 16;
const ROPE_SEG = 0.1;
const ROPE_RING = 5;
const ROPE_RADIUS = 0.018;
const WEAPON_HAND = { whip: 'R', polearm: 'R', dualKnife: 'R', rpg: 'R', bow: 'R', ballAndChain: 'R', axe: 'R', pawnSword: 'R' };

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
function segment(a, b, r0, r1 = r0, radial = 7) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, radial, 1, false);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

function ball(p, r, w = 9, h = 7) {
  const g = new THREE.SphereGeometry(r, w, h);
  g.translate(p.x, p.y, p.z);
  return g;
}

function box(p, size, rot = null) {
  const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
  if (rot) g.applyQuaternion(rot);
  g.translate(p.x, p.y, p.z);
  return g;
}

// Weapon parts: plain primitives with vertex colors, all in weapon space (grip at origin, long axis +X).
const COL = {
  metal: [0.78, 0.8, 0.84], wood: [0.45, 0.28, 0.15], dark: [0.16, 0.14, 0.15], gold: [0.86, 0.7, 0.28],
  red: [0.62, 0.12, 0.12], steel: [0.6, 0.64, 0.7], bone: [0.92, 0.9, 0.84],
};

function colored(g, c) {
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

const X = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2); // Y axis to X axis
const v = (x, y, z) => new THREE.Vector3(x, y, z);

function weaponParts(id) {
  const parts = [];
  const add = (g, c) => parts.push(colored(g, c));
  const grip = (len = 0.22) => add(segment(v(-0.02, 0, 0), v(len, 0, 0), 0.03), COL.dark);
  switch (id) {
    case 'polearm':
      add(segment(v(0, 0, 0), v(1.7, 0, 0), 0.025), COL.wood);
      add(new THREE.ConeGeometry(0.07, 0.3, 6).applyQuaternion(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), -Math.PI / 2)).translate(1.85, 0, 0), COL.steel);
      break;
    case 'dualKnife':
      grip(0.1);
      add(box(v(0.22, 0, 0), [0.22, 0.04, 0.03]), COL.steel);
      break;
    case 'rpg':
      add(segment(v(0, 0, 0), v(0.95, 0, 0), 0.09, 0.09, 9), COL.dark);
      add(new THREE.ConeGeometry(0.13, 0.22, 9).applyQuaternion(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), -Math.PI / 2)).translate(1.06, 0, 0), COL.red);
      add(box(v(0.22, -0.13, 0), [0.1, 0.22, 0.07]), COL.dark);
      break;
    case 'bow': {
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const th = (-1 + (2 * i) / 12) * (Math.PI * 0.42);
        pts.push(v(0, 0.6 * Math.sin(th), -0.16 * (1 - Math.cos(th))));
      }
      for (let i = 0; i < pts.length - 1; i++) add(segment(pts[i], pts[i + 1], 0.02, 0.02, 4), COL.wood);
      add(segment(pts[0], pts[pts.length - 1], 0.004, 0.004, 3), COL.bone);
      add(segment(v(0, 0, 0), v(0.7, 0, 0), 0.008, 0.008, 4), COL.bone);
      break;
    }
    case 'ballAndChain':
      grip(0.2);
      add(ball(v(0.98, 0, 0), 0.2, 10, 8), COL.metal);
      for (let i = 0; i < 6; i++) add(box(v(0.3 + i * 0.1, 0, 0), [0.06, 0.035, 0.035]), COL.steel);
      break;
    case 'axe':
      add(segment(v(0, 0, 0), v(0.9, 0, 0), 0.028), COL.wood);
      add(box(v(0.9, 0.05, 0), [0.12, 0.3, 0.04]), COL.metal);
      add(box(v(0.85, -0.14, 0), [0.1, 0.1, 0.05]), COL.dark);
      break;
    case 'pawnSword':
      add(segment(v(0, 0, 0), v(0.85, 0, 0), 0.025), COL.steel);
      add(box(v(0.05, 0, 0), [0.06, 0.2, 0.05]), COL.gold);
      add(box(v(0.7, 0, 0), [0.22, 0.05, 0.03]), COL.steel);
      break;
    case 'whip':
    default:
      add(segment(v(0, 0, 0), v(0.3, 0, 0), 0.03), COL.wood);
      add(ball(v(0.31, 0, 0), 0.03, 6, 4), COL.dark);
      break;
  }
  const merged = BGU.mergeGeometries(parts.map((g) => g.index ? g : g.toNonIndexed()), false);
  return merged;
}

// ---- stick figure ----

export function createStickFigure({ color = 0xe9d8c0, scale = 1, height } = {}) {
  const s = height ? height / BASE_HEIGHT : scale;
  const root = new THREE.Group();
  root.name = 'rig';
  const bones = {};
  for (const name of BONE_NAMES) {
    const b = new THREE.Bone();
    b.name = name;
    const off = REST_OFFSET[name];
    b.position.set(off[0] * s, off[1] * s, off[2] * s);
    if (name === 'weapon.R') b.quaternion.set(0, 1, 0, 0); // weapon long axis (+X) follows the right hand (-X at rest)
    const parent = BONE_PARENT[name] ? bones[BONE_PARENT[name]] : root;
    parent.add(b);
    bones[name] = b;
  }
  root.updateMatrixWorld(true);

  // Rest joint positions (identity rotations, so positions add up).
  const P = {};
  for (const name of BONE_NAMES) {
    const parent = BONE_PARENT[name];
    const base = parent ? P[parent] : new THREE.Vector3();
    P[name] = base.clone().add(new THREE.Vector3(...REST_OFFSET[name]).multiplyScalar(s));
  }
  const idx = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));
  const sp = (n) => P[n].clone();
  const geos = [];
  const r = 0.05 * s;
  // Torso.
  geos.push(fixGeo(segment(sp('hips'), sp('spine'), 0.12 * s, 0.11 * s, 8), idx.spine));
  geos.push(fixGeo(segment(sp('spine'), sp('chest'), 0.11 * s, 0.14 * s, 8), idx.chest));
  geos.push(fixGeo(segment(sp('chest'), sp('neck'), 0.13 * s, 0.05 * s, 8), idx.neck));
  geos.push(fixGeo(segment(sp('hips'), sp('hips').add(v(0, 0.02 * s, 0)), 0.14 * s, 0.14 * s, 8), idx.hips));
  geos.push(fixGeo(ball(sp('head').add(v(0, 0.1 * s, 0)), 0.12 * s, 12, 9), idx.head));
  geos.push(fixGeo(box(sp('head').add(v(0, 0.1 * s, 0.12 * s)), [0.04 * s, 0.04 * s, 0.06 * s]), idx.head));
  for (const side of ['L', 'R']) {
    geos.push(fixGeo(ball(sp(`shoulder.${side}`), r * 1.1, 7, 5), idx[`shoulder.${side}`]));
    geos.push(fixGeo(segment(sp(`upperArm.${side}`), sp(`foreArm.${side}`), r, r * 0.9, 6), idx[`upperArm.${side}`]));
    geos.push(fixGeo(ball(sp(`foreArm.${side}`), r * 0.95, 6, 5), idx[`foreArm.${side}`]));
    geos.push(fixGeo(segment(sp(`foreArm.${side}`), sp(`hand.${side}`), r * 0.9, r * 0.8, 6), idx[`foreArm.${side}`]));
    geos.push(fixGeo(ball(sp(`hand.${side}`), r * 1.1, 6, 5), idx[`hand.${side}`]));
    geos.push(fixGeo(segment(sp(`thigh.${side}`), sp(`shin.${side}`), 0.085 * s, 0.07 * s, 7), idx[`thigh.${side}`]));
    geos.push(fixGeo(ball(sp(`shin.${side}`), 0.07 * s, 7, 5), idx[`shin.${side}`]));
    geos.push(fixGeo(segment(sp(`shin.${side}`), sp(`foot.${side}`), 0.065 * s, 0.055 * s, 6), idx[`shin.${side}`]));
    geos.push(fixGeo(box(sp(`foot.${side}`).add(v(0, -0.03 * s, 0.09 * s)), [0.1 * s, 0.07 * s, 0.2 * s]), idx[`foot.${side}`]));
  }
  const body = BGU.mergeGeometries(geos.map((g) => g.index ? g : g.toNonIndexed()), false);
  const bodyMat = new THREE.MeshLambertMaterial({ color });
  const skinned = new THREE.SkinnedMesh(body, bodyMat);
  skinned.name = 'body';
  skinned.frustumCulled = false;
  root.add(skinned);
  const skeleton = new THREE.Skeleton(BONE_NAMES.map((n) => bones[n]));
  skinned.bind(skeleton);

  const rig = {
    kind: 'stick', root, bones, skeleton, body: skinned, mesh: skinned,
    weaponMeshes: {}, weaponId: null, rope: null,
    setColor(c) { bodyMat.color.set(c); },
    setWeapon(id) { return setWeapon(rig, id); },
    update(dt) { updateRope(rig, dt); },
    weaponBone(side = 'R') { return bones[`weapon.${side}`]; },
  };
  return rig;
}

// ---- weapons ----

export function setWeapon(rig, id) {
  if (rig.weaponId === id) return rig;
  for (const m of Object.values(rig.weaponMeshes)) { m.parent && m.parent.remove(m); m.geometry.dispose(); }
  rig.weaponMeshes = {};
  if (rig.rope) { rig.root.remove(rig.rope.mesh); rig.rope.mesh.geometry.dispose(); rig.rope = null; }
  rig.weaponId = id;
  if (!id) return rig;
  const side = WEAPON_HAND[id] || 'R';
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(weaponParts(id), mat);
  mesh.name = `weapon:${id}`;
  mesh.frustumCulled = false;
  rig.bones[`weapon.${side}`].add(mesh);
  rig.weaponMeshes[side] = mesh;
  if (id === 'dualKnife') {
    const mesh2 = new THREE.Mesh(weaponParts(id), mat);
    mesh2.name = 'weapon:dualKnife:L';
    mesh2.frustumCulled = false;
    rig.bones['weapon.L'].add(mesh2);
    rig.weaponMeshes.L = mesh2;
  }
  if (id === 'whip') rig.rope = createRope(rig);
  return rig;
}

// Whip: a verlet chain anchored at the handle tip, drawn as one tube in root space.
function createRope(rig) {
  const N = ROPE_POINTS, R = ROPE_RING;
  const pos = new Float32Array(N * R * 3), nor = new Float32Array(N * R * 3);
  const idx = [];
  for (let i = 0; i < N - 1; i++) {
    for (let k = 0; k < R; k++) {
      const a = i * R + k, b = i * R + ((k + 1) % R), c = (i + 1) * R + k, d = (i + 1) * R + ((k + 1) % R);
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x3a2a22 }));
  mesh.name = 'whipRope';
  mesh.frustumCulled = false;
  rig.root.add(mesh);
  const p = [], prev = [];
  for (let i = 0; i < N; i++) { p.push(new THREE.Vector3(0, -i * ROPE_SEG, 0)); prev.push(p[i].clone()); }
  const grav = new THREE.Vector3(0, -6, 0);
  const anchor = new THREE.Vector3();
  return { mesh, p, prev, grav, anchor, tmp: new THREE.Vector3(), ring: new Float32Array(3), t: 0 };
}

const _tip = new THREE.Vector3();
function updateRope(rig, dt) {
  const rope = rig.rope;
  const wb = rig.bones['weapon.R'];
  if (!rope || !wb) return;
  rig.root.updateMatrixWorld(true);
  _tip.set(0.3, 0, 0);
  wb.localToWorld(_tip);
  rig.root.worldToLocal(_tip);
  rope.anchor.copy(_tip);
  const step = Math.min(dt, 1 / 30);
  if (step <= 0) return;
  const { p, prev, grav } = rope;
  p[0].copy(rope.anchor); prev[0].copy(rope.anchor);
  for (let i = 1; i < ROPE_POINTS; i++) {
    const vx = (p[i].x - prev[i].x) * 0.96, vy = (p[i].y - prev[i].y) * 0.96, vz = (p[i].z - prev[i].z) * 0.96;
    prev[i].copy(p[i]);
    p[i].x += vx + grav.x * step * step;
    p[i].y += vy + grav.y * step * step;
    p[i].z += vz + grav.z * step * step;
  }
  for (let it = 0; it < 6; it++) {
    p[0].copy(rope.anchor);
    for (let i = 1; i < ROPE_POINTS; i++) {
      const d = rope.tmp.subVectors(p[i], p[i - 1]);
      const l = d.length() || 1e-6;
      d.multiplyScalar((ROPE_SEG - l) / l);
      if (i === 1) p[i].add(d); else { d.multiplyScalar(0.5); p[i].add(d); p[i - 1].sub(d); }
    }
  }
  writeRopeMesh(rope);
}

const _t = new THREE.Vector3(), _n1 = new THREE.Vector3(), _n2 = new THREE.Vector3(), _ref = new THREE.Vector3();
function writeRopeMesh(rope) {
  const { p, mesh } = rope;
  const pos = mesh.geometry.attributes.position, nor = mesh.geometry.attributes.normal;
  for (let i = 0; i < ROPE_POINTS; i++) {
    if (i < ROPE_POINTS - 1) _t.subVectors(p[i + 1], p[i]); else _t.subVectors(p[i], p[i - 1]);
    _t.normalize();
    _ref.set(Math.abs(_t.x) > 0.9 ? 0 : 1, Math.abs(_t.x) > 0.9 ? 1 : 0, 0);
    _n1.crossVectors(_t, _ref).normalize();
    _n2.crossVectors(_t, _n1).normalize();
    for (let k = 0; k < ROPE_RING; k++) {
      const a = (k / ROPE_RING) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      const nx = _n1.x * c + _n2.x * s, ny = _n1.y * c + _n2.y * s, nz = _n1.z * c + _n2.z * s;
      const o = (i * ROPE_RING + k) * 3;
      pos.array[o] = p[i].x + nx * ROPE_RADIUS; pos.array[o + 1] = p[i].y + ny * ROPE_RADIUS; pos.array[o + 2] = p[i].z + nz * ROPE_RADIUS;
      nor.array[o] = nx; nor.array[o + 1] = ny; nor.array[o + 2] = nz;
    }
  }
  pos.needsUpdate = true; nor.needsUpdate = true;
}

// ---- loading ----

// Bone map keyed by the contract names, from any loaded scene. Accepts "upperArm.L" and "upperArmL".
function mapBones(scene) {
  const byCanon = new Map();
  scene.traverse((o) => { if (o.isBone || o.isObject3D) byCanon.set(canonicalName(o.name), o); });
  const found = {}, missing = [];
  for (const name of BONE_NAMES) {
    const o = byCanon.get(canonicalName(name));
    if (o) found[name] = o; else missing.push(name);
  }
  return { found, missing };
}

const modelExists = new Map(); // name -> Promise<boolean>

export async function loadCharacter(name, { color } = {}) {
  const fallback = () => createStickFigure({ color });
  const url = new URL(`../models/${name}.glb`, import.meta.url);
  // Ask once per model, not once per character.
  if (!modelExists.has(name)) modelExists.set(name, fetch(url, { method: 'HEAD' }).then((r) => r.ok, () => false));
  if (!(await modelExists.get(name))) return fallback();
  let gltf;
  try {
    gltf = await new GLTFLoader().loadAsync(url.href);
  } catch (e) {
    console.warn(`[rig] could not load ${name}.glb, using the stick figure`, e);
    return fallback();
  }
  const { found, missing } = mapBones(gltf.scene);
  const missingPosed = missing.filter((n) => POSED_BONES.includes(n));
  if (missingPosed.length) {
    console.warn(`[rig] ${name}.glb is missing bones: ${missingPosed.join(', ')}. Using the stick figure.`);
    return fallback();
  }
  const weaponMissing = missing.filter((n) => !POSED_BONES.includes(n));
  if (weaponMissing.length) console.warn(`[rig] ${name}.glb has no ${weaponMissing.join(', ')}; weapons attach to the hand.`);
  for (const w of weaponMissing) {
    const side = w.slice(-1);
    const b = new THREE.Object3D();
    b.name = w;
    found[`hand.${side}`].add(b);
    found[w] = b;
  }
  gltf.scene.updateMatrixWorld(true);
  const rig = {
    kind: 'model', root: gltf.scene, bones: found, skeleton: null, body: null, mesh: null,
    weaponMeshes: {}, weaponId: null, rope: null, setColor() {},
    setWeapon(id) { return setWeapon(rig, id); },
    update(dt) { updateRope(rig, dt); },
    weaponBone(side = 'R') { return found[`weapon.${side}`]; },
  };
  return rig;
}

// Download the stick figure (body and bones only) as a .glb for Blender.
export function exportRig(name = 'stick') {
  const rig = createStickFigure();
  return new Promise((resolve, reject) => {
    new GLTFExporter().parse(rig.root, (buf) => {
      const blob = new Blob([buf], { type: 'model/gltf-binary' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${name}.glb`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      resolve(blob.size);
    }, reject, { binary: true });
  });
}

export { BONE_NAMES, POSED_BONES };
