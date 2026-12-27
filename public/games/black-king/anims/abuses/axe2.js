// abuses/axe2.js: seven more axe finishers. Times are seconds (stage.js `scene`).
import { KITS } from '../weapons/kits.js';
import { scene, on, hers, FLAT, PRONE, CURL, LIMP } from './stage.js';
const K = KITS.axe;
const K1 = { ...K, mode: 'one' };   // the axe in her right hand, the left free

// 4. Timber: a slap to stiffen it, a chop each side, one finger, and it falls like a tree.
const UP = { feet: 'together', az: -25, el: 75, ext: 0.5, az2: 25, el2: 75, ext2: 0.5, lean: -2, head: -6, headYaw: 0, side: 0, roll: 0, hy: 0.94 };
const L0 = { az: -50, el: -18, ext: 0.42, wz: 0, we: 0, hy: 0.7, lean: 6, yaw: -8, px: -0.45, pz: 0.6, turn: 25, feet: 'ready', az2: 40, el2: 20, ext2: 0.3, head: 0, headYaw: 0 };
const timber = scene('axe', 4, K1, (S) => ({
  it: [[0.5, { head: -10, lean: -4 }], [0.56, UP], [1.0, UP], [1.22, { ...UP, roll: 0 }], [1.25, { ...UP, roll: 6, side: 3, az: -40, az2: 40, el: 50, el2: 50 }], [1.4, { ...UP, roll: 3, side: -2, az: -30, az2: 30 }], [1.6, { ...UP, roll: 2, side: 0 }], [1.72, { ...UP, roll: -2 }], [1.75, { ...UP, roll: -6, side: -3, az: 40, az2: -40, el: 50, el2: 50 }], [1.9, { ...UP, roll: -2, side: 2, az: 30, az2: -30 }], [2.0, UP],
    [2.2, { ...UP, side: 3, headYaw: 6 }], [2.4, { ...UP, side: -3, headYaw: -6 }], [2.6, { ...UP, side: 0, headYaw: 0 }], [2.88, { ...UP, flip: -15, Y: -0.1, lean: 0 }], [3.0, { ...UP, flip: -55, Y: -0.3, Z: 1.2 }], [3.1, { ...FLAT, Z: 1.5 }], [3.2, { ...FLAT, Z: 1.5, Y: -0.6 }], [3.3, { ...FLAT, Z: 1.5 }]],
  her: [[0.2, { az2: 20, el2: 40, ext2: 0.3, head: 14, lean: 6 }], [0.34, { az2: 20, el2: 40, ext2: 0.3, head: 22, lean: 10 }], [0.42, { az2: -40, el2: 0, ext2: 0.3, head: 0, lean: 6, pz: 0.6, feet: 'square' }], [0.5, { az2: 40, el2: 4, ext2: 0.52, lean: 20, hy: 0.82, feet: 'lungeL' }], [0.6, { az2: 40, el2: 6, ext2: 0.46, lean: 8, hy: 0.86, feet: 'square' }],
    [0.9, { px: -0.45, turn: 25, az2: 30, el2: 0, ext2: 0.3, lean: 4 }], [1.0, L0], [1.12, { az: -100, el: -10, ext: 0.44, lean: 24, hy: 0.62, yaw: -20 }], [1.25, { az: -8, el: -22, ext: 0.5, lean: 30, hy: 0.6, yaw: 10, feet: 'lungeL', px: -0.2 }], [1.36, { az: -4, el: -20, ext: 0.42, lean: 22, hy: 0.66, yaw: 0, px: -0.2 }],
    [1.5, { az: -50, el: -10, ext: 0.4, lean: -4, hy: 0.84, px: -0.45, pz: 0.4, az2: 30, el2: 80, ext2: 0.42, head: 12, headYaw: 16, feet: 'square' }], [1.62, { head: 12, headYaw: 16, az2: 30, el2: 80, ext2: 0.42, pz: 0.4 }], [1.65, { az: 90, el: -12, ext: 0.44, lean: -10, hy: 0.6, pz: 0.6, az2: 40, el2: 10, ext2: 0.3, head: 0, headYaw: 0 }],
    [1.75, { az: 6, el: -20, ext: 0.5, lean: 30, hy: 0.6, yaw: -10, feet: 'lungeR' }], [1.9, { az: 0, el: -18, ext: 0.42, lean: 20, hy: 0.7, pz: 0.6 }], [2.0, L0],
    [2.2, { az: -70, el: 30, ext: 0.3, we: 120, lean: -6, hy: 0.86, feet: 'square', az2: 30, el2: 70, ext2: 0.28, head: 10 }], [2.4, { az2: 40, el2: 60, ext2: 0.28, head: 10 }],
    [2.45, { az2: 25, el2: 45, ext2: 0.32, head: 14, headYaw: 8, lean: -2 }], [2.7, { az2: 25, el2: 45, ext2: 0.32, head: 14, headYaw: 8, lean: -2 }],
    [2.8, { az2: 0, el2: 12, ext2: 0.5, pz: 0.6, lean: 20, hy: 0.84, head: 0, headYaw: 0, feet: 'lungeL' }], [2.95, { az2: 0, el2: 12, ext2: 0.5, lean: 26 }], [3.1, { az2: 0, el2: 12, ext2: 0.5, pz: 0.9, lean: 30 }],
    [3.4, { pz: 0.6, lean: 50, hy: 0.7, head: 20, headYaw: 0, az2: -10, el2: -10, ext2: 0.3 }], [3.9, { lean: 26, hy: 0.8, pz: 0.4 }], [3.95, { lean: -8, hy: 0.9, head: -10, pz: 0.2, feet: 'wide', az2: 60, el2: -20, ext2: 0.36 }], [4.1, { px: 0, pz: 0, turn: 0, lean: -6, hy: 0.92, head: -12, headYaw: 0, feet: 'wide', az: -30, el: 40, ext: 0.36, we: 60, az2: 70, el2: -30, ext2: 0.34 }]],
}));

