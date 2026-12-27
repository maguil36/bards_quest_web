// abuses/rpg2.js: seven more with the rocket launcher. Times are seconds (stage.js `scene`).
import { KITS } from '../weapons/kits.js';
import { scene, on, hers, FLAT, PRONE, KNEEL, SIT, CURL, FLAIL, LIMP } from './stage.js';
const K = KITS.rpg;

// Shared poses. Victim: standing with its arms down. Alexis: the tube on her right shoulder, level, muzzle forward.
const UP = { lean: 0, head: 0, headYaw: 0, side: 0, flip: 0, roll: 0, Y: 0, Z: 1.1, az: -12, el: -80, ext: 0.5, az2: 12, el2: -80, ext2: 0.5, hy: 0.86, feet: "ready" };
const SHOULDER = { az: -28, el: 14, ext: 0.3, wz: 28, we: -14, lean: 0, hy: 0.86, feet: 'ready' };
const RECOIL = { hz: -0.2, lean: -24, feet: 'deepL' };

// 4. Megaphone
const BREATHE = { az: 0, el: 8, ext: 0.36, wz: 0, we: 0, az2: 30, el2: 40, ext2: 0.2, lean: -10, hy: 0.92, feet: 'ready' };
const SHOUT = { ...BREATHE, az: 0, el: 6, ext: 0.4, lean: 18, hy: 0.9 };
const EARS = { az: -40, el: 70, ext: 0.24, az2: 40, el2: 70, ext2: 0.24, lean: 6, head: 6 };
const BLOWN = { lean: -30, head: -20, az: -70, el: 30, ext: 0.5, az2: 70, el2: 30, ext2: 0.5, hy: 0.8, feet: 'split' };
const megaphone = scene('rpg', 4, K, (S) => ({
  it: [[0.3, UP], [0.44, { ...UP, lean: -4, head: 6 }], [0.45, { lean: -12, head: -30, headYaw: 20, az: -100, el: 40, ext: 0.3, az2: 100, el2: 40, ext2: 0.3 }], [0.6, { head: -10, lean: -6, az: -10, el: 60, ext: 0.22, az2: 10, el2: 60, ext2: 0.22 }], [0.85, { head: -10, lean: -6, az: -10, el: 60, ext: 0.22, az2: 10, el2: 60, ext2: 0.22 }],
    [1.0, UP], [1.15, { ...UP, lean: 4 }], [1.3, BLOWN], [1.45, { ...BLOWN, Z: 1.2 }], [1.6, { ...BLOWN, Z: 1.3 }], [1.8, UP],
    [2.0, EARS], [2.3, { ...EARS, headYaw: 25 }], [2.42, { ...EARS, headYaw: -25 }], [2.55, { ...EARS, headYaw: 25 }], [2.7, { ...EARS, headYaw: 0 }],
    [3.0, { ...EARS, headYaw: 0, lean: -10, Y: 0, Z: 1.1, flip: 0 }], [3.08, { lean: -10, Y: 0.6, Z: 1.8, flip: -30, az: -150, el: 40, az2: 150, el2: 40, ext: 0.5, ext2: 0.5 }], [3.25, { Y: 2.8, Z: 5, flip: -190 }], [3.55, { Y: 1, Z: 9, flip: -260 }], [3.9, { ...FLAT, flip: -448, Z: 14 }]],
  her: [[0.2, { az: -30, el: 10, ext: 0.44, lean: -6, hy: 0.92, az2: 20, el2: 30, ext2: 0.4, feet: 'ready' }], [0.3, { az: -80, el: 40, ext: 0.5, lean: -16, hy: 0.84, feet: 'wide' }], [0.42, { az: 10, el: 28, ext: 0.56, lean: 16, hy: 0.98, feet: 'lungeL' }],
    [0.56, { az: -10, el: 30, ext: 0.5, lean: 4, hy: 0.9, feet: 'ready' }], [0.8, { az: -4, el: 14, ext: 0.38, lean: -2, az2: 30, el2: 40, ext2: 0.2 }],
    [1.0, BREATHE], [1.15, SHOUT], [1.3, { ...SHOUT, lean: 22 }], [1.6, SHOUT], [1.8, BREATHE],
    [2.4, { az: -30, el: 20, ext: 0.4, lean: -4, az2: 30, el2: 20, ext2: 0.3 }], [2.5, { az: -28, el: 14, ext: 0.3, wz: 28, we: -14, lean: 0, hy: 0.86, az2: 60, el2: -20, ext2: 0.3, head: -6 }],
    [2.8, { ...SHOULDER, hy: 0.62 }], [3.0, { ...SHOULDER, ...RECOIL }], [3.3, { ...SHOULDER, lean: -10, hy: 0.86, feet: 'ready', head: -10 }],
    [3.6, { ...SHOULDER, az2: 100, el2: 30, ext2: 0.2, head: 10, headYaw: 20 }], [3.9, { ...SHOULDER, az2: 100, el2: 30, ext2: 0.2, head: 10, headYaw: 20 }]],
  empty: 3.0
}));

