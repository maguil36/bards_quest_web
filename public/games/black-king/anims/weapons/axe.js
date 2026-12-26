// axe.js: every axe clip. Long wind-ups with the whole back in them, a short violent swing, and the weight drags her on.
import { choreo } from '../choreo.js';
import { KITS } from './kits.js';
const K = KITS.axe;
const a = (keys, opts = {}) => choreo(K, 1, keys, opts);

// Lumberjack 1: from the right shoulder, a level tree-felling swing.
const L1 = a([
  [0.16, { az: -120, el: 16, ext: 0.42, wz: -30, we: 24, lean: -4, side: -6, hy: 0.84, feet: 'wide' }],
  [0.34, { az: -134, el: 14, ext: 0.44, wz: -50, we: 14, lean: -6, hy: 0.8, hx: -0.12 }],
  [0.49, { az: 10, el: -8, ext: 0.52, wz: 6, we: 0, lean: 18, side: 4, hy: 0.7, hx: 0.06, feet: 'lungeL' }],
  [0.62, { az: 96, el: -14, ext: 0.44, wz: 40, we: 0, lean: 14, hx: 0.1 }],
  [0.8, { az: 104, el: -8, wz: 44, hy: 0.76, feet: 'lungeL' }]]);
// 2: straight back from the left, lifting.
const L2 = a([
  [0.18, { az: 132, el: -10, ext: 0.42, wz: 50, we: 0, lean: 8, hx: 0.12, hy: 0.74, feet: 'wide' }],
  [0.34, { az: 138, el: -12, wz: 56, lean: 6, hy: 0.7 }],
  [0.49, { az: -10, el: 4, ext: 0.52, wz: -6, we: 4, lean: 14, side: -6, hy: 0.74, hx: -0.06, feet: 'lungeR' }],
  [0.62, { az: -100, el: 30, ext: 0.44, wz: -40, we: 20, lean: -2, side: -12 }],
  [0.8, { az: -104, el: 34, hy: 0.82, feet: 'lungeR' }]], { from: { az: 104, el: -8, wz: 44, we: 0, feet: 'lungeL' } });
// 3: a full spin into the biggest swing she has; the axe nearly pulls her over.
const L3 = a([
  [0.14, { az: -110, el: -20, ext: 0.4, wz: -30, we: 0, lean: 20, hy: 0.62, turn: -40, feet: 'together' }],
  [0.34, { az: -104, el: 10, ext: 0.5, wz: -34, we: 6, lean: -8, side: -10, hy: 0.82, turn: 200, feet: 'crossR' }],
  [0.49, { az: 6, el: -4, ext: 0.54, wz: 4, we: 0, lean: 22, side: 6, turn: 358, hy: 0.66, feet: 'deepL' }],
  [0.62, { az: 110, el: 6, ext: 0.48, wz: 40, turn: 390, lean: 18, hx: 0.14 }],
  [0.76, { az: 124, el: 0, wz: 46, turn: 384, side: 14, feet: 'deepL' }], [0.9, { turn: 360 }]]);
// Overhead chop, knees bent. `deep` sinks lower and stays there.
const chop = (deep, hop, opts) => a([
  [0.16, { az: -14, el: 70, ext: 0.46, wz: 0, we: 40, lean: -8, hy: 0.88, feet: 'ready' }],
  [0.35, { az: -4, el: 100, ext: 0.5, wz: 0, we: 80, lean: -26, hy: hop ? 1.16 : 0.95, hz: -0.06, feet: hop ? 'tuck' : 'square' }],
  [0.49, { az: 0, el: -26, ext: 0.55, wz: 0, we: -16, lean: 40, hy: deep ? 0.52 : 0.62, hz: 0.04, feet: 'deepL' }],
  [0.6, { az: 0, el: -46, ext: 0.52, we: -12, lean: deep ? 54 : 46, hy: deep ? 0.46 : 0.58 }],
  [deep ? 0.86 : 0.76, { az: 0, el: -46, lean: deep ? 52 : 40, hy: deep ? 0.47 : 0.6, feet: 'deepL' }]], opts);
