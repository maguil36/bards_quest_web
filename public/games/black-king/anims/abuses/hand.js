// abuses/hand.js: the five Abuses of her bare hands. Times are seconds (stage.js `scene`).
import { KITS } from '../weapons/kits.js';
import { scene, on, FLAT, LIMP, FLAIL } from './stage.js';
const K = KITS.hand;

// 1. Speed Bag: a slap to stand it up, fists round each other in front of its face, then an uppercut from the floor.
const speed = scene('hand', 1, K, (S) => ({
  it: [[0, { lean: 30, head: 30, hy: 0.72, ...LIMP }], [0.3, { lean: 34, head: 36 }], [0.45, { lean: -16, head: -28 }], [0.62, { lean: 0, head: 0, hy: 0.82 }],
    [1.0, { head: 0, lean: 2 }], [1.15, { head: -22, lean: -6 }], [1.35, { head: 20, lean: 4 }], [1.55, { head: -22, lean: -6 }], [1.8, { head: 0, lean: 2 }],
    [2.85, { head: 0, lean: 0, hy: 0.82 }], [2.95, { head: -34, lean: -18, Y: 0.25, ...FLAIL }], [3.2, { Y: 1.1, lean: -6, head: -10 }], [3.45, { Y: 0.8, flip: -40, lean: 0, head: 0, Z: 1.3 }], [3.8, { ...FLAT, Z: 1.5 }]],
  her: [[0.2, { lean: -8, hy: 0.84, feet: 'ready', pz: 0.4 }], [0.25, { az: -110, el: 10, ext: 0.45, lean: -12, feet: 'readyR' }], [0.45, { az: -34, el: 14, ext: 0.6, we: 20, lean: 18, hy: 0.88, feet: 'readyR', pz: 0.6 }],
    [0.6, { az: -20, el: 30, ext: 0.4, we: 40, lean: 6, hy: 0.86, feet: 'ready', pz: 0.5 }],
    [1.0, { az: -14, el: 26, ext: 0.44, az2: 14, el2: 16, ext2: 0.44, lean: 8, pz: 0.5 }], [1.15, { az: -6, el: 14, ext: 0.6, az2: 16, el2: 26, ext2: 0.42 }], [1.25, { az: -16, el: 28, ext: 0.44, az2: 10, el2: 14, ext2: 0.5 }],
    [1.35, { az: -14, el: 16, ext: 0.42, az2: 6, el2: 14, ext2: 0.6 }], [1.45, { az: -10, el: 28, ext: 0.44, az2: 14, el2: 26, ext2: 0.42 }], [1.55, { az: -6, el: 14, ext: 0.6, az2: 16, el2: 26, ext2: 0.42 }],
    [1.65, { az: -16, el: 26, ext: 0.44, az2: 12, el2: 16, ext2: 0.44 }], [1.8, { az: -14, el: 26, ext: 0.44, az2: 14, el2: 16, ext2: 0.44, lean: 8 }],
        [2.1, { hy: 0.7, lean: 24, feet: 'deepR', pz: 0.45, az: -60, el: -60, ext: 0.44, az2: 30, el2: -10, ext2: 0.4 }], [2.2, { el: -60, we: 0 }], [2.28, { el: -10 }], [2.35, { el: 80 }], [2.42, { el: 10 }], [2.5, { el: -60 }], [2.57, { el: -10 }], [2.65, { el: 80 }], [2.72, { el: 10 }], [2.8, { el: -60 }],
    [2.9, { el: -40, hy: 0.84, pz: 0.6, feet: 'readyR', lean: 4 }], [2.95, { el: 40, az: -4, ext: 0.6, hy: 0.92, lean: 0, pz: 0.8 }],
[3.15, { el: 30, lean: -8, hy: 0.9 }], [3.4, { az: -10, el: 50, ext: 0.3, we: 60, lean: -6, pz: 0.4, feet: 'ready', head: -6 }]],
}));