// 5. Coat Hook: the axe head goes in behind its collar, it is hoisted up to hang like a coat, shaken, and torn off.
const HANG = { az: -80, el: 0, ext: 0.5, az2: 80, el2: 0, ext2: 0.5, lean: 0, head: 10, hy: 0.9, feet: 'hang', side: 0, flip: 0, roll: 0, headYaw: 0 };
const HOOK = { az: 20, el: 75, ext: 0.5, wz: 0, we: -140, pz: 0.35, hy: 0.9, lean: 6, feet: 'ready' };
const LIFT = { az: -10, el: 100, ext: 0.5, wz: 0, we: -40, lean: -6, hy: 0.98, feet: 'square', pz: 0.3 };
const coat = scene('axe', 5, K1, (S) => ({
  it: [[0.52, { lean: 20, head: -30 }], [0.8, HANG], [1.1, HANG], [1.3, { ...HANG, az: -100, el: 25, az2: 100, el2: 25, side: 8, head: 30 }], [1.4, { ...HANG, side: -6, head: 14 }], [1.5, HANG], [1.7, { ...HANG, az: -100, el: 25, az2: 100, el2: 25, side: -8, head: 30 }], [1.8, { ...HANG, side: 6, head: 14 }], [1.9, HANG],
    [2.1, HANG], [2.2, { ...HANG, az2: 120, el2: 60, ext2: 0.5, head: 20 }], [2.35, { ...HANG, az2: 100, el2: 40, head: 26, side: -6 }], [2.6, { ...HANG, side: -12, lean: -10 }], [2.8, { ...HANG, side: 14, lean: 10 }],
    [2.98, { ...HANG, flip: 50, Y: 0.1, Z: 1.4 }], [3.12, { ...PRONE, Z: 1.7 }], [3.25, { ...PRONE, Z: 1.7, Y: -0.12 }], [3.4, { ...PRONE, Z: 1.7 }]],
  her: [[0.22, { az: -40, el: 40, ext: 0.44, we: 40, lean: -4, hy: 0.9, feet: 'square' }], [0.36, { az: -20, el: 110, ext: 0.45, we: -30, lean: -10, hy: 0.96, feet: 'ready', pz: 0.2 }], [0.5, HOOK], [0.6, { ...HOOK, lean: 14, hy: 0.86 }], [0.8, LIFT],
    [1.1, LIFT], [1.2, { ...LIFT, lean: 6 }], [1.3, { ...LIFT, hy: 0.6, lean: 26, el: 60, we: -30 }], [1.45, { ...LIFT, lean: -4, head: 24, headYaw: 14 }], [1.6, { ...LIFT, lean: 6 }], [1.7, { ...LIFT, hy: 0.6, lean: 26, el: 60, we: -30 }], [1.82, { ...LIFT, lean: -4, head: 0, headYaw: 0 }], [1.9, LIFT],
    [2.1, { ...LIFT, lean: -6, head: 10 }], [2.35, { az: -90, el: 20, ext: 0.44, we: 40, lean: 0, hy: 0.9, feet: 'square', yaw: -20, pz: 0.3 }], [2.6, { az: -160, el: 20, ext: 0.46, we: 40, lean: 24, hy: 0.7, yaw: -40, feet: 'lungeL' }], [2.8, { az: 180, el: 100, ext: 0.5, we: -40, lean: 20, hy: 0.7, yaw: -20 }],
    [2.95, { az: 0, el: -40, ext: 0.5, we: -20, lean: 40, hy: 0.7, yaw: 0, feet: 'lungeR' }], [3.1, { az: -20, el: 20, we: 0, lean: 10, hy: 0.86, feet: 'square', pz: 0.1 }], [3.4, { az: -30, el: 30, lean: -4, hy: 0.9, pz: 0.1 }], [3.9, { lean: -8, hy: 0.92, head: -10, pz: 0.2, feet: 'wide', az2: 60, el2: -20, ext2: 0.36 }], [4.1, { px: 0, pz: 0, turn: 0, lean: -6, hy: 0.92, head: -12, headYaw: 0, feet: 'wide', az: -30, el: 40, ext: 0.36, we: 60, az2: 70, el2: -30, ext2: 0.34 }]],
  ride: { bone: 'neck', at: hers(() => S.her, { hand: 'R', along: 0.9 }), from: 0.7, to: 2.95, soft: 0.06 },
}));

