// abuses/polearm2.js: seven more for the polearm. Times are seconds (stage.js `scene`).
import { KITS } from '../weapons/kits.js';
import { scene, on, hers, FLAT, PRONE, KNEEL, LIMP, FLAIL, CHOKE, CURL } from './stage.js';
const K = KITS.polearm;

// 4. Pancake: scooped off the floor on the flat of the pole, one flip in the air, caught, and then a bigger toss that lands it flat.
const PAN = { az: 0, el: 0, ext: 0.54, lean: 0, hy: 0.9, feet: 'square', head: 0 };
const PANCAKE = { flip: -88, turn: 90, X: 0, Y: 0.44, Z: 1.33, ...LIMP, head: 0, lean: 0, hy: 0.9 };
const pancake = scene('polearm', 4, K, (S) => ({
  it: [[0.2, { lean: -6, head: -12 }], [0.42, { lean: 20, head: 30, az: -60, el: -20, az2: 60, el2: -20, ext: 0.4, ext2: 0.4 }], [0.5, { flip: -10, lean: 24, Y: 0.1, az: -80, el: -30, az2: 80, el2: -30, ext: 0.5, ext2: 0.5, head: 20 }],
    [0.75, { flip: -30, lean: 6, Y: 0.5, head: 10, side: 4 }], [1.1, PANCAKE], [1.42, PANCAKE], [1.45, { ...PANCAKE, Y: 1.73, Z: 1.4 }], [1.6, { ...PANCAKE, Y: 1.7, flip: -240, X: 0.12, Z: 1.4 }], [1.86, { ...PANCAKE, flip: -448, X: 0.28, Y: 0.38, Z: 1.34 }], [1.96, { ...PANCAKE, flip: -448, X: 0.24, Y: 0.0, Z: 1.38 }], [2.03, { ...PANCAKE, flip: -448, X: 0.12, Y: 0.2, Z: 1.35 }], [2.1, { ...PANCAKE, flip: -448 }],
    [2.3, { ...PANCAKE, flip: -448, Y: 3.4, Z: 1.2, side: 0 }], [2.7, { flip: -700, Y: 1.2, Z: 1.2 }], [2.92, { flip: -1010, Y: 0.9, Z: 1.3 }], [3.02, { ...FLAT, Z: 1.3, turn: 90, flip: -1168 }], [3.3, { ...FLAT, Z: 1.3, turn: 90, flip: -1168, side: 4 }], [3.5, { ...FLAT, Z: 1.3, turn: 90, flip: -1168, side: -4 }], [3.8, { ...FLAT, Z: 1.3, turn: 90, flip: -1168, side: 0 }]],
  ride: { bone: 'hips', at: hers(() => S.her, { hand: 'R', along: 1.0 }), from: 0.5, to: 1.42, soft: 0.1 },
  her: [[0.02, { wz: 0, we: 0 }], [0.12, { az: -30, el: -20, ext: 0.44, we: 0, lean: 14, hy: 0.74, feet: 'lungeL', yaw: -6 }], [0.25, { az: 0, el: -52, ext: 0.5, lean: 26, hy: 0.56, feet: 'lungeL' }], [0.42, { az: 0, el: -52, ext: 0.5, lean: 26, hy: 0.56 }],
    [0.5, { az: 0, el: 12, ext: 0.52, lean: -10, hy: 0.92, feet: 'square' }], [0.62, { el: 30, lean: -14, hy: 1.0 }], [0.9, { el: 20, hy: 0.9, lean: -6 }], [1.1, PAN], [1.3, { hy: 0.7, lean: 8, el: -4, head: 16 }], [1.45, { hy: 1.02, lean: -10, el: 36, ext: 0.56, head: -30 }], [1.6, { hy: 0.94, lean: -8, el: 14, head: -34, px: 0.1, feet: 'crossL' }], [1.74, { hy: 0.88, lean: -2, el: 2, ext: 0.54, head: -20, px: 0.26, feet: 'wide' }], [1.86, { hy: 0.84, lean: 0, el: 0, ext: 0.54, head: 0, px: 0.28, feet: 'wide' }],
    [1.96, { hy: 0.64, lean: 12, el: -4, ext: 0.54, head: 20, px: 0.24, feet: 'wide' }], [2.1, { ...PAN, px: 0 }],
    [2.3, { el: 60, ext: 0.5, lean: -12, feet: 'square', px: 0, hy: 0.92 }], [2.5, { el: 70, lean: -8, head: -30 }], [2.7, { az2: 20, el2: 60, ext2: 0.3, head: -30 }], [2.85, { head: 20, el: 0 }], [2.95, { head: 40, el: -30, ext: 0.5, pz: -0.3 }], [3.05, { el: -50, ext: 0.6, lean: 10, hy: 0.9, head: 30, az2: -20, el2: 0, ext2: 0.4 }], [3.3, { ext: 0.56, el: -46, lean: 16 }], [3.6, { az: 0, el: 0, ext: 0.5, lean: 0, hy: 0.9, px: 0, pz: 0, turn: 0, head: 0, az2: -20, el2: 0, ext2: 0.4, feet: 'ready' }]]
}));

