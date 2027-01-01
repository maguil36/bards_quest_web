// rig.js: stick-figure characters, weapon meshes, the whip rope and ball and chain (verlet chains),
// GLB loading and rig export.
// One character is one merged SkinnedMesh (rigid skinning, one bone per part), plus one mesh per weapon. Body and weapon
// geometry is shared (render/rigBody.js, weaponParts below); only the bones and the held pieces are per figure.
import { updateProps } from './props.js';
import * as THREE from '../vendor/three.module.js';
import * as BGU from '../vendor/addons/BufferGeometryUtils.js';
import { BONE_NAMES, BONE_PARENT, REST_OFFSET, POSED_BONES, canonicalName } from '../anims/bones.js';
import { v, segment, ball, box, colored, bodyGeometry, rageBody } from './rigBody.js';

const BASE_HEIGHT = 1.7;
const WEAPON_IDS = ['whip', 'polearm', 'dualKnife', 'rpg', 'bow', 'ballAndChain', 'axe', 'pawnSword', 'blaster', 'club', 'staff'];
const WEAPON_HAND = { whip: 'R', polearm: 'R', dualKnife: 'R', rpg: 'R', bow: 'L', ballAndChain: 'R', axe: 'R', pawnSword: 'R' };
const RAGE_TINT = 0x7a4aa0;

// Weapon parts: plain primitives with vertex colors, all in weapon space (grip at origin, long axis +X).
const COL = {
  metal: [0.78, 0.8, 0.84], wood: [0.45, 0.28, 0.15], dark: [0.16, 0.14, 0.15], gold: [0.86, 0.7, 0.28],
  red: [0.62, 0.12, 0.12], steel: [0.6, 0.64, 0.7], bone: [0.92, 0.9, 0.84],
};

const X = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2); // Y axis to X axis

// Weapon geometry is cached per id: every held weapon and off-hand of one id is the same mesh data. Stick figures share one
// material for all of them (vertex colours, nothing changes it). Nothing disposes either.
const weaponGeos = new Map();
export function weaponParts(id) {
  let g = weaponGeos.get(id);
  if (!g) { g = buildWeaponParts(id); g.userData.shared = true; weaponGeos.set(id, g); }
  return g;
}
const weaponMat = new THREE.MeshLambertMaterial({ vertexColors: true });
weaponMat.userData.shared = true;
// A held weapon's material: the shared one, or its own for a model rig (its tint in the rage form would reach every weapon).
function weaponMaterial(rig) {
  return rig.kind === 'model' ? new THREE.MeshLambertMaterial({ vertexColors: true }) : weaponMat;
}
// Takes a weapon mesh off its bone. Its geometry is shared and stays; a material of its own is freed.
function retire(mesh) {
  mesh.removeFromParent();
  if (!mesh.material.userData.shared) mesh.material.dispose();
}

