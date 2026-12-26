// abuses/ballAndChain.js: a tent peg, its toes, and a bouncy castle. Times are seconds (stage.js `scene`).
import { KITS } from '../weapons/kits.js';
import { curve } from '../choreo.js';
import { scene, FLAT, PINNED, LIMP, FLAIL } from './stage.js';
const K = KITS.ballAndChain;
// The ball's way through [seconds, x, y, z] points as one smooth curve.
const track = (list, n = 110) => (rope) => { const c = [1, 2, 3].map((i) => curve(list.map((p) => [p[0], p[i]]))), a = list[0][0], b = list[list.length - 1][0]; return rope.pts(Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [t, ...c.map((f) => f(t))]; })); };

// 1. Tent Peg: bonk. It wriggles back up a little, so she does it again.
const LIFT = { az: 0, el: 96, ext: 0.5, wz: 0, we: 20, lean: -22, hy: 0.94, yaw: 0, side: 0, feet: 'square', head: 0 }, DROP = { az: 0, el: -14, ext: 0.48, wz: 0, we: 10, lean: 34, hy: 0.68, feet: 'deepL' };
const peg = scene('ballAndChain', 1, K, () => ({
  it: [[0.3, { head: -24, lean: 0 }], [0.48, { head: -34 }], [0.56, { ...PINNED, head: 12, hy: 0.9, Y: -0.4, lean: 0 }], [0.7, { side: 8 }], [0.85, { side: -8 }], [1, { side: 0, Y: -0.4, head: -10 }], [1.36, { side: 0, Y: -0.4, head: -30 }], [1.41, { Y: -0.74, head: 14 }], [1.52, { side: 10, Y: -0.68 }], [1.62, { side: -10, Y: -0.56 }], [1.72, { side: 8, Y: -0.46 }], [1.8, { side: 0, Y: -0.4, head: -10 }],
    [2.15, { head: -30, Y: -0.4 }], [2.21, { Y: -0.9, head: 14 }], [2.35, { side: 6 }], [2.5, { side: -4 }], [2.62, { side: 0, head: 0 }], [2.8, { headYaw: 0, head: -20 }], [3, { head: -34, Y: -0.9 }], [3.06, { Y: -1.26, head: 12 }], [3.4, { limp: 14 }]],
  her: [[0.28, { az: -80, el: -30, ext: 0.44, wz: -20, we: 0, lean: 20, hy: 0.68, yaw: -20 }], [0.42, LIFT], [0.55, DROP], [0.75, { ...DROP, hy: 0.74 }], [1, { ...DROP, hy: 0.78, el: 0, lean: 16, head: 14 }], [1.24, LIFT], [1.4, { ...DROP, hy: 0.6, lean: 40 }], [1.56, { ...DROP, hy: 0.66 }], [1.8, { ...DROP, hy: 0.78, el: 0, lean: 16, head: 14 }],
    [2.04, LIFT], [2.2, { ...DROP, hy: 0.56, lean: 44 }], [2.4, { ...DROP, hy: 0.7, lean: 20 }], [2.6, { az: -20, el: -20, lean: 40, hy: 0.6, head: 10, side: 6, feet: 'lungeL' }], [2.86, { ...LIFT, hy: 1.24, feet: 'tuck', lean: -30 }], [3.05, { ...DROP, hy: 0.46, lean: 50, feet: 'wide' }], [3.3, { ...DROP, hy: 0.6 }], [3.65, { az: -30, el: -20, hy: 0.86, lean: 0, feet: 'square', side: 5 }]],
  balls: track([[0.06, -0.6, 0.6, 0.8], [0.28, -0.8, 1.7, -1.4], [0.44, 0, 3.9, 0.2], [0.56, 0, 1.38, 1.1], [0.75, 0, 1.4, 1.1], [1, 0.1, 1.42, 1.06], [1.24, 0, 3.9, 0.2], [1.41, 0, 1.05, 1.1], [1.55, 0, 1.13, 1.1], [1.8, 0.1, 1.42, 1.06], [2.04, 0, 4, 0.3], [2.21, 0, 0.89, 1.1], [2.45, 0, 0.89, 1.1], [2.62, -0.7, 0.4, 0.8], [2.86, 0, 4.7, 0.4], [3.06, 0, 0.52, 1.1], [3.5, 0, 0.5, 1.1], [3.94, -0.3, 0.4, 0.9]]),
  sinks: true
}));

