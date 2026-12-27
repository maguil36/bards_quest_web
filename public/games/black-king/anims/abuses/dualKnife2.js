// abuses/dualKnife2.js: seven more. Times are seconds (stage.js `scene`).
import { KITS } from '../weapons/kits.js';
import { scene, on, hers, FLAT, PRONE, KNEEL, LIMP, FLAIL } from './stage.js';
const K = KITS.dualKnife;

// 4. Chopsticks: picked up by the head, dipped twice, and not hungry after all.
const WIND = { az: -95, el: 5, ext: 0.5, wz: 95, we: 0, az2: 95, el2: 5, ext2: 0.5, wz2: -95, we2: 0, lean: -10, hy: 0.84, feet: 'ready', side: 0, head: 0, turn: 0, pz: 0 };
const CLAP = { az: -14, el: 8, ext: 0.5, wz: 14, we: 0, az2: 14, el2: 8, ext2: 0.5, wz2: -14, we2: 0, lean: 6, hy: 0.9, feet: 'square', side: 0, head: 0, turn: 0, pz: 0 };
const UP = { az: -14, el: 45, ext: 0.5, wz: 14, we: 0, az2: 14, el2: 45, ext2: 0.5, wz2: -14, we2: 0, lean: -6, hy: 0.92, feet: 'square', side: 0, head: -6, turn: 0, pz: 0 };
const UPWIND = { ...UP, el: 60, el2: 60, lean: -12, hy: 1.0 };
const DOWN = { az: -14, el: -28, ext: 0.5, wz: 14, we: 0, az2: 14, el2: -28, ext2: 0.5, wz2: -14, we2: 0, lean: 26, hy: 0.7, feet: 'square', side: 0, head: 0, turn: 0, pz: 0 };
const NOSE = { az: -15, el: 22, ext: 0.36, wz: 15, we: 0, az2: 15, el2: 22, ext2: 0.36, wz2: -15, we2: 0, lean: -16, hy: 0.9, feet: 'square', side: 0, head: 10, turn: 0, pz: 0 };
const SWING = { az: 60, el: 35, ext: 0.5, wz: 0, we: 0, az2: 60, el2: 35, ext2: 0.5, wz2: 0, we2: 0, lean: 0, hy: 0.88, feet: 'wide', side: 0, head: 0, turn: 0, pz: 0 };
const THROW = { az: 150, el: 70, ext: 0.5, wz: 0, we: 0, az2: 140, el2: 70, ext2: 0.5, wz2: 0, we2: 0, lean: -26, hy: 0.9, feet: 'square', side: 0, head: -10, headYaw: 70, turn: 0, pz: 0 };
const WIPE = (x) => ({ az: -22 + x * 12, el: 6, ext: 0.44, wz: 0, we: 40 + x * 30, az2: 22 - x * 12, el2: 6, ext2: 0.44, wz2: 0, we2: -40 - x * 30, lean: 6, hy: 0.86, feet: 'square', side: 0, head: 0, headYaw: 0, turn: 0, pz: 0 });
const END = { az: -50, el: 30, ext: 0.44, wz: 0, we: 60, az2: 50, el2: 30, ext2: 0.44, wz2: 0, we2: 60, lean: -10, hy: 0.9, feet: 'wide', side: 6, head: -8, headYaw: 0, turn: 0, pz: 0 };
// The victim: standing, up in the air (hanging by the head), down on its knees, and gone.
const VSTAND = { ...LIMP, hy: 0.84, lean: 0, head: 0, side: 0, feet: 'ready' };
const V_UP = { ...FLAIL, hy: 0.9, lean: 0, head: 10, headYaw: 0, side: 0, feet: 'together' };
const V_DOWN = { ...KNEEL, ...LIMP, lean: 50, head: 20, headYaw: 0, side: 0 };
const V_REL = { ...FLAIL, X: 0.5, Y: 0.7, Z: 0.35, flip: 0, lean: -10, head: -10, headYaw: 0, side: 0 };