// 5. Short Arms: its arms go round like windmills, and she does not care until she does.
const WIND = (k) => { const a = (k * 45 * Math.PI) / 180; return { az: 70 * Math.sin(a), el: 20 + 50 * Math.cos(a), az2: -70 * Math.sin(a), el2: 20 - 50 * Math.cos(a), ext: 0.5, ext2: 0.5, feet: k % 2 ? 'readyR' : 'ready' }; };
const LEAN = { lean: 30, head: 6, hy: 0.7, side: 0 };
const windmill = Array.from({ length: 15 }, (_, i) => [1.1 + ((i + 1) * 0.8) / 16, { ...LEAN, ...WIND(i + 1) }]);
const shortArms = scene('polearm', 5, K, (S) => ({
  it: [[0.2, { lean: -4, head: -8 }], [0.42, { lean: -10, head: -20, hy: 0.8 }], [0.52, { lean: -16, head: -24 }], [0.7, { lean: 0, head: 10, side: 4, az: -30, el: -40, ext: 0.4, az2: 30, el2: -40, ext2: 0.4 }], [0.9, { lean: 10, head: 20, side: -3, az: -20, el: -10, ext: 0.4, az2: 14, el2: 10, ext2: 0.4 }],
    [1.1, { ...LEAN, ...WIND(0) }], ...windmill, [1.46, { lean: 30 }], [1.5, { lean: -14, head: -26, hy: 0.8 }], [1.6, { lean: 20, head: 0 }], [1.9, { ...LEAN, ...WIND(16) }],
    [2.1, { ...LEAN, feet: 'ready', az2: -10, el2: 16, ext2: 0.44 }], [2.3, { lean: 34, Z: 1.2 }], [2.5, { lean: 40, Z: 1.35, hy: 0.7, feet: 'readyR' }], [2.75, { flip: -90, Y: 0.4, Z: 1.5, lean: 0, hy: 0.9, ...FLAIL, feet: 'split' }], [2.95, { flip: -90, Y: 0.4, Z: 1.6, ...LIMP }],
    [3.1, { flip: -88, Y: -0.3, Z: 1.7 }], [3.3, { ...FLAT, Z: 2.2 }], [3.5, { ...FLAT, Z: 2.2, side: 3 }], [3.7, { ...FLAT, Z: 2.2, side: -3 }], [3.9, { ...FLAT, Z: 2.2, side: 0 }]],
  grab: [{ part: 'hand.L', at: on(() => S.it, 'head', [0, 0.06, -0.14]), from: 0.8, to: 2.2, soft: 0.12 }],
  her: [[0.02, { wz: 0, we: 0 }], [0.2, { az: 0, el: 30, ext: 0.34, wz: 180, we: 0, lean: -12, hy: 0.84, feet: 'ready' }], [0.45, { az: 0, el: 20, ext: 0.3, lean: 12, hy: 0.9, feet: 'lungeL' }], [0.6, { ext: 0.44, lean: 4 }],
    [0.8, { az: -40, el: 0, ext: 0.44, wz: 0, we: 85, lean: 0, hy: 0.9, feet: 'ready' }], [1.1, { az: -40, el: 0, ext: 0.44, wz: 0, we: 85, lean: 4, hy: 0.9, feet: 'crossL', az2: 0, el2: 30, ext2: 0.56, headYaw: 0, head: 0 }],
    [1.3, { headYaw: 40, head: -6 }], [1.46, { ext2: 0.56 }], [1.5, { ext2: 0.66, lean: 8 }], [1.58, { ext2: 0.56 }], [1.7, { headYaw: 40, head: -6 }], [1.9, { az: -40, el: 0, ext: 0.44, wz: 0, we: 85, lean: 4, hy: 0.9, feet: 'crossL', az2: 0, el2: 30, ext2: 0.56, headYaw: 0, head: 0 }],
    [2.2, { az2: -10, el2: 0, ext2: 0.4, feet: 'ready', lean: 2 }], [2.5, { px: -0.6, turn: 40, az: -40, el: 2, ext: 0.56, we: 0, wz: 0, hy: 0.9, lean: 6, feet: 'lungeR' }], [2.75, { px: -0.6, turn: 40 }], [3.0, { el: 60, ext: 0.5, we: 60, lean: -8 }],
    [3.2, { el: -30, we: -30, ext: 0.74, lean: -4, hy: 1.0 }], [3.3, { el: -30, we: -30, ext: 0.74 }], [3.6, { lean: 16, hy: 0.84, head: 10 }]]
}));

