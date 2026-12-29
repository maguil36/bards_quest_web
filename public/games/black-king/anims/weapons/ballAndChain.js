// ballAndChain.js: every ball and chain clip. The ball is the dancer; she only leads. `_charge` clips are the wind-up spins
// (loops, played faster as the charge fills). A move's own clip is the release, with the ball's path in `tip` or `balls`.
import { choreo, curve } from '../choreo.js';
import { KITS } from './kits.js';
const K = KITS.ballAndChain;
const D = Math.PI / 180;
const b = (keys, tip, opts = {}) => choreo(K, 1, keys, { ...(Array.isArray(tip[0]) ? { tip } : { balls: tip.path }), ...opts });
// A ball path through points [t, x, y, z], smoothly.
const path = (pts) => {
  const c = [1, 2, 3].map((i) => curve(pts.map((p) => [p[0], p[i]]))), t0 = pts[0][0], t1 = pts[pts.length - 1][0], n = 90;
  return { path: Array.from({ length: n + 1 }, (_, i) => { const t = t0 + ((t1 - t0) * i) / n; return { t, ball: c.map((f) => f(t)) }; }) };
};
const ring = (n, f) => ({ path: Array.from({ length: n + 1 }, (_, i) => ({ t: i / n, ball: f(i / n) })) });

// Wind-up 1: overhead, a wide flat circle. Her hips go round the other way.
const C1 = choreo(K, 0.8, [
  [0.25, { wz: 90, hx: -0.07, hz: 0, side: 8, lean: 4 }], [0.5, { wz: 180, hx: 0, hz: 0.07, side: 0, lean: -4 }], [0.75, { wz: 270, hx: 0.07, hz: 0, side: -8, lean: 4 }]],
{ loop: true, from: { az: 0, el: 74, ext: 0.44, wz: 0, we: -62, lean: 10, side: 0, hx: 0, hz: -0.07, hy: 0.8, yaw: 0, feet: 'wide' }, end: { wz: 360 },
  balls: ring(36, (u) => [Math.sin(u * 360 * D) * 1.9, 2.15 + 0.14 * Math.sin(u * 720 * D), Math.cos(u * 360 * D) * 1.9]).path });
// Wind-up 2: a big wheel at her right side, knees pumping with it.
const C2 = choreo(K, 0.7, [
  [0.25, { we: 90, hy: 0.86, lean: 0, el: -4 }], [0.5, { we: 180, hy: 0.8, lean: 6, el: -16 }], [0.75, { we: 270, hy: 0.7, lean: 16, el: -30 }]],
{ loop: true, from: { az: -64, el: -18, ext: 0.44, wz: 64, we: 0, lean: 10, hy: 0.78, yaw: -30, feet: 'lungeL' }, end: { we: 360 }, free: true,
  balls: ring(36, (u) => [-0.55, 1.62 + 1.32 * Math.sin(u * 360 * D), 1.32 * Math.cos(u * 360 * D)]).path });
// Wind-up 3: in the air she turns with the ball, arms straight out.
const C3 = choreo(K, 0.7, [
  [0.25, { turn: 90 }], [0.5, { turn: 180, roll: -8, feet: 'hang' }], [0.75, { turn: 270 }]],
{ loop: true, from: { az: 0, el: 0, ext: 0.48, wz: 0, we: -6, lean: -16, hy: 1.0, yaw: 0, roll: 8, turn: 0, feet: 'tuck' }, end: { turn: 360, roll: 8 }, free: true,
  balls: ring(36, (u) => [Math.sin(u * 360 * D) * 2.0, 1.05, Math.cos(u * 360 * D) * 2.0]).path });

