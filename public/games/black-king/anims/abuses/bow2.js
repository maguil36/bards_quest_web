// abuses/bow2.js: seven more. Times are seconds (stage.js `scene`).
import { KITS } from '../weapons/kits.js';
import { scene, on, hers, FLAT, PRONE, LIMP, FLAIL, SIT } from './stage.js';
const K = KITS.bow;
const DRAWN = (up = 0) => ({ yaw: -64, lean: -2, az2: 2, el2: 15 + up, ext2: 0.62, wz2: -2, we2: -15, cant2: -8, az: -116, el: 62 - up * 0.6, ext: 0.21, wz: 116, we: 0, elbow: 0.75, head: -up * 0.5, headYaw: 4 });
const FLY = { az: -128, el: 24, ext: 0.46, elbow: 0.3 };
const RELAX = { az: -30, el: 40, ext: 0.4, elbow: 0.2, az2: 30, el2: -10, ext2: 0.46, wz2: 0, we2: 0, cant2: 0, yaw: -10, lean: 4, hy: 0.88, feet: 'ready', head: -6, headYaw: 6 };

// 4. Get Back Here: the bow hooks its neck, it runs on the spot, a tug, and an arrow in the seat.
const VA = { az: -70, el: 60, ext: 0.5, az2: 70, el2: -30, ext2: 0.5 }, VB = { az: 70, el: -30, ext: 0.5, az2: -70, el2: 60, ext2: 0.5 };
const FA = [[0.12, 0.5, 0.2], [-0.12, 0.07, -0.2]], FB = [[0.12, 0.07, -0.2], [-0.12, 0.5, 0.2]];
const RA = { ...VA, feet: FA, lean: 22, hy: 0.82, head: -10 }, RB = { ...VB, feet: FB, lean: 22, hy: 0.82, head: -10 };
const CANE = { wz2: 0, we2: 62, cant2: 0 };   // the bow lies level: one end in her hand, the other round its neck
const HOOK = { ...CANE, az2: 4, el2: 6, ext2: 0.56, yaw: -12, lean: 12, hy: 0.86, hz: 0, az: -30, el: -10, ext: 0.42, wz: 0, we: 0, elbow: 0.2, feet: 'lungeL', head: 0, headYaw: 0 };
const LP = { ...CANE, az2: 4, el2: 6, ext2: 0.56, yaw: -22, lean: -16, hy: 0.82, hz: -0.1, az: -110, el: -50, ext: 0.3, wz: 0, we: 0, elbow: 0.6, head: 10, headYaw: -30, feet: 'wide' };
const TUG = { ...LP, ext2: 0.3, el2: 8, lean: -28, hz: -0.24, hy: 0.76, feet: 'deepL', headYaw: 0, head: 0 };
const getBack = scene('bow', 4, K, (S) => ({
  it: [[0.16, { turn: 0, lean: 0, head: 0 }], [0.34, { ...RA, turn: 180, Z: 1.3 }], [0.5, { ...RB, lean: -14, head: 10 }], [0.62, { ...RB, lean: -20 }], [0.85, RA], [1.1, RB], [1.225, RA], [1.35, RB], [1.475, RA], [1.6, RB], [1.7, { ...RB, lean: -34, head: 20, feet: [[0.12, 0.62, 0.62], [-0.12, 0.44, 0.66]], hy: 0.76, ...FLAIL }], [1.85, { ...RA, lean: 6 }], [1.975, RA], [2.1, RB],
    [2.2, RA], [2.3, RB], [2.4, RA], [2.5, RB], [2.6, RA], [2.7, RB], [2.8, { ...RA, lean: 34, Z: 1.9 }], [2.9, { ...RB, Z: 2.3, lean: 30 }], [3, { ...RA, Z: 2.7, lean: 26 }], [3.1, { ...RB, Z: 3, lean: 20 }],
    [3.18, { Y: 0.5, Z: 3.15, lean: -20, head: -40, az: -140, el: -50, ext: 0.34, az2: 140, el2: -50, ext2: 0.34, feet: 'split' }], [3.34, { Y: 1.2, Z: 3.5, lean: -10, feet: FA }], [3.46, { Y: 1.1, Z: 3.9, feet: FB }], [3.58, { Y: 0.8, Z: 4.3, feet: FA, lean: 10 }], [3.82, { ...PRONE, turn: 180, Z: 5 }]],
  prop: { id: 'arrow3', from: 3.1, to: 4.3 },
  her: [[0.22, { ...CANE, we2: 40, az2: 30, el2: 40, ext2: 0.5, lean: 0, yaw: -10, hy: 0.9, feet: 'ready' }], [0.48, HOOK], [0.6, { ...HOOK, lean: 2, ext2: 0.6 }], [1, LP], [1.1, LP], [1.4, { ...LP, head: 16 }], [1.6, LP],
    [1.7, TUG], [1.9, LP], [2.1, LP], [2.4, { ...LP, ext2: 0.62, lean: 0, hz: 0.04, feet: 'lungeL', headYaw: 0, head: 0 }], [2.7, { ...LP, ext2: 0.64, lean: 16, hz: 0.16, az: -150, el: 10, ext: 0.36, elbow: 0.7, feet: 'lungeL', headYaw: 0, head: 0 }],
    [2.78, { ...LP, ext2: 0.4, el2: 10, we2: 40, az: -150, el: 10, ext: 0.36, elbow: 0.7, lean: 0, hz: 0, headYaw: 0, head: 0 }], [2.92, { ...DRAWN(), hy: 0.74, lean: -4, feet: 'lungeL' }], [3.08, { ...DRAWN(), hy: 0.72, lean: -8 }], [3.12, { ...FLY, el2: 14, we2: -34, lean: 8, hy: 0.74 }], [3.5, RELAX], [3.8, { ...RELAX, headYaw: 0 }]],
  ride: { bone: 'neck', at: hers(() => S.her, 'hand.L', [0, -0.16, 0.58]), from: 0.5, to: 2.72, soft: 0.1 },
  nock: [[2.7, 3.1]]
}));

