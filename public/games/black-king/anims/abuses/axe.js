// abuses/axe.js: wood. An axe that will not come out, a tree that will, and the grindstone.
import { KITS } from '../weapons/kits.js';
import { choreo, victim, pair, on, hers, FLAT, FLAIL, LIMP } from './stage.js';
const K = KITS.axe, ONE = { ...K, mode: 'one' };

// 1. Stuck: it goes in. It does not come out. She puts a boot on its chest.
const v1 = victim(2.8, [[0.1, { head: -16, lean: -4 }], [0.18, { ...FLAIL, lean: -8 }], [0.225, { ...LIMP, hy: 0.62, lean: 12, head: 24, feet: 'wide' }], [0.34, { hy: 0.66, lean: 10 }], [0.4, { lean: 34, hy: 0.7, Z: 1.0 }], [0.46, { lean: 8, Z: 1.1 }], [0.52, { lean: 36, Z: 1.0 }], [0.6, { lean: 0, Z: 1.1, hy: 0.72 }], [0.72, { lean: -6 }], [0.755, { lean: 24 }], [0.8, { lean: -30, ...FLAIL, Y: 0.1, Z: 1.4 }], [0.9, { ...FLAT, Z: 2.2 }]],
  { ride: { bone: 'head', at: hers(() => a1, { hand: 'R', along: 0.98 }, [0, -0.1, 0]), from: 0.245, to: 0.745, soft: 0.02 } });
const stuck = { az: 0, el: 2, ext: 0.4, wz: 0, we: -4 };
const a1 = choreo(K, 2.8, [[0.1, { az: -10, el: 60, ext: 0.46, wz: 0, we: 40, lean: -6, feet: 'square' }], [0.17, { az: 0, el: 100, ext: 0.5, we: 70, lean: -26, hy: 0.98, feet: 'hang' }], [0.225, { ...stuck, lean: 22, hy: 0.78, feet: 'lungeL' }], [0.33, { ...stuck, lean: 16 }], [0.4, { ...stuck, ext: 0.3, lean: -22, hy: 0.72, hz: -0.08 }], [0.46, { ...stuck, lean: 12, hz: 0 }], [0.52, { ...stuck, ext: 0.3, lean: -24, hy: 0.7, hz: -0.1 }],
  [0.62, { ...stuck, lean: -6, hy: 0.86, hz: 0, feet: 'square' }], [0.71, { ...stuck, lean: -14, hy: 0.84 }], [0.77, { az: -20, el: 60, ext: 0.4, we: 40, lean: -30, hy: 0.78, hz: -0.3, feet: 'lungeL' }], [0.86, { lean: 10, hz: -0.2, hy: 0.76 }]],
{ samples: 64, grab: [{ part: 'foot.R', at: () => [-0.06, 0.92, 0.98], from: 0.62, to: 0.755, soft: 0.05 }] });

