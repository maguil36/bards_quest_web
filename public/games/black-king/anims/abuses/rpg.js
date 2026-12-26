// abuses/rpg.js: rude things to do with a rocket launcher. A lift-off, a present, and a round of golf.
import { KITS } from '../weapons/kits.js';
import { choreo, victim, pair, on, hers, FLAT, FLAIL, LIMP, CURL } from './stage.js';
const K = KITS.rpg;
const BAT = { mode: 'two', len: 0.95, edge: 'up', lag: 0.03, guard: { ...K.guard, az: -40, el: 10, ext: 0.36, wz: -30, we: 40, grip: 0.24 } };

// 1. Lift-off: hoisted on the end of the tube, a moment to think about it, and gone. It comes back.
const v1 = victim(2.6, [[0.12, { lean: 16 }], [0.2, { ...FLAIL, hy: 0.86, feet: 'hang', lean: 20 }], [0.34, { feet: 'split', lean: 10 }], [0.4, { ...LIMP, head: 30, feet: 'hang' }], [0.455, { Y: 1.4, Z: 1.3, flip: 0 }], [0.56, { Y: 7, Z: 2, flip: -500, ...FLAIL }], [0.7, { Y: 8.4, Z: 2.2, flip: -760 }], [0.79, { Y: 6.4, Z: 2.2, flip: -960 }], [0.88, { ...FLAT, flip: -1168, Z: 2.2 }], [0.91, { Y: -0.5 }], [0.95, { Y: -0.72 }]],
  { ride: { bone: 'chest', at: hers(() => a1, { hand: 'R', along: 0.95 }), from: 0.17, to: 0.45, soft: 0.03 } });
const a1 = choreo(K, 2.6, [[0.09, { az: -60, el: -30, ext: 0.34, wz: 50, we: 20, az2: 10, el2: -20, ext2: 0.44, lean: 24, hy: 0.62, feet: 'deepL' }], [0.17, { az: -10, el: 0, ext: 0.44, wz: 10, we: 20, lean: 16, hy: 0.7, az2: 4, el2: 10, ext2: 0.52 }], [0.3, { az: -14, el: 30, ext: 0.42, wz: 14, we: 34, lean: -12, hy: 0.92, az2: 6, el2: 44, ext2: 0.5, feet: 'square' }], [0.42, { lean: -14, headYaw: 0, limp: 14 }],
  [0.47, { hy: 0.64, el: 10, lean: 4, limp: 0, feet: 'wide' }], [0.56, { az: -46, el: 20, ext: 0.3, wz: 40, we: 0, az2: 10, el2: 56, ext2: 0.34, lean: -20, head: -40, hy: 0.88, feet: 'square' }], [0.78, { lean: -18, head: -34, side: 5 }], [0.86, { head: 0, lean: 0 }], [0.9, { hy: 0.82, lean: -8, az2: 60, el2: 20 }]], { samples: 60, empty: 0.455 });

// 2. Hold This: she gives it the rocket, pats its head, walks off with her fingers in her ears.
const v2 = victim(3, [[0.1, { lean: 0, head: 0 }], [0.18, { az: -14, el: -6, ext: 0.42, az2: 14, el2: -6, ext2: 0.42, hy: 0.88, lean: -4 }], [0.26, { limp: 16 }], [0.36, { limp: 0, hy: 0.84 }], [0.42, { hy: 0.88, head: 24 }], [0.52, { head: 30, limp: 20 }], [0.6, { head: -10, limp: 0, lean: -10 }], [0.665, { lean: -14, hy: 0.76, feet: 'wide' }],
  [0.69, { ...FLAIL, Y: 0.6, Z: 1.6, flip: -40 }], [0.8, { Y: 3.6, Z: 4.4, flip: -420, feet: 'split' }], [0.92, { ...FLAT, flip: -808, Z: 6.4 }]], { prop: { id: 'shell', from: 0.15, to: 0.67 } });