// 5. Peekaboo: the tube level at its nose, look in there. Nothing? A poke in the eye, then the other eye. Then it goes up with the muzzle.
const PEER = { az: -4, el: -46, ext: 0.42, wz: 4, we: 54, az2: 34, el2: 4, ext2: 0.44, lean: 4, side: 0, hy: 0.86, hz: 0, yaw: 0, head: 6, headYaw: 0, feet: 'ready' };
const EYE = { lean: 44, head: -14, headYaw: 26, side: 6, flip: 0, X: 0, Y: 0, Z: 1.82, hy: 0.78, az: -30, el: -62, ext: 0.44, az2: 30, el2: -62, ext2: 0.44, feet: 'wide' };
const SHRUG = { ...EYE, lean: -4, head: -4, headYaw: 0, side: 0, hy: 0.88, az: -60, el: 6, ext: 0.4, az2: 60, el2: 6, ext2: 0.4 };
const KICKS = [[[0.12, 0.1, 0.2], [-0.12, 0.3, -0.2]], [[0.12, 0.3, -0.2], [-0.12, 0.1, 0.2]]];
const peekaboo = scene('rpg', 5, K, (S) => ({
  it: [[0.3, UP], [0.44, { ...UP, lean: 8 }], [0.52, { ...UP, lean: 40, head: 20, hy: 0.76, Z: 1.4, ...LIMP }], [0.8, { ...SHRUG, Z: 1.9 }], [1, { ...SHRUG, Z: 2.02, lean: 10, Z: 1.86 }],
    [1.2, EYE], [1.32, EYE], [1.44, SHRUG], [1.54, SHRUG], [1.66, { ...EYE, headYaw: -20 }], [1.72, { ...SHRUG, lean: -26, head: -34, Z: 1.96, ...FLAIL }], [1.86, { ...SHRUG, lean: 20, head: 20, az: -10, el: 40, ext: 0.24, az2: 10, el2: 40, ext2: 0.24 }], [2, { ...SHRUG, lean: 16, head: 10, az: -10, el: 40, ext: 0.24, az2: 10, el2: 40, ext2: 0.24 }], [2.2, EYE],
    [2.44, { ...EYE, headYaw: 0, side: 0 }], [2.66, { lean: 20, head: -30, hy: 0.9 }], [2.84, { lean: -4, head: -40, hy: 0.94, feet: KICKS[0], az: -70, el: -20, az2: 70, el2: -20 }], [2.96, { feet: KICKS[1] }], [3.08, { feet: KICKS[0] }], [3.16, { feet: KICKS[1] }],
    [3.24, { Y: 1.4, Z: 1.3, flip: 0, ...FLAIL, feet: 'split', head: -20 }], [3.5, { Y: 7, flip: -400 }], [3.76, { Y: 6, flip: -760 }], [4, { ...FLAT, flip: -900, Y: -0.1, Z: 1.5 }], [4.08, { flip: -808, Y: -0.72 }], [4.16, { Y: -0.62 }], [4.24, { Y: -0.72 }]],
  ride: { bone: 'head', at: hers(() => S.her, { hand: 'R', along: 1.32 }), from: 2.42, to: 3.18, soft: 0.12 },
  her: [[0.24, { az: -60, el: 20, ext: 0.42, wz: -20, we: 0, lean: -4, hy: 0.9 }], [0.38, { az: -90, el: -10, ext: 0.46, wz: -40, lean: 10, yaw: -20, hy: 0.76, feet: 'lungeL' }], [0.5, { ...PEER, el: -20, we: 20, lean: 20, hz: 0.12, feet: 'lungeL' }], [0.7, { ...PEER, az2: 20, el2: 20, ext2: 0.52 }], [0.86, { ...PEER, az2: 20, el2: 40, ext2: 0.3 }], [1, { ...PEER, az2: 20, el2: 10, ext2: 0.52 }],
    [1.2, PEER], [1.44, { ...PEER, side: 8, head: -4 }], [1.62, { ...PEER, hz: -0.12, lean: -4 }], [1.7, { ...PEER, hz: 0.2, lean: 18, feet: 'lungeL' }], [1.86, { ...PEER, hz: 0, az2: 8, el2: 40, ext2: 0.24 }], [2.04, { ...PEER, az2: 8, el2: 40, ext2: 0.24 }], [2.2, PEER],
    [2.5, { ...PEER, hy: 0.86, lean: 2 }], [2.9, { ...PEER, el: 16, ext: 0.42, we: 56, hy: 0.84, lean: -8, head: -10 }], [3.08, { ...PEER, el: 16, we: 58, hy: 0.7, lean: 2, headYaw: 66, head: 24, az2: 70, el2: 50, ext2: 0.24 }], [3.18, { ...PEER, el: 14, we: 58, hy: 0.66, lean: 4, headYaw: 70, head: 26, az2: 70, el2: 50, ext2: 0.24 }], [3.26, { ...PEER, el: -6, we: 74, hy: 0.5, lean: 20, headYaw: 60, head: 20, az2: 70, el2: 50, ext2: 0.24, feet: 'wide' }],
    [3.5, { ...PEER, el: 0, we: 60, hy: 0.86, lean: -14, head: -40, az2: 30, el2: 60, ext2: 0.3 }], [3.84, { ...PEER, pz: 0, lean: -14, head: -40, az2: 30, el2: 60, ext2: 0.3 }], [4, { ...SHOULDER, pz: -0.35, hz: 0, lean: 0, head: -10, feet: 'square', az2: 60, el2: -40, ext2: 0.4 }], [4.2, { ...SHOULDER, pz: -0.2, lean: 10, head: 20 }]],
  empty: 3.2
}));

