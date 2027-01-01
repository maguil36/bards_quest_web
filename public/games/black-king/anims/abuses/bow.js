// abuses/bow.js: a bowstring in the face, a dance, and somewhere to sit. Times are seconds (stage.js `scene`).
import { KITS } from '../weapons/kits.js';
import { scene, on, hers, FLAT, PRONE, HANDS_KNEES, LIMP, FLAIL } from './stage.js';
const K = KITS.bow;
export const DRAWN = (up = 0) => ({ yaw: -64, lean: -2, az2: 2, el2: 15 + up, ext2: 0.62, wz2: -2, we2: -15, cant2: -8, az: -116, el: 62 - up * 0.6, ext: 0.21, wz: 116, we: 0, elbow: 0.75, head: -up * 0.5, headYaw: 4 });
const NOCK = (up = 0) => ({ az: -4, el: 6 + up, ext: 0.42, wz: 4, we: 0, elbow: 0.3, yaw: -50, az2: 4, el2: 8 + up, ext2: 0.58, wz2: -4, we2: -6 });
export const FLY = { az: -128, el: 24, ext: 0.46, elbow: 0.3 };

// 1. Slap Happy: the bow goes over its head, so the string is across its nose. Then the slingshot.
const HOOK = { yaw: -36, lean: 8, hy: 0.8, az2: 4, el2: 12, ext2: 0.6, wz2: -4, we2: -12, cant2: 0, az: -4, el: 10, ext: 0.4, wz: 0, we: 0, elbow: 0.2, head: 0, headYaw: 0, feet: 'lungeL', hz: 0.14 };
const TWANG = { ...HOOK, az: -112, el: 46, ext: 0.3, elbow: 0.75, lean: -4 }, OPEN = { ...HOOK, az: -124, el: 30, ext: 0.42, elbow: 0.4, lean: -2 };
const HELD = { Z: 0.76, lean: 6, hy: 0.86, head: 0, side: 0, headYaw: 0, ...LIMP }, OUCH = { Z: 0.78, lean: -10, hy: 0.8, head: -34, az: -70, el: 20, az2: 70, el2: 20 };
const slapHappy = scene('bow', 1, K, (S) => ({
  it: [[0.3, { lean: 0 }], [0.46, { lean: 0 }], [0.54, { lean: 22, head: 20, Z: 0.98 }], [0.8, HELD], [1.1, HELD], [1.28, { ...HELD, head: 6 }], [1.34, OUCH], [1.5, { ...HELD, headYaw: 12 }], [1.68, { ...HELD, head: 6, headYaw: 0 }], [1.74, OUCH], [1.9, HELD],
    [2.12, { ...FLAIL, lean: -10, Z: 1 }], [2.36, { turn: 180, flip: 60, Y: 0.5, Z: 0.7, feet: 'together', ...FLAIL, lean: 0, hy: 0.86 }], [2.58, { turn: 180, flip: 84, head: -40, az: -30, el: 70, az2: 30, el2: 70 }], [3, { flip: 84 }], [3.08, { flip: 86, Z: 1.6, Y: 0.42, az: -10, el: 88, az2: 10, el2: 88, head: -30 }], [3.5, { Z: 24, Y: 0.8, flip: 88 }], [3.75, { Z: 30, Y: 0.2 }]],
  ride: { bone: 'foot.L', at: hers(() => S.her, 'hand.R', [0, 0, 0.05]), from: 2.48, to: 3.03, soft: 0.13 },
  her: [[0.25, { az2: 30, el2: 60, ext2: 0.5, wz2: 0, we2: -50, cant2: 0, lean: 0, yaw: -20, hy: 0.92, feet: 'ready' }], [0.48, { ...HOOK, lean: 14 }], [0.62, { ...HOOK, lean: -6 }], [0.9, HOOK], [1.1, HOOK], [1.24, TWANG], [1.29, TWANG], [1.35, OPEN], [1.5, HOOK], [1.64, TWANG], [1.69, TWANG], [1.75, OPEN], [1.9, HOOK],
    [2.1, { hz: 0, az2: 40, el2: 30, ext2: 0.5, lean: 0, az: -20, el: 10, ext: 0.4 }], [2.22, { az: 0, el: -20, ext: 0.56, lean: 26, hy: 0.72, yaw: -10 }], [2.42, { ...NOCK(), hy: 0.84, lean: -6, feet: 'ready' }], [2.6, { ...NOCK(), hy: 0.8, feet: 'lungeL' }], [2.88, { ...DRAWN(), hy: 0.72, lean: -14, feet: 'deepL' }], [3.02, { ...DRAWN(), hy: 0.71, lean: -16 }],
    [3.1, { ...FLY, el2: 14, we2: -34, lean: 8, hy: 0.74 }], [3.4, { az: -30, el: 58, ext: 0.3, elbow: 0.3, az2: 20, el2: -20, we2: 0, yaw: -20, lean: 0, hy: 0.88, feet: 'ready' }], [3.7, { az: -30, el: 58 }]],
  grab: [{ part: 'hand.L', at: () => [0.02, 1.34, 0.84], from: 0.5, to: 1.92, soft: 0.14 }, { part: 'hand.R', at: () => [0, 1.32, 0.54], from: 1.02, to: 1.1, soft: 0.12 }, { part: 'hand.R', at: () => [0, 1.32, 0.54], from: 1.48, to: 1.52, soft: 0.1 }, { part: 'hand.R', at: () => [0, 1.32, 0.54], from: 1.88, to: 1.92, soft: 0.1 }],
  nock: [[1, 1.295, true], [1.46, 1.695, true], [1.84, 1.98, true], [2.46, 3.04, true]]
}));

