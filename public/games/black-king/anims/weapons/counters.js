// counters.js: the answer to a blocked blow, one for each weapon (move CO). Each starts from the guard and is over quickly:
// the blow is nothing to her, so neither is the reply.
import { choreo, curve } from '../choreo.js';
import { KITS } from './kits.js';
const BAT = { mode: 'two', len: 0.95, edge: 'up', lag: 0.03, guard: { ...KITS.rpg.guard, az: -40, el: 10, ext: 0.36, wz: -30, we: 40, grip: 0.24 } };
const SLAP = { ...KITS.bow, edge: 'cut', follow: 0.5 };
const c = (kit, keys, opts = {}) => choreo(kit, 1, keys, opts);

// Whip: she lets the blow go past, turns under it, and cracks the tip in its face from a hand's breadth away.
const whip = c(KITS.whip, [
  [0.14, { az: 60, el: 20, ext: 0.4, wz: 40, turn: -70, lean: 26, hy: 0.64, side: -12, feet: 'crossL', az2: 90, el2: -10 }],
  [0.3, { az: -80, el: 50, ext: 0.48, wz: -30, we: 20, turn: -230, lean: 10, hy: 0.76, feet: 'crossR' }],
  [0.42, { az: 4, el: 24, ext: 0.57, wz: 0, we: 0, turn: -350, lean: -4, side: 8, hy: 0.88, feet: 'lungeR', az2: 130, el2: 20 }],
  [0.6, { az: 70, el: 60, ext: 0.5, turn: -366, lean: -14 }], [0.8, { az: 20, el: -10, turn: -360, side: 6, lean: 0, hy: 0.88, feet: 'readyR', az2: 60, el2: -50 }]],
{ tip: [[0.1, 100, 1.2, 1.4], [0.28, -120, 2.4, 2.4], [0.38, -40, 2, 3.8], [0.45, 0, 1.6, 4.4], [0.6, 60, 2.6, 2.8], [0.8, 80, 0.4, 2]] });
// Polearm: the blade goes into the floor beside it, she swings up on the shaft, and both boots go into its chest.
const polearm = c(KITS.polearm, [
  [0.12, { az: 26, el: -8, ext: 0.48, wz: 6, we: -18, lean: 20, hy: 0.78, yaw: 0, feet: 'lungeL' }],
  [0.27, { az: 30, el: 6, ext: 0.46, wz: 4, we: -38, lean: -14, hy: 1.06, feet: 'ball' }],
  [0.42, { az: 32, el: 24, ext: 0.42, wz: 2, we: -58, lean: -54, hy: 1.14, head: 34, feet: 'dropkick' }], [0.52, { lean: -52, hy: 1.12, feet: 'dropkick' }],
  [0.68, { az: 40, el: 4, ext: 0.42, wz: 20, we: -24, lean: 22, hy: 0.7, head: 0, feet: 'wide' }], [0.84, { az: 0, el: -20, wz: 40, we: 10, hy: 0.8 }]]);
// Knives: a pirouette past it, arms wide, both blades across its back, and a small bow.
const dualKnife = c(KITS.dualKnife, [
  [0.16, { az: -100, el: 20, ext: 0.54, wz: 0, we: 0, az2: 100, el2: 20, ext2: 0.54, wz2: 0, we2: 0, turn: 160, lean: -4, hy: 0.92, feet: 'crossL' }],
  [0.32, { turn: 420, el: 30, el2: 10, hy: 0.94, feet: 'crossR' }],
  [0.42, { az: 10, el: 6, ext: 0.54, az2: -10, el2: -6, ext2: 0.54, turn: 700, lean: 24, hy: 0.7, feet: 'lungeR' }],
  [0.54, { az: 90, el: -10, az2: -90, el2: 20, turn: 724, lean: 14 }], [0.72, { az: -100, el: -6, az2: 100, el2: -6, turn: 720, lean: 44, head: 10, hy: 0.84, feet: 'together' }], [0.86, { lean: 30 }]]);
// RPG: a full golf swing with the tube, held at the top to watch where it goes.
const rpg = c(BAT, [
  [0.18, { az: -124, el: 40, ext: 0.48, wz: -40, we: 30, lean: 16, yaw: -44, hx: -0.1, hy: 0.8, feet: [[0.4, 0.2, 0.08], [-0.4, 0.07, -0.08]] }],
  [0.42, { az: -4, el: -58, ext: 0.5, wz: 0, we: 20, lean: 36, yaw: -10, hx: 0.04, hy: 0.76, feet: 'wide' }],
  [0.56, { az: 112, el: 52, ext: 0.48, wz: 40, we: 30, lean: -12, yaw: 44, hx: 0.12, hy: 0.92, feet: [[0.4, 0.07, 0.08], [-0.24, 0.2, 0.08]] }],
  [0.84, { az: 106, el: 56, lean: -14, head: -14, headYaw: -30 }]]);
