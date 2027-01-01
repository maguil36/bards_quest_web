// choreo.js: turns short choreography into full clips. A move is a list of keys [t, { field: value }]. Every field is its
// own smooth curve through the keys that name it, so nothing stops dead between keys. The body is then built around the
// weapon: the hips turn first, the chest follows, the weapon trails the hands and its edge leads the cut, the free arm
// balances, and the feet step. Pure math, no three import. t 0.35..0.5 is contact for attacks (render/clipMath.js).
//
// Directions: az = degrees to her left (0 ahead, 180 behind), el = degrees up (over 90 passes over her head).
// Fields: az el ext      the weapon hand: direction from the chest and reach in metres
//         wz we          the weapon's own direction, added to az and el (wrist cock)
//         az2 el2 ext2 wz2 we2   the other hand (dual), or the free hand when given
//         yaw lean side  chest: extra turn, forward bend, sideways bend.   hx hy hz: hips (hy is a height)
//         turn flip roll whole-body rotation about her vertical, side and front axis (degrees)
//         elbow: raises the right elbow (an archer's draw).   cant cant2: extra twist of the weapon about its own axis
//         px py pz: moves the whole finished body (metres), after turn, flip and roll
//         head headYaw   head pitch and turn.   grip: hand spacing on a two-handed weapon.   feet: a stance name
// grab: [{ part: 'hand.R' | 'hand.L' | 'foot.R' | 'foot.L', at: (t) => point, from, to }] holds a hand or foot on a point.
// ride: { bone, at: (t) => point, from, to } carries the whole body so that bone stays on the point. Both ease in and out.
// opts.ahead: [from, to] (a two-handed weapon): its edge leads the cut, and from..to she turns it over until it looks ahead of her,
// ready for the next one. It starts that way. Both hands turn with it, and nothing flips.
// A clip may have `tip`: [[t, az, height, radius], ...], the path of a whip's tip or the ball.
import { solve, qVec } from './author.js';
import { REST_OFFSET, REST_DIR } from './bones.js';
import { fkKey } from './fk.js';
import { add, scl, dot, crs, len, nrm } from './vec.js';
import { eulerToQuat, quatToEuler, qMul, qFromTo } from '../render/clipMath.js';

const D = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const dir = (az, el) => [Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), Math.cos(az * D) * Math.cos(el * D)];

// Ankle positions [left, right].
const STANCES = {
  ready: [[0.15, 0.07, 0.17], [-0.17, 0.07, -0.17]],
  readyR: [[0.17, 0.07, -0.17], [-0.15, 0.07, 0.17]],
  square: [[0.17, 0.07, 0], [-0.17, 0.07, 0]],
  together: [[0.08, 0.07, 0.03], [-0.08, 0.07, 0]],
  wide: [[0.4, 0.07, 0.08], [-0.4, 0.07, -0.08]],
  lungeL: [[0.15, 0.07, 0.52], [-0.2, 0.07, -0.42]],
  lungeR: [[0.2, 0.07, -0.42], [-0.15, 0.07, 0.52]],
  deepL: [[0.17, 0.07, 0.66], [-0.22, 0.07, -0.56]],
  deepR: [[0.22, 0.07, -0.56], [-0.17, 0.07, 0.66]],
  crossL: [[-0.12, 0.07, 0.22], [-0.05, 0.07, -0.2]],
  crossR: [[0.05, 0.07, -0.2], [0.12, 0.07, 0.22]],
  stompR: [[0.12, 0.07, -0.1], [-0.12, 0.55, 0.42]],
  kickR: [[0.1, 0.07, -0.12], [-0.05, 1.0, 0.8]],
  kickL: [[0.05, 1.0, 0.8], [-0.1, 0.07, -0.12]],
  kickHigh: [[0.1, 0.07, -0.08], [-0.05, 1.55, 0.6]],
  dropkick: [[0.12, 1.02, 0.82], [-0.1, 0.98, 0.84]],
  tuck: [[0.13, 0.62, 0.3], [-0.14, 0.5, 0.12]],
  ball: [[0.12, 0.78, 0.36], [-0.12, 0.76, 0.34]],
  dive: [[0.1, 0.35, -0.4], [-0.12, 0.6, -0.3]],
  split: [[0.12, 0.55, 0.5], [-0.12, 0.55, -0.45]],
  hang: [[0.12, 0.2, -0.08], [-0.13, 0.32, 0.1]],
  kneelR: [[0.16, 0.07, 0.34], [-0.16, 0.1, -0.46]],
};

