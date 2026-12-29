// bow.js: every bow clip. The bow is in her left hand. A `_charge` clip draws the string and holds; the move's own clip is
// the release: the string hand flies back, the bow tips, and each shot ends in its own flourish. `nock`: see render/rig.js.
import { choreo } from '../choreo.js';
import { KITS } from './kits.js';
const K = KITS.bow;
const SLAP = { ...K, edge: 'cut', follow: 0.5 };   // striking with the bow: its limb leads the cut
// Full draw. `up` tips the whole aim, `o` changes the body.
export const drawn = (up = 0, o = {}) => ({ yaw: -64, lean: -2, hy: 0.84, feet: 'ready', az2: 2, el2: 15 + up, ext2: 0.62, wz2: -2, we2: -15, cant2: -8, az: -116, el: 62 - up * 0.6, ext: 0.21, wz: 116, we: 0, elbow: 0.75, head: -up * 0.5, headYaw: 4, ...o });
// Reach back for an arrow, lay it on the string, draw.
export const draw = (D, o = {}, from) => choreo(K, 1, [
  [0.2, { az: -150, el: 66, ext: 0.3, elbow: 0.7, yaw: -40, az2: 14, el2: -8, ext2: 0.5, we2: 0, ...o }],
  [0.42, { az: -6, el: 4, ext: 0.4, wz: 6, we: 0, elbow: 0.3, yaw: -50, az2: 4, el2: 6, ext2: 0.56, wz2: -4, we2: -4, ...o }],
  [0.8, D], [0.97, D]], { from, end: D, nock: [[0.42, 1]], samples: 32 });
export const loose = (D, keys, opts = {}) => choreo(opts.kit || K, 1, [[0.34, D], ...keys], { from: D, nock: [[0, 0.4]], ...opts });
export const FLY = { az: -128, el: 24, ext: 0.46, elbow: 0.3 };   // where the string hand ends when it lets go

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

// Bow Bash: one quick poke with the lower limb of the bow at arm's length, then back.
const H1 = choreo(SLAP, 1, [
  [0.2, { az2: -30, el2: 14, ext2: 0.46, wz2: -10, we2: 0, az: -60, el: -20, ext: 0.4, yaw: -30, lean: 6, feet: 'ready', cant2: 0 }],
  [0.36, { az2: -36, el2: 16, ext2: 0.5, yaw: -36, lean: 8 }],
  [0.46, { az2: 20, el2: 4, ext2: 0.6, wz2: 10, we2: 0, yaw: -6, lean: 14, hy: 0.8, feet: 'lungeL' }],
  [0.62, { az2: 40, el2: 0, ext2: 0.5, wz2: 20, yaw: 10, lean: 6 }]]);
// Shooting Star: floating flat on her back with her legs crossed over her toes; the shot rolls her slowly backwards.
const ZLEGS = [[0.02, 0.9, 0.5], [-0.06, 0.82, 0.42]];
const DZ = drawn(0, { yaw: -40, lean: -80, hy: 1.0, feet: ZLEGS, az: -100, el: 30, ext: 0.3, az2: 0, el2: 6, ext2: 0.62, cant2: -8 });
const Z1 = loose(DZ, [
  [0.48, { ...FLY, we2: -20, lean: -84 }],
  [0.7, { flip: -180, roll: 0, lean: -80, feet: 'ball', hy: 1.0 }],
  [0.9, { flip: -360, lean: -40, feet: 'tuck', hy: 0.98 }]], { end: AIR });
const Z1c = draw(DZ, { hy: 1.0, feet: ZLEGS, lean: -80 }, AIR);
const SW = choreo(SLAP, 1, [
  [0.2, { turn: -70, az2: -40, el2: 0, ext2: 0.4, yaw: -30, hy: 0.74, feet: 'crossL', cant2: 0 }],
  [0.36, { turn: 120, az2: 60, el2: 10, ext2: 0.54, feet: 'crossR' }],
  [0.5, { turn: 340, az2: 10, el2: 4, ext2: 0.58, wz2: 10, yaw: -10, lean: 12, feet: 'lungeL' }], [0.68, { turn: 380, az2: 70, wz2: 30 }], [0.84, { turn: 360 }]]);

export const BOW_CLIPS = { bow_L1: L1, bow_L2: L2, bow_L3: L3, bow_P1: P1, bow_K1: K1, bow_K2: K2, bow_K3: K3, bow_A1: A1, bow_H1: H1, bow_Z1: Z1, bow_Z1_charge: Z1c, bow_SW: SW,
  bow_charge: draw(D1), bow_L2_charge: draw(D2, { hy: 0.78, feet: 'lungeL' }), bow_L3_charge: draw(D3, { hy: 0.64, lean: 12, feet: 'deepL' }), bow_P1_charge: draw(DP, { hy: 0.7, feet: 'lungeL' }),
  bow_K1_charge: draw(DK, { hy: 0.6, feet: 'kneelR' }), bow_K2_charge: draw(DK2, { hy: 0.76, feet: 'lungeL', head: -20 }), bow_K3_charge: draw(DK3, { hy: 0.9, feet: 'square', head: -24 }), bow_A1_charge: draw(DA, { hy: 1, feet: 'hang' }, AIR) };
