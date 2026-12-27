// running.js: how she runs with each weapon in hand. Two stages: the run (an ordinary run: upright, bent arms swinging,
// moderate knees) and the sprint (`ninja` in the code: a track sprinter: thigh up to level, heel to the seat, a full push off the
// toes, big arm swings). A sprint starts with `drive`: low and pushing, like out of the blocks (render/poser.js). Over half Rage
// (`fierce*`) the run is already driven like a sprint, and the sprint stays leaned in.
//
// The legs are written as joint angles from real running, not as foot positions: `swing` keys are [share of the swing, thigh
// degrees forward, knee bend, ankle (toes down +)]. On the ground the ball of the foot goes straight back at one speed and the
// knee follows from that. The left foot lands at t = 0, the right one at 0.5: the right side is the left side half a cycle later.
import { solve, qVec } from '../author.js';
import { curve } from '../choreo.js';
import { REST_DIR, REST_OFFSET } from '../bones.js';
import { eulerToQuat, qFromTo } from '../../render/clipMath.js';

const D = Math.PI / 180, L1 = 0.45, L2 = 0.43, BALL = 0.13, ANKLE = 0.07;   // thigh, shin, ankle to ball of the foot, ankle height
const { sin, cos, hypot } = Math;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mirror = (v) => [-v[0], v[1], v[2]];
const wave = (t, peak) => cos((t - peak) * 360 * D);   // 1 at `peak`, -1 half a cycle later
const round = (keys) => curve([-1, 0, 1].flatMap((n) => keys.map(([t, v]) => [t + n, v])));   // a closed curve
const reach = (k) => Math.sqrt(L1 * L1 + L2 * L2 + 2 * L1 * L2 * cos(k * D));   // hip to ankle with the knee bent k degrees

const JOG = [[0.18, -15, 52, 36], [0.36, 8, 88, 28], [0.5, 27, 94, 14], [0.66, 44, 74, 0], [0.8, 43, 42, -4], [0.92, 33, 21, -4]];
const DRIVEN = [[0.16, -16, 58, 36], [0.33, 9, 106, 26], [0.48, 38, 112, 4], [0.63, 61, 92, -2], [0.76, 60, 58, -6], [0.9, 42, 27, -4]];
const TRACK = [[0.14, -19, 60, 38], [0.3, 6, 120, 26], [0.45, 40, 130, 8], [0.61, 71, 104, -2], [0.72, 73, 78, -8], [0.84, 57, 42, -8], [0.94, 38, 24, 0]];
const PISTON = [[0.16, -22, 50, 30], [0.34, 14, 92, 14], [0.5, 52, 104, 2], [0.64, 80, 98, -4], [0.76, 78, 80, -8], [0.9, 50, 58, 0]];

// duty: share of the cycle a foot is down. land: the ball of the foot ahead of the hip when it lands. off: how far the toes
// point down as it leaves. hips: height on landing, over the foot, on leaving, in the air. pelvis, chest: how far they turn
// against each other. arm: [middle, swing] of the upper arm (degrees forward), elbow: [bend, more bend in front].
const STYLE = {
  run: { dur: 0.53, speed: 7.5, duty: 0.23, land: 0.35, flat: 0, off: 52, hips: [0.915, 0.89, 0.92, 0.94], lean: 6, chin: 5, pelvis: 7, chest: 16, roll: 5, swing: JOG, arm: [-16, 30], elbow: [90, 8], out: 0.34 },
  fierceRun: { dur: 0.47, speed: 7.5, duty: 0.23, land: 0.33, flat: 6, off: 58, hips: [0.9, 0.87, 0.905, 0.93], lean: 16, chin: 8, pelvis: 10, chest: 22, roll: 6, swing: DRIVEN, arm: [-14, 44], elbow: [92, 10], out: 0.42 },
  ninja: { dur: 0.42, speed: 14.25, duty: 0.17, land: 0.35, flat: 14, off: 64, hips: [0.93, 0.905, 0.925, 0.965], lean: 11, chin: 4, pelvis: 10, chest: 17, roll: 5, swing: TRACK, arm: [-13, 52], elbow: [94, 14], out: 0.34 },
  fierceNinja: { dur: 0.39, speed: 14.25, duty: 0.17, land: 0.29, flat: 16, off: 68, hips: [0.895, 0.87, 0.89, 0.925], lean: 22, chin: 12, pelvis: 12, chest: 21, roll: 6, swing: TRACK, arm: [-12, 58], elbow: [94, 16], out: 0.42 },
  drive: { dur: 0.4, speed: 13, duty: 0.22, land: 0.14, flat: 22, off: 70, hips: [0.83, 0.8, 0.815, 0.85], lean: 38, chin: 14, pelvis: 12, chest: 20, roll: 5, swing: PISTON, arm: [-14, 62], elbow: [92, 16], out: 0.4 }
};

