// animator.js: plays contract clips on any rig with the bones in anims/bones.js.
// Retarget (per bone): local = inverse(parentRestWorld) * delta * restWorld. Rest rotations are read once, at creation.
// No allocation per frame: all buffers are created up front.
import * as THREE from '../vendor/three.module.js';
import { POSED_BONES } from '../anims/bones.js';
import { sampleCompiled, slerpInto, remapPhase, remapTime } from './clipMath.js';
import { compiledOf } from './clipStore.js';

const NB = POSED_BONES.length;
// The upper body: everything above the hips. An overlay clip drives only these, so the legs keep walking underneath.
const UPPER = POSED_BONES.map((n, i) => (/^(spine|chest|neck|head|shoulder|upperArm|foreArm|hand)/.test(n) ? i : -1)).filter((i) => i >= 0);
const SPINE = POSED_BONES.indexOf('spine');
const _pq = new THREE.Quaternion();
const _rq = new THREE.Quaternion();
const _tmp = new Float64Array(4);
const _out = new Float64Array(4);
const _tmp2 = new Float64Array(4);

// out = a * b (quaternions in arrays at offsets)
function mulTo(out, a, ao, b, bo) {
  const ax = a[ao], ay = a[ao + 1], az = a[ao + 2], aw = a[ao + 3];
  const bx = b[bo], by = b[bo + 1], bz = b[bo + 2], bw = b[bo + 3];
  out[0] = aw * bx + ax * bw + ay * bz - az * by;
  out[1] = aw * by - ax * bz + ay * bw + az * bx;
  out[2] = aw * bz + ax * by - ay * bx + az * bw;
  out[3] = aw * bw - ax * bx - ay * by - az * bz;
}

