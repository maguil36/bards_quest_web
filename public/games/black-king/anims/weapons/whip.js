// whip.js: every whip clip. The handle's path is choreographed; `tip` is where the end of the rope goes (azimuth, height,
// radius), one beat behind the hand, so the lash uncurls.
import { choreo } from '../choreo.js';
import { KITS } from './kits.js';
const K = KITS.whip;
const w = (keys, tip, opts = {}) => choreo(K, 1, keys, { tip, ...opts });

// Side lash, right to left. The hip opens, the elbow leads, the wrist snaps.
const L1 = w([
  [0.2, { az: -118, el: 28, ext: 0.44, wz: -30, we: 24, yaw: -8, lean: -4, hy: 0.84, feet: 'readyR' }],
  [0.33, { az: -98, el: 26, ext: 0.42, wz: -46 }],
  [0.46, { az: 4, el: 4, ext: 0.53, wz: -22, we: 4, lean: 13, hy: 0.79, feet: 'lungeR' }],
  [0.56, { az: 68, el: -12, ext: 0.48, wz: 16, we: -12, lean: 14, yaw: 6 }],
  [0.74, { az: 74, el: -22, ext: 0.4, feet: 'lungeR' }]],
[[0.22, -160, 1.3, 1.6], [0.36, -110, 1.7, 3], [0.46, -34, 1.2, 4.6], [0.5, 0, 1, 5], [0.6, 60, 0.6, 3.8], [0.7, 82, 0.2, 2.6]]);
// Backhand, low to high.
const L2 = w([
  [0.18, { az: 104, el: -30, ext: 0.42, wz: 34, we: -20, yaw: 10, lean: 12, hy: 0.76, feet: 'lungeR' }],
  [0.33, { az: 90, el: -26, wz: 44 }],
  [0.46, { az: -12, el: 8, ext: 0.54, wz: 20, we: 8, lean: 2, hy: 0.86, feet: 'lungeR' }],
  [0.57, { az: -86, el: 42, ext: 0.5, wz: -18, we: 20, lean: -8, side: -8 }],
  [0.76, { az: -92, el: 34, ext: 0.42, feet: 'readyR' }]],
[[0.22, 140, 0.3, 1.8], [0.36, 100, 0.4, 3], [0.46, 32, 0.9, 4.6], [0.5, 0, 1.1, 5], [0.6, -60, 2, 3.8], [0.7, -95, 2.2, 2.4]], { from: { az: 66, el: -24, feet: 'lungeR' } });
// Overhead loop, then a forward crack with a full step.
const L3 = w([
  [0.12, { az: -140, el: 60, ext: 0.42, wz: 0, we: 20, lean: -6, side: -8, hy: 0.88 }],
  [0.24, { az: -300, el: 72, ext: 0.44, we: 10 }],
  [0.35, { az: -388, el: 62, ext: 0.46, we: 20, lean: -8, hy: 0.88, feet: 'ready' }],
  [0.48, { az: -358, el: -4, ext: 0.55, we: -8, lean: 22, hy: 0.76, feet: 'lungeL' }],
  [0.6, { az: -346, el: -40, ext: 0.48, we: -20, lean: 26 }],
  [0.8, { az: -372, el: -44, lean: 14, feet: 'lungeL' }]],
[[0.08, -140, 2.3, 2], [0.2, -270, 2.8, 2.4], [0.34, -420, 2.9, 2.8], [0.44, -372, 2.2, 4.4], [0.5, -360, 0.9, 5], [0.62, -352, 0.15, 4]], { from: { az: -92, el: 34 }, end: { az: -408 } });
// Finisher: spin on the heel and crack with the whole body behind it.
const L4 = w([
  [0.14, { az: -60, el: -10, ext: 0.36, lean: 16, hy: 0.7, turn: -30, feet: 'together' }],
  [0.3, { az: -124, el: 44, ext: 0.48, wz: -20, we: 20, lean: -10, hy: 0.88, turn: 210, feet: 'crossR' }],
  [0.4, { az: -84, el: 34, ext: 0.48, wz: -40, lean: -6, turn: 320 }],
  [0.49, { az: 12, el: -4, ext: 0.56, wz: -8, we: 0, lean: 26, hy: 0.7, turn: 360, feet: 'deepR' }],
  [0.6, { az: 62, el: -28, ext: 0.5, lean: 30, hy: 0.68 }],
  [0.78, { az: 58, el: -34, ext: 0.44, lean: 24, hy: 0.72, feet: 'deepR' }]],
[[0.14, -120, 0.4, 1.8], [0.3, -170, 1.9, 3.4], [0.42, -110, 1.8, 5], [0.5, 0, 1, 6], [0.6, 48, 0.5, 4.6], [0.72, 60, 0.1, 3]]);
// Metronome 2: a hard vertical snap on the beat, up on the toes and down through the floor.
const B1 = w([
  [0.18, { az: -30, el: 100, ext: 0.5, we: 50, lean: -14, hy: 0.93, side: -5, feet: 'together' }],
  [0.35, { az: -24, el: 104, ext: 0.52, we: 60, lean: -18, hy: 0.95 }],
  [0.48, { az: 0, el: -6, ext: 0.56, we: -14, lean: 30, hy: 0.7, feet: 'deepL' }],
  [0.58, { az: 8, el: -46, ext: 0.5, we: -20, lean: 38, hy: 0.66 }],
  [0.76, { az: 0, el: -40, lean: 28, feet: 'deepL' }]],
[[0.16, 180, 1.8, 2], [0.36, 176, 3.2, 3.2], [0.44, 178, 5.4, 0.8], [0.445, 1, 5.4, 0.8], [0.5, 0, 1, 5.5], [0.56, 0, 0.05, 5.3], [0.7, 0, 0.05, 3.8]]);
// Metronome 3: a leaping backflip crack, the whip comes up from below.
const B2 = w([
  [0.16, { az: -20, el: -60, ext: 0.44, lean: 34, hy: 0.6, feet: 'wide' }],
  [0.33, { az: -12, el: -50, ext: 0.48, lean: 30, hy: 0.62 }],
  [0.42, { az: 0, el: 6, ext: 0.56, we: 10, lean: -4, hy: 1.0, feet: 'hang' }],
  [0.5, { az: 0, el: 70, ext: 0.56, we: 20, lean: -20, hy: 1.35, flip: -40, feet: 'tuck' }],
  [0.68, { az: -10, el: 60, ext: 0.4, lean: 6, hy: 1.5, flip: -230, feet: 'ball' }],
  [0.84, { az: -30, el: 0, lean: 26, hy: 0.7, flip: -360, feet: 'wide' }]],
[[0.12, -20, 0.1, 2.6], [0.36, 0, 0.1, 4.4], [0.45, 0, 0.4, 6.2], [0.5, 0, 1.4, 6.5], [0.58, 0, 4.4, 4], [0.7, 180, 3, 1.5]]);
// Pull: thrown straight out, then hauled back with both hands, leaning away.
const pull = (deep) => w([
  [0.2, { az: -80, el: 14, ext: 0.4, wz: 40, lean: -8, yaw: -10, hy: 0.84 }],
  [0.35, { az: -66, el: 18, ext: 0.42, lean: -10 }],
  [0.46, { az: 0, el: 2, ext: 0.58, lean: 24, hy: 0.76, feet: 'lungeR', az2: 40, el2: -20 }],
  [0.53, { az: 0, el: 0, ext: 0.57, lean: 22, az2: 6, el2: -6, ext2: 0.5 }],
  [0.66, { az: -76, el: -20, ext: 0.36, wz: 70, lean: deep ? -38 : -30, hy: deep ? 0.62 : 0.68, hz: -0.34, feet: 'lungeR', az2: -30, el2: -22, ext2: 0.34 }],
  [0.82, { az: -72, el: -24, lean: -14, hz: -0.2, az2: -10, el2: -26 }]],
[[0.3, -120, 1.2, 1.6], [0.44, 0, 1.2, deep ? 7.2 : 6.2], [0.5, 0, 1.1, deep ? 8 : 7], [0.56, 0, 1.1, deep ? 7.6 : 6.6], [0.68, 0, 1, 1.9], [0.8, -10, 0.7, 1.4]]);
// Hogtie: three quick wrist circles down low, then a yank that takes its legs.
const T1 = w([
  [0.1, { az: -10, el: 20, ext: 0.5, lean: 6 }], [0.18, { az: 30, el: -10, ext: 0.5 }], [0.25, { az: -20, el: -36, ext: 0.5, lean: 18, hy: 0.7 }],
  [0.32, { az: -40, el: 0, ext: 0.48 }], [0.4, { az: 20, el: 6, ext: 0.52, hy: 0.66, lean: 26, feet: 'lungeL' }], [0.48, { az: 4, el: -44, ext: 0.56, lean: 34, hy: 0.6 }],
  [0.6, { az: -96, el: 30, ext: 0.46, wz: 60, lean: -20, side: -10, hy: 0.82, feet: 'lungeL' }], [0.8, { az: -90, el: 22, lean: -12 }]],
[[0.08, 30, 1.6, 3.4], [0.18, -26, 0.5, 3.8], [0.28, 26, 0.3, 4.2], [0.38, -18, 0.3, 4.6], [0.5, 0, 0.2, 5], [0.58, -8, 0.4, 3.8], [0.68, -60, 1.4, 2.4]]);
// Carousel: round and round over her head by the ankle, she leaning out against it, then down over the front knee.
const round = [[0.35, 0, 0.5, 3], [0.368, 40, 0.8, 3], [0.425, 380, 0.9, 2.8], [0.479, 660, 2.6, 2.8], [0.5, 720, 0.3, 3]];   // = the path of W1 in data/weapons/whip.js
const W1 = w([
  [0.12, { az: -30, el: -30, ext: 0.4, wz: 0, we: 0, lean: 6, hy: 0.7, yaw: 0, feet: 'lungeL' }], [0.25, { az: 10, el: -20, ext: 0.56, lean: 22, feet: 'lungeR' }], [0.35, { az: -30, el: 10, ext: 0.4, lean: -14, hy: 0.76, feet: 'deepR' }],
  [0.375, { az: 20, el: 52, ext: 0.52, lean: 0, hy: 0.8, side: -8, feet: 'wide' }], [0.397, { az: 180, el: 60, side: 8, hx: 0.08 }], [0.42, { az: 360, el: 66, side: -8, hx: -0.08, hy: 0.84 }], [0.442, { az: 480, el: 78, side: 8, hx: 0.08, turn: 0, feet: 'square' }], [0.464, { az: 600, side: -8, hx: -0.08, hy: 0.94 }],
  [0.482, { az: 690, el: 88, side: 0, hx: 0, lean: -22, hy: 0.98, feet: 'square' }], [0.504, { az: 720, el: -34, ext: 0.55, lean: 46, hy: 0.6, feet: 'deepL' }], [0.64, { lean: 42, hy: 0.62 }], [0.8, { az: 690, el: -30, ext: 0.4, lean: 4, hy: 0.84, feet: 'square' }]],
[[0.1, -40, 0.4, 2], [0.27, 0, 0.3, 6], ...round, [0.62, 720, 0.2, 2.8], [0.76, 700, 0.1, 2.2]], { samples: 150, lag: 0.004, end: { az: 672 } });
// Yo-yo 2: hoist it over her head, bending right back.
const H2 = w([
  [0.2, { az: -14, el: -40, ext: 0.5, lean: 30, hy: 0.64, az2: 14, el2: -40, ext2: 0.5, feet: 'lungeR' }],
  [0.36, { az: -6, el: -20, ext: 0.52, lean: 20, hy: 0.7, az2: 8, el2: -20, ext2: 0.5 }],
  [0.5, { az: -4, el: 82, ext: 0.56, we: 20, lean: -22, hy: 0.93, az2: 6, el2: 80, ext2: 0.54, feet: 'together' }],
  [0.66, { az: 0, el: 104, ext: 0.54, we: 40, lean: -34, hy: 0.86, az2: 6, el2: 104, ext2: 0.52, feet: 'lungeR' }],
  [0.85, { az: -10, el: 96, lean: -26, az2: 10, el2: 90 }]],
[[0.12, 0, 0.7, 2], [0.36, 0, 1, 2.6], [0.5, 0, 3, 4], [0.62, 0, 5.2, 1.4], [0.8, 180, 5, 1]]);
// Yo-yo 3: and down, with a jump so her whole weight goes with it.
const H3 = w([
  [0.16, { az: -4, el: 104, ext: 0.54, we: 50, lean: -30, hy: 0.98, az2: 6, el2: 104, ext2: 0.52, feet: 'hang' }],
  [0.34, { az: -2, el: 104, ext: 0.56, we: 50, lean: -34, hy: 1.28, az2: 4, el2: 104, ext2: 0.54, feet: 'tuck' }],
  [0.49, { az: 0, el: -50, ext: 0.56, we: -20, lean: 46, hy: 0.56, az2: 4, el2: -50, ext2: 0.54, feet: 'deepR' }],
  [0.7, { az: 0, el: -56, ext: 0.52, lean: 48, hy: 0.54, az2: 8, el2: -52, ext2: 0.5, feet: 'deepR' }]],
[[0.05, 180, 5, 1.2], [0.3, 178, 5.4, 1.6], [0.4, 180, 6, 0.5], [0.405, 0, 6, 0.5], [0.5, 0, 0.1, 6], [0.72, 0, 0.05, 4.6]], { from: { az: -10, el: 96, lean: -26 } });
// Discard: a front kick, whip arm flung back for balance.
const K1 = w([
  [0.2, { az: -90, el: 0, ext: 0.4, lean: -6, hy: 0.84, feet: [[0.1, 0.07, -0.1], [-0.1, 0.5, 0.3]] }],
  [0.35, { az: -110, el: 10, lean: -12, feet: [[0.1, 0.07, -0.1], [-0.08, 0.85, 0.22]] }],
  [0.47, { az: -130, el: 24, ext: 0.5, lean: -30, hy: 0.88, feet: 'kickR', az2: 100, el2: 10 }],
  [0.58, { az: -126, el: 20, lean: -28, feet: 'kickR' }],
  [0.74, { az: -70, el: -10, lean: 10, hy: 0.78, feet: 'lungeR' }]],
[[0.2, -150, 0.6, 1.6], [0.5, -165, 1.2, 2.4], [0.8, -120, 0.3, 1.8]]);
// Launcher: a deep crouch, then the lash rips up through her.
const LA = w([
  [0.2, { az: -100, el: -62, ext: 0.44, lean: 34, hy: 0.58, yaw: -10, feet: 'wide' }],
  [0.35, { az: -70, el: -60, lean: 32, hy: 0.58 }],
  [0.48, { az: 10, el: 40, ext: 0.56, we: 10, lean: -10, hy: 0.95, feet: 'lungeR' }],
  [0.6, { az: 26, el: 92, ext: 0.56, we: 20, lean: -22, hy: 0.98 }],
  [0.78, { az: 10, el: 84, lean: -12, feet: 'readyR' }]],
[[0.2, -110, 0.1, 2.4], [0.38, -40, 0.1, 4.2], [0.46, -6, 0.6, 4.9], [0.5, 0, 1.4, 5], [0.6, 10, 4.2, 2.6], [0.72, 60, 4.4, 1.4]]);
const AIR = { hy: 0.98, feet: 'tuck' };
const A1 = w([
  [0.2, { az: -120, el: 40, ext: 0.46, lean: -10, side: -12, hy: 1, feet: 'hang' }],
  [0.46, { az: 6, el: 0, ext: 0.54, lean: 16, side: 10, feet: 'split', turn: 20 }],
  [0.62, { az: 80, el: -20, ext: 0.48, lean: 14, side: 8, turn: 30 }], [0.85, { turn: 10, feet: 'tuck' }]],
[[0.2, -150, 2.4, 2.4], [0.4, -70, 1.6, 4.2], [0.5, 0, 0.9, 5], [0.64, 70, 0.4, 3.4]], { from: AIR, end: AIR });
// A flat aerial spin, body laid out sideways.
const A2 = w([
  [0.2, { az: 80, el: 0, ext: 0.44, lean: 10, turn: 40, roll: 14, feet: 'tuck' }],
  [0.42, { az: 20, el: 10, ext: 0.54, turn: -140, roll: 30, feet: 'split' }],
  [0.52, { az: 0, el: 6, ext: 0.55, turn: -350, roll: 26 }], [0.7, { az: -70, el: 10, turn: -400, roll: 6, feet: 'tuck' }], [0.85, { turn: -368 }]],
[[0.16, 120, 1, 2.6], [0.34, 100, 1.2, 4], [0.5, 0, 1, 5], [0.62, -80, 1.2, 3.6]], { from: AIR, end: AIR });
// Slam: somersault, the whip wheels over the top and hammers down.
const AS = w([
  [0.14, { az: -10, el: 90, ext: 0.5, hy: 1.1, lean: -10, feet: 'ball' }],
  [0.36, { az: 0, el: 100, ext: 0.54, hy: 1.2, flip: 250, lean: 10, feet: 'ball' }],
  [0.5, { az: 0, el: -46, ext: 0.56, hy: 0.8, flip: 360, lean: 40, feet: 'deepR' }],
  [0.74, { az: 0, el: -50, hy: 0.6, lean: 40, feet: 'deepR' }]],
[[0.1, 180, 3, 2], [0.3, 180, 4.6, 2.4], [0.4, 180, 5.4, 0.6], [0.405, 0, 5.4, 0.6], [0.5, 0, 0.2, 6], [0.7, 0, 0.05, 4.4]], { from: AIR });
// Sticky Fingers: a flick that wraps its wrist, a small tug to be sure, then she rips the thing out and over her shoulder,
// and holds out the empty hand: thank you.
const D1 = w([
  [0.16, { az: -70, el: 30, ext: 0.42, wz: 30, lean: -6, hy: 0.84, side: -4, feet: 'readyR' }],
  [0.36, { az: 2, el: 10, ext: 0.57, wz: 0, we: 0, lean: 18, hy: 0.76, feet: 'lungeR', az2: 50, el2: -30 }],
  [0.44, { az: -14, el: 12, ext: 0.5, lean: 8 }], [0.48, { az: -4, el: 8, ext: 0.55, lean: 14 }],
  [0.6, { az: -110, el: 74, ext: 0.5, wz: 30, we: 30, lean: -26, side: -8, hy: 0.8, hz: -0.16, feet: 'lungeR', az2: 30, el2: 10, ext2: 0.4 }],
  [0.74, { az: -124, el: 50, ext: 0.4, lean: -12, hy: 0.86, hz: -0.06, feet: 'ready', az2: 10, el2: -8, ext2: 0.5, headYaw: 0 }],
  [0.88, { az: -80, el: -10, lean: 2, side: 6, az2: 12, el2: -4, ext2: 0.52, head: 6 }]],
[[0.14, -130, 1.6, 1.8], [0.3, -40, 1.6, 4.4], [0.38, 0, 1.15, 6], [0.5, 0, 1.1, 5.8], [0.58, -30, 2.6, 3], [0.68, -150, 2.6, 2.6], [0.82, -140, 0.4, 2]]);
// Pickpocket: the same theft in mid-air, both feet kicking off against the pull.
const D2 = w([
  [0.18, { az: -60, el: 34, ext: 0.44, wz: 20, lean: -8, hy: 1, feet: 'hang' }],
  [0.38, { az: 0, el: 6, ext: 0.57, wz: 0, we: 0, lean: 26, hy: 1, feet: 'tuck' }],
  [0.5, { az: -8, el: 4, ext: 0.54, lean: 10, feet: [[0.12, 0.62, 0.42], [-0.12, 0.62, 0.42]] }],
  [0.62, { az: -120, el: 60, ext: 0.5, wz: 30, we: 20, lean: -40, side: -8, az2: 70, el2: 20, ext2: 0.5, feet: [[0.14, 0.5, 0.62], [-0.14, 0.42, 0.6]] }],
  [0.84, { az: -90, el: 0, lean: -14, feet: 'tuck' }]],
[[0.14, -120, 2, 1.8], [0.3, -30, 1.6, 4.6], [0.4, 0, 1, 6], [0.5, 0, 1, 5.8], [0.6, -30, 2.6, 3], [0.74, -150, 2.4, 2.4]], { from: AIR, end: AIR });
// Road Rash: the rope goes over her shoulder and she leans into it like a mule, off already.
const G1 = w([
  [0.2, { az: -30, el: -20, ext: 0.5, lean: 20, hy: 0.7, feet: 'lungeR', az2: 10, el2: -20, ext2: 0.5 }],
  [0.4, { az: -70, el: 40, ext: 0.4, wz: 60, we: 30, turn: 90, lean: 4, hy: 0.8, feet: 'together', az2: -30, el2: 20, ext2: 0.4 }],
  [0.58, { az: -20, el: 34, ext: 0.26, wz: 150, we: 30, turn: 180, lean: 34, hy: 0.7, az2: 4, el2: 20, ext2: 0.3, feet: 'deepL' }],
  [0.78, { turn: 270, lean: 14, az: -60, el: 0, ext: 0.4, wz: 60, feet: 'together', az2: 50, el2: -40 }], [0.94, { turn: 360, lean: 4, feet: 'readyR' }]],
[[0.02, 0, 0.6, 6], [0.98, 0, 0.6, 6]]);
// Fetch: hammer throw. Two hands, right back on her heels, once round, and gone.
const HEAVE = (air) => [
  [0.12, { az: -30, el: -14, ext: 0.52, turn: -40, lean: -16, az2: 10, el2: -14, ext2: 0.52, hy: air ? 1 : 0.74, feet: air ? 'hang' : 'wide' }],
  [0.24, { az: -10, el: 0, ext: 0.56, turn: 80, lean: -26, az2: 8, el2: 0, ext2: 0.55, feet: air ? 'tuck' : 'crossL' }],
  [0.36, { turn: 210, lean: -28, el: 8, el2: 8, feet: air ? 'split' : 'crossR' }],
  [0.48, { turn: 350, lean: -18, el: 20, el2: 20, feet: air ? 'split' : 'lungeL' }],
  [0.6, { turn: 366, az: 6, el: 34, ext: 0.57, az2: 20, el2: 34, ext2: 0.55, lean: air ? -30 : 22, hy: air ? 1.02 : 0.76, feet: air ? [[0.14, 0.4, 0.5], [-0.14, 0.5, 0.56]] : 'deepL' }],
  [0.82, { turn: 360, az: 30, el: 0, ext: 0.46, az2: 60, el2: -20, ext2: 0.4, lean: air ? -10 : 8, side: 6, head: -8 }]];