// n + 1 samples of f over t = 0..1, as [{ t, ball }]: a ball's path of a swing or a spin.
export const ring = (n, f) => Array.from({ length: n + 1 }, (_, i) => ({ t: i / n, ball: f(i / n) }));
// A ball path through points [t, x, y, z], smoothly, sampled n + 1 times, as { path }.
export const ballPath = (pts, n) => {
  const c = [1, 2, 3].map((i) => curve(pts.map((p) => [p[0], p[i]]))), t0 = pts[0][0], t1 = pts[pts.length - 1][0];
  return { path: Array.from({ length: n + 1 }, (_, i) => { const t = t0 + ((t1 - t0) * i) / n; return { t, ball: c.map((f) => f(t)) }; }) };
};

// Monotone cubic (PCHIP) through [[t, v], ...]: smooth, and never swings past a key on its own.
export function curve(keys) {
  const n = keys.length;
  if (n === 1) return () => keys[0][1];
  const h = [], s = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h.push(keys[i + 1][0] - keys[i][0] || 1e-6); s.push((keys[i + 1][1] - keys[i][1]) / h[i]); }
  for (let i = 1; i < n - 1; i++) {
    if (s[i - 1] * s[i] > 0) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / s[i - 1] + b / s[i]); }
  }
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const u = (t - keys[i][0]) / h[i], u2 = u * u, u3 = u2 * u;
    return keys[i][1] * (2 * u3 - 3 * u2 + 1) + m[i] * h[i] * (u3 - 2 * u2 + u) + keys[i + 1][1] * (3 * u2 - 2 * u3) + m[i + 1] * h[i] * (u3 - u2);
  };
}

const NUM = ['az', 'el', 'ext', 'wz', 'we', 'az2', 'el2', 'ext2', 'wz2', 'we2', 'yaw', 'lean', 'side', 'hx', 'hy', 'hz', 'turn', 'flip', 'roll', 'head', 'headYaw', 'grip', 'limp', 'elbow', 'cant', 'cant2', 'px', 'py', 'pz'];
export const BASE = { az: -25, el: -15, ext: 0.42, wz: 0, we: 0, yaw: 0, lean: 4, side: 0, hx: 0, hy: 0.86, hz: 0, turn: 0, flip: 0, roll: 0, head: 0, headYaw: 0, grip: 0.3, wz2: 0, we2: 0, limp: 0, elbow: 0, cant: 0, cant2: 0, px: 0, py: 0, pz: 0, feet: 'ready' };

const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
// How far the chest turns after the hand, for any azimuth, also when the hand goes all the way round.
const swayOf = (az) => 48 * (Math.sin(az * D) - 0.25 * Math.sin(2 * az * D));

// A step cycle: each foot rolls back along the floor for `duty` of the cycle, then swings through with a kick and a knee.
export function gait({ stride = 0.42, duty = 0.38, kick = 0.4, knee = 0.32, width = 0.09, bias = 0 }) {
  const loop = (ks) => curve([-1, 0, 1].flatMap((n) => ks.map((k) => [k[0] + n, k[1]])));
  const z = loop([[0, stride], [duty, -stride], [duty + (1 - duty) * 0.55, stride * 0.25], [duty + (1 - duty) * 0.85, stride * 1.08]]);
  const y = loop([[0, 0.07], [duty * 0.75, 0.075], [duty + (1 - duty) * 0.22, 0.07 + kick], [duty + (1 - duty) * 0.62, 0.07 + knee], [duty + (1 - duty) * 0.9, 0.14]]);
  return (t, side) => { const u = (((t + (side ? 0.5 : 0)) % 1) + 1) % 1; return [side ? -width : width, y(u), z(u) + bias]; };
}

