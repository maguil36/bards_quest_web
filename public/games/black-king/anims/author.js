// author.js: writes poses as where the hands and feet are, plus torso angles. A small FK/IK solver turns them into
// the contract's keys (Euler XYZ deltas per bone). Pure math, no three import.
//
// Spec (all positions absolute, feet on y = 0, facing +Z, metres):
//   hips:  pelvis joint position                      [x, y, z]
//   torso: absolute Euler degrees for hips/spine/chest/neck/head
//   hands: wrist positions for hand.L / hand.R
//   feet:  ankle positions for foot.L / foot.R
//   dirs:  optional bone direction (and twist) for hand.* or foot.*. Hand default: along the forearm.
//   poles: optional elbow / knee hint point (bends toward it)
import { qMul, qConj, qFromTo, qTwist, quatToEuler, eulerToQuat, qNorm } from '../render/clipMath.js';
import { POSED_BONES, BONE_PARENT, REST_DIR, REST_OFFSET, mirrorName } from './bones.js';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Rotate vector v by unit quaternion q.
export function qVec(q, v) {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
}

// Two-bone IK. Returns the middle joint. `pole` is a point the middle joint bends toward.
export function ik(A, T, l1, l2, pole) {
  const d = sub(T, A);
  const dl = len(d);
  const dc = Math.min(Math.max(dl, Math.abs(l1 - l2) + 1e-4), l1 + l2 - 1e-4);
  const u = dl > 1e-6 ? scl(d, 1 / dl) : [0, -1, 0];
  const a = (l1 * l1 - l2 * l2 + dc * dc) / (2 * dc);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const pv = sub(pole, A);
  let perp = sub(pv, scl(u, dot(pv, u)));
  if (len(perp) < 1e-6) perp = crs(u, [0, 0, 1]);
  return add(add(A, scl(u, a)), scl(nrm(perp), h));
}

// Standing guard. Every spec starts from this, so a missing field has a sane value.
export const READY = {
  hips: [0, 0.9, 0],
  torso: { hips: [0, 0, 0], spine: [8, 0, 0], chest: [10, 0, 0], neck: [-4, 0, 0], head: [-6, 0, 0] },
  hands: { 'hand.L': [0.22, 1.16, 0.46], 'hand.R': [-0.22, 1.16, 0.46] },
  feet: { 'foot.L': [0.1, 0.07, 0.04], 'foot.R': [-0.1, 0.07, 0.04] },
  dirs: {},
  poles: {},
};

// Shallow merge with one level of object merging: over(READY, { hands: { 'hand.R': [...] } }).
export function over(base, extra) {
  const out = { ...base };
  for (const k of Object.keys(extra || {})) {
    const v = extra[k];
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && base[k] ? { ...base[k], ...v } : v;
  }
  return out;
}

// Mirror a spec left to right (x flips, side names swap, torso and twist signs flip).
export function mirror(spec) {
  const m = (v) => [-v[0], v[1], v[2]];
  const out = {};
  if (spec.hips) out.hips = m(spec.hips);
  if (spec.torso) out.torso = Object.fromEntries(Object.entries(spec.torso).map(([b, e]) => [b, [e[0], -e[1], -e[2]]]));
  for (const k of ['hands', 'feet', 'poles']) {
    if (spec[k]) out[k] = Object.fromEntries(Object.entries(spec[k]).map(([b, v]) => [mirrorName(b), m(v)]));
  }
  if (spec.dirs) {
    out.dirs = Object.fromEntries(Object.entries(spec.dirs).map(([b, v]) => [mirrorName(b),
      v.length === 4 ? [-v[0], v[1], v[2], -v[3]] : m(v)]));
  }
  return out;
}

// The parent's rotation, plus the shortest turn that points the bone along `to`.
const swing = (parent, rest, to) => qMul(qFromTo(qVec(parent, rest), to), parent);