// 2. Dance: the tip of the bow, at its toes. Then the boot, and something to help it along.
const TIP = { we2: 8, wz2: 0, cant2: 90 };
const poke = (x) => ({ ...TIP, az2: x * 14, el2: -44, ext2: 0.6, lean: 34, hy: 0.68, yaw: -30 + x * 8, az: -130, el: 40, ext: 0.42, feet: 'lungeL' }), back = (x) => ({ ...poke(x), ext2: 0.4, el2: -34, lean: 24, hy: 0.76 });
const UPL = { feet: [[0.24, 0.5, 0.3], [-0.16, 0.07, 0]], side: -8, Y: 0.08, az: -80, el: 50, az2: 80, el2: 20 }, UPR = { feet: [[0.16, 0.07, 0], [-0.24, 0.5, 0.3]], side: 8, Y: 0.08, az: -80, el: 20, az2: 80, el2: 50 };
const dance = scene('bow', 2, K, () => ({
  it: [[0.36, { lean: 0 }], [0.45, { ...UPL, hy: 0.88, lean: 4, head: 26 }], [0.62, { Y: 0 }], [0.8, UPR], [0.92, { Y: 0 }], [1, UPL], [1.18, { Y: 0 }], [1.2, UPR], [1.32, { Y: 0 }], [1.4, UPL], [1.52, { Y: 0 }], [1.6, UPR],
    [1.8, { feet: 'square', side: 0, Y: 0, lean: 24, hy: 0.74, head: 30, ...LIMP }], [2.1, { lean: 4, head: -10, hy: 0.84 }], [2.3, { lean: 4 }], [2.4, { lean: 40, ...FLAIL, Z: 1.4, Y: 0.1 }], [2.55, { flip: -70, lean: 0, Y: -0.1, Z: 2.2, turn: 0 }], [2.7, { ...FLAT, Z: 2.8, turn: 0 }],
    [2.95, { flip: -20, turn: 150, Y: -0.06, hy: 0.66, Z: 2.9, feet: 'wide', lean: 30, az: -20, el: -30, az2: 20, el2: -30 }], [3.12, { flip: 0, turn: 180, Y: 0, hy: 0.76, lean: 30, feet: 'lungeL', Z: 3.1 }], [3.2, { lean: 30, Z: 3.3 }], [3.28, { lean: -30, head: -40, ...FLAIL, Z: 3.9, Y: 0.5, feet: 'split' }], [3.55, { ...PRONE, turn: 180, Z: 6 }], [3.7, { Z: 6.8 }]],
  prop: { id: 'arrow3', from: 3.21, to: 4 },
  her: [[0.24, { ...back(1), lean: 14 }], [0.44, poke(1)], [0.6, back(0)], [0.8, back(-1)], [0.98, poke(1)], [1.06, back(0)], [1.18, poke(-1)], [1.26, back(0)], [1.38, poke(1)], [1.46, back(0)], [1.6, back(-1)],
    [1.8, { ...TIP, az2: 40, el2: 10, ext2: 0.44, lean: 0, hy: 0.88, yaw: -10, feet: 'square', az: -80, el: 0, ext: 0.44, wz2: 0 }], [2.05, { side: 6, head: 6 }], [2.2, { feet: 'stompR', lean: -14, side: 0, head: 0 }], [2.35, { feet: 'kickR', lean: -26, az: -100, el: 20 }], [2.5, { feet: 'kickR', lean: -20 }], [2.64, { feet: 'lungeL', lean: 0, hy: 0.82, we2: 0, cant2: 0, az: -150, el: 66, ext: 0.3 }],
    [2.82, { ...NOCK(-6), lean: 4, hy: 0.78 }], [3.02, { ...DRAWN(-6), hy: 0.72, feet: 'deepL' }], [3.17, { ...DRAWN(-6), hy: 0.71 }], [3.26, { ...FLY, el2: 9, we2: -34, lean: 4 }], [3.6, { az: -60, el: -40, ext: 0.4, elbow: 0, wz: 0, az2: 30, el2: -20, we2: 0, yaw: -20, lean: 0, hy: 0.88, feet: 'ready' }], [3.8, { side: 5 }]],
  nock: [[2.76, 3.19]]
}));

