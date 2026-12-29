// polearm.js: every polearm clip. The pole never stops: each sweep hands its momentum to the next, and she turns with it.
import { choreo } from '../choreo.js';
import { KITS } from './kits.js';
const K = KITS.polearm;
const p = (keys, opts = {}) => choreo(K, 1, keys, opts);

// Low sweep from her right, sliding into a long step.
const L1 = p([
  [0.18, { az: -108, el: -14, ext: 0.42, wz: -34, we: 20, lean: 4, hy: 0.78, feet: 'lungeL' }],
  [0.33, { az: -100, el: -14, wz: -46, we: 18 }],
  [0.49, { az: 22, el: -12, ext: 0.46, wz: 6, we: 10, lean: 16, hy: 0.7, feet: 'deepL' }],
  [0.62, { az: 92, el: -6, ext: 0.4, wz: 34, we: 8, lean: 10 }],
  [0.8, { az: 84, el: -10, feet: 'lungeL' }]]);
// The return, chest height, stepping through.
const L2 = p([
  [0.16, { az: 112, el: 6, ext: 0.42, wz: 30, we: 6, lean: 6, hy: 0.82, feet: 'square' }],
  [0.33, { az: 104, el: 8, wz: 44 }],
  [0.49, { az: -20, el: 0, ext: 0.47, wz: -6, we: 0, lean: 10, hy: 0.74, feet: 'lungeR' }],
  [0.62, { az: -104, el: 14, ext: 0.4, wz: -30, we: 6, lean: 4, side: -6 }],
  [0.8, { az: -96, el: 10, feet: 'lungeR' }]], { from: { az: 84, el: -10, wz: 34, we: 8, feet: 'lungeL' } });
// All the way round on one heel, pole at full stretch.
const L3 = p([
  [0.16, { az: -100, el: 4, ext: 0.4, wz: -30, lean: 12, hy: 0.72, turn: -24, feet: 'together' }],
  [0.34, { az: -70, el: 2, ext: 0.48, wz: -26, we: 0, lean: 6, turn: 40, hy: 0.84, feet: 'crossL' }],
  [0.5, { az: -40, el: 0, ext: 0.5, wz: -20, turn: 210, side: 8, feet: 'crossR' }],
  [0.64, { az: -20, el: -4, turn: 350, lean: 10, hy: 0.74, feet: 'lungeL' }],
  [0.8, { az: -30, el: -10, turn: 360 }]], { from: { az: -96, el: 10, wz: -30, we: 6, feet: 'lungeR' } });
// Finisher: a jumping double spin that lands in a wide crouch, blade skimming the floor.
const L4 = p([
  [0.16, { az: -112, el: -26, wz: -30, we: 16, lean: 22, hy: 0.6, turn: -40, feet: 'wide' }],
  [0.34, { az: -70, el: 6, ext: 0.5, wz: -20, we: 0, lean: 4, hy: 1.12, turn: 130, feet: 'tuck' }],
  [0.5, { az: -40, el: 2, turn: 400, hy: 1.28, side: 12, feet: 'split' }],
  [0.64, { az: -20, el: -16, ext: 0.5, we: 6, turn: 660, hy: 0.76, lean: 20, feet: 'wide' }],
  [0.74, { az: 40, el: -22, wz: 20, we: 14, turn: 720, hy: 0.58, lean: 26, feet: 'deepR' }],
  [0.86, { az: 46, el: -22, hy: 0.62 }]]);
// Skewer: the pole slides back through her hands, then the whole body goes in behind the point.
const S1 = p([
  [0.18, { az: -140, el: 0, ext: 0.42, wz: 140, we: 2, yaw: -34, lean: -4, hy: 0.74, grip: 0.5, feet: 'ready' }],
  [0.34, { az: -146, el: 4, ext: 0.46, wz: 146, we: -4, yaw: -44, lean: -8, hz: -0.12 }],
  [0.48, { az: -8, el: 0, ext: 0.56, wz: 8, we: -2, yaw: -26, lean: 28, hy: 0.6, hz: 0.12, grip: 0.36, feet: 'deepL' }],
  [0.62, { az: -8, el: -2, ext: 0.55, wz: 8, lean: 30 }],
  [0.8, { az: -70, el: -20, ext: 0.4, wz: 72, we: 20, yaw: -20, lean: 12, hy: 0.74, feet: 'lungeL' }]]);