function buildWeaponParts(id) {
  const parts = [];
  const add = (g, c) => parts.push(colored(g, c));
  const grip = (len = 0.22) => add(segment(v(-0.02, 0, 0), v(len, 0, 0), 0.03), COL.dark);
  switch (id) {
    case 'polearm': // shaft from -0.45 (butt) to 2.3, glaive blade 2.3 to 2.8, gold collar, counterweight at the butt
      add(segment(v(-0.45, 0, 0), v(2.3, 0, 0), 0.025), COL.wood);
      add(segment(v(2.27, 0, 0), v(2.36, 0, 0), 0.04, 0.04, 6), COL.gold);
      add(box(v(2.55, 0, 0), [0.5, 0.1, 0.04]), COL.steel);
      add(new THREE.ConeGeometry(0.07, 0.18, 6)
        .applyQuaternion(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), -Math.PI / 2))
        .translate(2.89, 0, 0), COL.steel);
      add(ball(v(-0.5, 0, 0), 0.05, 6, 4), COL.dark);
      break;
    case 'dualKnife':
      grip(0.12);
      add(box(v(0.13, 0, 0), [0.03, 0.14, 0.05]), COL.gold);
      add(box(v(0.34, 0, 0), [0.4, 0.075, 0.03]), COL.steel);
      add(new THREE.ConeGeometry(0.05, 0.14, 4)
        .applyQuaternion(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), -Math.PI / 2))
        .translate(0.6, 0, 0), COL.steel);
      break;
    case 'rpg': // the tube lies across the shoulder: it runs 0.55 m behind the grip and 0.7 m in front of it
      add(segment(v(-0.5, 0, 0), v(0.7, 0, 0), 0.085, 0.085, 9), COL.dark);
      add(segment(v(-0.62, 0, 0), v(-0.48, 0, 0), 0.14, 0.09, 9), COL.steel);
      add(segment(v(0.62, 0, 0), v(0.72, 0, 0), 0.1, 0.1, 9), COL.gold);
      add(box(v(0.02, -0.14, 0), [0.07, 0.2, 0.06]), COL.dark);
      add(box(v(0.34, -0.14, 0), [0.06, 0.16, 0.06]), COL.wood);
      add(box(v(0.2, 0.13, 0), [0.12, 0.09, 0.03]), COL.steel);
      break;
    case 'rocket': // the warhead on the tube, a mesh of its own so it can be gone after a shot
      add(new THREE.ConeGeometry(0.13, 0.26, 9)
        .applyQuaternion(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), -Math.PI / 2))
        .translate(0.84, 0, 0), COL.red);
      break;
    case 'bow': { // limbs along Y, bent back toward the archer. The string and the arrow are drawn by makeString.
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const th = (-1 + (2 * i) / 14) * (Math.PI * 0.42);
        pts.push(v(-0.24 * (1 - Math.cos(th)), 0.68 * Math.sin(th), 0));
      }
      for (let i = 0; i < pts.length - 1; i++) {
        const w = 0.028 - 0.012 * Math.abs(i - 6.5) / 6.5;
        add(segment(pts[i], pts[i + 1], w, w, 5), Math.abs(i - 6.5) < 1.6 ? COL.dark : COL.wood);
      }
      add(ball(pts[0], 0.024, 5, 4), COL.gold); add(ball(pts[14], 0.024, 5, 4), COL.gold);
      break;
    }
    case 'ballAndChain':
      // Haft only. The chain and the ball are a physics chain (see createChain), drawn from the haft's tip.
      add(segment(v(-0.02, 0, 0), v(0.45, 0, 0), 0.035), COL.wood);
      add(ball(v(0.45, 0, 0), 0.05, 6, 4), COL.metal);
      break;
    case 'axe':
      add(segment(v(0, 0, 0), v(0.9, 0, 0), 0.028), COL.wood);
      add(box(v(0.9, 0.05, 0), [0.12, 0.3, 0.04]), COL.metal);
      add(box(v(0.85, -0.14, 0), [0.1, 0.1, 0.05]), COL.dark);
      break;
    case 'blaster': // chunky one-hand cartoon pistol, grip at the origin
      add(box(v(0.18, 0.03, 0), [0.36, 0.12, 0.12]), COL.dark);
      add(box(v(0.04, -0.12, 0), [0.1, 0.22, 0.11]), COL.dark);
      add(segment(v(0.36, 0.03, 0), v(0.5, 0.03, 0), 0.05, 0.05, 6), COL.steel);
      add(box(v(0.22, 0.12, 0), [0.1, 0.05, 0.1]), COL.red);
      break;
    case 'club': // rook's club: a long haft and a heavy studded head, about 1.8 m
      add(segment(v(0, 0, 0), v(1.45, 0, 0), 0.05, 0.04, 6), COL.wood);
      add(ball(v(1.55, 0, 0), 0.16, 7, 5), COL.dark);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        add(box(v(1.55, 0.17 * Math.cos(a), 0.17 * Math.sin(a)), [0.06, 0.06, 0.06]), COL.steel);
      }
      break;
    case 'staff': // bishop's crook with a glowing orb
      add(segment(v(0, 0, 0), v(1.7, 0, 0), 0.025, 0.025, 5), COL.wood);
      {
        const pts = [];
        for (let i = 0; i <= 8; i++) {
          const th = (i / 8) * Math.PI * 1.1;
          pts.push(v(1.7 + 0.1 * Math.sin(th), 0.1 - 0.1 * Math.cos(th), 0));
        }
        for (let i = 0; i < pts.length - 1; i++) add(segment(pts[i], pts[i + 1], 0.02, 0.02, 4), COL.wood);
      }
      add(ball(v(1.8, 0.2, 0), 0.08, 6, 5), COL.gold);
      break;
    case 'shield': // tall rounded shield: the face points along +X (forward when the forearm is raised)
      {
        const g = new THREE.SphereGeometry(0.5, 8, 6);
        g.scale(0.07, 0.8, 0.5);
        g.translate(0.12, 0.0, 0);
        add(g, COL.steel);
        add(ball(v(0.2, 0, 0), 0.07, 5, 4), COL.gold);
      }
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
  const merged = BGU.mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g), false);
  return merged;
}

