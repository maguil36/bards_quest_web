// abuses/axe.js: an axe that will not come out, a very careful executioner, and two cheeks. Times are seconds (stage.js `scene`).
import { KITS } from '../weapons/kits.js';
import { scene, hers, FLAT, PRONE, KNEEL, FLAIL, LIMP } from './stage.js';
const K = KITS.axe;

// 1. Stuck: it goes in. It does not come out. Pull, and pull, and then a boot on its chest.
const STUCK = { az: 0, el: 2, ext: 0.4, wz: 0, we: -4, yaw: 0, side: 0 };
const LEAD = (z, o) => ({ Z: z, ...LIMP, ...o });
const stuck = scene('axe', 1, K, (S) => ({
  it: [[0.3, { head: -16, lean: -4 }], [0.48, { ...FLAIL, lean: -8 }], [0.56, { ...LIMP, hy: 0.62, lean: 12, head: 24, feet: 'wide' }], [1, LEAD(1.1, { hy: 0.68, lean: 10, head: 14 })], [1.22, LEAD(1, { lean: 34, hy: 0.7, head: 24 })], [1.32, LEAD(1, { lean: 30, hy: 0.7 })], [1.46, LEAD(1.1, { lean: 4, hy: 0.7, head: 6, side: 6 })], [1.68, LEAD(1, { lean: 36, hy: 0.7, head: 24, side: -4 })], [1.78, LEAD(1, { lean: 30 })], [1.9, LEAD(1.1, { hy: 0.68, lean: 10, head: 14, side: 0 })],
    [2.2, { headYaw: 20, lean: 4 }], [2.5, { headYaw: 0, lean: -2, hy: 0.74 }], [2.7, { lean: 12 }], [2.85, { lean: -4 }], [2.97, { lean: 26 }], [3.08, { lean: -30, ...FLAIL, Y: 0.1, Z: 1.4 }], [3.4, { ...FLAT, Z: 2.4 }]],
  ride: { bone: 'head', at: hers(() => S.her, { hand: 'R', along: 0.98 }, [0, -0.1, 0]), from: 0.6, to: 2.97, soft: 0.06 },
  her: [[0.24, { az: -10, el: 60, ext: 0.46, wz: 0, we: 40, lean: -6, feet: 'square' }], [0.42, { az: 0, el: 100, ext: 0.5, we: 70, lean: -26, hy: 0.98, feet: 'hang' }], [0.55, { ...STUCK, lean: 22, hy: 0.78, feet: 'lungeL' }], [0.8, { ...STUCK, lean: 16 }], [1, { ...STUCK, lean: 8, hy: 0.8, hz: 0, feet: 'lungeL' }], [1.22, { ...STUCK, ext: 0.3, lean: -24, hy: 0.7, hz: -0.1 }], [1.32, { ...STUCK, ext: 0.3, lean: -22, hy: 0.7, hz: -0.1 }], [1.46, { ...STUCK, lean: 12, hy: 0.8, hz: 0, az: -10 }], [1.68, { ...STUCK, ext: 0.3, lean: -26, hy: 0.68, hz: -0.12, az: 8 }], [1.78, { ...STUCK, ext: 0.3, lean: -22, hy: 0.7, hz: -0.1 }], [1.9, { ...STUCK, lean: 8, hy: 0.8, hz: 0 }],
    [2.15, { ...STUCK, lean: 0, hy: 0.88, feet: 'square', headYaw: 30, head: 6 }], [2.4, { headYaw: 0, head: 0 }], [2.6, { ...STUCK, lean: -6, hy: 0.86 }], [2.82, { ...STUCK, lean: -14, hy: 0.84 }], [3.03, { az: -20, el: 60, ext: 0.4, we: 40, lean: -34, hy: 0.76, hz: -0.4, feet: 'lungeL' }], [3.25, { lean: -10, hz: -0.44, feet: 'wide', hy: 0.72 }], [3.55, { lean: 6, hz: -0.1, hy: 0.84 }]],
  grab: [{ part: 'foot.R', at: () => [-0.06, 0.92, 0.98], from: 2.45, to: 2.98, soft: 0.14 }]
}));

