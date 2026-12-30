// dualKnife.js: every knife clip. Small, quick and never the same hand twice; she stays low and the feet do not stop.
import { choreo } from '../choreo.js';
import { KITS } from './kits.js';
const K = KITS.dualKnife;
const k = (keys, opts = {}) => choreo(K, 1, keys, opts);
const LOW = { lean: 24, hy: 0.7 };

const L1 = k([ // right hand, inward slash
  [0.2, { az: -84, el: 14, ext: 0.4, wz: -20, we: 10, az2: 40, el2: 0, yaw: -8, lean: 16, feet: 'ready' }],
  [0.48, { az: 14, el: -4, ext: 0.52, wz: 20, we: 0, az2: 70, el2: -20, ext2: 0.34, lean: 26, hy: 0.7, feet: 'lungeR' }],
  [0.62, { az: 62, el: -16, ext: 0.44, wz: 40 }]]);
const L2 = k([ // left hand, inward slash over the top
  [0.2, { az2: 88, el2: 26, ext2: 0.42, wz2: 20, we2: 10, az: 40, el: -20, yaw: 14, feet: 'lungeR' }],
  [0.48, { az2: -14, el2: 0, ext2: 0.52, wz2: -20, we2: 0, az: -40, el: -34, ext: 0.34, yaw: -22, lean: 26, hy: 0.7, feet: 'lungeL' }],
  [0.62, { az2: -60, el2: -20, ext2: 0.42, wz2: -40 }]], { from: { az: 50, el: -14, feet: 'lungeR' } });
const L3 = k([ // right hand, rising backhand
  [0.2, { az: 66, el: -56, ext: 0.42, wz: 20, we: -10, az2: 50, el2: 0, lean: 32, hy: 0.62, yaw: -6, feet: 'lungeL' }],
  [0.48, { az: -14, el: 26, ext: 0.52, wz: -10, we: 10, lean: 10, hy: 0.8, feet: 'lungeR' }],
  [0.64, { az: -70, el: 66, ext: 0.48, lean: -2, side: -10 }]], { from: { az: 10, el: -40, ...LOW, feet: 'lungeL' } });
const L4 = k([ // left hand, straight stab from the hip
  [0.2, { az2: 130, el2: -24, ext2: 0.32, wz2: -130, we2: 24, az: -60, el: 30, yaw: 24, lean: 14, feet: 'lungeR' }],
  [0.48, { az2: 4, el2: 0, ext2: 0.56, wz2: -4, we2: 0, az: -90, el: 0, ext: 0.4, yaw: -30, lean: 30, hy: 0.66, feet: 'deepL' }],
  [0.64, { az2: 6, el2: -2, ext2: 0.52, wz2: -6 }]], { from: { az: -70, el: 60, ...LOW, feet: 'lungeR' } });
const L5 = k([ // spin, right elbow then right blade
  [0.2, { az: 40, el: 0, ext: 0.3, wz: 60, az2: 50, el2: -10, turn: -110, hy: 0.76, lean: 16, feet: 'crossL' }],
  [0.38, { az: -60, el: 6, ext: 0.44, wz: -20, we: 0, turn: -270, feet: 'crossR' }],
  [0.5, { az: -8, el: 0, ext: 0.54, wz: -10, we: 0, turn: -350, lean: 24, hy: 0.7, feet: 'lungeR' }],
  [0.64, { az: -40, el: 4, turn: -372 }], [0.8, { turn: -360 }]], { from: { ...LOW, feet: 'deepL' } });
const L6 = k([ // finisher: both blades wound back, then a leaping double cut that finishes crossed behind her
  [0.18, { az: -120, el: 30, ext: 0.46, wz: -20, we: 10, az2: 120, el2: 30, ext2: 0.46, wz2: 20, we2: 10, lean: -14, hy: 0.72, feet: 'together' }],
  [0.35, { az: -124, el: 40, az2: 124, el2: 40, lean: -20, hy: 0.98, feet: 'tuck' }],
  [0.49, { az: 6, el: -12, ext: 0.54, wz: 14, we: 0, az2: -6, el2: -12, ext2: 0.54, wz2: -14, we2: 0, lean: 40, hy: 0.62, feet: 'deepR' }],
  [0.62, { az: 70, el: -44, ext: 0.42, wz: 40, az2: -70, el2: -44, ext2: 0.42, wz2: -40, lean: 48, hy: 0.56 }],
  [0.8, { lean: 36, hy: 0.6, feet: 'deepR' }]], { from: LOW });
