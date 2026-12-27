// skyB.js: the rising, flying, sprint and last air attacks of the axe, the ball and chain, the RPG and the bow.
import { choreo, curve } from '../choreo.js';
import { KITS } from './kits.js';
// A ball path through points [t, x, y, z], smoothly.
const ballPath = (pts) => {
  const c = [1, 2, 3].map((i) => curve(pts.map((p) => [p[0], p[i]]))), t0 = pts[0][0], t1 = pts[pts.length - 1][0], n = 120;
  return { path: Array.from({ length: n + 1 }, (_, i) => { const t = t0 + ((t1 - t0) * i) / n; return { t, ball: c.map((f) => f(t)) }; }) };
};

// Pulled up by the axe, one slow back flip, hangs with the axe behind the shoulder.
const axe_RS = choreo(KITS.axe, 1, [
  [0.2, { az: -170, el: -36, ext: 0.6, wz: 0, we: 0, lean: -10, hy: 0.7, feet: 'wide' }],
  [0.35, { az: -176, el: -40, ext: 0.62, lean: -14, hy: 0.66 }],
  [0.46, { az: 0, el: -4, ext: 0.64, wz: 0, we: 0, lean: 20, hy: 0.84, feet: 'lungeL' }],
  [0.56, { az: 14, el: 40, ext: 0.6, we: 10, lean: -12, hy: 1.14, feet: 'split', flip: 0 }],
  [0.7, { az: 20, el: 104, ext: 0.56, we: 40, lean: -30, hy: 1.5, feet: 'split', flip: -150 }],
  [0.9, { az: -150, el: 30, ext: 0.6, we: 20, lean: -10, hy: 1.4, feet: 'hang', flip: -360 }],
  [1, { az: -150, el: 30, ext: 0.6, we: 20, lean: -10, hy: 1.4, feet: 'hang', flip: -360 }]]);
// Woodpecker: the axe hangs behind, she folds over it like a jackknife and nails it down through the front.
const axe_A3 = choreo(KITS.axe, 1, [
  [0.12, { az: 0, el: 104, ext: 0.5, wz: 0, we: 110, lean: -34, hy: 0.84, feet: 'square' }],
  [0.26, { az: 0, el: 104, we: 118, lean: -38, hy: 0.8, feet: 'hang' }],
  [0.36, { az: 0, el: 100, we: 90, lean: -10, hy: 1.3, feet: 'ball' }],
  [0.42, { az: 0, el: 10, ext: 0.6, we: -10, lean: 40, hy: 0.9, feet: 'ball' }],
  [0.48, { az: 0, el: -40, ext: 0.6, we: -30, lean: 70, hy: 0.6, feet: 'ball' }],
  [0.62, { az: 0, el: -60, ext: 0.6, we: -20, lean: 70, hy: 0.44, feet: 'dive' }],
  [0.85, { az: 0, el: -40, ext: 0.56, lean: 40, hy: 0.7, feet: 'dive' }]]);
// Swing Shift: the axe goes ahead on straight arms and tows her; a barrel roll turns it through the target.
const axe_AD = choreo(KITS.axe, 1, [
  [0.18, { az: 0, el: 4, ext: 0.8, wz: 0, we: 0, lean: 65, hy: 0.7, feet: 'dive', roll: 0 }],
  [0.3, { az: 0, el: 4, ext: 0.84, lean: 65, hy: 0.7, feet: 'dive', roll: 0 }],
  [0.45, { az: 0, el: 4, ext: 0.84, lean: 65, hy: 0.7, feet: 'dive', roll: -180 }],
  [0.6, { az: 0, el: 4, ext: 0.84, lean: 65, hy: 0.7, feet: 'dive', roll: -360 }],
  [0.8, { az: 0, el: 30, ext: 0.6, lean: 30, hy: 1.0, feet: 'hang', roll: -360 }],
  [1, { az: 0, el: 30, ext: 0.6, lean: 30, hy: 1.0, feet: 'hang', roll: -360 }]]);