// 6. Hot Seat. Muzzle up at an angle, about 0.9 m high. It sits on the muzzle as if on a bar stool.
const LOW = { az: 0, el: -40, ext: 0.5, wz: 0, we: 60, lean: 0, hy: 0.86, feet: 'ready' };
const JOGA = { ...LOW, az2: 10, el2: -50, ext2: 0.5 };
const JOGB = { ...LOW, el: -30, we: 56, az2: 10, el2: -40, ext2: 0.5 };
const SEAT = { lean: -12, head: 0, headYaw: 0, side: 0, flip: 0, roll: 0, Y: 0, Z: 1.1, hy: 0.86, az: -40, el: -50, ext: 0.4, az2: 40, el2: -50, ext2: 0.4, feet: [[0.12, 0.25, 0.55], [-0.12, 0.25, 0.55]] };
// Bent double over the tube like washing on a line.
const WASH = { Y: 0.1, Z: 0.62, hy: 0.9, flip: 0, roll: 0, lean: 118, head: 30, az: -16, el: -84, ext: 0.54, az2: 16, el2: -84, ext2: 0.54, feet: [[0.12, 0.14, -0.1], [-0.12, 0.2, -0.02]] };
const hotSeat = scene('rpg', 6, K, (S) => ({
  it: [[0.3, { ...UP, lean: -10, side: -6, Z: 1.0 }], [0.45, { ...UP, lean: -22, feet: [[0.2, 0.2, 0.2], [-0.2, 0.2, 0.4]] }], [0.55, SEAT],
    [1.3, { ...SEAT, headYaw: -40, az: -110, el: -10, ext: 0.44, az2: -110, el2: -10, ext2: 0.44 }], [1.5, { ...SEAT, headYaw: 40, az: -110, el: -10, ext: 0.44, az2: -110, el2: -10, ext2: 0.44 }],
    [1.7, { ...SEAT, headYaw: 0, lean: -16, Y: 0.1, az: -110, el: -10, ext: 0.44, az2: -110, el2: -10, ext2: 0.44 }], [1.9, { ...SEAT, headYaw: -40, az: -110, el: -10, ext: 0.44, az2: -110, el2: -10, ext2: 0.44 }], [2.1, { ...SEAT, headYaw: -40, az: -110, el: -10, ext: 0.44, az2: -110, el2: -10, ext2: 0.44 }],
    [2.25, { ...SEAT, headYaw: 0, head: 14, lean: -6 }], [2.33, { ...SEAT, head: -4 }], [2.4, { ...SEAT, head: 14 }], [2.48, { ...SEAT, head: -4 }], [2.55, { ...SEAT, head: 40, lean: 10 }],
    [2.7, { ...SEAT, lean: -10, head: -30, Y: 0.3, Z: 1.1 }], [2.8, { lean: -10, Y: 2.5, Z: 1.1, flip: 0, ...FLAIL }], [3.1, { Y: 6, Z: 1.4, flip: 0, ...LIMP }], [3.4, { Y: 8, Z: 1.8, flip: 0, ...LIMP }],
    [3.55, { Y: 1.0, Z: 1.3, lean: 60, ...LIMP }], [3.66, { ...WASH, Y: 1.3 }], [3.75, WASH], [3.84, { ...WASH, Y: 0.06, roll: 8 }], [3.94, { ...WASH, Y: 0.12, roll: -6 }], [4.04, { ...WASH, Y: 0.1, roll: 0 }], [4.16, { ...WASH, Z: 1.05, lean: 60, flip: 40, Y: -0.2 }], [4.3, { ...PRONE, Z: 1.4 }]],
  her: [[0.2, { az: -20, el: 20, ext: 0.44, lean: -6, hy: 0.9, feet: 'ready' }], [0.3, { az: -40, el: 10, lean: -8, hy: 0.82, feet: 'kickR' }], [0.45, LOW], [0.55, LOW],
    [1.3, JOGA], [1.5, JOGB], [1.7, { ...JOGB, el: -20, we: 50 }], [1.9, JOGB], [2.1, JOGA],
    [2.2, { ...LOW, lean: 8 }], [2.25, { ...LOW, lean: 14, head: 14 }], [2.33, { ...LOW, head: -4 }], [2.4, { ...LOW, lean: 14, head: 14 }], [2.48, { ...LOW, head: -4 }], [2.55, { ...LOW, head: 14 }], [2.62, { ...LOW, head: 0 }],
    [2.7, { ...LOW, lean: -22, hz: -0.2, feet: 'deepL' }], [2.9, { ...LOW, lean: -4, hz: 0, feet: 'ready' }],
    [3.0, { ...SHOULDER, az2: 20, el2: 60, ext2: 0.4, head: 12, headYaw: 20, feet: 'ready' }], [3.2, { ...SHOULDER, az2: 20, el2: 60, ext2: 0.4, head: 12, headYaw: 20, feet: 'stompR' }], [3.35, { ...SHOULDER, az2: 20, el2: 60, ext2: 0.4, head: 12, headYaw: 20, feet: 'square' }],
    [3.5, { az: 0, el: -10, ext: 0.5, wz: 0, we: 0, az2: 0, el2: -10, ext2: 0.5, head: 0, headYaw: 0, feet: 'ready' }], [3.75, { az: 0, el: -10, ext: 0.5, wz: 0, we: 0, az2: 0, el2: -10, ext2: 0.5, pz: -0.6 }], [4.1, { az: 0, el: -10, ext: 0.5, wz: 0, we: 0, az2: 0, el2: -10, ext2: 0.5, pz: -0.6 }], [4.25, { ...SHOULDER, pz: 0 }]],
  ride: { bone: 'hips', at: hers(() => S.her, { hand: 'R', along: 0.95 }), from: 0.55, to: 2.65, soft: 0.1 },
  empty: 2.7
}));

