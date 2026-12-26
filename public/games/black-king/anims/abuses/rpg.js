// abuses/rpg.js: a human cannonball, a present, and whack-a-mole. Times are seconds (stage.js `scene`).
import { KITS } from '../weapons/kits.js';
import { scene, on, hers, FLAT, PRONE, KNEEL, LIMP, FLAIL } from './stage.js';
const K = KITS.rpg;
const BAT = { mode: 'two', len: 0.95, edge: 'up', lag: 0.03, guard: { ...K.guard, az: -40, el: 10, ext: 0.36, wz: -30, we: 40, grip: 0.24 } };

// 1. Human Cannonball: the tube goes over its head like a bucket, up it goes, two bumps on the floor to pack it down.
const LEGS_A = { feet: [[0.3, 0.3, 0.3], [-0.2, 0.2, -0.3]], az: -80, el: -30, az2: 80, el2: 20 }, LEGS_B = { feet: [[0.2, 0.2, -0.3], [-0.3, 0.3, 0.3]], az: -80, el: 20, az2: 80, el2: -30 };
const CARRY = { az: -14, el: -14, ext: 0.44, wz: 14, we: 92, az2: 16, el2: 6, ext2: 0.46, lean: 6, hy: 0.86, hz: 0, feet: 'wide', head: -14 }, BUMP = { ...CARRY, el: -52, we: 128, el2: -30, lean: 20, hy: 0.6, head: -4 };
const cannon = scene('rpg', 1, K, (S) => ({
  it: [[0.3, { head: -10, lean: 4 }], [0.44, { head: 0, lean: 0 }], [0.52, { hy: 0.7, feet: [[0.17, 0.2, 0.1], [-0.17, 0.2, 0.1]], ...FLAIL, flip: 6 }], [0.66, { hy: 0.9, ...LEGS_A, flip: 50 }], [0.88, { flip: 106, ...LEGS_B, hy: 0.9 }], [1.08, { flip: 164, ...LEGS_A }],
    [1.2, { flip: 170, ...LEGS_A }], [1.34, LEGS_B], [1.42, { ...LEGS_B, hy: 0.66 }], [1.58, { ...LEGS_A, hy: 0.9 }], [1.74, LEGS_B], [1.82, { ...LEGS_B, hy: 0.66 }], [2, { flip: 170, ...LEGS_A, hy: 0.9 }],
    [2.2, { flip: 150, ...LEGS_B }], [2.45, { flip: 128, feet: 'together', ...LIMP }], [2.94, { flip: 128 }], [3.02, { Y: 1, Z: 1.8, flip: 128 }], [3.2, { Y: 5, Z: 7, flip: 300, ...FLAIL, feet: 'split' }], [3.5, { Y: 6.4, Z: 15, flip: 760 }], [3.82, { ...FLAT, flip: 992, Z: 22 }]],
  ride: { bone: 'head', at: hers(() => S.her, { hand: 'R', along: 0.86 }), from: 0.5, to: 3, soft: 0.1 },
  her: [[0.2, { az: -20, el: 60, ext: 0.44, wz: 10, we: 0, az2: 20, el2: 40, ext2: 0.44, lean: -10, yaw: 0, side: 0, hy: 0.92, feet: 'square' }], [0.38, { az: -6, el: 62, ext: 0.56, wz: 6, we: -116, lean: 6, hy: 0.98, feet: 'lungeL' }], [0.52, { az: -4, el: 40, ext: 0.56, wz: 4, we: -108, lean: 18, hy: 0.9, az2: 8, el2: 20, ext2: 0.5 }],
    [0.68, { az: -6, el: 34, ext: 0.54, we: -72, lean: 16, hy: 0.86, wz: 6 }], [0.8, { az: -8, el: 26, ext: 0.5, we: -34, lean: 6, hy: 0.88, wz: 8 }], [0.94, { el: -4, we: 30, lean: 0, hy: 0.84, az: -12, wz: 12, feet: 'wide' }], [1.08, CARRY], [1.2, CARRY], [1.3, { ...CARRY, el: 0, hy: 0.92, lean: -4 }], [1.4, BUMP], [1.58, { ...CARRY, el: 0, hy: 0.92, lean: -4 }], [1.78, BUMP], [1.92, CARRY], [2, CARRY],
    [2.3, { az: -46, el: 30, ext: 0.3, wz: 46, we: 8, az2: 8, el2: 20, ext2: 0.4, lean: -6, hy: 0.76, head: 0, feet: 'lungeL' }], [2.6, { side: 6 }], [2.92, { side: 0, hy: 0.72 }], [3.04, { hz: -0.14, lean: -22, el: 40, we: 16, hy: 0.76, feet: 'deepL' }], [3.24, { hz: 0, lean: -10, head: -14, az2: 14, el2: 62, ext2: 0.26 }], [3.6, { hy: 0.88, feet: 'ready', head: -8 }], [3.84, { head: 0, az2: 50, el2: -20 }]],
  empty: 0.45
}));

