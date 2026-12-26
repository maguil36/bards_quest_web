// bow.js: every bow clip. The bow is in her left hand. A `_charge` clip draws the string and holds; the move's own clip is
// the release: the string hand flies back, the bow tips, and each shot ends in its own flourish. `nock`: see render/rig.js.
import { choreo } from '../choreo.js';
import { KITS } from './kits.js';
const K = KITS.bow;
const SLAP = { ...K, edge: 'cut', follow: 0.5 };   // striking with the bow: its limb leads the cut
// Full draw. `up` tips the whole aim, `o` changes the body.
const drawn = (up = 0, o = {}) => ({ yaw: -64, lean: -2, hy: 0.84, feet: 'ready', az2: 2, el2: 15 + up, ext2: 0.62, wz2: -2, we2: -15, cant2: -8, az: -116, el: 62 - up * 0.6, ext: 0.21, wz: 116, we: 0, elbow: 0.75, head: -up * 0.5, headYaw: 4, ...o });
// Reach back for an arrow, lay it on the string, draw.
const draw = (D, o = {}, from) => choreo(K, 1, [
  [0.2, { az: -150, el: 66, ext: 0.3, elbow: 0.7, yaw: -40, az2: 14, el2: -8, ext2: 0.5, we2: 0, ...o }],
  [0.42, { az: -6, el: 4, ext: 0.4, wz: 6, we: 0, elbow: 0.3, yaw: -50, az2: 4, el2: 6, ext2: 0.56, wz2: -4, we2: -4, ...o }],
  [0.8, D], [0.97, D]], { from, end: D, nock: [[0.42, 1]], samples: 32 });
const loose = (D, keys, opts = {}) => choreo(opts.kit || K, 1, [[0.34, D], ...keys], { from: D, nock: [[0, 0.4]], ...opts });
const FLY = { az: -128, el: 24, ext: 0.46, elbow: 0.3 };   // where the string hand ends when it lets go

const D1 = drawn();
const L1 = loose(D1, [ // clean shot: stillness, then the bow rolls over in her hand
  [0.48, { ...FLY, el2: 14, we2: -34, lean: -4 }],
  [0.66, { az2: 6, el2: 4, ext2: 0.58, we2: -78, cant2: -8, yaw: -52 }],
  [0.84, { az: -60, el: -10, ext: 0.36, yaw: -40 }]]);
const D2 = drawn(0, { yaw: -50, hy: 0.76, lean: 8, feet: 'lungeL', cant2: -40 });
const L2 = loose(D2, [ // second shot, stepping through; the hand goes straight for the next arrow
  [0.48, { ...FLY, el: 40, el2: 12, we2: -28 }],
  [0.68, { az: -150, el: 70, ext: 0.3, elbow: 0.7, yaw: -36, lean: 4, feet: 'crossR', we2: -10 }]]);
const D3 = drawn(-4, { yaw: -40, hy: 0.62, lean: 14, feet: 'deepL', cant2: -84, el2: 8, el: 48 });
const L3 = loose(D3, [ // third: bow flat, down low, then a proud spin with the bow behind her back
  [0.48, { ...FLY, we2: -20, hy: 0.6 }],
  [0.62, { turn: 120, hy: 0.8, lean: 4, feet: 'crossR', az2: 60, el2: -10, cant2: -20 }],
  [0.78, { turn: 330, az2: 90, el2: -30, yaw: -20, feet: 'together', az: -70, el: -20, ext: 0.44 }], [0.9, { turn: 360 }]]);
const DP = drawn(0, { yaw: -36, hy: 0.66, lean: 16, feet: 'deepL', ext2: 0.5, el2: 2, el: 30, ext: 0.22, hz: 0.06 });
const P1 = loose(DP, [ // point blank: the shot throws her back on her heels
  [0.48, { ...FLY, hz: -0.1, lean: -12, we2: 20, ext2: 0.6 }],
  [0.62, { hz: -0.26, lean: -18, hy: 0.72, el2: 30, we2: 40, feet: 'lungeL', az: -110, el: 50, ext: 0.5 }],
  [0.82, { hz: -0.08, lean: 0, we2: 10 }]]);