// 7. Rolling Pin. Flat, then folded, then flattened again.
const WIND = { az: -40, el: 80, ext: 0.5, wz: 0, we: 60, lean: -10, hy: 0.9, feet: 'wide' };
const STRIKE = { az: 20, el: -10, ext: 0.5, wz: 0, we: -20, lean: 22, hy: 0.84, feet: 'lungeL' };
// She stands over it with a leg on each side and leans on the tube: from its shoulders to its boots, and back.
const LOW2 = { az: -62, el: -58, ext: 0.42, wz: 152, we: 58, az2: 62, el2: -52, ext2: 0.44, lean: 72, head: -10, headYaw: 0, side: 0, yaw: 0, hy: 0.56, py: 0, pz: 0, feet: [[0.42, 0.07, 0.1], [-0.42, 0.07, -0.1]] };
const DOUGH = { ...PRONE, Z: 1.25, X: 0, side: 0, head: 0, az: -70, el: 30, ext: 0.5, az2: 70, el2: 30, ext2: 0.5, feet: [[0.2, 0.06, 0.02], [-0.2, 0.06, 0.04]] };
const TAIL_UP = { ...DOUGH, feet: [[0.2, 0.5, -0.5], [-0.2, 0.5, -0.5]] }, NOSE_UP = { ...DOUGH, head: -50, lean: -26, el: 60, el2: 60 };
const rollingPin = scene('rpg', 7, K, () => ({
  it: [[0.3, UP], [0.46, { ...UP, lean: 6, head: -10 }], [0.54, { ...UP, lean: 50, head: 30, ...LIMP, hy: 0.76 }], [0.62, { ...UP, flip: 40, Y: -0.19, Z: 1.2, ...FLAIL }], [0.7, { ...DOUGH, flip: 66, Y: -0.44 }], [0.76, DOUGH], [0.82, { ...DOUGH, Y: -0.62 }], [0.88, DOUGH],
    [1, TAIL_UP], [1.2, DOUGH], [1.4, NOSE_UP], [1.6, DOUGH], [1.8, TAIL_UP], [1.94, DOUGH], [2.2, DOUGH],
    [2.27, { ...CURL, lean: 30, flip: 44, Y: -0.08, Z: 1.35, az: -40, el: 40, az2: 40, el2: 40 }], [2.4, { ...SIT, Z: 1.4, lean: 20, head: 20, flip: 0, ...LIMP }], [2.5, { ...SIT, Z: 1.4, lean: 84, head: 30, az: -14, el: -6, ext: 0.54, az2: 14, el2: -6, ext2: 0.54 }], [2.68, { ...CURL, Z: 1.35, flip: 0 }], [3, { ...CURL, Z: 1.35, head: 10 }], [3.06, { ...FLAT, Z: 1.35, Y: -0.78, ...FLAIL }], [3.2, { Y: -0.7 }], [3.3, { ...FLAT, Z: 1.35, Y: -0.76 }]],
  her: [[0.3, WIND], [0.5, STRIKE], [0.62, { ...STRIKE, el: -30, lean: 30 }], [0.84, { ...LOW2, hy: 0.86, lean: 30, feet: 'wide' }], [1, LOW2], [1.2, { ...LOW2, pz: 0.5, hy: 0.52, lean: 78, feet: [[0.42, 0.07, -0.15], [-0.42, 0.07, 0.15]] }], [1.4, { ...LOW2, pz: 1.05, feet: [[0.42, 0.07, 0.15], [-0.42, 0.07, -0.1]] }], [1.6, { ...LOW2, pz: 0.5, hy: 0.52, lean: 78, feet: [[0.42, 0.07, -0.1], [-0.42, 0.07, 0.15]] }], [1.8, LOW2],
    [2, { ...LOW2, pz: 0, hy: 0.42, lean: 34, head: 20, side: 16, headYaw: 10, az: -40, el: -20, wz: 40, we: 20 }], [2.2, { ...LOW2, pz: 0, hy: 0.42, lean: 34, head: 20, side: 16, az: -40, el: -20, wz: 40, we: 20 }], [2.36, { ...LOW2, pz: 0.3, hy: 0.6, lean: 40, side: 0, az: -70, el: 20, wz: 0, we: 0, az2: 6, el2: -20, ext2: 0.52, head: 0 }], [2.54, { ...LOW2, pz: 0.3, hy: 0.52, lean: 56, az: -70, el: 20, wz: 0, we: 0, az2: 6, el2: -40, ext2: 0.52, head: 0 }],
    [2.8, { ...LOW2, pz: 0.1, py: 0.5, hy: 0.98, lean: -26, az: -4, el: 100, ext: 0.5, wz: 0, we: 40, az2: 10, el2: 96, ext2: 0.5, feet: 'tuck' }], [2.92, { ...LOW2, pz: 0.1, py: 0.5, hy: 0.98, lean: -30, az: -4, el: 104, ext: 0.5, wz: 0, we: 50, az2: 10, el2: 98, ext2: 0.5, feet: 'tuck' }], [3.05, { ...LOW2, pz: 0.1, py: 0, hy: 0.52, lean: 46, az: 0, el: -34, ext: 0.5, wz: 0, we: 18, az2: 10, el2: -30, ext2: 0.5, feet: 'wide' }], [3.24, { ...LOW2, pz: 0.1, hy: 0.6, lean: 40, az: 0, el: -34, ext: 0.5, wz: 0, we: 18, az2: 10, el2: -30, ext2: 0.5, feet: 'wide' }],
    [3.5, { ...SHOULDER, pz: 0.3, lean: -4, hy: 0.92, side: 0, head: 0, feet: [[0.1, 0.07, -0.1], [-0.1, 0.36, 0.42]], az2: 20, el2: 6, ext2: 0.44 }], [3.66, { az2: 40, el2: 6, ext2: 0.44 }], [3.78, { az2: 16, el2: 6 }], [3.9, { az2: 44, el2: 0 }], [4.08, { ...SHOULDER, pz: 0, feet: 'square', lean: 0, az2: 60, el2: -40 }]]
}));