const X1 = k([ // scissor: both blades close on the neck
  [0.2, { az: -96, el: 20, ext: 0.46, wz: -10, we: 0, az2: 96, el2: 20, ext2: 0.46, wz2: 10, we2: 0, lean: 4, hy: 0.8, feet: 'square' }],
  [0.48, { az: 16, el: 16, ext: 0.5, wz: 16, az2: -16, el2: 8, ext2: 0.5, wz2: -16, lean: 24, hy: 0.7, feet: 'lungeL' }],
  [0.64, { az: 40, el: 10, az2: -40, el2: 4 }]], { from: LOW });
const X2 = k([ // Backstab: she blurs past, plants, and drives both blades down behind it
  [0.12, { turn: -90, lean: 40, hy: 0.52, az: 60, el: -20, az2: -60, el2: -20, feet: 'crossL' }],
  [0.24, { turn: -300, lean: 30, hy: 0.6, feet: 'crossR' }],
  [0.35, { turn: -360, az: -30, el: 92, ext: 0.48, wz: 0, we: -60, az2: 30, el2: 92, ext2: 0.48, wz2: 0, we2: -60, lean: -14, hy: 0.92, feet: 'together' }],
  [0.49, { az: -10, el: -10, ext: 0.5, we: -46, az2: 10, el2: -10, ext2: 0.5, we2: -46, lean: 34, hy: 0.68, feet: 'lungeR' }],
  [0.58, { az: -14, el: 20, we: -40, az2: 14, el2: 20, we2: -40, lean: 20 }],
  [0.68, { az: -8, el: -30, we: -40, az2: 8, el2: -30, we2: -40, lean: 40, hy: 0.6 }], [0.84, { lean: 26 }]]);
const stab = (t, hand, up) => (hand ? [t, { az: -4, el: up, ext: 0.55, wz: 4, we: -up, az2: 96, el2: -20, ext2: 0.3, wz2: -96, we2: 20, yaw: 26 }]
  : [t, { az2: 4, el2: up, ext2: 0.55, wz2: -4, we2: -up, az: -96, el: -20, ext: 0.3, wz: 96, we: 20, yaw: -26 }]);
const X3 = k([ // Pincushion: six alternating stabs, chest pumping, marching in
  [0.3, { az: -100, el: -10, ext: 0.3, wz: 100, we: 10, az2: 100, el2: -10, ext2: 0.3, wz2: -100, we2: 10, lean: 14, hy: 0.7, feet: 'lungeL' }],
  stab(0.48, true, 8), stab(0.53, false, -14), stab(0.58, true, -6), stab(0.63, false, 16), stab(0.68, true, -24), stab(0.74, false, 4),
  [0.62, { lean: 30, hy: 0.64, feet: 'lungeR' }], [0.8, { lean: 30 }], [0.88, { feet: 'lungeL', yaw: 0, hy: 0.7 }]].sort((a, b) => a[0] - b[0]), { from: LOW });
// Already Dead: she turns her back on it, walks two steps, folds the blades together, and looks over her shoulder. Click.
const Q1 = k([
  [0.07, { turn: 90, lean: 14, hy: 0.74, az: -100, el: 10, ext: 0.52, wz: 0, we: 0, az2: 100, el2: 10, ext2: 0.52, wz2: 0, we2: 0, yaw: 0, feet: 'crossL' }], [0.14, { turn: 180, hy: 0.84, lean: 4, el: 30, el2: 30, feet: 'lungeL', pz: -0.15 }],
  [0.24, { turn: 180, hy: 0.88, lean: 0, az: -40, el: 34, ext: 0.44, we: 50, az2: 40, el2: 34, ext2: 0.44, we2: 50, feet: 'lungeR', pz: -0.35 }], [0.32, { az: -16, el: 12, ext: 0.4, wz: 26, we: 60, az2: 16, el2: 14, ext2: 0.42, wz2: -26, we2: 60, head: 14, feet: 'square' }],
  [0.355, { az: 4, az2: -4, wz: 40, wz2: -40, hy: 0.85 }], [0.5, { hy: 0.87, head: 0 }], [0.6, { headYaw: 60, side: 5, feet: 'readyR' }], [0.76, { headYaw: 60, turn: 180, pz: -0.35 }], [0.88, { turn: 330, headYaw: 0, pz: -0.1, hy: 0.76, lean: 16, feet: 'crossR' }], [0.95, { turn: 360, pz: 0 }]], { samples: 64 });
