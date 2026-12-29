// skyA.js: the rising, flying, sprint and third air attacks of the whip, the polearm and the knives.
import { choreo } from '../choreo.js';
import { KITS } from './kits.js';
const W = (keys, tip, opts = {}) => choreo(KITS.whip, 1, keys, { tip, ...opts });
const P = (keys, opts = {}) => choreo(KITS.polearm, 1, keys, opts);
const D = (keys, opts = {}) => choreo(KITS.dualKnife, 1, keys, opts);
const AIR = { hy: 0.98, feet: 'tuck' };

// Rising: a crouch, then the whip coils round her as she goes up with the one she launched.
const whip_RS = W([
  [0.12, { az: -10, el: 40, ext: 0.5, lean: 26, hy: 0.6, feet: 'deepL' }],
  [0.3, { az: 0, el: 84, ext: 0.56, lean: -6, hy: 0.82, turn: 150, feet: 'split' }],
  [0.44, { az: 0, el: 86, ext: 0.58, lean: -18, hy: 1.02, turn: 320, feet: 'split' }],
  [0.5, { az: 0, el: 88, ext: 0.56, lean: -22, hy: 1.1, turn: 360, feet: 'split' }],
  [0.66, { az: -10, el: 70, ext: 0.5, lean: -16, hy: 1.0, feet: 'tuck' }],
  [0.84, { az: -6, el: 60, lean: -8, hy: 0.98, feet: 'tuck' }]],
[[0.05, 0, 0.4, 1.4], [0.2, 130, 1.0, 1.4], [0.34, 250, 1.6, 1.4], [0.44, 345, 1.8, 3.2], [0.48, 360, 1.7, 4.0], [0.56, 400, 2.2, 2.4], [0.7, 450, 2.6, 1.4], [0.9, 500, 1.8, 1.4]],
{ end: { ...AIR, turn: 360 } });

// Underhand scoop: low behind, under the feet, up over her head; she leans back and splits.
const whip_A3 = W([
  [0.1, { az: 160, el: -40, ext: 0.5, lean: 28, hy: 0.9, feet: 'tuck' }],
  [0.25, { az: 120, el: -60, ext: 0.52, lean: 22, hy: 0.8, feet: 'tuck' }],
  [0.36, { az: 30, el: -40, ext: 0.56, lean: 4, hy: 0.84, feet: 'split' }],
  [0.46, { az: 0, el: -10, ext: 0.6, lean: -10, hy: 0.9, feet: 'split' }],
  [0.6, { az: -20, el: 50, ext: 0.5, lean: -30, hy: 1.0, feet: 'split' }],
  [0.8, { az: -10, el: 70, ext: 0.48, lean: -42, hy: 1.0, feet: 'split' }],
  [0.92, { lean: -40, hy: 0.98, feet: 'split' }]],
[[0.08, 180, 0.3, 2.6], [0.22, 220, 0.06, 3.2], [0.32, 290, 0.05, 3.8], [0.44, 360, 0.9, 5.0], [0.52, 380, 1.9, 4.2], [0.7, 420, 2.7, 2.2], [0.9, 450, 2.9, 1.0]],
{ end: { lean: -6, hy: 0.98, feet: 'split' } });

// Pull-in: flat in the air behind the outstretched whip arm, then the knees and boots hit, and she flips out.
const whip_AD = W([
  [0.12, { az: 0, el: 12, ext: 0.6, lean: 66, hy: 0.9, feet: 'dive' }],
  [0.25, { az: 0, el: 8, ext: 0.62, lean: 72, hy: 0.92, feet: 'dive' }],
  [0.35, { az: -20, el: -10, ext: 0.6, lean: 70, hy: 0.9, feet: 'dive' }],
  [0.42, { az: -30, el: 30, ext: 0.5, lean: -24, hy: 0.98, feet: 'dropkick' }],
  [0.52, { az: -40, el: 40, ext: 0.5, flip: -10, lean: -34, hy: 1.0, feet: 'dropkick' }],   // both boots in its chest, then off it
  [0.64, { az: -8, el: 20, ext: 0.5, lean: -30, hy: 1.04, flip: -130, feet: 'tuck' }],
  [0.76, { flip: -250, lean: -16, hy: 1.0, feet: 'tuck' }],
  [0.9, { az: -4, el: 60, ext: 0.5, lean: -8, hy: 1.0, flip: -340, feet: 'tuck' }]],
[[0.05, 0, 1.0, 2.2], [0.2, 0, 1.1, 2.4], [0.35, 0, 0.9, 2.3], [0.45, 0, 0.7, 2.6], [0.55, 40, 1.3, 2.2], [0.68, 120, 2.2, 1.8], [0.8, 200, 2.4, 1.4], [0.9, 280, 1.6, 1.8], [0.97, 350, 1.0, 2.2], [1.0, 360, 0.9, 2.2]],
{ end: { ...AIR, lean: 4, flip: -360 } });