// 2. Mind Your Toes: left, right, left, right. So it watches its feet, which is the wrong place to look.
const HOPL = { feet: [[0.26, 0.56, 0.34], [-0.14, 0.07, 0]], az: 20, el: -40, az2: 30, el2: -34, ext: 0.48, ext2: 0.44, lean: 22, head: 10, Y: 0.14, side: -6 };
const HOPR = { feet: [[0.14, 0.07, 0], [-0.26, 0.56, 0.34]], az: -30, el: -34, az2: -20, el2: -40, ext: 0.44, ext2: 0.48, lean: 22, head: 10, Y: 0.14, side: 6 };
const dip = (x, up) => ({ az: x * 26, el: up ? 36 : -20, ext: up ? 0.42 : 0.52, wz: 0, we: up ? 30 : -10, lean: up ? -4 : 26, hy: up ? 0.88 : 0.72, yaw: x * 12, side: 0, feet: 'wide' });
const toes = scene('ballAndChain', 2, K, () => ({
  it: [[0.4, { lean: 0 }], [0.55, { ...HOPL, Y: 0 }], [0.66, { Y: 0.2 }], [0.8, { ...HOPL, Y: 0 }], [0.92, { Y: 0.12 }], [1.04, { feet: 'square', lean: 14, Y: 0, side: 0 }], [1.14, HOPR], [1.28, { Y: 0 }], [1.4, { Y: 0.12 }], [1.54, { feet: 'square', lean: 14, Y: 0, side: 0 }], [1.64, HOPL], [1.8, { ...HOPL, Y: 0 }],
    [2, { feet: 'wide', side: 0, lean: 34, head: 26, hy: 0.76, ...LIMP }], [2.2, { headYaw: 24, X: -0.06 }], [2.45, { headYaw: -24, X: 0.06 }], [2.7, { headYaw: 0, X: 0 }], [2.88, { head: 10, lean: 20 }], [2.98, { head: -34, lean: 0 }], [3.05, { hy: 0.4, lean: 30, head: 30, ...FLAIL }], [3.2, { flip: -40, lean: 0, hy: 0.7, Y: -0.14 }], [3.4, { ...FLAT, Z: 1.3 }]],
  her: [[0.3, dip(-1, true)], [0.54, dip(-0.6, false)], [0.8, { ...dip(0, true), el: 20 }], [0.94, dip(0.3, true)], [1.05, dip(0.6, false)], [1.28, { ...dip(0, true), el: 24 }], [1.42, dip(-0.3, true)], [1.55, dip(-0.6, false)], [1.8, { ...dip(0, true), el: 20 }],
    [2.05, { az: -110, el: -10, ext: 0.46, wz: -20, we: 0, lean: 6, hy: 0.8, yaw: -20, feet: 'lungeL' }], [2.3, { az: -180, el: 20, wz: -30, hy: 0.76 }], [2.55, { az: -250, el: 30, wz: -30, yaw: 10 }], [2.82, { az: -360, el: 86, wz: 0, we: 20, lean: -20, hy: 0.98, yaw: 0, feet: 'square' }], [3.04, { az: -360, el: -16, ext: 0.5, we: 0, lean: 40, hy: 0.6, feet: 'deepL' }], [3.25, { hy: 0.66 }], [3.6, { az: -394, el: -30, ext: 0.36, wz: 20, we: 24, lean: -4, hy: 0.88, feet: 'square', side: 6 }]],
  balls: track([[0.06, -0.6, 0.4, 0.8], [0.3, -0.5, 2.2, 0.5], [0.55, -0.22, 0.34, 1.0], [0.68, -0.14, 0.44, 0.9], [0.8, 0, 1.3, 0.85], [0.92, 0.16, 1.5, 0.85], [1.05, 0.22, 0.34, 1.0], [1.16, 0.14, 0.44, 0.9], [1.28, 0, 1.3, 0.85], [1.42, -0.16, 1.5, 0.85], [1.55, -0.22, 0.34, 1.0], [1.67, -0.14, 0.44, 0.9], [1.8, 0, 1.3, 0.85],
    [2.05, -1.6, 1, 0.5], [2.3, -0.6, 1.5, -2], [2.55, 1.9, 1.8, -0.7], [2.82, 0.2, 4.2, 0.3], [3.05, 0, 1.0, 1.1], [3.2, 0, 0.32, 0.8], [3.6, -0.2, 0.3, 0.75], [4, -0.4, 0.3, 0.7]])
}));

