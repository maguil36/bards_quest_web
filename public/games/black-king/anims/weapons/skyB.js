// skyB.js: the rising, flying, sprint and last air attacks of the axe, the ball and chain, the RPG and the bow.
import { choreo, curve } from '../choreo.js';
import { KITS } from './kits.js';
import { drawn, draw, loose, FLY } from './bow.js';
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

// Burnout: she sits on the tube like a broom while she slides, the mouth pointing back; the shot drives her forward onto her feet.
const SEAT = [[0.14, 0.1, 0.86], [-0.14, 0.1, 0.84]];   // legs straight out in front, on the floor
const rpgSit = { az: -30, el: -10, ext: 0.4, wz: 210, we: 0, az2: 20, el2: -20, ext2: 0.38, yaw: -10, lean: -10, hy: 0.42, feet: SEAT };
const rpg_FL_charge = choreo(KITS.rpg, 1, [[0.3, { ...rpgSit, hy: 0.6 }], [0.7, rpgSit], [0.97, rpgSit]], { end: rpgSit, samples: 32 });
const rpg_FL = choreo(KITS.rpg, 1, [
  [0.34, rpgSit],
  [0.42, { ...rpgSit, lean: -30, hy: 0.5, az: -10, el: 20, feet: SEAT }],
  [0.6, { lean: 16, hy: 0.7, az: -40, el: -20, wz: 40, we: 0, feet: 'lungeL' }],
  [0.8, { lean: 4, hy: 0.84, feet: 'ready' }]], { from: rpgSit });

// Slide Rule: she slides on one knee, low, with a full draw, and looses from there; then up to her feet.
const DFL = drawn(4, { hy: 0.42, feet: 'kneelR', lean: 10, yaw: -52, head: -6 });
const bow_FL_charge = draw(DFL, { hy: 0.42, feet: 'kneelR', lean: 10 });
const bow_FL = loose(DFL, [
  [0.48, { ...FLY, el2: 14, we2: -30, lean: 6 }],
  [0.62, { hy: 0.6, lean: 14, feet: 'lungeL' }],
  [0.8, { hy: 0.84, lean: 4, feet: 'ready', head: 0 }]]);

export const SKY_B_CLIPS = { axe_RS, axe_A3, axe_AD, axe_FL, ballAndChain_RS, ballAndChain_A2, ballAndChain_FL, rpg_FL, rpg_FL_charge, bow_FL, bow_FL_charge };