// 6. Fore: a tap on the head, a very serious address, two practice taps, and a drive that goes into the trees.
const CV = { ...CURL, Z: 0.95, X: 0 };
const ADDR = { turn: -80, pz: 0.66, feet: 'wide', az: -20, el: -40, ext: 0.45, we: 0, cant: 90, lean: 6, hy: 0.84, headYaw: 0, az2: 30, el2: -20, ext2: 0.4 };
const fore = scene('axe', 6, K1, (S) => ({
  it: [[0.52, { head: -40, lean: 20 }], [0.56, { ...CURL, Z: 0.95, X: 0, lean: 30, hy: 0.7 }], [0.64, CV], [0.7, CV], [1.1, CV], [1.3, { ...CV, X: 0.05 }], [1.42, CV], [1.7, { ...CV, X: 0.05 }], [1.82, CV], [1.9, CV],
    [2.95, CV], [3.0, { ...CURL, Z: 1.0, Y: -0.4, flip: 0 }], [3.2, { ...CURL, Z: 2.5, Y: 1.5, flip: 360 }], [3.5, { ...CURL, Z: 7, Y: 3.5, flip: 900 }], [3.9, { ...CURL, Z: 11, Y: 4.5, flip: 1260 }], [4.2, { ...CURL, Z: 14, Y: 5, flip: 1620 }]],
  her: [[0.2, { pz: 0.66, turn: 0, feet: 'ready', az: -20, el: 0, ext: 0.45 }], [0.4, { az: -20, el: 20, ext: 0.45, we: 0, lean: 10, pz: 0.66 }], [0.5, { az: 0, el: 5, ext: 0.5, we: 0, lean: 16, hy: 0.84, feet: 'lungeL' }], [0.66, ADDR],
    [1.1, ADDR], [1.25, { ...ADDR, hy: 0.8, lean: 10, we: -20 }], [1.3, { ...ADDR, el: -55, ext: 0.45, lean: 14, hy: 0.8 }], [1.42, ADDR], [1.5, { ...ADDR, headYaw: 45 }], [1.6, { ...ADDR, headYaw: 0 }], [1.7, { ...ADDR, el: -55, ext: 0.45, lean: 14, hy: 0.8 }], [1.8, { ...ADDR, headYaw: 45 }], [1.9, ADDR],
    [2.2, { ...ADDR, az2: 35, el2: 100, ext2: 0.4, headYaw: 0 }], [2.5, { turn: -80, az: -150, el: 110, ext: 0.5, we: 0, lean: -10, hy: 0.84, feet: 'wide', az2: 40, el2: 90, ext2: 0.4 }], [2.85, { az: -150, el: 110, ext: 0.5, lean: -10, hy: 0.8, feet: 'lungeR' }],
    [2.92, { az: -20, el: -70, ext: 0.5, lean: 30, hy: 0.7, feet: 'lungeL', az2: 30, el2: -20 }], [2.99, { az: -20, el: -75, ext: 0.5, lean: 36, hy: 0.7, feet: 'lungeL', az2: 30, el2: -20 }], [3.14, { az: 150, el: 110, ext: 0.5, lean: -20, hy: 0.8, feet: 'lungeR', turn: -60, az2: 40, el2: 30 }],
    [3.4, { az2: 25, el2: 60, ext2: 0.3, head: 10, lean: -10 }], [3.8, { head: 20, lean: -4, az2: 20, el2: 40, ext2: 0.3 }], [4.1, { px: 0, pz: 0, turn: 0, lean: -6, hy: 0.92, head: -12, headYaw: 0, feet: 'wide', az: -30, el: 40, ext: 0.36, we: 60, az2: 70, el2: -30, ext2: 0.34 }]],
}));

