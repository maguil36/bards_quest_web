// stage.js: shared parts of the paired Abuse clips. Alexis stands at the origin facing +Z. The victim stands GAP metres in
// front of her, facing her. Victim keys take X Y Z in HER space (metres; Y is height above its normal stance, Z is how far
// from her), so both halves are written on one stage. toVictim / toHer change space; S is a pawn's size next to hers.
import { choreo as cycle, BASE, curve } from '../choreo.js';
import { pointAt } from '../fk.js';
import { ABUSES } from '../../data/abuses.js';

const GAP = 1.1;
const S = 0.94;
export const toVictim = (p) => [-p[0] / S, p[1] / S, (GAP - p[2]) / S];
export const toHer = (p) => [-p[0] * S, p[1] * S, GAP - p[2] * S];

// A beaten pawn: sagging, arms hanging.
const VICTIM = { mode: 'dual', lag: 0, follow: 0, guard: { az: -52, el: -64, ext: 0.46, az2: 52, el2: -64, ext2: 0.46, lean: 14, head: 10, hy: 0.82, feet: 'ready' } };
export const LIMP = { az: -80, el: -50, az2: 80, el2: -50, ext: 0.5, ext2: 0.5 };
export const FLAIL = { az: -60, el: 60, az2: 60, el2: 50, ext: 0.52, ext2: 0.52 };
export const PINNED = { az: -20, el: -82, az2: 20, el2: -82, ext: 0.46, ext2: 0.46, feet: 'together' };   // arms tied to the body
export const CHOKE = { az: -10, el: 44, ext: 0.26, az2: 10, el2: 44, ext2: 0.26 };                        // both hands at the throat
// Flat on its back, head away from her. And face down, head toward her.
export const FLAT = { flip: -88, Y: -0.72, hy: 0.9, lean: 0, head: 0, side: 0, roll: 0, feet: [[0.2, 0.06, 0.02], [-0.2, 0.06, 0.04]], az: -84, el: -10, az2: 84, el2: -10, ext: 0.5, ext2: 0.5 };
export const PRONE = { ...FLAT, flip: 88, Y: -0.72, el: 20, el2: 20 };
export const HANDS_KNEES = { flip: 82, Y: -0.4, hy: 0.9, lean: 0, head: -30, feet: [[0.14, 0.47, 0.4], [-0.14, 0.47, 0.4]], az: -18, el: 2, ext: 0.52, az2: 18, el2: 2, ext2: 0.52 };
export const CURL = { feet: 'ball', lean: 54, head: 30, hy: 0.9, Y: -0.56, az: -14, el: -30, ext: 0.4, az2: 14, el2: -30, ext2: 0.4 };

// Upright on its knees. Sitting on the floor with its legs out.
export const KNEEL = { hy: 0.5, lean: 4, head: 0, side: 0, flip: 0, roll: 0, Y: 0, feet: [[0.16, 0.09, -0.4], [-0.16, 0.09, -0.4]] };
export const SIT = { hy: 0.17, lean: -6, head: 0, side: 0, flip: 0, roll: 0, Y: 0, feet: [[0.17, 0.08, 0.74], [-0.17, 0.08, 0.74]] };

const place = (f) => {
  const { X, Y, Z, ...rest } = f;
  if (X !== undefined) rest.px = -X / S;
  if (Y !== undefined) rest.py = Y / S;
  if (Z !== undefined) rest.pz = (GAP - Z) / S;
  return rest;
};
// Every key is a whole pose: what it does not mention stays as it was, so a fall or a drop starts when it is meant to.
function hold(keys, guard) {
  const now = { ...BASE, ...guard };
  const all = new Set(keys.flatMap(([, k]) => Object.keys(k)));
  for (const f of all) if (now[f] === undefined) now[f] = 0;
  return keys.map(([t, k]) => {
    Object.assign(now, k);
    const out = {};
    for (const f of all) out[f] = now[f];
    return [t, out];
  });
}
export const choreo = (kit, duration, keys, opts) => cycle(kit, duration, hold(keys, kit.guard), opts);