const spinCut = (s, low, high) => [ // Fan Dance: a full spin with both arms out like a fan
  [0.18, { turn: -30 * s, az: -60, el: -10, ext: 0.36, az2: 60, el2: -10, ext2: 0.36, lean: 18, hy: 0.68, feet: 'together' }],
  [0.35, { turn: 90 * s, az: -92, el: low, ext: 0.52, wz: -14 * s, we: 0, az2: 92, el2: high, ext2: 0.52, wz2: -14 * s, we2: 0, side: 10 * s, hy: 0.82, feet: 'crossL' }],
  [0.5, { turn: 300 * s, az: -88, el: high, az2: 88, el2: low, side: -8 * s, feet: 'crossR' }]];
const X4 = k([...spinCut(1, -20, 20), [0.62, { turn: 360, lean: 20, feet: 'lungeL' }]], { from: LOW });
const X5 = k([...spinCut(-1, 24, -24), [0.62, { turn: -560, hy: 1.02, side: 14, feet: 'split' }], [0.74, { turn: -720, hy: 0.6, lean: 30, az: -84, el: -30, az2: 84, el2: -30, side: 0, feet: 'wide' }], [0.88, { hy: 0.64 }]], { from: LOW });
const Z1 = k([ // Held Breath: a long still crouch, then one flat lunge, both points together
  [0.14, { az: -120, el: -30, ext: 0.4, wz: 120, we: 30, az2: 110, el2: -30, ext2: 0.4, wz2: -110, we2: 30, lean: 38, hy: 0.52, feet: 'deepL' }],
  [0.38, { az: -124, el: -26, ext: 0.44, wz: 124, we: 26, az2: 114, el2: -26, ext2: 0.44, wz2: -114, we2: 26, lean: 42, hy: 0.48, hz: -0.1 }],
  [0.48, { az: -6, el: 0, ext: 0.56, wz: 6, we: 0, az2: 6, el2: 0, ext2: 0.56, wz2: -6, we2: 0, lean: 46, hy: 0.6, hz: 0.1, feet: 'deepR' }],
  [0.66, { az: -6, el: 0, az2: 6, el2: 0, lean: 44 }], [0.82, { az: -70, el: -40, az2: 70, el2: -40, lean: 30, hy: 0.68, feet: 'lungeR' }]]);
const H1 = k([ // dash cut, body flat to the ground
  [0.2, { az: 96, el: -10, ext: 0.44, wz: 20, we: 0, az2: 100, el2: 10, ext2: 0.4, wz2: 20, lean: 34, hy: 0.58, yaw: 16, feet: 'deepL' }],
  [0.35, { az: 104, el: -10, az2: 110, lean: 40, hy: 0.54 }],
  [0.49, { az: -20, el: -4, ext: 0.54, wz: -10, az2: 10, el2: 0, ext2: 0.5, wz2: -10, lean: 36, hy: 0.6, feet: 'deepR' }],
  [0.62, { az: -100, el: 6, wz: -20, az2: -40, el2: 8, side: -8 }], [0.8, { feet: 'lungeR' }]]);
const H2 = k([ // the X: two crossing diagonals
  [0.2, { az: -70, el: 74, ext: 0.48, wz: 0, we: 14, az2: 70, el2: 74, ext2: 0.48, wz2: 0, we2: 14, lean: -14, hy: 0.86, feet: 'together' }],
  [0.35, { az: -74, el: 80, az2: 74, el2: 80, lean: -18, hy: 0.9 }],
  [0.49, { az: 20, el: -20, ext: 0.54, we: 0, az2: -20, el2: -20, ext2: 0.54, we2: 0, lean: 32, hy: 0.64, feet: 'deepL' }],
  [0.62, { az: 80, el: -50, ext: 0.42, az2: -80, el2: -50, ext2: 0.42, lean: 38 }], [0.82, { feet: 'lungeL', lean: 26 }]]);