// 6. Rotisserie: run through on the spit, turned over a fire, then a whip that sends it off the end of the pole.
const SPIT = { flip: -88, turn: 0, Y: -0.72, roll: 0, hy: 0.9, lean: 0, head: 0, side: 0, feet: 'ready', az: -84, el: -10, az2: 84, el2: -10, ext: 0.5, ext2: 0.5 };
const crank = (k) => { const a = (k * 45 * Math.PI) / 180; return { az: 10 * Math.sin(a), el: 8 * Math.cos(a), az2: -10 * Math.sin(a), el2: -8 * Math.cos(a) }; };
const handle = Array.from({ length: 7 }, (_, i) => [1.1 + ((i + 1) * 1.0) / 8, { roll: (360 * (i + 1)) / 8, ...crank(i + 1) }]);
const rotisserie = scene('polearm', 6, K, (S) => ({
  it: [[0.2, { lean: -4 }], [0.4, { lean: -20, head: 20 }], [0.5, { lean: 30, head: 30, ...FLAIL, hy: 0.6, feet: 'wide' }], [0.65, { flip: -40, Y: 0.3, Z: 1.2, ...FLAIL }], [0.8, { ...SPIT, Z: 1.1, Y: 0.1 }],
    [1.1, { ...SPIT, roll: 0, Z: 1.1, ...LIMP }], ...handle, [1.6, { roll: 380, side: 6, head: 16 }], [1.7, { side: 0, head: 0 }],
    [2.1, { ...SPIT, roll: 360, Z: 1.1, ...LIMP }], [2.9, { ...SPIT, roll: 360, Z: 1.1, ...LIMP }],
    [3.1, { flip: -88, Y: 0.06, Z: 1.65, turn: 0, ...LIMP }], [3.35, { Y: 0.0, Z: 3.0, turn: 360, flip: -88 }], [3.7, { Y: -0.72, Z: 5.0, turn: 600, flip: -88 }], [4.3, { ...FLAT, Z: 7.1, turn: 720 }]],
  ride: { bone: 'hips', at: hers(() => S.her, { hand: 'R', along: 1.3 }), from: 0.8, to: 3.05, soft: 0.1 },
  her: [[0.02, { wz: 0, we: 0 }], [0.25, { az: -30, el: -10, ext: 0.44, lean: -12, hy: 0.8, feet: 'lungeL' }], [0.5, { az: 0, el: 0, ext: 0.56, lean: 22, hy: 0.7, feet: 'lungeL' }], [0.65, { ext: 0.56, lean: 22 }],
    [0.8, { az: 0, el: 0, ext: 0.5, lean: 2, hy: 0.62, feet: 'square' }], [1.1, { az: 0, el: 0, ext: 0.5, lean: 2, hy: 0.62, feet: 'square', az2: 0, el2: 0, ext2: 0.5, roll: 0 }],
    [1.6, { az2: 0, el2: 40, ext2: 0.5, lean: 6 }], [1.7, { az2: -10, el2: 30, ext2: 0.5, lean: 2 }], [1.9, { az2: 0, el2: 0, ext2: 0.5 }],
    [2.1, { az: 0, el: 0, ext: 0.5, lean: 2, hy: 0.62, feet: 'square', az2: 0, el2: 0, ext2: 0.5 }],
    [2.3, { az2: -10, el2: 70, ext2: 0.3, lean: 0, hy: 0.7 }], [2.4, { az2: 0, el2: -20, ext2: 0.56, lean: 30, hy: 0.6 }], [2.55, { az2: 40, el2: 40, ext2: 0.4 }], [2.7, { az2: 60, el2: 30, ext2: 0.4 }], [2.8, { az2: 40, el2: 50, ext2: 0.4 }],
    [2.75, { az: 170, el: 30, ext: 0.5, we: 0, lean: -10, hy: 0.8 }], [3.1, { az: 0, el: -5, ext: 0.56, lean: 22, hy: 0.7, feet: 'lungeL' }], [3.3, { az: 40, el: 40, wz: 0, we: 0, lean: 6, hy: 0.84, feet: 'square' }], [4.3, { az: 0, el: 0, ext: 0.5, lean: 0, hy: 0.9, px: 0, pz: 0, turn: 0, wz: 360, az2: -20, el2: 0, ext2: 0.4, feet: 'ready' }]],
}));

