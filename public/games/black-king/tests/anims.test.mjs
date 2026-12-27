// anims.test.mjs: clip data, retargeting math and the rig's bone names. Runs in Node.
import { test, eq, ok, near } from './kit.mjs';
import { CLIPS, ABUSES, GROUPS, isPair } from '../anims/index.js';
import { POSED_BONES, BONE_NAMES } from '../anims/bones.js';
import { WEAPONS } from '../data/weapons.js';
import { ABUSES as TABLE } from '../data/abuses.js';
import { compileClip, sampleCompiled, eulerToQuat, quatToEuler, slerp, remapPhase, qMul, qConj, qFromTo,
  retargetQuat, qDot, qNorm } from '../render/clipMath.js';

const NB = POSED_BONES.length;
const finite = (x) => typeof x === 'number' && Number.isFinite(x);
const plainClips = () => Object.entries(CLIPS).filter(([, c]) => !isPair(c));
const sampleAt = (clip, t) => {
  const c = compileClip(clip, POSED_BONES);
  const q = new Float64Array(NB * 4), h = new Float64Array(3);
  sampleCompiled(c, t, NB, q, h);
  return { q, h };
};
const qClose = (a, b, o, tol = 1e-6) => Math.abs(Math.abs(a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3]) - 1) < tol;

test('every clip the weapon data references exists', () => {
  for (const w of Object.values(WEAPONS)) {
    for (const [id, m] of Object.entries(w.moves)) ok(CLIPS[m.clip], `${w.id}.${id} clip ${m.clip} missing`);
  }
});

test('every weapon has its own carry clips and its Abuses', () => {
  for (const w of Object.keys(WEAPONS)) {
    for (const n of ['idle', 'walk', 'run', 'ninja', 'guard', 'block', 'block2', 'parry', 'deflect', 'runDeflect', 'jump', 'drift', 'fall', 'hover', 'land', 'hurt']) ok(CLIPS[`${w}_${n}`], `${w}_${n} missing`);
    eq(GROUPS.abuse.filter((n) => n.startsWith(`abuse_${w}_`)).length, TABLE[w].filter((c) => !c.draft).length, `${w} abuses`);
  }
});

test('all bone names in clips are valid', () => {
  const valid = new Set(POSED_BONES);
  const check = (clip, name) => {
    for (const k of clip.keys) for (const b of Object.keys(k.pose)) ok(valid.has(b), `${name}: bad bone ${b}`);
  };
  for (const [n, c] of Object.entries(CLIPS)) {
    if (isPair(c)) { check(c.attacker, n + '.attacker'); check(c.victim, n + '.victim'); } else check(c, n);
  }
});

test('key t values ascend from 0 to 1', () => {
  for (const [n, c] of Object.entries(CLIPS)) {
    const list = isPair(c) ? [['attacker', c.attacker], ['victim', c.victim]] : [['', c]];
    for (const [part, clip] of list) {
      const ts = clip.keys.map((k) => k.t);
      eq(ts[0], 0, `${n}${part} first t`);
      eq(ts[ts.length - 1], 1, `${n}${part} last t`);
      for (let i = 1; i < ts.length; i++) ok(ts[i] > ts[i - 1], `${n}${part} t not ascending at ${i}`);
    }
  }
});

test('all angles, offsets and durations are finite', () => {
  for (const [n, c] of Object.entries(CLIPS)) {
    if (isPair(c)) {
      ok(finite(c.duration) && c.duration > 0, `${n} duration`);
      ok(c.offset.every(finite), `${n} offset`);
      ok(c.hits.every((t) => t >= 0 && t <= 1), `${n} hits out of range`);
      for (const clip of [c.attacker, c.victim]) for (const k of clip.keys) ok(k.pose && Object.values(k.pose).every((e) => e.every(finite)) && k.hips.every(finite), `${n} non-finite`);
    } else {
      ok(finite(c.duration) && c.duration > 0, `${n} duration`);
      for (const k of c.keys) {
        ok(k.hips.every(finite), `${n} hips at t=${k.t}`);
        for (const [b, e] of Object.entries(k.pose)) ok(e.every(finite), `${n}.${b} at t=${k.t}`);
      }
    }
  }
});

test('looping clips start and end on the same pose', () => {
  for (const [n, c] of plainClips()) {
    if (!c.loop) continue;
    const a = sampleAt(c, 0), b = sampleAt(c, 1);
    for (let i = 0; i < NB; i++) ok(qClose(a.q, b.q, i * 4), `${n}: ${POSED_BONES[i]} differs at loop end`);
    for (let k = 0; k < 3; k++) near(a.h[k], b.h[k], 1e-9, `${n} hips`);
  }
});

test('abuse pairs: distinct, hits sorted, victim and attacker both sampled', () => {
  const seen = new Set();
  for (const [n, p] of Object.entries(ABUSES)) {
    ok(!seen.has(p.attacker) && !seen.has(p.victim), `${n} reuses a clip`);
    seen.add(p.attacker); seen.add(p.victim);
    for (let i = 1; i < p.hits.length; i++) ok(p.hits[i] > p.hits[i - 1], `${n} hits not ascending`);
    sampleAt(p.attacker, 0.5); sampleAt(p.victim, 0.5);
  }
  eq(new Set(Object.values(ABUSES).map((p) => p.attacker)).size, Object.keys(ABUSES).length, 'distinct attackers');
});

