// abuses/polearm.js: a skipping game, a baton and a mop. Times are seconds (stage.js `scene`).
import { KITS } from '../weapons/kits.js';
import { scene, hers, FLAT, PRONE, LIMP, FLAIL } from './stage.js';
const K = KITS.polearm;

// 1. Skipping Rope: under its feet, and back. When it thinks it has the hang of it she waits a beat, then lands on it.
const low = (az) => ({ az, el: -44, ext: 0.48, wz: az * 0.12, we: 32, lean: 28, hy: 0.64, yaw: az * 0.16, feet: 'wide' });
const DOWN = { Y: 0, hy: 0.74, lean: 18, head: 22, feet: 'square', az: -70, el: -10, az2: 70, el2: -10 }, HOP = { Y: 0.5, hy: 0.9, lean: 4, head: 30, feet: 'ball', az: -70, el: 50, az2: 70, el2: 50 };
const skip = scene('polearm', 1, K, () => ({
  it: [[0.3, { lean: 8 }], [0.4, { ...HOP, Y: 0.3 }], [0.62, DOWN], [0.9, DOWN], [1.1, HOP], [1.3, DOWN], [1.42, DOWN], [1.62, HOP], [1.8, DOWN], [1.9, DOWN], [2.05, { hy: 0.86, lean: -4, head: -16, az: -96, el: 40, az2: 96, el2: 40 }], [2.16, HOP], [2.32, { Y: 0.1, hy: 0.8, lean: 10, feet: 'square' }],
    [2.42, { flip: -40, Y: 0.35, ...FLAIL, feet: 'split', lean: 0 }], [2.62, { ...FLAT, Z: 1.35 }], [2.8, { head: 40 }], [3.3, { head: 40 }], [3.36, { lean: 46, head: 10, Y: -0.76, feet: [[0.2, 0.7, 0.62], [-0.2, 0.7, 0.62]], az: -20, el: 30, az2: 20, el2: 30 }], [3.6, { ...FLAT, Z: 1.35 }]],
  her: [[0.18, low(-90)], [0.35, low(0)], [0.52, low(84)], [0.7, low(-60)], [0.9, low(-86)], [1.0, low(-80)], [1.12, low(0)], [1.28, low(84)], [1.46, low(84)], [1.62, low(0)], [1.78, low(-86)], [1.9, low(-86)], [2.24, low(-92)], [2.36, low(0)], [2.5, low(84)],
    [2.72, { az: 26, el: -8, ext: 0.48, wz: 6, we: -20, yaw: 0, lean: 20, hy: 0.74, feet: 'lungeL', py: 0, pz: 0 }], [2.95, { el: 10, we: -44, lean: -8, hy: 1.1, py: 0.7, pz: 0.5, feet: 'ball' }], [3.14, { el: 40, we: 20, py: 1.3, pz: 1.05, lean: 10 }], [3.34, { az: -30, el: 6, wz: 0, we: 80, py: 0.24, pz: 1.32, hy: 0.6, lean: 26, feet: 'together' }], [3.5, { hy: 0.86, lean: -4, head: -8 }], [3.72, { hy: 0.86 }],
    [3.9, { py: 0.7, pz: 0.6, hy: 0.95, head: 0, feet: 'ball' }], [4.08, { py: 0, pz: 0, hy: 0.7, lean: 16, feet: 'wide' }]]
}));

// 2. Drum Major: picked up on the pole, twirled over her head, tossed. She steps aside and lets the floor have it.
const round = (deg, t0, t1, n) => Array.from({ length: n + 1 }, (_, i) => [t0 + ((t1 - t0) * i) / n, deg + (720 * i) / n]);
const OVER = { az: 0, el: 88, ext: 0.46, we: -86, lean: -4, hy: 0.88, feet: 'square' };
const drum = scene('polearm', 2, K, (S) => ({
  it: [[0.4, { lean: -4 }], [0.55, { lean: 34, ...LIMP, feet: 'hang', turn: 0 }], [0.85, { flip: -50, lean: 10, ...FLAIL }], [1, { flip: -84, lean: 0, turn: 20 }], ...round(180, 1.2, 2, 8).map(([t, a]) => [t, { turn: a, flip: -86, side: 0 }]), [2.3, { turn: 1080 }],
    [2.44, { X: 0, Z: 1.5, Y: 1.5, flip: -100 }], [2.8, { Y: 4.2, Z: 1.3, flip: -300 }], [3.02, { Y: 2.6, flip: -390 }], [3.2, { ...FLAT, flip: -448, turn: 1080, Z: 1.25, X: 0 }], [3.28, { Y: -0.5 }], [3.38, { Y: -0.72 }], [3.62, { head: 0 }], [3.68, { head: 30, lean: 8 }], [3.8, { head: 0, lean: 0 }]],
  ride: { bone: 'spine', at: hers(() => S.her, { hand: 'R', along: 1.15 }, [0, 0.12, 0]), from: 0.56, to: 2.36, soft: 0.1 },
  her: [[0.25, { az: -70, el: -20, ext: 0.3, wz: 60, we: 10, lean: 8, hy: 0.74, yaw: -10, feet: 'deepL' }], [0.55, { az: 0, el: -6, ext: 0.52, wz: 0, we: 0, lean: 18, yaw: 0, feet: 'lungeL' }], [0.8, { az: 0, el: 40, ext: 0.46, we: -20, lean: -14, hy: 0.8, wz: 0 }], [1, { ...OVER, wz: 20 }],
    ...round(180, 1.2, 2, 8).map(([t, a], i) => [t, { ...OVER, wz: a, hx: i % 4 === 2 ? 0.08 : i % 4 === 0 ? 0 : 0.04, side: 0 }]), [2.28, { wz: 1080, el: 80, we: -90, hy: 0.7, lean: 6 }], [2.44, { wz: 1080, el: 96, we: -20, hy: 0.98, lean: -18, head: -20 }],
    [2.7, { az: -30, el: 30, wz: 1080, we: 50, lean: 0, hy: 0.88, px: 0, head: -34 }], [2.95, { az: -50, el: -4, we: 92, px: -0.75, feet: 'readyR', head: -24 }], [3.2, { px: -0.75, head: 16, hy: 0.8 }], [3.45, { hy: 0.88, px: -0.7 }], [3.58, { az: 30, el: 0, we: -50, wz: 1090, lean: 14 }], [3.66, { we: -58 }], [3.74, { we: -48 }], [3.9, { px: 0, az: -40, we: 40, lean: 4 }]]
}));