// 2. Pat-a-Cake: wrists taken, claps, arms wide, then both palms onto its head. It falls over backwards.
const cake = scene('hand', 2, K, (S) => ({
  it: [[0, { ...LIMP, lean: 6, hy: 0.82 }], [0.5, { az: -10, el: 30, ext: 0.5, az2: 10, el2: 30, ext2: 0.5, lean: 6, hy: 0.84, head: 4 }],
    [1.1, { az: -20, el: 12, ext: 0.48, az2: 20, el2: 12, ext2: 0.48, head: 0 }], [1.25, { az: -8, el: 14, ext: 0.52, az2: 22, el2: 40, ext2: 0.3, head: 8 }], [1.4, { az: -20, el: 12, ext: 0.48, az2: 8, el2: 14, ext2: 0.52, head: 0 }],
    [1.6, { az: -8, el: 14, ext: 0.52, az2: 8, el2: 14, ext2: 0.52, head: 8 }], [1.8, { az: -20, el: 12, ext: 0.48, az2: 20, el2: 12, ext2: 0.48, head: 0 }], [2.1, { az: -20, el: 12, ext: 0.48, az2: 20, el2: 12, ext2: 0.48, head: 0 }],
    [2.5, { az: -75, el: 25, ext: 0.5, az2: 75, el2: 25, ext2: 0.5, head: -20 }], [2.7, { az: -75, el: 25, ext: 0.5, az2: 75, el2: 25, ext2: 0.5, head: -20 }],
    [3.05, { az: -6, el: -10, ext: 0.42, az2: 6, el2: -10, ext2: 0.42, head: -10, lean: 0, hy: 0.82 }], [3.3, { head: -4, lean: -6, az: -10, el: -6, az2: 10, el2: -6 }], [3.5, { lean: 4, head: -6 }], [3.7, { lean: -6 }],
    [3.8, { Y: 0.2, flip: -30, lean: -6 }], [3.9, { ...FLAT, Z: 1.4 }]],
  her: [[0.3, { az: -30, el: 0, ext: 0.45, az2: 30, el2: 0, ext2: 0.45, lean: 6, hy: 0.84, feet: 'ready', pz: 0.25 }], [0.5, { az: -18, el: 8, ext: 0.5, az2: 18, el2: 8, ext2: 0.5, pz: 0.3, lean: 4 }],
    [1.1, { az: -20, el: 12, ext: 0.48, az2: 20, el2: 12, ext2: 0.48, lean: 4 }], [1.25, { az: -8, el: 14, ext: 0.52, az2: 22, el2: 40, ext2: 0.3 }], [1.4, { az: -20, el: 12, ext: 0.48, az2: 8, el2: 14, ext2: 0.52 }],
    [1.6, { az: -8, el: 14, ext: 0.52, az2: 8, el2: 14, ext2: 0.52 }], [1.8, { az: -20, el: 12, ext: 0.48, az2: 20, el2: 12, ext2: 0.48 }], [2.1, { az: -20, el: 12, ext: 0.48, az2: 20, el2: 12, ext2: 0.48, lean: 4 }],
    [2.5, { az: -80, el: 20, ext: 0.5, az2: 80, el2: 20, ext2: 0.5, lean: -4, hy: 0.88 }], [2.7, { az: -80, el: 20, ext: 0.5, az2: 80, el2: 20, ext2: 0.5, lean: -4, hy: 0.88 }],
    [3.05, { az: -20, el: 15, ext: 0.62, az2: 20, el2: 15, ext2: 0.62, lean: 14, pz: 0.75, hy: 0.9, feet: 'ready' }], [3.3, { lean: 12, pz: 0.75 }],
    [3.6, { lean: 22, hy: 0.8, pz: 0.25, feet: 'ready', az: -20, el: -10, az2: 20, el2: -10, ext: 0.44, ext2: 0.44 }], [3.9, { lean: 26, hy: 0.78, pz: 0.25 }], [4.05, { lean: 2, hy: 0.86, pz: 0.25 }]],
}));