// Sprint leap: a long stride, whip arm drawn back, a boot-first kick with the lash cracked over it.
const whip_FL = W([
  [0.1, { az: -150, el: -30, ext: 0.5, lean: 20, hy: 0.8, feet: 'lungeL' }],
  [0.25, { az: -170, el: 20, ext: 0.5, lean: 26, hy: 1.15, feet: 'split' }],
  [0.35, { az: -120, el: 30, ext: 0.56, lean: -22, hy: 1.05, feet: 'dropkick' }],   // both boots, then the lash on the way down
  [0.46, { az: -20, el: 30, ext: 0.62, lean: -30, hy: 1.02, feet: 'dropkick' }],
  [0.62, { az: 20, el: 0, ext: 0.56, lean: -6, hy: 0.8, feet: 'ready' }],
  [0.8, { az: 30, el: -10, ext: 0.5, lean: 20, hy: 0.62, feet: 'deepL' }]],
[[0.12, -150, 0.6, 2.0], [0.25, -170, 1.0, 2.6], [0.36, -120, 1.4, 2.6], [0.45, 0, 1.2, 2.8], [0.52, 10, 1.0, 2.6], [0.7, 20, 0.6, 2.0]],
{ end: { az: 30, el: -10, ext: 0.5, lean: 22, hy: 0.62, feet: 'deepL' } });

// Windmill: the pole goes over the top and down through the front; the body flips forward after it and hangs.
const polearm_A3 = P([
  [0.12, { az: -35, el: 170, ext: 0.5, hy: 0.92, lean: -6, feet: 'tuck' }],
  [0.25, { az: -35, el: 100, ext: 0.5, hy: 1.0, lean: -14, flip: 0, feet: 'tuck' }],
  [0.38, { az: -30, el: 10, ext: 0.56, hy: 1.05, lean: 0, flip: 0, feet: 'tuck' }],
  [0.46, { az: -20, el: -34, ext: 0.6, hy: 1.02, lean: 20, flip: 0, feet: 'split' }],
  [0.62, { az: -10, el: -8, ext: 0.5, hy: 1.02, lean: 24, flip: 0, feet: 'deepR' }],
  [0.72, { az: 0, el: -50, ext: 0.48, hy: 1.1, lean: 14, flip: 90, feet: 'deepR' }],
  [0.84, { az: 0, el: -80, ext: 0.45, hy: 1.1, lean: 6, flip: 240, feet: 'tuck' }]],
{ end: { hy: 0.98, feet: 'tuck', flip: 360 } });

// Javelin: body and pole in one straight line, point first, rolling down its length; then the knees and feet plant.
const polearm_AD = P([
  [0.12, { az: 0, el: 0, ext: 0.9, wz: 0, we: 0, lean: 70, hy: 1.0, feet: 'dive', roll: 0 }],
  [0.3, { az: 0, el: -2, ext: 0.94, lean: 70, hy: 1.0, roll: 120, feet: 'dive' }],
  [0.42, { az: 0, el: 0, ext: 0.9, lean: 72, hy: 1.0, roll: 230, feet: 'dive' }],
  [0.47, { az: 0, el: 0, ext: 1.0, lean: 70, hy: 1.02, roll: 270, feet: 'dive' }],
  [0.56, { az: 0, el: -4, ext: 0.7, lean: 40, hy: 0.96, roll: 330, feet: 'dropkick' }],
  [0.78, { az: 0, el: 30, ext: 0.5, lean: -10, hy: 0.98, roll: 360, feet: 'tuck' }]],
{ end: { hy: 0.98, feet: 'tuck', roll: 360 } });