// 7. Row Your Boat: a kick, a seat on its belly, two strokes, a leak, and a boot to the hull.
const SEAT = [[0.17, 0.08, 0.5], [-0.17, 0.08, 0.5]];
const BOAT = { ...FLAT, Z: 1.35 };
const FWD = { az: 0, el: -10, ext: 0.55, wz: 90, we: 0, lean: 40, hy: 0.75, feet: SEAT, head: 0, headYaw: 0 };
const BACK = { az: 0, el: 10, ext: 0.28, wz: 90, we: 0, lean: -20, hy: 0.6, feet: SEAT, head: 0 };
const row = scene('axe', 7, K, (S) => ({
  it: [[0.5, { lean: -4 }], [0.6, BOAT], [1.2, BOAT], [1.4, { ...BOAT, lean: 12 }], [1.6, { ...BOAT, lean: -10 }], [1.9, { ...BOAT, lean: 12 }], [2.2, BOAT],
    [2.6, { ...BOAT, lean: -6 }], [2.9, BOAT], [3.15, { ...BOAT, lean: 40, Y: -0.4 }], [3.4, { ...BOAT, lean: 0, Y: -0.82 }]],
  her: [[0.22, { lean: 0, hy: 0.86, feet: 'ready' }], [0.4, { feet: 'stompR', lean: -14, hy: 0.88, az: -80, el: 0, az2: 80, el2: 0 }], [0.5, { feet: 'kickR', lean: -10, pz: 0.25 }], [0.66, { feet: 'square', lean: 10, pz: 0.3, hy: 0.86 }],
    [0.9, { feet: 'split', pz: 0.8, lean: 6 }], [1.05, { feet: 'split', pz: 1.25, lean: 0, hy: 0.6, py: 0.06, az: -20, el: -40, az2: 20, el2: -40, ext2: 0.4 }], [1.12, { pz: 1.35, hy: 0.3, py: 0.06, lean: -6, feet: SEAT, az: -20, el: -40, az2: 20, el2: -40 }],
    [1.2, { ...FWD }], [1.4, { ...BACK }], [1.5, { ...BACK, head: 6 }], [1.7, { ...FWD }], [1.9, { ...BACK }], [2.2, { ...FWD }],
    [2.4, { ...FWD, headYaw: 50 }], [2.55, { ...FWD, headYaw: -50 }], [2.65, { hy: 0.86, py: 0.24, pz: 1.3, lean: -4, feet: 'ready', az2: 30, el2: 90, ext2: 0.28, headYaw: 0, az: 10, el: 20, we: 0, wz: 90 }],
    [2.85, { py: 1.0, pz: 0.4, feet: 'tuck', az: 180, el: 110, wz: 0, we: 0, lean: -20, az2: 60, el2: 60 }], [3.15, { py: 0, pz: 0.95, hy: 0.6, feet: 'split', az: 0, el: -80, ext: 0.5, wz: 0, we: 0, lean: 30, az2: 40, el2: 10, ext2: 0.3 }],
    [3.4, { py: 0, pz: 0.95, hy: 0.7, lean: 30, az: 0, el: -70, ext: 0.5, az2: 40, el2: 10 }], [3.6, { py: 0, pz: 0.5, hy: 0.86, lean: -4, feet: 'ready', az: -40, el: 10, ext: 0.4, az2: 40, el2: 110, ext2: 0.3 }], [4.1, { px: 0, pz: 0, turn: 0, lean: -6, hy: 0.92, head: -12, headYaw: 0, feet: 'wide', az: -30, el: 40, ext: 0.36, we: 60, az2: 40, el2: 110, ext2: 0.3 }]],
  grab: [],
}));

