// fk.js: where a clip puts a bone, a weapon point or the ball at time t, in that character's own space. Pure math.
import { eulerToQuat, qMul } from '../render/clipMath.js';
import { POSED_BONES, BONE_PARENT, REST_OFFSET, REST_DIR } from './bones.js';
import { qVec } from './author.js';

const cache = new WeakMap();
// Joint positions and world rotations of one key.
export function fkKey(k) {
  let r = cache.get(k);
  if (r) return r;
  const Q = {}, P = {};
  for (const b of POSED_BONES) {
    const e = k.pose[b] || [0, 0, 0], d = eulerToQuat(e[0], e[1], e[2]), par = BONE_PARENT[b], o = REST_OFFSET[b];
    Q[b] = par ? qMul(Q[par], d) : d;
    if (par) { const v = qVec(Q[par], o); P[b] = [P[par][0] + v[0], P[par][1] + v[1], P[par][2] + v[2]]; }
    else P[b] = [o[0] + k.hips[0], o[1] + k.hips[1], o[2] + k.hips[2]];
  }
  r = { P, Q };
  cache.set(k, r);
  return r;
}
// what: a bone name, or { hand: 'R' | 'L', along } for the point `along` metres down the weapon in that hand.
function read(k, what) {
  const { P, Q } = fkKey(k);
  if (typeof what === 'string') return P[what];
  const b = `hand.${what.hand}`, d = qVec(Q[b], REST_DIR[b]);
  return [P[b][0] + d[0] * what.along, P[b][1] + d[1] * what.along, P[b][2] + d[2] * what.along];
}
export function pointAt(clip, what, t) {
  const ks = clip.keys;
  let i = 0;
  while (i < ks.length - 2 && ks[i + 1].t <= t) i++;
  const a = ks[i], b = ks[i + 1], u = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t || 1))), A = read(a, what), B = read(b, what);
  return [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u];
}
