// checkClips.mjs: finds animation faults by numbers. node tools/checkClips.mjs [name prefix]
// Reports a weapon point or foot under the floor, and joints that jump between samples (a pop on screen).
import { CLIPS, isPair } from '../anims/index.js';
import { compileClip, sampleCompiled, qMul } from '../render/clipMath.js';
import { POSED_BONES, BONE_PARENT, REST_OFFSET, REST_DIR } from '../anims/bones.js';
import { qVec } from '../anims/author.js';
const NB = POSED_BONES.length;
// Metres from the grip to the far end, per weapon.
const LEN = { whip: 0.3, polearm: 2.95, dualKnife: 0.66, rpg: 0.97, bow: 0.7, ballAndChain: 0.5, axe: 0.95, pawn: 0.85, shield: 0.85, rook: 1.7, bishop: 1.8 };
const DUAL = new Set(['dualKnife']);
export function fk(c, t) {
  const q = new Float64Array(NB * 4), h = new Float64Array(3);
  sampleCompiled(c, t, NB, q, h);
  const Q = {}, P = {};
  POSED_BONES.forEach((b, i) => {
    const d = [q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]], par = BONE_PARENT[b];
    Q[b] = par ? qMul(Q[par], d) : d;
    const o = REST_OFFSET[b];
    if (par) { const v = qVec(Q[par], o); P[b] = [P[par][0] + v[0], P[par][1] + v[1], P[par][2] + v[2]]; }
    else P[b] = [o[0] + h[0], o[1] + h[1], o[2] + h[2]];
  });
  return { Q, P };
}
// Limits: metres under the floor, and degrees a bone may turn in 1/120 of the clip.
export const STRICT = { weapon: 0.12, body: 0.1, turn: 48 };
export function faults(name, clip, id, victim = false, lim = STRICT) {
  const c = compileClip(clip, POSED_BONES), out = [], len = victim ? 0 : LEN[id] ?? 0;
  let lowW = [9, 0], lowF = [9, 0], pop = [0, 0, ''], prev = null;
  const N = 120;
  for (let i = 0; i <= N; i++) {
    const t = i / N, { Q, P } = fk(c, t);
    if (len) for (const s of DUAL.has(id) ? ['R', 'L'] : id === 'bow' ? ['L'] : ['R']) {
      const d = qVec(Q[`hand.${s}`], REST_DIR[`hand.${s}`]), y = P[`hand.${s}`][1] + d[1] * len;
      if (y < lowW[0]) lowW = [y, t];
    }
    for (const s of ['foot.L', 'foot.R', 'hips', 'head', 'hand.L', 'hand.R']) if (P[s][1] < lowF[0]) lowF = [P[s][1], t];
    if (prev) for (const b of POSED_BONES) {
      if (b.startsWith('hand')) continue;   // the twist of a wrist is allowed to be quick
      const r = REST_DIR[b] || [0, 1, 0], a = qVec(prev[b], r), q = qVec(Q[b], r), dot = Math.min(1, a[0] * q[0] + a[1] * q[1] + a[2] * q[2]);   // where the bone points: its twist is not seen
      const deg = (Math.acos(dot) * 180) / Math.PI;
      if (deg > pop[0]) pop = [deg, t, b];
    }
    prev = Q;
  }
  if (lowW[0] < -lim.weapon && !clip.loose) out.push(`weapon ${lowW[0].toFixed(2)} m at t=${lowW[1].toFixed(2)}`);
  if (lowF[0] < -lim.body && !clip.sinks) out.push(`body ${lowF[0].toFixed(2)} m at t=${lowF[1].toFixed(2)}`);
  if (pop[0] > lim.turn) out.push(`${pop[2]} turns ${pop[0].toFixed(0)} deg in 1/120 at t=${pop[1].toFixed(2)}`);
  return out;
}
export const weaponOf = (n) => Object.keys(LEN).find((k) => n.startsWith(k + '_') || n.startsWith(`abuse_${k}_`));
if (process.argv[1]?.endsWith('checkClips.mjs')) {
  let n = 0, bad = 0;
  for (const [name, c] of Object.entries(CLIPS)) {
    if (process.argv[2] && !name.startsWith(process.argv[2])) continue;
    n++;
    const list = isPair(c) ? [...faults(name, c.attacker, weaponOf(name)), ...faults(name, c.victim, null, true).map((f) => 'victim ' + f)] : faults(name, c, weaponOf(name));
    if (list.length) { bad++; console.log(name + ': ' + list.join('; ')); }
  }
  console.log(`${n} clips, ${bad} with faults`);
}
