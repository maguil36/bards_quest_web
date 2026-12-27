// abuses/ballAndChain2.js: seven more. Times are seconds (stage.js `scene`).
import { KITS } from '../weapons/kits.js';
import { curve } from '../choreo.js';
import { scene, on, hers, FLAT, PRONE, PINNED, SIT, FLAIL, CURL } from './stage.js';
const K = KITS.ballAndChain;
// The ball's way through [seconds, x, y, z] points as one smooth curve.
const track = (list, n = 110) => (rope) => { const c = [1, 2, 3].map((i) => curve(list.map((p) => [p[0], p[i]]))), a = list[0][0], b = list[list.length - 1][0]; return rope.pts(Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [t, ...c.map((f) => f(t))]; })); };

// 4. Strike: stand there. There. No, back. Then she bowls.
const STIFF = { ...PINNED, hy: 0.94, lean: 0, head: 0, side: 0, headYaw: 0, feet: 'together' };
const HER_HOLD = { az: -20, el: -24, ext: 0.44, wz: 0, we: 0, lean: 6, hy: 0.86, feet: 'square', side: 0, yaw: 0 };
const KICK_L = [[0.25, 0.9, 1.0], [-0.15, 0.07, -0.02]], KICK_R = [[0.15, 0.07, -0.02], [-0.25, 0.9, 1.0]];
const strike = scene('ballAndChain', 4, K, () => ({
  it: [[0.3, STIFF], [0.44, { lean: 0, head: 0 }], [0.47, { lean: -16, head: -20 }], [0.7, { lean: -6, head: -8 }], [0.95, { lean: 0, head: 0 }], [1.1, STIFF],
    [1.2, { X: 0.35, headYaw: 30, lean: -6 }], [1.36, { X: 0.35, headYaw: 30, lean: -6 }], [1.42, { X: 0, lean: -16, headYaw: 0 }], [1.6, { X: 0, lean: 0 }], [1.62, { X: -0.35, headYaw: -30, lean: 0 }], [1.8, { X: -0.35, headYaw: -30 }], [1.86, { X: 0, lean: -16, headYaw: 0 }], [2.1, STIFF],
    [2.6, { headYaw: 10 }], [2.9, { headYaw: 40, lean: -4 }], [3.0, { headYaw: 40, lean: -6, hy: 0.86 }], [3.1, { lean: -20, head: -30, Y: 0.1, Z: 1.4 }], [3.25, { flip: -40, Y: 0.8, Z: 1.9, roll: 60, headYaw: 0, lean: 0 }],
    [3.45, { flip: -88, Y: 1.6, Z: 2.8, roll: 200 }], [3.7, { ...FLAT, Y: 0.4, Z: 3.4, roll: 360 }], [3.9, { ...FLAT, Y: -0.72, Z: 3.4, roll: 360 }]],
  her: [[0.22, { az: -40, el: -20, ext: 0.4, we: 20, lean: 4, hy: 0.86, feet: 'square' }], [0.32, { az: -70, el: 0, ext: 0.44, we: 20, lean: -14, hy: 0.8, yaw: -20, feet: 'lungeR' }], [0.44, { az: -8, el: -14, ext: 0.56, we: 10, lean: 24, hy: 0.7, yaw: 10, feet: 'lungeL' }],
    [0.6, { az: -20, el: -10, ext: 0.5, lean: 10, hy: 0.84, feet: 'square' }], [0.9, HER_HOLD], [1.1, HER_HOLD],
    [1.2, { side: 8, lean: -14, hy: 0.8, az: -10, el: -40, feet: [[0.1, 0.07, -0.2], [-0.2, 0.07, 0.1]] }], [1.4, { side: 6, lean: 22, hy: 0.7, az: 0, el: -20, feet: KICK_L }], [1.54, { side: 0, lean: 8, hy: 0.84, feet: 'square' }],
    [1.7, { side: -6, lean: -14, hy: 0.8, az: 10, el: -40, feet: [[0.1, 0.07, -0.1], [-0.1, 0.07, -0.2]] }], [1.85, { side: -6, lean: 22, hy: 0.7, az: 0, el: -20, feet: KICK_R }], [2.0, { side: 0, lean: 8, hy: 0.84, feet: 'square' }], [2.1, HER_HOLD],
    [2.25, { feet: 'lungeL', pz: -0.5, lean: 8, hy: 0.82 }], [2.4, { feet: 'square', pz: -1.0 }], [2.55, { feet: 'lungeR', pz: -1.4 }], [2.7, { feet: 'square', pz: -1.5, az: -10, el: 50, ext: 0.42, lean: 4, hy: 0.84 }],
    [2.82, { feet: 'lungeL', pz: -1.25, az: 120, el: 30, ext: 0.5, lean: -10, hy: 0.8 }], [2.9, { feet: 'lungeR', pz: -0.8, az: 170, el: 40, ext: 0.5, lean: -12, hy: 0.86 }], [2.97, { feet: 'lungeL', pz: -0.3, az: 0, el: -20, ext: 0.56, lean: 30, hy: 0.7 }],
    [3.05, { feet: 'deepL', pz: 0, az: -4, el: -26, ext: 0.56, lean: 40, hy: 0.46 }], [3.2, { feet: 'kickR', lean: -6, hy: 0.88, turn: 180, az: 0, el: 40, ext: 0.44, az2: 150, el2: 120, ext2: 0.5 }],
    [3.6, { feet: 'square', lean: -6, hy: 0.94, turn: 180, az2: 150, el2: 120, ext2: 0.5 }], [4.0, { turn: 360, lean: -2, az2: 40, el2: 30, ext2: 0.46, hy: 0.94 }], [4.4, { turn: 360, lean: -2, az2: 40, el2: 30, ext2: 0.46, hy: 0.94 }]],
  balls: track([[0.06, -0.6, 0.6, 0.8], [0.3, -0.2, 0.9, 0.7], [0.45, 0, 1.0, 0.92], [0.7, 0, 0.7, 0.5], [1.0, 0, 0.3, 0.5], [2.2, 0, 0.3, 0.5], [2.45, 0, 0.9, -0.5], [2.6, 0, 1.4, -1.1], [2.75, 0, 1.3, -1.1], [2.9, -0.1, 1.4, -2.0], [3.0, 0, 0.3, 0.1], [3.1, 0, 0.3, 1.05], [3.4, 0.2, 0.3, 2.0], [4.0, 0.2, 0.3, 3.0]])
}));