// Where the feet are at t: they swing between stances with a lift, and stay planted otherwise.
function footAt(keys, t, side) {
  let a = keys[0], b = null;
  for (const k of keys) { if (k[0] <= t) a = k; else { b = k; break; } }
  const at = (k) => (typeof k[1] === 'string' ? STANCES[k[1]] : k[1])[side];
  const A = at(a);
  if (!b) return A.slice();
  const B = at(b);
  const u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), e = u * u * (3 - 2 * u);
  const far = Math.hypot(B[0] - A[0], B[2] - A[2]);
  return [A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e + Math.min(0.12, far * 0.25) * Math.sin(Math.PI * u), A[2] + (B[2] - A[2]) * e];
}

// kit: { mode: 'one' | 'two' | 'dual' | 'free', guard: {fields}, lag, edge: 'cut' | 'up' }. guard is the resting pose the
// clip returns to. opts: { from: fields at t = 0 (default the guard), end: fields at t = 1, loop, tip, times }
// The keys are worked out on first use: there are hundreds of clips. The compiled form comes from the clip worker (render/clipStore.js).
export function choreo(kit, duration, keys, opts = {}) {
  let made = null;
  const clip = { duration, loop: !!opts.loop, balls: null, get keys() { return made || (made = build(kit, keys, opts)); } };
  if (opts.tip) clip.balls = tipTrack(opts.tip);
  if (opts.taut) clip.taut = true;
  if (opts.empty !== undefined) clip.empty = opts.empty;   // from this time on the tube has no rocket on it
  if (opts.balls) { if (typeof opts.balls === 'function') { let b = null; Object.defineProperty(clip, 'balls', { get: () => b || (b = opts.balls()) }); } else clip.balls = opts.balls; }
  if (opts.nock) clip.nock = opts.nock;
  if (opts.speed) clip.speed = opts.speed;   // ground speed (m/s) a walk or run cycle is made for
  return clip;
}

