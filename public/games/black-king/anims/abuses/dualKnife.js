// abuses/dualKnife.js: a haircut, a very steady hand, and a ride home. Times are seconds (stage.js `scene`).
import { KITS } from '../weapons/kits.js';
import { scene, on, FLAT, KNEEL, LIMP, FLAIL } from './stage.js';
const K = KITS.dualKnife;

// 1. Haircut: she sits it down, goes round behind the chair, snips, shows it the result in the blade, and kicks the chair.
const snip = (x, open) => ({ px: x, side: x * -40, az: open ? -34 : -8, el: -16, ext: 0.42, wz: open ? 0 : 30, we: 6, az2: open ? 34 : 8, el2: -10, ext2: 0.42, wz2: open ? 0 : -30, we2: 10, lean: 20, hy: 0.8 });
const hair = scene('dualKnife', 1, K, (S) => ({
  it: [[0.35, { lean: 6 }], [0.5, { lean: 30, hy: 0.7, ...LIMP }], [0.7, { ...KNEEL, lean: 0, Z: 1.2, az: -20, el: -66, az2: 20, el2: -66, ext: 0.4, ext2: 0.4 }], [1.1, { side: 6, head: 6, headYaw: 0 }], [1.3, { side: 9, head: 16, headYaw: 14 }], [1.5, { side: -4, head: 6, headYaw: 0 }], [1.7, { side: -9, head: 16, headYaw: -14 }], [1.9, { side: 6, head: 6, headYaw: 0 }],
    [2.15, { side: 0, head: 0 }], [2.45, { head: 6 }], [2.55, { headYaw: 34 }], [2.68, { headYaw: -34 }], [2.8, { headYaw: 0, head: -20, lean: -10, az: -44, el: 66, ext: 0.3, az2: 44, el2: 66, ext2: 0.3 }], [3.06, { lean: -8 }], [3.14, { lean: 34, head: 20, Z: 1.4, Y: 0.1, ...FLAIL }], [3.3, { flip: -60, lean: 0, Y: 0.4, Z: 2.4, feet: 'split' }], [3.55, { ...FLAT, Z: 3.4 }]],
  her: [[0.2, { lean: 0, hy: 0.86, feet: 'ready' }], [0.36, { feet: 'stompR', lean: -10, az: -70, el: -20, az2: 70, el2: -20 }], [0.46, { feet: 'stompR', lean: 6, hy: 0.8 }], [0.64, { feet: 'square', lean: 10, turn: 0, px: 0, pz: 0 }], [0.86, { px: 0.72, pz: 1.2, turn: 90, feet: 'crossL', we: 60, we2: 60 }], [1.02, { pz: 1.7, px: 0.2, turn: 180, feet: 'square' }],
    [1.1, { ...snip(0.16, true), pz: 1.72 }], [1.2, snip(0.16, false)], [1.3, snip(0.16, true)], [1.36, snip(0.1, false)], [1.5, snip(-0.16, true)], [1.6, snip(-0.16, false)], [1.7, snip(-0.16, true)], [1.76, snip(-0.1, false)], [1.9, { ...snip(0.16, true), pz: 1.72 }],
    [2.1, { px: 0.74, pz: 1.2, turn: 270, side: 0, lean: 6, feet: 'crossR', az: -60, el: -30, az2: 60, el2: -10, wz: 0, wz2: 0 }], [2.32, { px: 0, pz: 0, turn: 360, feet: 'lungeL', hy: 0.74 }], [2.45, { az2: 4, el2: -10, ext2: 0.52, wz2: 60, we2: 20, cant2: 90, lean: 22, az: -70, el: -40, we: 30 }], [2.8, { az2: 4, lean: 20 }],
    [2.94, { feet: 'stompR', lean: -16, hy: 0.86, az2: 70, el2: 0, wz2: 0, cant2: 0, az: -90, el: 0 }], [3.1, { feet: 'kickR', lean: -26 }], [3.26, { feet: 'kickR', lean: -22 }], [3.5, { feet: 'square', lean: 0, hy: 0.88, az2: 14, el2: 24, ext2: 0.36, we2: 50, az: -60, el: -50, turn: 360 }], [3.62, { lean: 10, head: 6 }], [3.72, { lean: -4, head: -10 }]],
  grab: [{ part: 'foot.R', at: on(() => S.it, 'hips', [-0.05, 0.05, -0.12]), from: 0.44, to: 0.48, soft: 0.08 }, { part: 'foot.R', at: on(() => S.it, 'chest', [0, 0, -0.14]), from: 3.08, to: 3.14, soft: 0.08 }]
}));