// 8. Mind Your Head. The tube lies level on her right shoulder all the time.
const LOOKAWAY = (yaw) => ({ ...SHOULDER, turn: 0, headYaw: yaw, head: 0 });
const mindHead = scene('rpg', 8, K, () => ({
  it: [[0.3, UP], [0.5, { ...UP, head: -10, headYaw: 30, lean: -4 }], [0.8, { ...UP, head: 10, headYaw: 40, az2: 70, el2: 80, ext2: 0.3 }],
    [1.0, UP], [1.28, UP], [1.36, { ...UP, side: -34, headYaw: -60, X: 0.22, hy: 0.72, feet: 'wide', ...FLAIL }], [1.52, { ...UP, side: 8, X: 0.1, hy: 0.78, feet: 'wide', head: 20 }], [1.72, { ...UP, head: -8 }], [1.86, UP], [1.94, { ...UP, side: -40, headYaw: -70, X: 0.26, hy: 0.6, limp: 30, feet: 'wide', ...FLAIL }], [2.06, { ...UP, side: 10, X: 0.12, hy: 0.76, limp: 0, feet: 'wide' }], [2.2, { ...UP, X: 0 }],
    [2.4, { ...UP, hy: 0.5, lean: 20, head: 20, az: -30, el: 100, ext: 0.3, az2: 30, el2: 100, ext2: 0.3 }], [2.6, { ...UP, hy: 0.86, lean: 0, head: -6, az2: 20, el2: 70, ext2: 0.5 }],
    [2.8, { ...UP, head: 14, headYaw: 40, az2: 20, el2: 70, ext2: 0.5 }], [3.05, { ...UP, lean: 0, Z: 1.1 }], [3.1, { ...UP, lean: -10, head: -20, Z: 1.1 }], [3.4, { Y: 2.2, Z: 5, flip: -60 }], [3.8, { Y: 0.3, Z: 9, flip: -90 }], [4.3, { ...FLAT, Z: 12, flip: -88 }]],
  her: [[0.2, LOOKAWAY(0)], [0.3, { ...LOOKAWAY(30), turn: 35 }], [0.5, { ...LOOKAWAY(30), turn: 35 }], [0.62, { ...LOOKAWAY(20), turn: 20 }],
    [1.0, { ...LOOKAWAY(40), turn: 0, side: 0, az2: 50, el2: -40, ext2: 0.4 }], [1.2, { ...LOOKAWAY(70), turn: 0 }], [1.3, { ...LOOKAWAY(70), turn: 16 }], [1.48, { ...LOOKAWAY(30), turn: 180, side: 6, az2: 30, el2: 40, ext2: 0.3 }], [1.66, { ...LOOKAWAY(-20), turn: 186, az2: 30, el2: 40, ext2: 0.3 }], [1.76, { ...LOOKAWAY(60), turn: 200 }],
    [1.9, { ...LOOKAWAY(50), turn: 345 }], [2, { ...LOOKAWAY(40), turn: 362 }], [2.2, { ...LOOKAWAY(40), turn: 360, side: 0, az2: 50, el2: -40, ext2: 0.4 }],
    [2.6, LOOKAWAY(0)], [2.8, { ...SHOULDER, az: -10, el: 2, ext: 0.5, wz: 0, we: 0, lean: 6, head: 16, headYaw: 0, hy: 0.9 }],
    [3.05, { ...SHOULDER, az: -10, el: 2, ext: 0.5, wz: 0, we: 0, lean: 6, head: 16, headYaw: 0, hy: 0.9 }], [3.1, { ...SHOULDER, ...RECOIL }], [3.35, { ...SHOULDER, lean: -6, hy: 0.86, feet: 'ready', head: -6 }],
    [3.5, { ...SHOULDER, turn: 180, lean: -4, head: 0 }], [3.9, { ...SHOULDER, turn: 180, lean: -4, head: 0 }], [4.2, { ...SHOULDER, turn: 360, lean: 0, head: 6 }]],
  empty: 3.1
}));