// 2. Hold This: she gives it the rocket, pats its head, and walks off with her fingers in her ears.
const PAT = { az2: 0, el2: 44, ext2: 0.54, lean: 8 };
const present = scene('rpg', 2, K, (S) => ({
  it: [[0.3, { lean: 0, head: 0 }], [0.56, { az: -14, el: -6, ext: 0.42, az2: 14, el2: -6, ext2: 0.42, hy: 0.88, lean: -4 }], [0.8, { head: 26 }], [1.05, { head: -16 }], [1.3, { head: -6, hy: 0.88, limp: 0 }], [1.5, { head: 14, hy: 0.78 }], [1.7, { head: -4, hy: 0.86 }], [1.9, { head: 14, hy: 0.78 }], [2.1, { head: -6, hy: 0.88 }],
    [2.4, { headYaw: 24, head: 0 }], [2.65, { headYaw: 0, head: 34, lean: 4 }], [2.9, { head: 34 }], [3, { head: -20, lean: -8, limp: 30 }], [3.14, { limp: -30 }], [3.28, { limp: 30, hy: 0.76, feet: 'wide' }], [3.42, { limp: -20, lean: -14, head: -26 }], [3.5, { limp: 0 }],
    [3.56, { ...FLAIL, Y: 0.8, Z: 1.8, flip: -40, headYaw: 0 }], [3.8, { Y: 4, Z: 4.4, flip: -420, feet: 'split' }], [4.12, { ...FLAT, flip: -808, Z: 6.6 }], [4.2, { Y: -0.56 }], [4.28, { Y: -0.72 }]],
  prop: { id: 'shell', from: 0.44, to: 3.5 },
  her: [[0.22, { az2: -16, el2: 34, ext2: 0.4, lean: 0, yaw: 4 }], [0.34, { az2: -4, el2: 30, ext2: 0.44 }], [0.46, { az2: 4, el2: -4, ext2: 0.56, lean: 14, feet: 'lungeL' }], [0.72, { az2: 40, el2: 10, ext2: 0.4, lean: 0, feet: 'ready', az: -66, el: -44, ext: 0.4, wz: 30, we: 118, side: 0 }], [1, { az2: 20, el2: 40, ext2: 0.4, lean: 2 }],
    [1.3, PAT], [1.5, { ...PAT, el2: 30, lean: 12 }], [1.7, PAT], [1.9, { ...PAT, el2: 30, lean: 12 }], [2.1, { ...PAT, turn: 0, pz: 0 }], [2.35, { turn: 100, az2: 60, el2: -40, ext2: 0.4, lean: 0, feet: 'crossL', pz: -0.2, az: -46, el: 26, ext: 0.3, wz: 40, we: -8 }], [2.55, { turn: 180, pz: -0.6, feet: 'crossR' }], [2.75, { pz: -1, feet: 'crossL' }], [2.95, { pz: -1.4, feet: 'crossR' }],
    [3.2, { turn: 180, pz: -1.6, hy: 0.62, lean: 38, feet: 'together', az2: 60, el2: 50, ext2: 0.24, az: -60, el: 40, ext: 0.26, head: 24 }], [3.5, { hy: 0.56, lean: 46 }], [3.72, { hy: 0.86, lean: -4, az2: 60, el2: -40, ext2: 0.4, headYaw: -40, head: 0, az: -46, el: 26, ext: 0.3 }], [4, { turn: 270, pz: -0.9, headYaw: 0, feet: 'crossR' }], [4.2, { turn: 360, pz: -0.3, feet: 'crossL' }]],
  grab: [{ part: 'hand.L', at: on(() => S.it, 'hand.R', [0.1, 0.06, -0.06]), from: 0.44, to: 0.5, soft: 0.12 }, { part: 'hand.L', at: on(() => S.it, 'head', [0, 0.25, -0.03]), from: 1.32, to: 2.08, soft: 0.14 }],
  empty: 0.42
}));