// 2. Hold Still: a boot on the chest, and the floor gets it all round the ears. It relaxes. That was a mistake.
const stab = (right) => ({ az: -16, el: right ? -58 : 40, ext: right ? 0.54 : 0.42, wz: 0, we: right ? -26 : -100, az2: 16, el2: right ? 40 : -58, ext2: right ? 0.42 : 0.54, wz2: 0, we2: right ? -100 : -26, yaw: right ? 14 : -14, lean: 44, hy: 0.5 });
const SHAKE = { az: -56, el: 40, az2: 56, el2: 40, ext: 0.4, ext2: 0.4 };
const still = scene('dualKnife', 2, K, (S) => ({
  it: [[0.4, { lean: 4 }], [0.52, { lean: 30, ...FLAIL, Z: 1.2, feet: 'split' }], [0.72, { ...FLAT, ...SHAKE, Z: 1.35 }], [1.2, { headYaw: 34, feet: [[0.22, 0.2, 0.1], [-0.2, 0.06, 0.04]] }], [1.4, { headYaw: -34, feet: [[0.22, 0.06, 0.1], [-0.2, 0.2, 0.04]] }], [1.6, { headYaw: 34, feet: [[0.22, 0.2, 0.1], [-0.2, 0.06, 0.04]] }], [1.8, { headYaw: -34, feet: [[0.22, 0.06, 0.1], [-0.2, 0.2, 0.04]] }], [2, { headYaw: 34, feet: [[0.22, 0.2, 0.1], [-0.2, 0.06, 0.04]] }],
    [2.3, { headYaw: 0, head: 20 }], [2.55, { head: 30, feet: [[0.2, 0.06, 0.02], [-0.2, 0.06, 0.04]] }], [2.7, { head: -4, az: -84, el: -10, az2: 84, el2: -10, ext: 0.5, ext2: 0.5 }], [3, { head: 30 }], [3.12, { lean: 40, head: 20, feet: [[0.2, 0.7, 0.5], [-0.2, 0.7, 0.5]], az: -30, el: 50, az2: 30, el2: 50 }], [3.4, { ...FLAT, Z: 1.35 }]],
  her: [[0.28, { feet: 'stompR', lean: -14, hy: 0.88, az: -80, el: 0, az2: 80, el2: 0 }], [0.5, { feet: 'kickR', lean: -10 }], [0.72, { feet: 'square', lean: 10, py: 0, pz: 0 }], [0.96, { py: 0.4, pz: 0.8, hy: 0.86, lean: 24, feet: 'ball', az: -30, el: 50, az2: 30, el2: 50 }], [1.1, { py: 0, pz: 1.2, feet: [[0.34, 0.08, 0.06], [-0.34, 0.08, -0.06]], ...stab(false) }],
    [1.2, stab(false)], [1.4, stab(true)], [1.6, stab(false)], [1.8, stab(true)], [1.94, stab(false)], [2, stab(false)], [2.25, { az: -40, el: -10, ext: 0.4, we: 60, az2: 40, el2: -10, ext2: 0.4, we2: 60, yaw: 0, lean: 20, hy: 0.6 }], [2.5, { head: 14, headYaw: 20, side: 8 }], [2.72, { headYaw: 0, side: 0, head: 0, az: -14, el: 88, ext: 0.5, we: -110, wz: 0, az2: 14, el2: 88, ext2: 0.5, we2: -110, wz2: 0, lean: -16, hy: 0.7 }], [2.96, { el: 94, el2: 94, lean: -20 }],
    [3.1, { az: -8, el: -62, ext: 0.5, we: -22, az2: 8, el2: -62, ext2: 0.5, we2: -22, lean: 44, hy: 0.5, pz: 1.05 }], [3.34, { lean: 46 }], [3.52, { hy: 0.7, lean: 20, el: -20, el2: -20, we: 0, we2: 0 }], [3.7, { py: 0.7, pz: 0.5, flip: -180, hy: 0.95, lean: 0, feet: 'ball', az: -80, az2: 80 }], [3.88, { py: 0, pz: 0, flip: -360, hy: 0.66, lean: 20, feet: 'wide' }]],
  grab: [{ part: 'foot.R', at: on(() => S.it, 'chest', [0, 0, -0.14]), from: 0.48, to: 0.54, soft: 0.08 }]
}));