// Switches a rig between 'normal' and 'rage'. Stick figures swap their body geometry (outline copies too), so the pose
// and the held weapon stay as they are. Glb rigs get a colour tint. Idempotent.
export function setForm(rig, form) {
  const want = form === 'rage' ? 'rage' : 'normal';
  if (rig.form === want) return rig;
  rig.form = want;
  if (rig.kind === 'stick') {
    showBody(rig);
    const m = rig.body.material;
    if (m && m.color) {
      m.vertexColors = want === 'rage';
      m.color.set(want === 'rage' ? 0xffffff : rig.baseColor);
      m.needsUpdate = true;
    }
  } else if (rig.kind === 'model') {
    rig.root.traverse((o) => {
      const mat = o.isMesh && o.material;
      if (!mat || !mat.color) return;
      if (mat.userData.baseHex == null) mat.userData.baseHex = mat.color.getHex();
      mat.color.set(want === 'rage' ? RAGE_TINT : mat.userData.baseHex);
    });
  }
  return rig;
}

// The body a stick figure shows: its rage form, or its normal one at its detail level.
function showBody(rig) {
  const geo = rig.form === 'rage' ? rageBody(rig.s, rig.build) : bodyGeometry(rig.s, rig.build, rig.detail);
  rig.body.geometry = geo;
  for (const c of rig.body.children) if (c.isSkinnedMesh) c.geometry = geo;
}

// ---- stick figure ----

// Three only asks a figure's bounding sphere where it stands, to sort what it draws.
// Without one it would work it out from every vertex and bone. What is in view is decided in actors.js.
const MIDDLE = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5);

export function createStickFigure({ color = 0xe9d8c0, scale = 1, height, build = 'normal' } = {}) {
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
  const bodyMat = new THREE.MeshLambertMaterial({ color });
  const skinned = new THREE.SkinnedMesh(bodyGeometry(s, build, 0), bodyMat);
  skinned.name = 'body';
  skinned.frustumCulled = false;
  skinned.boundingSphere = MIDDLE;
  root.add(skinned);
  const skeleton = new THREE.Skeleton(BONE_NAMES.map((n) => bones[n]));
  skinned.bind(skeleton);

  const rig = {
    kind: 'stick', root, bones, skeleton, body: skinned, mesh: skinned, s, build,
    weaponMeshes: {}, weaponId: null, rope: null, offhandId: null, offhandMesh: null, grown: 1, line: 1,
    form: 'normal', detail: 0,
    baseColor: bodyMat.color.getHex(), setForm(f) { return setForm(rig, f); },
    // Detail level of the normal body (render/actors.js sets it by distance). Only the normal form has levels.
    setDetail(level) { rig.detail = level; if (rig.form === 'normal') showBody(rig); },
    setColor(c) { bodyMat.color.set(c); rig.baseColor = bodyMat.color.getHex(); },
    setWeapon(id) { return setWeapon(rig, id); },
    letGo(bone) { return letGo(rig, bone); },
    setLoaded(on) { rig.loaded = on; },
    setOffhand(id) { return setOffhand(rig, id); },
    update(dt, anim) { updateRope(rig, dt, anim); },
  };
  return rig;
}

// ---- weapons ----

// Left-hand item (the shield). Null or '' removes it. Unknown ids are ignored.
const OFFHAND = ['shield'];
function setOffhand(rig, id) {
  if (rig.offhandId === id) return rig;
  if (rig.offhandMesh) retire(rig.offhandMesh);
  rig.offhandMesh = null;
  rig.offhandId = id || null;
  if (!id || !OFFHAND.includes(id)) { rig.offhandId = null; return rig; }
  const mesh = new THREE.Mesh(weaponParts(id), weaponMaterial(rig));
  mesh.name = `offhand:${id}`;
  mesh.frustumCulled = false;
  rig.bones['weapon.L'].add(mesh);
  rig.offhandMesh = mesh;
  return rig;
}

export function setWeapon(rig, id) {
  if (rig.weaponId === id) return rig;
  for (const m of Object.values(rig.weaponMeshes)) retire(m);
  rig.weaponMeshes = {};
  if (rig.rope) {
    rig.root.remove(rig.rope.mesh);
    rig.rope.mesh.geometry.dispose();
    if (rig.rope.ball) rig.root.remove(rig.rope.ball);
    rig.rope = null;
  }
  if (rig.string) { rig.string.group.removeFromParent(); rig.string = null; }
  rig.weaponId = id;
  if (!id || !WEAPON_IDS.includes(id)) { rig.weaponId = id || null; return rig; }
  const side = WEAPON_HAND[id] || 'R';
  const mat = weaponMaterial(rig);
  const mesh = new THREE.Mesh(weaponParts(id), mat);
  mesh.name = `weapon:${id}`;
  mesh.frustumCulled = false;
  rig.bones[`weapon.${side}`].add(mesh);
  rig.weaponMeshes[side] = mesh;
  rig.warhead = null;
  if (id === 'rpg') { rig.warhead = new THREE.Mesh(weaponParts('rocket'), mat); rig.warhead.frustumCulled = false; mesh.add(rig.warhead); }
  if (id === 'dualKnife') {
    const mesh2 = new THREE.Mesh(weaponParts(id), mat);
    mesh2.name = 'weapon:dualKnife:L';
    mesh2.frustumCulled = false;
    rig.bones['weapon.L'].add(mesh2);
    rig.weaponMeshes.L = mesh2;
  }
  rig.rope = makeChain(rig, id);
  rig.string = id === 'bow' ? makeString(rig, rig.bones['weapon.L']) : null;
  return rig;
}

