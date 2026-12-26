// abuses/dualKnife.js: too many cuts to count, a dance behind its back, and a ride on its shoulders.
import { KITS } from '../weapons/kits.js';
import { choreo, victim, pair, on, FLAT, PRONE, FLAIL, LIMP } from './stage.js';
const K = KITS.dualKnife;
const jab = (t, right, up) => (right ? [t, { az: -4, el: up, ext: 0.56, wz: 4, we: -up, az2: 100, el2: -10, ext2: 0.3, wz2: -90, we2: 10, yaw: 26 }] : [t, { az2: 4, el2: up, ext2: 0.56, wz2: -4, we2: -up, az: -100, el: -10, ext: 0.3, wz: 90, we: 10, yaw: -26 }]);

// 1. Already Dead: a dozen stabs, then she turns her back and puts the blades together. Click.
const n = 12, at = (i) => 0.1 + i * 0.033;
const v1 = victim(2.6, [[0.06, { hy: 0.86, lean: 0 }], ...Array.from({ length: n }, (_, i) => [at(i), { lean: i % 2 ? -14 : 6, side: i % 2 ? 9 : -9, yaw: i % 2 ? 22 : -22, ...(i % 3 ? FLAIL : LIMP) }]), [0.52, { lean: 0, side: 0, yaw: 0, az: -80, el: 20, az2: 80, el2: 20, feet: 'square', head: -10 }], [0.83, { lean: 1 }], [0.855, { lean: -16, turn: 40, Y: 0.15, ...FLAIL }], [0.95, { ...FLAT, turn: 180, flip: -88 }]]);
const a1 = choreo(K, 2.6, [[0.05, { lean: 24, hy: 0.66, feet: 'lungeR' }], ...Array.from({ length: n }, (_, i) => jab(at(i), i % 2 === 0, [10, -14, 24, -6, 2, 18][i % 6])), [0.3, { feet: 'lungeL', lean: 30 }], [0.42, { feet: 'lungeR' }],
  [0.54, { turn: 180, yaw: 0, lean: 8, hy: 0.76, az: -90, el: 0, ext: 0.52, wz: 0, we: 0, az2: 90, el2: 0, ext2: 0.52, wz2: 0, we2: 0, feet: 'wide' }], [0.68, { turn: 180, hy: 0.88, lean: 0, az: -50, el: 30, we: 50, az2: 50, el2: 30, we2: 50, feet: 'square' }],
  [0.8, { az: -14, el: 10, ext: 0.4, wz: 30, we: 60, az2: 14, el2: 14, ext2: 0.44, wz2: -30, we2: 60, head: 12 }], [0.84, { az: 6, az2: -6, wz: 40, wz2: -40 }], [0.9, { turn: 180, head: 0 }], [0.97, { turn: 360 }]].sort((p, q) => p[0] - q[0]), { samples: 72 });

// 2. Backstab Ballet: through its legs, back to back, two stabs without looking, and a leap home over its head.
const v2 = victim(2.4, [[0.12, { lean: 10, feet: 'wide' }], [0.24, { lean: 40, head: 40, feet: 'wide' }], [0.36, { lean: 0, head: 0, headYaw: 50, yaw: 20 }], [0.44, { lean: -24, yaw: 0, headYaw: 0, ...FLAIL, hx: 0 }], [0.52, { lean: -4 }], [0.6, { lean: -26, side: 10 }], [0.72, { lean: 6, side: 0, ...LIMP, hy: 0.8 }], [0.84, { lean: 30, hy: 0.7 }], [0.94, { ...PRONE, Z: 1.5 }]]);
const behind = { az: -138, el: -6, ext: 0.44, wz: -42, we: 6, az2: 138, el2: -6, ext2: 0.44, wz2: 42, we2: 6 };
const a2 = choreo(K, 2.4, [[0.1, { lean: 40, hy: 0.5, feet: 'deepL', az: -60, el: -20, az2: 60, el2: -20 }], [0.22, { lean: -40, hy: 0.3, pz: 1.0, feet: 'dropkick', head: 40 }].map((x, i) => (i ? { ...x, feet: [[0.1, 0.1, 0.8], [-0.1, 0.1, 0.7]] } : x)), [0.32, { lean: 6, hy: 0.86, pz: 1.75, head: 0, feet: 'together', az: -30, el: 0, wz: 0, we: 40, az2: 30, el2: 0, we2: 40 }],
  [0.38, { az: -20, el: 10, ext: 0.4, wz: -30, we: 0, az2: 20, el2: 10, ext2: 0.4, wz2: 30, we2: 0 }], [0.44, { ...behind, lean: 14 }], [0.52, { ...behind, ext: 0.3, ext2: 0.3, lean: 0 }], [0.6, { ...behind, ext: 0.5, ext2: 0.5, lean: 20, head: -20 }],
  [0.68, { az: -80, el: -40, wz: 0, we: 0, az2: 80, el2: -40, wz2: 0, we2: 0, lean: 30, hy: 0.6, feet: 'together', flip: 0, turn: 0, pz: 1.75 }], [0.78, { py: 1.5, pz: 1.1, flip: -170, hy: 0.95, lean: 10, feet: 'ball' }], [0.89, { py: 0, pz: 0, flip: -360, hy: 0.66, lean: 26, feet: 'wide' }], [0.95, { hy: 0.74 }]], { samples: 64 });