// 5. Circus Act: up on the ball, and run. Faster. Then she remembers the ball is on a chain.
const STAND = { hy: 0.94, lean: 0, head: 0, side: 0, headYaw: 0, feet: 'together', az: -30, el: -60, az2: 30, el2: -60, ext: 0.46, ext2: 0.46 };
const ON = { ...STAND, Y: 0.56, Z: 1.3 };
const RUN_A = { ...ON, lean: -14, head: -10, feet: 'ready', az: -80, el: 10, az2: 80, el2: 10, ext: 0.5, ext2: 0.5 };
const RUN_B = { ...ON, lean: 16, head: 10, feet: 'readyR', az: -50, el: 100, az2: 50, el2: 100, ext: 0.46, ext2: 0.46 };
const RUN_C = { ...ON, lean: 8, feet: 'ready', az: -60, el: -30, az2: 60, el2: -30, ext: 0.44, ext2: 0.44 };
const TOPPLE = { ...ON, lean: -44, head: -30, hy: 0.7, feet: [[0.22, 0.07, 0.06], [-0.22, 0.07, -0.06]], az: -100, el: 120, az2: 100, el2: 120, side: -12 };
const RING = { az: -30, el: -28, ext: 0.52, wz: 0, we: 0, lean: 4, hy: 0.9, feet: 'square', az2: 40, el2: -10, ext2: 0.32, side: 0 };
const circus = scene('ballAndChain', 5, K, () => ({
  it: [[0.3, { ...STAND, Z: 1.3 }], [0.46, { ...STAND, Z: 1.3, lean: 0 }], [0.5, { lean: 50, head: 30, hy: 0.7, Z: 1.2, feet: 'wide' }], [0.7, { lean: 30, hy: 0.8, Y: 0.3, Z: 1.3 }], [0.9, ON],
    [1.1, RUN_A], [1.35, RUN_B], [1.6, TOPPLE], [1.75, { ...RUN_C, lean: 0 }], [1.85, RUN_C], [2.1, RUN_A],
    [2.25, { ...ON, feet: 'together', az: -90, el: 20, az2: 90, el2: 20 }], [2.4, { ...ON, feet: [[0.12, 0.07, 0.0], [-0.12, 0.5, 0.1]], lean: -10, head: -20, az: -100, el: 40, az2: 100, el2: 40, ext: 0.5, ext2: 0.5 }],
    [2.6, { ...ON, feet: 'together', lean: -4, head: 10, az: -90, el: 20, az2: 90, el2: 20 }], [2.75, { Y: 0.85, lean: -10, head: 36, hy: 0.7, az: -90, el: 20, az2: 90, el2: 20 }],
    [2.9, { Y: 0.6, lean: -30, head: -20, hy: 0.84 }], [3.0, { ...SIT, Z: 1.9, Y: 0, lean: -6, head: -10, az: -70, el: 0, az2: 70, el2: 0 }], [3.15, { ...SIT, Z: 1.9, Y: 0, head: -16, az: -70, el: 0, az2: 70, el2: 0 }],
    [3.3, { ...SIT, Z: 1.9, head: 50, lean: 20, ...FLAIL }], [3.42, { ...FLAT, Z: 2.2, Y: -0.72 }]],
  her: [[0.22, { az: -30, el: -20, ext: 0.42, lean: 4, hy: 0.86, feet: 'square' }], [0.32, { az: -80, el: 20, ext: 0.44, lean: -14, hy: 0.8, feet: 'lungeR' }], [0.44, { az: -10, el: -10, ext: 0.56, lean: 26, hy: 0.72, feet: 'lungeL' }],
    [0.6, { az: -20, el: -18, ext: 0.5, lean: 10, hy: 0.84, feet: 'square' }], [0.8, RING], [1.1, RING],
    [1.35, { ...RING, pz: 0.25, feet: 'lungeL', lean: 10 }], [1.6, { ...RING, pz: 0.25, az: -60, el: -10, ext: 0.56, lean: 20, hy: 0.7 }], [1.72, { ...RING, pz: 0.25, feet: 'lungeR', az: -40, el: -20 }],
    [1.85, { ...RING, pz: 0, feet: 'square' }], [2.1, RING],
    [2.25, { ...RING, feet: 'square', az2: 20, el2: 40, ext2: 0.42 }], [2.45, { ...RING, az: -4, el: 10, ext: 0.36, az2: 4, el2: 10, ext2: 0.36, lean: 0, feet: 'square' }], [2.55, { ...RING, az: -20, el: -20, az2: 20, el2: -20, ext: 0.42, ext2: 0.42 }],
    [2.6, { ...RING, az: -30, el: -10, ext: 0.44, headYaw: -30, lean: 0 }], [2.75, { az: -10, el: 0, ext: 0.32, lean: -14, hy: 0.82, feet: 'lungeR', headYaw: 0 }], [2.95, { az: -40, el: 40, ext: 0.5, lean: -22, hy: 0.84 }],
    [3.05, { az: 0, el: 100, ext: 0.5, lean: -26, hy: 0.9, feet: 'square' }], [3.15, { az: 0, el: 130, ext: 0.5, lean: -24, hy: 0.9 }], [3.3, { az: -4, el: -40, ext: 0.56, lean: 30, hy: 0.6, feet: 'deepL' }],
    [3.5, { az: -20, el: -10, ext: 0.44, lean: 14, hy: 0.84, feet: 'square' }], [3.8, { az: -30, el: -20, ext: 0.42, lean: 4, hy: 0.9, az2: 40, el2: 10, ext2: 0.36 }], [4.2, { az: -30, el: -20, ext: 0.42, lean: 4, hy: 0.9, az2: 40, el2: 10, ext2: 0.36 }]],
  balls: track([[0.06, -0.6, 0.6, 0.8], [0.3, -0.3, 0.8, 0.9], [0.5, 0, 1.05, 1.0], [0.7, 0, 0.6, 1.2], [0.9, 0, 0.3, 1.3], [1.1, 0, 0.3, 1.3], [1.35, 0, 0.3, 1.36], [1.6, 0, 0.5, 1.3], [1.85, 0, 0.3, 1.24], [2.1, 0, 0.3, 1.3], [2.6, 0, 0.3, 1.3], [2.75, 0, 0.62, 1.25], [2.85, 0, 0.7, 0.6], [3.05, 0, 2.2, -0.5], [3.15, 0, 2.6, -0.4], [3.3, 0, 0.92, 1.45], [4.0, 0, 0.3, 2.0]]),
  sinks: true
}));