// Takes the weapon out of her hands and leaves it where it is, on `bone` (render/weaponSwap.js). Returns the meshes.
function letGo(rig, bone) {
  const meshes = Object.values(rig.weaponMeshes);
  if (rig.rope && rig.rope.ball) meshes.push(rig.rope.ball);
  if (rig.string) meshes.push(rig.string.group);
  for (const m of meshes) bone.attach(m);
  rig.weaponMeshes = {};
  rig.string = null;   // setWeapon would take the string off its new bone
  setWeapon(rig, null);
  return meshes;
}

// ---- chains: the whip rope and the ball and chain ----
// A chain is a verlet rope in world space, so it trails behind a moving character. Links are rope-like: they pull
// only when stretched, so slack chains sag. The end can be pinned to a clip's `ball` track (see readBallTrack),
// which puts the ball at the move's reach on contact. Without a track, the end falls, drags and rests on the floor.
const CHAINS = {
  // curl: degrees each link turns from the last where it lies on the floor. soft: how much it resists a sharp corner.
  // fine: drawn links per simulated one.
  whip: {
    n: 24, length: 8, rest: 0.3, curl: 24, soft: 0.16, fine: 3, taper: true,
    radius: 0.018, ring: 5, color: 0x3a2a22, gravity: 7, anchor: 0.3, ballR: 0,
  },
  // taut: while a clip throws the ball, the chain is as long as the throw. rest is what hangs from her hands.
  ballAndChain: {
    n: 22, length: 7.4, rest: 0.36, taut: true, radius: 0.035, ring: 6,
    color: 0x9aa0aa, gravity: 9.8, anchor: 0.45, ballR: 0.3, ballColor: 0x4a4f58,
  },
};
const CHAIN_ITER = 8;
const TRACK_IN = 0.08;   // seconds for the pin to take hold
const TRACK_OUT = 0.12; // seconds for the pin to let go

// Reads a clip's `ball` track at normalized time t into out (character space). False when the track is not active.
// Keys with `ball: [x, y, z]` mark the path; the track runs from its first key to its last, linear in between.
export function readBallTrack(clip, t, out) {
  // `balls` is a track of its own, with keys the pose does not need (null: none).
  // Asking a choreo clip for `keys` would build it here.
  const keys = clip && ('balls' in clip ? clip.balls : clip.keys);
  if (!keys) return false;
  let a = null, b = null;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (!k.ball) continue;
    if (k.t <= t) a = k;
    if (k.t >= t && !b) b = k;
  }
  if (!a || !b) return false;
  const span = b.t - a.t;
  const f = span > 1e-9 ? (t - a.t) / span : 0;
  out.x = a.ball[0] + (b.ball[0] - a.ball[0]) * f;
  out.y = a.ball[1] + (b.ball[1] - a.ball[1]) * f;
  out.z = a.ball[2] + (b.ball[2] - a.ball[2]) * f;
  return true;
}

function createChain(rig, id) {
  const spec = CHAINS[id];
  const n = spec.n, fine = spec.fine || 1, N = (n - 1) * fine + 1, R = spec.ring;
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
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: spec.color }));
  mesh.name = `chain:${id}`;
  mesh.frustumCulled = false;
  rig.root.add(mesh);
  let ball = null;
  if (spec.ballR) {
    ball = new THREE.Mesh(new THREE.SphereGeometry(spec.ballR, 16, 12), new THREE.MeshLambertMaterial({ color: spec.ballColor }));
    ball.name = `ball:${id}`;
    ball.frustumCulled = false;
    rig.root.add(ball);
  }
  return {
    spec, n, drawn: N, S: new Float64Array(N * 3),
    seg: (spec.length / (n - 1)) * (spec.rest ?? 1), full: spec.length / (n - 1), out: spec.rest ?? 1, mesh, ball,
    P: new Float64Array(n * 3), Q: new Float64Array(n * 3), L: new Float64Array(n * 3),
    anchor: new Float64Array(3), target: new Float64Array(3), last: new Float64Array(3), from: new Float64Array(3),
    clip: null, blend: 0, w: 0, ready: false, floor: 0,
    local: new THREE.Vector3(), track: { x: 0, y: 0, z: 0 },
  };
}