// Flag Day: it stays on the end of the pole. Up over her head, waved left and right on her toes, and flicked off.
const F1 = p([
  [0.16, { az: -8, el: -10, ext: 0.44, wz: 8, we: 0, yaw: -20, lean: 16, hy: 0.66, hz: 0, feet: 'lungeL' }], [0.34, { az: -6, el: 0, ext: 0.56, wz: 6, we: 0, yaw: -10, lean: 28, hy: 0.62, hz: 0.12, feet: 'deepL' }],
  [0.375, { az: 0, el: 40, ext: 0.52, wz: 0, we: 10, yaw: 0, lean: -10, hy: 0.86, hz: 0, feet: 'square' }], [0.4, { el: 78, ext: 0.5, we: 0, lean: -16, hy: 0.94, head: -20 }],
  [0.418, { az: 56, el: 66, side: -10, hx: 0.08, hy: 0.98, feet: [[0.2, 0.07, 0], [-0.2, 0.3, 0.1]] }], [0.44, { az: -56, el: 66, side: 10, hx: -0.08, feet: [[0.2, 0.3, 0.1], [-0.2, 0.07, 0]] }], [0.462, { az: 56, el: 66, side: -10, hx: 0.08, feet: [[0.2, 0.07, 0], [-0.2, 0.3, 0.1]] }],
  [0.482, { az: 0, el: 84, side: 0, hx: 0, lean: -26, hy: 0.96, feet: 'square', head: 0 }], [0.505, { el: 6, ext: 0.57, we: 0, lean: 34, hy: 0.64, hz: 0.12, feet: 'deepL' }],
  [0.6, { el: -6, lean: 30 }], [0.72, { az: 10, el: 30, ext: 0.4, wz: 0, we: 50, lean: 0, hy: 0.86, hz: 0, feet: 'square', side: 6 }], [0.86, { side: 6, head: -6 }]], { samples: 150, lag: 0.004 });
// Hay Bale: dig in low and pitch everyone over her shoulder.
const W1 = p([
  [0.18, { az: 10, el: -50, ext: 0.48, wz: -6, we: 24, lean: 36, hy: 0.56, feet: 'deepL' }],
  [0.34, { az: 6, el: -48, we: 24, lean: 38, hy: 0.54 }],
  [0.49, { az: 0, el: 34, ext: 0.54, we: 6, lean: -12, hy: 0.9, feet: 'lungeL' }],
  [0.6, { az: -10, el: 88, ext: 0.52, we: 34, lean: -26, hy: 0.96, feet: 'together' }],
  [0.78, { az: -20, el: 84, we: 40, lean: -16, feet: 'ready' }]], { from: { az: -8, el: -2, wz: 8, lean: 28, hy: 0.6, feet: 'deepL' } });
// Crowd Breaker: butt first to one side, then a flat, brutal full circle from the hips.
const C1 = p([
  [0.14, { az: 100, el: -4, ext: 0.4, wz: 40, we: 0, lean: 14, hy: 0.68, turn: 30, feet: 'wide' }],
  [0.34, { az: 116, el: 0, ext: 0.42, wz: 54, lean: 10, hy: 0.64, turn: 46 }],
  [0.5, { az: 40, el: 0, ext: 0.5, wz: 10, lean: 14, turn: -170, hy: 0.7, feet: 'crossL' }],
  [0.62, { az: -30, el: 0, ext: 0.5, wz: -14, turn: -350, hy: 0.62, side: -10, feet: 'deepR' }],
  [0.78, { az: -70, el: 4, wz: -30, turn: -360, lean: 8 }]]);
// Pole Vault: plant the butt, swing up over the pole, crash down with the blade.
const V1 = p([
  [0.1, { az: 0, el: 34, ext: 0.5, wz: 0, we: -64, lean: 12, hy: 0.8, feet: 'lungeR' }],
  [0.2, { az: 0, el: 10, ext: 0.5, we: -100, lean: 10, hy: 1.35, feet: 'split' }],
  [0.3, { az: 0, el: -30, ext: 0.44, we: -56, lean: 20, hy: 2.0, feet: 'ball' }],
  [0.38, { az: 0, el: 60, ext: 0.5, we: 20, hy: 2.05, lean: -6, flip: 0, feet: 'ball' }],
  [0.44, { az: 0, el: 98, ext: 0.52, we: 30, hy: 1.7, lean: -24, feet: 'split' }],
  [0.5, { az: 0, el: -14, ext: 0.54, we: -4, hy: 0.7, lean: 42, feet: 'deepR' }],
  [0.66, { az: 0, el: -24, we: 4, hy: 0.54, lean: 46, feet: 'deepR' }],
  [0.84, { hy: 0.62, lean: 28 }]]);