const four = scene('dualKnife', 4, K, (S) => {
  // The two blade tips, averaged: the point the victim's head is pinched on.
  const tipMid = (t) => { const a = hers(() => S.her, { hand: 'R', along: 0.66 })(t), b = hers(() => S.her, { hand: 'L', along: 0.66 })(t); return [0, 1, 2].map((i) => (a[i] + b[i]) / 2); };
  return {
    it: [[0.46, VSTAND], [0.5, VSTAND], [0.55, { ...VSTAND, head: -34, lean: -10, side: 4 }], [0.66, { ...VSTAND, head: 8, lean: 8, side: -3 }], [0.8, V_UP], [1.1, V_UP], [1.35, V_DOWN], [1.6, V_UP], [1.85, V_DOWN], [1.95, V_UP], [2.1, V_UP],
      [2.35, { ...V_UP, headYaw: 30, head: 30, side: 4 }], [2.5, { ...V_UP, headYaw: -30, side: -4 }], [2.65, { ...V_UP, headYaw: 30, head: 20 }], [2.85, { ...V_UP, headYaw: 0, lean: -10 }], [3.02, { ...V_UP, lean: -10 }],
      [3.1, V_REL], [3.16, { ...V_REL, lean: -30, head: -40 }], [3.4, { ...V_REL, X: 0.2, Y: 1.4, Z: -1.2, flip: -190, lean: -10, head: -20 }], [3.62, { X: 0, Y: 0.5, Z: -2.4, flip: -330, lean: 0, head: 0, ...FLAIL }], [3.92, { ...FLAT, Y: -0.66, Z: -3 }]],
    her: [[0.24, WIND], [0.3, WIND], [0.4, CLAP], [0.62, CLAP], [0.8, UP], [1.1, UP], [1.2, UPWIND], [1.35, DOWN], [1.6, UP], [1.7, UPWIND], [1.85, DOWN], [1.95, UP], [2.1, UP],
      [2.3, NOSE], [2.6, { ...NOSE, headYaw: 30 }], [2.7, { ...NOSE, headYaw: -30 }], [2.8, NOSE], [2.85, SWING], [3.0, SWING], [3.1, SWING], [3.16, THROW], [3.3, { ...THROW, az: 120, headYaw: 90 }],
      [3.5, WIPE(0)], [3.62, WIPE(1)], [3.74, WIPE(0)], [3.86, WIPE(1)], [4.0, END], [4.2, END]],
    ride: { bone: 'head', at: tipMid, from: 0.6, to: 3.0, soft: 0.12 },
  };
});

// 5. Drum Solo: an elbow in the belly, a drum roll on its head and shoulder, a twirl, and the cymbals.
const REST_H = { az: -20, el: 20, ext: 0.5, wz: 20, we: 0, az2: 20, el2: 20, ext2: 0.5, wz2: -20, we2: 0, lean: 2, hy: 0.86, feet: 'square', side: 0, head: 0, turn: 0, pz: 0 };
const DH = { ...REST_H, az: -12, el: -50, wz: 0, we: -55, hy: 0.8, lean: 8, head: 10 };                // right blade on its head
const DS = { ...REST_H, az2: 30, el2: -40, wz2: 0, we2: -55, hy: 0.8, lean: 8, head: 10 };            // left blade on its shoulder
const DR = { ...REST_H, hy: 0.9, lean: 4, head: -4 };                                              // back up after a hit
const DW = { ...REST_H, el: 40, el2: 40 };                                                         // the wind-up
const TW = { ...REST_H, az: -10, el: 100, ext: 0.42, az2: 10, el2: 100, ext2: 0.42, lean: -8, hy: 0.92, head: -10 };
const OUT = { ...REST_H, az: -82, el: 10, ext: 0.48, az2: 82, el2: 10, ext2: 0.48, lean: -10, hy: 0.92, feet: 'together', pz: 0.2 };
const CYM = { ...REST_H, az: -14, el: 8, wz: 14, az2: 14, el2: 8, wz2: -14, lean: 2, hy: 0.9, feet: 'square', pz: 0 };
const VB = { hy: 0.62, lean: 80, head: 0, headYaw: 0, side: 0, az: -15, el: -30, ext: 0.45, az2: 15, el2: -30, ext2: 0.45, wz: 0, we: 0, wz2: 0, we2: 0, feet: 'ready', Z: 0.95, flip: 0, roll: 0, Y: 0 };
const STIFF = { ...VB, hy: 0.86, lean: 0, az: -4, el: -80, ext: 0.45, az2: 4, el2: -80, ext2: 0.45, feet: 'together', Z: 1.1 };
const five = scene('dualKnife', 5, K, () => ({
  it: [[0.42, { ...STIFF, lean: 0, Z: 1.1, az: -20, el: -60, az2: 20, el2: -60 }], [0.5, VB], [0.8, VB], [1.0, VB],
    [1.15, { ...VB, head: 18 }], [1.22, VB], [1.35, { ...VB, side: 8, head: 4 }], [1.42, VB], [1.55, { ...VB, head: 18 }], [1.62, VB], [1.8, VB],
    [2.4, VB], [2.7, { ...VB, lean: 40, hy: 0.72 }], [2.9, STIFF], [2.93, STIFF], [2.97, { ...STIFF, head: -16 }], [3.0, { ...STIFF, headYaw: 30 }], [3.08, { ...STIFF, headYaw: -30 }], [3.16, { ...STIFF, headYaw: 30 }],
    [3.24, { ...STIFF, headYaw: -30 }], [3.32, { ...STIFF, headYaw: 30 }], [3.4, { ...STIFF, headYaw: -30 }], [3.46, { ...STIFF, headYaw: 0 }], [3.52, { ...STIFF, lean: -16, hy: 0.72 }], [3.7, { ...FLAT, Y: -0.66, Z: 1.5 }]],
  her: [[0.3, { ...REST_H, az: -50, el: 10, ext: 0.4, az2: 40, el2: 0, lean: -10, pz: 0 }], [0.42, { ...REST_H, az: -5, el: 0, ext: 0.3, lean: 14, hy: 0.8, feet: 'lungeL', pz: 0.3 }], [0.55, REST_H], [0.8, REST_H],
    [1.0, REST_H], [1.1, DW], [1.15, DH], [1.22, DR], [1.3, DW], [1.35, DS], [1.42, DR], [1.5, DW], [1.55, DH], [1.62, DR], [1.7, { ...DR, az: -12, el: -16 }], [1.76, { ...DR, az2: 30, el2: -16 }], [1.8, REST_H],
    [1.95, TW], [2.2, { ...TW, we: 180, we2: -180 }], [2.4, { ...TW, we: 360, we2: -360 }], [2.5, { ...DH, az2: 4, el2: -46, we2: -55 }], [2.56, { ...DR, el: 30, el2: 30 }], [2.62, { ...DH, az2: 4, el2: -46, we2: -55 }], [2.68, { ...DR, el: 30, el2: 30 }], [2.74, { ...DH, az2: 4, el2: -46, we2: -55 }],
    [2.74, OUT], [2.8, { ...OUT, az: -96, az2: 96, lean: -14, pz: 0 }], [2.86, CYM], [3.05, CYM], [3.2, { ...OUT, pz: 0, az: -85, el: 35, az2: 85, el2: 35 }], [3.5, { ...OUT, pz: 0, az: -85, el: 35, az2: 85, el2: 35 }],
    [3.7, { ...OUT, pz: 0, az: -80, el: 30, az2: 80, el2: 30, lean: 36, hy: 0.7 }], [3.85, { ...OUT, pz: 0, lean: 30, hy: 0.74 }], [4.0, { ...REST_H, pz: 0, lean: 0, az: -40, el: 40, az2: 40, el2: 40, wz: 0, wz2: 0 }]],
}));