// 7. Stand Up Straight: a drill sergeant with a long pole. Chin up, stomach in, shoulders back, and then a salute she does not return for long.
const SAG = { lean: 6, hy: 0.9, head: 4, side: 0 };
const ATTN = { hy: 0.94, lean: 0, head: -10, side: 0, feet: 'together', az: -6, el: -80, ext: 0.4, az2: 6, el2: -80, ext2: 0.4 };
const UP = { az: -25, el: 0, ext: 0.3, wz: 0, we: 85, lean: 0, hy: 0.9, feet: 'ready', px: -0.5, pz: 0 };
const drill = scene('polearm', 7, K, (S) => ({
  it: [[0.2, { lean: 6, hy: 0.86 }], [0.42, { lean: 14, head: 10 }], [0.5, { ...ATTN }], [0.9, { ...ATTN, head: -4 }], [1.0, { ...SAG }], [1.12, { lean: 10, hy: 0.88 }], [1.25, { lean: -22, hy: 0.8, head: 0, side: 0 }], [1.36, { lean: -4, hy: 1.02, head: -20, feet: 'ball' }], [1.5, { lean: 12, hy: 0.9, head: 4, feet: 'ready' }],
    [1.62, { lean: -2, hy: 0.92 }], [1.75, { lean: -14, yaw: -10, hy: 1.0, head: -18, side: 0 }], [1.9, { lean: -8, hy: 0.96, head: -12 }], [2.0, { ...SAG }],
    [2.25, { ...ATTN, az2: 30, el2: 130, ext2: 0.3, head: -10 }], [2.5, { ...ATTN, az2: 30, el2: 130, ext2: 0.3, head: 14, lean: -2 }], [2.75, { ...ATTN, az2: 30, el2: 130, ext2: 0.3, head: -6 }], [2.9, { ...ATTN, az2: 30, el2: 130, ext2: 0.3, head: -6 }],
    [3.05, { flip: -88, Y: -0.72, Z: 1.1, hy: 0.9, lean: 0, head: 0, side: 0, roll: 0, az: -84, el: -10, az2: 30, el2: 130, ext2: 0.3, feet: [[0.2, 0.06, 0.02], [-0.2, 0.06, 0.04]] }], [3.3, { ...FLAT, Z: 1.1, az2: 30, el2: 130, ext2: 0.3 }], [4.2, { ...FLAT, Z: 1.1, az2: 30, el2: 130, ext2: 0.3 }]],
  her: [[0.02, { wz: 0, we: 0 }], [0.3, { az: 0, el: -10, ext: 0.4, wz: 180, we: 0, lean: 6, hy: 0.9, feet: 'ready' }], [0.45, { az: 0, el: -10, ext: 0.26, wz: 180, lean: 8, hy: 0.9, pz: -0.2 }], [0.6, { ...UP, px: -0.5, feet: 'readyR' }],
    [0.8, { ...UP, px: -0.5, feet: 'ready' }], [1.0, { ...UP, px: -0.5 }], [1.1, { ...UP, px: 0, feet: 'readyR' }], [1.2, { az: 35, el: 0, ext: 0.26, wz: 180, we: 0, lean: 8, hy: 0.9, px: 0 }], [1.25, { az: 35, el: 0, ext: 0.26, wz: 180, we: 0, lean: 8, hy: 0.9, px: 0 }], [1.32, { ...UP, px: -0.5 }],
    [1.5, { ...UP, px: -0.5, feet: 'ready' }], [1.62, { az: 0, el: 0, ext: 0.3, wz: 0, we: 0, pz: 0, px: 0, lean: 0, hy: 0.94, feet: 'ready' }], [1.75, { az: 0, el: 0, ext: 0.56, wz: 0, we: 0, pz: 0, px: 0, lean: 2, hy: 0.94 }], [1.9, { ...UP, px: -0.5, pz: 0 }], [2.0, { ...UP, px: -0.5 }],
    [2.25, { az: -25, el: 0, ext: 0.3, wz: 0, we: 85, px: -0.5, pz: 0, az2: 30, el2: 110, ext2: 0.3, lean: -2, hy: 0.94 }], [2.5, { head: 20 }], [2.7, { head: 0, px: -0.5, turn: 120 }], [2.8, { turn: 120, px: -0.5, az: -10, we: 85 }],
    [3.05, { turn: 120, px: -0.5, az: -120, el: -30, ext: 0.56, wz: 0, we: -30, lean: -18, hy: 0.9 }], [3.2, { turn: 120, px: -0.5, az: -120, el: -30, ext: 0.56, we: -30, lean: -18 }], [3.6, { turn: 0, px: 0, az: 0, el: 0, ext: 0.5, we: 0, wz: 0, lean: 0, hy: 0.9, az2: -20, el2: 0, ext2: 0.4, feet: 'ready' }], [4.2, { turn: 0, px: 0, az: 0, el: 0, ext: 0.5, we: 0, wz: 0, lean: 0, hy: 0.9, az2: -20, el2: 0, ext2: 0.4, feet: 'ready' }]]
}));