// Running Saw: a high leap, the axe overhead and behind, then a level swing right to left, dragged half a step round.
const axe_FL = choreo(KITS.axe, 1, [
  [0.25, { az: 0, el: 104, ext: 0.5, we: 100, lean: -30, hy: 1.3, feet: 'split' }],
  [0.35, { az: -90, el: 6, ext: 0.6, wz: -20, we: 0, lean: -14, yaw: -20, hy: 1.0, feet: 'split' }],
  [0.45, { az: 0, el: 0, ext: 0.62, wz: 0, we: 0, lean: 10, yaw: 0, hy: 0.7, feet: 'deepL' }],
  [0.5, { az: 60, el: 4, ext: 0.6, wz: 0, lean: 22, yaw: 10, hy: 0.55, feet: 'deepL' }],
  [0.62, { az: 90, el: 0, ext: 0.6, yaw: 60, side: 12, hy: 0.55, feet: 'deepL' }],
  [0.8, { az: 60, el: 10, ext: 0.5, yaw: 80, side: 8, hy: 0.7, feet: 'lungeL' }],
  [1, { az: 60, el: 10, ext: 0.5, yaw: 80, side: 8, hy: 0.7, feet: 'lungeL' }]]);

// The ball goes up through the target and takes her along, both arms on the chain, one turn on the way.
const ballRS = ballPath([[0, 0, 0.5, -1.2], [0.2, -0.5, 0.34, -1.5], [0.36, -0.3, 0.4, 0.9], [0.5, 0, 1.5, 3], [0.62, 0, 3.4, 2.2], [0.76, 0, 4.3, 0.7], [0.9, 0, 3.9, -0.3], [1, 0, 3.3, -0.9]]);
const ballAndChain_RS = choreo(KITS.ballAndChain, 1, [
  [0.2, { az: -150, el: -46, ext: 0.56, wz: 0, we: 0, lean: 38, hy: 0.6, feet: 'deepL', turn: 0 }],
  [0.36, { az: -30, el: -60, ext: 0.6, we: 10, lean: 30, hy: 0.62, feet: 'deepL' }],
  [0.49, { az: 0, el: 30, ext: 0.64, we: 20, lean: -14, hy: 1.0, feet: 'split', turn: 0 }],
  [0.62, { az: 0, el: 80, ext: 0.68, we: 10, lean: -26, hy: 1.24, feet: 'hang', turn: 110 }],
  [0.78, { az: 0, el: 96, ext: 0.66, we: 10, lean: -12, hy: 1.3, feet: 'kickR', turn: 290 }],
  [0.92, { az: 0, el: 100, ext: 0.56, we: 20, lean: 0, hy: 1.1, feet: 'tuck', turn: 360 }]], { balls: ballRS.path, end: { az: 0, el: 100, ext: 0.56, we: 20, lean: 0, hy: 1.1, feet: 'tuck', turn: 360 } });

// Tetherball: the ball goes once round her head, then is spiked down and forward from above.
const ballA2 = [];
for (let i = 0; i <= 6; i++) { const a = (i / 6) * 2 * Math.PI; ballA2.push([0.3 * i / 6, 1.6 * Math.sin(a), 1.9, 1.6 * Math.cos(a)]); }
ballA2.push([0.38, 0, 3.2, 1.8], [0.5, 0, 0.9, 5.5], [0.62, 0, 0.6, 5.6], [0.85, 0, 0.34, 5.4]);
const ballAndChain_A2 = choreo(KITS.ballAndChain, 1, [
  [0.2, { az: 0, el: 100, ext: 0.5, we: 30, lean: -34, hy: 1.0, feet: 'split' }],
  [0.3, { az: 0, el: 110, ext: 0.5, we: 30, lean: -34, hy: 1.0, feet: 'split' }],
  [0.42, { az: 0, el: 40, ext: 0.56, lean: 20, hy: 0.9, feet: 'lungeR' }],
  [0.5, { az: 0, el: -30, ext: 0.56, we: -10, lean: 50, hy: 0.8, feet: 'deepR' }],
  [0.7, { az: 0, el: -40, ext: 0.5, lean: 46, hy: 0.7, feet: 'deepR' }],
  [0.9, { az: 0, el: -20, ext: 0.44, lean: 20, hy: 0.9, feet: 'square' }],
  [1, { az: 0, el: -20, ext: 0.44, lean: 20, hy: 0.9, feet: 'square' }]], { balls: ballPath(ballA2).path, from: { turn: 0 } });