// 6. Matador: it charges, she is not there. It charges again. The third time she leaves a foot behind.
const STAND_M = { az: -30, el: -15, ext: 0.42, wz: 0, we: 40, az2: 30, el2: -15, ext2: 0.42, wz2: 0, we2: -40, lean: -6, hy: 0.9, feet: 'together', side: 0, head: 0, yaw: 0, turn: 0, pz: 0 };
const STAND_T = { ...STAND_M, turn: 360 };
const CAPE_S = { ...STAND_M, az: -10, el: 0, ext: 0.5, we: 0, yaw: 0 };
const CAPE = { ...STAND_M, az: -150, el: 20, ext: 0.5, we: 0, yaw: -40, side: 10 };
const CAPE_HIT = { ...CAPE, az: -110, el: 6 };
const FLOUR = { ...STAND_M, az: -10, el: 100, ext: 0.4, we: 0, turn: 150, lean: -10, hy: 0.94, feet: 'square' };
const LEG = { ...STAND_M, az: -20, el: 60, ext: 0.4, we: 0, turn: 150, feet: 'wide', hy: 0.94, lean: -4 };
const BOW = { ...STAND_T, az: -80, el: 30, ext: 0.5, we: 60, az2: 80, el2: 30, ext2: 0.5, we2: 60, lean: 40, hy: 0.7 };
const MA = { X: 0, Z: 1.5, lean: 30, head: 30, hy: 0.8, feet: 'ready', turn: 0, side: 0, headYaw: 0 };
const PAST = { ...MA, X: -0.55, Z: 0.4, lean: 40, head: 20, feet: 'lungeL' };
const SMACK = { ...MA, X: -0.55, Z: -0.2, lean: 10, head: -24, hy: 0.9, feet: 'wide' };
const SHARP = { ...MA, X: -0.55, Z: -1.1, lean: 30, head: 20, feet: 'lungeL' };
const six = scene('dualKnife', 6, K, () => ({
  it: [[0.3, { X: 0, Z: 1.1, lean: 20, head: 30, hy: 0.8, feet: 'stompR', turn: 0, side: 0, headYaw: 0 }], [0.36, { feet: 'readyR' }], [0.45, { X: -0.2, Z: 0.9, lean: 40, head: 30, feet: 'lungeL', hy: 0.8 }],
    [0.6, { X: -0.55, Z: 0.15, lean: 36, head: -22, feet: 'lungeL' }], [0.8, { X: -0.7, Z: 1.0, lean: 14, head: 0, feet: 'ready', hy: 0.86 }], [1.0, MA], [1.3, MA], [1.5, PAST], [1.6, SMACK], [1.7, SHARP],
    [1.9, { ...MA, X: 0.2, Z: -1.5, lean: 20, turn: 180, head: 20, hy: 0.86, feet: 'ready' }], [2.05, { ...MA, X: 0.8, Z: -0.2, lean: 30, turn: 270, head: 20, feet: 'lungeL' }], [2.2, { ...MA, turn: 360 }],
    [2.4, { ...MA, turn: 360, feet: 'readyR' }], [2.6, { ...MA, turn: 360, feet: 'ready' }], [2.7, { X: 0, Z: 1.5, lean: 40, head: 20, turn: 360, hy: 0.8, feet: 'lungeL' }], [2.9, { X: 0.4, Z: 0.9, lean: 40, head: 20, turn: 360, hy: 0.8, feet: 'lungeL' }],
    [3.1, { X: 0.35, Z: 0.25, Y: 0.3, flip: 40, lean: 30, head: 20, turn: 360, hy: 0.8, feet: 'ready' }], [3.25, { X: 0.2, Z: -0.6, Y: 0.9, flip: 80, lean: 0, turn: 360 }], [3.45, { X: 0, Z: -1.4, Y: -0.2, flip: 88, lean: 0, turn: 360 }], [3.7, { ...PRONE, Z: -2.6, X: 0 }]],
  her: [[0.3, { ...STAND_M, az: -40, el: -15, we: 40, lean: 6, hy: 0.86 }], [0.42, { ...STAND_M, az: -140, el: 5, ext: 0.42, we: 20, lean: -6, hy: 0.84 }], [0.6, { ...STAND_M, az: -95, el: 5, ext: 0.5, we: 0, lean: 0, hy: 0.9 }], [0.75, STAND_M], [1.0, STAND_M], [1.15, STAND_M],
    [1.3, CAPE_S], [1.5, CAPE], [1.6, CAPE_HIT], [1.7, CAPE], [1.85, STAND_M], [2.2, STAND_M], [2.4, FLOUR], [2.6, FLOUR], [2.95, LEG], [3.05, LEG], [3.5, BOW], [3.8, BOW], [4.1, STAND_T], [4.4, STAND_T]],
  grab: [],
}));