// 3. Noogie: head lock, knuckles on the top of its head, then a suplex, and up again.
const noogie = scene('hand', 3, K, (S) => ({
  it: [[0.35, { lean: 20, head: 10 }], [0.5, { X: 0.35, Z: 0.5, Y: -0.1, lean: 80, head: 40, ...FLAIL, hy: 0.7 }], [0.7, { ...LIMP, lean: 78, head: 40 }], [0.9, { ...FLAIL, lean: 80, head: 36 }],
    [1.1, { lean: 80, head: 36, ...LIMP }], [1.3, { head: 46, lean: 78 }], [1.5, { head: 30, lean: 80 }], [1.7, { head: 46, lean: 78 }], [1.9, { lean: 80, head: 36, ...LIMP }],
    [2.4, { X: 0.2, Z: 0.1, lean: 60, Y: 0.1, flip: 40, ...FLAIL }], [2.8, { X: 0.0, Z: -0.4, Y: 0.6, flip: 120 }], [3.1, { X: 0, Z: -0.7, Y: -0.02, flip: 180, head: 0, feet: 'together' }],
    [3.6, { X: 0, Z: -0.7, Y: -0.02, flip: 180, feet: 'ball' }], [3.9, { flip: 200, feet: 'ball' }], [4.2, { ...FLAT, flip: 272, Y: -0.6, Z: -0.7 }]],
  her: [[0.3, { az2: 20, el2: -20, ext2: 0.4, lean: 14, hy: 0.84, feet: 'ready' }], [0.5, { az2: 62, el2: -42, ext2: 0.4, lean: 40, hy: 0.6, feet: 'deepL', az: -12, el: 20, ext: 0.5, side: -6 }],
    [1.1, { az: 40, el: -30, ext: 0.5, az2: 62, el2: -42, ext2: 0.4, lean: 40, hy: 0.6, feet: 'deepL', side: -6 }],
    [1.3, { az: 36, el: -28, ext: 0.5 }], [1.5, { az: 46, el: -30, ext: 0.5 }], [1.7, { az: 36, el: -28, ext: 0.5 }], [1.9, { az: 40, el: -30, ext: 0.5 }],
    [2.2, { az: -40, el: -10, ext: 0.4, az2: 60, el2: -20, ext2: 0.4, lean: 22, hy: 0.7, feet: 'ready', pz: 0.2 }], [2.5, { az: -30, el: 30, ext: 0.5, az2: 60, el2: 30, ext2: 0.5, lean: -30, hy: 0.7, pz: 0.2, feet: 'wide' }],
    [2.8, { lean: -48, hy: 0.6, pz: 0 }], [3.1, { lean: -88, hy: 0.4, py: 0, pz: -0.4, flip: -88, feet: 'together', az: -60, el: 20, az2: 60, el2: 20, side: 0 }],
    [3.5, { flip: -88, hy: 0.4, py: 0 }], [3.9, { flip: 0, hy: 0.86, py: 0, pz: 0, lean: 6, feet: 'ready' }], [4.2, { flip: 0, lean: 4 }]],
  grab: [{ part: 'hand.R', at: on(() => S.it, 'head', [0, 0.12, 0]), from: 1.0, to: 1.95, soft: 0.12 }, { part: 'hand.L', at: on(() => S.it, 'neck'), from: 2.75, to: 3.2, soft: 0.15 }, { part: 'hand.R', at: on(() => S.it, 'neck'), from: 3.0, to: 3.2, soft: 0.1 }],
}));

