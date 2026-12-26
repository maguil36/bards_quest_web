// abuses/bow.js: a fencing lesson, a very large arrow, and target practice.
import { KITS } from '../weapons/kits.js';
import { choreo, victim, pair, hers, FLAT, FLAIL, LIMP } from './stage.js';
const K = KITS.bow;
const DRAWN = (up = 0) => ({ yaw: -64, lean: -2, az2: 2, el2: 15 + up, ext2: 0.62, wz2: -2, we2: -15, cant2: -8, az: -116, el: 62 - up * 0.6, ext: 0.21, wz: 116, we: 0, elbow: 0.75, head: -up * 0.5, headYaw: 4 });
const NOCK = (up = 0) => ({ az: -4, el: 6 + up, ext: 0.42, wz: 4, we: 0, elbow: 0.3, yaw: -50, az2: 4, el2: 8 + up, ext2: 0.58, wz2: -4, we2: -6 });
const FLY = { az: -128, el: 24, ext: 0.46, elbow: 0.3 };

// 1. Fencing Lesson: the tip of the bow, twice in the ribs, once across the face, and a salute.
const EPEE = { we2: 72, wz2: 0, cant2: 90 };   // the bow turned so its lower limb points ahead like a sword
const v1 = victim(2.2, [[0.14, { hy: 0.86, lean: 0, az: -20, el: 10, az2: 20, el2: 0, ext: 0.36, ext2: 0.36 }], [0.26, { lean: 34, hy: 0.8, head: -20 }], [0.36, { lean: 4, hy: 0.86 }], [0.46, { lean: 36, hy: 0.78 }], [0.56, { lean: 4, hy: 0.84, ...LIMP }], [0.67, { turn: 90, lean: -10, limp: 40, ...FLAIL }], [0.78, { turn: 400, side: 10, limp: 0 }], [0.84, { turn: 440, hy: 0.8 }], [0.95, { ...FLAT, turn: 540 }]]);
const guard = { ...EPEE, az2: 0, el2: 6, ext2: 0.42, az: -130, el: 50, ext: 0.4, yaw: -50, lean: 0, hy: 0.76, feet: 'lungeL' }, lunge = { ...EPEE, az2: 0, el2: 6, ext2: 0.6, az: -130, el: -10, ext: 0.48, yaw: -50, lean: 14, hy: 0.62, feet: 'deepL' };
const a1 = choreo(K, 2.2, [[0.14, guard], [0.2, { ...guard, ext2: 0.36, hy: 0.78 }], [0.26, lunge], [0.35, guard], [0.4, { ...guard, ext2: 0.36, el2: 0 }], [0.46, { ...lunge, el2: 14 }], [0.56, { ...guard, az2: -60, el2: 20, wz2: -20, turn: 0 }], [0.67, { ...EPEE, az2: 40, el2: 26, ext2: 0.6, wz2: 40, yaw: 0, lean: 6, hy: 0.84, feet: 'square' }],
  [0.8, { ...EPEE, az2: 8, el2: 20, ext2: 0.34, yaw: -20, lean: 0, hy: 0.9, feet: 'together', az: -60, el: -60, ext: 0.44 }], [0.88, { az2: 60, el2: -30, ext2: 0.5, lean: 24, head: 14 }], [0.95, { lean: 4, head: 0 }]], { samples: 60 });

// 2. Express Delivery: it goes on the string feet first, and leaves head first.
const v2 = victim(2.6, [[0.1, { lean: 10 }], [0.2, { ...FLAIL, hy: 0.86, lean: -10 }], [0.32, { turn: 180, flip: 60, Y: 0.5, Z: 0.7, feet: 'together', ...FLAIL }], [0.42, { turn: 180, flip: 84, lean: 0, head: -40, feet: 'together', az: -30, el: 70, az2: 30, el2: 70 }], [0.66, { turn: 180, flip: 84 }], [0.745, { turn: 180, flip: 86, Z: 1.6, Y: 0.42, az: -10, el: 88, az2: 10, el2: 88, head: -30 }], [0.9, { Z: 24, Y: 0.8, turn: 180, flip: 88 }], [0.97, { Z: 30, Y: 0.2 }]],
  { ride: { bone: 'foot.L', at: hers(() => a2, 'hand.R', [0, 0, 0.05]), from: 0.36, to: 0.74, soft: 0.05 } });