// 8. Colours: hooked by the collar, run up the pole like a flag, saluted, and let go. Then the flag comes down.
const FLAG = { roll: 80, flip: 0, lean: 0, hy: 0.9, head: 0, side: 0, az: -60, el: 10, az2: 60, el2: 10, ext: 0.5, ext2: 0.5, feet: 'split' };
const colours = scene('polearm', 8, K, (S) => ({
  it: [[0.2, { lean: 4, head: -4 }], [0.42, { lean: -8, head: -10 }], [0.5, { lean: -14, head: -20, side: -4 }], [0.7, { lean: 4, head: 0, side: 0, Z: 1.0 }], [0.8, { lean: 0, Z: 0.85, head: -6 }], [1.0, { lean: 6, Z: 0.85, head: 10, roll: 20 }],
    [1.15, { roll: 50, head: 0, lean: 0, Z: 0.85, feet: 'hang' }], [1.3, { ...FLAG, feet: 'split' }], [1.45, { ...FLAG, side: 6, feet: 'hang' }], [1.6, { ...FLAG, side: -6, feet: 'split' }], [1.7, { ...FLAG, roll: 100, side: 0 }], [1.78, { ...FLAG, roll: 84, side: 0 }], [1.88, { ...FLAG, side: 6, feet: 'hang' }], [1.97, { ...FLAG, side: -6, feet: 'split' }], [2.1, { ...FLAG }],
    [2.35, { ...FLAG, az2: 60, el2: 10 }], [2.6, { ...FLAG, head: -18 }], [2.85, { ...FLAG, roll: 90, Y: 1.4, Z: 0.85 }], [3.2, { Y: 0.1, Z: 0.62, roll: 90, flip: 30, hy: 0.3, lean: 50, feet: 'ready' }], [3.3, { Y: 0.4, Z: 0.62, roll: 90, flip: 50, hy: 0.22, lean: 60, feet: 'ready' }], [3.6, { ...FLAT, Z: 0.9, side: 0 }], [3.8, { ...FLAT, Z: 0.9, side: 0 }]],
  ride: { bone: 'head', at: hers(() => S.her, { hand: 'R', along: 0.8 }, [0, 0.0, 0]), from: 0.8, to: 2.85, soft: 0.12 },
  her: [[0.02, { wz: 0, we: 0 }], [0.2, { az: 0, el: -10, ext: 0.44, lean: 6, hy: 0.9, feet: 'ready' }], [0.5, { az: 0, el: 12, ext: 0.5, lean: 10, hy: 0.9, feet: 'lungeL' }], [0.65, { az: 0, el: 12, ext: 0.5, lean: 10 }],
    [0.8, { az: -10, el: 0, ext: 0.56, wz: 0, we: 85, lean: -6, hy: 0.9, feet: 'together' }], [0.9, { az2: 20, el2: -10, ext2: 0.4 }], [1.0, { az2: 10, el2: 40, ext2: 0.4 }], [1.1, { az2: 0, el2: 80, ext2: 0.3 }], [1.2, { az2: 0, el2: 100, ext2: 0.3 }], [1.3, { az2: 30, el2: 130, ext2: 0.3, az: -10, el: 0, ext: 0.5, we: 85, lean: -8, hy: 0.92, feet: 'together' }],
    [1.5, { lean: -8 }], [1.7, { az: -18 }], [1.78, { az: -10 }], [2.1, { az2: 30, el2: 130, ext2: 0.3, az: -10, el: 0, ext: 0.5, we: 85, lean: -8, hy: 0.92, feet: 'together' }],
    [2.35, { az2: 20, el2: -30, ext2: 0.4, lean: -6 }], [2.6, { head: -20 }], [2.85, { head: 0, ext: 0.6, lean: -4 }], [3.05, { ext: 0.5, lean: 4 }],
    [3.5, { az: -60, we: 40, ext: 0.5, lean: 0, feet: 'ready' }], [3.7, { az: -100, we: 30, ext: 0.5, feet: 'ready' }], [4.3, { az: 0, el: 0, ext: 0.5, we: 0, wz: 0, lean: 0, hy: 0.9, px: 0, pz: 0, turn: 0, az2: -20, el2: 0, ext2: 0.4, feet: 'ready' }]]
}));