// 4. Behind You: it turns its back, two taps on the shoulders, it turns round again, one punch on the nose.
const behind = scene('hand', 4, K, (S) => ({
  it: [[0.3, { lean: 4, turn: 0 }], [0.45, { turn: 90 }], [0.6, { turn: 180, head: 0 }], [0.8, { turn: 180, lean: 2 }],
    [1.0, { head: 0, headYaw: 0, side: 0 }], [1.25, { headYaw: 40, side: 6 }], [1.4, { headYaw: 30, side: 0 }], [1.75, { headYaw: -40, side: -6 }], [1.9, { headYaw: -30, side: 0 }], [2.0, { headYaw: 0, side: 0 }],
    [2.1, { turn: 240 }], [2.3, { turn: 300 }], [2.5, { turn: 360, headYaw: 0 }], [2.9, { turn: 360, head: 0, lean: 0 }],
    [3.1, { turn: 360, lean: 0, hy: 0.82, ...LIMP }], [3.25, { Z: 1.3, Y: 0.25, lean: -20, head: -20, flip: -30 }], [3.5, { Z: 2.4, Y: 0.25, flip: -60 }], [3.8, { ...FLAT, Z: 3.2 }]],
  her: [[0.3, { az: 0, el: 0, lean: 10, hy: 0.84, feet: 'ready', pz: 0.5 }], [0.45, { az: -40, el: 0, ext: 0.5, az2: 40, el2: 0, ext2: 0.5, lean: 10, hy: 0.84, feet: 'ready', pz: 0.5 }], [0.6, { az: -20, el: 10, ext: 0.4, az2: 20, el2: 10, ext2: 0.4, lean: 2, pz: 0.5 }],
    [1.0, { az: -18, el: 14, ext: 0.42, az2: 46, el2: 10, ext2: 0.5, lean: 4, pz: 0.3, side: 0 }], [1.25, { az2: 22, el2: 20, ext2: 0.58, lean: 4, side: -18, pz: 0.45 }], [1.4, { az2: 46, el2: 10, ext2: 0.5, side: 0, pz: 0.3 }],
    [1.75, { az: 22, el: 20, ext: 0.58, lean: 4, side: 18, pz: 0.45 }], [1.9, { az: -18, el: 14, ext: 0.42, side: 0, pz: 0.3 }], [2.0, { az: -18, el: 14, ext: 0.42, az2: 46, el2: 10, ext2: 0.5, lean: 4, pz: 0.3 }],
    [2.4, { az: -50, el: -10, ext: 0.4, az2: 50, el2: -10, ext2: 0.4, lean: 4, pz: 0.2 }], [2.7, { az: -20, el: 40, ext: 0.3, we: 30, az2: 50, el2: -10, ext2: 0.4, we2: 30, lean: 4 }], [2.9, { az: -20, el: 22, ext: 0.42, we: 40 }], [3.0, { az: -40, el: -20, ext: 0.4, az2: 40, el2: -20, ext2: 0.4 }],
    [3.1, { az: -4, el: 4, ext: 0.6, we: 0, az2: 36, el2: -20, ext2: 0.4, lean: 30, hy: 0.7, pz: 0.6, feet: 'lungeR' }], [3.35, { lean: 26, hy: 0.7 }], [3.7, { lean: 4, hy: 0.84, pz: 0.2, feet: 'ready', az: -20, el: 6, ext: 0.42 }]],
  grab: [{ part: 'hand.R', at: on(() => S.it, 'chest', [0, 0.02, 0.1]), from: 0.3, to: 0.6, soft: 0.1 }, { part: 'hand.L', at: on(() => S.it, 'shoulder.L', [0, 0, -0.04]), from: 1.15, to: 1.35, soft: 0.08 }, { part: 'hand.R', at: on(() => S.it, 'shoulder.R', [0, 0, -0.04]), from: 1.65, to: 1.85, soft: 0.08 }],
}));