// Hurdle vault: the butt planted in front, a vault over it, then a wide level sweep from right to left.
const polearm_FL = P([
  [0.1, { az: -30, el: 20, ext: 0.46, we: -20, lean: 20, hy: 0.9, feet: 'lungeL' }],
  [0.18, { az: 0, el: 60, ext: 0.5, we: -110, lean: 24, hy: 0.9, feet: 'lungeL' }],
  [0.3, { az: 0, el: 100, ext: 0.5, we: -100, lean: -20, hy: 1.5, feet: 'ball' }],
  [0.36, { az: -60, el: 10, ext: 0.6, we: -20, lean: -10, hy: 1.1, feet: 'ball' }],
  [0.46, { az: 0, el: 0, ext: 0.66, we: 0, lean: -4, hy: 0.9, feet: 'split' }],
  [0.56, { az: 60, el: -6, ext: 0.6, hy: 0.7, lean: 10, feet: 'deepR' }],
  [0.8, { az: 50, el: -14, hy: 0.55, lean: 20, feet: 'deepR' }]],
{ end: { az: 50, el: -14, hy: 0.55, lean: 20, feet: 'deepR' } });

// Helicopter: the shaft level over her head like a rotor, two turns, her knees pulled up as it lifts her.
const polearm_RS = P([
  [0.12, { az: -30, el: 30, ext: 0.44, wz: 30, we: -26, lean: 22, hy: 0.62, feet: 'wide', turn: 0 }],
  [0.24, { az: 0, el: 82, ext: 0.6, wz: 0, we: -80, lean: 4, hy: 0.86, feet: 'wide', turn: 70 }],
  [0.36, { az: 0, el: 86, ext: 0.66, we: -84, lean: 0, hy: 1.1, feet: 'split', turn: 210 }],
  [0.48, { az: 0, el: 86, ext: 0.66, we: -92, hy: 1.2, feet: 'split', turn: 360 }],
  [0.6, { el: 86, ext: 0.66, we: -88, lean: -4, hy: 1.24, feet: 'ball', turn: 560 }],
  [0.74, { el: 80, ext: 0.6, we: -80, lean: -2, hy: 1.16, feet: 'tuck', turn: 720 }],
  [0.88, { az: -20, el: 20, ext: 0.44, we: 0, lean: 8, hy: 1.0, feet: 'tuck', turn: 720 }]],
{ end: { hy: 0.98, feet: 'tuck', turn: 720 } });

// Corkscrew: arms crossed on the chest, then opened overhead, two turns, toes pointed.
const dualKnife_RS = D([
  [0.1, { az: 40, el: 0, ext: 0.26, az2: -40, el2: 0, ext2: 0.26, lean: 20, hy: 0.8, feet: 'hang', turn: 0 }],
  [0.25, { az: -60, el: 80, ext: 0.5, az2: 60, el2: 80, ext2: 0.5, lean: -6, hy: 0.96, feet: 'hang', turn: 150 }],
  [0.42, { az: -30, el: 70, ext: 0.6, az2: 30, el2: 70, ext2: 0.6, lean: -12, hy: 1.05, feet: 'hang', turn: 420 }],
  [0.6, { az: -80, el: 60, ext: 0.54, az2: 80, el2: 60, ext2: 0.54, lean: -10, hy: 1.02, turn: 560 }],
  [0.8, { az: -90, el: 40, ext: 0.5, az2: 90, el2: 40, ext2: 0.5, lean: 0, hy: 0.98, turn: 680 }]],
{ end: { hy: 0.98, feet: 'hang', turn: 720 } });