// 8. Arm Wrestling: it has both hands on her one, she yawns, and then the lift, the slam and the winner's pose.
const AXE_SH = { az: -30, el: 40, ext: 0.32, wz: 0, we: 80, feet: 'ready' };
const GRIP = { az2: 0, el2: 15, ext2: 0.46, lean: 12, hy: 0.76, feet: 'lungeL', yaw: 0 };
const LOOP_V = { az: -8, el: 2, ext: 0.5, az2: 8, el2: 2, ext2: 0.5, lean: 14, hy: 0.8, feet: 'lungeL', head: 0, headYaw: 0 };
const arm8 = scene('axe', 8, K1, (S) => ({
  it: [[0.3, { lean: 0 }], [0.46, { az: -8, el: 0, ext: 0.5, az2: 8, el2: 0, ext2: 0.5, lean: 4, hy: 0.8 }], [0.52, { ...LOOP_V, lean: 10 }], [0.8, LOOP_V], [1.2, LOOP_V], [1.45, { ...LOOP_V, lean: 16, headYaw: 20 }], [1.7, { ...LOOP_V, lean: 22, X: 0.02 }], [1.9, { ...LOOP_V, lean: 18 }], [2.2, LOOP_V],
    [2.45, { ...LOOP_V, lean: 4, head: 16, headYaw: -18 }], [2.7, { lean: -10, hy: 0.6, feet: 'ready', headYaw: 0, head: 8 }], [2.95, { lean: -20, hy: 0.6, feet: 'split', az: -80, el: 40, ext: 0.5, az2: -80, el2: 40, ext2: 0.5, side: 6 }],
    [2.98, { Y: -0.2, flip: 60, lean: -20, feet: 'hang' }], [3.02, { flip: 120, Y: -0.4, feet: 'hang' }], [3.05, { ...FLAT, flip: 200, X: -0.6, Z: 1.1 }], [3.15, { ...FLAT, flip: 272, X: -0.6, Z: 1.1 }], [3.3, { ...FLAT, flip: 272, X: -0.6, Z: 1.1, Y: -0.6 }], [3.42, { ...FLAT, flip: 272, X: -0.6, Z: 1.1 }]],
  her: [[0.22, AXE_SH], [0.44, { ...AXE_SH, az2: 10, el2: 60, ext2: 0.35 }], [0.5, { ...AXE_SH, az2: 0, el2: 20, ext2: 0.46, lean: 6, hy: 0.8, feet: 'lungeL' }], [0.8, { ...AXE_SH, ...GRIP }],
    [1.2, { ...AXE_SH, ...GRIP }], [1.45, { ...AXE_SH, az2: 0, el2: -10, ext2: 0.44, lean: 0, yaw: 20, headYaw: 40, head: 8 }], [1.7, { ...AXE_SH, az2: 0, el2: 15, ext2: 0.46, lean: 22, hy: 0.7 }], [1.9, { ...AXE_SH, ...GRIP, lean: 18 }], [2.2, { ...AXE_SH, ...GRIP }],
    [2.45, { ...AXE_SH, ...GRIP, head: 14, headYaw: -14 }], [2.7, { az: -30, el: 40, ext: 0.32, we: 80, az2: 0, el2: 100, ext2: 0.5, lean: -6, hy: 0.86, feet: 'square', head: 0, headYaw: 0 }], [2.95, { az: -30, el: 40, ext: 0.32, we: 80, az2: -60, el2: -15, ext2: 0.55, lean: 20, hy: 0.7, feet: 'lungeR', pz: 0.3 }],
    [3.05, { az: -30, el: 40, ext: 0.32, we: 80, az2: -60, el2: -15, ext2: 0.55, lean: 20, hy: 0.7, feet: 'lungeR', pz: 0.3 }], [3.4, { az: 0, el: 110, ext: 0.5, we: 0, az2: 0, el2: 110, ext2: 0.5, lean: -6, hy: 0.86, feet: 'square' }], [4.1, { px: 0, pz: 0, turn: 0, lean: -6, hy: 0.92, head: -12, headYaw: 0, feet: 'wide', az: -30, el: 40, ext: 0.36, we: 60, az2: 40, el2: 110, ext2: 0.3 }]],
  ride: { bone: 'hand.R', at: hers(() => S.her, 'hand.L'), from: 0.5, to: 3.0, soft: 0.1 },
}));