// 7. Autograph: her name across its front in a hurry, and a dot on the i.
const RT = { az: 20, el: 0, ext: 0.45, wz: 20, we: 0, az2: 10, el2: 8, ext2: 0.4, wz2: 0, we2: 0, lean: 6, hy: 0.86, feet: 'square', side: 0, head: 12, headYaw: 0, turn: 0, pz: 0.15 };
const W = (az, el) => ({ ...RT, az, el, wz: -az, we: -el, ext: 0.45 });   // the blade points at the chest; the hand sweeps
const START = W(20, -18);
const STAY = { az: -6, el: -70, ext: 0.44, az2: 6, el2: -70, ext2: 0.44, lean: -2, hy: 0.86, feet: 'ready', head: 0, Z: 1.1, Y: 0, flip: 0, roll: 0, side: 0, headYaw: 0 };
const JERK = { ...STAY, lean: -12, head: -16 };
const PULL = { az: -150, el: 40, ext: 0.45, wz: 150, we: -40, az2: 20, el2: -15, ext2: 0.42, wz2: 0, we2: 0, lean: -4, hy: 0.98, feet: 'together', side: 0, head: 0, headYaw: 0, turn: 0, pz: 0.15 };
const seven = scene('dualKnife', 7, K, (S) => ({
  it: [[0.3, { ...STAY, lean: 30, head: 20, Z: 1.1, hy: 0.8 }], [0.42, { ...STAY, lean: 34, head: 20, hy: 0.8 }], [0.5, STAY], [1.0, STAY],
    [1.15, { ...STAY, lean: -6 }], [1.2, JERK], [1.28, STAY], [1.4, JERK], [1.48, STAY], [1.6, JERK], [1.68, STAY], [1.8, STAY], [2.1, STAY],
    [2.4, { ...STAY, headYaw: 14 }], [2.9, STAY], [2.97, { ...STAY, lean: -26, head: -30, Z: 1.2 }], [3.3, { ...FLAIL, lean: -14, Z: 2.5, head: -10 }], [3.6, { ...FLAIL, lean: -6, Z: 3.7, flip: -40 }], [3.85, { ...FLAT, Z: 4.1 }]],
  her: [[0.3, { ...RT, az: -10, el: 0, az2: 60, el2: 10, ext2: 0.4, lean: 0, pz: 0 }], [0.4, { ...RT, az: -10, el: 0, az2: 60, el2: 10, ext2: 0.4, lean: 2, pz: 0 }], [0.45, { ...RT, az: -10, el: 0, az2: 4, el2: 8, ext2: 0.42, lean: 8, hy: 0.86, feet: 'lungeL', pz: 0.15 }],
    [0.55, RT], [1.0, START], [1.1, W(55, -6)], [1.2, W(22, -22)], [1.3, W(-10, -40)], [1.4, W(0, -22)], [1.5, W(40, -4)], [1.6, W(-28, -24)], [1.7, W(-55, -40)], [1.8, START],
    [2.1, { ...RT, lean: -14, head: -12, side: 0, headYaw: 0 }], [2.25, { ...RT, side: 10, headYaw: -20, head: 14 }], [2.4, { ...RT, side: -10, headYaw: 20, head: 14 }], [2.55, { ...RT, side: 0, headYaw: 0, head: 26, lean: 8 }],
    [2.65, PULL], [2.85, PULL], [2.95, { ...PULL, az: -10, el: 4, ext: 0.56, wz: 10, we: 0, lean: 30, hy: 0.8, feet: 'lungeL', turn: 0 }], [3.05, { ...PULL, az: -40, el: 10, wz: 40, lean: 0, hy: 0.88, feet: 'square', pz: 0.05 }],
    [3.4, { ...RT, az: 4, el: 40, ext: 0.3, wz: 0, we: 60, lean: 0, head: 8, pz: 0, az2: 20, el2: -15 }], [4.0, { ...RT, pz: 0, lean: 0, az: -20, el: -15, ext: 0.42, wz: 0, we: 40 }], [4.2, { ...RT, pz: 0, lean: 0, az: -20, el: -15, ext: 0.42, wz: 0, we: 40 }]],
  grab: [{ part: 'hand.L', at: on(() => S.it, 'shoulder.L', [0, 0, 0]), from: 0.5, to: 2.2, soft: 0.1 }],
}));