export function createAnimator(rig) {
  const root = rig.root;
  root.updateMatrixWorld(true);
  const objs = POSED_BONES.map((n) => (rig.bones[n] && rig.bones[n].isObject3D ? rig.bones[n] : null));
  // Rest data, captured once.
  const parentRestInv = new Float64Array(NB * 4);
  const restW = new Float64Array(NB * 4);
  const restPos = new Float64Array(NB * 3);
  for (let i = 0; i < NB; i++) {
    const b = objs[i];
    if (!b) { parentRestInv[i * 4 + 3] = 1; restW[i * 4 + 3] = 1; continue; }
    const par = b.parent;
    if (par) par.getWorldQuaternion(_pq); else _pq.identity();
    b.getWorldQuaternion(_rq);
    parentRestInv[i * 4] = -_pq.x; parentRestInv[i * 4 + 1] = -_pq.y;
    parentRestInv[i * 4 + 2] = -_pq.z; parentRestInv[i * 4 + 3] = _pq.w;
    restW[i * 4] = _rq.x; restW[i * 4 + 1] = _rq.y;
    restW[i * 4 + 2] = _rq.z; restW[i * 4 + 3] = _rq.w;
    if (i === 0) { restPos[0] = b.position.x; restPos[1] = b.position.y; restPos[2] = b.position.z; }
  }
  const hipsObj = objs[0];

  const Q = new Float64Array(NB * 4);     // current deltas
  const H = new Float64Array(3);          // current hips offset
  const lastQ = new Float64Array(NB * 4); // deltas at the end of the last update (fade source)
  const lastH = new Float64Array(3);
  const fromQ = new Float64Array(NB * 4);
  const fromH = new Float64Array(3);
  for (let i = 0; i < NB; i++) lastQ[i * 4 + 3] = 1;
  Q.set(lastQ);
  const OQ = new Float64Array(NB * 4), OH = new Float64Array(3), oFrom = new Float64Array(NB * 4);
  const _inv = new Float64Array(4), _sp = new Float64Array(4), _yaw = new Float64Array(4);
  const over = {
    clip: null, compiled: null, t: 0, elapsed: 0, duration: 0, loop: false,
    speed: 1, w: 0, fade: 0.08, ending: false, swap: 1,
  };

  let syncFrom = null;
  let fresh = true;   // nothing has been shown yet, so there is no pose to blend from

  const A = {
    current: null, name: '', t: 0, elapsed: 0, done: false, speed: 1,
    duration: 0, loop: false, phases: null,
    fadeDur: 0, fadeT: 0,

    play(clip, opts = {}) {
      if (!clip) return A;
      // sync: from one step cycle to another. The step goes on where it was, and the old cycle keeps moving while it fades.
      const phase = opts.sync && A.current && A.compiled ? A.t : -1;
      syncFrom = phase >= 0 ? A.compiled : null;
      A.current = clip;
      A.name = opts.name || clip.name || '';
      A.phases = opts.phases && opts.phases.length === 3 ? opts.phases.slice() : null;
      A.loop = opts.loop !== undefined ? !!opts.loop : !!clip.loop;
      A.duration = A.phases ? A.phases[0] + A.phases[1] + A.phases[2] : (opts.duration || clip.duration);
      A.speed = opts.speed !== undefined ? opts.speed : 1;
      A.elapsed = phase >= 0 ? phase * A.duration : 0; A.done = false; A.t = Math.max(0, phase);
      A.compiled = compiledOf(clip);
      A.fadeDur = fresh ? 0 : opts.fade || 0;
      fresh = false;
      A.fadeT = 0;
      if (A.fadeDur > 0) { fromQ.set(lastQ); fromH.set(lastH); }
      return A;
    },

    // Turns the legs and hips by this many radians under an overlay, so she can strafe while her chest faces the target.
    legYaw: 0,

    // Plays a clip on the upper body only, over whatever play() is doing. It ends by itself unless it loops or holds.
    playOver(clip, opts = {}) {
      if (!clip) return A;
      if (over.clip && over.w > 0.02) { oFrom.set(OQ); over.swap = 0; } else over.swap = 1;
      over.clip = clip; over.compiled = compiledOf(clip);
      over.elapsed = 0; over.t = 0; over.ending = false;
      over.loop = opts.loop !== undefined ? !!opts.loop : !!clip.loop;
      over.hold = !!opts.hold; over.duration = opts.duration || clip.duration; over.speed = opts.speed || 1;
      over.fade = opts.fade ?? 0.08;
      return A;
    },
    stopOver(fade) { if (over.clip) { over.ending = true; if (fade !== undefined) over.fade = fade; } return A; },
    get overClip() { return over.ending ? null : over.clip; },
    setOverSpeed(s) { over.speed = s; },
    // The clip whose ball track and bowstring count right now: the overlay when there is one.
    get track() { return over.clip && !over.ending ? over.clip : A.current; },
    get trackT() { return over.clip && !over.ending ? over.t : A.t; },

    // Forget everything: the next clip starts in its own pose. For a body that is used again.
    reset() {
      A.current = null; A.name = '';
      A.legYaw = 0; fresh = true;
      over.clip = null; over.w = 0; over.ending = false;
      return A;
    },

    // Stop and keep the last pose.
    stop() { A.current = null; return A; },

    // A seek is a jump, so there is no blend unless `keepFade` says so.
    seek(seconds, keepFade = false) {
      if (A.current) { A.elapsed = seconds; A.done = false; }
      if (!keepFade) A.fadeT = A.fadeDur;
      return A;
    },
    // Goes to another time of the same clip and blends there from the pose on screen (a clip that plays a part again).
    jump(seconds, fade = 0.12) {
      A.seek(seconds);
      fromQ.set(lastQ); fromH.set(lastH);
      A.fadeDur = fade; A.fadeT = 0;
      return A;
    },
    seekOver(seconds) { over.elapsed = seconds; return A; },

    // pose false moves every clock exactly as pose true does, but samples and writes nothing (an out-of-view figure).
    update(dt, pose = true) {
      if (A.current) {
        if (!A.done) A.elapsed += dt * A.speed;
        if (A.phases) {
          A.t = remapPhase(A.elapsed, A.phases);
          if (!A.loop && A.elapsed >= A.duration) { A.done = true; A.t = 1; }
        } else {
          A.t = remapTime(A.elapsed, A.duration, A.loop);
          if (!A.loop && A.elapsed >= A.duration) { A.done = true; A.t = 1; }
        }
        if (pose) sampleCompiled(A.compiled, A.t, NB, Q, H);
        if (A.fadeDur > 0 && A.fadeT < A.fadeDur) {
          if (pose && syncFrom) sampleCompiled(syncFrom, A.t, NB, fromQ, fromH);
          A.fadeT += dt;
          if (pose) {
            const w = Math.min(1, A.fadeT / A.fadeDur);
            for (let i = 0; i < NB; i++) slerpInto(Q, i * 4, fromQ, i * 4, Q, i * 4, w);
            for (let k = 0; k < 3; k++) H[k] = fromH[k] + (H[k] - fromH[k]) * w;
          }
        }
      }
      if (!pose) { if (over.clip) layer(dt, false); return; }
      // The fade source is the pose without the overlay or the leg turn, or they would be added twice.
      lastQ.set(Q); lastH.set(H);
      if (A.legYaw || over.clip) layer(dt, true);
      apply();
    },

    // Read-only snapshot of the current state.
    get finished() { return A.done; },
  };

  function layer(dt, pose) {
    // Remember where the chest pointed before the hips turned.
    _sp[0] = Q[0]; _sp[1] = Q[1];
    _sp[2] = Q[2]; _sp[3] = Q[3];
    if (pose && A.legYaw) {
      _yaw[0] = 0; _yaw[1] = Math.sin(A.legYaw / 2);
      _yaw[2] = 0; _yaw[3] = Math.cos(A.legYaw / 2);
      mulTo(_out, _yaw, 0, Q, 0);
      Q[0] = _out[0]; Q[1] = _out[1];
      Q[2] = _out[2]; Q[3] = _out[3];
      // Undo the turn at the spine: spine' = inverse(new hips) * old hips * spine.
      reparent(_sp, 0, Q, SPINE * 4, Q);
    }
    if (!over.clip) return;
    over.elapsed += dt * over.speed;
    over.t = remapTime(over.elapsed, over.duration, over.loop);
    if (!over.loop && !over.hold && over.elapsed >= over.duration) over.ending = true;
    const step = over.fade > 0 ? dt / over.fade : 1;
    over.w = over.ending ? Math.max(0, over.w - step) : Math.min(1, over.w + step);
    if (over.w <= 0 && over.ending) { over.clip = null; return; }
    if (over.swap < 1) over.swap = Math.min(1, over.swap + dt / 0.08);
    if (!pose) return;
    sampleCompiled(over.compiled, over.t, NB, OQ, OH);
    if (over.swap < 1) for (const i of UPPER) slerpInto(OQ, i * 4, oFrom, i * 4, OQ, i * 4, over.swap);
    _sp[0] = OQ[0]; _sp[1] = OQ[1];
    _sp[2] = OQ[2]; _sp[3] = OQ[3];
    for (const i of UPPER) {
      if (i === SPINE) { reparent(_sp, 0, OQ, i * 4, _tmp2); slerpInto(Q, i * 4, Q, i * 4, _tmp2, 0, over.w); }
      else slerpInto(Q, i * 4, Q, i * 4, OQ, i * 4, over.w);
    }
  }

  // out = inverse(Q hips) * from * child: the child keeps its direction although the hips differ.
  function reparent(from, fo, child, co, out) {
    _inv[0] = -Q[0]; _inv[1] = -Q[1];
    _inv[2] = -Q[2]; _inv[3] = Q[3];
    mulTo(_tmp, from, fo, child, co);
    mulTo(_out, _inv, 0, _tmp, 0);
    const o = out === Q ? co : 0;
    out[o] = _out[0]; out[o + 1] = _out[1];
    out[o + 2] = _out[2]; out[o + 3] = _out[3];
  }

  function apply() {
    for (let i = 0; i < NB; i++) {
      const b = objs[i];
      if (!b) continue;
      // local = inv(parentRest) * delta * restWorld
      mulTo(_tmp, Q, i * 4, restW, i * 4);
      mulTo(_out, parentRestInv, i * 4, _tmp, 0);
      const l = Math.sqrt(_out[0] * _out[0] + _out[1] * _out[1] + _out[2] * _out[2] + _out[3] * _out[3]) || 1;
      b.quaternion.set(_out[0] / l, _out[1] / l, _out[2] / l, _out[3] / l);
    }
    if (hipsObj) {
      // Offsets are in metres for a 1.7 m figure; scale them with the rig.
      const k = restPos[1] / 0.95 || 1;
      hipsObj.position.set(restPos[0] + H[0] * k, restPos[1] + H[1] * k, restPos[2] + H[2] * k);
    }
  }

  apply();
  return A;
}