// 6. This Won't Hurt: the dentist. One end round a bad tooth, the other end on the ball. On three. One. Two.
const HOLD_CHIN = { lean: -14, head: -36, hy: 0.86, feet: 'wide', az: -20, el: 60, ext: 0.4, az2: 20, el2: 60, ext2: 0.4 };
const PULL = { ...HOLD_CHIN, Z: 0.9, lean: 46, head: 6, hy: 0.66 }, SPRING = { ...HOLD_CHIN, Z: 1.15, lean: -8, head: -40 };
const T0 = { az: -50, el: 80, ext: 0.4, wz: 0, we: 0, lean: -12, hy: 0.82, feet: 'lungeR', side: 0, yaw: 0 }, TUG = { ...T0, lean: -44, hy: 0.7, feet: 'lungeR', az: -70, el: 60, ext: 0.44 };
const tooth = scene('ballAndChain', 6, K, (S) => ({
  it: [[0.3, { ...STAND, Z: 1.1 }], [0.44, { ...STAND, Z: 1.1, headYaw: 0 }], [0.47, { headYaw: 40, head: -10, lean: -4 }], [0.6, { headYaw: 20, head: -20, lean: -6 }], [0.7, HOLD_CHIN],
    [0.95, HOLD_CHIN], [1.1, { ...HOLD_CHIN, Z: 1.1 }], [1.3, PULL], [1.5, SPRING], [1.7, PULL], [1.9, { ...HOLD_CHIN, Z: 1.1 }],
    [2.1, { ...HOLD_CHIN, headYaw: 30 }], [2.2, { ...HOLD_CHIN, headYaw: -30 }], [2.3, { ...HOLD_CHIN, headYaw: -40, head: -10, lean: -10 }], [2.5, { headYaw: -40, head: 10, lean: 0, hy: 0.9 }], [2.65, { headYaw: -40, head: 0, lean: 0 }],
    [2.8, { headYaw: 0, head: -40, lean: -10, hy: 0.86 }], [2.95, { Y: 0.4, Z: 1.6, flip: 40, lean: 0, head: -20, feet: 'ready' }], [3.15, { Y: 1.2, Z: 2.9, flip: 88, head: 10, feet: 'ready' }], [3.4, { Y: 1.0, Z: 4.2, flip: 88 }], [3.7, { ...PRONE, Z: 5.2 }]],
  her: [[0.25, { az: -20, el: -10, ext: 0.42, lean: 4, hy: 0.86, feet: 'square' }], [0.4, { az: 0, el: 40, ext: 0.44, lean: -10, hy: 0.82, feet: 'lungeR' }], [0.5, { az: 0, el: 10, ext: 0.56, lean: 30, hy: 0.74, feet: 'lungeL' }],
    [0.62, { az: -20, el: 10, ext: 0.48, lean: 6, hy: 0.86, feet: 'square' }], [0.8, T0], [0.95, { ...T0, feet: [[0.15, 0.9, 0.85], [-0.15, 0.07, 0]] }], [1.1, { ...T0, feet: [[0.15, 0.9, 0.85], [-0.15, 0.07, 0]] }],
    [1.3, { ...TUG, feet: [[0.15, 0.9, 0.85], [-0.15, 0.07, 0]] }], [1.5, { ...T0, lean: -6, hy: 0.86, feet: [[0.15, 0.9, 0.85], [-0.15, 0.07, 0]] }], [1.7, { ...TUG, feet: [[0.15, 0.9, 0.85], [-0.15, 0.07, 0]] }], [1.9, { ...T0, feet: [[0.15, 0.9, 0.85], [-0.15, 0.07, 0]] }],
    [2.1, { ...T0, lean: -4, hy: 0.9, headYaw: 14 }], [2.3, { az: -30, el: 40, ext: 0.44, lean: 0, hy: 0.9, headYaw: -30, feet: 'square' }], [2.5, { az: -30, el: 40, ext: 0.44, lean: 6, head: 10, headYaw: -30 }], [2.65, { az: -30, el: 40, ext: 0.44, lean: 6, head: 0, headYaw: -30 }],
    [2.8, { az: -50, el: 120, ext: 0.5, lean: -20, hy: 0.9, feet: 'square', headYaw: 0 }], [2.95, { az: 0, el: 20, ext: 0.56, lean: 30, hy: 0.7, feet: 'lungeL' }], [3.1, { az: -10, el: 30, ext: 0.5, lean: 16, hy: 0.82, feet: 'lungeL' }],
    [3.4, { az: -10, el: -10, ext: 0.44, lean: 6, hy: 0.9, feet: 'square' }], [3.7, { az: -10, el: -10, ext: 0.44, lean: 6, hy: 0.9, feet: 'square', az2: 14, el2: 40, ext2: 0.36, headYaw: 20, head: -10 }], [4.3, { az: -10, el: -10, ext: 0.44, lean: 6, hy: 0.9, feet: 'square', az2: 14, el2: 40, ext2: 0.36, headYaw: 20, head: -10 }]],
  grab: [{ part: 'hand.L', at: on(() => S.it, 'head', [0.08, 0.02, 0]), from: 0.7, to: 2.8, soft: 0.12 }, { part: 'foot.L', at: on(() => S.it, 'chest', [0, -0.2, 0.1]), from: 0.95, to: 2.8, soft: 0.12 }],
  balls: track([[0.06, -0.6, 0.6, 0.8], [0.35, -0.5, 1.0, 0.5], [0.6, -0.45, 1.25, 0.4], [0.9, -0.4, 1.5, 0.1], [1.3, -0.4, 1.5, 0.15], [1.5, -0.4, 1.5, 0.1], [1.7, -0.4, 1.5, 0.15], [1.9, -0.4, 1.5, 0.1], [2.3, -0.4, 1.5, 0.1], [2.6, -0.35, 1.5, 0.1], [2.8, -0.2, 2.3, 0.3], [2.9, 0, 2.3, 1.1], [3.1, 0.1, 2.2, 2.6], [3.6, 0.2, 1.2, 4.6], [4.3, 0.2, 0.3, 5.2]])
}));