// Merry-Go-Round: one turn, two turns, three turns, faster and lower.
const whirl = (turns, low, from) => p([
  [0.12, { az: -96, el: 0, ext: 0.44, wz: -26, lean: 14, hy: 0.78 - low, turn: -20, feet: 'together' }],
  [0.35, { az: -64, el: -4, ext: 0.5, wz: -20, we: 0, turn: turns * 80, side: 6, feet: 'crossL' }],
  [0.5, { az: -50, turn: turns * 200, feet: 'crossR', side: -6 }],
  [0.6, { turn: turns * 270, feet: 'crossL', side: 8 }],
  [0.7, { az: -40, el: -4, turn: turns * 340, hy: 0.74 - low, feet: 'crossR' }],
  [0.8, { az: -30, turn: turns * 360, lean: 14, feet: 'lungeL' }]], from ? { from } : {});
const SPUN = { az: -40, el: -4, wz: -20, we: 0, feet: 'crossR' };
const LA = p([
  [0.18, { az: -40, el: -64, ext: 0.44, wz: 20, we: 48, lean: 36, hy: 0.56, yaw: -10, feet: 'deepL' }],
  [0.34, { az: -20, el: -62, wz: 10, we: 46, lean: 36, hy: 0.54 }],
  [0.49, { az: 0, el: 30, ext: 0.55, wz: 0, we: 10, lean: -8, hy: 0.94, feet: 'lungeR' }],
  [0.6, { az: 14, el: 84, ext: 0.54, we: 16, lean: -20, hy: 1.02, feet: 'hang' }],
  [0.8, { az: 0, el: 70, lean: -4, hy: 0.86, feet: 'ready' }]]);
const AIR = { hy: 0.98, feet: 'tuck', wz: 40, we: 30 };
// Diagonal windmill, both legs swinging against the pole.
const A1 = p([
  [0.18, { az: -80, el: 70, ext: 0.44, wz: -20, we: 20, lean: -8, side: -10, feet: 'hang' }],
  [0.48, { az: 10, el: -10, ext: 0.5, wz: 0, we: 0, lean: 24, side: 8, feet: 'split', turn: 20 }],
  [0.64, { az: 84, el: -44, wz: 20, we: 0, lean: 20, turn: 40 }], [0.86, { turn: 10, feet: 'tuck' }]], { from: AIR, end: AIR });
// Helicopter: laid out flat, the pole spins round her.
const A2 = p([
  [0.16, { az: 60, el: 20, wz: 20, we: 0, turn: 30, roll: 10, feet: 'tuck' }],
  [0.35, { az: 20, el: 6, ext: 0.5, wz: 0, turn: -100, roll: 34, feet: 'split' }],
  [0.52, { az: -20, turn: -400, roll: -20 }], [0.68, { az: -40, turn: -680, roll: 8, feet: 'split' }], [0.8, { turn: -720, roll: 0, feet: 'tuck' }]], { from: AIR, end: AIR });
const AS = p([
  [0.16, { az: -10, el: 96, ext: 0.5, wz: 0, we: 40, hy: 1.16, lean: -20, feet: 'ball' }],
  [0.35, { az: 0, el: 100, we: 50, hy: 1.24, lean: -24, feet: 'split' }],
  [0.44, { az: 0, el: 34, ext: 0.5, we: -88, hy: 0.96, lean: 6, feet: 'ball' }],   // point down, in front of her
  [0.5, { az: 0, el: 26, ext: 0.5, we: -88, hy: 0.7, lean: 16, feet: 'deepR' }],
  [0.74, { az: 0, el: 22, ext: 0.5, we: -86, hy: 0.62, lean: 20, feet: 'deepR' }]], { from: AIR });
const SW = p([
  [0.16, { az: 70, el: 40, wz: 30, we: 20, turn: 60, hy: 0.84, feet: 'crossR' }],
  [0.35, { az: 60, el: 10, ext: 0.46, wz: 20, we: 0, turn: -60, feet: 'crossL' }],
  [0.5, { az: 0, el: -4, ext: 0.5, wz: 0, turn: -330, hy: 0.74, lean: 14, feet: 'lungeL' }], [0.66, { az: -70, wz: -26, turn: -372 }], [0.8, { turn: -360 }]]);