// 2. Timber: a cut from each side, one finger, and a hand to her mouth to warn the others.
const v2 = victim(3, [[0.08, { lean: 0 }], [0.14, { hy: 0.9, lean: 0, ...PINNEDish(), feet: 'together' }], [0.185, { side: 12, X: 0.05 }], [0.26, { side: 0, X: 0 }], [0.345, { side: -12, X: -0.05 }], [0.42, { side: 0, X: 0 }], [0.52, { side: 3 }], [0.6, { side: 0, flip: 0 }], [0.68, { flip: -4 }], [0.78, { flip: -20 }], [0.875, { ...FLAT, ...PINNEDish(), flip: -90, feet: 'together' }], [0.9, { Y: -0.6, flip: -84 }], [0.94, { Y: -0.74, flip: -90 }]]);
function PINNEDish() { return { az: -14, el: -84, az2: 14, el2: -84, ext: 0.48, ext2: 0.48, head: 0 }; }
const a2 = choreo(ONE, 3, [[0.09, { az: -120, el: -10, ext: 0.44, wz: -40, we: 0, az2: -60, el2: -10, ext2: 0.3, lean: 18, hy: 0.66, feet: 'wide' }], [0.18, { az: -6, el: -30, ext: 0.52, wz: 10, we: 14, az2: 0, el2: -30, ext2: 0.4, lean: 24, feet: 'lungeL' }], [0.24, { az: -4 }], [0.29, { az: 110, el: -10, wz: 40, we: 0, az2: 80, el2: -10, ext2: 0.42 }], [0.34, { az: 14, el: -30, ext: 0.52, wz: -20, we: 14, az2: 20, el2: -30, ext2: 0.4, feet: 'lungeR' }],
  [0.46, { az: -60, el: -40, ext: 0.44, wz: -20, we: 0, az2: 50, el2: -40, ext2: 0.4, lean: 0, hy: 0.88, feet: 'square' }], [0.56, { az2: 4, el2: 20, ext2: 0.4 }], [0.61, { az2: 0, el2: 10, ext2: 0.58, lean: 10 }], [0.7, { az2: 26, el2: 50, ext2: 0.26, lean: -12, head: -20, headYaw: 40, yaw: 20 }], [0.86, { lean: -10, headYaw: 40 }], [0.89, { hy: 0.8, headYaw: 0, head: 0, yaw: 0 }], [0.95, { az2: 60, el2: -40, ext2: 0.4 }]],
{ samples: 72, grab: [{ part: 'hand.L', at: on(() => v2, 'chest', [0, 0.05, -0.12]), from: 0.605, to: 0.63, soft: 0.04 }] });

// 3. Grindstone: hooked on the head of the axe, four turns, thrown up, and met on the way down.
const v3 = victim(2.8, [[0.1, { lean: 0 }], [0.18, { ...FLAIL, lean: 26, feet: 'hang', turn: 0 }], [0.26, { flip: -50, turn: 60 }], [0.36, { flip: -80, turn: 400 }], [0.62, { turn: 1440, flip: -80, ...FLAIL }], [0.67, { turn: 1440, flip: -120, Y: 1.6, Z: 1.2 }], [0.76, { Y: 4.2, flip: -500, Z: 1.2 }], [0.84, { Y: 3.4, flip: -660 }], [0.89, { Y: 0.9, flip: -790, Z: 1.4 }], [0.92, { ...FLAT, turn: 1440, flip: -808, Z: 1.5 }]],
  { ride: { bone: 'chest', at: hers(() => a3, { hand: 'R', along: 1.05 }), from: 0.17, to: 0.63, soft: 0.04 } });
const a3 = choreo(K, 2.8, [[0.08, { az: -110, el: 10, ext: 0.44, wz: -30, we: 10, lean: 6 }], [0.16, { az: 0, el: 4, ext: 0.54, wz: 0, we: 0, lean: 12, turn: 0, feet: 'lungeL' }], [0.26, { turn: 60, az: 0, el: 6, lean: -10, feet: 'crossL' }], [0.34, { turn: 330, feet: 'crossR', lean: -20, hy: 0.76 }], [0.42, { turn: 680, feet: 'crossL' }], [0.5, { turn: 1010, feet: 'crossR' }], [0.57, { turn: 1280, feet: 'crossL' }], [0.63, { turn: 1440, az: 0, el: 60, lean: -20, hy: 0.94, feet: 'square' }],
  [0.74, { el: 98, we: 60, lean: -24, head: -30 }], [0.84, { el: 104, we: 80, lean: -32, hy: 1.02, feet: 'hang' }], [0.91, { az: 0, el: -30, ext: 0.54, we: -14, lean: 48, hy: 0.54, head: 0, feet: 'deepL' }], [0.97, { hy: 0.6 }]], { samples: 72 });

export const ABUSES_AXE = { abuse_axe_1: pair(2.8, [0.225, 0.755], a1, v1), abuse_axe_2: pair(3, [0.18, 0.34, 0.875], a2, v2), abuse_axe_3: pair(2.8, [0.17, 0.35, 0.5, 0.91], a3, v3) };