// Drop: one long step, and the ball comes over the top.
const L1 = b([
  [0.2, { az: -20, el: 88, ext: 0.44, wz: 0, we: 40, lean: -14, hy: 0.86, yaw: -10, feet: 'together' }], [0.35, { az: -10, el: 92, we: 30, lean: -20, hy: 0.88, feet: 'stompR' }],
  [0.49, { az: 0, el: 2, ext: 0.52, wz: 0, we: 0, lean: 26, hy: 0.7, feet: 'lungeR' }], [0.6, { el: -10, lean: 32, hz: 0.12, hy: 0.66 }],
  [0.76, { az: -20, el: -10, ext: 0.3, lean: -8, hz: -0.08, hy: 0.7, feet: 'deepR' }]],
path([[0, -1.2, 2.2, 0.8], [0.16, -0.4, 2.6, -1.9], [0.35, 0, 3.4, 0.2], [0.44, 0, 2.6, 3.6], [0.5, 0, 1.0, 6], [0.56, 0, 0.34, 6], [0.7, 0, 0.34, 5.2]]), { from: { az: 0, el: 74, ext: 0.44, we: -62, feet: 'wide' } });
// Wrecking ball: the hammer throw. She goes round once with it, low, and lets it run out.
const L2 = b([
  [0.18, { az: -60, el: -20, ext: 0.48, wz: -20, we: 0, lean: -10, hy: 0.7, turn: -60, feet: 'wide' }], [0.35, { az: -20, el: -10, ext: 0.52, wz: 0, lean: -18, turn: -230, hy: 0.76, feet: 'crossL' }],
  [0.49, { az: 0, el: 6, ext: 0.54, lean: -6, turn: -352, hy: 0.78, feet: 'deepL' }], [0.62, { az: 30, el: 16, wz: 10, lean: 18, hz: 0.14, turn: -360 }],
  [0.8, { az: 20, el: -20, ext: 0.34, lean: -10, hz: -0.1, hy: 0.7, feet: 'deepR' }]],
[[0, 90, 2.0, 1.9], [0.2, -40, 0.9, 2.2], [0.35, -230, 1.0, 2.6], [0.44, -322, 1.2, 4.4], [0.5, -360, 1.2, 6], [0.57, -372, 0.9, 5.8], [0.72, -380, 0.34, 5]], { from: { az: 0, el: 74, ext: 0.44, we: -62, feet: 'wide' } });
// Demolition: a run-up of two spins, both feet off the floor, and the throw drags her down onto a knee.
const L3 = b([
  [0.14, { az: -40, el: 10, ext: 0.5, wz: 0, we: 0, lean: -16, hy: 0.72, turn: -130, feet: 'crossL' }], [0.28, { turn: -460, hy: 0.86, el: 20, feet: 'crossR' }],
  [0.38, { az: -10, el: 60, turn: -640, hy: 1.18, lean: -20, feet: 'split' }],
  [0.5, { az: 0, el: -6, ext: 0.54, turn: -720, hy: 0.66, lean: 40, feet: 'deepR' }], [0.62, { el: -30, hy: 0.5, hz: 0.16, lean: 50, feet: 'kneelR' }],
  [0.8, { el: -40, ext: 0.46, hy: 0.5, lean: 44, feet: 'kneelR' }]],
[[0, 90, 2.0, 1.9], [0.14, -110, 1.4, 2.4], [0.28, -440, 1.8, 2.8], [0.38, -620, 3.6, 3.0], [0.45, -705, 3.0, 5], [0.5, -720, 1.1, 6.5], [0.55, -720, 0.34, 6.6], [0.8, -720, 0.34, 6]], { from: { az: 0, el: 74, ext: 0.44, we: -62, feet: 'wide' } });
// Underarm: the wheel lets go at the bottom and the ball climbs.
const rise = (flip) => b([
  [0.2, { az: -70, el: 20, ext: 0.46, wz: 60, we: 60, lean: -4, hy: 0.84, yaw: -30, feet: 'ready' }], [0.35, { az: -100, el: -40, ext: 0.48, wz: 60, we: -30, lean: 22, hy: 0.62, feet: 'deepL' }],
  [0.49, { az: -10, el: 10, ext: 0.54, wz: 0, we: 10, lean: 4, hy: 0.88, yaw: 0, feet: 'lungeL' }],
  [0.62, { az: 0, el: 88, ext: 0.52, we: 10, lean: -24, hy: flip ? 1.35 : 0.98, feet: flip ? 'ball' : 'square', flip: flip ? -110 : 0 }],
  [0.74, { hy: flip ? 1.3 : 0.92 }], [0.84, { az: 0, el: 60, lean: -10, hy: 0.86, flip: flip ? -360 : 0, feet: 'wide' }]],
path([[0, -0.55, 1.6, 1.3], [0.16, -0.5, 2.9, -0.4], [0.3, -0.45, 1.0, -1.7], [0.38, -0.3, 0.4, 0.4], [0.45, -0.1, 0.5, 3.4], [0.5, 0, 1.1, 5], [0.58, 0, 4.4, 4.2], [0.7, 0, 5.2, 2]]), { from: { az: -64, el: -18, ext: 0.44, wz: 64, we: 0, yaw: -30, feet: 'lungeL' } });
// Anchor: straight up, a breath, straight down.
const H2 = b([
  [0.2, { az: 0, el: 70, ext: 0.5, wz: 0, we: 20, lean: -20, hy: 0.98, yaw: 0, feet: 'together' }], [0.35, { el: 98, we: 0, lean: -26, hy: 1.02, feet: 'hang' }],
  [0.49, { el: -30, ext: 0.5, we: 0, lean: 44, hy: 0.58, feet: 'wide' }], [0.6, { el: -50, lean: 50, hy: 0.5 }], [0.82, { lean: 40, hy: 0.54 }]],
path([[0, -0.55, 1.6, 1.3], [0.14, -0.2, 3, 1.2], [0.3, 0, 5.8, 1.6], [0.4, 0, 5.2, 3.6], [0.5, 0, 0.36, 5], [0.56, 0, 0.5, 5], [0.62, 0, 0.34, 5], [0.8, 0, 0.34, 4.9]]), { from: { az: -64, el: -18, ext: 0.44, wz: 64, we: 0, yaw: -30, feet: 'lungeL' } });
// Tent Peg: three short ones on the same spot, the last one off both feet. The active part is t 0.35..0.5.
const LIFT = { az: 0, el: 92, ext: 0.5, wz: 0, we: 10, lean: -20, hy: 0.94, yaw: 0, feet: 'square' }, DROP = { az: 0, el: -20, ext: 0.52, wz: 0, we: 0, lean: 40, hy: 0.62, feet: 'wide' };
const H3 = b([
  [0.2, { ...LIFT, feet: 'together' }], [0.3, LIFT], [0.352, DROP], [0.375, { ...LIFT, el: 80 }], [0.402, DROP], [0.424, { ...LIFT, hy: 1.2, feet: 'ball' }], [0.452, { ...DROP, hy: 0.5, lean: 52 }], [0.6, { ...DROP, hy: 0.52, lean: 48 }], [0.8, { ...DROP, el: -10, hy: 0.74, lean: 10 }]],
path([[0, -0.55, 1.6, 1.3], [0.16, 0, 4.4, 2.6], [0.29, 0, 5.2, 4], [0.352, 0, 1.3, 5], [0.377, 0, 3.6, 4.6], [0.402, 0, 0.9, 5], [0.428, 0, 5, 4.4], [0.453, 0, 0.36, 5], [0.5, 0, 0.36, 5], [0.8, 0, 0.34, 4.8]]), { from: { az: -64, el: -18, ext: 0.44, wz: 64, we: 0, yaw: -30, feet: 'lungeL' }, samples: 130, lag: 0.004 });
// Pendulum: she hangs her whole weight on the chain and pulls the sky down.
const D1 = b([
  [0.18, { az: 0, el: 84, ext: 0.54, wz: 0, we: 0, lean: -10, hy: 1.12, yaw: 0, feet: 'hang' }], [0.35, { el: 98, lean: -30, hy: 1.3, feet: 'split' }],
  [0.49, { el: -40, ext: 0.44, lean: 50, hy: 0.52, feet: 'kneelR' }], [0.62, { el: -56, lean: 56, hy: 0.46 }], [0.84, { lean: 46, hy: 0.5, feet: 'kneelR' }]],
path([[0, -0.55, 1.6, 1.3], [0.16, 0, 4.6, 3.4], [0.33, 0, 6.6, 4], [0.42, 0, 5, 5], [0.5, 0, 0.36, 5.5], [0.58, 0, 0.7, 5.6], [0.66, 0, 0.34, 5.5], [0.8, 0, 0.34, 5.3]]), { from: { az: -64, el: -18, ext: 0.44, wz: 64, we: 0, yaw: -30, feet: 'lungeL' } });
const AIR = { hy: 1.0, feet: 'tuck' };
const A1 = b([
  [0.2, { az: 0, el: 0, ext: 0.5, wz: 0, we: 0, lean: -16, turn: -150, feet: 'split' }], [0.36, { turn: -290, roll: 14, feet: 'hang' }],
  [0.5, { az: 0, el: 4, ext: 0.54, turn: -360, roll: 0, lean: 16, feet: 'split' }], [0.7, { az: 20, el: -20, ext: 0.4, lean: 20, feet: 'tuck' }]],
[[0, 0, 1.05, 2.0], [0.2, -150, 1.1, 2.4], [0.36, -290, 1.1, 3.4], [0.5, -360, 0.9, 5.5], [0.6, -372, 0.5, 5], [0.72, -380, 0.3, 3.6]], { from: AIR, end: AIR });
// Meteor: she climbs over the ball and rides it down.
const AS = b([
  [0.18, { az: 0, el: 60, ext: 0.4, wz: 0, we: 20, lean: 10, hy: 1.2, feet: 'ball' }], [0.35, { el: 30, we: -40, lean: 40, hy: 1.5, flip: 0, feet: 'dive' }],
  [0.5, { az: 0, el: -50, ext: 0.4, we: -10, lean: 40, hy: 0.66, feet: 'wide' }], [0.64, { hy: 0.5, lean: 48 }], [0.84, { hy: 0.56, lean: 36, feet: 'wide' }]],
path([[0, 0, 1.05, 2], [0.18, 0, 2.9, 0.6], [0.35, 0, 2.6, 1.6], [0.5, 0, 0.32, 2.4], [0.57, 0, 0.5, 2.4], [0.64, 0, 0.32, 2.4], [0.8, 0, 0.32, 2.4]]), { from: AIR });

