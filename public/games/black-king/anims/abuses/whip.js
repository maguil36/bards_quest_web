// abuses/whip.js: she plays with them. A ride, a bad dog and a spinning top. Times are seconds (stage.js `scene`).
import { KITS } from '../weapons/kits.js';
import { choreo, victim, pair, scene, on, tie, pts, FLAT, PRONE, HANDS_KNEES, KNEEL, PINNED, CHOKE, LIMP, FLAIL } from './stage.js';
const K = KITS.whip, D = Math.PI / 180;

// 1. Giddy Up: reins, saddle, rodeo. She stands up on its back, somersaults off, and pulls it over her shoulder.
const seat = [[0.34, 0.24, 0.12], [-0.34, 0.24, 0.12]], BUCK = { flip: 62, Y: -0.3, head: -56 };
const giddyUp = scene('whip', 1, K, (S) => ({
  it: [[0.25, { lean: -4 }], [0.42, { ...CHOKE, lean: -12, hy: 0.86 }], [0.6, { ...HANDS_KNEES, Z: 1.62, turn: 0 }], [0.95, { head: -46 }], [1.2, { Y: -0.5, head: -6 }],
    [1.4, { Y: -0.42, flip: 82, head: -30, turn: 0 }], [1.6, { ...BUCK, turn: 12 }], [1.8, { Y: -0.48, flip: 94, head: -8, turn: 0 }], [2, { ...BUCK, turn: -12 }], [2.2, { Y: -0.42, flip: 82, head: -30, turn: 0 }],
    [2.45, { Y: -0.44, head: -50 }], [2.8, { Y: -0.46 }], [2.88, { ...PRONE, Z: 1.62 }], [3.3, { ...PRONE, Z: 1.62 }], [3.46, { flip: 170, Y: 0.55, Z: 1.35, ...FLAIL }], [3.62, { ...FLAT, flip: 272, Z: 1.25 }], [3.72, { Y: -0.58 }], [3.82, { Y: -0.72 }]],
  her: [[0.1, { az: -110, el: 30, ext: 0.44, lean: -8 }], [0.28, { az: 0, el: 10, ext: 0.56, wz: 0, we: 0, lean: 14, feet: 'lungeR' }], [0.45, { az: -30, el: 16, ext: 0.34, lean: -10 }], [0.6, { az: -8, el: -50, ext: 0.42, lean: 26, hy: 0.68, feet: 'lungeL' }],
    [0.8, { hy: 0.6, lean: 30, feet: 'together', az: -20, el: -20, turn: 0, py: 0, pz: 0, flip: 0 }], [1, { py: 0.9, pz: 0.8, hy: 0.94, turn: 110, lean: 6, feet: 'split', az2: 90, el2: 30, ext2: 0.5 }], [1.2, { py: 0.1, pz: 1.6, hy: 0.6, turn: 180, feet: seat, lean: 10, az: -6, el: -14, ext: 0.44 }],
    [1.4, { lean: -4, az2: 60, el2: 74, ext2: 0.52, el: -8, ext: 0.42, side: 0 }], [1.6, { lean: -26, az2: 110, el2: 44, el: 20, ext: 0.3, side: 6 }], [1.8, { lean: 20, az2: 40, el2: 88, el: -22, ext: 0.5, side: 0 }], [2, { lean: -26, az2: 110, el2: 44, el: 20, ext: 0.3, side: -6 }], [2.2, { lean: -4, az2: 60, el2: 74, el: -8, ext: 0.42, side: 0, py: 0.1, pz: 1.6, hy: 0.6, feet: seat }],
    [2.45, { py: 0.62, pz: 1.62, hy: 0.86, feet: 'square', lean: -4, az: -60, el: 0, ext: 0.4, az2: 90, el2: 10 }], [2.72, { hy: 0.62, lean: 26, az2: 60, el2: -40 }], [2.86, { hy: 0.94, py: 0.62, lean: 0, flip: 0, feet: 'together', az2: 60, el2: 70 }],
    [3.06, { py: 1.5, pz: 0.75, flip: 190, feet: 'ball' }], [3.26, { py: 0, pz: 0, flip: 360, hy: 0.62, lean: 24, feet: 'wide', az: -20, el: 66, ext: 0.44, az2: 10, el2: 60, ext2: 0.44 }], [3.32, { hy: 0.7, lean: 6 }], [3.48, { az: -8, el: -40, ext: 0.54, az2: 8, el2: -40, ext2: 0.5, lean: 50, hy: 0.6, feet: 'deepL' }], [3.7, { hy: 0.64, turn: 180 }], [3.95, { hy: 0.88, lean: -4, feet: 'square', az2: 60, el2: -50, turn: 180, headYaw: 40 }]],
  herRide: { bone: 'hips', at: on(() => S.it, 'spine', [0, 0.2, 0.06]), from: 1.18, to: 2.24, soft: 0.14 },
  balls: ({ pts, tie }) => [...pts([[0.08, -2, 1.8, -1.4]]), ...tie(on(() => S.it, 'neck'), 0.34, 3.85, 70)]
}));