const E1 = chop(false, false);
// Stump: a golf swing up first, so the axe goes right round before it lands.
const E2 = a([
  [0.12, { az: -60, el: -60, ext: 0.46, wz: -10, we: -10, lean: 26, hy: 0.66, feet: 'wide' }],
  [0.24, { az: -90, el: 30, ext: 0.5, wz: 0, we: 20, lean: -6, side: -14, hy: 0.9 }],
  [0.36, { az: -10, el: 102, ext: 0.52, wz: 0, we: 70, lean: -28, side: 0, hy: 1.1, feet: 'hang' }],
  [0.49, { az: 0, el: -40, ext: 0.55, we: -20, lean: 48, hy: 0.5, feet: 'wide' }],
  [0.58, { az: 0, el: -54, we: -14, lean: 58, hy: 0.44 }], [0.68, { el: -44, lean: 48, hy: 0.52 }], [0.88, { lean: 44, hy: 0.52, feet: 'wide' }]]);
// Heavy 1: a rising swing from the floor, like pulling a stump.
const H1 = a([
  [0.16, { az: -70, el: -56, ext: 0.46, wz: -20, we: -6, lean: 34, hy: 0.6, feet: 'wide' }],
  [0.35, { az: -96, el: -54, ext: 0.48, wz: -40, we: 0, lean: 38, hy: 0.54, hx: -0.12 }],
  [0.49, { az: 0, el: 6, ext: 0.55, wz: 0, we: 0, lean: 6, hy: 0.82, feet: 'lungeR' }],
  [0.6, { az: 50, el: 80, ext: 0.5, we: 30, lean: -20, side: 8, hy: 0.96, feet: 'lungeR' }],
  [0.8, { az: 20, el: 92, we: 50, lean: -20, feet: 'square' }]]);
const UP = { az: 20, el: 92, wz: 0, we: 50, lean: -18, feet: 'square' };
const H2 = chop(true, true, { from: UP });
// Slow Burn: she lets the axe sink behind her back, waits on her toes, then somersaults over it.
const H3 = a([
  [0.12, { az: 0, el: 104, ext: 0.5, wz: 0, we: 110, lean: -34, hy: 0.84, feet: 'square' }],
  [0.26, { az: 0, el: 104, we: 118, lean: -38, hy: 0.8 }],
  [0.37, { az: 0, el: 104, we: 100, lean: -10, hy: 1.5, flip: 110, feet: 'ball' }],
  [0.49, { az: 0, el: -30, ext: 0.55, we: -16, lean: 48, hy: 0.56, flip: 360, feet: 'deepR' }],
  [0.58, { el: -48, lean: 58, hy: 0.44 }], [0.82, { el: -46, lean: 54, hy: 0.46, feet: 'deepR' }]], { from: UP });
// Shoulder Check: axe tucked in, shoulder first, off the back foot.
const B1 = a([
  [0.2, { az: -60, el: -10, ext: 0.28, wz: -40, we: 60, yaw: 46, lean: 20, hy: 0.62, hz: -0.14, feet: 'deepL' }],
  [0.35, { yaw: 60, lean: 24, hz: -0.18, hy: 0.6 }],
  [0.48, { az: -70, el: -14, ext: 0.28, yaw: 78, lean: 14, side: 26, hy: 0.7, hz: 0.24, feet: 'deepR' }],
  [0.64, { yaw: 74, side: 24, hz: 0.24 }], [0.84, { yaw: 10, side: 0, hz: 0, feet: 'lungeR' }]]);
// Swung like a mallet: back past her hip, down along the floor, and up through the target.
const LA = a([
  [0.12, { az: -30, el: -34, ext: 0.46, wz: 0, we: -56, lean: 14, hy: 0.86 }],
  [0.24, { az: -52, el: -24, ext: 0.46, wz: 30, we: -140, yaw: -24, lean: 20, hy: 0.76, hz: -0.1, feet: 'wide' }],
  [0.35, { az: -58, el: -16, we: -176, yaw: -32, lean: 22, hy: 0.7, hz: -0.14 }],
  [0.43, { az: -20, el: -38, ext: 0.52, wz: 10, we: -54, yaw: -8, lean: 12, hy: 0.88, hz: 0 }],
  [0.5, { az: 0, el: 26, ext: 0.56, wz: 0, we: 12, yaw: 0, lean: -6, hy: 0.96, feet: 'square' }],
  [0.6, { az: -6, el: 98, ext: 0.54, we: 50, lean: -30, hy: 1.08, feet: 'hang' }],
  [0.8, { el: 90, lean: -18, hy: 0.9, feet: 'square' }]]);