// Bow: she fences. The lower limb is the point: salute, three quick pokes, and a slap across the face to finish.
const EPEE = { we2: 72, wz2: 0, cant2: 90 };
const poke = (t, el) => [[t, { ...EPEE, az2: 0, el2: el, ext2: 0.6, lean: 18, feet: 'deepL', hy: 0.66 }], [t + 0.05, { ...EPEE, ext2: 0.42, lean: 6, hy: 0.76, feet: 'lungeL' }]];
const bow = c(SLAP, [
  [0.12, { ...EPEE, az2: 6, el2: 34, ext2: 0.34, az: -130, el: 50, ext: 0.42, yaw: -50, lean: -4, hy: 0.88, feet: 'ready' }],
  [0.24, { ...EPEE, az2: 0, el2: 6, ext2: 0.4, lean: 2, hy: 0.78, feet: 'lungeL' }], ...poke(0.34, 0), ...poke(0.43, 10), ...poke(0.52, 24),
  [0.62, { ...EPEE, az2: -50, el2: 24, wz2: -20, ext2: 0.5, yaw: -40 }], [0.72, { ...EPEE, az2: 60, el2: 26, wz2: 40, ext2: 0.58, yaw: 0, lean: 4, hy: 0.84, feet: 'square' }], [0.86, { az2: 40, el2: -10, wz2: 0, we2: 40, cant2: 40 }]]);
// Ball and chain: no swing at all. The ball in both hands, up under its chin, with her legs behind it.
const heave = [[0, 0, 1, 0.75], [0.14, 0, 0.62, 0.5], [0.28, 0, 0.55, 0.55], [0.42, 0, 1.62, 1.15], [0.5, 0, 2.5, 1.35], [0.62, 0, 3.0, 1.2], [0.78, 0, 1.3, 1.1], [0.88, 0, 0.31, 1.2], [1, 0, 0.31, 1.2]];
const ballPath = () => { const f = [1, 2, 3].map((i) => curve(heave.map((p) => [p[0], p[i]]))); return Array.from({ length: 41 }, (_, i) => ({ t: i / 40, ball: f.map((g) => g(i / 40)) })); };
const ballAndChain = c(KITS.ballAndChain, [
  [0.16, { az: 0, el: -50, ext: 0.42, wz: 0, we: 0, lean: 34, side: 0, yaw: 0, hy: 0.56, feet: 'wide' }], [0.28, { hy: 0.54, lean: 36 }],
  [0.42, { az: 0, el: 34, ext: 0.5, lean: -8, hy: 0.98, head: -10, feet: 'square' }], [0.54, { el: 80, ext: 0.54, lean: -24, hy: 1.02, head: -24, feet: 'together' }],
  [0.74, { el: 20, lean: 0, hy: 0.84, head: 0 }], [0.88, { el: -20, lean: 16, side: 6, hy: 0.76, feet: 'wide' }]], { balls: ballPath() });
// Axe: the beard hooks its knee and takes the leg away; it is still falling when the flat of the head meets it.
const axe = c(KITS.axe, [
  [0.14, { az: -96, el: -46, ext: 0.44, wz: -20, we: 0, lean: 34, hy: 0.6, side: -6, feet: 'lungeL' }],
  [0.27, { az: 40, el: -50, ext: 0.52, wz: 10, lean: 36, hy: 0.58 }], [0.36, { az: 40, el: 50, ext: 0.48, wz: 10, we: 40, lean: -10, hy: 0.94, feet: 'hang' }],
  [0.48, { az: 0, el: -46, ext: 0.54, wz: 0, we: 6, lean: 40, hy: 0.6, feet: 'deepL' }], [0.62, { el: -44, lean: 38 }], [0.84, { az: -30, el: -20, lean: 12, hy: 0.8, feet: 'wide' }]]);

export const COUNTER_CLIPS = { whip_CO: whip, polearm_CO: polearm, dualKnife_CO: dualKnife, rpg_CO: rpg, bow_CO: bow, ballAndChain_CO: ballAndChain, axe_CO: axe };