// 2. Bad Dog: on its knees at the end of a short leash, slapped both ways, patted, and pulled into her boot.
const slap = (yaw) => ({ headYaw: yaw, yaw: yaw * 0.45, side: yaw * -0.14, ...LIMP }), UP = { headYaw: 0, yaw: 0, side: 0, head: -10, lean: 0, ...CHOKE };
const WIND = { az2: 104, el2: 16, ext2: 0.54, yaw: 14, lean: 0 };
const badDog = scene('whip', 2, K, (S) => ({
  it: [[0.25, { lean: -4 }], [0.38, { ...CHOKE, lean: -14, hy: 0.86 }], [0.55, { ...KNEEL, lean: 26, Z: 0.98 }], [0.8, { lean: -4, head: -24 }], [1.2, UP], [1.38, UP], [1.46, slap(58)], [1.66, { ...UP, headYaw: 16 }], [1.78, { ...UP, headYaw: 8 }], [1.86, slap(-58)], [1.95, UP], [2, UP],
    [2.24, { head: -4 }], [2.32, { head: 12, lean: 6 }], [2.4, { head: -4, lean: 0 }], [2.48, { head: 12, lean: 6 }], [2.7, { head: -20, lean: -4, hy: 0.5 }], [2.86, { hy: 0.74, lean: 30, feet: 'hang', Z: 0.94, Y: 0.1 }], [2.95, { lean: 16, Z: 0.92, head: -10 }],
    [3.05, { lean: -24, head: -40, flip: -40, Y: 0.4, Z: 1.7, ...FLAIL }], [3.27, { flip: -84, Y: 0.35, Z: 3, lean: 0 }], [3.33, { head: 60, ...CHOKE }], [3.5, { ...FLAT, Z: 2.6 }]],
  her: [[0.1, { az: -110, el: 30, ext: 0.44, lean: -8 }], [0.26, { az: 0, el: 10, ext: 0.56, wz: 0, we: 0, lean: 14, feet: 'lungeR' }], [0.4, { az: -30, el: 16, ext: 0.34, lean: -10 }], [0.55, { az: -14, el: -46, ext: 0.4, lean: 22, hy: 0.72, feet: 'lungeL' }], [0.85, { az: -60, el: 34, ext: 0.4, lean: -6, hy: 0.88, feet: 'square' }],
    [1.2, WIND], [1.34, { ...WIND, az2: 112, yaw: 20 }], [1.42, { az2: 0, el2: -10, ext2: 0.54, yaw: -8, lean: 16 }], [1.56, { az2: -50, el2: 0, ext2: 0.44, yaw: -26 }], [1.72, { az2: -56, el2: 6, yaw: -28, lean: 4 }], [1.82, { az2: 6, el2: -10, ext2: 0.54, yaw: 4, lean: 14 }], [2, WIND],
    [2.2, { az2: 0, el2: 10, ext2: 0.44, yaw: 0, lean: 14, head: 12 }], [2.5, { lean: 14 }], [2.66, { az2: 80, el2: 0, ext2: 0.5, lean: -8, head: 0, az: -50, el: 0, ext: 0.5, feet: 'ready' }], [2.8, { az: -110, el: 26, ext: 0.44, lean: -18, feet: 'stompR' }], [2.95, { feet: 'kickR', lean: -28, hy: 0.9 }], [3.1, { feet: 'kickR', lean: -24 }],
    [3.24, { feet: 'lungeL', az: 0, el: 6, ext: 0.54, lean: 6, hy: 0.8 }], [3.34, { az: -40, el: 14, ext: 0.3, lean: -18, feet: 'deepR' }], [3.7, { az: -50, el: -40, ext: 0.42, lean: 0, hy: 0.88, feet: 'readyR', az2: 60, el2: -50, ext2: 0.3, side: 6 }]],
  grab: [{ part: 'hand.L', at: on(() => S.it, 'head', [0.12, 0.08, -0.02]), from: 1.4, to: 1.42, soft: 0.07 }, { part: 'hand.L', at: on(() => S.it, 'head', [-0.12, 0.08, -0.02]), from: 1.81, to: 1.83, soft: 0.07 },
    { part: 'hand.L', at: on(() => S.it, 'head', [0, 0.24, 0]), from: 2.22, to: 2.5, soft: 0.1 }, { part: 'foot.R', at: on(() => S.it, 'head', [0, 0.04, -0.14]), from: 2.93, to: 3, soft: 0.08 }],
  balls: ({ pts, tie }) => [...pts([[0.08, -2, 1.8, -1.4]]), ...tie(on(() => S.it, 'neck'), 0.32, 3.55, 60)]
}));