// Round Up: one wide low circle with the blade far out, then the pole is dragged home to her hip, weight on the back foot.
const R1 = p([
  [0.16, { az: -96, el: -12, ext: 0.58, wz: 0, we: 20, lean: -16, hy: 0.8, turn: 0, feet: 'lungeL' }],
  [0.34, { az: -96, el: -12, ext: 0.58, lean: -22, hy: 0.82, turn: -360, feet: 'lungeR' }],
  [0.5, { az: -92, el: -10, ext: 0.3, we: 20, lean: -10, hy: 0.7, turn: -360, hz: -0.1, feet: 'lungeR' }],
  [0.8, { az: -92, el: -8, ext: 0.34, lean: -4, hy: 0.8, feet: 'lungeL' }]]);
// Pogo: the butt planted in the floor, a crouch, and she is thrown up the shaft; the blade swings out under her on the way down.
const U1 = p([
  [0.1, { az: -6, el: 62, ext: 0.44, wz: 0, we: 20, lean: -4, hy: 0.92, feet: 'ready' }],
  [0.2, { az: 0, el: 60, ext: 0.36, we: 10, lean: 16, hy: 0.7, feet: 'together' }],
  [0.3, { az: 0, el: 62, ext: 0.34, we: 0, lean: 22, hy: 0.56, feet: 'together' }],
  [0.42, { az: 0, el: 84, ext: 0.42, we: 30, lean: -44, hy: 1.3, feet: 'ball' }],
  [0.52, { az: 10, el: 58, ext: 0.5, we: 30, lean: -10, hy: 1.2, feet: 'tuck' }],
  [0.66, { az: 50, el: -40, ext: 0.56, wz: 0, we: 0, lean: 12, hy: 1.06, feet: 'split' }],
  [0.84, { az: 30, el: -24, ext: 0.5, lean: 20, hy: 0.96, feet: 'tuck' }]], { end: AIR });
// Snow Plow: the blade flat and low, four running steps through the snow, then a heave off the shovel to the left.
const X1 = p([
  [0.18, { az: -100, el: -14, ext: 0.5, wz: -30, we: 10, lean: -14, hy: 0.74, feet: 'lungeL' }],
  [0.35, { az: 10, el: -22, ext: 0.56, wz: 0, we: 0, lean: 34, hy: 0.66, feet: 'lungeL' }],
  [0.39, { lean: 34, hy: 0.64, feet: 'lungeR' }],
  [0.43, { lean: 34, hy: 0.66, feet: 'lungeL' }],
  [0.47, { lean: 34, hy: 0.64, feet: 'lungeR' }],
  [0.6, { az: 70, el: 40, ext: 0.5, wz: 0, we: 10, lean: -10, hy: 0.92, feet: 'square' }],
  [0.8, { az: 84, el: 20, ext: 0.44, lean: -4, hy: 0.86, feet: 'lungeL' }]], { samples: 120 });
// Propeller: stretched out in the air with the shaft in both hands, and it spins three times, pulling her along.
const AIRLEGS = [[0.12, 1.3, -0.8], [-0.12, 1.22, -0.9]];   // both legs trailing behind, off the floor
const Z1 = p([
  [0.2, { az: 0, el: 20, ext: 0.56, wz: 0, we: 0, lean: 76, hy: 1.5, feet: AIRLEGS }],
  [0.33, { wz: 0, lean: 80 }],
  [0.52, { wz: 1080, lean: 82 }],
  [0.8, { wz: 1080, lean: 70, hy: 1.4 }]], { from: { ...AIR, az: 0, el: 20, ext: 0.56, wz: 0, we: 0, lean: 76, hy: 1.5, feet: AIRLEGS }, end: { ...AIR, wz: 1080, we: 0, lean: 40, hy: 1.1 }, samples: 120 });

export const POLEARM_CLIPS = { polearm_R1: R1, polearm_U1: U1, polearm_X1: X1, polearm_Z1: Z1, polearm_L1: L1, polearm_L2: L2, polearm_L3: L3, polearm_L4: L4, polearm_S1: S1, polearm_F1: F1, polearm_W1: W1, polearm_C1: C1, polearm_V1: V1,
  polearm_H1: whirl(1, 0), polearm_H2: whirl(2, 0.06, SPUN), polearm_H3: whirl(3, 0.12, SPUN), polearm_LA: LA, polearm_A1: A1, polearm_A2: A2, polearm_AS: AS, polearm_SW: SW };