// 3. Whack-a-Mole: it lifts its head, the tube is there. It waits, looks left, looks right, stands up. Fore.
const DOWN = { ...PRONE, Z: 1.72, head: 10, lean: 0 }, PEEK = { flip: 66, Y: -0.52, Z: 1.62, lean: -26, head: -46, az: -30, el: -20, ext: 0.4, az2: 30, el2: -20, ext2: 0.4 };
const COCK = { az: -20, el: 60, ext: 0.42, wz: 0, we: 70, lean: 4, hy: 0.82, yaw: -10, feet: 'wide', head: 10 }, WHACK = { az: 0, el: -34, ext: 0.52, wz: 0, we: -14, lean: 34, hy: 0.66, yaw: 0, feet: 'wide', head: 0 };
const mole = scene('rpg', 3, BAT, () => ({
  it: [[0.3, { head: -20, lean: -4 }], [0.44, { head: -16 }], [0.5, { hy: 0.6, lean: 34, head: 30, ...LIMP }], [0.7, DOWN], [0.82, DOWN], [1, PEEK], [1.14, PEEK], [1.22, DOWN], [1.38, DOWN], [1.52, PEEK], [1.62, DOWN], [1.7, DOWN], [1.8, PEEK],
    [1.98, DOWN], [2.16, { ...PEEK, headYaw: 40 }], [2.34, { ...PEEK, headYaw: -40 }], [2.6, { ...KNEEL, headYaw: 0, Z: 1.3, az: -40, el: -50, az2: 40, el2: -50 }], [2.86, { head: -14, az: -30, el: 60, az2: 30, el2: 60, ext: 0.4, ext2: 0.4 }], [2.98, { head: -14 }],
    [3.08, { lean: -30, head: -40, Y: 0.6, Z: 2.4, flip: -60, ...FLAIL }], [3.3, { Y: 3.4, Z: 9, flip: -500, feet: 'ball' }], [3.7, { Y: 3, Z: 22, flip: -1500 }]],
  her: [[0.2, { az: -20, el: 60, ext: 0.42, wz: 0, we: 60, lean: -12, hy: 0.92, yaw: -10, feet: 'square' }], [0.45, { az: 0, el: 18, ext: 0.54, wz: 0, we: -16, lean: 24, yaw: 0, feet: 'lungeL' }], [0.6, { el: 10 }], [0.86, COCK], [1, COCK], [1.1, { ...COCK, el: 76 }], [1.2, WHACK], [1.32, { ...WHACK, hy: 0.7 }], [1.48, { ...COCK, el: 76 }], [1.6, WHACK], [1.66, { ...WHACK, hy: 0.7 }], [1.76, COCK], [1.8, COCK],
    [2.1, { ...COCK, el: 50, side: 6 }], [2.4, { az: -40, el: 0, ext: 0.4, wz: -20, we: 60, lean: 0, hy: 0.88, side: -4 }], [2.8, { az: -124, el: 30, ext: 0.48, wz: -40, we: 30, lean: 12, yaw: -40, hx: -0.08, side: 0, feet: [[0.4, 0.2, 0.08], [-0.4, 0.07, -0.08]], head: 8 }],
    [2.99, { az: -4, el: -22, ext: 0.54, wz: 0, we: 6, lean: 26, yaw: -10, hx: 0.04, feet: 'wide', hy: 0.74 }], [3.16, { az: 112, el: 50, ext: 0.48, wz: 40, we: 30, lean: -10, yaw: 40, hx: 0.12, hy: 0.9, feet: [[0.4, 0.07, 0.08], [-0.24, 0.2, 0.08]] }], [3.5, { az: 106, el: 56, lean: -14, head: -12, headYaw: -30 }], [3.74, { lean: 0, head: 0, headYaw: 0 }]]
}));

export const ABUSES_RPG = { abuse_rpg_1: cannon, abuse_rpg_2: present, abuse_rpg_3: mole };