// 7. Dribble: it curls up into a ball, which is a mistake. Down, up, down, up, and a dunk.
const LOW_A = { az: -30, el: -40, ext: 0.42, wz: 0, we: 0, lean: 26, hy: 0.6, feet: 'deepL', head: -10, side: 0, yaw: 0 }, LOW_B = { ...LOW_A, hy: 0.66, feet: 'deepR' };
const BALL = (Z, Y) => ({ ...CURL, Z, Y, X: 0 });
const dribble = scene('ballAndChain', 7, K, () => ({
  it: [[0.3, { ...STAND, Z: 1.1 }], [0.44, { ...STAND, Z: 1.1 }], [0.5, { head: 40, lean: 24, Z: 1.1, hy: 0.8 }], [0.6, BALL(0.9, -0.56)], [0.85, BALL(0.85, -0.56)],
    [1.0, BALL(0.85, 0.35)], [1.2, BALL(0.85, -0.56)], [1.4, BALL(0.85, 0.35)], [1.6, BALL(0.85, -0.56)], [1.8, BALL(0.85, 0.35)], [2.0, BALL(0.85, 0.35)],
    [2.4, { ...BALL(0.3, 1.2), X: 0.2 }], [2.8, { ...BALL(0.1, 1.8), X: 0.0 }], [3.0, { ...BALL(0.1, 1.8), X: 0.0 }], [3.05, { ...BALL(0.3, 0.1), X: 0.0 }], [3.12, { ...FLAT, Y: -1.0, Z: 0.9 }], [3.3, { ...FLAT, Y: -0.72, Z: 1.0 }]],
  her: [[0.22, { az: -30, el: -40, ext: 0.42, lean: 4, hy: 0.86, feet: 'square' }], [0.36, { az2: -40, el2: 60, ext2: 0.4, lean: -10, hy: 0.84, feet: 'lungeR' }], [0.5, { az2: 10, el2: 40, ext2: 0.56, lean: 36, hy: 0.7, feet: 'lungeL' }],
    [0.7, { az2: 20, el2: 0, ext2: 0.4, lean: 6, hy: 0.84, feet: 'square' }], [0.9, LOW_A], [1.0, { ...LOW_A, az2: 14, el2: 14, ext2: 0.5 }], [1.2, { ...LOW_B, az2: 20, el2: -50, ext2: 0.44 }], [1.4, { ...LOW_A, az2: 14, el2: 14, ext2: 0.5 }], [1.6, { ...LOW_B, az2: 20, el2: -50, ext2: 0.44 }], [1.8, { ...LOW_A, az2: 14, el2: 14, ext2: 0.5 }],
    [2.0, { ...LOW_A, lean: 14, hy: 0.8, feet: 'square', az2: 20, el2: 60, ext2: 0.4 }], [2.2, { hy: 0.8, turn: 180, feet: 'square', lean: 10, az2: 20, el2: 60, ext2: 0.4 }], [2.4, { turn: 360, hy: 0.56, lean: 30, feet: 'deepL', az2: 14, el2: 30, ext2: 0.5 }],
    [2.6, { py: 1.5, hy: 0.9, lean: -10, feet: 'tuck', az2: 0, el2: 120, ext2: 0.55, turn: 360 }], [2.8, { py: 1.6, hy: 1.0, lean: -8, feet: 'tuck', az2: 0, el2: 130, ext2: 0.56 }],
    [3.05, { py: 0.2, pz: 0, hy: 0.5, lean: 50, feet: 'wide', az2: -10, el2: -70, ext2: 0.5 }], [3.3, { py: 0, hy: 0.66, lean: -6, feet: 'wide', az: 30, el: 70, ext: 0.4 }], [4.0, { py: 0, hy: 0.66, lean: -6, feet: 'wide', az: 30, el: 70, ext: 0.4 }]],
  balls: track([[0.06, -0.6, 0.6, 0.8], [0.4, -0.8, 0.5, 0.6], [0.8, -0.8, 0.3, 0.3], [4.0, -0.8, 0.3, 0.3]]),
  sinks: true
}));