// 8. Ticklish: the points, the rolling, and a pat on the belly. She is the one who stops laughing first.
const UPR = { az: -10, el: 0, ext: 0.5, wz: 0, we: 0, az2: 10, el2: 0, ext2: 0.5, wz2: 0, we2: 0, lean: 0, hy: 0.88, feet: 'square', side: 0, head: 0, headYaw: 0, turn: 0, pz: 0 };
const KN = { az: -15, el: 20, ext: 0.4, wz: 0, we: 0, az2: 15, el2: 20, ext2: 0.4, wz2: 0, we2: 0, lean: 25, hy: 0.5, feet: 'kneelR', side: 0, head: 20, headYaw: 0, turn: 0, pz: 0.3 };
const PL = { ...KN, az2: 22, el2: -40, we2: -50, ext2: 0.5, lean: 28 };                           // left points at the left ribs
const PR = { ...KN, az: -22, el: -40, we: -50, ext: 0.5, lean: 28 };                            // right points at the right ribs
const EL = { ...KN, az: -15, el: 40, az2: 15, el2: 40 };                    // elbows up, like a cat
const VA = { ...FLAT, Z: 1.25, roll: 0, feet: 'ball', az: -60, el: 60, az2: 60, el2: 50, headYaw: 20 };
const VB7 = { ...VA, roll: 30, feet: 'tuck', az: -80, el: 20, az2: 80, el2: 10, headYaw: -20 };
const VC = { ...VA, roll: -30, feet: 'tuck', az: -80, el: 20, az2: 80, el2: 10, headYaw: -20 };
const eight = scene('dualKnife', 8, K, (S) => ({
  it: [[0.4, { ...VSTAND, Z: 1.1 }], [0.45, { ...VSTAND, side: 4, lean: 6 }], [0.5, { ...VSTAND, side: 30, lean: 25, head: 10 }], [0.8, { ...FLAT, Z: 1.25 }],
    [1.1, VA], [1.2, VB7], [1.28, VB7], [1.3, VC], [1.4, VA], [1.5, VB7], [1.6, VC], [1.7, VB7], [1.8, VA], [1.9, VA],
    [2.1, VA], [2.4, { ...FLAT, Z: 1.25, az: -20, el: 40, ext: 0.4, az2: 20, el2: 40, ext2: 0.4, feet: 'tuck', headYaw: 0, head: 0 }], [2.45, { ...FLAT, Z: 1.25, az: -20, el: 40, ext: 0.4, az2: 20, el2: 40, ext2: 0.4, feet: 'tuck', head: -20 }], [2.8, { ...FLAT, Z: 1.25, head: -20, az: -20, el: 40, az2: 20, el2: 40, feet: 'tuck' }],
    [3.05, { ...FLAT, Z: 1.25, feet: 'ball', az: -70, el: 70, az2: 70, el2: 70, head: 20 }], [3.2, { ...FLAT, Z: 1.25, Y: -0.66, feet: 'tuck', az: -60, el: 60, az2: 60, el2: 60 }], [3.5, { ...FLAT, Z: 1.25 }]],
  her: [[0.3, { ...UPR, lean: -4 }], [0.38, { ...UPR, az: -60, el: -20, ext: 0.42, lean: -10 }], [0.45, { ...UPR, az: -6, el: 0, ext: 0.5, lean: 8, hy: 0.84, feet: 'lungeL' }], [0.58, { ...UPR, az: -6, el: 0, ext: 0.5, lean: 8, hy: 0.84, feet: 'lungeL' }],
    [0.8, { ...KN, lean: 30, pz: 0.3 }], [1.0, { ...KN }], [1.1, { ...EL }], [1.2, EL], [1.3, PL], [1.4, EL], [1.5, PR], [1.6, EL], [1.7, PL], [1.8, KN], [1.9, KN],
    [2.1, { ...KN, lean: -4, hy: 0.3, feet: 'kneelR', az: -20, el: -20, az2: 20, el2: -20 }], [2.4, { ...KN, lean: -10, hy: 0.5, feet: 'together', az: -20, el: -20, az2: 20, el2: -20, pz: 0.3 }],
    [2.7, { ...KN, lean: -6, hy: 0.5, feet: 'kneelR', az: -8, el: 100, ext: 0.5, az2: 8, el2: 100, ext2: 0.5, pz: 0.3 }], [2.9, { ...KN, lean: -6, hy: 0.5, az: -8, el: 100, az2: 8, el2: 100, pz: 0.3 }],
    [2.95, { ...KN, lean: 36, hy: 0.5, az: -22, el: -30, we: -10, ext: 0.5, az2: 22, el2: -30, we2: -10, ext2: 0.5, pz: 0.3 }], [3.05, { ...KN, lean: 36, hy: 0.5, az: -22, el: -30, we: -10, ext: 0.5, az2: 22, el2: -30, we2: -10, ext2: 0.5, pz: 0.3 }], [3.2, { ...KN, lean: 36, hy: 0.5, az: -22, el: -30, we: -10, ext: 0.5, az2: 22, el2: -30, we2: -10, ext2: 0.5, pz: 0.3 }],
    [3.4, { ...KN, lean: 20, hy: 0.5, az: -20, el: -40, az2: 20, el2: -40, pz: 0.3 }], [3.6, { ...KN, lean: 20, hy: 0.5, az: -10, el: -30, az2: 10, el2: -30, pz: 0.3 }], [3.8, { ...KN, lean: 20, hy: 0.5, az: -20, el: -40, az2: 20, el2: -40, pz: 0.3 }],
    [4.0, { ...UPR, lean: -4, pz: 0 }], [4.2, { ...UPR, lean: -4, pz: 0 }]],
}));