// 3. Piggyback: she sits on its shoulders while it runs about, and does not stop stabbing.
const v3 = victim(2.6, [[0.12, { lean: 6 }], [0.2, { head: -30, lean: -6 }], [0.27, { hy: 0.72, ...FLAIL, head: 6, lean: 6, feet: 'wide' }], [0.36, { X: 0.25, turn: 30, feet: 'crossL' }], [0.44, { X: 0, turn: -20, hy: 0.68, feet: 'wide' }], [0.52, { X: -0.3, turn: -50, feet: 'crossR', hy: 0.74 }], [0.6, { X: 0, turn: 20, hy: 0.66, feet: 'wide' }], [0.7, { X: 0, turn: 0, hy: 0.6, ...LIMP }], [0.8, { lean: -8, hy: 0.7 }], [0.92, { ...FLAT, Z: 1.6 }]]);
const up = { az: -14, el: 84, ext: 0.48, wz: 0, we: -120, az2: 14, el2: 84, ext2: 0.48, wz2: 0, we2: -120, lean: -6 }, dn = { az: -8, el: -34, ext: 0.46, wz: 0, we: -50, az2: 8, el2: -34, ext2: 0.46, wz2: 0, we2: -50, lean: 30 };
const a3 = choreo(K, 2.6, [[0.1, { hy: 0.52, lean: 34, feet: 'together' }], [0.2, { py: 1.1, pz: 0.6, hy: 0.96, turn: 80, feet: 'split', ...up }], [0.28, { py: 0.85, pz: 1.15, turn: 180, hy: 0.9, feet: [[0.17, 0.42, 0.3], [-0.17, 0.42, 0.3]], ...up }], [0.36, up], [0.42, dn], [0.49, up], [0.55, dn], [0.62, up], [0.68, { ...dn, lean: 38 }],
  [0.74, { ...dn, lean: 30, turn: 180, flip: 0 }], [0.84, { py: 1.0, pz: 0.3, flip: 190, turn: 180, hy: 0.95, feet: 'ball', we: 0, we2: 0, az: -80, el: 0, az2: 80, el2: 0 }], [0.92, { py: 0, pz: 0, flip: 360, turn: 180, hy: 0.62, feet: 'wide', lean: 26 }], [0.98, { turn: 330, hy: 0.76 }]],
{ samples: 72, ride: { bone: 'hips', at: on(() => v3, 'neck', [0, 0.14, 0.02]), from: 0.28, to: 0.72, soft: 0.05 } });

export const ABUSES_DUAL_KNIFE = { abuse_dualKnife_1: pair(2.6, [0.1, 0.17, 0.24, 0.31, 0.38, 0.45, 0.855], a1, v1), abuse_dualKnife_2: pair(2.4, [0.44, 0.6, 0.93], a2, v2), abuse_dualKnife_3: pair(2.6, [0.42, 0.55, 0.68], a3, v3) };