// Swing By: the ball goes out ahead of her, low, and she is pulled after it on straight arms, stretched out behind it; then it comes round.
const TRAIL = [[0.12, 0.7, -0.9], [-0.12, 0.6, -0.8]];   // legs trailing behind, off the floor
const AD = b([
  [0.14, { az: 0, el: -10, ext: 0.56, lean: -10, hy: 1.1, feet: 'tuck' }], [0.3, { lean: 50, hy: 1.14, feet: TRAIL }],
  [0.45, { az: 0, el: -4, ext: 0.58, lean: 72, hy: 1.2, feet: TRAIL }], [0.62, { lean: 40, hy: 1.02, feet: 'tuck' }], [0.8, { el: 10, lean: 18, hy: 0.98 }]],
path([[0, 0, 1.0, 0.8], [0.2, -0.6, 0.5, 1.6], [0.32, 0, 0.4, 2.6], [0.45, 0, 1.0, 3.8], [0.5, 0, 1.0, 4.0], [0.6, 1.2, 1.4, 2.2], [0.8, 0.6, 1.0, 0.6], [1, 0, 1.0, 0.8]]), { from: AIR, end: AIR });
// Short Leash: the charge swings the ball low round her on a short chain; the move throws it flat ahead and hauls it home, sitting back.
const PC = choreo(K, 0.7, [
  [0.25, { wz: 90, lean: 4 }], [0.5, { wz: 180, lean: 8 }], [0.75, { wz: 270, lean: 4 }]],
{ loop: true, from: { az: 0, el: -24, ext: 0.42, wz: 0, we: 0, lean: 4, hy: 0.8, feet: 'wide' }, end: { wz: 360 },
  balls: ring(36, (u) => [Math.sin(u * 360 * D) * 1.0, 0.6, Math.cos(u * 360 * D) * 1.0]).path });