// Solve a spec into the contract's pose: { hips: offset metres, pose: { bone: [rx, ry, rz] } } for POSED_BONES.
export function solve(spec) {
  const s = over(READY, spec);
  const Q = {}; // absolute character-space target rotations
  const P = {}; // joint positions
  const E = (a) => eulerToQuat(a[0], a[1], a[2]);
  Q.hips = E(s.torso.hips);
  P.hips = s.hips;
  Q.spine = E(s.torso.spine);
  P.spine = add(P.hips, qVec(Q.hips, REST_OFFSET.spine));
  Q.chest = E(s.torso.chest);
  P.chest = add(P.spine, qVec(Q.spine, REST_OFFSET.chest));
  Q.neck = E(s.torso.neck);
  P.neck = add(P.chest, qVec(Q.chest, REST_OFFSET.neck));
  Q.head = E(s.torso.head);
  P.head = add(P.neck, qVec(Q.neck, REST_OFFSET.head));
  for (const side of ['L', 'R']) {
    Q[`shoulder.${side}`] = Q.chest;
    const sh = add(P.chest, qVec(Q.chest, REST_OFFSET[`shoulder.${side}`]));
    // Legs.
    const hipJ = add(P.hips, qVec(Q.hips, REST_OFFSET[`thigh.${side}`]));
    const ankle = s.feet[`foot.${side}`];
    const knee = ik(hipJ, ankle, 0.45, 0.43, s.poles[`shin.${side}`] || add(hipJ, [0, -0.1, 1]));
    const thighDir = nrm(sub(knee, hipJ));
    const shinDir = nrm(sub(ankle, knee));
    // Each limb bone swings from where its parent leaves it, so it never spins round its own axis (seen on skinned models).
    Q[`thigh.${side}`] = swing(Q.hips, REST_DIR[`thigh.${side}`], thighDir);
    Q[`shin.${side}`] = swing(Q[`thigh.${side}`], REST_DIR[`shin.${side}`], shinDir);
    const fd = s.dirs[`foot.${side}`];
    Q[`foot.${side}`] = fd ? qMul(qTwist(fd, fd[3] || 0), qFromTo(REST_DIR[`foot.${side}`], fd)) : qFromTo(REST_DIR[`foot.${side}`], [0, 0, 1]);
    // Arms.
    const shJ = add(sh, qVec(Q.chest, REST_OFFSET[`upperArm.${side}`]));
    const wrist = s.hands[`hand.${side}`];
    const elbow = ik(shJ, wrist, 0.28, 0.25, s.poles[`foreArm.${side}`] || add(shJ, [side === 'L' ? 0.2 : -0.2, -0.6, -1]));
    const upDir = nrm(sub(elbow, shJ));
    const foreDir = nrm(sub(wrist, elbow));
    Q[`upperArm.${side}`] = swing(Q.chest, REST_DIR[`upperArm.${side}`], upDir);
    Q[`foreArm.${side}`] = swing(Q[`upperArm.${side}`], REST_DIR[`foreArm.${side}`], foreDir);
    const hd = s.dirs[`hand.${side}`];
    Q[`hand.${side}`] = hd ? qMul(qTwist(hd, hd[3] || 0), qFromTo(REST_DIR[`hand.${side}`], hd)) : qFromTo(REST_DIR[`hand.${side}`], foreDir);
  }
  const pose = {};
  for (const b of POSED_BONES) {
    const parent = BONE_PARENT[b];
    const delta = parent ? qMul(qConj(Q[parent]), Q[b]) : Q[b];
    pose[b] = quatToEuler(qNorm(delta));
  }
  return { hips: [P.hips[0], P.hips[1] - REST_OFFSET.hips[1], P.hips[2]], pose };
}

// Key at normalized time t. Default ease is inOut.
export const key = (t, spec = {}, ease = 'inOut') => {
  const r = solve(spec);
  return { t, ease, hips: r.hips, pose: r.pose };
};

// A clip. Keys must be in ascending t from 0 to 1.
export const clip = (duration, keys, loop = false) => ({ duration, loop, keys });

// A paired abuse: attacker and victim are clips for the two rigs. offset is the victim's position relative to the
// attacker, in metres. hits lists the normalized times of each hit.
export const pair = ({ duration, attacker, victim, offset, hits }) => ({ duration, attacker, victim, offset, hits });