// 3. Spinning Top: wound up in the rope and pulled. Every time it slows down she whips it round again.
const LASH = { az: -112, el: 22, ext: 0.46, lean: -6, yaw: -12 }, CRACK = { az: 16, el: -14, ext: 0.56, lean: 16, yaw: 6 };
const top = scene('whip', 3, K, (S) => ({
  it: [[0.25, { lean: 0 }], [0.45, { ...PINNED, lean: 0, head: 0, hy: 0.9 }], [0.95, { turn: 0 }], [1.05, { turn: 90, side: 4 }], [1.3, { turn: 720, side: 6, az: -88, el: 0, az2: 88, el2: 0, ext: 0.52, ext2: 0.52 }], [1.7, { turn: 1260, side: -6 }], [2.1, { turn: 1800, side: 6, az: -88, el: 0, az2: 88, el2: 0 }],
    [2.4, { turn: 2140, side: -8 }], [2.75, { turn: 2420, side: 12, ...LIMP }], [3, { turn: 2520, side: -12, limp: 20, lean: 8, hy: 0.84, feet: 'wide' }], [3.18, { side: 10, limp: -18, lean: -4 }], [3.32, { side: 0, limp: 0, lean: -8 }], [3.6, { ...FLAT, turn: 2520, Z: 1.4 }]],
  her: [[0.1, { az: -120, el: 10, ext: 0.44, lean: 0 }], [0.3, { az: 30, el: 0, ext: 0.54, wz: 0, we: 0, lean: 12, feet: 'lungeR' }], [0.5, { az: -20, el: 14, ext: 0.4 }], [0.85, { az: -10, el: 6, ext: 0.52, lean: 16, feet: 'lungeL' }], [1.05, { az: -130, el: 24, ext: 0.52, lean: -14, yaw: -30, hy: 0.78, feet: 'deepR' }],
    [1.3, { ...LASH, hy: 0.84, feet: 'lungeR' }], [1.5, CRACK], [1.7, LASH], [1.9, CRACK], [2.1, { ...LASH, hy: 0.84 }], [2.4, { az: -60, el: -50, ext: 0.44, lean: -4, yaw: 10, side: 8, hx: 0.05, hy: 0.88, feet: 'readyR', az2: 70, el2: -40, ext2: 0.26 }], [2.7, { headYaw: -30, head: -14 }], [3, { headYaw: 0, head: 0 }],
    [3.16, { az2: 20, el2: 30, ext2: 0.4, side: 0, hx: 0 }], [3.35, { az2: 0, el2: 16, ext2: 0.58, lean: 16, feet: 'lungeL', yaw: 0 }], [3.6, { az2: 50, el2: 30, ext2: 0.3, lean: 0, feet: 'square' }], [3.8, { az2: 80, el2: 0, ext2: 0.44 }]],
  grab: [{ part: 'hand.L', at: on(() => S.it, 'head', [0, 0.05, -0.16]), from: 3.32, to: 3.38, soft: 0.1 }],
  balls: ({ pts, tie }) => [...pts([[0.08, -2, 1.4, -1.6]]), ...pts(Array.from({ length: 13 }, (_, i) => [0.28 + i * 0.03, Math.sin(i * 60 * D) * 0.34, 1.2 - i * 0.035, 1.1 - Math.cos(i * 60 * D) * 0.34])), ...tie(on(() => S.it, 'spine'), 0.68, 0.92, 6),
    ...pts([[1.08, -2.6, 1.6, 0.4], [1.3, -2.4, 1.5, -1.4], [1.42, -1.4, 0.9, 1.4], [1.5, 0.1, 0.8, 0.95], [1.58, 1.4, 0.6, 1.1], [1.7, -2.4, 1.5, -1.4], [1.82, -1.4, 0.9, 1.4], [1.9, 0.1, 0.8, 0.95], [1.98, 1.4, 0.6, 1.1], [2.1, -2.4, 1.5, -1.4], [2.35, -1, 0.1, 0.4]])],
}));