const a2 = choreo(K, 2.6, [[0.1, { az: -20, el: 10, ext: 0.4, yaw: -10, lean: 10, feet: 'lungeL' }], [0.17, { az: 0, el: -20, ext: 0.56, lean: 26, hy: 0.72 }], [0.28, { ...NOCK(), hy: 0.84, lean: -6, feet: 'ready' }], [0.42, { ...NOCK(), hy: 0.8, feet: 'lungeL' }], [0.64, { ...DRAWN(), hy: 0.72, lean: -14, feet: 'deepL' }], [0.72, { ...DRAWN(), hy: 0.71, lean: -16 }],
  [0.755, { ...FLY, el2: 14, we2: -34, lean: 8, hy: 0.74 }], [0.86, { az: -30, el: 58, ext: 0.3, elbow: 0.3, az2: 20, el2: -20, we2: 0, yaw: -20, lean: 0, hy: 0.88, feet: 'ready' }], [0.94, { az: -30, el: 58 }]], { samples: 64, nock: [[0.3, 0.735]] });

// 3. Clay Pigeon: kicked into the air and kept there, arrow by arrow.
const shots = [0.36, 0.56, 0.78];
const v3 = victim(2.6, [[0.09, { lean: 10 }], [0.14, { ...FLAIL, Y: 0.5, flip: -30, lean: -20, feet: 'split' }], [0.26, { Y: 2.4, Z: 1.9, flip: -140 }], [0.34, { Y: 2.2, flip: -200 }], [0.37, { Y: 2.4, lean: 30, flip: -230, side: 20 }], [0.46, { Y: 3.1, Z: 2.2, flip: -420, lean: -10 }], [0.55, { Y: 2.4, flip: -500 }], [0.575, { Y: 2.6, lean: 30, side: -20 }], [0.66, { Y: 3.4, Z: 2.5, flip: -760, lean: -10 }], [0.77, { Y: 2.4, flip: -800, side: 0 }], [0.8, { Y: 2.5, Z: 2.9, lean: 40 }], [0.93, { ...FLAT, flip: -808, Z: 4.6 }]], { prop: [1, 2, 3].map((n) => ({ id: `arrow${n}`, from: shots[n - 1] + 0.01, to: 1 })) });
const cycle = (t, up, hy, feet, next) => [[t - 0.1, { ...NOCK(up), hy, feet }], [t - 0.035, { ...DRAWN(up), hy, feet }], [t - 0.01, { ...DRAWN(up), hy, feet }], [t + 0.03, { ...FLY, el2: 15 + up, we2: -30 }], ...(next ? [[t + 0.075, { az: -150, el: 66, ext: 0.3, elbow: 0.7, yaw: -40 }]] : [])];
const a3 = choreo(K, 2.6, [[0.06, { lean: 10, hy: 0.76, feet: [[0.12, 0.07, 0.1], [-0.12, 0.2, -0.4]] }], [0.13, { feet: 'kickR', lean: -24, hy: 0.88, az: -90, el: 0, ext: 0.48 }], [0.2, { feet: 'ready', lean: 0, az: -150, el: 66, ext: 0.3 }],
  ...cycle(shots[0], 40, 0.84, 'ready', true), ...cycle(shots[1], 44, 0.74, 'lungeL', true), ...cycle(shots[2], 34, 0.56, 'kneelR', false), [0.9, { az2: 24, el2: 10, we2: -70, hy: 0.7, lean: 0 }]], { samples: 72, nock: shots.map((t) => [t - 0.11, t - 0.005]) });

export const ABUSES_BOW = { abuse_bow_1: pair(2.2, [0.26, 0.46, 0.67], a1, v1), abuse_bow_2: pair(2.6, [0.74], a2, v2), abuse_bow_3: pair(2.6, [0.13, ...shots], a3, v3) };
