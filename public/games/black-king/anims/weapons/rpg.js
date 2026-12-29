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
// Rugby hold: one rocket in both hands at her chest, and she runs in with it held.
const BCP = { az: -6, el: 26, ext: 0.36, wz: 96, we: -26, az2: 20, el2: 26, ext2: 0.36, wz2: 0, we2: 10, yaw: -10, lean: 18, hy: 0.8, feet: 'lungeL' };
const B1c = raise(BCP);
// Hold This: off the tube, into its hands, a pat on the cheek, and a hop back with her fingers in her ears.
const B1 = choreo(K, 1, [
  [0.1, { az2: -14, el2: 36, ext2: 0.42, lean: 0, yaw: 6, feet: 'ready' }], [0.18, { az2: -6, el2: 30, ext2: 0.46 }], [0.34, { az2: 4, el2: -2, ext2: 0.58, lean: 18, yaw: -20, hy: 0.76, feet: 'lungeL' }],
  [0.42, { az2: 14, el2: 18, ext2: 0.5, lean: 8 }], [0.46, { az2: -4, el2: 18 }], [0.54, { az2: 40, el2: 30, ext2: 0.4, lean: -8, hy: 0.98, feet: 'ball', yaw: 0 }], [0.66, { az2: 60, el2: 50, ext2: 0.24, az: -60, el: 40, ext: 0.26, lean: 30, hy: 0.6, head: 24, feet: 'together' }],
  [0.88, { az2: 60, el2: 50, ext2: 0.24, lean: 40, hy: 0.54 }]], { from: BCP, empty: 0.16 });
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
// Rocket Jump: the tube pointed at the floor by her feet; a blast under her, knees to the chest, and up she goes, very pleased.
const JCP = { az: -10, el: -60, ext: 0.5, wz: 0, we: -30, az2: -20, el2: 80, ext2: 0.3, wz2: 0, we2: 0, yaw: -10, lean: 4, hy: 0.84, feet: 'ready' };
const J1c = raise(JCP);
const J1 = choreo(K, 1, [
  [0.34, JCP],
  [0.44, { ...JCP, hy: 0.6, lean: 30, feet: 'tuck' }],
  [0.52, { az: -4, el: -60, ext: 0.56, we: -40, az2: 0, el2: -50, ext2: 0.5, lean: -30, hy: 1.2, feet: 'ball', head: -20 }],
  [0.66, { az: 10, el: 40, ext: 0.5, we: 20, az2: 80, el2: 100, ext2: 0.5, lean: -10, hy: 1.3, feet: 'tuck', head: -10 }],
  [0.84, { az: 20, el: 60, ext: 0.5, we: 10, az2: 60, el2: 80, lean: -4, hy: 1.1, feet: 'tuck' }]], { from: JCP, end: AIR });
// Fireworks: hanging in the air, the tube aimed down and forward between her knees; the shot kicks her up into a backward roll.
const JC2 = { az: 0, el: -70, ext: 0.4, wz: 0, we: -20, az2: 20, el2: -30, ext2: 0.4, yaw: 0, lean: 14, hy: 1.0, feet: 'tuck' };
const J2c = raise(JC2, AIR);
const J2 = choreo(K, 1, [
  [0.34, JC2],
  [0.44, { ...JC2, lean: 20, hy: 1.02 }],
  [0.5, { az: 0, el: -70, ext: 0.4, we: -20, lean: -20, hy: 1.2, flip: -60, feet: 'tuck' }],
  [0.7, { flip: -220, hy: 1.3, lean: -10, feet: 'tuck', az: 0, el: -40, ext: 0.4 }],
  [0.9, { flip: -360, hy: 1.0, lean: 0, feet: 'tuck' }]], { from: JC2, end: AIR });
// Booster Seat: sits in the air on nothing, the tube on her shoulder aimed ahead; the kick folds her up and rolls her backwards.
const ZC = { az: -46, el: 26, ext: 0.3, wz: 46, we: -26, az2: 62, el2: -46, ext2: 0.4, yaw: -8, lean: -4, hy: 0.98, feet: [[0.02, 0.62, 0.42], [-0.04, 0.6, 0.36]] };
const Z1c = raise(ZC, AIR);
const Z1 = choreo(K, 1, [
  [0.34, ZC],
  [0.44, { ...ZC, lean: 20, hy: 1.0, feet: 'tuck' }],
  [0.5, { az: -20, el: 20, lean: -30, hy: 1.1, flip: -60, feet: 'tuck' }],
  [0.7, { flip: -220, hy: 1.36, lean: -10, feet: 'tuck' }],
  [0.9, { flip: -360, hy: 1.1, lean: 0 }]], { from: ZC, end: AIR });
const SW = choreo(BAT, 1, [
  [0.18, { az: 70, el: 10, wz: 40, we: 10, turn: 50, hy: 0.76, feet: 'crossR' }], [0.36, { az: 50, el: 0, ext: 0.48, wz: 20, we: 0, turn: -120, feet: 'crossL' }],
  [0.5, { az: 0, el: 0, wz: 0, turn: -350, lean: 14, feet: 'lungeR' }], [0.68, { az: -80, wz: -30, turn: -390 }], [0.86, { turn: -360 }]]);

export const RPG_CLIPS = { rpg_L1: L1, rpg_P1: P1, rpg_A1: A1, rpg_H1: H1, rpg_B1: B1, rpg_J1: J1, rpg_J2: J2, rpg_Z1: Z1, rpg_SW: SW,
  rpg_charge: raise(D1), rpg_P1_charge: raise(DP), rpg_A1_charge: raise(DA, AIR), rpg_B1_charge: B1c, rpg_J1_charge: J1c, rpg_J2_charge: J2c, rpg_Z1_charge: Z1c };