const DK = drawn(38, { hy: 0.56, feet: 'kneelR', lean: -14, yaw: -52 });
const K1 = loose(DK, [ // skeet: on one knee, straight up, then she follows the arrow with her eyes
  [0.48, { ...FLY, el: -4, we2: -30 }],
  [0.7, { az2: 14, el2: 30, we2: -60, hy: 0.62, head: -24 }], [0.86, { hy: 0.8, feet: 'ready', head: 0 }]]);
// Clay Pigeon: up off the knee for the second, and the third over her shoulder on tiptoe, with a turn away from it before it lands.
const DK2 = drawn(44, { hy: 0.74, feet: 'lungeL', lean: -10, yaw: -50 }), DK3 = drawn(50, { hy: 0.95, feet: 'square', lean: -20, yaw: -56 });
const K2 = loose(DK2, [[0.48, { ...FLY, we2: -30 }], [0.7, { az: -150, el: 66, ext: 0.3, elbow: 0.7, az2: 10, el2: 40, we2: -20, head: -26 }], [0.86, { head: -10 }]]);
const K3 = loose(DK3, [[0.48, { ...FLY, we2: -34, hy: 0.98 }], [0.6, { turn: 150, hy: 0.88, lean: 0, head: 0, feet: 'crossR', az2: 60, el2: 0, we2: 0, az: -60, el: -20 }], [0.74, { turn: 200, yaw: 0, side: 6, az2: 70, el2: -30, feet: 'readyR' }], [0.84, { turn: 200, headYaw: 30 }], [0.96, { turn: 360, headYaw: 0 }]]);
const AIR = { hy: 0.98, feet: 'tuck' };
const DA = drawn(-22, { hy: 1.02, feet: 'split', roll: -26, lean: 10 });
const A1 = loose(DA, [ // from the air: she lies on her side in it, and the shot rolls her over backwards
  [0.48, { ...FLY, we2: -30, roll: -20 }],
  [0.66, { flip: -150, roll: 0, feet: 'ball', hy: 1.08 }], [0.86, { flip: -360, feet: 'tuck' }]], { end: AIR });

const H1 = choreo(SLAP, 1, [ // backhand with the bow
  [0.2, { az2: -70, el2: 20, ext2: 0.36, wz2: -30, we2: 0, az: -70, el: -20, ext: 0.4, yaw: -46, lean: 8, feet: 'crossL', cant2: 0 }],
  [0.35, { az2: -80, el2: 24, yaw: -52 }],
  [0.49, { az2: 16, el2: 0, ext2: 0.56, wz2: 10, we2: 0, yaw: -6, lean: 16, hy: 0.74, feet: 'lungeL' }],
  [0.64, { az2: 96, el2: -10, ext2: 0.5, wz2: 40, yaw: 16 }]]);
const H2 = choreo(SLAP, 1, [ // string slap: the bow goes over their head, the string is pulled back and let go in their face
  [0.2, { az2: 60, el2: 50, ext2: 0.5, wz2: -20, we2: 0, az: 10, el: 10, ext: 0.36, elbow: 0.4, yaw: 8, lean: -4, feet: 'lungeL', cant2: 0 }],
  [0.35, { az2: 4, el2: 16, ext2: 0.56, wz2: 0, we2: -10, az: -100, el: 40, ext: 0.24, elbow: 0.8, yaw: -56, lean: -10 }],
  [0.48, { az: -130, el: 10, ext: 0.5, elbow: 0.2, lean: 14, yaw: -40, hz: 0.06 }],
  [0.66, { az2: 20, el2: 40, ext2: 0.5, we2: -40, lean: 2 }]], { nock: [[0.24, 0.42]], from: { az2: 96, el2: -10, wz2: 40, feet: 'lungeL' } });