// 5. Cupid: an arrow in the chest, a kneel, a kiss that is not one, and the string.
const KNEEL1 = { feet: 'kneelR', hy: 0.6, side: 0, flip: 0, roll: 0, Y: 0, Z: 1.0 };
const HEART = { ...KNEEL1, az: -22, el: -10, ext: 0.22, az2: 22, el2: -10, ext2: 0.22, lean: 6, head: -8, headYaw: 0 };
const OPEN = { ...KNEEL1, az: 0, el: 20, ext: 0.55, az2: 0, el2: 20, ext2: 0.55, lean: 12, head: -4, headYaw: 0 };
const cupid = scene('bow', 5, K, () => ({
  it: [[0.3, { lean: 0 }], [0.6, { lean: -8, hy: 0.8, az: -10, el: -10, az2: 10, el2: -10, head: -20, headYaw: 0 }], [0.72, { lean: -6, head: -34 }], [0.9, { ...HEART, lean: 6 }], [1.1, OPEN],
    [1.4, HEART], [1.6, OPEN], [1.7, { ...OPEN, side: 6 }], [1.8, { ...OPEN, side: -6, headYaw: 30, head: -14 }], [1.9, { ...HEART, side: 0, headYaw: -10 }], [2.05, { ...HEART, headYaw: 0 }], [2.2, HEART],
    [2.4, { ...HEART, lean: 22, head: -30, headYaw: 0, side: 0 }], [2.7, { ...HEART, lean: 22, head: -30 }], [2.95, { ...HEART, lean: 22, head: -30 }], [3.3, { ...HEART, lean: 22, head: -40, flip: 0 }],
    [3.45, { ...FLAT, flip: -120, Y: 0.9, Z: 2.5, lean: 0 }], [3.7, { flip: -300, Y: 0.6, Z: 4 }], [3.95, { ...FLAT, flip: -448, Z: 5.2 }]],
  prop: { id: 'arrow1', from: 0.6, to: 4.4 },
  her: [[0.22, { az2: 30, el2: 40, ext2: 0.5, wz2: 0, we2: 0, cant2: 0, lean: 0, yaw: -10, hy: 0.9, feet: 'ready', az: -40, el: -20, ext: 0.42 }], [0.3, { ...DRAWN(), feet: 'lungeL', hy: 0.74, lean: 10 }], [0.6, { ...FLY, el2: 14, we2: -34, lean: 8, hy: 0.74 }],
    [0.85, { az: -30, el: 58, ext: 0.3, elbow: 0.3, az2: 20, el2: -20, we2: 0, yaw: -20, lean: 0, hy: 0.88, feet: 'ready' }],
    [1.0, { az: 0, el: -15, ext: 0.24, elbow: 0.5, az2: 30, el2: -20, ext2: 0.4, yaw: -28, lean: 2, hy: 0.9, headYaw: -30, feet: 'crossL', pz: 0.4 }],
    [1.4, { az: 0, el: -15, ext: 0.24, elbow: 0.5, az2: 30, el2: -20, ext2: 0.4, yaw: -28, lean: 2, hy: 0.9, headYaw: -30, feet: 'crossL', pz: 0.4 }],
    [1.7, { feet: 'ready', headYaw: -20 }], [1.8, { az: -8, el: 14, ext: 0.52, elbow: 0.2, lean: 18, hy: 0.84, headYaw: -20, feet: 'lungeL' }], [1.9, { az: 0, el: -15, ext: 0.24, elbow: 0.5, lean: 2, hy: 0.9, feet: 'crossL' }],
    [2.2, { az: 0, el: -15, ext: 0.24, elbow: 0.5, az2: 30, el2: -20, ext2: 0.4, yaw: -28, lean: 2, hy: 0.9, headYaw: -30, feet: 'crossL', pz: 0.4 }],
    [2.42, { lean: 34, hy: 0.7, pz: 0.3, feet: 'lungeL', az: -40, el: -40, ext: 0.4, headYaw: 0 }], [2.6, { lean: 34, hy: 0.7, pz: 0.25, side: 8 }], [2.74, { ...DRAWN(-24), ext2: 0.56, side: 0, pz: 0.04, lean: 4, hy: 0.7, feet: 'lungeL', az: -60, el: 10, ext: 0.4 }],
    [2.95, { ...DRAWN(-24), ext2: 0.6, pz: 0.02, lean: 2, hy: 0.68, feet: 'lungeL' }], [3.26, { ...DRAWN(-24), ext2: 0.6, pz: 0, lean: 0, hy: 0.68, feet: 'lungeL' }], [3.3, { ...FLY, el2: -9, ext2: 0.6, lean: 8, hy: 0.7, pz: 0 }], [3.56, { ...FLY, el2: -20, lean: 0, hy: 0.84 }], [3.74, { ...RELAX, az: -6, el: 20, ext: 0.22, elbow: 0.4, feet: 'square', head: 6 }], [3.94, { ...RELAX, az: -6, el: 14, ext: 0.54, elbow: 0.1, lean: 12, feet: 'square', head: -6 }], [4.2, RELAX]],
  nock: [[0.2, 0.6], [2.95, 3.3, true]]
}));