const _a = new THREE.Vector3(), _w = new THREE.Vector3();

// The drawn line: a curve through the simulated points (Catmull-Rom), so a rope bends instead of having corners.
function smoothLine(c) {
  const { L, S, n } = c, fine = c.spec.fine || 1;
  if (fine === 1) return L;
  for (let i = 0; i < n - 1; i++) {
    const a = Math.max(0, i - 1) * 3, b = i * 3, d = (i + 1) * 3, e = Math.min(n - 1, i + 2) * 3;
    for (let k = 0; k < fine; k++) {
      const u = k / fine, u2 = u * u, u3 = u2 * u, o = (i * fine + k) * 3;
      for (let x = 0; x < 3; x++) {
        S[o + x] = 0.5 * (2 * L[b + x] + (L[d + x] - L[a + x]) * u
          + (2 * L[a + x] - 5 * L[b + x] + 4 * L[d + x] - L[e + x]) * u2
          + (3 * L[b + x] - L[a + x] - 3 * L[d + x] + L[e + x]) * u3);
      }
    }
  }
  for (let x = 0; x < 3; x++) S[(c.drawn - 1) * 3 + x] = L[(n - 1) * 3 + x];
  return S;
}

// A slack whip curls where it lies on the floor, and gives way in a sharp corner instead of folding.
function relax(c, resting) {
  const { P, Q, n, seg, spec } = c;
  const move = (o, x, y, z) => {
    P[o] += x; P[o + 1] += y; P[o + 2] += z;
    Q[o] += x; Q[o + 1] += y; Q[o + 2] += z;
  };
  for (let i = 1; i < n - 1; i++) {
    const o = i * 3, k = spec.soft;
    move(o, ((P[o - 3] + P[o + 3]) / 2 - P[o]) * k, ((P[o - 2] + P[o + 4]) / 2 - P[o + 1]) * k, ((P[o - 1] + P[o + 5]) / 2 - P[o + 2]) * k);
  }
  if (!resting) return;
  for (let i = 2; i < n; i++) {
    const o = i * 3, dx = P[o - 3] - P[o - 6], dz = P[o - 1] - P[o - 4], l = Math.sqrt(dx * dx + dz * dz);
    if (P[o - 2] > 0.1 || l < seg * 0.3) continue;   // only what lies on the floor
    const a = (spec.curl * (0.6 + (0.8 * i) / n) * Math.PI) / 180, s = Math.sin(a) * (seg / l), k = Math.cos(a) * (seg / l);
    move(o, (P[o - 3] + dx * k + dz * s - P[o]) * 0.06, 0, (P[o - 1] - dx * s + dz * k - P[o + 2]) * 0.06);
  }
}

// Writes the chain's world points into the mesh (root space), and the ball on its tip.
function writeChain(rig, c) {
  const { P, L, n, mesh } = c;
  const root = rig.root;
  for (let i = 0; i < n; i++) {
    _w.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    root.worldToLocal(_w);
    L[i * 3] = _w.x; L[i * 3 + 1] = _w.y; L[i * 3 + 2] = _w.z;
  }
  const pos = mesh.geometry.attributes.position, nor = mesh.geometry.attributes.normal;
  const R = c.spec.ring, N = c.drawn, S = smoothLine(c);
  const t = _t, n1 = _n1, n2 = _n2, ref = _ref;
  for (let i = 0; i < N; i++) {
    const j = i < N - 1 ? i + 1 : i, h = i > 0 ? i - 1 : i;
    const rad = c.spec.taper ? c.spec.radius * (1.5 - (1.05 * i) / N) : c.spec.radius;   // a whip is thick at the handle
    t.set(S[j * 3] - S[h * 3], S[j * 3 + 1] - S[h * 3 + 1], S[j * 3 + 2] - S[h * 3 + 2]).normalize();
    ref.set(Math.abs(t.x) > 0.9 ? 0 : 1, Math.abs(t.x) > 0.9 ? 1 : 0, 0);
    n1.crossVectors(t, ref).normalize();
    n2.crossVectors(t, n1).normalize();
    for (let k = 0; k < R; k++) {
      const a = (k / R) * Math.PI * 2;
      const cs = Math.cos(a), sn = Math.sin(a);
      const nx = n1.x * cs + n2.x * sn, ny = n1.y * cs + n2.y * sn, nz = n1.z * cs + n2.z * sn;
      const o = (i * R + k) * 3;
      pos.array[o] = S[i * 3] + nx * rad; pos.array[o + 1] = S[i * 3 + 1] + ny * rad; pos.array[o + 2] = S[i * 3 + 2] + nz * rad;
      nor.array[o] = nx; nor.array[o + 1] = ny; nor.array[o + 2] = nz;
    }
  }
  pos.needsUpdate = true; nor.needsUpdate = true;
  if (c.ball) c.ball.position.set(L[(n - 1) * 3], L[(n - 1) * 3 + 1], L[(n - 1) * 3 + 2]);
}