// 8. Heavy Jewellery: it suits you. It gets half way up, and the necklace takes it down again.
const BENT = { lean: 70, head: 20, hy: 0.5, Y: -0.1, Z: 1.25, feet: 'ready', az: -20, el: -40, az2: 20, el2: -40, ext: 0.44, ext2: 0.44 };
const NECK_DOWN = { lean: 100, head: 40, hy: 0.5, Y: -0.15, Z: 1.2, feet: 'ready', az: -30, el: -50, az2: 30, el2: -50, ext: 0.46, ext2: 0.46 };
const HER_BENT = { az: -20, el: -20, ext: 0.4, az2: 20, el2: -20, ext2: 0.4, wz: 0, we: 0, pz: 0, side: 0, yaw: 0, lean: 40, hy: 0.5, feet: 'deepL', headYaw: 0, head: 10 };
const jewel = scene('ballAndChain', 8, K, (S) => ({
  it: [[0.3, { ...STAND, Z: 1.1 }], [0.46, { ...STAND, Z: 1.1 }], [0.5, { lean: 10, Z: 1.1 }], [0.55, { lean: 30, head: 30, hy: 0.84, Z: 1.1 }], [0.7, NECK_DOWN], [0.85, NECK_DOWN],
    [1.1, BENT], [1.35, { ...BENT, lean: 50, hy: 0.7, Y: 0, side: 4 }], [1.5, { ...BENT, lean: 50, hy: 0.7, Y: 0, side: -4 }], [1.6, NECK_DOWN], [1.75, { ...NECK_DOWN, side: 4 }], [1.85, { ...BENT, lean: 60, side: -4 }], [2.1, BENT],
    [2.35, NECK_DOWN], [2.55, { ...NECK_DOWN, Y: 0 }], [2.95, { ...NECK_DOWN, Y: 0 }], [3.05, { lean: 0, Y: 0, hy: 0.9, Z: 1.0, feet: 'ready' }], [3.25, { ...FLAT, Z: 1.3 }]],
  her: [[0.22, { az: -10, el: -10, ext: 0.42, lean: 4, hy: 0.86, feet: 'square' }], [0.3, { az: 0, el: 0, ext: 0.42, lean: 6, hy: 0.86, feet: 'square' }], [0.45, { az: 0, el: 40, ext: 0.44, lean: -6, hy: 0.84 }],
    [0.55, { az: 0, el: 60, ext: 0.5, lean: 30, hy: 0.76, feet: 'lungeL' }], [0.7, { py: 0, pz: -0.4, az: -30, el: 70, ext: 0.3, lean: 0, hy: 0.86, feet: 'lungeL', headYaw: 20, head: 6 }], [0.9, { py: 0, pz: -0.4, az: -30, el: 70, ext: 0.3, lean: 0, hy: 0.86, feet: 'lungeL', headYaw: 20, head: 6 }],
    [1.1, HER_BENT], [1.35, { az: -30, el: 20, ext: 0.46, lean: -20, hy: 0.8, feet: 'lungeR' }], [1.5, { az: -30, el: 20, ext: 0.46, lean: -16, hy: 0.8, feet: 'lungeR' }],
    [1.6, { ...HER_BENT, ext: 0.42, head: 6 }], [1.85, { az: -30, el: 0, ext: 0.44, lean: -10, hy: 0.8, feet: 'square', headYaw: 14 }], [2.1, HER_BENT],
    [2.35, { az: -30, el: 20, ext: 0.44, lean: 0, hy: 0.9, feet: 'square' }], [2.6, { turn: 0, az: -60, el: 30, ext: 0.5, lean: 0, hy: 0.9, feet: 'square' }], [2.8, { turn: 180, az: -60, el: 30, ext: 0.5, lean: 0 }], [3.0, { turn: 360, az: -60, el: 30, ext: 0.5, lean: 0 }],
    [3.05, { turn: 360, az: 0, el: -20, ext: 0.56, lean: 30, hy: 0.66, feet: 'lungeL' }], [3.3, { turn: 360, az: -10, el: -10, ext: 0.44, lean: 6, hy: 0.9, feet: 'square' }], [4.2, { turn: 360, az: -10, el: -10, ext: 0.44, lean: 6, hy: 0.9, feet: 'square' }]],
  balls: ({ pts, tie }) => [...pts([[0.06, -0.6, 0.6, 0.8], [0.3, -0.2, 1.1, 0.8], [0.45, 0, 1.4, 0.7]]), ...tie(on(() => S.it, 'neck', [0, -0.12, 0.28]), 0.55, 2.35, 60),
    ...pts([[2.5, 0.4, 0.8, 0.6], [2.6, 0.8, 1.0, 0], [2.75, 0, 1.0, -0.8], [2.9, -0.8, 1.0, 0], [3.0, 0, 1.0, 0.8], [3.1, 0, 0.9, 1.0], [3.25, 0, 0.3, 1.2], [4.2, 0, 0.3, 1.2]])],
  ride: { bone: 'neck', at: hers(() => S.her, { hand: 'R', along: 0.95 }), from: 2.55, to: 2.95, soft: 0.1 }
}));