// 2. Chopping Block: she measures it, lifts, and misses. It opens one eye. She measures again.
const NECK = { ...KNEEL, lean: 74, head: -24, Z: 1.36, az: -24, el: -60, az2: 24, el2: -60, ext: 0.5, ext2: 0.5 };
const TAKE = { az: -4, el: -14, ext: 0.54, wz: 0, we: -14, lean: 22, hy: 0.8, yaw: 0, side: 0, feet: 'lungeL', head: 6 }, RAISE = { az: 0, el: 98, ext: 0.5, wz: 0, we: 64, lean: -22, hy: 0.96, side: 0, feet: 'square', head: 0 };
const block = scene('axe', 2, K, () => ({
  it: [[0.36, { lean: 0 }], [0.5, { hy: 0.7, lean: 34, head: 20, ...LIMP }], [0.72, { ...KNEEL, Z: 1.3 }], [0.95, NECK], [1.3, NECK], [1.62, { ...NECK, head: 0 }], [1.76, { ...NECK, head: 10, hy: 0.46 }], [1.82, { ...NECK, Y: 0.16, lean: 60, head: -40, ...FLAIL }], [1.96, { ...NECK, Y: 0, side: 7 }], [2.06, { side: -7 }], [2.16, { side: 6 }], [2.3, { ...NECK, side: 0 }],
    [2.6, { headYaw: 34, lean: 66 }], [2.8, { headYaw: 0, lean: 60, head: -40 }], [3.05, { ...NECK, head: 6 }], [3.32, { head: 14 }], [3.38, { ...PRONE, Z: 1.72, headYaw: 0 }], [3.5, { Y: -0.5, flip: 92 }], [3.64, { ...PRONE, Z: 1.72 }]],
  her: [[0.22, { az: -100, el: -10, ext: 0.42, wz: -60, we: 0, lean: 10, yaw: -20 }], [0.5, { az: 20, el: -24, ext: 0.5, wz: 30, we: 0, lean: 20, yaw: 16, hy: 0.76, feet: 'lungeL' }], [0.8, { az: -30, el: -30, ext: 0.4, wz: 0, we: 80, lean: 0, hy: 0.88, yaw: 0, feet: 'square' }], [1.05, { ...TAKE, el: 0 }], [1.3, TAKE], [1.4, { ...TAKE, el: -8 }], [1.62, RAISE], [1.7, RAISE], [1.8, { ...TAKE, az: 30, wz: 14, el: -38, we: -20, lean: 40, hy: 0.64 }], [1.96, { ...TAKE, az: 30, wz: 14, el: -36, we: -18, lean: 34, hy: 0.7 }], [2.12, { ...TAKE, az: 14, el: 0, side: 0 }], [2.3, TAKE],
    [2.55, { az: -40, el: -20, ext: 0.4, we: 70, lean: -4, hy: 0.88, feet: 'square', headYaw: 0, side: 6 }], [2.8, { az: -30, el: 20, side: 0 }], [3.05, { ...RAISE, hy: 1, lean: -28 }], [3.2, { ...RAISE, hy: 1.02, lean: -30, feet: 'hang' }], [3.35, { ...TAKE, el: -46, we: -20, lean: 48, hy: 0.56, feet: 'deepL' }], [3.6, { ...TAKE, el: -44, we: -20, lean: 40, hy: 0.62, feet: 'deepL' }], [3.9, { az: -40, el: -20, ext: 0.36, wz: -40, we: 50, lean: 0, hy: 0.86, feet: 'square' }]]
}));

// 3. Slap Fight: the flat of it, one cheek, the other cheek. Then from underneath.
const cheek = (x) => ({ az: x * 84, el: 10, ext: 0.48, wz: x * 24, we: 10, cant: 90, lean: 4, hy: 0.84, yaw: x * 18, side: 0, feet: 'square', head: 0 });
const face = (x) => ({ az: x * 8, el: 12, ext: 0.52, wz: x * 10, we: 4, cant: 90, lean: 14, yaw: x * 6, hy: 0.8 });
const DAZE = { hy: 0.8, lean: 4, side: 0, headYaw: 0, head: 0, X: 0, limp: 0, ...LIMP };
const slaps = scene('axe', 3, K, () => ({
  it: [[0.42, { lean: 0 }], [0.5, { headYaw: 0, side: 0 }], [0.57, { headYaw: 64, side: -16, X: 0.1, ...LIMP }], [0.9, DAZE], [1.06, DAZE], [1.13, { ...DAZE, headYaw: -64, side: 18, X: -0.12, limp: 20 }], [1.32, { ...DAZE, headYaw: -10, side: 4, X: -0.04 }], [1.46, DAZE], [1.53, { ...DAZE, headYaw: 64, side: -18, X: 0.12, limp: -20 }], [1.7, DAZE],
    [1.95, { side: 8, hy: 0.76, limp: 14 }], [2.2, { side: -8, limp: -14 }], [2.5, { side: 4, limp: 0, head: 20 }], [2.9, { side: 0, head: 14, lean: 10 }], [3, { Y: 0.5, flip: -30, head: -40, lean: -20, ...FLAIL, feet: 'hang' }], [3.2, { Y: 2.6, Z: 1.6, flip: -320, feet: 'ball' }], [3.42, { Y: 1.6, Z: 2.1, flip: -640 }], [3.58, { ...FLAT, flip: -808, Z: 2.4 }], [3.66, { Y: -0.56 }], [3.74, { Y: -0.72 }]],
  her: [[0.26, { ...cheek(-1.3), feet: 'readyR' }], [0.5, face(0)], [0.62, cheek(1)], [0.9, { ...cheek(1), side: 0 }], [1, { ...cheek(1.25) }], [1.1, face(0)], [1.22, cheek(-1)], [1.38, cheek(-1.25)], [1.5, face(0)], [1.62, cheek(1)], [1.7, { ...cheek(1), side: 0 }],
    [1.95, { az: 10, el: 4, ext: 0.4, wz: 0, we: 70, cant: 0, lean: -4, yaw: 0, side: 6, headYaw: -10 }], [2.3, { side: 0, headYaw: 0 }], [2.6, { az: -60, el: -50, ext: 0.46, wz: -60, we: 0, lean: 26, hy: 0.6, yaw: -30, feet: 'deepL' }], [2.8, { az: -64, el: -54, hy: 0.56, wz: -70 }], [2.95, { az: 0, el: 0, ext: 0.54, wz: 0, we: 6, lean: 4, hy: 0.82, yaw: 0 }], [3.08, { az: 10, el: 84, ext: 0.54, we: 40, lean: -20, hy: 1.02, feet: 'hang', head: -20 }], [3.34, { az: 0, el: 100, we: 60, hy: 0.88, feet: 'square', lean: -14, head: -30 }], [3.6, { az: -48, el: -6, ext: 0.33, wz: -92, we: 48, lean: 0, head: 0 }]]
}));

export const ABUSES_AXE = { abuse_axe_1: stuck, abuse_axe_2: block, abuse_axe_3: slaps };