// 3. Take a Seat: a chair with a head at the right height for her heels.
const heels = (l, r) => ({ feet: [[0.08, 0.46 + l, 0.58], [-0.06, 0.46 + r, 0.58]] });
const REST = { turn: 180, py: 0.1, pz: 1.62, hy: 0.6, lean: -16, side: 0, yaw: 0, az: -60, el: -40, ext: 0.42, wz: 0, we: 0, elbow: 0, az2: 30, el2: 10, ext2: 0.36, wz2: 60, we2: 0, cant2: 0, head: 6, headYaw: 0, ...heels(0.3, 0) };
const seat = scene('bow', 3, K, (S) => ({
  it: [[0.34, { lean: 6 }], [0.5, { lean: 34, head: 40, hy: 0.7, ...LIMP }], [0.72, { ...HANDS_KNEES, Z: 1.62, head: 0 }], [1.16, { Y: -0.4 }], [1.26, { Y: -0.5, head: 10 }], [1.5, { Y: -0.44, head: -8 }], [1.66, { head: -10 }], [1.72, { head: 26, Y: -0.47 }], [1.9, { head: -8, Y: -0.44 }], [2.06, { head: -10 }], [2.12, { head: 26, Y: -0.47 }], [2.3, { head: -8, Y: -0.44 }],
    [2.62, { Y: -0.42 }], [2.74, { ...PRONE, Z: 1.62 }], [2.95, { ...PRONE, Z: 1.62, head: 0 }], [3.18, { head: -46, lean: -14 }], [3.29, { head: -46 }], [3.36, { head: 20, lean: 10, Y: -0.5, feet: [[0.2, 0.4, -0.3], [-0.2, 0.4, -0.3]] }], [3.6, { ...PRONE, Z: 1.66 }]],
  prop: { id: 'arrow3', from: 3.31, to: 4.2 },
  her: [[0.26, { az2: 60, el2: 50, ext2: 0.48, lean: -8, yaw: 20, hy: 0.9, az: -60, el: 0 }], [0.5, { az2: -14, el2: 10, ext2: 0.58, wz2: -20, lean: 20, yaw: -20, feet: 'lungeL', hy: 0.78 }], [0.72, { az2: 40, el2: 0, ext2: 0.44, wz2: 0, lean: 24, hy: 0.62, yaw: 0, feet: 'together', turn: 0, py: 0, pz: 0 }],
    [0.96, { py: 0.9, pz: 0.85, hy: 0.94, turn: 110, lean: 6, feet: 'split', az2: 70, el2: 30 }], [1.2, { ...REST, lean: 10, ...heels(0.1, 0.1) }], [1.5, REST], [1.7, { ...REST, ...heels(0.02, 0.3), lean: -14 }], [1.9, { ...REST }], [2.1, { ...REST, ...heels(0.02, 0.3), lean: -14 }], [2.3, REST],
    [2.5, { ...heels(-0.2, -0.2), lean: 14, py: 0.2 }], [2.62, { py: 0.62, hy: 0.7, feet: 'square', lean: 20, turn: 180 }], [2.8, { py: 1.5, pz: 0.85, hy: 0.94, feet: 'ball', turn: 270, lean: 10, ...NOCK(-30) }], [3, { py: 0, pz: 0.1, turn: 360, hy: 0.68, lean: 14, feet: 'lungeL', ...NOCK(-40) }], [3.18, { ...DRAWN(-52), lean: 8, hy: 0.76, pz: 0 }], [3.28, { ...DRAWN(-52), lean: 8, hy: 0.76 }],
    [3.38, { ...FLY, el2: -32, we2: -34 }], [3.7, { az: -60, el: -40, ext: 0.4, elbow: 0, wz: 0, az2: 30, el2: -20, we2: 0, yaw: -10, lean: -2, head: 0, hy: 0.88, feet: 'ready', side: 6 }], [3.95, { side: 5 }]],
  herRide: { bone: 'hips', at: on(() => S.it, 'spine', [0, 0.2, 0.06]), from: 1.18, to: 2.42, soft: 0.14 },
  nock: [[2.9, 3.3]]
}));

export const ABUSES_BOW = { abuse_bow_1: slapHappy, abuse_bow_2: dance, abuse_bow_3: seat };