const _t = new THREE.Vector3(), _n1 = new THREE.Vector3(), _n2 = new THREE.Vector3(), _ref = new THREE.Vector3();
const _tr = { x: 0, y: 0, z: 0 };

// Lays the chain out from the hand: straight down until it meets the floor, then along the floor in front.
// Starting it flat stops the solver from pushing the slack up through the floor.
function hangChain(c, ax, ay, az, fx, fz) {
  const { P, Q, n, seg, spec } = c;
  let x = ax, y = ay, z = az;
  for (let i = 0; i < n; i++) {
    const o = i * 3;
    P[o] = x; P[o + 1] = y; P[o + 2] = z;
    Q[o] = x; Q[o + 1] = y; Q[o + 2] = z;
    const floor = i + 1 === n - 1 && spec.ballR ? spec.ballR : spec.radius;
    if (y - seg >= c.floor + floor) y -= seg;
    else {
      x += fx * seg; z += fz * seg; y = c.floor + floor;
      if (spec.curl) {
        const a = (spec.curl * (0.6 + (0.8 * i) / n) * Math.PI) / 180, s = Math.sin(a), k = Math.cos(a);
        const nx = fx * k + fz * s;
        fz = fz * k - fx * s;
        fx = nx;
      }
    }
  }
  c.ready = true;
}

// One physics step of length h (seconds), with the anchor at (ax, ay, az) and the optional pin target.
function stepChain(c, h, ax, ay, az, pinned) {
  const { P, Q, n, seg, spec } = c;
  const g = spec.gravity * h * h * (c.floating ? 0.05 : 1), damp = 0.994;
  const ballR = spec.ballR;
  P[0] = ax; P[1] = ay; P[2] = az;
  Q[0] = ax; Q[1] = ay; Q[2] = az;
  for (let i = 1; i < n; i++) {
    const o = i * 3;
    let vx = (P[o] - Q[o]) * damp, vy = (P[o + 1] - Q[o + 1]) * damp, vz = (P[o + 2] - Q[o + 2]) * damp;
    if (ballR && !pinned && i === n - 1) { vx *= 0.97; vz *= 0.97; if (vy > 0) vy *= 0.6; }   // iron: it swings out, it does not bounce
    Q[o] = P[o]; Q[o + 1] = P[o + 1]; Q[o + 2] = P[o + 2];
    P[o] += vx; P[o + 1] += vy - g; P[o + 2] += vz;
  }
  if (c.w > 0) {
    const o = (n - 1) * 3, w = c.w;
    P[o] += (c.target[0] - P[o]) * w; P[o + 1] += (c.target[1] - P[o + 1]) * w; P[o + 2] += (c.target[2] - P[o + 2]) * w;
  }
  const hard = pinned && c.w > 0.98;
  for (let it = 0; it < CHAIN_ITER; it++) {
    for (let i = 1; i < n; i++) {
      const a = (i - 1) * 3, b = i * 3;
      const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2];
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (l <= seg || l < 1e-9) continue; // rope: only stretch is corrected
      const f = (l - seg) / l;
      if (i === 1) { // the anchor is fixed
        P[b] -= dx * f; P[b + 1] -= dy * f; P[b + 2] -= dz * f;
      } else if (hard && i === n - 1) {
        P[a] += dx * f; P[a + 1] += dy * f; P[a + 2] += dz * f;
      } else {
        const wb = ballR && i === n - 1 ? 0.12 : 0.5, wa = 1 - wb;   // the ball drags the chain more than the chain drags it
        P[a] += dx * f * wa; P[a + 1] += dy * f * wa; P[a + 2] += dz * f * wa;
        P[b] -= dx * f * wb; P[b + 1] -= dy * f * wb; P[b + 2] -= dz * f * wb;
      }
    }
  }
  if (spec.soft) relax(c, !pinned && c.w <= 0);
  for (let i = 1; i < n; i++) {
    const o = i * 3;
    const floor = c.floor + (i === n - 1 && ballR ? ballR : spec.radius);
    if (P[o + 1] < floor) {
      P[o + 1] = floor;
      Q[o] = P[o] - (P[o] - Q[o]) * 0.5; Q[o + 2] = P[o + 2] - (P[o + 2] - Q[o + 2]) * 0.5; // friction on the floor
    }
  }
}