// 6. Roly-Poly: an arrow through each boot, a push, a flip, and a boot to lie it down. Boots are held still by the solved hip offsets.
const UP = { feet: 'square', lean: 0, head: 0, hy: 0.86, flip: 0, roll: 0, side: 0, Y: 0 };
const TIP = { ...UP, flip: -50, Y: -0.128, Z: 1.678, head: -10 };
const REST6 = { az: -30, el: -10, ext: 0.42, elbow: 0.2, az2: 24, el2: -30, ext2: 0.46, lean: 4, hy: 0.88, yaw: -6, feet: 'ready', pz: 0 };
const AIM_L = { az2: 12, el2: -60, ext2: 0.62, wz2: 0, we2: 0, cant2: 0, az: -116, el: 60, ext: 0.21, wz: 116, we: 0, elbow: 0.75, yaw: -40, lean: 40, hy: 0.7, feet: 'lungeL', headYaw: 4, head: 20 };
const AIM_R = { ...AIM_L, az2: -12, feet: 'lungeR' };
const PUSH = { az: -4, el: 22, ext: 0.56, elbow: 0.1, az2: 20, el2: -20, ext2: 0.4, lean: 14, hy: 0.84, yaw: -14, feet: 'lungeL', pz: 0.3 };
const SLAP = { ...PUSH, az: -4, el: 8, ext: 0.56, elbow: 0.5, lean: 22, hy: 0.8 };
const roly = scene('bow', 6, K, () => ({
  it: [[0.3, { ...UP }], [0.45, { ...UP, head: -30, lean: 6 }], [0.7, { ...UP, head: -20, lean: 6 }], [0.8, { ...UP, head: -34 }], [1.0, { ...UP }], [1.2, { ...UP }],
    [1.35, { ...TIP }], [1.5, { ...TIP }], [1.6, { ...UP }], [1.66, { ...UP, flip: 35, Y: -0.063, Z: 0.689 }], [1.72, { ...UP, flip: -20, Y: -0.021, Z: 1.337, lean: -6 }], [1.85, { ...UP, flip: 8, Y: -0.003, Z: 1.005 }], [2.0, { ...UP, flip: -4 }], [2.2, { ...UP }],
    [2.5, { ...UP, flip: -20, Y: -0.021, Z: 1.337 }], [2.75, { ...UP, flip: -88, Y: -0.384, Z: 2.05, head: 0 }], [2.9, { ...UP, flip: -88, Y: -0.384, Z: 2.05, head: -10 }], [3.05, { ...UP, flip: -88, Y: -0.384, Z: 2.05, head: -10 }],
    [3.12, { flip: -88, Y: 0.5, Z: 1.0, feet: 'tuck' }], [3.4, { flip: -88, Y: 0.6, Z: -2.0, feet: 'tuck' }], [3.7, { flip: -88, Y: 0.4, Z: -4.2, feet: 'tuck' }], [3.9, { ...FLAT, Y: -0.72, Z: -5 }]],
  prop: [{ id: 'bootL', from: 0.45, to: 3.05 }, { id: 'bootR', from: 0.8, to: 3.05 }],
  her: [[0.22, { ...REST6 }], [0.3, { ...AIM_L }], [0.44, { ...AIM_L, lean: 44 }], [0.52, { ...REST6 }], [0.62, { ...AIM_R }], [0.74, { ...AIM_R, lean: 44 }], [0.85, { ...REST6 }], [1.0, { ...REST6 }],
    [1.2, { ...REST6 }], [1.3, { ...PUSH, pz: 0.3 }], [1.35, PUSH], [1.5, PUSH], [1.6, PUSH], [1.7, SLAP], [1.85, { ...REST6, lean: 10 }], [2.2, { ...REST6 }],
    [2.45, { ...REST6, lean: 26, az2: 0, el2: -10, ext2: 0.5, az: -10, el: -20, ext: 0.4 }], [2.6, { ...REST6, px: 0.6, pz: 1.9, turn: 90, lean: 0 }], [2.75, { ...REST6, px: 0.6, pz: 1.9, turn: 90, lean: 30, hy: 0.7, feet: [[0.1, 0.07, -0.2], [-0.12, 0.42, 0.6]] }],
    [2.9, { ...REST6, px: 0.6, pz: 1.9, turn: 90, lean: 30, hy: 0.7, feet: [[0.1, 0.07, -0.2], [-0.12, 0.42, 0.6]], headYaw: 45 }], [3.05, { ...REST6, px: 0.6, pz: 1.9, turn: 90, lean: 30, hy: 0.7, feet: [[0.1, 0.07, -0.2], [-0.12, 0.42, 0.6]], headYaw: 45 }],
    [3.2, { ...REST6, px: 0.6, pz: 1.9, turn: 90, lean: 40, hy: 0.5, feet: 'ready' }], [3.44, { ...REST6, px: 0.6, pz: 1.9, turn: 90, headYaw: 40, head: 10 }], [3.7, { ...REST6, px: 0.5, pz: 1.4, turn: 60, feet: 'crossL' }], [3.86, { ...REST6, px: 0.34, pz: 0.8, turn: 30, feet: 'crossR' }], [4.02, { ...REST6, px: 0.14, pz: 0.3, turn: 10, feet: 'crossL' }], [4.16, { ...REST6, px: 0, pz: 0, turn: 0 }]],
  nock: [[0.2, 0.44], [0.62, 0.74]]
}));

