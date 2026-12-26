// rpg.js: every RPG clip. It is far too big for her and she knows it: every shot shoves her somewhere, and without a rocket
// the tube is a bat. `_charge` clips shoulder the tube and hold the aim; the move's own clip is the shot and its kick.
import { choreo } from '../choreo.js';
import { KITS } from './kits.js';
const K = KITS.rpg;
const BAT = { mode: 'two', len: 0.95, edge: 'up', lag: 0.03, guard: { ...K.guard, az: -40, el: 10, ext: 0.36, wz: -30, we: 40, grip: 0.24 } };
const aimed = (up = 0, o = {}) => ({ az: -40, el: 34, ext: 0.34, wz: 40, we: -34 + up, az2: 0, el2: 20 + up * 0.6, ext2: 0.5, yaw: -24, lean: 8, side: 4, hy: 0.78, hx: 0, head: 4 - up * 0.4, headYaw: 6, limp: -10, feet: 'lungeL', ...o });
const raise = (D, from) => choreo(K, 1, [
  [0.22, { az: -60, el: -20, ext: 0.4, wz: 50, we: -10, az2: 10, el2: -10, ext2: 0.46, lean: 14, hy: 0.76 }],
  [0.6, { ...D, hy: (D.hy ?? 0.8) - 0.04 }], [0.8, D], [0.97, D]], { from, end: D, samples: 32 });

const D1 = aimed();
const L1 = choreo(K, 1, [ // the shot kicks the tube up and shoves her back on her heels; she waves the smoke away
  [0.34, D1],
  [0.46, { ...aimed(26), hz: -0.16, lean: -14, yaw: -38, feet: 'lungeL' }],
  [0.58, { ...aimed(46), hz: -0.26, lean: -20, hy: 0.74, feet: 'deepL', az2: 40, el2: 10 }],
  [0.72, { ...aimed(10), hz: -0.08, lean: 2, az2: 70, el2: 40, ext2: 0.44 }],
  [0.8, { az2: 20, el2: 44, ext2: 0.42 }], [0.88, { az2: 74, el2: 36, ext2: 0.44, feet: 'ready' }]], { from: D1 });
const DP = aimed(-6, { az: -50, el: -24, ext: 0.36, wz: 50, we: 24, az2: 6, el2: -10, ext2: 0.46, lean: 22, hy: 0.6, feet: 'deepL', limp: 0 });
const P1 = choreo(K, 1, [ // danger close: from the hip into their belly; the blast throws her into a back flip
  [0.34, DP],
  [0.46, { ...DP, hz: -0.2, lean: -20, we: 60, hy: 0.96, feet: 'hang' }],
  [0.62, { flip: -190, hy: 1.45, lean: 10, feet: 'ball', az: -60, el: 10, we: 20, az2: 80, el2: 10 }],
  [0.76, { flip: -360, hy: 0.86, lean: 24, feet: 'hang' }], [0.82, { hy: 0.62, feet: 'wide' }], [0.9, { hy: 0.74, lean: 10 }]], { from: DP });
// Hold This: off the tube, into its hands, a pat on the cheek, and a hop back with her fingers in her ears.
const B1 = choreo(K, 1, [
  [0.1, { az2: -14, el2: 36, ext2: 0.42, lean: 0, yaw: 6, feet: 'ready' }], [0.18, { az2: -6, el2: 30, ext2: 0.46 }], [0.34, { az2: 4, el2: -2, ext2: 0.58, lean: 18, yaw: -20, hy: 0.76, feet: 'lungeL' }],
  [0.42, { az2: 14, el2: 18, ext2: 0.5, lean: 8 }], [0.46, { az2: -4, el2: 18 }], [0.54, { az2: 40, el2: 30, ext2: 0.4, lean: -8, hy: 0.98, feet: 'ball', yaw: 0 }], [0.66, { az2: 60, el2: 50, ext2: 0.24, az: -60, el: 40, ext: 0.26, lean: 30, hy: 0.6, head: 24, feet: 'together' }],
  [0.88, { az2: 60, el2: 50, ext2: 0.24, lean: 40, hy: 0.54 }]], { empty: 0.16 });
const AIR = { hy: 0.98, feet: 'tuck' };
const DA = aimed(-24, { hy: 1.04, lean: 18, feet: 'split', roll: 20 });
const A1 = choreo(K, 1, [ // the kick spins her like a top
  [0.34, DA], [0.46, { ...aimed(20), hy: 1.1, lean: -20, roll: 10, turn: -40, feet: 'hang' }],
  [0.64, { turn: -400, roll: -16, lean: 0, feet: 'tuck', az2: 90, el2: 10, ext2: 0.5 }], [0.86, { turn: -720, roll: 0 }]], { from: DA, end: AIR });