// 9. Sleepy: follow the ball. Left. Right. Your eyes are getting heavy. So is the ball.
const AW = { ...STAND, headYaw: 28, head: 0, Z: 1.1 };
const WAVE_A = { az: -10, el: 50, ext: 0.55, lean: 0, hy: 0.86, feet: 'square', az2: 40, el2: 40, ext2: 0.5, wz: 0, we: 0, pz: 0, side: 0, yaw: 0 };
const WAVE_B = { ...WAVE_A, az2: -30, el2: 30, ext2: 0.5 };
const sleepy = scene('ballAndChain', 9, K, () => ({
  it: [[0.3, { ...STAND, Z: 1.1 }], [0.46, { ...STAND, Z: 1.1 }], [0.5, { ...STAND, Z: 1.1, headYaw: 25, head: -6 }], [0.7, { ...STAND, headYaw: 6 }], [0.9, AW],
    [1.2, { ...AW, headYaw: -16, head: 16 }], [1.3, { ...AW, headYaw: -20, head: 6 }], [1.5, { ...AW, headYaw: -26, head: 0 }], [1.8, { ...AW, headYaw: 12, head: 16 }], [1.9, { ...AW, headYaw: 14, head: 4 }], [2.1, AW],
    [2.3, { ...STAND, head: 40, lean: 20, hy: 0.8, feet: 'ready', az: -70, el: 0, az2: 70, el2: 0, ext: 0.5, ext2: 0.5 }], [2.5, { ...STAND, head: 40, lean: 16, hy: 0.76, side: 4, az: -70, el: 0, az2: 70, el2: 0, ext: 0.5, ext2: 0.5 }], [2.7, { ...STAND, head: 40, lean: 16, hy: 0.76, side: -4, az: -70, el: 0, az2: 70, el2: 0, ext: 0.5, ext2: 0.5 }],
    [2.85, { ...STAND, head: 46, lean: 20, hy: 0.72, az: -70, el: 0, az2: 70, el2: 0, ext: 0.5, ext2: 0.5 }], [3.1, { ...STAND, head: 30, lean: 24, hy: 0.7, az: -70, el: 0, az2: 70, el2: 0, ext: 0.5, ext2: 0.5 }],
    [3.2, { ...STAND, head: 60, lean: 40, hy: 0.6, Y: -0.3, az: -70, el: 0, az2: 70, el2: 0, ext: 0.5, ext2: 0.5 }], [3.35, { ...FLAT, Z: 1.3 }]],
  her: [[0.22, { az: -10, el: -10, ext: 0.42, lean: 4, hy: 0.86, feet: 'square' }], [0.36, { az: -10, el: 40, ext: 0.44, lean: -4, hy: 0.86, az2: -40, el2: 20, ext2: 0.4 }], [0.5, { az: -10, el: 40, ext: 0.44, lean: 6, hy: 0.86, az2: 20, el2: 30, ext2: 0.5 }],
    [0.7, { ...WAVE_A, az2: 30, el2: 20, ext2: 0.46 }], [0.9, WAVE_A], [1.2, WAVE_B], [1.5, WAVE_A], [1.8, WAVE_B], [2.1, WAVE_A],
    [2.3, { ...WAVE_A, az2: 30, el2: 20, ext2: 0.46, lean: 8 }], [2.55, { az: -10, el: 30, ext: 0.44, lean: 4, hy: 0.86, az2: 10, el2: 70, ext2: 0.3, pz: 0.2, feet: 'lungeL' }],
    [2.8, { az: 170, el: 110, ext: 0.5, lean: -20, hy: 0.84, az2: 60, el2: 60, ext2: 0.4, pz: -0.6, feet: 'lungeR' }], [3.05, { az: 0, el: 120, ext: 0.5, lean: -26, hy: 0.8, pz: -0.4, feet: 'lungeL' }],
    [3.2, { az: -10, el: -40, ext: 0.56, lean: 40, hy: 0.66, pz: 0.1, feet: 'lungeL' }], [3.4, { az: -20, el: -20, ext: 0.44, lean: 6, hy: 0.9, pz: 0, feet: 'square', az2: 20, el2: 40, ext2: 0.44 }],
    [3.6, { az: -20, el: -20, ext: 0.44, lean: 6, hy: 0.9, pz: 0, feet: 'square', az2: -10, el2: 60, ext2: 0.5 }], [3.9, { az: -20, el: -20, ext: 0.44, lean: 6, hy: 0.9, pz: 0, feet: 'square', az2: 30, el2: 60, ext2: 0.5 }], [4.3, { az: -20, el: -20, ext: 0.44, lean: 6, hy: 0.9, pz: 0, feet: 'square', az2: -10, el2: 60, ext2: 0.5 }]],
  balls: ({ pts }) => pts([[0.06, -0.6, 0.6, 0.8], [0.35, -0.3, 1.0, 0.8], [0.6, 0, 1.35, 0.9], [0.9, 0.5, 1.45, 0.9], [1.05, 0.2, 1.45, 0.9], [1.2, -0.2, 1.45, 0.95], [1.5, -0.5, 1.45, 0.9], [1.8, 0.2, 1.45, 0.95], [2.1, 0.5, 1.45, 0.9],
    [2.3, 0.5, 1.4, 0.9], [2.55, 0, 1.5, 0.9], [2.8, 0, 1.6, -0.6], [2.95, 0, 2.2, -1.0], [3.05, 0, 2.6, -1.2], [3.2, 0, 1.45, 1.05], [3.35, 0, 0.9, 1.0], [4.3, 0, 0.9, 1.0]]),
  sinks: true
}));