// 3. Spring Cleaning: feet away, face down, and pushed about on the end of the pole until that corner is clean.
const tipOnFloor = (S) => (t) => { const p = hers(() => S.her, { hand: 'R', along: 2.62 })(t); return [p[0], 0.15, p[2]]; };
const mop = (az, ext, o) => ({ az, el: -6, ext, wz: az * 0.5, we: -16, yaw: az * 0.3, lean: 24, hy: 0.7, ...o });
const clean = scene('polearm', 3, K, (S) => ({
  it: [[0.4, { lean: 4 }], [0.56, { flip: 40, Y: 0.4, Z: 1.4, ...FLAIL, feet: 'split' }], [0.8, { ...PRONE, Z: 2.5 }], [1.1, { Z: 2.9, head: -30 }], [1.4, { turn: 24, head: 0 }], [1.8, { turn: -24 }], [2.2, { turn: 24 }], [2.45, { turn: 0, X: 0, Z: 3 }], [2.7, { head: -46, az: -30, el: 30, az2: 30, el2: 30, ext: 0.44, ext2: 0.44, lean: -10 }], [2.98, { X: 0, Z: 2.8, Y: -0.72 }],
    [3.06, { ...FLAIL, Y: -0.2, X: 0.3, flip: 120, lean: 0 }], [3.4, { X: 4.5, Y: 1.4, Z: 4, flip: 400, turn: 240 }], [3.75, { ...FLAT, X: 8.5, Z: 5.4, flip: 632, turn: 360 }]],
  ride: { bone: 'chest', at: tipOnFloor(S), from: 1.24, to: 2.3, soft: 0.16 },
  her: [[0.28, { az: -100, el: -36, ext: 0.44, wz: -20, we: 24, lean: 26, hy: 0.66, feet: 'wide', yaw: 0 }], [0.5, { az: 0, el: -40, ext: 0.5, wz: 0, we: 28 }], [0.68, { az: 90, el: -20, wz: 20, we: 20 }], [0.95, { az: 20, el: 40, ext: 0.44, wz: 0, we: -10, lean: -4, hy: 0.84, feet: 'square' }], [1.2, { ...mop(0, 0.4), feet: 'lungeL' }],
    [1.4, mop(-26, 0.3, { hz: -0.1 })], [1.6, mop(0, 0.54, { hz: 0.14 })], [1.8, mop(26, 0.3, { hz: -0.1 })], [2, mop(0, 0.54, { hz: 0.14 })], [2.2, mop(-26, 0.3, { hz: -0.1 })], [2.45, { az: -40, el: 10, ext: 0.4, wz: 0, we: 70, yaw: 0, lean: -2, hy: 0.88, hz: 0, feet: 'square', head: 10 }], [2.6, { head: 14 }],
    [2.82, { az: -124, el: -10, ext: 0.46, wz: -30, we: 10, lean: 20, hy: 0.68, head: 0, feet: 'wide', yaw: -20 }], [3.05, { az: 0, el: -40, ext: 0.54, wz: 0, we: 24, lean: 30, hy: 0.62, yaw: 0 }], [3.24, { az: 112, el: 16, wz: 30, we: 20, lean: 0, hy: 0.8, yaw: 24 }], [3.5, { headYaw: 30, head: -10 }], [3.75, { az: -50, el: 0, wz: 0, we: 86, yaw: 0, lean: -2, hy: 0.88, feet: 'readyR', side: 6 }], [4, { headYaw: 0 }]]
}));

export const ABUSES_POLEARM = { abuse_polearm_1: skip, abuse_polearm_2: drum, abuse_polearm_3: clean };