// 7. Archery Lesson: a clap, a walk round the back, a lesson, and a real arrow point blank.
const UPV = { feet: 'square', lean: 0, head: 0, hy: 0.86, flip: 0, roll: 0, side: 0, Y: 0 };
const VS = { ...UPV, az: -84, el: 0, ext: 0.52, az2: 30, el2: 40, ext2: 0.22 };
const REST7 = { az: -30, el: -10, ext: 0.42, elbow: 0.2, az2: 24, el2: -30, ext2: 0.46, lean: 4, hy: 0.88, yaw: -6, feet: 'ready' };
const BEHIND = { ...REST7, px: 0, pz: 1.65, turn: 180, az: -10, el: 10, ext: 0.5, az2: 10, el2: 10, ext2: 0.5, lean: 6, hy: 0.86 };
const LESSON = { ...BEHIND, az: -20, el: 12, ext: 0.52 };
const archery = scene('bow', 7, K, (S) => ({
  it: [[0.3, { ...VS }], [0.5, { ...VS, side: -8, headYaw: 18 }], [0.7, { ...VS }], [1.2, { ...VS }],
    [1.45, { ...VS, el2: 70, az2: 20, ext2: 0.2 }], [1.7, { ...VS, feet: 'wide', Y: -0.1, hy: 0.8, el2: 40, az2: 30, ext2: 0.22 }], [1.95, { ...VS, head: -20, feet: 'square', Y: 0 }], [2.2, { ...VS }],
    [2.4, { ...VS, head: 10 }], [2.6, { ...VS, head: -6 }], [2.9, { ...VS, head: -6 }], [3.05, { ...VS, head: -6 }],
    [3.3, { ...VS, Y: 1.0, Z: 2.5, lean: -12, head: -6 }], [3.6, { ...VS, Y: 0.3, Z: 4.5, lean: -16 }], [3.9, { ...FLAT, Z: 7 }]],
  prop: { id: 'arrow1', from: 3.05, to: 4.3 },
  her: [[0.3, { ...REST7 }], [0.5, { az: 0, el: 18, ext: 0.55, elbow: 0.3, az2: 24, el2: -30, ext2: 0.46, lean: 8, hy: 0.84, feet: 'lungeL', pz: 0.5 }], [0.7, { ...REST7, pz: 0.5 }],
    [0.9, { ...REST7, px: 0.6, pz: 0.8, turn: 40 }], [1.1, { ...REST7, px: 0.6, pz: 1.4, turn: 130 }], [1.1, BEHIND], [1.2, LESSON], [1.45, LESSON], [1.7, { ...LESSON, feet: [[0.1, 0.07, -0.1], [-0.1, 0.2, 0.55]], lean: 0 }], [1.95, { ...LESSON, feet: 'ready', az: -26, el: 8 }], [2.2, LESSON],
    [2.4, { ...LESSON, az: -10, el: 25, ext: 0.55, lean: 8 }], [2.5, { ...REST7, px: 0.6, pz: 1.2, turn: 270 }], [2.7, { ...REST7, px: 0.6, pz: -0.3, turn: 360 }], [2.8, { ...DRAWN(), px: 0, pz: -0.3, turn: 360, hy: 0.74, feet: 'lungeL' }],
    [3.05, { ...DRAWN(), px: 0, pz: -0.3, turn: 360, hy: 0.74, feet: 'lungeL' }], [3.2, { ...FLY, el2: 14, we2: -34, lean: 8, hy: 0.74 }], [3.5, RELAX], [3.65, { az: 0, el: 15, ext: 0.22, az2: 0, el2: 15, ext2: 0.22 }], [3.8, { az: 0, el: 15, ext: 0.22, az2: 0, el2: 15, ext2: 0.22 }], [4.1, RELAX]],
  grab: [{ part: 'hand.L', at: on(() => S.it, 'hand.L'), from: 1.2, to: 2.45, soft: 0.12 }, { part: 'hand.R', at: on(() => S.it, 'hand.R'), from: 1.2, to: 2.45, soft: 0.12 }],
  nock: [[2.8, 3.05]]
}));

