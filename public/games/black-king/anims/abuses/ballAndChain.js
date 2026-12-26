// abuses/ballAndChain.js: weight jokes. A tent peg, a plus-one, and a good look at the sky.
import { KITS } from '../weapons/kits.js';
import { curve } from '../choreo.js';
import { choreo, victim, pair, on, toVictim, FLAT, FLAIL, LIMP, PINNED } from './stage.js';
const K = KITS.ballAndChain, D = Math.PI / 180;
const track = (list, n = 90) => { const c = [1, 2, 3].map((i) => curve(list.map((p) => [p[0], p[i]]))), a = list[0][0], b = list[list.length - 1][0]; return Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return { t, ball: c.map((f) => f(t)) }; }); };

// 1. Tent Peg: three blows, and it is a little shorter after each.
const v1 = victim(2.8, [[0.1, { head: -20, lean: 0 }], [0.25, { head: -30 }], [0.285, { ...PINNED, head: 10, hy: 0.9, Y: -0.42, lean: 0 }], [0.33, { side: 6 }], [0.4, { side: -4 }], [0.51, { Y: -0.42 }], [0.535, { Y: -0.84, side: 0 }], [0.6, { side: 5 }], [0.77, { Y: -0.84, side: 0, head: -20 }], [0.795, { Y: -1.24, head: 10 }], [0.9, { limp: 14 }]], { sinks: true });
const lift = { az: 0, el: 96, ext: 0.5, wz: 0, we: 20, lean: -26, hy: 0.95, yaw: 0, feet: 'square' }, drop = { az: 0, el: -14, ext: 0.48, wz: 0, we: 10, lean: 34, hy: 0.68, feet: 'deepL' };
const a1 = choreo(K, 2.8, [[0.1, { az: -80, el: -30, ext: 0.44, wz: -20, we: 0, lean: 20, hy: 0.68, yaw: -20 }], [0.2, lift], [0.28, drop], [0.35, { ...drop, hy: 0.74 }], [0.46, lift], [0.53, { ...drop, hy: 0.6 }], [0.6, { ...drop, hy: 0.7 }], [0.72, { ...lift, hy: 1.2, feet: 'tuck' }], [0.79, { ...drop, hy: 0.5, lean: 48, feet: 'wide' }], [0.9, { ...drop, hy: 0.7, lean: 14 }]],
  { samples: 64, balls: track([[0.02, -0.6, 0.6, 0.8], [0.12, -0.8, 1.8, -1.4], [0.21, 0, 4, 0.2], [0.285, 0, 1.46, 1.1], [0.36, 0, 1.5, 1.1], [0.47, 0, 4.2, 0.4], [0.535, 0, 1.06, 1.1], [0.61, 0, 1.1, 1.1], [0.73, 0, 5, 0.6], [0.795, 0, 0.68, 1.1], [0.96, 0, 0.66, 1.1]]) });

// 2. Plus One: chained to the ball, taken for a spin, and sent wherever the ball is going.
const ang = (t) => 1080 * Math.pow(Math.max(0, Math.min(1, (t - 0.34) / 0.42)), 1.5);
const orbit = (t) => { const a = ang(t) * D, r = 1.1 + 1.1 * Math.min(1, Math.max(0, (t - 0.34) / 0.16)); return [Math.sin(a) * r, 1.15 + 0.35 * Math.min(1, Math.max(0, (t - 0.36) / 0.2)), Math.cos(a) * r]; };
const v2 = victim(2.6, [[0.12, { lean: 0 }], [0.22, { ...PINNED, hy: 0.88 }], [0.34, { turn: 0, flip: 0, lean: 6 }], [0.42, { flip: -50, feet: 'hang' }], ...Array.from({ length: 13 }, (_, i) => { const t = 0.44 + i * 0.0265; return [t, { turn: ang(t), flip: -84 }]; }), [0.79, { turn: 1080, flip: -84, Z: 4, Y: 0.6 }], [0.9, { Z: 14, Y: 1.8, flip: -300, ...FLAIL }], [0.98, { ...FLAT, Z: 20, flip: -448 }]],
  { ride: { bone: 'foot.L', at: (t) => toVictim(orbit(t)), from: 0.4, to: 0.76, soft: 0.04 }, prop: { id: 'chain', from: 0.2, to: 0.98 } });