const AIR = { hy: 0.98, lean: 14, feet: 'tuck' };
// Elevator: a corkscrew uppercut that takes her up
const E1 = k([
  [0.2, { az: 20, el: -70, ext: 0.44, wz: 0, we: 20, az2: -10, el2: -70, ext2: 0.44, wz2: 0, we2: 20, lean: 40, hy: 0.5, turn: -40, feet: 'wide' }],
  [0.35, { az: 20, el: -60, az2: -10, el2: -60, lean: 34, hy: 0.54, turn: -30 }],
  [0.5, { az: 0, el: 50, ext: 0.54, we: 10, az2: 0, el2: 40, ext2: 0.52, we2: 10, lean: -6, hy: 1.0, turn: 180, feet: 'hang' }],
  [0.66, { az: -10, el: 90, az2: 10, el2: 90, hy: 1.12, lean: -14, turn: 360, feet: 'hang' }]], { end: { ...AIR, turn: 360 } });
const A1 = k([[0.2, { az: -90, el: 40, ext: 0.44, lean: 0, feet: 'hang' }], [0.48, { az: 14, el: -10, ext: 0.54, we: 0, lean: 26, turn: 20, feet: 'split' }], [0.66, { az: 70, el: -40 }], [0.85, { turn: 0 }]], { from: AIR, end: AIR });
const A2 = k([[0.2, { az2: 96, el2: -30, ext2: 0.44, turn: 20, feet: 'split' }], [0.48, { az2: -14, el2: 20, ext2: 0.54, we2: 0, lean: 8, turn: -30, feet: 'tuck' }], [0.66, { az2: -70, el2: 50 }], [0.85, { turn: 0 }]], { from: AIR, end: AIR });
const A3 = k([ // drill: spinning head first
  [0.2, { az: -80, el: 20, az2: 80, el2: 20, lean: 20, turn: -20, feet: 'tuck' }],
  [0.4, { az: -90, el: 0, ext: 0.5, we: 0, az2: 90, el2: 0, ext2: 0.5, we2: 0, flip: 50, turn: 200, feet: 'hang' }],
  [0.56, { flip: 60, turn: 640 }], [0.7, { flip: 30, turn: 1000, feet: 'split' }], [0.84, { flip: 0, turn: 1080, feet: 'tuck' }]], { from: AIR, end: AIR });
const AS = k([
  [0.2, { az: -30, el: 100, ext: 0.5, we: -30, az2: 30, el2: 100, ext2: 0.5, we2: -30, hy: 1.12, lean: -16, feet: 'ball' }],
  [0.35, { flip: 0, hy: 1.2, feet: 'ball' }],
  [0.5, { az: -8, el: -30, ext: 0.54, we: -30, az2: 8, el2: -30, ext2: 0.54, we2: -30, hy: 0.9, lean: 46, feet: 'split' }], [0.76, { hy: 0.94, lean: 30, feet: 'tuck' }]], { from: AIR, end: AIR });
const SW = k([[0.18, { turn: -60, az: 60, el: 0, az2: 70, el2: 10, hy: 0.7, feet: 'crossL' }], [0.36, { turn: -240, az: -40, az2: 80, feet: 'crossR' }],
  [0.5, { turn: -350, az: 10, el: 0, ext: 0.54, we: 0, az2: -10, el2: 8, ext2: 0.52, we2: 0, lean: 26, hy: 0.68, feet: 'lungeR' }], [0.7, { turn: -360, az: 60, az2: -40 }]]);