// Advances a chain. `anim` is the animator (its current clip and t give the ball track); it may be omitted.
function updateChain(rig, c, dt, anim) {
  const root = rig.root;
  const wb = rig.bones['weapon.R'];
  if (!wb) return;
  c.floor = rig.floor || 0;   // the height of the floor she stands over (actors.js)
  root.updateMatrixWorld(true);
  _a.set(c.spec.anchor * rig.grown, 0, 0);   // the end of the handle, also while a swap grows it
  wb.localToWorld(_a);
  const ax = _a.x, ay = _a.y, az = _a.z;
  const ddx = ax - c.anchor[0], ddy = ay - c.anchor[1], ddz = az - c.anchor[2];
  const dist = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz);
  if (!c.ready || dist > 3) { // first frame, or teleported
    const m = root.matrixWorld.elements;
    const fl = Math.sqrt(m[8] * m[8] + m[10] * m[10]) || 1;
    c.seg = c.full * c.out * Math.max(0.08, rig.line);
    hangChain(c, ax, ay, az, m[8] / fl, m[10] / fl);
  }
  c.anchor[0] = ax; c.anchor[1] = ay; c.anchor[2] = az;
  // rig.tether (world space) ties the end to something she holds with it, before any clip track.
  const tied = rig.tether || null;
  const tracked = !!tied || (!!anim && readBallTrack(anim.track || anim.current, anim.trackT ?? anim.t, _tr));
  if (tracked) {
    // Character space to world, clamped to the chain's length from the hand.
    if (tied) _w.copy(tied);
    else { _w.set(_tr.x, _tr.y, _tr.z); root.localToWorld(_w); }
    let dx = _w.x - ax, dy = _w.y - ay, dz = _w.z - az;
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (l > c.spec.length && !tied) {
      const s = c.spec.length / l;
      dx *= s; dy *= s; dz *= s;
    }
    // A new clip takes the end over from where it is, so it never jumps.
    const cur = anim && (anim.track || anim.current);
    if (cur && c.clip !== cur) {
      c.clip = cur; c.blend = 1;
      c.from[0] = c.last[0]; c.from[1] = c.last[1]; c.from[2] = c.last[2];
    }
    if (c.blend > 0) {
      c.blend = Math.max(0, c.blend - dt / 0.09);
      const k = c.w > 0.5 ? c.blend * c.blend * (3 - 2 * c.blend) : 0;
      dx += (c.from[0] - dx) * k; dy += (c.from[1] - dy) * k; dz += (c.from[2] - dz) * k;
    }
    c.last[0] = dx; c.last[1] = dy; c.last[2] = dz;
    c.target[0] = ax + dx; c.target[1] = ay + dy; c.target[2] = az + dz;
  }
  c.w = tracked ? Math.min(1, c.w + dt / TRACK_IN) : Math.max(0, c.w - dt / TRACK_OUT);
  // A whip is gathered in the hand at rest (spec.rest, a share of its length) and pays out while a move throws it.
  const rest = c.spec.rest ?? 1;
  if (rest < 1) {
    // `taut` on the clip (she holds someone with it): the line is only as long as the pull.
    const pull = tied || tracked && (c.spec.taut || (anim && anim.current && anim.current.taut && anim.track === anim.current));
    if (pull) c.out = Math.max(c.spec.ballR ? 0.12 : 0.03, Math.sqrt(c.last[0] * c.last[0] + c.last[1] * c.last[1] + c.last[2] * c.last[2]) / c.spec.length);
    else if (c.spec.taut) c.out += (rest - c.out) * Math.min(1, dt * 4);
    else c.out = tracked ? Math.min(1, c.out + dt / 0.08) : Math.max(rest, c.out - dt / 0.5);
  }
  c.seg = c.full * c.out * Math.max(0.08, rig.line);
  const h = Math.min(dt, 1 / 30);
  c.floating = rig.floating;
  if (h > 0) {
    const steps = Math.min(4, Math.max(1, Math.ceil(h * 120)));
    for (let s = 0; s < steps; s++) stepChain(c, h / steps, ax, ay, az, tracked);
  }
  writeChain(rig, c);
}

// The rope and chain of a rig: a chain for the held weapon, or nothing.
function makeChain(rig, id) {
  return CHAINS[id] ? createChain(rig, id) : null;
}

function updateRope(rig, dt, anim) {
  updateProps(rig, anim);
  // `slide` on a clip: she holds the shaft this far up (at its balance when she runs). Her hand glides along it.
  const held = rig.weaponMeshes[WEAPON_HAND[rig.weaponId] || 'R'], c = anim && (anim.track || anim.current), to = -((c && c.slide) || 0);
  if (held && held.position.x !== to) {
    const x = held.position.x + (to - held.position.x) * Math.min(1, dt * 16);
    held.position.x = Math.abs(x - to) < 0.002 ? to : x;
  }
  if (rig.rope) updateChain(rig, rig.rope, dt, anim);
  if (rig.string) updateString(rig, rig.string, dt, anim);
  sizeHeld(rig);
}