// 9. Aeroplane: on her back with its belly on her boots. It banks, she flies, and then the engine stops.
const LEGS_UP = [[0.1, 0.92, 0.8], [-0.1, 0.92, 0.8]], LEGS_BEND = [[0.12, 1, 0.52], [-0.12, 1, 0.52]], LEGS_IN = [[0.12, 1.14, 0.34], [-0.12, 1.14, 0.34]];
const LYING = { flip: -88, py: -0.72, hy: 0.9, lean: 0, head: 20, headYaw: 0, side: 0, roll: 0, turn: 0, pz: 0, px: 0, feet: LEGS_UP, az: -90, el: 0, ext: 0.5, wz: 0, we: 0, az2: 90, el2: 0, ext2: 0.5, wz2: 0, we2: 0 };
const PLANE = { Z: 0.16, X: 0, Y: 0.3, flip: 84, roll: 0, lean: -12, headYaw: 0, head: -40, az: -88, el: 6, ext: 0.56, az2: 88, el2: 6, ext2: 0.56, side: 0, feet: [[0.14, 0.05, -0.12], [-0.14, 0.05, -0.12]] };
const TILT = (r) => [[0.1, 0.92, 0.8 + r * 0.004], [-0.1, 0.92, 0.8 - r * 0.004]];
const nine = scene('dualKnife', 9, K, (S) => ({
  it: [[0.26, { Z: 1.1, Y: 0, X: 0, flip: 0, roll: 0, lean: 0, feet: 'ready', az: -20, el: -40, az2: 20, el2: -40, side: 0, head: 0, headYaw: 0 }], [0.4, { Z: 0.95, Y: 0.05, lean: 34, head: -10, flip: 10 }],
    [0.5, { ...PLANE, Y: 0.1, Z: 0.5, flip: 50, ...FLAIL }], [0.66, { ...PLANE, Y: 0.36 }], [0.8, PLANE], [1.0, { ...PLANE, headYaw: 40 }], [1.15, { ...PLANE, headYaw: -40 }], [1.3, PLANE],
    [1.5, { ...PLANE, roll: 24, side: 6 }], [1.66, PLANE], [1.74, { ...PLANE, Y: 0.02 }], [1.82, { ...PLANE, Y: 0.5, ...FLAIL }], [1.94, PLANE], [2.12, { ...PLANE, roll: -24, side: -6 }], [2.3, PLANE],
    [2.42, { ...PLANE, side: 5 }], [2.48, { ...PLANE, side: -5 }], [2.54, { ...PLANE, side: 5 }], [2.6, { ...PLANE, side: -5, head: 10, headYaw: 30 }], [2.72, { ...PLANE, head: 40 }], [2.9, { ...PLANE, Y: -0.12, head: 40 }], [3.1, { ...PLANE, Y: -0.16, head: 40 }],
    [3.2, { ...PLANE, Y: 0.5, head: -20 }], [3.4, { Z: -1.2, Y: 2, flip: 300, ...FLAIL, lean: 0, head: 0 }], [3.6, { Z: -3, Y: 1.9, flip: 560 }], [3.8, { ...PRONE, Z: -4.8, flip: 808 }]],
  her: [[0.26, { hy: 0.8, lean: 14, feet: 'lungeL', az: -50, el: 0, ext: 0.4, az2: 50, el2: 0, ext2: 0.4, flip: 0, py: 0, pz: 0, head: 0 }], [0.38, { hy: 0.6, lean: -10, flip: -30, py: -0.2, az: -80, el: 20, az2: 80, el2: 20, feet: [[0.12, 0.3, 0.6], [-0.12, 0.3, 0.6]] }],
    [0.5, { ...LYING, feet: LEGS_BEND }], [0.66, { ...LYING }], [1.0, LYING], [1.3, LYING],
    [1.5, { ...LYING, feet: TILT(24), headYaw: 14 }], [1.66, LYING], [1.74, { ...LYING, feet: LEGS_BEND }], [1.82, LYING], [1.94, LYING], [2.12, { ...LYING, feet: TILT(-24), headYaw: -14 }], [2.3, LYING],
    [2.42, { ...LYING, feet: TILT(12) }], [2.48, { ...LYING, feet: TILT(-12) }], [2.54, { ...LYING, feet: TILT(12) }], [2.6, { ...LYING, feet: TILT(-12) }], [2.74, LYING], [2.9, { ...LYING, feet: LEGS_IN, head: 30 }], [3.1, { ...LYING, feet: LEGS_IN, head: 30 }],
    [3.2, { ...LYING, feet: [[0.1, 1.06, 0.82], [-0.1, 1.06, 0.82]], head: -20 }], [3.42, { ...LYING, feet: [[0.1, 1.2, 0.7], [-0.1, 1.2, 0.7]], head: -30 }], [3.6, { ...LYING, feet: LEGS_IN, head: 0 }], [3.74, { ...LYING, flip: -36, py: -0.34, lean: 10, feet: [[0.14, 0.42, 0.5], [-0.14, 0.42, 0.4]], az: -50, az2: 50 }], [3.86, { ...LYING, flip: -4, py: 0, hy: 0.52, lean: 34, feet: 'ready', az: -40, az2: 40 }],
    [4.0, { hy: 0.88, lean: -4, flip: 0, py: 0, pz: 0, head: 0, feet: 'square', az: -30, el: 60, ext: 0.4, we: -20, az2: 20, el2: -20, ext2: 0.4 }]],
}));