function build(kit, keys, opts) {
  const guard = { ...BASE, ...kit.guard };
  const all = [[0, { ...guard, ...(opts.from || {}) }], ...keys.filter((k) => k[0] > 0 && k[0] < 1), [1, opts.loop ? { ...guard, ...(opts.from || {}), ...(opts.end || {}) } : { ...guard, ...(opts.end || {}) }]];
  // A whole turn or flip ends where it started, so t = 1 keeps the last full value instead of unwinding.
  for (const f of opts.loop ? [] : ['turn', 'flip', 'roll']) {
    const last = [...keys].reverse().find((k) => k[1][f] !== undefined);
    if (last && !(opts.end && opts.end[f] !== undefined)) all[all.length - 1][1][f] = Math.round(last[1][f] / 360) * 360 + (guard[f] || 0);
  }
  const C = {};
  for (const f of NUM) {
    const list = all.filter((k) => k[1][f] !== undefined).map((k) => [k[0], k[1][f]]);
    if (list.length) C[f] = curve(list);
  }
  const feet = all.filter((k) => k[1].feet).map((k) => [k[0], k[1].feet]);
  const lag = opts.lag ?? kit.lag ?? 0.025;
  const val = (f, t) => {
    if (!C[f]) return undefined;
    if (!opts.loop) return C[f](clamp(t, 0, 1));
    return C[f](((t % 1) + 1) % 1);
  };
  const axis = (t, two) => {
    const s = two ? '2' : '';
    return dir(val('az' + s, t - lag) + (val('wz' + s, t) || 0), val('el' + s, t - lag) + (val('we' + s, t) || 0));
  };
  const times = opts.times || sampleTimes(opts.loop, opts.samples);
  const twist = { R: null, L: null };
  let edge = null;
  // The elbow keeps to the side it was on: its bend direction may turn only so far between two samples.
  const bend = { R: null, L: null };
  const steadyElbow = (n, sh, wrist, hint) => {
    const u = nrm([wrist[0] - sh[0], wrist[1] - sh[1], wrist[2] - sh[2]]);
    const flat = (v) => { const d = dot(v, u); return [v[0] - u[0] * d, v[1] - u[1] * d, v[2] - u[2] * d]; };
    let want = flat(hint);
    const weight = len(want) / len(hint);   // small when the arm points along the hint, which is where elbows flip
    want = nrm(want);
    if (bend[n]) {
      const old = nrm(flat(bend[n]));
      const a = Math.acos(clamp(dot(old, want), -1, 1)) / D, k = Math.min(1, (4 + 30 * weight) / Math.max(a, 1e-3));
      const mix = [old[0] + (want[0] - old[0]) * k, old[1] + (want[1] - old[1]) * k, old[2] + (want[2] - old[2]) * k];
      want = len(flat(mix)) > 1e-3 ? nrm(flat(mix)) : old;
    }
    bend[n] = want;
    return add(sh, want);
  };
  const out = [];
  // A loop is run twice and only the second round is kept, so its end meets its start.
  const run = opts.loop ? [...times.slice(0, -1).map((t) => [t, false]), ...times.map((t) => [t, true])] : times.map((t) => [t, true]);
  for (const [t, keep] of run) {
    const g = (f) => val(f, t);
    const yawNow = swayOf(val('az', t + 0.02)) * (kit.follow ?? 1) + g('yaw');
    const hipYaw = swayOf(val('az', t + 0.05)) * (kit.follow ?? 1) * 0.5 + (val('yaw', t + 0.03)) * 0.5;
    const lean = g('lean'), side = g('side'), limp = g('limp');
    const fL = opts.gait ? opts.gait(t, 0) : footAt(feet, t, 0), fR = opts.gait ? opts.gait(t, 1) : footAt(feet, t, 1);
    const grounded = Math.min(fL[1], fR[1]) < 0.15;
    const hips = [g('hx') + (fL[0] + fR[0]) * 0.35, g('hy'), g('hz') + (grounded ? (fL[2] + fR[2]) * 0.4 : 0)];
    const torso = {
      hips: [lean * 0.3, hipYaw, side * 0.3], spine: [lean * 0.65 + 2, (hipYaw + yawNow) / 2, side * 0.65], chest: [lean + 3, yawNow, side],
      neck: [lean * 0.5 + g('head') * 0.5, yawNow * 0.45 + g('headYaw') * 0.5, side * 0.5], head: [lean * 0.25 - 3 + g('head'), yawNow * 0.15 + g('headYaw'), side * 0.2 + limp],
    };
    const E = (a) => eulerToQuat(a[0], a[1], a[2]);
    const pSpine = add(hips, qVec(E(torso.hips), REST_OFFSET.spine));
    const pChest = add(pSpine, qVec(E(torso.spine), REST_OFFSET.chest));
    const mid = add(pChest, qVec(E(torso.chest), [0, 0.08, 0]));
    // The hands stay where arms can reach: never through the head, never folded behind the back.
    const place = (az, el, ext) => add(mid, scl(dir(yawNow + clamp(wrap(az - yawNow), -140, 140), clamp(el, -85, 105)), ext));
    const hands = {}, dirs = {};
    // A long weapon skims the floor instead of going through it.
    const lift = (d, from) => {
      if (!kit.len || from[1] + d[1] * kit.len >= 0.04) return d;
      const y = Math.max(-1, (0.04 - from[1]) / kit.len), h = Math.hypot(d[0], d[2]) || 1, r = Math.sqrt(Math.max(0, 1 - y * y));
      return [(d[0] / h) * r, y, (d[2] / h) * r];
    };
    // opts.ahead: the edge as a direction in space, carried from one sample to the next.
    const setEdge = (d) => {
      const n = axis(t + 0.012, false), l = axis(t - 0.012, false), vel = [n[0] - l[0], n[1] - l[1], n[2] - l[2]];
      const on = (w) => { const q = add(w, scl(d, -dot(w, d))); return len(q) > 1e-3 ? nrm(q) : null; };
      const front = on([0, 0, 1]) || on([0, 1, 0]), was = (edge && on(edge)) || front, go = len(vel) < 0.03 ? null : on(vel);
      const lead = edge = go ? on(add(scl(was, 0.65), scl(go, 0.35))) || go : was;
      const [from, to] = opts.ahead, u = clamp((t - from) / (to - from), 0, 1), s = u * u * (3 - 2 * u);
      let now = lead;
      if (s > 0) {
        // Always round the same way: the two are about half a turn apart after a cut.
        const a = Math.atan2(dot(crs(lead, front), d), dot(lead, front)), turn = (a < -0.5 ? a + 2 * Math.PI : a) * s;
        now = add(scl(lead, Math.cos(turn)), scl(crs(d, lead), Math.sin(turn)));
      }
      for (const name of ['hand.R', 'hand.L']) dirs[name] = [d[0], d[1], d[2], twistTo(name, d, now) ?? 0];
    };
    const setDir = (name, d, two) => {
      const tw = kit.edge === 'up' ? upTwist(name, d) : cutTwist(name, d, axis(t + 0.012, two), axis(t - 0.012, two));
      const sd = name === 'hand.R' ? 'R' : 'L';
      let a = tw;
      if (a === null) a = twist[sd] ?? upTwist(name, d);
      if (twist[sd] !== null) { while (a - twist[sd] > 180) a -= 360; while (a - twist[sd] < -180) a += 360; if (kit.edge !== 'up') a = twist[sd] + (a - twist[sd]) * 0.6; }
      twist[sd] = a;
      dirs[name] = [d[0], d[1], d[2], a + (g(two ? 'cant2' : 'cant') || 0)];
    };
    const c = place(g('az'), g('el'), g('ext'));
    const spun = opts.free || Math.abs(wrap(g('flip'))) > 25 || Math.abs(wrap(g('roll'))) > 25;
    const d1 = spun ? axis(t, false) : lift(axis(t, false), c);
    const free = () => {
      if (C.az2) return place(g('az2'), g('el2') ?? -20, g('ext2') ?? 0.4);
      return add(mid, scl(dir(clamp(70 - yawNow * 0.5, 30, 130), -28 + lean * 0.4), 0.4));
    };
    if (kit.mode === 'two') {
      const s = g('grip');
      hands['hand.R'] = add(c, scl(d1, -s / 2));
      hands['hand.L'] = add(c, scl(d1, s / 2));
      if (opts.ahead) setEdge(d1);
      else { setDir('hand.R', d1, false); dirs['hand.L'] = dirs['hand.R'].slice(0, 3); }
    } else {
      hands['hand.R'] = c;
      setDir('hand.R', d1, false);
      hands['hand.L'] = free();
      if (kit.mode === 'dual') setDir('hand.L', spun ? axis(t, true) : lift(axis(t, true), hands['hand.L']), true);
    }
    const yq = eulerToQuat(0, yawNow, 0), hq = eulerToQuat(0, hipYaw * 0.8, 0);
    const poles = {};
    for (const [n, x] of [['L', 1], ['R', -1]]) {
      const sh = add(pChest, qVec(E(torso.chest), [0.2 * x, 0.1, 0]));
      // A wrist passing right by the shoulder folds the arm shut and whips the elbow round, so it goes past in front.
      const w = hands[`hand.${n}`], near = 0.26 - Math.hypot(w[0] - sh[0], w[1] - sh[1], w[2] - sh[2]);
      if (near > 0) hands[`hand.${n}`] = add(w, qVec(yq, [0.35 * x * near, 0, near * 1.2]));
      poles[`foreArm.${n}`] = steadyElbow(n, sh, hands[`hand.${n}`], qVec(yq, [0.45 * x, -0.55 + (n === 'R' ? g('elbow') : 0), -0.55]));
      poles[`shin.${n}`] = add(add(hips, [0.1 * x, 0, 0]), qVec(hq, [0.28 * x, -0.05, 1]));
    }
    // Whole-body rotation about the hips, and the place the hips end up in.
    const turn = g('turn'), flip = g('flip'), roll = g('roll');
    const whole = turn || flip || roll ? qMul(eulerToQuat(0, turn, 0), qMul(eulerToQuat(flip, 0, 0), eulerToQuat(0, 0, roll))) : null;
    const h0 = turn ? qVec(eulerToQuat(0, turn, 0), [hips[0], 0, hips[2]]) : hips;
    const end = [h0[0] + g('px'), hips[1] + g('py'), h0[2] + g('pz')];
    for (const G of opts.grab || []) {
      const w = window01(t, G);
      if (!w) continue;
      const p = G.at(t);   // back out of the rotation, so the hand is on the point once the body has turned
      let d = [p[0] - end[0], p[1] - end[1], p[2] - end[2]];
      if (whole) d = qVec([-whole[0], -whole[1], -whole[2], whole[3]], d);
      const to = add(hips, d), cur = G.part.startsWith('hand') ? hands[G.part] : G.part === 'foot.L' ? fL : fR;
      const mix = [0, 1, 2].map((i) => cur[i] + (to[i] - cur[i]) * w);
      if (G.part.startsWith('hand')) hands[G.part] = mix;
      else for (let i = 0; i < 3; i++) cur[i] = mix[i];
    }
    // Flat on the floor with the toes a little out; the toes drop as the foot leaves it.
    const footDir = (y, x) => {
      const k = clamp((y - 0.09) / 0.2, 0, 1), a = (hipYaw * 0.5 + x * 14) * D * (1 - k);
      return nrm([Math.sin(a), -0.66 * k, Math.cos(a)]);
    };
    dirs['foot.L'] = footDir(fL[1], 1);
    dirs['foot.R'] = footDir(fR[1], -1);
    const r = solve({ hips, torso, hands, feet: { 'foot.L': fL, 'foot.R': fR }, dirs, poles });
    // Every other bone is stored relative to its parent, so only the hips need the rotation.
    if (whole) r.pose.hips = quatToEuler(qMul(whole, eulerToQuat(...r.pose.hips)));
    r.hips = [end[0], end[1] - REST_OFFSET.hips[1], end[2]];
    const R = opts.ride, rw = R ? window01(t, R) : 0;
    if (rw) {
      const at = fkKey(r).P[R.bone], to = R.at(t);
      r.hips = r.hips.map((v, i) => v + (to[i] - at[i]) * rw);
    }
    if (keep) out.push({ t, ease: 'linear', hips: r.hips, pose: r.pose });
  }
  calm(out);
  if (opts.loop) out[out.length - 1] = { ...out[0], t: 1 };   // the end of a loop is its start
  return out;
}