// Her weapon's size in the hand (rig.grown): a swap grows or shrinks it.
function sizeHeld(rig) {
  const s = Math.max(0.001, rig.grown);
  for (const side in rig.weaponMeshes) rig.weaponMeshes[side].scale.setScalar(s);
  if (rig.rope && rig.rope.ball) rig.rope.ball.scale.setScalar(s);
  if (rig.string) rig.string.group.scale.setScalar(s);
}

// ---- the bow's string and the arrow on it ----
// A clip's `nock` lists the [from, to] times when the right hand holds the string. Then the string bends to the hand
// and an arrow lies on it ([from, to, true]: the string alone, no arrow).
// Outside those times the string snaps back and hums for a moment.
const STRING_TIP = [-0.24 * (1 - Math.cos(Math.PI * 0.42)), 0.68 * Math.sin(Math.PI * 0.42)];
function makeString(rig, hold) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xf4efe2 });
  const geo = new THREE.CylinderGeometry(0.006, 0.006, 1, 4);
  const top = new THREE.Mesh(geo, mat), low = new THREE.Mesh(geo, mat);
  const parts = [colored(segment(v(0, 0, 0), v(0.92, 0, 0), 0.012, 0.012, 5), COL.wood),
    colored(new THREE.ConeGeometry(0.032, 0.11, 5).applyQuaternion(X).translate(0.97, 0, 0), COL.steel),
    colored(box(v(0.07, 0, 0), [0.14, 0.07, 0.006]), COL.red), colored(box(v(0.07, 0, 0), [0.14, 0.006, 0.07]), COL.red)];
  const arrow = new THREE.Mesh(
    BGU.mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  const group = new THREE.Group();
  group.name = 'bowString';
  for (const m of [top, low, arrow]) { m.frustumCulled = false; group.add(m); }
  hold.add(group);
  return { group, top, low, arrow, nock: new THREE.Vector3(STRING_TIP[0], 0, 0), hum: 0, held: false };
}
const _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _x1 = new THREE.Vector3(1, 0, 0);
function stretch(mesh, y, to) {
  _s.set(to.x - STRING_TIP[0], to.y - y, to.z);
  const l = _s.length();
  mesh.position.set((to.x + STRING_TIP[0]) / 2, (to.y + y) / 2, to.z / 2);
  mesh.scale.set(1, l, 1);
  mesh.quaternion.setFromUnitVectors(_up, _s.multiplyScalar(1 / l));
}
function updateString(rig, st, dt, anim) {
  const clip = anim && (anim.track || anim.current), t = anim ? anim.trackT ?? anim.t : 0;
  const span = clip && clip.nock && clip.nock.find((r) => t >= r[0] && t <= r[1]), held = !!span;
  if (held) {
    rig.root.updateMatrixWorld(true);
    rig.bones['weapon.R'].getWorldPosition(st.nock);
    st.group.worldToLocal(st.nock);
    st.nock.x = Math.min(st.nock.x, STRING_TIP[0]);
  } else {
    if (st.held) st.hum = 0.3;
    st.hum = Math.max(0, st.hum - dt);
    st.nock.set(STRING_TIP[0] + Math.sin(st.hum * 190) * st.hum * 0.18, 0, 0);
  }
  st.held = held;
  stretch(st.top, STRING_TIP[1], st.nock);
  stretch(st.low, -STRING_TIP[1], st.nock);
  st.arrow.visible = held && !span[2];
  if (held) {
    st.arrow.position.copy(st.nock);
    _s.set(-st.nock.x, 0.03 - st.nock.y, -st.nock.z).normalize();
    st.arrow.quaternion.setFromUnitVectors(_x1, _s);
  }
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
  // The loader is only fetched when a model file exists.
  const { GLTFLoader } = await import('../vendor/addons/GLTFLoader.js');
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
    weaponMeshes: {}, weaponId: null, rope: null, offhandId: null, offhandMesh: null, grown: 1, line: 1, setColor() {},
    form: 'normal', detail: 0, setDetail(level) { rig.detail = level; }, setForm(f) { return setForm(rig, f); },
    setWeapon(id) { return setWeapon(rig, id); },
    letGo(bone) { return letGo(rig, bone); },
    setLoaded(on) { rig.loaded = on; },
    setOffhand(id) { return setOffhand(rig, id); },
    update(dt, anim) { updateRope(rig, dt, anim); },
  };
  return rig;
}

// Download the stick figure (body and bones only) as a .glb for Blender.
export async function exportRig(name = 'stick') {
  const { GLTFExporter } = await import('../vendor/addons/GLTFExporter.js');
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
