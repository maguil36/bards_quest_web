// abuses/whip.js: she plays with them. A carousel, a walk on the leash, and a spinning top.
import { KITS } from '../weapons/kits.js';
import { choreo, victim, pair, on, tie, pts, FLAT, PRONE, HANDS_KNEES, PINNED, CHOKE, LIMP, FLAIL } from './stage.js';
const K = KITS.whip, D = Math.PI / 180;

// 1. Lash Carousel: roped by the ankle, twice round over her head, and down.
const spin = (t) => { const u = Math.min(1, Math.max(0, (t - 0.24) / 0.5)); return 720 * u * u * (1.6 - 0.6 * u); };
const ringKeys = Array.from({ length: 25 }, (_, i) => { const t = 0.26 + (0.48 * i) / 24, a = spin(t); return [t, { X: Math.sin(a * D) * 2.3, Z: Math.cos(a * D) * 2.3, turn: a, Y: 0.9 + 0.5 * Math.min(1, i / 8), flip: -92 }]; });
const v1 = victim(2.4, [[0.1, { lean: 4 }], [0.18, { ...FLAIL, lean: -10 }], [0.22, { flip: -60, Y: 0.2, Z: 1.5, turn: 0, feet: 'together' }], ...ringKeys,
  [0.8, { X: 0, Z: 2.3, turn: 720, Y: 1.5, flip: -92 }], [0.86, { ...FLAT, X: 0, Z: 2.1, turn: 720 }], [0.9, { Y: -0.5 }], [0.95, { Y: -0.72 }]]);
const a1 = choreo(K, 2.4, [[0.06, { az: -100, el: 20, ext: 0.44, yaw: -10, lean: -6 }], [0.12, { az: 0, el: -10, ext: 0.56, wz: 0, we: 0, lean: 18, feet: 'lungeR' }], [0.2, { az: -60, el: 60, lean: -16, feet: 'square' }],
  [0.3, { az: 0, el: 86, ext: 0.48, we: 0, lean: 0, yaw: 0, hx: 0.06, feet: 'wide', az2: 80, el2: -10, ext2: 0.46 }], [0.4, { hx: -0.06, side: 6 }], [0.5, { hx: 0.06, side: -6 }], [0.6, { hx: -0.05, side: 6 }], [0.7, { hx: 0, side: 0, el: 92, lean: -12, hy: 0.92 }],
  [0.79, { el: 96, lean: -20, hy: 0.94 }], [0.86, { az: 0, el: -34, ext: 0.54, lean: 46, hy: 0.58, feet: 'deepR' }], [0.94, { hy: 0.62 }]],
{ samples: 60, taut: true, balls: () => [...pts([[0.05, -2, 1.6, -1.4], [0.12, 0.05, 0.2, 1.1]]), ...tie(on(() => v1, 'foot.L'), 0.14, 0.88, 60)] });

// 2. Leash Yank: down on all fours, her boot on its back, two smacks, and flattened.
const v2 = victim(2.4, [[0.1, { lean: -4 }], [0.2, { ...CHOKE, lean: -12, hy: 0.86 }], [0.32, { ...HANDS_KNEES, Z: 1.62 }], [0.4, { head: -50 }], [0.55, { side: 4 }], [0.6, { Y: -0.52, head: -10 }], [0.65, { Y: -0.4, head: -50 }], [0.74, { Y: -0.53, head: -10 }], [0.79, { Y: -0.4, head: -50 }], [0.88, { ...HANDS_KNEES, Z: 1.62 }], [0.92, { ...PRONE, Z: 1.62 }]]);
const back = on(() => v2, 'chest', [0, 0.14, 0]), rump = on(() => v2, 'hips', [0, 0.2, 0]);
const a2 = choreo(K, 2.4, [[0.06, { az: -110, el: 30, ext: 0.44, lean: -8 }], [0.13, { az: 0, el: 10, ext: 0.56, wz: 0, we: 0, lean: 14, feet: 'lungeR' }], [0.24, { az: -30, el: 10, ext: 0.34, lean: -10 }], [0.32, { az: -10, el: -50, ext: 0.4, lean: 26, hy: 0.68, feet: 'lungeL' }],
  [0.44, { az: -40, el: 34, ext: 0.42, lean: -6, hy: 0.88, feet: 'square', side: -6, az2: 70, el2: 60, ext2: 0.48 }], [0.54, { az2: 60, el2: 76, side: -4 }], [0.6, { az2: 24, el2: -24, ext2: 0.56, lean: 24, side: 8 }], [0.68, { az2: 64, el2: 74, lean: -2, side: -4 }], [0.74, { az2: 24, el2: -24, lean: 24, side: 8 }],
  [0.84, { az2: 90, el2: 20, lean: -8, side: 0, hy: 0.92 }], [0.92, { lean: 22, hy: 0.76, az2: 90, el2: -10 }]],
{ samples: 60, taut: true, grab: [{ part: 'foot.R', at: back, from: 0.42, to: 0.79 }, { part: 'foot.R', at: (t) => { const p = rump(t); return [p[0], p[1] + (t < 0.86 ? 0.5 : 0), p[2] - 0.5]; }, from: 0.85, to: 0.96, soft: 0.03 }],
  balls: () => [...pts([[0.05, -2, 1.8, -1.4]]), ...tie(on(() => v2, 'neck'), 0.14, 0.97)] });