// 3. Piggyback: up on its shoulders, an ear in each hand, left, right, and over it goes between her knees.
const onIt = [[0.17, 0.42, 0.3], [-0.17, 0.42, 0.3]];
const ears = { az: -20, el: -52, ext: 0.4, wz: -40, we: 60, az2: 20, el2: -52, ext2: 0.4, wz2: 40, we2: 60 };
const run = (x, turn, feet, hy) => ({ X: x, turn, feet, hy, az: turn > 0 ? -90 : -50, el: 30, az2: turn > 0 ? 50 : 90, el2: 30, ext: 0.5, ext2: 0.5 });
const ride = scene('dualKnife', 3, K, (S) => ({
  it: [[0.35, { lean: 6 }], [0.55, { head: -30, lean: -6 }], [0.7, { hy: 0.7, ...FLAIL, head: 8, lean: 8, feet: 'wide' }], [1.2, run(0, 0, 'wide', 0.74)], [1.32, { hy: 0.8 }], [1.45, run(-0.55, -48, 'crossL', 0.72)], [1.58, { hy: 0.8 }], [1.7, run(0, 0, 'wide', 0.72)], [1.83, { hy: 0.8 }], [1.95, run(0.55, 48, 'crossR', 0.72)], [2.08, { hy: 0.8 }], [2.2, run(0, 0, 'wide', 0.74)],
    [2.5, { side: 8, hy: 0.76 }], [2.72, { side: 0, hy: 0.66, lean: 14, feet: 'square' }], [2.86, { flip: 50, lean: 30, Y: 0.1, Z: 1.05, feet: 'hang' }], [3.02, { flip: 190, Y: 0.4, Z: 1, lean: 10, feet: 'split', ...FLAIL }], [3.15, { ...FLAT, flip: 272, Z: 1.35 }], [3.25, { Y: -0.56 }], [3.36, { Y: -0.72 }]],
  her: [[0.3, { hy: 0.52, lean: 34, feet: 'together', turn: 0, py: 0, pz: 0 }], [0.5, { py: 1.1, pz: 0.6, hy: 0.96, turn: 90, feet: 'split', lean: 0, az: -80, el: 40, az2: 80, el2: 40 }], [0.7, { py: 0.85, pz: 1.15, turn: 180, hy: 0.9, feet: onIt, lean: 6 }], [0.95, { ...ears, lean: 14 }],
    [1.2, { turn: 180, side: 0, lean: 12, head: 0 }], [1.45, { turn: 132, side: 22, lean: 4, head: -10 }], [1.7, { turn: 180, side: 0, lean: 14, head: 0 }], [1.95, { turn: 228, side: -22, lean: 4, head: -10 }], [2.2, { turn: 180, side: 0, lean: 12, head: 0, ...ears }],
    [2.45, { az: -80, el: 40, ext: 0.5, wz: 0, we: 0, az2: 80, el2: 40, ext2: 0.5, wz2: 0, we2: 0, lean: -10, py: 0.85, pz: 1.1 }], [2.7, { lean: 20, flip: 0, py: 0.85, pz: 1.05, az: -20, el: 80, az2: 20, el2: 80 }], [2.9, { flip: 110, py: 0.62, pz: 0.55, lean: 10, feet: 'together', hy: 0.95 }], [3.04, { flip: 200, py: 0.35, pz: 0.3 }], [3.2, { flip: 320, py: 0.2, pz: 0, feet: 'ball', az: -70, el: 0, az2: 70, el2: 0 }], [3.34, { flip: 360, py: 0, pz: 0, hy: 0.6, lean: 26, feet: 'wide' }], [3.6, { hy: 0.86, lean: -4, feet: 'square', turn: 180, headYaw: 30 }], [3.9, { turn: 180, headYaw: 40 }]],
  herRide: { bone: 'hips', at: on(() => S.it, 'neck', [0, 0.14, 0.02]), from: 0.72, to: 2.68, soft: 0.1 },
  grab: [{ part: 'hand.R', at: on(() => S.it, 'head', [0.15, 0.12, 0]), from: 0.98, to: 2.25, soft: 0.14 }, { part: 'hand.L', at: on(() => S.it, 'head', [-0.15, 0.12, 0]), from: 0.98, to: 2.25, soft: 0.14 }]
}));

export const ABUSES_DUAL_KNIFE = { abuse_dualKnife_1: hair, abuse_dualKnife_2: still, abuse_dualKnife_3: ride };