const H1 = choreo(BAT, 1, [ // swing from the right
  [0.18, { az: -110, el: 16, ext: 0.42, wz: -40, we: 10, lean: -2, hy: 0.8, feet: 'crossL' }],
  [0.35, { az: -124, el: 18, wz: -56, lean: -6, hx: -0.1 }],
  [0.49, { az: 10, el: 0, ext: 0.5, wz: 10, we: 0, lean: 14, hy: 0.74, hx: 0.04, feet: 'lungeL' }],
  [0.64, { az: 92, el: -6, wz: 40, lean: 10 }]]);
const H2 = choreo(BAT, 1, [ // up and over, down on their head: a hollow bong
  [0.18, { az: 60, el: 60, ext: 0.44, wz: 10, we: 30, lean: -10, hy: 0.9, feet: 'square' }],
  [0.35, { az: 10, el: 98, ext: 0.48, wz: 0, we: 60, lean: -22, hy: 0.96, feet: 'stompR' }],
  [0.49, { az: 0, el: 8, ext: 0.52, we: -4, lean: 28, hy: 0.68, feet: 'lungeR' }],
  [0.56, { el: 24, we: 14, lean: 18 }], [0.66, { el: 14, we: 6, lean: 22 }]], { from: { az: 92, el: -6, wz: 40, we: 0, feet: 'lungeL' } });
const H3 = choreo(BAT, 1, [ // batter up: a waggle, the leg kick, and a swing that carries her right round
  [0.08, { az: -104, el: 40, ext: 0.36, wz: -20, we: 50, side: -6, lean: 4, yaw: -20, feet: 'wide' }], [0.15, { we: 74, wz: 0 }], [0.21, { we: 44, wz: -30 }],
  [0.35, { az: -126, el: 26, wz: -50, we: 30, side: -12, lean: -4, hx: -0.16, hy: 0.9, feet: [[0.05, 0.6, 0.3], [-0.2, 0.07, -0.1]] }],
  [0.49, { az: 8, el: 4, ext: 0.54, wz: 8, we: 0, side: 6, lean: 12, hx: 0.08, hy: 0.74, feet: 'deepL', turn: 0 }],
  [0.62, { az: 100, el: 30, wz: 40, we: 20, turn: 150, hy: 0.84, feet: 'crossR' }],
  [0.76, { az: 90, el: 50, turn: 340, lean: -4, side: 0, feet: 'square' }], [0.9, { turn: 360 }]]);
const LA = choreo(K, 1, [ // rocket jump: the tube at her own feet
  [0.18, { az: -30, el: -50, ext: 0.38, wz: 60, we: 4, az2: 20, el2: -40, ext2: 0.42, lean: 26, hy: 0.56, yaw: -10, feet: 'wide' }],
  [0.36, { hy: 0.56, lean: 24, el: -40 }],
  [0.5, { hy: 1.05, lean: -8, el: -56, feet: 'ball', head: -20 }],
  [0.66, { hy: 1.16, lean: -16, el: -40, feet: 'hang', az2: 100, el2: 40, ext2: 0.5 }], [0.84, { az2: 80, feet: 'hang' }]], { end: { ...AIR, feet: 'hang' }, free: true });
const AS = choreo(BAT, 1, [ // the whole tube, straight down
  [0.18, { az: 0, el: 96, ext: 0.46, wz: 0, we: 40, lean: -26, hy: 1.16, feet: 'ball' }], [0.36, { el: 104, we: 60, lean: -32, hy: 1.24, feet: 'split' }],
  [0.5, { az: 0, el: -28, ext: 0.52, we: -10, lean: 48, hy: 0.58, feet: 'wide' }], [0.6, { el: -20, hy: 0.52 }], [0.78, { el: -30, lean: 44, hy: 0.54 }]], { from: AIR });
const SW = choreo(BAT, 1, [
  [0.18, { az: 70, el: 10, wz: 40, we: 10, turn: 50, hy: 0.76, feet: 'crossR' }], [0.36, { az: 50, el: 0, ext: 0.48, wz: 20, we: 0, turn: -120, feet: 'crossL' }],
  [0.5, { az: 0, el: 0, wz: 0, turn: -350, lean: 14, feet: 'lungeR' }], [0.68, { az: -80, wz: -30, turn: -390 }], [0.86, { turn: -360 }]]);

export const RPG_CLIPS = { rpg_L1: L1, rpg_P1: P1, rpg_A1: A1, rpg_H1: H1, rpg_B1: B1, rpg_H2: H2, rpg_H3: H3, rpg_LA: LA, rpg_AS: AS, rpg_SW: SW,
  rpg_charge: raise(D1), rpg_P1_charge: raise(DP), rpg_A1_charge: raise(DA, AIR) };