// The victim's half. The last key is held to the end.
export function victim(duration, keys, opts = {}) {
  const ks = hold(keys.map(([t, f]) => [t, place(f)]), VICTIM.guard);
  const end = {};
  for (const [, f] of ks) Object.assign(end, f);
  const c = cycle(VICTIM, duration, ks, { end, samples: 48, ...opts, ...(opts.from ? { from: place(opts.from) } : {}) });
  if (opts.prop) c.prop = opts.prop;
  if (opts.sinks) c.sinks = true;
  return c;
}
// Points for grab and ride. of(clip, bone): a point on the victim, in her space. from her weapon or hand: hers(clip, what).
export const on = (vic, bone, off = [0, 0, 0]) => (t) => { const p = toHer(pointAt(vic(), bone, t)); return [p[0] + off[0], p[1] + off[1], p[2] + off[2]]; };
export const hers = (att, what, off = [0, 0, 0]) => (t) => { const p = pointAt(att(), what, t); return toVictim([p[0] + off[0], p[1] + off[1], p[2] + off[2]]); };
// A rope or ball track that follows a point: tie(fn, t0, t1).
export const tie = (fn, t0, t1, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const t = t0 + ((t1 - t0) * i) / n; return { t, ball: fn(t) }; });
// A track through [t, x, y, z] points, straight between them (used for the quick casts before and after a tie).
// A rope or ball path through the keys [t, x, y, z], smoothly, and give it to rope.pts.
export const track = (list, n = 110) => (rope) => { const c = [1, 2, 3].map((i) => curve(list.map((p) => [p[0], p[i]]))), a = list[0][0], b = list[list.length - 1][0]; return rope.pts(Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [t, ...c.map((f) => f(t))]; })); };
export const pts = (list) => list.map(([t, x, y, z]) => ({ t, ball: [x, y, z] }));

export const pair = (duration, hits, attacker, victimClip) => ({ duration, attacker, victim: victimClip, offset: [0, 0, GAP], hits });

// One Abuse, written in seconds. The length, the hits and the loop come from data/abuses.js.
// her / it: keys [seconds, pose] of Alexis and the victim (order does not matter). grab, ride, prop: as in choreo.js, with
// from / to / soft in seconds. balls: (rope) => [...]: the whip's end or the ball, from rope.pts and rope.tie.
// The pose of both at the start of the loop must be the pose at its end: `again(keys, loop)` copies it.
export function scene(weapon, n, kit, make) {
  const D = ABUSES[weapon][n - 1], u = D.duration, S = {};
  const sort = (keys) => keys.map(([t, k]) => [t / u, k]).sort((a, b) => a[0] - b[0]);
  const span = (g) => ({ ...g, from: g.from / u, to: g.to / u, soft: (g.soft ?? 0.12) / u });
  const rope = { pts: (list) => pts(list.map(([t, ...p]) => [t / u, ...p])), tie: (fn, t0, t1, m) => tie(fn, t0 / u, t1 / u, m) };
  const d = make(S, D);
  S.it = victim(u, sort(d.it), { samples: Math.round(u * 24), ...(d.ride ? { ride: span(d.ride) } : {}), ...(d.prop ? { prop: [].concat(d.prop).map((p) => ({ ...p, from: p.from / u, to: p.to / u })) } : {}), ...(d.sinks ? { sinks: true } : {}) });
  S.her = choreo(kit, u, sort(d.her), {
    samples: Math.round(u * 26), taut: !!d.balls && weapon === 'whip', ...(d.grab ? { grab: d.grab.map(span) } : {}), ...(d.herRide ? { ride: span(d.herRide) } : {}),
    ...(d.balls ? { balls: () => d.balls(rope) } : {}), ...(d.nock ? { nock: d.nock.map(([a, b, bare]) => [a / u, b / u, !!bare]) } : {}), ...(d.empty !== undefined ? { empty: d.empty / u } : {})
  });
  return pair(u, D.hits.map((t) => t / u), S.her, S.it);
}