// Where a limb would whip round in a single sample (an elbow or knee passing its dead point), spreads the turn out.
const LIMBS = ['upperArm.L', 'upperArm.R', 'foreArm.L', 'foreArm.R', 'thigh.L', 'thigh.R', 'shin.L', 'shin.R'];
const SNAP = Math.cos((55 * D) / 2);   // a turn of more than this between two samples
function calm(out) {
  // The hand keeps its direction (and so the weapon does) while the arm above it is smoothed.
  const chain = (k, side) => [['upperArm', 'foreArm', 'hand'], ['thigh', 'shin', 'foot']].map((c) => c.map((n) => eulerToQuat(...k.pose[`${n}.${side}`])).reduce(qMul));
  const before = out.map((k) => ['L', 'R'].map((side) => chain(k, side)));
  let touched = false;
  const far = (a, b) => Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]) < SNAP;
  for (const b of LIMBS) {
    const q = out.map((k) => eulerToQuat(...k.pose[b]));
    let any = false;
    for (let pass = 0; pass < 6; pass++) {
      let hit = false;
      const old = q.slice();
      for (let i = 1; i < q.length - 1; i++) {
        if (!far(old[i - 1], old[i]) && !far(old[i], old[i + 1])) continue;
        const m = [0, 0, 0, 0];
        for (const [p, w] of [[old[i - 1], 1], [old[i], 2], [old[i + 1], 1]]) {
          const s = dot4(p, old[i]) < 0 ? -w : w;
          for (let c = 0; c < 4; c++) m[c] += p[c] * s;
        }
        const l = Math.hypot(...m) || 1;
        q[i] = m.map((x) => x / l);
        hit = any = true;
      }
      if (!hit) break;
    }
    if (any) { touched = true; out.forEach((k, i) => { k.pose[b] = quatToEuler(q[i]); }); }
  }
  if (!touched) return;
  out.forEach((k, i) => ['L', 'R'].forEach((side, s) => [['upperArm', 'foreArm', 'hand'], ['thigh', 'shin', 'foot']].forEach(([a, b, end], c) => {
    const p = qMul(eulerToQuat(...k.pose[`${a}.${side}`]), eulerToQuat(...k.pose[`${b}.${side}`]));
    k.pose[`${end}.${side}`] = quatToEuler(qMul([-p[0], -p[1], -p[2], p[3]], before[i][s][c]));
  })));
}
const dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];