// 9. Grindstone: its head is the whetstone. Long strokes, a pedal, a sharp check, and one level cut.
const G = { lean: 78, head: 0, hy: 0.62, X: 0, Z: 1.42, az: -20, el: -60, ext: 0.4, az2: 20, el2: -60, ext2: 0.4, feet: 'wide', headYaw: 0, side: 0 };
// The blade lies on top of its head; both hands on the haft. Away, and back.
const SA = { az: 6, el: -9, ext: 0.32, wz: 0, we: 0, grip: 0.3, az2: 16, el2: -8, ext2: 0.5, pz: -0.36, hz: -0.06, hy: 0.84, feet: [[0.17, 0.07, -0.3], [-0.14, 0.2, 0.3]], lean: 8, yaw: -14, head: 14, headYaw: 0 };
const SB = { ...SA, el: -5, ext: 0.5, hz: 0.1, lean: 22, hy: 0.8, yaw: 8, feet: [[0.17, 0.07, -0.3], [-0.14, 0.07, 0.3]] };
const LOOK = { az: 4, el: 24, ext: 0.3, we: 0, wz: 0, lean: 0, hy: 0.88, hz: 0, yaw: 0, pz: -0.2, feet: 'square', az2: 20, el2: 30, ext2: 0.5, headYaw: 0, head: 4 };
const grind = scene('axe', 9, K1, (S) => ({
  it: [[0.42, { lean: 14 }], [0.54, { ...G, lean: 96, hy: 0.56, Z: 1.2 }], [0.74, G], [1.1, G], [1.3, { ...G, headYaw: 8, side: 4, hy: 0.6 }], [1.4, { ...G, headYaw: -4 }], [1.5, { ...G, headYaw: -8, side: -4, hy: 0.6 }], [1.6, { ...G, headYaw: 4 }], [1.7, { ...G, headYaw: 8, side: 4, hy: 0.6 }], [1.9, G],
    [2.24, G], [2.5, { lean: 10, hy: 0.84, head: 0, side: 8, headYaw: 0, Z: 1.35, az2: 40, el2: 96, ext2: 0.3 }], [2.7, { lean: 0, hy: 0.86, side: -8, head: -6 }], [2.92, { side: 0 }], [3.0, { side: 0, lean: 4, ...LIMP }],
    [3.12, { lean: 2, head: 0 }], [3.24, { lean: 10, head: 46 }], [3.42, { lean: 4, head: -6 }], [3.5, { lean: 60, hy: 0.8 }], [3.62, { lean: 100, hy: 0.6 }], [3.72, { lean: 60, flip: 50, Y: -0.3, hy: 0.8 }], [3.86, { ...PRONE, Z: 1.3 }]],
  her: [[0.3, { pz: 0, az2: 20, el2: 80, ext2: 0.4, lean: -4 }], [0.5, { az2: 0, el2: 6, ext2: 0.5, lean: 26, pz: 0.12, hy: 0.76, feet: 'lungeL' }], [0.62, { az2: 0, el2: 0, ext2: 0.5, lean: 28, pz: 0.12, hy: 0.76, feet: 'lungeL' }], [0.9, { ...SA, el: 10 }],
    [1.1, SA], [1.3, SB], [1.4, SA], [1.5, SB], [1.6, SA], [1.7, SB], [1.9, SA],
    [2.1, LOOK], [2.24, { ...LOOK, az2: 6, el2: 24, ext2: 0.56 }], [2.32, { ...LOOK, az2: 60, el2: 30, ext2: 0.4, lean: -8 }], [2.4, { az2: 60, el2: 0 }], [2.48, { az2: 60, el2: 30 }],
    [2.7, { ...LOOK, turn: -60, az: -150, el: -5, ext: 0.56, lean: 0, hy: 0.66, pz: 0.3, feet: 'wide', az2: 20, el2: 10, ext2: 0.4, head: 0 }],
    [2.86, { turn: 130, az: -90, el: -5, ext: 0.56, hy: 0.64, lean: 4 }], [3.0, { turn: 350, az: -10, el: -8, ext: 0.56, hy: 0.64, lean: 8 }], [3.1, { turn: 392, az: 40, el: -5, ext: 0.56, hy: 0.66, lean: 6 }],
    [3.4, { turn: 380, az: 40, el: -5, ext: 0.56, hy: 0.7, lean: 4, headYaw: -20, az2: 30, el2: 40, ext2: 0.3 }], [3.7, { turn: 360, headYaw: 0, az: -30, el: 40, ext: 0.4, lean: -6, hy: 0.9, pz: 0.14, feet: 'square' }], [4.05, { px: 0, pz: 0, lean: -6, hy: 0.92, head: -12, headYaw: 0, feet: 'wide', az: -30, el: 40, ext: 0.36, we: 60, az2: 40, el2: 110, ext2: 0.3 }]]
}));

