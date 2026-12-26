// animator.js: plays contract clips on any rig with the bones in anims/bones.js.
// Retarget (per bone): local = inverse(parentRestWorld) * delta * restWorld. Rest rotations are read once, at creation.
// No allocation per frame: all buffers are created up front.
import * as THREE from '../vendor/three.module.js';
import { POSED_BONES } from '../anims/bones.js';
import { compileClip, sampleCompiled, slerpInto, remapPhase, remapTime } from './clipMath.js';

const NB = POSED_BONES.length;
const _pq = new THREE.Quaternion();
const _rq = new THREE.Quaternion();
const _tmp = new Float64Array(4);
const _out = new Float64Array(4);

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
    parentRestInv[i * 4] = -_pq.x; parentRestInv[i * 4 + 1] = -_pq.y; parentRestInv[i * 4 + 2] = -_pq.z; parentRestInv[i * 4 + 3] = _pq.w;
    restW[i * 4] = _rq.x; restW[i * 4 + 1] = _rq.y; restW[i * 4 + 2] = _rq.z; restW[i * 4 + 3] = _rq.w;
    if (i === 0) { restPos[0] = b.position.x; restPos[1] = b.position.y; restPos[2] = b.position.z; }
  }
  const hipsObj = objs[0];

  const compiled = new WeakMap();
  const Q = new Float64Array(NB * 4);     // current deltas
  const H = new Float64Array(3);          // current hips offset
  const lastQ = new Float64Array(NB * 4); // deltas at the end of the last update (fade source)
  const lastH = new Float64Array(3);
  const fromQ = new Float64Array(NB * 4);
  const fromH = new Float64Array(3);
  for (let i = 0; i < NB; i++) lastQ[i * 4 + 3] = 1;
  Q.set(lastQ);

  const A = {
    current: null, name: '', t: 0, elapsed: 0, done: false, speed: 1,
    duration: 0, loop: false, phases: null,
    fadeDur: 0, fadeT: 0,

    play(clip, opts = {}) {
      if (!clip) return A;
      let c = compiled.get(clip);
      if (!c) { c = compileClip(clip, POSED_BONES); compiled.set(clip, c); }
      A.current = clip;
      A.name = opts.name || clip.name || '';
      A.phases = opts.phases && opts.phases.length === 3 ? opts.phases.slice() : null;
      A.loop = opts.loop !== undefined ? !!opts.loop : !!clip.loop;
      A.duration = A.phases ? A.phases[0] + A.phases[1] + A.phases[2] : (opts.duration || clip.duration);
      A.speed = opts.speed !== undefined ? opts.speed : 1;
      A.elapsed = 0; A.done = false; A.t = 0;
      A.compiled = c;
      A.fadeDur = opts.fade || 0;
      A.fadeT = 0;
      if (A.fadeDur > 0) { fromQ.set(lastQ); fromH.set(lastH); }
      return A;
    },

    // Stop and keep the last pose.
    stop() { A.current = null; return A; },

    seek(seconds) {
      if (A.current) { A.elapsed = seconds; A.done = false; }
      A.fadeT = A.fadeDur; // a seek is a jump, so there is no blend
      return A;
    },

    update(dt) {
      if (A.current) {
        if (!A.done) A.elapsed += dt * A.speed;
        if (A.phases) {
          A.t = remapPhase(A.elapsed, A.phases);
          if (!A.loop && A.elapsed >= A.duration) { A.done = true; A.t = 1; }
        } else {
          A.t = remapTime(A.elapsed, A.duration, A.loop);
          if (!A.loop && A.elapsed >= A.duration) { A.done = true; A.t = 1; }
        }
        sampleCompiled(A.compiled, A.t, NB, Q, H);
        if (A.fadeDur > 0 && A.fadeT < A.fadeDur) {
          A.fadeT += dt;
          const w = Math.min(1, A.fadeT / A.fadeDur);
          for (let i = 0; i < NB; i++) slerpInto(Q, i * 4, fromQ, i * 4, Q, i * 4, w);
          for (let k = 0; k < 3; k++) H[k] = fromH[k] + (H[k] - fromH[k]) * w;
        }
      }
      apply();
      lastQ.set(Q); lastH.set(H);
    },

    // Read-only snapshot of the current state.
    get finished() { return A.done; },
  };

  function apply() {
    for (let i = 0; i < NB; i++) {
      const b = objs[i];
      if (!b) continue;
      // local = inv(parentRest) * delta * restWorld
      mulTo(_tmp, Q, i * 4, restW, i * 4);
      mulTo(_out, parentRestInv, i * 4, _tmp, 0);
      const l = Math.hypot(_out[0], _out[1], _out[2], _out[3]) || 1;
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