const AIR = { hy: 0.98, feet: 'tuck' };
const A1 = a([
  [0.18, { az: -100, el: 50, ext: 0.46, wz: -20, we: 30, lean: -12, side: -14, feet: 'hang' }],
  [0.49, { az: 6, el: -10, ext: 0.54, wz: 4, we: 0, lean: 24, side: 10, turn: 30, feet: 'split' }],
  [0.66, { az: 90, el: -36, wz: 30, turn: 60, lean: 20 }], [0.88, { turn: 10 }]], { from: AIR, end: AIR });
// Cartwheel cut: the axe leads and she goes over with it.
const A2 = a([
  [0.18, { az: 100, el: -20, ext: 0.46, wz: 30, we: 0, lean: 16, side: 12, feet: 'hang' }],
  [0.36, { az: 60, el: 10, hy: 1.3, roll: -120, feet: 'split' }],
  [0.5, { az: 0, el: 0, ext: 0.54, wz: 0, we: 0, hy: 1.2, roll: -290 }], [0.66, { az: -80, el: 20, roll: -360, feet: 'tuck' }]], { from: AIR, end: AIR });
// Guillotine: up, hang for a moment, then straight down behind the blade.
const AS = a([
  [0.16, { az: 0, el: 90, ext: 0.52, wz: 0, we: 60, hy: 1.2, lean: -30, feet: 'ball' }],
  [0.36, { az: 0, el: 104, we: 90, hy: 1.32, lean: -36, feet: 'split' }],
  [0.5, { az: 0, el: -36, ext: 0.55, we: -20, hy: 0.6, lean: 52, feet: 'deepR' }], [0.62, { el: -48, hy: 0.46, lean: 58 }], [0.86, { el: -46, hy: 0.5, lean: 50, feet: 'deepR' }]], { from: AIR });
// Grindstone: hooks it on the blade, goes round three times on her heels, and heaves it up. The active part is t 0.35..0.5.
const E3 = a([
  [0.14, { az: -80, el: -30, ext: 0.44, wz: -20, we: 0, lean: 26, hy: 0.62, feet: 'wide' }], [0.34, { az: 0, el: -2, ext: 0.54, wz: 0, we: 0, lean: 14, hy: 0.76, turn: 0, feet: 'lungeL' }],
  [0.375, { turn: 150, lean: -10, el: 2, feet: 'crossL' }], [0.4, { turn: 340, lean: -20, hy: 0.72, feet: 'crossR' }], [0.425, { turn: 530, feet: 'crossL' }], [0.45, { turn: 720, feet: 'crossR' }], [0.475, { turn: 905, feet: 'crossL' }],
  [0.5, { turn: 1080, az: 0, el: 20, ext: 0.55, lean: -6, hy: 0.7, feet: 'wide' }], [0.58, { el: 92, we: 30, lean: -26, head: -24, hy: 1.02, feet: 'square' }], [0.8, { el: 98, we: 60, lean: -20, head: -28, hy: 0.88 }], [0.92, { head: 0 }]], { from: { az: 0, el: -46, wz: 0, we: -12, lean: 40, hy: 0.6, feet: 'deepL' }, samples: 160, lag: 0.004 });
const SW = a([
  [0.18, { az: 60, el: 60, wz: 30, we: 20, turn: -60, hy: 0.84, feet: 'crossL' }],
  [0.35, { az: -90, el: 20, ext: 0.46, wz: -30, we: 10, turn: 140, feet: 'crossR' }],
  [0.49, { az: 0, el: -10, ext: 0.54, wz: 0, we: 0, turn: 356, lean: 22, hy: 0.7, feet: 'lungeL' }], [0.66, { az: 90, el: -10, wz: 36, turn: 376 }], [0.84, { turn: 360 }]]);

export const AXE_CLIPS = { axe_L1: L1, axe_L2: L2, axe_L3: L3, axe_E1: E1, axe_E2: E2, axe_E3: E3, axe_H1: H1, axe_H2: H2, axe_H3: H3, axe_B1: B1, axe_LA: LA, axe_A1: A1, axe_A2: A2, axe_AS: AS, axe_SW: SW };