// 10. Hammer Throw: by the ankle, round and round on the spot, a bounce off the floor, and a long throw down the board.
const H = { flip: -88, Y: 0, feet: 'hang', az: -84, el: -10, az2: 84, el2: -10, ext: 0.5, ext2: 0.5, lean: 0, hy: 0.9, head: 0, headYaw: 0, side: 0 };
const LT = { turn: 0, az2: 80, el2: 0, ext2: 0.55, lean: -10, hy: 0.8, feet: 'ready', az: -60, el: -30, ext: 0.4 };
const hammer = scene('axe', 10, K1, (S) => ({
  it: [[0.35, { lean: -20, head: -20 }], [0.5, H], [1.2, { ...H, turn: 0 }], [1.7, { ...H, turn: 360 }], [2.2, { ...H, turn: 720 }], [2.5, { ...H, turn: 1080 }], [2.9, { ...H, turn: 1440 }], [2.95, { ...H, turn: 1440, Z: 1.2, Y: 0.8 }],
    [3.2, { ...H, turn: 1440, Z: 3.0, Y: 2.0, flip: 182 }], [3.6, { ...H, turn: 1440, Z: 8.0, Y: 4.0, flip: 452 }], [4.2, { ...H, turn: 1440, Z: 14, Y: 5, flip: 900 }]],
  her: [[0.2, { az: -60, el: -30, ext: 0.4, lean: 0 }], [0.35, { feet: 'kickR', lean: -10, hy: 0.8 }], [0.5, { feet: 'square', lean: 6, az2: 60, el2: 0, ext2: 0.55, hy: 0.8 }], [0.8, { ...LT, turn: 0, az2: 80 }],
    [1.2, LT], [1.45, { ...LT, turn: 180 }], [1.6, { ...LT, turn: 300, el2: -40, ext2: 0.5 }], [1.7, { ...LT, turn: 360, el2: -70, ext2: 0.5, lean: -14 }], [1.85, { ...LT, turn: 450 }], [2.2, { ...LT, turn: 720 }],
    [2.5, { ...LT, turn: 1080, az2: 60, el2: 30, ext2: 0.55, hy: 0.7 }], [2.9, { ...LT, turn: 1440, az2: 40, el2: 80, ext2: 0.6, hy: 0.7 }], [2.95, { ...LT, turn: 1440, az2: -10, el2: 110, ext2: 0.6, hy: 0.7 }],
    [3.2, { turn: 1440, feet: 'kickL', lean: -8, hy: 0.86, az: -40, el: 60, az2: -80, el2: 60, ext2: 0.4 }], [3.7, { turn: 1440, feet: 'kickL', lean: -8, hy: 0.86, az: -40, el: 60, az2: 25, el2: 60, ext2: 0.3 }], [4.2, { px: 0, pz: 0, turn: 1440, lean: -6, hy: 0.92, head: -12, headYaw: 0, feet: 'wide', az: -30, el: 40, ext: 0.36, we: 60, az2: 70, el2: -30, ext2: 0.34 }]],
  ride: { bone: 'foot.L', at: hers(() => S.her, 'hand.L'), from: 0.5, to: 2.95, soft: 0.1 },
}));

export default { abuse_axe_4: timber, abuse_axe_5: coat, abuse_axe_6: fore, abuse_axe_7: row, abuse_axe_8: arm8, abuse_axe_9: grind, abuse_axe_10: hammer };