const P1 = b([
  [0.14, { az: -20, el: 10, ext: 0.42, wz: -20, lean: -10, hy: 0.8, feet: 'wide' }], [0.3, { az: 10, el: -10, ext: 0.44, lean: 6, hy: 0.76, feet: 'lungeL' }],
  [0.36, { az: 0, el: -4, ext: 0.58, wz: 0, lean: 14, hy: 0.84 }], [0.44, { az: 0, el: -4, ext: 0.58, lean: 14, hy: 0.84 }],
  [0.56, { az: 0, el: -8, ext: 0.56, lean: -30, hy: 0.6, feet: 'wide' }], [0.7, { az: -10, el: -6, ext: 0.4, lean: -30, hy: 0.6 }],
  [0.8, { az: -20, el: -20, ext: 0.36, lean: -10, hy: 0.8, feet: 'wide' }]],
path([[0, 0, 0.6, 0.8], [0.14, 0, 0.5, -0.9], [0.3, 0, 0.8, -1.0], [0.36, 0, 0.9, 1.2], [0.44, 0, 0.9, 6.5], [0.5, 0, 0.9, 7.5], [0.56, 0, 0.9, 7.2], [0.7, 0, 0.6, 2.5], [0.8, 0, 0.34, 0.9], [1, 0, 0.34, 0.8]]), { from: { az: 0, el: -24, ext: 0.42, wz: 0, lean: 4, hy: 0.8, feet: 'wide' } });
// Gutter Ball: a bowler's release. The ball swings back, one long low lunge and it rolls the length of the lane; then she yanks it home.
const X1 = b([
  [0.08, { az: 40, el: -20, ext: 0.44, lean: 4, hy: 0.8, feet: 'lungeR' }], [0.15, { az: 120, el: -12, ext: 0.5, lean: -6, hy: 0.76, feet: 'lungeL' }],
  [0.22, { az: 170, el: -10, ext: 0.56, lean: -10, hy: 0.7, feet: 'lungeR' }],
  [0.35, { az: -20, el: -70, ext: 0.56, lean: 40, hy: 0.6, feet: 'deepL' }], [0.5, { az: -30, el: -54, ext: 0.58, lean: 48, hy: 0.6, feet: 'deepL' }],
  [0.66, { az: 0, el: 60, ext: 0.52, lean: 10, hy: 0.8, feet: [[0.12, 0.07, 0], [-0.1, 0.6, -0.3]] }], [0.8, { az: 0, el: 80, ext: 0.5, lean: -4, hy: 0.9, feet: [[0.12, 0.07, 0], [-0.1, 0.6, -0.3]] }],
  [0.9, { az: -10, el: -20, ext: 0.4, lean: 4, hy: 0.84, feet: 'wide' }]],
path([[0, 0, 0.9, 0.6], [0.22, 0, 0.6, -2.0], [0.35, 0, 0.34, 1.6], [0.5, 0, 0.34, 9], [0.7, 0, 0.34, 6], [0.9, 0, 0.9, 1.0], [1, 0, 0.9, 0.9]]));

export const BALL_AND_CHAIN_CLIPS = { ballAndChain_AD: AD, ballAndChain_P1: P1, ballAndChain_P1_charge: PC, ballAndChain_X1: X1, ballAndChain_L1: L1, ballAndChain_L2: L2, ballAndChain_L3: L3, ballAndChain_H1: rise(false), ballAndChain_H2: H2, ballAndChain_H3: H3, ballAndChain_D1: D1, ballAndChain_LA: rise(true), ballAndChain_A1: A1, ballAndChain_AS: AS,
  ballAndChain_charge: C1, ballAndChain_H1_charge: C2, ballAndChain_H2_charge: C2, ballAndChain_H3_charge: C2, ballAndChain_D1_charge: C2, ballAndChain_LA_charge: C2, ballAndChain_A1_charge: C3, ballAndChain_AS_charge: C3 };