// Two fraymotifs use this one: roped by the ankle, twice round over her head, and down.
const spin = (t) => { const u = Math.min(1, Math.max(0, (t - 0.24) / 0.5)); return 720 * u * u * (1.6 - 0.6 * u); };
const ringKeys = Array.from({ length: 25 }, (_, i) => { const t = 0.26 + (0.48 * i) / 24, a = spin(t); return [t, { X: Math.sin(a * D) * 2.3, Z: Math.cos(a * D) * 2.3, turn: a, Y: 0.9 + 0.5 * Math.min(1, i / 8), flip: -92 }]; });
const v1 = victim(2.4, [[0.1, { lean: 4 }], [0.18, { ...FLAIL, lean: -10 }], [0.22, { flip: -60, Y: 0.2, Z: 1.5, turn: 0, feet: 'together' }], ...ringKeys,
  [0.8, { X: 0, Z: 2.3, turn: 720, Y: 1.5, flip: -92 }], [0.86, { ...FLAT, X: 0, Z: 2.1, turn: 720 }], [0.9, { Y: -0.5 }], [0.95, { Y: -0.72 }]]);
const a1 = choreo(K, 2.4, [[0.06, { az: -100, el: 20, ext: 0.44, yaw: -10, lean: -6 }], [0.12, { az: 0, el: -10, ext: 0.56, wz: 0, we: 0, lean: 18, feet: 'lungeR' }], [0.2, { az: -60, el: 60, lean: -16, feet: 'square' }],
  [0.3, { az: 0, el: 86, ext: 0.48, we: 0, lean: 0, yaw: 0, hx: 0.06, feet: 'wide', az2: 80, el2: -10, ext2: 0.46 }], [0.4, { hx: -0.06, side: 6 }], [0.5, { hx: 0.06, side: -6 }], [0.6, { hx: -0.05, side: 6 }], [0.7, { hx: 0, side: 0, el: 92, lean: -12, hy: 0.92 }],
  [0.79, { el: 96, lean: -20, hy: 0.94 }], [0.86, { az: 0, el: -34, ext: 0.54, lean: 46, hy: 0.58, feet: 'deepR' }], [0.94, { hy: 0.62 }]],
{ samples: 60, taut: true, balls: () => [...pts([[0.05, -2, 1.6, -1.4], [0.12, 0.05, 0.2, 1.1]]), ...tie(on(() => v1, 'foot.L'), 0.14, 0.88, 60)] });


export const MOTIF_CLIPS = { motif_carousel: pair(2.4, [0.2, 0.42, 0.62, 0.86], a1, v1) };
export const ABUSES_WHIP = { abuse_whip_1: giddyUp, abuse_whip_2: badDog, abuse_whip_3: top };