// 5. Got Your Nose: she has it, holds it high, it jumps for it, and she gives it back with the palm of her hand.
const nose = scene('hand', 5, K, (S) => ({
  it: [[0.4, { lean: 4 }], [0.55, { lean: -10, head: -14, Y: 0.1, Z: 1.0 }], [0.8, { lean: -8, head: -6, Y: 0.1, az: -12, el: 60, az2: 12, el2: 60, ext: 0.4, ext2: 0.4 }],
    [1.2, { Y: 0, head: -4, lean: -6, az: -14, el: 84, ext: 0.5, az2: 14, el2: 84, ext2: 0.5 }], [1.6, { Y: 0.35, head: -10, lean: -10, az: -12, el: 88, az2: 12, el2: 88 }], [2.0, { Y: 0.05, head: -4, lean: -6 }], [2.2, { Y: 0, head: -4, lean: -6, az: -14, el: 84, az2: 14, el2: 84 }],
    [2.6, { Y: 0, head: -4, lean: -6, az: -14, el: 84, az2: 14, el2: 84 }], [3.1, { Y: 0, head: 6, lean: 10, ...FLAIL }], [3.22, { Y: 0.4, flip: -60, lean: 0, ...FLAIL }], [3.4, { flip: -200 }], [3.5, { Y: 0.8, flip: -320, Z: 1.8, ...FLAIL }],
    [3.8, { ...FLAT, flip: -448, Z: 2.1 }]],
  her: [[0.3, { lean: 8, hy: 0.84, feet: 'ready', pz: 0.3 }], [0.55, { az: -20, el: 60, ext: 0.44, az2: 30, el2: 40, ext2: 0.4, lean: -4, hy: 0.9, pz: 0.6, feet: 'ready' }],
    [0.9, { az: -14, el: 80, ext: 0.46, az2: 16, el2: 30, ext2: 0.42, lean: -6, pz: 0.6, feet: 'ready', hy: 0.86 }], [1.2, { az: -12, el: 80, ext: 0.46, az2: 16, el2: 26, ext2: 0.44 }],
    [1.7, { az: -12, el: 80, ext: 0.46, az2: 8, el2: 8, ext2: 0.5, pz: 0.6, lean: 4 }], [2.2, { az: -12, el: 80, ext: 0.46, az2: 16, el2: 26, ext2: 0.44, pz: 0.6, lean: -6 }],
    [2.4, { headYaw: -30, az: -12, el: 80, ext: 0.46, az2: 16, el2: 26, ext2: 0.44, pz: 0.6, lean: -6 }], [2.6, { headYaw: -10, az: -40, el: 70, ext: 0.3, az2: 16, el2: 26, ext2: 0.44 }], [2.8, { headYaw: 0, az: -120, el: 10, ext: 0.45, we: 20, az2: 16, el2: 26, ext2: 0.44, lean: -18, hy: 0.82, pz: 0.2, feet: 'readyR' }],
    [3.1, { az: -4, el: 4, ext: 0.6, we: 0, az2: 16, el2: 26, ext2: 0.44, lean: 24, hy: 0.84, pz: 0.5, feet: 'readyR' }], [3.3, { lean: 14, hy: 0.86, pz: 0.3 }],
    [3.8, { az: -26, el: -40, ext: 0.3, az2: 14, el2: 0, ext2: 0.44, lean: 4, hy: 0.84, pz: 0.1, feet: 'ready' }], [4.0, { az: -26, el: -30, ext: 0.3 }], [4.2, { az: -26, el: -40, ext: 0.3 }]],
  grab: [{ part: 'hand.R', at: on(() => S.it, 'head', [0, 0.04, -0.12]), from: 0.55, to: 2.6, soft: 0.12 }, { part: 'hand.L', at: on(() => S.it, 'head', [0, 0.1, -0.1]), from: 1.6, to: 1.8, soft: 0.1 }],
}));

export default { abuse_hand_1: speed, abuse_hand_2: cake, abuse_hand_3: noogie, abuse_hand_4: behind, abuse_hand_5: nose };