// Tall Order: she runs up a big enemy, three quick stabs each one higher, her feet climbing its front; then she pushes off.
const CLIMB = (y) => [[0.12, y, 0.92], [-0.12, y * 0.7, 0.8]];
const R1 = k([
  [0.2, { az: -100, el: 30, ext: 0.4, wz: -20, we: 10, az2: 60, el2: 10, ext2: 0.4, lean: 22, hy: 0.84, feet: 'deepL' }],
  [0.36, { az: 4, el: 4, ext: 0.56, wz: 6, we: 0, az2: 20, el2: 26, ext2: 0.4, lean: 30, hy: 0.9, feet: CLIMB(0.2) }],
  [0.39, { ext: 0.38, lean: 26, feet: CLIMB(0.3) }],
  [0.42, { az: 0, el: 40, ext: 0.56, lean: 34, hy: 1.02, feet: CLIMB(0.55) }],
  [0.45, { ext: 0.38, lean: 30, feet: CLIMB(0.65) }],
  [0.48, { az: -2, el: 70, ext: 0.56, lean: 36, hy: 1.18, feet: CLIMB(0.9) }],
  [0.52, { ext: 0.4, lean: 30, hy: 1.22, feet: CLIMB(1.0) }],
  [0.66, { az: 30, el: 60, ext: 0.4, lean: 6, hy: 1.25, feet: [[0.15, 1.1, 0.5], [-0.15, 0.95, 0.2]] }]], { end: AIR });
// Cutting In Line: down on both knees with her head back, both blades out to the sides, then up behind it in a spin.
const S1 = k([
  [0.1, { az: -30, el: 60, ext: 0.44, az2: 30, el2: 60, ext2: 0.44, lean: 10, hy: 0.9, feet: 'ready' }],
  [0.15, { az: 0, el: -30, ext: 0.4, az2: 0, el2: -30, ext2: 0.4, lean: -40, hy: 0.36, head: -20, feet: 'kneelR' }],
  [0.25, { az: -100, el: -6, ext: 0.56, az2: 100, el2: -6, ext2: 0.56, lean: -40, hy: 0.42, head: -20, feet: 'kneelR' }],
  [0.35, { az: -100, el: 0, ext: 0.56, az2: 100, el2: 0, ext2: 0.56, lean: -30, hy: 0.5, head: -20, feet: 'kneelR' }],
  [0.5, { turn: 180, az: -40, el: 0, ext: 0.5, az2: 40, el2: 0, ext2: 0.5, lean: 6, hy: 0.84, head: 0, feet: 'lungeL' }],
  [0.7, { turn: 360, az: -22, el: -20, az2: 22, el2: -20, lean: 14, hy: 0.84, feet: 'ready' }],
  [0.86, { turn: 360, lean: 6 }]]);
// Hitchhiker: both legs round the enemy, sitting on it, six quick stabs right and left, then a push off.
const Y1 = k([
  [0.2, { az: -60, el: 40, ext: 0.4, az2: 60, el2: 40, ext2: 0.4, lean: -10, hy: 0.98, feet: 'tuck' }],
  [0.3, { lean: 8, hy: 0.84, feet: [[0.28, 0.75, 0.5], [-0.28, 0.75, 0.5]] }],
  stab(0.35, true, 0), stab(0.38, false, 10), stab(0.41, true, -10), stab(0.44, false, 6), stab(0.47, true, 4), stab(0.5, false, -4),
  [0.6, { lean: -20, hy: 0.9, hz: -0.3, feet: 'kickR' }],
  [0.8, { hy: 0.98, lean: 14, feet: 'tuck' }]], { from: AIR, end: AIR });

export const DUAL_KNIFE_CLIPS = { dualKnife_R1: R1, dualKnife_S1: S1, dualKnife_Y1: Y1, dualKnife_L1: L1, dualKnife_L2: L2, dualKnife_L3: L3, dualKnife_L4: L4, dualKnife_L5: L5, dualKnife_L6: L6, dualKnife_X1: X1, dualKnife_X2: X2,
  dualKnife_X3: X3, dualKnife_Q1: Q1, dualKnife_X4: X4, dualKnife_X5: X5, dualKnife_Z1: Z1, dualKnife_H1: H1, dualKnife_H2: H2, dualKnife_E1: E1, dualKnife_A1: A1, dualKnife_A2: A2, dualKnife_A3: A3,
  dualKnife_AS: AS, dualKnife_SW: SW };