// 9. Eight Ball: rapped on the head, it rolls up and away. She steps back to line it up: the point is the tip of the cue.
const DRAW = (ext) => ({ az: 0, el: -4, ext, wz: 0, we: -7, az2: 0, el2: -30, ext2: 0.54, lean: 58, head: -34, hy: 0.56, feet: 'deepL', side: 0, pz: -1.2 });
const BALL = { ...CURL, Z: 2.2 };
const eight = scene('polearm', 9, K, (S) => ({
  it: [[0.2, { lean: 4 }], [0.4, { lean: -4, head: -10 }], [0.5, { lean: 30, head: 30, side: 0 }], [0.64, { ...CURL, Z: 1.3, Y: -0.5 }], [0.72, { flip: -90, Z: 1.5, Y: -0.24 }], [0.86, { flip: -270, Z: 1.9, Y: -0.24 }], [0.95, { ...CURL, Z: 2.1, flip: -360 }], [1.05, { ...BALL, flip: -376 }], [1.14, { ...BALL, flip: -360 }],
    [1.2, { ...BALL, flip: -360, side: 0 }], [1.34, { side: 4 }], [1.46, { side: -4 }], [1.58, { side: 0, flip: -360 }], [1.66, { flip: -386, Z: 2.3 }], [1.78, { flip: -350, Z: 2.18 }], [1.9, { flip: -364, Z: 2.2 }], [2.0, { ...BALL, flip: -360, side: 0 }],
    [2.75, { ...BALL, flip: -360 }], [2.79, { Y: -0.24, Z: 2.9, flip: -450 }], [2.96, { Z: 6, flip: -810, Y: -0.24 }], [3.04, { Z: 5.4, flip: -760, Y: -0.24 }], [3.26, { Z: 0.6, flip: -400, Y: -0.24 }], [3.3, { ...BALL, Z: 0.36, flip: -360 }], [3.46, { Z: 0.34, flip: -360 }], [3.66, { ...FLAT, Z: 0.95, flip: -448 }], [4.2, { ...FLAT, Z: 0.95, flip: -448 }]],
  her: [[0.02, { wz: 0, we: 0 }], [0.3, { az: -20, el: 60, ext: 0.4, we: 40, lean: -10, hy: 0.88, feet: 'ready' }], [0.5, { az: 4, el: 4, ext: 0.5, we: -14, lean: 14, hy: 0.84, feet: 'lungeL' }], [0.66, { az: 0, el: 0, ext: 0.4, we: 30, lean: 0, hy: 0.9, feet: 'crossL', pz: -0.3 }], [0.8, { feet: 'crossR', pz: -0.8 }],
    [1.0, DRAW(0.3)], [1.2, DRAW(0.3)], [1.35, DRAW(0.46)], [1.48, DRAW(0.3)], [1.6, DRAW(0.56)], [1.7, DRAW(0.4)], [1.85, DRAW(0.46)], [2.0, DRAW(0.3)],
    [2.2, { az: -10, el: 0, ext: 0.4, we: 64, lean: 0, head: -8, hy: 0.9, feet: 'square', az2: 10, el2: 50, ext2: 0.5 }], [2.28, { az2: 4, ext2: 0.54 }], [2.36, { az2: 14, ext2: 0.48 }], [2.52, { ...DRAW(0.3), az2: 0 }], [2.66, { ...DRAW(0.2), hz: -0.16 }], [2.75, { ...DRAW(0.62), hz: 0.14 }], [2.84, { ...DRAW(0.64), hz: 0.16 }],
    [3.0, { az: -10, el: 0, ext: 0.4, we: 60, hz: 0, lean: -4, head: 0, hy: 0.9, feet: 'square', az2: 20, el2: 10, ext2: 0.4, pz: -0.9 }], [3.2, { feet: [[0.1, 0.07, -0.05], [-0.12, 0.62, 0.5]], hy: 0.92, pz: -0.4 }], [3.3, { feet: [[0.1, 0.07, -0.1], [-0.12, 0.72, 0.5]], hy: 0.9, lean: 4 }], [3.46, { feet: [[0.1, 0.07, -0.1], [-0.12, 0.66, 0.56]], lean: 8 }], [3.56, { feet: [[0.1, 0.07, -0.1], [-0.12, 0.7, 0.9]], lean: -14 }],
    [3.8, { feet: 'square', lean: 0, hy: 0.9, pz: -0.3 }], [4.3, { az: 0, el: 0, ext: 0.5, we: 0, wz: 0, lean: 0, hy: 0.9, px: 0, pz: 0, turn: 0, az2: -20, el2: 0, ext2: 0.4, feet: 'ready' }]]
}));