// The body and the left leg of a style, as functions of t.
function stride(s) {
  const mid = (s.duty + 0.5) / 2;
  const height = round([[0, s.hips[0]], [s.duty * 0.45, s.hips[1]], [s.duty, s.hips[2]], [mid, s.hips[3]], [0.5, s.hips[0]], [0.5 + s.duty * 0.45, s.hips[1]], [0.5 + s.duty, s.hips[2]], [0.5 + mid, s.hips[3]]]);
  const pelvisYaw = (t) => -s.pelvis * wave(t, 0.9), tilt = (t) => s.roll * wave(t, 0.13);
  const hipsAt = (t) => [0.02 * wave(t, 0.13), height(t), 0];
  const hipsTurn = (t) => [s.lean * 0.55, pelvisYaw(t), tilt(t)];
  const joint = (t) => add(hipsAt(t), qVec(eulerToQuat(...hipsTurn(t)), REST_OFFSET['thigh.L']));
  const ankleOver = (z, a) => [z - BALL * cos(a * D) + ANKLE * sin(a * D), BALL * sin(a * D) + ANKLE * cos(a * D)];   // [z, y] with the ball of the foot on the floor at z
  // It leaves the floor when the leg is nearly straight.
  const j1 = joint(s.duty), low = ankleOver(0, s.off), dy = j1[1] - low[1];
  const leave = j1[2] - Math.sqrt(reach(14) ** 2 - dy * dy) - low[0];
  const press = curve([[0, s.flat], [s.duty * 0.35, s.flat * 0.4], [s.duty * 0.6, s.flat * 0.4 + 8], [s.duty, s.off]]);
  const ground = (u) => ankleOver(s.land + ((leave - s.land) * u) / s.duty, press(u));
  const bend = (u) => {   // joint angles for a foot on the floor
    const j = joint(u), [z, y] = ground(u), dz = z - j[2], down = j[1] - y, d = Math.min(reach(6), hypot(dz, down));
    const k = Math.acos((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2));
    return [(Math.atan2(dz, down) + Math.asin((L2 * sin(k)) / d)) / D, k / D, press(u)];
  };
  const at = [0, 0.25, 0.5, 0.75, 1].map((k) => [k * s.duty, ...bend(k * s.duty)]);
  for (const [f, thigh, knee, ankle] of s.swing) at.push([s.duty + f * (1 - s.duty), thigh, knee, ankle - (thigh - knee)]);
  const [thigh, knee, toe] = [1, 2, 3].map((i) => round(at.map((k) => [k[0], k[i]])));
  const leg = (t) => {
    const u = ((t % 1) + 1) % 1, j = joint(u), down = u <= s.duty, [a, k, p] = down ? bend(u) : [thigh(u), knee(u), toe(u)];
    const kn = [j[0] * 0.95, j[1] - L1 * cos(a * D), j[2] + L1 * sin(a * D)];
    const foot = [0.065, kn[1] - L2 * cos((a - k) * D), kn[2] + L2 * sin((a - k) * D)];
    return { foot, knee: add(kn, [0.02, 0.1 * sin(a * D), 0.1 * cos(a * D)]), dir: [0.09 * cos(p * D), -sin(p * D), cos(p * D)] };
  };
  return { hipsAt, hipsTurn, leg, travel: s.land - leave };
}

// How each weapon is carried. `arm` scales her arm swing on that side: [share, middle, bend, out]. `aim`: where the weapon points,
// from [degrees up, degrees out, how far it follows the forearm]. pin: a hand held to her shoulder. slide: how far up the shaft
// she holds it (metres). `sprint` changes what differs in the sprint.
const CARRY = {
  whip: { aim: [-24, 172, 0.2] },
  polearm: { arm: [0.3, -8, 42, 0.3], aim: [3, 4, 0.05], slide: 1.15, sprint: { arm: [0.42, -10, 62, 0.32] } },
  dualKnife: { aim: [-38, 6, 1], aim2: [-38, 6, 1] },
  rpg: { pin: [-0.2, 0.06, 0.24], aim: [8, 2, 0], sprint: { pin: null, arm: [0.42, -10, 58, 0.36], aim: [4, 3, 0.08], slide: 0.08 } },
  bow: { arm2: [0.55, -14, 66, 0.34], aim2: [-50, 90, 0], along: true },
  ballAndChain: { pin: [-0.18, 0.12, 0.2], aim: [20, 170, 0], ball: (u) => [-0.22 + 0.1 * sin(u * 360 * D), 0.95 + 0.07 * cos(u * 720 * D), -0.56],
    sprint: { pin: null, arm: [0.8, -18, 80, 0.34], aim: [2, 176, 0.1], ball: (u) => [-0.42 + 0.16 * sin(u * 360 * D), 1.1 + 0.12 * sin(u * 720 * D), -2.5] } },
  axe: { arm: [0.6, -14, 66, 0.34], aim: [4, 6, 0.12], slide: 0.56, edge: 180, sprint: { arm: [0.78, -13, 78, 0.32] } }
};
const N = 28;