// 10. Behind You: what is that over there? Smack. And that one? Smack. It will not look a third time.
const HER10 = { az: -44, el: -34, ext: 0.38, wz: 0, we: 30, az2: 44, el2: -34, ext2: 0.38, wz2: 0, we2: 30, lean: 2, side: 0, yaw: 0, head: 0, headYaw: 0, hy: 0.88, hz: 0, feet: 'square' };
// s 1: her left arm points, her right one smacks. s -1: the other way round.
const arm10 = (s, a, e, x, w = 0, u = 0) => (s > 0 ? { az2: a, el2: e, ext2: x, wz2: w, we2: u } : { az: -a, el: e, ext: x, wz: -w, we: u });
const POINT10 = (s) => ({ ...HER10, ...arm10(s, 82, 12, 0.62), ...arm10(-s, 50, -30, 0.36, 10, 40), yaw: 16 * s, headYaw: 50 * s, side: 0, lean: 6 });
const BACK10 = (s) => ({ ...HER10, ...arm10(s, 82, 12, 0.6), ...arm10(-s, 118, 16, 0.5, 20), yaw: -30 * s, headYaw: 24 * s, lean: 0, hz: -0.06 });
const SMACK10 = (s) => ({ ...HER10, ...arm10(s, 70, -20, 0.44), ...arm10(-s, 2, 14, 0.52, -16), yaw: 26 * s, lean: 14, hz: 0.12, hy: 0.84, feet: 'lungeL' });
const LOOKS10 = (s) => ({ yaw: -36 * s, headYaw: -58 * s, head: -6, side: 0, lean: 8, hy: 0.86, X: 0, Y: 0, Z: 1.1, flip: 0, feet: 'ready', az: -52, el: -64, ext: 0.46, az2: 52, el2: -64, ext2: 0.46, ...(s > 0 ? { az: -14, el: 60, ext: 0.27 } : { az2: 14, el2: 60, ext2: 0.27 }) });
const SMACKED10 = (s) => ({ ...LOOKS10(s), ...FLAIL, X: 0.2 * s, side: -30 * s, yaw: -60 * s, headYaw: -40 * s, head: 10, hy: 0.78, feet: 'wide' });
const NOPE10 = { yaw: 0, headYaw: 0, head: 4, side: 0, lean: -4, hy: 0.88, X: 0, Y: 0, Z: 1.1, feet: 'square', az: 24, el: -14, ext: 0.27, az2: -24, el2: -8, ext2: 0.27 };
const ten = scene('dualKnife', 10, K, () => ({
  it: [[0.34, { lean: 6, head: 0 }], [0.45, { lean: -10, head: -30, ...FLAIL }], [0.58, { lean: 14, head: 16, az: -8, el: 44, ext: 0.24, az2: 8, el2: 44, ext2: 0.24 }], [0.74, { lean: 12, head: 14 }],
    [0.9, LOOKS10(1)], [1.02, { ...LOOKS10(1), lean: 16 }], [1.17, { ...LOOKS10(1), lean: 16 }], [1.23, SMACKED10(1)], [1.3, SMACKED10(1)], [1.44, LOOKS10(-1)], [1.54, { ...LOOKS10(-1), lean: 16 }], [1.67, { ...LOOKS10(-1), lean: 16 }], [1.73, SMACKED10(-1)], [1.78, SMACKED10(-1)], [1.9, LOOKS10(1)],
    [2.12, NOPE10], [2.24, { ...NOPE10, headYaw: 30 }], [2.36, { ...NOPE10, headYaw: -30 }], [2.48, { ...NOPE10, headYaw: 30 }], [2.6, NOPE10], [2.72, { ...NOPE10, lean: 6, head: -8 }], [3.05, { ...NOPE10, lean: 8, head: -8 }],
    [3.12, { ...NOPE10, lean: -16, head: -60, Y: 0.2, ...FLAIL }], [3.3, { Y: 2.3, head: -60, lean: -10, feet: 'hang' }], [3.46, { Y: 2.9 }], [3.62, { Y: 2, flip: -20 }], [3.8, { ...FLAT, Y: -0.72, Z: 1.4 }], [3.88, { Y: -0.6 }], [3.96, { Y: -0.72 }]],
  her: [[0.3, { ...HER10, az: -60, el: 10, ext: 0.4, wz: -30, yaw: -16 }], [0.45, { ...HER10, az: 2, el: 12, ext: 0.52, wz: -10, yaw: 14, lean: 12, feet: 'lungeL' }], [0.64, HER10],
    [0.9, POINT10(1)], [1.0, POINT10(1)], [1.12, BACK10(1)], [1.2, SMACK10(1)], [1.27, SMACK10(1)], [1.44, POINT10(-1)], [1.52, POINT10(-1)], [1.62, BACK10(-1)], [1.7, SMACK10(-1)], [1.76, SMACK10(-1)], [1.9, POINT10(1)],
    [2.12, { ...HER10, az2: 14, el2: 84, ext2: 0.6, head: -34 }], [2.3, { ...HER10, az2: 14, el2: 84, ext2: 0.6, head: -34 }], [2.4, { ...HER10, az2: 14, el2: 88, ext2: 0.64, head: 0 }], [2.6, { ...HER10, az2: 26, el2: 14, ext2: 0.6, side: -8, head: -4 }], [2.7, { ...HER10, az2: 26, el2: 20, ext2: 0.64, side: -8, head: -4 }], [2.78, { ...HER10, az2: 26, el2: 14, ext2: 0.58, side: -8, head: -4 }],
    [2.95, { ...HER10, hy: 0.52, lean: 34, head: -20, az: -60, az2: 60, feet: 'ready' }], [3.1, { ...HER10, hy: 0.92, lean: -34, feet: 'kickHigh', az: -70, el: 0, az2: 70, el2: 0 }], [3.2, { ...HER10, hy: 0.94, lean: -30, feet: 'kickHigh', az: -70, el: 0, az2: 70, el2: 0 }],
    [3.42, { ...HER10, head: -44, lean: -8 }], [3.6, { ...HER10, head: -30, lean: -6, feet: 'crossL', pz: -0.14 }], [3.8, { ...HER10, head: 20, pz: -0.2 }], [4, { ...HER10, head: 20, side: 8, pz: -0.1 }], [4.2, { ...HER10, pz: 0 }]]
}));

export default { abuse_dualKnife_4: four, abuse_dualKnife_5: five, abuse_dualKnife_6: six, abuse_dualKnife_7: seven, abuse_dualKnife_8: eight, abuse_dualKnife_9: nine, abuse_dualKnife_10: ten };