const a2 = choreo(K, 2.6, [[0.08, { az: -100, el: 10, ext: 0.46, wz: -20, we: 0, lean: 0 }], [0.16, { az: 20, el: 6, ext: 0.52, wz: 0, lean: 10, feet: 'lungeL' }], [0.3, { az: -10, el: 0, ext: 0.4, lean: -10, feet: 'wide', yaw: 0 }], [0.36, { az: 0, el: 6, ext: 0.52, wz: 0, we: 0, lean: -18, hy: 0.76, turn: 0 }],
  ...Array.from({ length: 13 }, (_, i) => { const t = 0.38 + i * 0.0315; return [t, { turn: ang(t), feet: i % 2 ? 'crossL' : 'crossR' }]; }), [0.79, { turn: 1080, az: 10, el: 20, ext: 0.54, lean: 14, hz: 0.1, feet: 'deepL' }], [0.9, { az: 20, el: 30, lean: -4, head: -8, hz: 0, feet: 'square' }]],
{ samples: 80, balls: () => [...Array.from({ length: 19 }, (_, i) => { const u = i / 18, a = u * 720 * D, r = 1.3 - 0.95 * u; return { t: 0.1 + u * 0.22, ball: [Math.sin(a) * r, 1.3 - 0.4 * u, 1.1 + Math.cos(a) * r] }; }), ...Array.from({ length: 41 }, (_, i) => { const t = 0.34 + i * 0.0105; return { t, ball: orbit(t) }; }), { t: 0.8, ball: [0, 1.9, 4.6] }, { t: 0.84, ball: [0, 2.2, 7] }, { t: 0.93, ball: [0, 0.3, 6.4] }] });

// 3. Look Up: she throws the ball away, tidies herself, moves it one step to the left, and points.
const v3 = victim(3, [[0.1, { lean: 0 }], [0.2, { head: 0, headYaw: 30 }], [0.34, { headYaw: 0, limp: 14 }], [0.42, { X: 0, lean: 10 }], [0.5, { X: 0.3, Z: 1.15, lean: 0, hy: 0.9, feet: 'together' }], [0.62, { head: 0, limp: 0 }], [0.7, { head: -60, lean: -10 }], [0.755, { az: -20, el: 70, az2: 20, el2: 70 }], [0.775, { ...FLAT, X: 0.3, Z: 1.5, Y: -0.78, ...LIMP }], [0.8, { feet: [[0.3, 0.3, 0.5], [-0.3, 0.3, 0.5]] }], [0.9, { feet: FLAT.feet }]]);
const a3 = choreo({ ...K, mode: 'one', guard: { ...K.guard, az2: 50, el2: -50, ext2: 0.4 } }, 3, [[0.08, { az: -60, el: -60, ext: 0.46, lean: 26, hy: 0.6, yaw: 0, feet: 'wide' }], [0.15, { az: 0, el: 92, ext: 0.52, we: 0, wz: 0, lean: -16, hy: 1.0, feet: 'hang' }], [0.24, { az: -50, el: -40, ext: 0.4, lean: 0, hy: 0.86, side: 0, feet: 'square', az2: 30, el2: -20, ext2: 0.34 }],
  [0.3, { az2: 10, el2: -26 }], [0.34, { az2: 30, el2: -18 }], [0.42, { az2: 0, el2: 6, ext2: 0.56, lean: 12, feet: 'lungeL' }], [0.5, { az2: 24, el2: 6, side: -8 }], [0.58, { az2: 40, el2: -20, ext2: 0.36, lean: -6, side: 0, feet: 'readyR' }], [0.66, { az2: 20, el2: 78, ext2: 0.54, head: 0, side: 6 }], [0.76, { az2: 20, el2: 80 }], [0.79, { hy: 0.8, az2: 60, el2: 0, lean: -10 }], [0.9, { az2: 70, el2: -40, ext2: 0.3, side: 8, hy: 0.88 }]],
{ samples: 72, grab: [{ part: 'hand.L', at: on(() => v3, 'chest', [0.12, 0.06, -0.14]), from: 0.42, to: 0.5, soft: 0.04 }],
  balls: track([[0.02, -0.6, 0.4, 0.8], [0.09, -0.5, 0.5, -0.5], [0.16, 0, 4.2, 0.6], [0.24, 0.2, 7.2, 1.2], [0.7, 0.3, 7.3, 1.2], [0.775, 0.3, 0.52, 1.2], [0.81, 0.3, 0.72, 1.2], [0.84, 0.3, 0.52, 1.2], [0.98, 0.3, 0.52, 1.2]]) });

export const ABUSES_BALL_AND_CHAIN = { abuse_ballAndChain_1: pair(2.8, [0.285, 0.535, 0.795], a1, v1), abuse_ballAndChain_2: pair(2.6, [0.3, 0.55, 0.78], a2, v2), abuse_ballAndChain_3: pair(3, [0.775], a3, v3) };