// 3. Spinning Top: wound up in the rope, pulled, left to spin, and pushed over with one finger.
const v3 = victim(2.8, [[0.1, { lean: 0 }], [0.18, { ...PINNED, lean: 0, head: 0, hy: 0.9 }], [0.32, { turn: 0 }], [0.4, { turn: 540, side: 0, Y: 0.05 }], [0.5, { turn: 1500, side: 5 }], [0.6, { turn: 2340, side: -8 }], [0.7, { turn: 2800, side: 12, ...LIMP }],
  [0.78, { turn: 2880, side: -10, limp: 20, lean: 6, hy: 0.84, feet: 'wide' }], [0.84, { side: 6, limp: -16, lean: -4 }], [0.88, { lean: -8 }], [0.96, { ...FLAT, turn: 2880, Z: 1.4 }]], { prop: { id: 'rope', from: 0.17, to: 0.39 } });
const a3 = choreo(K, 2.8, [[0.06, { az: -120, el: 10, ext: 0.44, lean: 0 }], [0.13, { az: 30, el: 0, ext: 0.54, wz: 0, we: 0, lean: 12, feet: 'lungeR' }], [0.2, { az: -20, el: 14, ext: 0.4 }], [0.3, { az: -10, el: 6, ext: 0.52, lean: 14 }],
  [0.4, { az: -130, el: 24, ext: 0.52, lean: -14, yaw: -30, hy: 0.78, hz: -0.1, feet: 'deepR' }], [0.54, { az: -60, el: -50, ext: 0.44, lean: -4, yaw: 10, side: 8, hy: 0.88, feet: 'readyR', az2: 70, el2: -40, ext2: 0.26 }], [0.7, { side: 10, headYaw: 10, limp: 12 }],
  [0.8, { az2: 20, el2: 30, ext2: 0.4, side: 0, limp: 0 }], [0.87, { az2: 0, el2: 16, ext2: 0.58, lean: 16, feet: 'lungeL' }], [0.95, { az2: 80, el2: 0, lean: 0 }]],
{ samples: 60, taut: true, grab: [{ part: 'hand.L', at: on(() => v3, 'head', [0, 0.05, -0.16]), from: 0.86, to: 0.88, soft: 0.04 }],
  balls: () => [...pts([[0.05, -2, 1.4, -1.6]]), ...Array.from({ length: 13 }, (_, i) => ({ t: 0.12 + i * 0.012, ball: [Math.sin(i * 60 * D) * 0.34, 1.2 - i * 0.035, 1.1 - Math.cos(i * 60 * D) * 0.34] })), ...tie(on(() => v3, 'spine'), 0.27, 0.32, 6), ...pts([[0.4, -2.6, 1.6, 0.4], [0.48, -3, 0.6, -1.6]])] });

export const ABUSES_WHIP = { abuse_whip_1: pair(2.4, [0.2, 0.42, 0.62, 0.86], a1, v1), abuse_whip_2: pair(2.4, [0.32, 0.6, 0.74, 0.92], a2, v2), abuse_whip_3: pair(2.8, [0.16, 0.38, 0.87], a3, v3) };