// 9. Knock Knock: an ear to its head, three knocks, an ear again. Nobody at home, so she fetches the battering ram.
const BENT = { lean: 84, head: 4, headYaw: 0, side: 0, flip: 0, X: 0, Y: 0, Z: 1.12, hy: 0.8, az: -12, el: -78, ext: 0.5, az2: 12, el2: -78, ext2: 0.5, feet: 'square' };
const HARK = { ...SHOULDER, lean: 34, side: 30, head: 10, headYaw: 40, hy: 0.76, yaw: 0, hz: 0, az2: 96, el2: 50, ext2: 0.24, feet: 'lungeL' };
const RAP = { ...SHOULDER, lean: 12, side: 0, head: 14, headYaw: 0, hy: 0.86, yaw: 6, hz: 0, az2: 16, el2: 10, ext2: 0.3, feet: 'lungeL' }, TOCK = { ...RAP, az2: 2, el2: -28, ext2: 0.46, lean: 18 };
const RAM = { az: -40, el: -66, ext: 0.42, wz: 40, we: 68, az2: 24, el2: -40, ext2: 0.5, lean: 10, head: 0, headYaw: 0, side: 0, yaw: 0, hy: 0.78, hz: 0 };
const knockKnock = scene('rpg', 9, K, (S) => ({
  it: [[0.3, UP], [0.45, { ...UP, head: -20 }], [0.52, { ...UP, Y: 0.14, lean: 20, az: -60, el: 60, az2: 60, el2: 60, feet: [[0.17, 0.07, 0], [-0.2, 0.4, 0.3]] }], [0.72, BENT], [1, BENT],
    [1.14, BENT], [1.19, { ...BENT, head: 34, hy: 0.76 }], [1.28, BENT], [1.34, BENT], [1.39, { ...BENT, head: 34, hy: 0.76 }], [1.48, BENT], [1.54, BENT], [1.59, { ...BENT, head: 34, hy: 0.76 }], [1.68, BENT], [1.8, BENT], [2.06, BENT],
    [2.34, { ...UP, Z: 1.5, lean: -4, side: 8, head: 10 }], [2.54, { ...UP, Z: 1.6, side: -8, headYaw: 20 }], [2.76, { ...UP, Z: 1.6, side: 4, headYaw: 0 }], [2.93, { ...UP, Z: 1.6 }], [3, { ...UP, Z: 1.6, lean: 100, head: 10, az: -8, el: -20, ext: 0.54, az2: 8, el2: -20, ext2: 0.54, feet: [[0.12, 0.3, 0.3], [-0.12, 0.3, 0.3]] }], [3.2, { lean: 104 }],
    [3.3, { Y: 1.4, Z: 2.6, lean: 60, flip: -60, ...FLAIL, feet: 'split' }], [3.55, { Y: 1.8, Z: 5.4, flip: -440 }], [3.8, { ...FLAT, flip: -808, Z: 7.6 }]],
  ride: { bone: 'spine', at: hers(() => S.her, { hand: 'R', along: 1.22 }), from: 2.95, to: 3.22, soft: 0.05 },
  her: [[0.26, { ...SHOULDER, lean: -10, hy: 0.92, feet: [[0.12, 0.07, -0.1], [-0.12, 0.6, 0.5]] }], [0.45, { ...SHOULDER, lean: 14, hy: 0.78, hz: 0.24, feet: [[0.15, 0.07, -0.3], [-0.1, 0.1, 0.94]] }], [0.6, { ...SHOULDER, lean: 6, hz: 0.1, feet: 'lungeR' }], [0.86, HARK], [1, HARK],
    [1.1, RAP], [1.16, TOCK], [1.26, RAP], [1.36, TOCK], [1.46, RAP], [1.56, TOCK], [1.64, RAP], [1.76, HARK], [1.8, HARK], [1.98, HARK],
    [2.14, { ...SHOULDER, lean: -6, side: 8, head: -6, az2: 64, el2: 6, ext2: 0.42, feet: 'square', pz: 0 }], [2.3, { ...RAM, pz: -0.4, feet: 'crossL' }], [2.46, { ...RAM, pz: -0.9, hy: 0.72, feet: 'readyR' }], [2.56, { ...RAM, pz: -0.95, hy: 0.7, lean: 20, feet: [[0.17, 0.07, 0.17], [-0.16, 0.2, -0.5]] }], [2.66, { ...RAM, pz: -0.95, hy: 0.7, lean: 22, feet: [[0.17, 0.07, 0.17], [-0.16, 0.08, -0.1]] }], [2.76, { ...RAM, pz: -0.9, hy: 0.7, lean: 24, feet: 'lungeR' }], [2.86, { ...RAM, pz: -0.4, lean: 28, feet: 'lungeL' }],
    [2.96, { ...RAM, pz: 0.05, lean: 30, hy: 0.7, feet: 'deepR' }], [3.12, { ...RAM, pz: 0.5, lean: 26, hy: 0.72, feet: 'deepL' }], [3.24, { ...RAM, pz: 0.5, el: -30, we: 84, lean: -16, hy: 0.88, feet: 'wide' }], [3.44, { ...RAM, pz: 0.4, el: -40, we: 70, lean: -8, hy: 0.88, feet: 'square', head: -8 }],
    [3.7, { ...SHOULDER, pz: 0.2, lean: 20, head: 10, az2: 20, el2: 60, ext2: 0.3, headYaw: 0, feet: 'lungeL', side: 0 }], [3.92, { ...SHOULDER, pz: 0.05, lean: 4, az2: 60, el2: -30, ext2: 0.4, feet: 'square' }]]
}));