const heaveTip = [[0.02, -90, 0.8, 3], [0.5, 0, 1.2, 3.4], [0.56, 0, 1.6, 6.4], [0.7, 14, 1.2, 4.4]];
const G2 = w(HEAVE(false), heaveTip);
const Z2 = w(HEAVE(true), heaveTip, { from: AIR, end: AIR });
// Grapple: she lies back, throws the whole arm at it, and the catch pulls her out straight behind the rope.
const Z1 = w([
  [0.16, { az: -110, el: 60, ext: 0.5, wz: 0, we: 30, lean: -22, side: -10, hy: 1, feet: 'split', az2: 60, el2: 30 }],
  [0.38, { az: 0, el: 6, ext: 0.58, wz: 0, we: 0, lean: 30, side: 0, hy: 1, feet: [[0.1, 0.3, -0.3], [-0.12, 0.5, -0.36]], az2: 120, el2: 10, ext2: 0.5 }],
  [0.6, { az: 0, el: 40, ext: 0.58, lean: 52, head: -30, feet: [[0.1, 0.62, -0.52], [-0.1, 0.5, -0.6]], az2: 150, el2: 0, ext2: 0.52 }],
  [0.84, { az: -10, el: 40, lean: 34, head: -18, feet: [[0.12, 0.42, -0.34], [-0.12, 0.34, -0.4]] }]],
[[0.12, -150, 2.6, 2.4], [0.26, -80, 2.2, 5], [0.38, 0, 1.4, 8], [0.7, 0, 1.4, 7.6], [0.95, 0, 1.2, 5]], { from: AIR, end: AIR });
const SW = w([
  [0.16, { az: 60, el: 60, ext: 0.44, lean: -4, turn: -40, hy: 0.86 }], [0.34, { az: -60, el: 50, ext: 0.5, turn: 150, feet: 'crossL' }],
  [0.48, { az: 0, el: 6, ext: 0.55, turn: 350, lean: 16, hy: 0.78, feet: 'lungeR' }], [0.6, { az: 66, el: -10, turn: 372, lean: 14 }], [0.8, { turn: 360, feet: 'lungeR' }]],
[[0.12, -90, 2, 1.6], [0.32, -200, 2, 4], [0.5, 0, 1, 6], [0.64, 80, 0.7, 4]]);

export const WHIP_CLIPS = { whip_L1: L1, whip_L2: L2, whip_L3: L3, whip_L4: L4, whip_B1: B1, whip_B2: B2, whip_P1: pull(false), whip_H1: pull(true),
  whip_T1: T1, whip_W1: W1, whip_D1: D1, whip_D2: D2, whip_G1: G1, whip_G2: G2, whip_Z1: Z1, whip_Z2: Z2, whip_H2: H2, whip_H3: H3, whip_K1: K1, whip_LA: LA, whip_A1: A1, whip_A2: A2, whip_AS: AS, whip_SW: SW };