// 10. Near Miss: past the end of its nose. And back. Past the end of its nose. It breathes out. And back.
const TIPTOE = [[0.09, 0.1, 0.03], [-0.09, 0.1, 0.0]];
const POSE_N = { ...PINNED, Y: 0.04, lean: 0, hy: 0.94, feet: TIPTOE, side: 0, headYaw: -30, head: 0, Z: 1.1, X: 0 };
const WAIT = { az: -20, el: 30, ext: 0.5, lean: 4, hy: 0.86, feet: 'crossL', az2: 0, el2: 20, ext2: 0.4, wz: 0, we: 0, side: 0, yaw: 0, pz: 0 };
const near = scene('ballAndChain', 10, K, () => ({
  it: [[0.3, { ...STAND, Z: 1.1 }], [0.44, { ...STAND, Z: 1.1 }], [0.5, { ...STAND, Z: 1.1, lean: -10, head: -8, hy: 0.9 }], [0.7, { ...STAND, Z: 1.1, lean: 0 }], [0.85, { ...STAND, Z: 1.1 }],
    [1.0, POSE_N], [1.25, { ...POSE_N, headYaw: -30 }], [1.3, { ...POSE_N, headYaw: 30, side: 3 }], [1.6, { ...POSE_N, headYaw: 30, side: -3 }], [1.75, { ...POSE_N, headYaw: 30, side: 3 }],
    [1.9, { ...POSE_N, lean: -20, headYaw: 0, hy: 0.9 }], [2.05, { ...POSE_N, lean: -20, hy: 0.9, headYaw: -10 }], [2.2, POSE_N],
    [2.4, { ...STAND, Z: 1.1, feet: 'together', side: 0, head: 0 }], [2.6, { ...STAND, Z: 1.1, feet: 'together', head: -14 }], [2.85, { ...STAND, Z: 1.1, lean: -6, hy: 0.8, head: -14 }], [2.95, { lean: 20, hy: 0.6, Y: 0, Z: 1.1, head: 20, feet: 'together' }],
    [3.15, { ...FLAT, Z: 1.4 }], [3.4, { ...FLAT, Z: 2.4 }]],
  her: [[0.22, { az: -10, el: -10, ext: 0.42, lean: 4, hy: 0.86, feet: 'square' }], [0.36, { az2: -40, el2: 20, ext2: 0.4, lean: -4, hy: 0.86, feet: 'square' }], [0.45, { az2: 10, el2: 30, ext2: 0.56, lean: 30, hy: 0.8, feet: 'lungeL' }],
    [0.6, { az2: 0, el2: 10, ext2: 0.42, lean: 4, hy: 0.86, feet: 'crossL' }], [0.8, WAIT], [1.0, WAIT], [1.25, { ...WAIT, az: -40, el: 20 }], [1.3, { ...WAIT, az: -40, el: 20, lean: 10 }], [1.6, { ...WAIT, az: 10, el: 40 }], [1.9, { ...WAIT, az: 30, el: 10, lean: 6 }], [2.2, WAIT],
    [2.4, { ...WAIT, az: -10, el: 40 }], [2.7, { ...WAIT, az: -10, el: 50, az2: 30, el2: 60, ext2: 0.44 }], [2.95, { az: -20, el: -10, ext: 0.5, lean: 10, hy: 0.84, feet: 'crossL', az2: 0, el2: 20, ext2: 0.4 }],
    [3.15, { az: -40, el: -10, ext: 0.56, lean: 30, hy: 0.7, feet: 'lungeL', az2: 0, el2: 20, ext2: 0.4 }], [3.5, { az: -20, el: -20, ext: 0.44, lean: 6, hy: 0.9, feet: 'square', az2: 20, el2: 40, ext2: 0.44 }], [4.3, { az: -20, el: -20, ext: 0.44, lean: 6, hy: 0.9, feet: 'square', az2: 20, el2: 40, ext2: 0.44 }]],
  balls: ({ pts }) => pts([[0.06, -0.6, 0.6, 0.8], [0.3, 0.4, 1.0, 0.7], [0.6, 1.0, 1.3, 0.7], [1.0, 2.2, 1.4, 0.8], [1.3, 0.0, 1.4, 0.9], [1.6, -1.6, 1.2, -1.0], [1.75, 0.0, 1.0, -1.6], [1.85, 1.5, 1.0, 0.0],
    [1.9, 0.3, 0.95, 0.95], [2.05, 1.6, 1.2, 0.9], [2.2, 2.2, 1.4, 0.8], [2.4, 1.0, 0.3, 0.6], [2.9, 1.0, 0.3, 0.6], [2.95, 2.4, 0.3, 0.6], [3.15, 0.3, 0.6, 1.1], [3.4, -2.0, 0.4, 1.2], [4.3, -6.0, 0.3, 1.2]])
}));

export default { abuse_ballAndChain_4: strike, abuse_ballAndChain_5: circus, abuse_ballAndChain_6: tooth, abuse_ballAndChain_7: dribble, abuse_ballAndChain_8: jewel, abuse_ballAndChain_9: sleepy, abuse_ballAndChain_10: near };