test('euler to quaternion and back round-trips', () => {
  let seed = 7;
  const r = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 160 - 80; };
  for (let i = 0; i < 200; i++) {
    const e = [r(), r() * 0.9, r()];
    const back = quatToEuler(eulerToQuat(e[0], e[1], e[2]));
    const q1 = eulerToQuat(...e), q2 = eulerToQuat(...back);
    near(Math.abs(qDot(q1, q2)), 1, 1e-9, 'round trip');
  }
});

test('slerp hits both ends and stays on the unit sphere', () => {
  const a = eulerToQuat(10, 20, 30), b = eulerToQuat(-40, 70, 5);
  near(Math.abs(qDot(slerp(a, b, 0), a)), 1, 1e-9, 'start');
  near(Math.abs(qDot(slerp(a, b, 1), b)), 1, 1e-9, 'end');
  near(Math.abs(qDot(slerp(a, b, 0.37), slerp(a, b, 0.37))), 1, 1e-9, 'unit');
});

test('phase remap: startup to 0.35, active to 0.5, recovery to 1', () => {
  const ph = [0.2, 0.1, 0.3];
  near(remapPhase(0, ph), 0, 1e-9, 'start');
  near(remapPhase(0.2, ph), 0.35, 1e-9, 'contact start');
  near(remapPhase(0.3, ph), 0.5, 1e-9, 'contact end');
  near(remapPhase(0.6, ph), 1, 1e-9, 'end');
  near(remapPhase(0.1, ph), 0.175, 1e-9, 'mid startup');
});

test('missing bones hold their last value, and unmentioned bones stay at rest', () => {
  const clip = { duration: 1, loop: false, keys: [
    { t: 0, ease: 'linear', pose: { 'hand.R': [0, 0, 90] } },
    { t: 0.5, ease: 'linear', pose: { 'hand.R': [0, 0, 90], 'head': [10, 0, 0] } },
    { t: 1, ease: 'linear', pose: { 'head': [30, 0, 0] } },
  ] };
  const s = sampleAt(clip, 0.9);
  const hand = POSED_BONES.indexOf('hand.R');
  const handRef = eulerToQuat(0, 0, 90);
  ok(qClose(s.q.slice(hand * 4, hand * 4 + 4), handRef, 0, 1e-9), 'hand.R holds 90 at t=0.9');
  const spine = POSED_BONES.indexOf('spine');
  near(s.q[spine * 4 + 3], 1, 1e-12, 'spine untouched');
});

test('retargeting with random rest bones keeps each delta on top of its own rest', () => {
  let seed = 99;
  const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const randQ = () => qNorm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]);
  const PARENT = {};
  // Chain from the bone table, in the same order.
  const BONE_PARENT = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
    'shoulder.L': 'chest', 'shoulder.R': 'chest', 'upperArm.L': 'shoulder.L', 'upperArm.R': 'shoulder.R',
    'foreArm.L': 'upperArm.L', 'foreArm.R': 'upperArm.R', 'hand.L': 'foreArm.L', 'hand.R': 'foreArm.R',
    'thigh.L': 'hips', 'thigh.R': 'hips', 'shin.L': 'thigh.L', 'shin.R': 'thigh.R', 'foot.L': 'shin.L', 'foot.R': 'shin.R' };
  for (const b of POSED_BONES) PARENT[b] = BONE_PARENT[b];
  const rest = {}; for (const b of POSED_BONES) rest[b] = randQ();
  const restW = {};
  const plainRest = {};
  for (const b of POSED_BONES) {
    const p = PARENT[b];
    restW[b] = p ? qMul(restW[p], rest[b]) : rest[b];
    plainRest[b] = [0, 0, 0, 1];
  }
  const plainW = {}; const plainWorldOf = {};
  // A random delta per bone (any angles), applied as the animator does.
  const delta = {};
  for (const b of POSED_BONES) delta[b] = eulerToQuat(rnd() * 80 - 40, rnd() * 80 - 40, rnd() * 80 - 40);
  for (const b of POSED_BONES) {
    const p = PARENT[b];
    plainW[b] = p ? qMul(plainW[p], delta[b]) : delta[b];
  }
  const localW = {};
  for (const b of POSED_BONES) {
    const p = PARENT[b];
    const pInv = p ? qConj(restW[p]) : [0, 0, 0, 1];
    const local = retargetQuat(delta[b], pInv, restW[b]);
    localW[b] = p ? qMul(localW[p], local) : local;
    plainWorldOf[b] = qMul(localW[b], qConj(restW[b]));
  }
  for (const b of POSED_BONES) {
    // World after retargeting must be the plain world rotation, carried by this bone's rest.
    near(Math.abs(qDot(localW[b], qMul(plainW[b], restW[b]))), 1, 1e-9, `${b} world`);
    near(Math.abs(qDot(plainWorldOf[b], plainW[b])), 1, 1e-9, `${b} relative`);
  }
  void qFromTo;
});

test('stick figure rig has the contract bone names in T-pose', async () => {
  const { createStickFigure } = await import('../render/rig.js');
  const rig = createStickFigure();
  for (const n of BONE_NAMES) ok(rig.bones[n], `missing bone ${n}`);
  eq(Object.keys(rig.bones).length, BONE_NAMES.length, 'bone count');
  for (const n of POSED_BONES) near(rig.bones[n].quaternion.length(), 1, 1e-9, n);
  near(rig.bones.hips.position.y, 0.95, 1e-9, 'hips height');
  ok(rig.bones['foreArm.L'].position.x > 0, 'left arm on +X');
});