// 8. Swing Set: the bow level between her hands, string up, and a pawn on the string with its back to her.
const SEATED = { turn: 180, hy: 0.86, side: 0, head: 0, headYaw: 0, X: 0, Y: 0, az: -34, el: 78, ext: 0.5, az2: 34, el2: 78, ext2: 0.5 };
const BACKV = { ...SEATED, lean: 24, flip: 0, feet: [[0.14, 0.34, -0.12], [-0.14, 0.34, -0.12]], Z: 0.7 }, FWDV = { ...SEATED, lean: -30, head: -10, feet: [[0.14, 0.94, 0.72], [-0.14, 0.94, 0.72]], Z: 1.3 };
const SEATH = { wz2: 0, we2: -88, cant2: 90, az2: -8, wz: 0, we: 0, elbow: 0.2, yaw: 0, side: 0, head: 0, headYaw: 0, pz: 0 };
const BACKH = { ...SEATH, el2: -34, ext2: 0.4, az: 8, el: -34, ext: 0.4, lean: -10, hz: -0.14, hy: 0.84, feet: 'wide' }, FWDH = { ...SEATH, el2: -2, ext2: 0.58, az: 8, el: -2, ext: 0.58, lean: 16, hz: 0.16, hy: 0.86, feet: 'lungeL' };
const swing = scene('bow', 8, K, (S) => ({
  it: [[0.2, { turn: 0 }], [0.42, { turn: 180, lean: 0, head: 0, Z: 1.2 }], [0.52, { ...SEATED, lean: 30, ...FLAIL, feet: [[0.14, 0.3, 0.5], [-0.14, 0.3, 0.5]] }], [0.8, FWDV], [1.1, BACKV], [1.35, FWDV], [1.6, BACKV], [1.85, FWDV], [2.1, BACKV],
    [2.34, { ...FWDV, lean: -46 }], [2.62, { ...BACKV, lean: 50, head: 20 }], [2.9, { ...FWDV, lean: -40, head: -30, ...FLAIL }], [3.1, { Y: 1.9, Z: 2.4, flip: -160 }], [3.3, { Y: 2.3, Z: 3.6, flip: -420 }], [3.5, { Y: 1.6, Z: 4.8, flip: -680 }], [3.7, { ...PRONE, turn: 180, flip: -632, Z: 6 }]],
  ride: { bone: 'hips', at: hers(() => S.her, 'hand.L', [-0.06, 0.2, 0]), from: 0.52, to: 2.9, soft: 0.12 },
  her: [[0.26, { ...SEATH, el2: -50, ext2: 0.4, az: 8, el: -50, ext: 0.4, lean: 20, hz: -0.1, hy: 0.7, feet: 'ready' }], [0.5, { ...SEATH, el2: -40, ext2: 0.56, az: 8, el: -40, ext: 0.56, lean: 26, hz: 0.1, hy: 0.76, feet: 'lungeL' }], [0.8, FWDH], [1.1, BACKH], [1.35, FWDH], [1.6, BACKH], [1.85, FWDH], [2.1, BACKH],
    [2.34, { ...FWDH, el2: 24, el: 24 }], [2.62, { ...BACKH, el2: -44, el: -44, ext2: 0.46, ext: 0.46, lean: -26, hz: -0.26, hy: 0.74, feet: 'deepL' }], [2.88, { ...FWDH, el2: 50, el: 50, ext2: 0.6, ext: 0.6, lean: 10, hz: 0.24, hy: 0.98, feet: 'lungeL' }], [3.1, { ...FWDH, el2: 56, el: 56, lean: 0, hy: 0.96, head: -10 }],
    [3.5, { ...SEATH, el2: -20, ext2: 0.46, az: 8, el: -20, ext: 0.46, lean: 0, hz: 0, hy: 0.88, feet: 'square', side: 6, head: 6 }], [3.9, { side: -6, head: 10, el2: -26, el: -26 }], [4.2, RELAX]]
}));