// 10. Piñata: one ankle, held high, and a stick. No sweets yet.
const PIN = { flip: 180, lean: 0, head: 0, side: 0, roll: 0, X: 0, Y: 0, Z: 0.6, hy: 0.92, az: -14, el: 84, ext: 0.54, az2: 14, el2: 84, ext2: 0.54, feet: [[0.06, 0.03, 0], [-0.2, 0.34, 0.24]], limp: 0 };
const THUMP = { ...PIN, flip: 216, lean: 50, head: 30, el: 40, el2: 40, feet: [[0.06, 0.03, 0], [-0.24, 0.5, 0.4]] };
const HOLD_UP = { az2: 8, el2: 66, ext2: 0.56, az: -112, el: 10, ext: 0.44, wz: -40, we: 20, lean: 0, side: -4, yaw: -10, head: 4, headYaw: 0, hy: 0.92, hz: 0, feet: 'wide' };
const SMACK = { ...HOLD_UP, az: -4, el: -26, ext: 0.42, wz: 8, we: 10, yaw: 12, side: 6, hy: 0.86 };
const pinata = scene('rpg', 10, K, (S) => ({
  it: [[0.3, UP], [0.42, { ...UP, lean: 14 }], [0.52, { ...PIN, flip: 60, lean: 10, ...FLAIL }], [0.72, { ...PIN, flip: 200 }], [0.86, { ...PIN, flip: 168 }], [1.1, PIN],
    [1.33, PIN], [1.4, THUMP], [1.54, { ...PIN, flip: 156 }], [1.68, { ...PIN, flip: 190 }], [1.83, PIN], [1.9, THUMP], [2.02, { ...PIN, flip: 164 }], [2.1, PIN],
    [2.3, { ...PIN, hy: 0.86 }], [2.42, { ...PIN, Y: 0.8, Z: 0.8, ...FLAIL }], [2.7, { Y: 2.7, Z: 1, flip: 420, feet: 'split' }], [2.9, { Y: 1.7, Z: 1.05, flip: 560 }], [3.04, { Y: 0.34, Z: 1.1, flip: 636, lean: 0 }],
    [3.12, { Y: 0.8, Z: 1.9, flip: 700, lean: 60 }], [3.4, { Y: 3.2, Z: 5, flip: 1000, lean: 10 }], [3.8, { ...PRONE, flip: 1528, Z: 8.6 }]],
  ride: { bone: 'foot.L', at: hers(() => S.her, 'hand.L'), from: 0.5, to: 2.34, soft: 0.1 },
  her: [[0.24, { ...SHOULDER, hy: 0.6, lean: 40, az2: 10, el2: -46, ext2: 0.54, feet: 'lungeL' }], [0.42, { ...SHOULDER, hy: 0.58, lean: 44, az2: 6, el2: -50, ext2: 0.56, feet: 'lungeL' }], [0.6, { ...HOLD_UP, hy: 0.96, lean: -10 }], [1.1, HOLD_UP],
    [1.24, { ...HOLD_UP, az: -130, yaw: -24, hy: 0.86 }], [1.36, SMACK], [1.44, { ...SMACK, az: 40, yaw: 24 }], [1.58, { ...HOLD_UP, side: 20, head: 20, hy: 0.8 }], [1.74, { ...HOLD_UP, az: -130, yaw: -24, hy: 0.86 }], [1.86, SMACK], [1.94, { ...SMACK, az: 40, yaw: 24 }], [2.1, HOLD_UP],
    [2.24, { ...HOLD_UP, hy: 0.76, lean: 4, el2: 62 }], [2.36, { ...HOLD_UP, hy: 1, lean: -14, el2: 88, head: -20, feet: 'square', turn: 0 }], [2.56, { ...HOLD_UP, az: -90, el: 0, ext: 0.5, wz: 0, we: 0, az2: 20, el2: 40, ext2: 0.26, head: 20, turn: 60, feet: 'crossL' }], [2.76, { ...HOLD_UP, az: -90, el: 0, ext: 0.5, wz: 0, we: 0, az2: 20, el2: 40, ext2: 0.26, head: 20, turn: 240, feet: 'crossR' }],
    [2.92, { ...HOLD_UP, az: -120, el: 6, ext: 0.5, wz: -30, we: 0, az2: 20, el2: 30, ext2: 0.3, head: 0, turn: 360, yaw: -40, hy: 0.76, feet: 'wide' }], [3.05, { ...SMACK, az: 0, el: -10, ext: 0.54, wz: 0, we: 0, az2: -20, el2: 0, ext2: 0.4, yaw: 20, lean: 16, turn: 360, feet: 'lungeL' }], [3.16, { ...SMACK, az: 100, el: 20, ext: 0.5, wz: 30, we: 10, az2: 60, el2: 20, ext2: 0.4, yaw: 50, lean: -6, hy: 0.92, feet: 'lungeL' }], [3.4, { az: 104, el: 24, yaw: 46, head: -10 }],
    [3.62, { ...SHOULDER, yaw: 0, side: 0, lean: 50, head: 20, headYaw: 30, hy: 0.7, az2: 30, el2: -60, ext2: 0.5, feet: 'wide' }], [3.8, { headYaw: -30 }], [4, { ...SHOULDER, lean: 0, head: 0, headYaw: 0, hy: 0.88, az2: 64, el2: 10, ext2: 0.42, feet: 'square' }]]
}));

export default { abuse_rpg_4: megaphone, abuse_rpg_5: peekaboo, abuse_rpg_6: hotSeat, abuse_rpg_7: rollingPin, abuse_rpg_8: mindHead, abuse_rpg_9: knockKnock, abuse_rpg_10: pinata };