const H3 = choreo(SLAP, 1, [ // kick off: both feet into them, and a back flip away
  [0.2, { hy: 0.62, lean: 30, feet: 'together', az2: 80, el2: -30, ext2: 0.46, az: -80, el: -30, ext: 0.46, yaw: 0, cant2: 0 }],
  [0.36, { hy: 1.0, lean: -10, feet: 'ball' }],
  [0.49, { hy: 1.06, lean: -48, feet: 'dropkick', az2: 110, el2: 10, az: -110, el: 10, ext: 0.5, ext2: 0.5 }],
  [0.64, { hy: 1.2, lean: 10, flip: -150, feet: 'ball' }], [0.82, { flip: -360, hy: 1.0, feet: 'tuck' }]], { end: { hy: 0.9, feet: 'hang' } });
const LA = choreo(SLAP, 1, [ // scoop: the bow hooks under them and she lifts with a turn of the hips
  [0.2, { az2: 60, el2: -50, ext2: 0.44, wz2: 0, we2: 0, az: -50, el: 0, ext: 0.36, yaw: 30, lean: 34, hy: 0.58, feet: 'deepL', cant2: 0 }],
  [0.35, { az2: 50, el2: -54, lean: 34, hy: 0.6 }],
  [0.49, { az2: 0, el2: 30, ext2: 0.58, yaw: -20, lean: -6, hy: 0.96, feet: 'square' }],
  [0.62, { az2: -20, el2: 92, ext2: 0.56, lean: -18, hy: 1.04, feet: 'hang', az: -90, el: -40 }], [0.82, { hy: 0.88, feet: 'ready', lean: 0 }]]);
const AS = choreo(SLAP, 1, [ // both hands on the bow, down on their head
  [0.18, { az2: 10, el2: 96, ext2: 0.5, we2: 20, az: -10, el: 90, ext: 0.46, lean: -24, hy: 1.14, yaw: 0, feet: 'ball', cant2: 0 }],
  [0.35, { el2: 102, lean: -28, hy: 1.2, feet: 'split' }],
  [0.5, { az2: 4, el2: -20, ext2: 0.56, we2: 0, az: -8, el: -30, ext: 0.44, lean: 44, hy: 0.6, feet: 'kneelR' }], [0.74, { el2: -30, lean: 40, hy: 0.52 }]], { from: AIR });
const SW = choreo(SLAP, 1, [
  [0.2, { turn: -70, az2: -40, el2: 0, ext2: 0.4, yaw: -30, hy: 0.74, feet: 'crossL', cant2: 0 }],
  [0.36, { turn: 120, az2: 60, el2: 10, ext2: 0.54, feet: 'crossR' }],
  [0.5, { turn: 340, az2: 10, el2: 4, ext2: 0.58, wz2: 10, yaw: -10, lean: 12, feet: 'lungeL' }], [0.68, { turn: 380, az2: 70, wz2: 30 }], [0.84, { turn: 360 }]]);

export const BOW_CLIPS = { bow_L1: L1, bow_L2: L2, bow_L3: L3, bow_P1: P1, bow_K1: K1, bow_K2: K2, bow_K3: K3, bow_A1: A1, bow_H1: H1, bow_H2: H2, bow_H3: H3, bow_LA: LA, bow_AS: AS, bow_SW: SW,
  bow_charge: draw(D1), bow_L2_charge: draw(D2, { hy: 0.78, feet: 'lungeL' }), bow_L3_charge: draw(D3, { hy: 0.64, lean: 12, feet: 'deepL' }), bow_P1_charge: draw(DP, { hy: 0.7, feet: 'lungeL' }),
  bow_K1_charge: draw(DK, { hy: 0.6, feet: 'kneelR' }), bow_K2_charge: draw(DK2, { hy: 0.76, feet: 'lungeL', head: -20 }), bow_K3_charge: draw(DK3, { hy: 0.9, feet: 'square', head: -24 }), bow_A1_charge: draw(DA, { hy: 1, feet: 'hang' }, AIR) };