// 9. Wheel of Fortune: a kick, a wheel, two swats, a stop, and a boot.
const WHEEL = { az: -90, el: 0, ext: 0.6, az2: 90, el2: 0, ext2: 0.6, feet: [[0.5, 0.45, 0.05], [-0.5, 0.45, -0.05]], Y: 0.15, Z: 1.35, lean: 0, side: 0, flip: 0, hy: 0.86, head: 0, headYaw: 0 };
const SIDE9 = { yaw: -80, lean: 4, hy: 0.86, feet: 'ready', az: -20, el: 130, ext: 0.45, az2: 40, el2: -20, ext2: 0.5, elbow: 0.2, pz: 0.3 };
const SWAT = { ...SIDE9, az2: 5, el2: -5, ext2: 0.56, lean: 10 };
const wheel = scene('bow', 9, K, () => ({
  it: [[0.38, { roll: -360 }], [0.46, { roll: -340, feet: [[0.5, 0.45, 0.05], [-0.1, 0.5, -0.05]], ...FLAIL }], [0.56, { ...WHEEL, roll: -270, Y: 0.0 }], [0.7, { ...WHEEL, roll: -180, Y: 0.1 }], [1.0, { ...WHEEL, roll: 0 }], [1.25, { ...WHEEL, roll: 210 }], [1.5, { ...WHEEL, roll: 360 }], [1.75, { ...WHEEL, roll: 540 }], [2.0, { ...WHEEL, roll: 720 }],
    [2.3, { ...WHEEL, roll: 900 }], [2.55, { ...WHEEL, roll: 1140 }], [2.7, { ...WHEEL, roll: 1260 }], [3.05, { ...WHEEL, roll: 1260 }], [3.2, { ...WHEEL, roll: 1400, Y: 1.2, Z: 2.5 }], [3.6, { ...FLAT, roll: 1800, Z: 5 }]],
  her: [[0.4, { ...SIDE9, feet: 'stompR' }], [0.5, { ...SIDE9, feet: [[0.1, 0.07, -0.1], [-0.1, 0.5, 0.75]], lean: -10, hy: 0.84 }], [0.7, { ...SIDE9, pz: 0.3 }], [1.0, SIDE9], [1.1, SIDE9],
    [1.2, { ...SIDE9, az2: 40, el2: -20 }], [1.25, SWAT], [1.4, { ...SIDE9 }], [1.7, { ...SIDE9 }], [1.75, SWAT], [1.9, { ...SIDE9 }], [2.0, SIDE9],
    [2.3, { ...SIDE9, lean: 24, pz: 0.6, feet: 'lungeL', head: 10, headYaw: 10 }], [2.7, { ...SIDE9, lean: 24, pz: 0.6, feet: 'lungeL', head: 10, headYaw: 10 }], [2.85, { ...SIDE9, az: -30, el: 140, ext: 0.5, lean: 10, pz: 0.5 }],
    [3.0, { ...SIDE9, az: -30, el: 140, ext: 0.5, lean: 10, pz: 0.5 }], [3.05, { ...SIDE9, az: -30, el: 140, feet: [[0.1, 0.07, -0.1], [-0.1, 0.4, 0.9]], lean: -26, pz: 0.5 }], [3.2, { ...SIDE9, lean: -22, pz: 0.5, feet: 'ready' }], [3.6, RELAX], [4.1, RELAX]],
  nock: []
}));