// Runaway: the ball overtakes her from behind on the right; she plants, leans back, and lets it rip forward and up.
const ballFL = ballPath([[0, -1.0, 0.34, -3.5], [0.2, -0.8, 0.34, -1.0], [0.36, -0.5, 0.4, 1.6], [0.5, 0, 1.2, 4.4], [0.7, 0, 2.6, 6.0], [0.9, 0, 1.0, 4.4], [1, 0, 0.6, 4.6]]);
const ballAndChain_FL = choreo(KITS.ballAndChain, 1, [
  [0.2, { az: -120, el: -20, ext: 0.5, wz: 0, we: 0, lean: 8, hy: 0.74, feet: 'lungeL' }],
  [0.3, { az: -110, el: 0, ext: 0.5, lean: -20, hy: 0.6, feet: 'deepL' }],
  [0.36, { az: -100, el: 4, ext: 0.5, lean: -26, hy: 0.6, feet: 'deepL' }],
  [0.44, { az: -20, el: -5, ext: 0.6, lean: 20, hy: 0.62, feet: 'deepL' }],
  [0.5, { az: 0, el: 10, ext: 0.62, lean: 36, hy: 0.6, feet: 'deepL' }],
  [0.62, { az: 20, el: 40, ext: 0.56, lean: 20, hy: 0.7, feet: 'deepL' }],
  [0.8, { az: 30, el: 20, ext: 0.5, lean: 14, hy: 0.7, feet: 'lungeL' }],
  [1, { az: 30, el: 20, ext: 0.5, lean: 14, hy: 0.7, feet: 'lungeL' }]], { balls: ballFL.path, from: { turn: 0 } });

// Broomstick: she rides the tube in between her legs, then swings it from under herself round into the target.
const rpg_AD = choreo(KITS.rpg, 1, [
  [0.2, { az: 0, el: -80, ext: 0.3, wz: 0, we: 80, lean: 40, hy: 0.6, feet: 'split', turn: 0 }],
  [0.28, { az: 0, el: -80, ext: 0.32, we: 84, lean: 40, hy: 0.56, feet: 'split', turn: 0 }],
  [0.34, { az: -50, el: -56, ext: 0.5, we: 56, lean: 34, hy: 0.66, feet: 'split', turn: 80 }],
  [0.41, { az: -60, el: -26, ext: 0.62, we: 34, lean: 24, hy: 0.74, feet: 'split', turn: 230 }],
  [0.48, { az: 0, el: 6, ext: 0.7, we: 0, lean: 12, hy: 0.8, feet: 'lungeL', turn: 360 }],
  [0.58, { az: 70, el: 14, ext: 0.6, wz: 30, we: 0, lean: 10, yaw: 40, hy: 0.9, feet: 'split', turn: 360 }],
  [0.8, { az: -20, el: 60, ext: 0.44, wz: 10, we: -10, lean: -6, yaw: 0, hy: 0.98, feet: 'tuck', turn: 360 }]], { end: { hy: 0.98, feet: 'tuck', turn: 360 } });
// Battering Ram: tube under the right arm, three pounding steps, rams to full reach, heaves it up and back on the shoulder.
const rpg_FL = choreo(KITS.rpg, 1, [
  [0.14, { az: -40, el: -5, ext: 0.45, wz: 40, we: 5, lean: 40, hy: 0.7, feet: 'lungeL' }],
  [0.22, { az: -40, el: -5, ext: 0.45, wz: 40, we: 5, lean: 40, hy: 0.66, feet: 'lungeR' }],
  [0.3, { az: -36, el: -5, ext: 0.46, wz: 40, we: 5, lean: 42, hy: 0.62, feet: 'lungeL' }],
  [0.36, { az: -30, el: -4, ext: 0.5, wz: 30, we: 4, lean: 40, hy: 0.6, feet: 'deepL' }],
  [0.47, { az: 0, el: 0, ext: 1.0, wz: 0, we: 0, lean: 40, hy: 0.6, feet: 'deepL' }],
  [0.6, { az: 10, el: 60, ext: 0.6, wz: 0, we: 0, lean: -10, hy: 0.9, feet: 'square' }],
  [0.85, { az: -46, el: 26, ext: 0.4, wz: 40, we: -8, lean: 0, hy: 0.87, feet: 'ready' }],
  [1, { az: -46, el: 26, ext: 0.4, wz: 40, we: -8, lean: 0, hy: 0.87, feet: 'ready' }]]);