// 10. Fishing: it bites, it wriggles on the end of the line, she looks at how small it is, and the big cast sends it miles away.
const FISH = { side: 30, lean: 0, head: 0, feet: 'split', flip: 0, roll: 0 };
const fishing = scene('polearm', 10, K, (S) => ({
  it: [[0.2, { lean: 4 }], [0.3, { lean: -6, head: -10 }], [0.5, { lean: -10, head: 14 }], [0.55, { lean: -16, head: -22, side: -4 }], [0.7, { lean: -6, Z: 1.4, Y: 0.1 }],
    [1.2, { ...FISH }], [1.45, { ...FISH, side: -30, feet: 'hang' }], [1.7, { ...FISH, side: 40, lean: 8, feet: 'split' }], [1.8, { ...FISH, side: -20, feet: 'hang' }], [1.95, { ...FISH, side: 30, feet: 'split' }], [2.2, { ...FISH }],
    [2.4, { side: 0, lean: 0, head: 0, feet: 'split' }], [2.55, { side: 12, head: 14 }], [2.75, { side: -12, head: -14 }], [2.95, { side: 0, head: 0 }], [3.15, { side: 0, lean: 0 }],
    [3.2, { Y: 2.2, Z: 2.0, flip: 0, roll: 0, turn: 0, lean: 0, head: 0, side: 0, feet: 'ready' }], [3.5, { Y: 2.5, Z: 5.0, flip: -300, turn: 360 }], [4.3, { ...FLAT, Z: 9.0, turn: 720 }]],
  ride: { bone: 'head', at: hers(() => S.her, { hand: 'R', along: 2.4 }), from: 0.7, to: 3.15, soft: 0.12 },
  her: [[0.02, { wz: 0, we: 0 }], [0.3, { az: 170, el: 40, ext: 0.5, lean: -10, hy: 0.84, feet: 'lungeL' }], [0.45, { az: 0, el: 10, ext: 0.56, lean: 12, hy: 0.9, feet: 'lungeL' }], [0.55, { az: 0, el: 10, ext: 0.56, lean: 12 }],
    [0.75, { az: -10, el: 0, ext: 0.5, we: 40, lean: -6, hy: 0.5, feet: 'wide' }], [1.2, { az: -10, el: 0, ext: 0.5, we: 36, lean: -14, hy: 0.5, feet: 'wide' }], [1.6, { we: 28, lean: -12 }], [1.9, { we: 40, lean: -14 }], [2.2, { az: -10, el: 0, ext: 0.5, we: 36, lean: -14, hy: 0.5, feet: 'wide' }],
    [2.4, { az: -20, el: 20, ext: 0.4, we: 20, lean: -2, hy: 0.7, feet: 'ready' }], [2.55, { az2: 40, el2: 80, ext2: 0.3 }], [2.8, { az: 170, el: 30, we: 0, ext: 0.5, lean: -16, hy: 0.9 }], [3.05, { az: 0, el: 90, we: 0, lean: -6, hy: 0.9, feet: 'lungeL' }],
    [3.2, { az: 0, el: 10, we: -10, ext: 0.56, lean: 22, hy: 0.8, feet: 'lungeL' }], [3.6, { az: 0, el: -10, we: 0, ext: 0.44, lean: -12, hy: 0.46, feet: 'wide', az2: -10, el2: 0, ext2: 0.4 }], [4.3, { az: 0, el: 0, ext: 0.5, we: 0, wz: 0, lean: -6, hy: 0.6, px: 0, pz: 0, turn: 0, az2: -20, el2: 0, ext2: 0.4, feet: 'wide' }]]
}));
export default { abuse_polearm_4: pancake, abuse_polearm_5: shortArms, abuse_polearm_6: rotisserie, abuse_polearm_7: drill, abuse_polearm_8: colours, abuse_polearm_9: eight, abuse_polearm_10: fishing };