// One arm in the plane it swings in. swing: -1 (behind) to 1 (in front). Returns the wrist, the elbow and the forearm's angle.
function pump(style, chest, turn, swing, own) {
  const [share, middle, bend, out] = own || [1, style.arm[0], style.elbow[0], style.out];
  const a = middle + style.arm[1] * share * swing, e = bend + style.elbow[1] * share * swing, f = a + e;
  const flat = (v) => { const l = hypot(...v); return v.map((x) => x / l); };
  const up = flat([out + 0.1 * Math.max(0, -swing), -cos(a * D), sin(a * D)]);
  const fore = flat([out * 0.35 - 0.5 * share * Math.max(0, 0.3 + swing * 0.7), -cos(f * D), sin(f * D)]);   // the fist comes in toward the middle in front
  const sh = [0.2, 0.1, 0], el = add(sh, up.map((x) => x * 0.28)), wr = add(el, fore.map((x) => x * 0.25));
  return { sh, el, wr, angle: f };
}

function clipOf(id, name) {
  const s = STYLE[name], sprint = name !== 'run' && name !== 'fierceRun', c = { ...CARRY[id], ...(sprint ? CARRY[id].sprint : null) };
  const body = stride(s);
  const key = (t) => {
    const hips = body.hipsAt(t), ht = body.hipsTurn(t), chestYaw = s.chest * wave(t, 0.93), roll = ht[2];
    const torso = { hips: ht, spine: [s.lean * 0.95, (ht[1] + chestYaw) / 2, -roll * 0.2], chest: [s.lean + 2, chestYaw, -roll * 0.6], neck: [s.lean * 0.9, chestYaw * 0.8, 0], head: [s.lean * 0.25 - s.chin, 0, 0] };
    const pChest = add(add(hips, qVec(eulerToQuat(...ht), REST_OFFSET.spine)), qVec(eulerToQuat(...torso.spine), REST_OFFSET.chest)), qc = eulerToQuat(...torso.chest);
    const world = (v) => add(pChest, qVec(qc, v));
    const l = body.leg(t), r = body.leg(t + 0.5);
    const swing = -wave(t, 0.95);   // the left arm: behind as the left foot lands
    const left = pump(s, qc, 0, swing, c.arm2), right = pump(s, qc, 0, -swing, c.arm);
    for (const k of ['sh', 'el', 'wr']) right[k] = mirror(right[k]);
    if (c.pin) { right.wr = add(c.pin, [0, 0.012 * wave(t, 0.1) + 0.012 * wave(t, 0.6), 0]); right.el = [-0.34, -0.12, 0.2]; }
    const aim = (a, arm, x) => {
      const e = (a[0] + a[2] * (arm.angle - 90)) * D, o = a[1] * D;
      return [x * sin(o) * cos(e), sin(e), cos(o) * cos(e)];
    };
    const dirs = { 'foot.L': l.dir, 'foot.R': mirror(r.dir) };
    const hold = (n, d, twist) => { dirs[n] = [...d, twist]; };
    const upright = (n, d, extra = 0) => {   // the weapon's own +Y side up, then turned `extra` degrees
      const y = qVec(qFromTo(REST_DIR[n], d), [0, 1, 0]), k = d[1], w = [-d[0] * k, 1 - d[1] * k, -d[2] * k];
      const x = [y[1] * w[2] - y[2] * w[1], y[2] * w[0] - y[0] * w[2], y[0] * w[1] - y[1] * w[0]];
      return Math.atan2(x[0] * d[0] + x[1] * d[1] + x[2] * d[2], y[0] * w[0] + y[1] * w[1] + y[2] * w[2]) / D + extra;
    };
    if (c.aim) { const d = aim(c.aim, right, -1); hold('hand.R', d, upright('hand.R', d, c.edge || 0)); }
    if (c.aim2) { const d = aim(c.aim2, left, 1); hold('hand.L', d, upright('hand.L', d, c.along ? 90 : 0)); }
    const p = solve({ hips, torso, dirs, hands: { 'hand.L': world(left.wr), 'hand.R': world(right.wr) }, feet: { 'foot.L': l.foot, 'foot.R': mirror(r.foot) },
      poles: { 'foreArm.L': world(left.el), 'foreArm.R': world(right.el), 'shin.L': l.knee, 'shin.R': mirror(r.knee) } });
    return { t, ease: 'linear', hips: p.hips, pose: p.pose };
  };
  let made = null;
  const clip = { duration: s.dur, loop: true, speed: s.speed, stride: true, get keys() { if (!made) { made = Array.from({ length: N }, (_, i) => key(i / N)); made.push({ ...made[0], t: 1 }); } return made; } };
  if (c.slide) clip.slide = c.slide;
  if (c.ball) clip.balls = Array.from({ length: 17 }, (_, i) => ({ t: i / 16, ball: c.ball(i / 16) }));
  return clip;
}

export const RUN_CLIPS = {};
for (const id of Object.keys(CARRY)) for (const name of Object.keys(STYLE)) RUN_CLIPS[`${id}_${name}`] = clipOf(id, name);
// For checks: metres the foot travels on the floor, against the metres she covers in that time.
export const footTravel = (name) => ({ foot: stride(STYLE[name]).travel, ground: STYLE[name].speed * STYLE[name].duty * STYLE[name].dur });