const a2 = choreo(K, 3, [[0.08, { az2: 0, el2: 40, ext2: 0.44, lean: 0 }], [0.15, { az2: 4, el2: -4, ext2: 0.56, lean: 14, feet: 'lungeL' }], [0.22, { az2: 40, el2: 10, ext2: 0.4, lean: 0, feet: 'ready' }], [0.28, { az2: 0, el2: 44, ext2: 0.54, lean: 8 }], [0.31, { el2: 30 }], [0.34, { el2: 44 }], [0.37, { el2: 30 }],
  [0.44, { turn: 100, az2: 60, el2: -40, ext2: 0.4, lean: 0, feet: 'crossL', pz: -0.2 }], [0.5, { turn: 180, pz: -0.6, feet: 'crossR' }], [0.56, { pz: -1.0, feet: 'crossL' }], [0.62, { turn: 180, pz: -1.3, hy: 0.66, lean: 34, feet: 'together', az2: 60, el2: 50, ext2: 0.24, az: -60, el: 40, ext: 0.26, head: 20 }], [0.69, { hy: 0.56, lean: 46 }],
  [0.78, { hy: 0.86, lean: 0, az2: 60, el2: -40, ext2: 0.4, headYaw: -40, head: 0 }], [0.88, { turn: 300, pz: -0.7, headYaw: 0, feet: 'crossR' }], [0.95, { turn: 360, pz: -0.2, feet: 'crossL' }]],
{ samples: 72, empty: 0.14, grab: [{ part: 'hand.L', at: on(() => v2, 'hand.R', [0.1, 0.06, -0.06]), from: 0.14, to: 0.16, soft: 0.04 }, { part: 'hand.L', at: on(() => v2, 'head', [0, 0.27, -0.03]), from: 0.28, to: 0.375, soft: 0.05 }] });

// 3. Fore: it curls up in a ball. That was a mistake.
const v3 = victim(2.6, [[0.1, { lean: 20 }], [0.2, { ...CURL, Z: 0.95, X: -0.1 }], [0.36, { Y: -0.5 }], [0.4, { Y: -0.56 }], [0.5, { ...CURL, Z: 0.95, X: -0.1, flip: 0 }], [0.56, { Y: 1.2, Z: 4, flip: 200 }], [0.72, { Y: 4.6, Z: 12, flip: 900 }], [0.9, { Y: -0.6, Z: 22, flip: 1800 }]]);
const a3 = choreo(BAT, 2.6, [[0.12, { az: 0, el: -10, ext: 0.5, wz: 0, we: -10, lean: 14, feet: 'lungeL' }], [0.24, { az: -10, el: -58, ext: 0.48, wz: 0, we: 14, lean: 34, hy: 0.78, yaw: -40, feet: 'wide' }], [0.3, { az: -20, side: 4 }], [0.35, { az: -4, side: 0 }], [0.46, { az: -120, el: 40, ext: 0.48, wz: -40, we: 30, lean: 14, yaw: -40, hx: -0.08, head: 14, feet: [[0.4, 0.2, 0.08], [-0.4, 0.07, -0.08]] }],
  [0.525, { az: -4, el: -60, ext: 0.5, wz: 0, we: 20, lean: 34, yaw: -10, hx: 0.04, feet: 'wide' }], [0.6, { az: 110, el: 50, ext: 0.48, wz: 40, we: 30, lean: -10, yaw: 40, hx: 0.12, hy: 0.9, feet: [[0.4, 0.07, 0.08], [-0.24, 0.2, 0.08]] }], [0.8, { az: 104, el: 56, lean: -14, head: -12, headYaw: -30 }], [0.92, { lean: 0, head: 0, headYaw: 0 }]], { samples: 60 });

export const ABUSES_RPG = { abuse_rpg_1: pair(2.6, [0.17, 0.455, 0.88], a1, v1), abuse_rpg_2: pair(3, [0.67], a2, v2), abuse_rpg_3: pair(2.6, [0.525], a3, v3) };