// 0 outside [from, to], 1 inside, with a soft edge of `soft` on each side.
function window01(t, { from = 0, to = 1, soft = 0.05 }) {
  const e = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  return Math.min(from <= 0 ? 1 : e((t - from) / soft + 1), to >= 1 ? 1 : e((to - t) / soft + 1));
}

function sampleTimes(loop, n) {
  if (loop) { const m = n || 24; return Array.from({ length: m + 1 }, (_, i) => i / m); }
  const m = n || 40;
  return Array.from({ length: m + 1 }, (_, i) => i / m);
}

function tipTrack(keys) {
  const az = curve(keys.map((k) => [k[0], k[1]])), y = curve(keys.map((k) => [k[0], k[2]])), r = curve(keys.map((k) => [k[0], k[3]]));
  const t0 = keys[0][0], t1 = keys[keys.length - 1][0], n = Math.max(8, Math.round((t1 - t0) * 48));
  const ts = new Set(keys.map((k) => k[0]));
  for (let i = 0; i <= n; i++) ts.add(t0 + ((t1 - t0) * i) / n);
  const list = [...ts].sort((a, b) => a - b).filter((t, i, l) => i === 0 || t - l[i - 1] > 1e-6);
  return list.map((t) => ({ t, ball: [Math.sin(az(t) * D) * r(t), y(t), Math.cos(az(t) * D) * r(t)] }));
}

// The twist that turns the weapon's +Y side (axe edge, bow limb) toward `want`.
function twistTo(name, d, want) {
  const y = qVec(qFromTo(REST_DIR[name], d), [0, 1, 0]);
  const w = add(want, scl(d, -dot(want, d)));
  if (len(w) < 1e-4) return null;
  return Math.atan2(dot(crs(y, w), d), dot(y, w)) / D;
}
const upTwist = (name, d) => twistTo(name, d, [0, 1, 0]) ?? 0;
function cutTwist(name, d, next, prev) {
  const vel = [next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]];
  return len(vel) < 0.03 ? null : twistTo(name, d, vel);
}