// Blender: flat in the air, rolling down the long axis with the blades out; then it opens into a crouch.
const dualKnife_A4 = D([
  [0.2, { az: -30, el: 0, ext: 0.44, az2: 90, el2: 0, ext2: 0.42, lean: 80, hy: 1.0, feet: 'dive', roll: 0 }],
  [0.3, { az: -10, el: 4, ext: 0.5, az2: 90, roll: 120 }],
  [0.36, { az: 0, el: 0, ext: 0.56, az2: 90, roll: 260, feet: 'dive' }],
  [0.44, { az: 0, el: 0, ext: 0.58, az2: 90, roll: 620, hy: 1.14, feet: 'dive' }],
  [0.5, { az: 0, el: -4, ext: 0.58, az2: 90, roll: 900, lean: 80, hy: 1.14, feet: 'dive' }],
  [0.62, { az: -40, el: 20, ext: 0.46, az2: 50, el2: 20, ext2: 0.46, roll: 1080, lean: 44, hy: 0.9, feet: 'dive' }],
  [0.84, { az: -60, el: 40, ext: 0.42, az2: 60, el2: 40, ext2: 0.42, lean: 30, hy: 0.76, feet: 'tuck' }]],
{ end: { az: -60, el: 40, ext: 0.42, az2: 60, el2: 40, ext2: 0.42, lean: 24, hy: 0.7, feet: 'tuck', roll: 1080 } });

// Swoop: arms back like wings, head first; the blades cross in an X at the blow; one flip over the target.
const dualKnife_AD = D([
  [0.14, { az: -130, el: 20, ext: 0.5, az2: 130, el2: 20, ext2: 0.5, lean: 70, hy: 1.0, feet: 'dive' }],
  [0.3, { az: -140, el: 30, az2: 140, el2: 30, lean: 76, hy: 1.02, feet: 'dive' }],
  [0.36, { az: -60, el: 10, ext: 0.54, az2: 60, el2: 10, ext2: 0.54, lean: 50, hy: 0.9, feet: 'dive' }],
  [0.46, { az: 10, el: -10, ext: 0.6, az2: -10, el2: -10, ext2: 0.6, lean: 36, hy: 0.82, feet: 'dive' }],
  [0.5, { flip: 0 }],
  [0.56, { az: 60, el: 30, ext: 0.56, az2: -60, el2: 30, ext2: 0.56, lean: -14, hy: 0.98, feet: 'dive' }],
  [0.62, { az: 80, el: 30, ext: 0.56, az2: -80, el2: 30, ext2: 0.56, lean: -16, hy: 1.12, flip: 200, feet: 'tuck' }],
  [0.82, { az: 100, el: 20, ext: 0.5, az2: -100, el2: 20, ext2: 0.5, lean: -10, hy: 0.98, flip: 340, feet: 'split' }]],
{ end: { az: -60, el: 10, ext: 0.44, az2: 60, el2: 10, ext2: 0.44, lean: 6, hy: 0.98, feet: 'tuck' } });

// Slide: low on one hip under the blades, then up through a rising cross cut, and a twist into a coiled stop.
const dualKnife_FL = D([
  [0.14, { az: -130, el: -30, ext: 0.5, az2: 130, el2: -30, ext2: 0.5, lean: -30, side: -16, hy: 0.42, feet: 'deepR' }],
  [0.3, { az: -150, el: -36, ext: 0.52, az2: 150, el2: -36, ext2: 0.52, lean: -30, side: -18, hy: 0.42, feet: 'deepR' }],
  [0.36, { az: -50, el: -40, ext: 0.5, az2: 50, el2: -40, ext2: 0.5, lean: -10, side: -6, hy: 0.6, feet: 'kickR' }],
  [0.46, { az: 10, el: 20, ext: 0.6, az2: -10, el2: 20, ext2: 0.6, lean: -4, side: 0, hy: 0.95, feet: 'lungeR' }],
  [0.6, { az: 50, el: 70, ext: 0.5, az2: -50, el2: 60, ext2: 0.5, lean: -6, hy: 1.0, turn: 150, feet: 'lungeL' }],
  [0.75, { turn: 300, hy: 0.98 }]],
{ end: { az: -30, el: -20, ext: 0.46, az2: 30, el2: -20, ext2: 0.46, lean: 20, hy: 0.5, feet: 'deepR', turn: 360 } });

export const SKY_A_CLIPS = { whip_RS, whip_A3, whip_AD, whip_FL, polearm_RS, polearm_A3, polearm_AD, polearm_FL,
  dualKnife_RS, dualKnife_A4, dualKnife_AD, dualKnife_FL };