// 3. Bouncy Castle: on its belly, three times for luck. For the last one she brings the ball.
const LAND = { py: 0.22, pz: 1.32, hy: 0.62, lean: 24, feet: 'square', head: 10 }, AIR = { py: 1, pz: 1.3, hy: 0.92, lean: 0, feet: 'ball', head: 16 };
const FOLD = { lean: 44, head: 16, Y: -0.76, feet: [[0.2, 0.66, 0.6], [-0.2, 0.66, 0.6]], az: -40, el: 40, az2: 40, el2: 40 }, REST = { ...FLAT, Z: 1.35 };
const castle = scene('ballAndChain', 3, K, () => ({
  it: [[0.36, { lean: 0 }], [0.5, { lean: 30, ...FLAIL, Z: 1.2, feet: 'split' }], [0.72, REST], [1.15, { ...REST, head: 24 }], [1.24, FOLD], [1.42, REST], [1.56, { ...REST, head: 24 }], [1.64, FOLD], [1.82, REST], [1.96, { ...REST, head: 24 }], [2.04, FOLD], [2.24, REST],
    [2.6, { head: 34 }], [2.85, { head: 20, az: -30, el: 60, az2: 30, el2: 60 }], [3.1, { head: 20 }], [3.17, { ...FOLD, lean: 60, Y: -0.8, feet: [[0.2, 0.9, 0.5], [-0.2, 0.9, 0.5]], ...FLAIL }], [3.5, REST]],
  her: [[0.28, { feet: 'stompR', lean: -14, hy: 0.88, az: -60, el: -30 }], [0.5, { feet: 'kickR', lean: -14 }], [0.7, { feet: 'square', lean: 24, hy: 0.62, py: 0, pz: 0, head: 0 }], [0.95, { ...AIR, py: 1.1, pz: 0.8, az: -30, el: 0, ext: 0.4, wz: 0, we: 0 }], [1.2, { ...LAND, az: -40, el: -20, ext: 0.4 }], [1.4, { ...AIR, el: 10 }], [1.6, { ...LAND, el: -20 }], [1.8, { ...AIR, el: 10 }], [2, { ...LAND, az: -40, el: -20, ext: 0.4 }],
    [2.24, { hy: 0.56, lean: 30 }], [2.5, { py: 1.1, pz: 1.3, hy: 0.94, feet: 'ball', lean: 0, az: -20, el: 40 }], [2.82, { py: 2.1, az: 0, el: 96, ext: 0.5, we: 20, lean: -26, feet: 'tuck' }], [3, { py: 1.5, el: 40, we: 0, lean: 10 }], [3.15, { py: 0.3, pz: 0.72, hy: 0.5, lean: 50, az: 0, el: -20, ext: 0.5, we: 0, feet: 'wide' }], [3.3, { py: 0, pz: 0.5, hy: 0.6 }], [3.55, { py: 0.3, pz: 0.2, hy: 0.9, lean: 10, az: -20 }], [3.72, { py: 0, pz: 0, hy: 0.84, lean: -4, feet: 'square', head: 0, az: -34, el: -30, ext: 0.36, wz: 20, we: 24, side: 6 }]],
  balls: track([[0.06, -0.6, 0.3, 0.8], [0.7, -0.7, 0.3, 0.7], [1.2, -0.8, 0.3, 0.8], [2, -0.8, 0.3, 0.8], [2.3, -0.8, 0.4, 0.8], [2.55, -0.9, 2.6, 0.2], [2.84, 0, 5, 0.5], [3.02, 0, 3.4, 1.4], [3.15, 0, 0.62, 1.36], [3.3, 0, 0.66, 1.36], [3.45, 0, 0.62, 1.36], [3.6, -0.1, 0.8, 1.1], [3.8, -0.4, 0.3, 0.8], [4, -0.5, 0.3, 0.8]])
}));

export const ABUSES_BALL_AND_CHAIN = { abuse_ballAndChain_1: peg, abuse_ballAndChain_2: toes, abuse_ballAndChain_3: castle };