// 10. Bullseye: a tap, a stoop, two little taps, a long draw, and a shot from four paces back.
const TOES = { turn: 180, lean: 100, hy: 0.7, Z: 1.5, feet: 'together', az: -5, el: -88, ext: 0.5, az2: 5, el2: -88, ext2: 0.5, head: -20, side: 0, X: 0 };
const bullseye = scene('bow', 10, K, () => ({
  it: [[0.4, { lean: 0, turn: 0 }], [0.5, { head: 10, headYaw: 0, turn: 0, side: 0 }], [0.66, { turn: 180 }], [0.8, { ...TOES }], [1.0, { ...TOES, X: 0 }], [1.2, { ...TOES, X: 0.12 }], [1.4, { ...TOES, X: 0 }], [1.6, { ...TOES, X: -0.12 }], [1.8, { ...TOES, X: 0 }],
    [2.0, { ...TOES }], [2.3, { ...TOES, head: -40 }], [3.0, { ...TOES, head: -40 }], [3.08, { turn: 180, lean: 40, hy: 0.7, Z: 1.5, Y: 0 }], [3.3, { lean: -4, Y: 1.4, Z: 1.4, az: -170, el: -40, ext: 0.4, az2: 170, el2: -40, ext2: 0.4, feet: 'tuck', head: -20 }],
    [3.5, { Y: 1.5, Z: 1.8, feet: [[0.1, 0.9, 0.5], [-0.1, 0.6, 0.1]] }], [3.7, { Y: 1.2, Z: 2.2, feet: [[0.1, 0.6, 0.1], [-0.1, 0.9, 0.5]] }], [3.9, { Y: 0.4, Z: 2.5, feet: 'tuck' }], [4.1, { ...PRONE, Z: 2.6 }]],
  prop: { id: 'arrow3', from: 3.0, to: 4.1 },
  her: [[0.3, { ...REST7 }], [0.4, { az2: 0, el2: 4, ext2: 0.6, yaw: -20, lean: 16, hy: 0.84, feet: 'lungeL', pz: 0, az: -40, el: 30, ext: 0.3 }], [0.6, { az2: 0, el2: 4, ext2: 0.6, yaw: -20, lean: 16, hy: 0.84, feet: 'lungeL', pz: 0, az: -40, el: 30, ext: 0.3 }],
    [0.9, { ...REST7, pz: 0.3 }], [1.0, { az2: 0, el2: -55, ext2: 0.6, lean: 20, hy: 0.8, yaw: -20, pz: 0.3, feet: 'lungeL', az: -10, el: 10, ext: 0.55, elbow: 0.1, head: -10, headYaw: 20 }],
    [1.2, { az2: 12, el2: -55, ext2: 0.6, lean: 20, hy: 0.8, yaw: -20, pz: 0.3, feet: 'lungeL', az: -10, el: 10, ext: 0.55, elbow: 0.1, head: -10, headYaw: 20 }],
    [1.4, { az2: 0, el2: -55, ext2: 0.6, lean: 20, hy: 0.8, yaw: -20, pz: 0.3, feet: 'lungeL', az: -10, el: 10, ext: 0.55, elbow: 0.1, head: -10, headYaw: 20 }],
    [1.6, { az2: -12, el2: -55, ext2: 0.6, lean: 20, hy: 0.8, yaw: -20, pz: 0.3, feet: 'lungeL', az: -10, el: 10, ext: 0.55, elbow: 0.1, head: -10, headYaw: 20 }],
    [1.8, { az2: 0, el2: -55, ext2: 0.6, lean: 20, hy: 0.8, yaw: -20, pz: 0.3, feet: 'lungeL', az: -10, el: 10, ext: 0.55, elbow: 0.1, head: -10, headYaw: 20 }],
    [2.0, { ...REST7, pz: 0.3 }], [2.5, { ...DRAWN(), pz: -1.6, feet: 'ready', lean: -6, hy: 0.86 }], [2.9, { ...DRAWN(), pz: -1.6, feet: 'ready', lean: -6, hy: 0.86 }],
    [3.0, { ...FLY, el2: 14, we2: -34, lean: 8, hy: 0.74, pz: -1.6 }], [3.4, { ...RELAX, pz: -1.6 }], [3.7, { ...RELAX, pz: -0.8 }], [3.9, { ...RELAX, az2: -140, el2: 60, ext2: 0.36, wz2: 0, we2: 0, cant2: 0, pz: 0 }], [4.1, { ...RELAX, az2: -140, el2: 60, ext2: 0.36, pz: 0 }]],
  nock: [[2.5, 3.0]]
}));

export default { abuse_bow_4: getBack, abuse_bow_5: cupid, abuse_bow_6: roly, abuse_bow_7: archery, abuse_bow_8: swing, abuse_bow_9: wheel, abuse_bow_10: bullseye };