// Death from Above: folds at the hips, both legs swing up behind, both heels stamp forward at the blow, then a back flip.
const bow_AD = choreo(KITS.bow, 1, [
  [0.2, { hy: 0.8, lean: 40, feet: 'dive', az2: 60, el2: 80, ext2: 0.46 }],
  [0.35, { hy: 1.1, lean: 60, feet: 'dive', az2: 20, el2: 100, ext2: 0.5 }],
  [0.46, { hy: 0.8, lean: -34, feet: 'dropkick', az2: 0, el2: -4, ext2: 0.6, flip: 0 }],
  [0.52, { hy: 0.9, lean: -34, feet: 'dropkick', az2: 20, el2: 0, ext2: 0.6, flip: 0 }],
  [0.66, { hy: 1.2, lean: -30, flip: -150, feet: 'ball', az2: 60, el2: 20, ext2: 0.5 }],
  [0.84, { hy: 1.0, flip: -360, feet: 'tuck', az2: 60, el2: 20, ext2: 0.5 }],
  [1, { hy: 1.0, flip: -360, feet: 'tuck', az2: 60, el2: 20, ext2: 0.5 }]]);
// Rising Bow: one knee up, the bow hooked overhead, one turn, and the blow comes down through the front.
const bow_RS = choreo(KITS.bow, 1, [
  [0.2, { hy: 0.9, lean: -6, feet: 'kickR', az2: 0, el2: 96, ext2: 0.5, az: -30, el: -10, ext: 0.4, turn: 0, head: 0 }],
  [0.35, { hy: 1.2, lean: -10, feet: 'kickR', az2: 0, el2: 110, ext2: 0.56, az: -40, el: 20, ext: 0.4, turn: 150 }],
  [0.46, { hy: 1.1, lean: 14, feet: 'lungeL', az2: 0, el2: -4, ext2: 0.62, az: -10, el: -10, ext: 0.44, turn: 360 }],
  [0.7, { hy: 1.0, lean: 10, feet: 'ready', az2: 30, el2: 40, ext2: 0.5, turn: 360 }],
  [0.9, { hy: 0.92, lean: 4, feet: 'ready', az2: 20, el2: -10, ext2: 0.42, az: -20, el: -10, ext: 0.28, turn: 360, head: 20 }],
  [1, { hy: 0.92, lean: 4, feet: 'ready', az2: 20, el2: -10, ext2: 0.42, az: -20, el: -10, ext: 0.28, turn: 360, head: 20 }]]);
// Hang Time: flat in the air behind one long straight leg, the other tucked, the bow flung out behind her; lands low.
const KICK = [[0.12, 0.92, 0.1], [-0.04, 1.28, 0.98]];
const bow_FL = choreo(KITS.bow, 1, [
  [0.14, { hy: 0.7, lean: 26, feet: 'deepL', az2: 120, el2: -20, ext2: 0.5, az: 10, el: 0, ext: 0.56 }],
  [0.3, { hy: 1.16, lean: -8, feet: 'ball', az2: 134, el2: 10, ext2: 0.5, az: -50, el: 0, ext: 0.4 }],
  [0.42, { hy: 1.16, lean: -44, side: 10, feet: KICK, az2: 150, el2: 4, ext2: 0.58, az: -120, el: 10, ext: 0.62, head: 26 }],
  [0.52, { hy: 1.12, lean: -48, side: 12, feet: KICK, az2: 156, el2: 10, ext2: 0.6, az: -130, el: 16, ext: 0.64 }],
  [0.68, { hy: 0.62, lean: 20, side: 0, feet: 'deepR', az2: 70, el2: -10, ext2: 0.56, az: -150, el: 50, ext: 0.34, elbow: 0.7, head: 0 }],
  [0.86, { hy: 0.6, lean: 14, feet: 'deepR', az2: 24, el2: 0, ext2: 0.56, az: -40, el: 20, ext: 0.36, elbow: 0.7 }]]);

export const SKY_B_CLIPS = { axe_RS, axe_A3, axe_AD, axe_FL, ballAndChain_RS, ballAndChain_A2, ballAndChain_FL, rpg_AD, rpg_FL, bow_RS, bow_AD, bow_FL };
