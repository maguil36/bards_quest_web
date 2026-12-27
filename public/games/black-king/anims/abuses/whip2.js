// abuses/whip2.js: seven more. Times are seconds (stage.js `scene`).
import { KITS } from '../weapons/kits.js';
import { pointAt } from '../fk.js';
import { scene, on, toVictim, FLAT, PRONE, HANDS_KNEES, CURL, PINNED, LIMP, FLAIL, SIT } from './stage.js';
const K = KITS.whip;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// A smooth path (Catmull-Rom) through [seconds, x, y, z] points, in her space.
const path = (keys, t) => {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
  const p0 = keys[Math.max(0, i - 1)], p1 = keys[i], p2 = keys[i + 1], p3 = keys[Math.min(keys.length - 1, i + 2)];
  const u = clamp((t - p1[0]) / (p2[0] - p1[0]), 0, 1);
  return [1, 2, 3].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * u * u * u));
};
// The whip end glides from one point track to another between t0 and t1 (seconds). Tracks take the fraction, as `on` does.
const glide = (fa, fb, t0, t1, u) => (t) => { const s = clamp((t * u - t0) / (t1 - t0), 0, 1), p = fa(t), q = fb(t); return p.map((v, i) => v + (q[i] - v) * s); };
const fixed = (x, y, z) => () => [x, y, z];

// 4. Yo-Yo: the rope round its waist, a jerk, and it bounces off the floor. Then once round the world.
const SW = [[2.3, 0, 0.9, 0.9], [2.5, 0.9, 1.6, 0.2], [2.7, 0.3, 2.5, -0.9], [2.9, -0.2, 3.0, -0.3], [3.0, -0.9, 2.0, 0.5], [3.1, 0, 0.9, 1.0], [3.2, 0, 0.2, 1.8]];
const BORED = { az: 0, el: 100, ext: 0.5, lean: -6, hy: 0.94, feet: 'square', az2: 110, el2: -20, ext2: 0.3, headYaw: 50 };
const VBALL = { ...CURL, Z: 0.9, Y: 0.9, flip: 0 };
const yoyo = scene('whip', 4, K, (S, D) => {
  const v = (b, o) => on(() => S.it, b, o);
  return {
    it: [[0.3, { lean: -4 }], [0.46, { lean: -16, head: -24, hy: 0.84 }], [0.62, { ...CURL, Z: 0.9, Y: -0.6 }], [0.7, { ...CURL, Z: 0.9, Y: -0.05 }], [0.9, { ...CURL, Z: 0.9, Y: 0.4 }],
      [1.1, VBALL], [1.35, { Y: 0.3, flip: -150 }], [1.6, { Y: -0.56, flip: -360 }], [1.85, { Y: -0.1, flip: -200 }], [2.1, VBALL],
      [2.5, { flip: -120 }], [2.7, { flip: -240 }], [2.9, { flip: -330 }], [3.0, { flip: -360 }], [3.1, { X: 0, Y: 0.9, Z: 1.0, flip: -520 }],
      [3.2, { ...PRONE, X: 0, Y: -0.72, Z: 1.8, flip: -630 }], [3.35, { Y: -0.52 }], [3.5, { Y: -0.72 }]],
    her: [[0.1, { az: -110, el: 30, ext: 0.44, lean: -8 }], [0.2, { az: 0, el: 10, ext: 0.56, wz: 0, we: 0, lean: 14, feet: 'lungeR' }], [0.36, { az: -30, el: 16, ext: 0.34, lean: -10, feet: 'readyR' }],
      [0.5, { az: -20, el: 30, ext: 0.46, lean: -16, hy: 0.8, feet: 'square' }], [0.7, { az: -10, el: 84, ext: 0.5, lean: -18, hy: 0.92 }], [0.9, { ...BORED, lean: -8, el: 100, az: -6 }],
      [1.1, BORED], [1.25, { el: 52, hy: 0.84, lean: -2 }], [1.32, { el: 112, hy: 0.96, lean: -10 }], [1.6, { lean: -12, el: 104 }], [1.85, { lean: -14, el: 102 }], [2.1, BORED],
      [2.3, { az: 20, el: 90, lean: -6 }], [2.55, { az: 100, el: 60 }], [2.8, { az: 180, el: 90 }], [3.0, { az: 260, el: 70 }], [3.1, { az: 340, el: 90 }],
      [3.2, { az: 10, el: 10, ext: 0.4, lean: 12, hy: 0.8 }], [3.4, { az: -20, el: 40, ext: 0.4, lean: -4, hy: 0.9 }], [3.6, { az: -10, el: 52, ext: 0.3, lean: -2, headYaw: -12 }],
      [3.85, { az: -10, el: 50, ext: 0.3, headYaw: -12 }], [4.2, { az: 40, el: 30, ext: 0.4, az2: 110, el2: -20, ext2: 0.3, lean: -6, headYaw: 0, feet: 'square', hy: 0.94 }]],
    ride: { bone: 'hips', at: (t) => toVictim(path(SW, t * D.duration)), from: 2.3, to: 3.1, soft: 0.1 },
    prop: { id: 'rope', from: 0.45, to: 3.3 },
    balls: ({ pts, tie }) => [...pts([[0.08, -2, 1.8, -1.4], [0.38, 0, 0.7, 0.4]]), ...tie(v('hips'), 0.45, 3.9, 80)]
  };
});

// 5. Tug of War: the end in its hands, a long pull, a stumble, and it lets go and sits back up.
const TUG_V = { az: 0, el: 0, ext: 0.4, az2: 20, el2: -10, ext2: 0.36, lean: -14, hy: 0.8, feet: 'wide', head: -14, headYaw: 0, Z: 1.1, Y: 0.06 };
const HB = { az: -20, el: 16, ext: 0.5, lean: -20, hy: 0.7, feet: 'wide', az2: 40, el2: 0, ext2: 0.3, headYaw: 0, pz: 0 };
const tug = scene('whip', 5, K, (S, D) => {
  const v = (b, o) => on(() => S.it, b, o);
  return {
    it: [[0.3, { headYaw: 0 }], [0.5, { ...TUG_V, lean: -10, headYaw: -30, head: -10 }], [0.7, { headYaw: 0, head: -20 }], [1.2, TUG_V], [1.45, { lean: -24, hy: 0.7, head: -10 }],
      [1.7, { Z: 0.8, lean: 4, hy: 0.84, az: -20, el: -10, ext: 0.4 }], [1.95, { Z: 1.0, lean: -18, hy: 0.72 }], [2.2, TUG_V], [2.5, { lean: -60, hy: 0.56, head: -30 }],
      [2.85, { lean: -60, flip: 0, Y: 0, Z: 1.1 }], [3.05, { flip: -260, Y: 0.6, Z: 2.4, lean: 0 }], [3.2, { flip: -400, Y: -0.3, Z: 3.2 }], [3.4, { ...SIT, flip: -360, Z: 3.2 }],
      [3.5, { ...FLAT, flip: -448, Z: 2.4 }]],
    her: [[0.1, { az: -120, el: 10, ext: 0.44, lean: 0 }], [0.3, { az: 30, el: 0, ext: 0.54, wz: 0, we: 0, lean: 12, feet: 'lungeR' }], [0.5, { az: -20, el: 14, ext: 0.46, lean: -8, hy: 0.8 }],
      [0.7, HB], [1.2, HB], [1.45, { az2: 60, el2: 90, ext2: 0.3, headYaw: 40, pz: 0.25, lean: -18 }], [1.62, { az: -6, el: 22, ext: 0.56, lean: 18, hy: 0.84, feet: 'lungeL' }],
      [1.8, { az2: 60, el2: 90, ext2: 0.3, lean: -6, hy: 0.72, pz: 0.25, feet: 'wide', az: -20, el: 16, ext: 0.5 }], [2.2, HB], [2.5, { az: -30, el: 24, ext: 0.5, lean: -40, hy: 0.6, feet: 'deepR' }],
      [2.6, { az2: 90, el2: 30, ext2: 0.4, headYaw: -20 }], [2.7, { az2: 90, el2: 60, ext2: 0.4 }], [2.8, { az2: 90, el2: 40, ext2: 0.4 }],
      [2.85, { az: -10, el: -10, ext: 0.3, lean: -10, hy: 0.84, feet: 'square' }], [3.25, { az: 0, el: 110, ext: 0.5, lean: -16, hy: 0.9, feet: 'square', az2: 110, el2: -20, ext2: 0.3, headYaw: 0 }],
      [3.45, { az: -20, el: -30, ext: 0.56, lean: 22, feet: 'lungeL', hy: 0.8 }], [3.7, { az: -10, el: -10, ext: 0.5, lean: 10, feet: 'square', hy: 0.9 }],
      [4.3, { az: 30, el: 20, ext: 0.4, az2: 100, el2: -20, ext2: 0.3, lean: -4, feet: 'ready', headYaw: 0, hy: 0.94, pz: 0 }]],
    balls: ({ pts, tie }) => [...pts([[0.08, -2, 1.8, -1.4]]), ...tie(v('hand.R'), 0.45, 3.3, 80), ...tie(glide(v('hand.R'), v('head'), 3.3, 3.5, D.duration), 3.3, 3.5, 6)]
  };
});

// 6. Puppet Show: its wrists on her rope, its arms copy hers, it slaps itself, bows, and gets dropped.
const PUP_V = { az: -70, el: 50, ext: 0.46, az2: 70, el2: 50, ext2: 0.46, lean: 0, hy: 0.7, feet: 'together', Y: 0.02, head: -10, headYaw: 20 };
const PUP_H = { az: -80, el: 50, ext: 0.46, az2: 80, el2: 50, ext2: 0.46, lean: -4, hy: 0.94, feet: 'together', py: 0.06, pz: 0.1 };
const puppet = scene('whip', 6, K, (S, D) => {
  const v = (b, o) => on(() => S.it, b, o);
  return {
    it: [[0.3, { lean: 0 }], [0.5, { ...PUP_V, lean: -8 }], [0.8, PUP_V], [1.1, PUP_V], [1.25, { az2: 70, el2: 80 }], [1.35, { az2: 0, el2: 30, ext2: 0.26, head: -30, headYaw: 30, feet: 'kickR' }],
      [1.5, { feet: 'together', headYaw: 20, head: -10 }], [1.6, { az: -10, el: 80, feet: 'kickL' }], [1.85, { az: -20, el: 28, ext: 0.26, head: -30, headYaw: -30 }], [2.1, PUP_V],
      [2.4, { lean: 60, side: 25, az: -10, el: -40, ext: 0.4, az2: 20, el2: -40, ext2: 0.4, hy: 0.7, head: -20, headYaw: 0 }], [2.7, { lean: 60, side: -25 }],
      [2.95, { lean: 0, side: 0, Y: 0.8, hy: 0.9, feet: 'hang', az: -70, el: 110, az2: 70, el2: 110, head: -20, headYaw: 0 }],
      [3.3, { ...PRONE, X: 0, Z: 1.1 }], [3.45, { Y: -0.5 }], [3.6, { Y: -0.72 }]],
    her: [[0.1, { az: -110, el: 30, ext: 0.44, lean: -8 }], [0.3, { az: 0, el: 10, ext: 0.56, wz: 0, we: 0, lean: 14, feet: 'lungeR' }], [0.5, { az: -30, el: 30, ext: 0.42, lean: -8 }],
      [0.8, PUP_H], [1.1, PUP_H], [1.25, { az: -80, el: 80 }], [1.35, { az: -20, el: 28, ext: 0.36 }], [1.5, { az: -80, el: 50, ext: 0.5 }], [1.6, { az2: 80, el2: 80 }],
      [1.85, { az2: 20, el2: 28, ext2: 0.36 }], [2.1, PUP_H], [2.4, { az: -40, el: -10, ext: 0.42, az2: 40, el2: -10, ext2: 0.42, lean: 10, hy: 0.84 }],
      [2.7, { az: -40, el: -10, az2: 40, el2: -10, lean: 10 }], [2.95, { az: -70, el: 110, ext: 0.5, az2: 70, el2: 110, ext2: 0.5, lean: -4, hy: 0.94, feet: 'together', py: 0.06 }],
      [3.3, { az: -70, el: -60, ext: 0.5, az2: 70, el2: -60, ext2: 0.5, lean: 20, hy: 0.82, py: 0 }], [3.7, { lean: 16, feet: 'crossL', az: -60, el: -20, az2: 60, el2: -20, hy: 0.9 }],
      [4.3, { lean: 4, feet: 'ready', az: -30, el: 20, ext: 0.4, az2: 30, el2: 20, ext2: 0.4, hy: 0.94, py: 0, pz: 0 }]],
    balls: ({ pts, tie }) => [...pts([[0.08, -2, 1.8, -1.4]]), ...tie(v('hand.R'), 0.45, 4.0, 90)]
  };
});

// 7. Kite: it goes up on the wind, she plays it, the wind stops and it comes down like a stone.
const KITE = { X: 0, Y: 2.0, Z: 2.0, flip: 70, az: -110, el: 10, ext: 0.5, az2: 110, el2: 10, ext2: 0.5, feet: 'wide', head: -10, headYaw: 0, side: 0, roll: 0, lean: 0 };
const LOOPH = { turn: 360, az: -10, el: 90, ext: 0.5, lean: -22, head: -30, hy: 0.9, feet: 'ready', az2: 40, el2: 40, ext2: 0.36, pz: 0 };
const kite = scene('whip', 7, K, (S, D) => {
  const v = (b, o) => on(() => S.it, b, o);
  return {
    it: [[0.3, { lean: 4 }], [0.5, { lean: -10, head: -24, hy: 0.8 }], [0.6, { lean: -20, hy: 0.8, Y: 0, Z: 1.1 }], [0.85, { Y: 1.2, Z: 2.0, flip: -30, lean: 0, hy: 0.94 }],
      [1.1, KITE], [1.2, KITE], [1.35, { X: -0.5, side: 20, roll: 20 }], [1.7, { X: 0, Y: 1.4, lean: 50, flip: 40, side: 0, roll: 0 }], [1.95, { X: 0.4, Y: 1.8, lean: 0, flip: 60, side: -20, roll: -20 }], [2.2, KITE],
      [2.4, { X: 0, side: 0, roll: 0, flip: 70 }], [2.6, { flip: 20, head: 40, headYaw: 0, az: -40, el: -20, az2: 40, el2: -20, feet: 'together', side: 0, roll: 0 }], [2.8, { headYaw: 30, feet: 'kickR' }],
      [2.95, { feet: 'kickL' }], [3.1, { feet: 'kickR' }], [3.15, { ...PRONE, X: 0, Y: -0.72, Z: 1.9, flip: 88, feet: 'wide' }], [3.3, { Y: -0.5 }], [3.45, { Y: -0.72 }]],
    her: [[0.1, { az: -110, el: 30, ext: 0.44, lean: -8 }], [0.3, { az: 0, el: 10, ext: 0.56, wz: 0, we: 0, lean: 14, feet: 'lungeR' }], [0.5, { az: -30, el: 20, ext: 0.4, lean: -10 }],
      [0.6, { az: -20, el: 40, ext: 0.5, lean: -6, turn: 0 }], [0.85, { turn: 180, az: -10, el: 60, ext: 0.5, lean: -4 }], [1.1, { turn: 360, az: -10, el: 110, ext: 0.5, lean: -16, hy: 0.9 }],
      [1.2, LOOPH], [1.45, { pz: -0.2, lean: -26, az2: 60, el2: 30, ext2: 0.36 }], [1.62, { pz: -0.2, az: -30, el: 10, ext: 0.56, lean: 24, hy: 0.7, feet: 'lungeL' }],
      [1.9, { pz: 0.1, az: -10, el: 100, ext: 0.5, lean: -10, hy: 0.9, feet: 'ready' }], [2.2, LOOPH], [2.4, { az2: 0, el2: 110, ext2: 0.3, az: -10, el: 40, ext: 0.4, lean: -14, head: -30, headYaw: 0 }],
      [2.6, { az2: 0, el2: 90, ext2: 0.3, head: -20 }], [2.8, { az2: 60, el2: 50, ext2: 0.4, head: -10, lean: -6 }], [3.1, { az: -30, el: 30, ext: 0.5, az2: 60, el2: 50, ext2: 0.4, lean: 6 }],
      [3.35, { az: -20, el: 10, ext: 0.5, lean: 8, feet: 'lungeL', hy: 0.84 }], [3.7, { az: -20, el: 40, ext: 0.42, lean: -6, feet: 'square', hy: 0.92 }], [4.0, { az: -30, el: 60, ext: 0.36, lean: -2, hy: 0.96 }],
      [4.2, { az: 40, el: 30, ext: 0.4, az2: 110, el2: -20, ext2: 0.3, lean: -6, feet: 'square' }]],
    grab: [{ part: 'foot.R', at: v('chest', [0, 0.12, 0]), from: 3.3, to: 3.6, soft: 0.08 }],
    balls: ({ pts, tie }) => [...pts([[0.08, -2, 1.6, -1.4]]), ...tie(v('chest'), 0.45, 3.5, 80), ...tie(glide(v('chest'), (t) => pointAt(S.her, 'hand.R', t), 3.5, 4.0, D.duration), 3.5, 4.0, 6)]
  };
});

// 8. Shoe Shine: her boot on its back, the whip over its head, and a long look at her reflection.
const VS = { ...HANDS_KNEES, Y: -0.3, Z: 1.0, turn: 0, head: -30, headYaw: 0, side: 0, roll: 0 };
const SH = { lean: 40, hy: 0.66, feet: 'square', az: -60, el: 10, ext: 0.5, az2: 40, el2: 20, ext2: 0.36, headYaw: 0 };
const SHL = { az: 30, el: 20, ext: 0.34, az2: 60, el2: 10, ext2: 0.5 };
const shoe = scene('whip', 8, K, (S, D) => {
  const v = (b, o) => on(() => S.it, b, o);
  return {
    it: [[0.3, { lean: 0 }], [0.42, { lean: -10, hy: 0.7, Z: 1.0 }], [0.5, VS], [0.8, VS], [1.2, VS], [1.3, { side: 14 }], [1.4, { side: -14, head: -44 }], [1.6, { side: 14, head: -30 }],
      [1.8, { side: -14, head: -44 }], [1.9, { side: 6, head: -30 }], [2.0, VS], [2.2, { head: -36 }], [2.7, { head: -36 }], [3.2, VS], [3.45, { Y: 1.0, Z: 2.5, flip: -300, head: 0 }],
      [3.7, { Y: 0.5, Z: 4.0, flip: -800 }], [4.0, { ...FLAT, Z: 4.8, flip: -1168 }]],
    her: [[0.1, { az: -110, el: 30, ext: 0.44, lean: -8 }], [0.25, { az: 0, el: 10, ext: 0.56, lean: 14, feet: 'readyR' }], [0.36, { feet: 'kickR', lean: -4, az: -20, el: 20 }],
      [0.5, { feet: 'square', az: -30, el: 20, ext: 0.42, lean: -6, hy: 0.9 }], [0.8, { feet: 'kickR', lean: 30, hy: 0.7, az: -30, el: 0, ext: 0.5 }], [1.2, SH], [1.4, { ...SH, ...SHL }],
      [1.6, SH], [1.8, { ...SH, ...SHL }], [2.0, SH], [2.2, { lean: 70, hy: 0.5, az: -30, el: -10, ext: 0.4, az2: 30, el2: 110, ext2: 0.3, head: -10, headYaw: 0, feet: 'square' }],
      [2.5, { az2: 30, el2: 120, ext2: 0.3, head: -10 }], [2.7, { headYaw: 0, head: 30 }], [2.8, { head: 12 }], [2.95, { feet: 'deepR', lean: 30, hy: 0.6 }],
      [3.1, { feet: 'deepR', lean: 20, hy: 0.7 }], [3.2, { feet: 'kickR', lean: -16, hy: 0.9, az: -20, el: 20, ext: 0.5 }], [3.5, { feet: 'ready', lean: -6, az: -40, el: 30, ext: 0.4, hy: 0.94, az2: 60, el2: 40, ext2: 0.3 }],
      [4.2, { feet: 'ready', lean: -4, az: 30, el: 20, ext: 0.4, az2: 110, el2: -20, ext2: 0.3, head: 0, headYaw: 0, hy: 0.94 }]],
    grab: [{ part: 'foot.R', at: v('chest', [0, 0.16, 0]), from: 0.8, to: 2.9, soft: 0.12 }, { part: 'foot.R', at: v('chest', [0, 0.1, -0.15]), from: 3.12, to: 3.24, soft: 0.04 }],
    balls: ({ pts, tie }) => [...pts([[0.08, -2, 1.8, -1.4], [0.6, 0.3, 0.6, 0.6]]), ...tie((t) => pointAt(S.her, 'hand.L', t), 0.8, 3.4, 60)]
  };
});

// 9. Return to Sender: wrapped up, turned round, squeezed, laid across her hands, and posted with a volley kick.
const ret = scene('whip', 9, K, (S, D) => {
  const v = (b, o) => on(() => S.it, b, o);
  return {
    it: [[0.3, { lean: 0 }], [0.45, { ...PINNED, lean: -6, hy: 0.84, head: -10 }], [0.7, { ...PINNED, lean: 0, hy: 0.88, Z: 1.1, head: 0 }], [1.0, { ...PINNED, turn: 0 }],
      [1.4, { ...PINNED, turn: 180, lean: -20, head: -30, Y: 0.1 }], [1.8, { ...PINNED, turn: 360, lean: 0, head: 0, Y: 0, Z: 1.1 }],
      [2.0, { ...PINNED, flip: -88, Y: -0.05, Z: 0.62, X: 0, lean: 0, hy: 0.9, feet: 'together', head: 0, turn: 360 }], [2.25, { headYaw: 40 }], [2.5, { flip: -60, Y: 0, head: -20 }],
      [2.65, { flip: -88, Y: -0.05, head: 0 }], [2.95, { Y: 0.9, Z: 0.8, turn: 360 }], [3.2, { Y: 0.9, Z: 0.6, turn: 540 }], [3.6, { Y: 2.2, Z: 5.0, turn: 1000 }], [4.2, { Y: 2.0, Z: 9.0, turn: 1440 }]],
    her: [[0.1, { az: -110, el: 30, ext: 0.44, lean: -8 }], [0.3, { az: 0, el: 10, ext: 0.56, lean: 14, feet: 'lungeR' }], [0.45, { az: -20, el: 24, ext: 0.44, lean: -14, feet: 'square' }],
      [0.7, { pz: 0.45, az: -40, el: 20, ext: 0.46, lean: 4, hy: 0.9, feet: 'ready' }], [1.0, { pz: 0.45, az: -40, el: 20, ext: 0.46, az2: 40, el2: 20, ext2: 0.46, lean: 6, hy: 0.9 }],
      [1.4, { az: 30, el: 30, ext: 0.4, az2: -30, el2: 30, ext2: 0.4, lean: -12, hy: 0.8 }], [1.8, { pz: 0.45, az: -40, el: 20, ext: 0.46, az2: 40, el2: 20, ext2: 0.46, lean: 6, hy: 0.9 }],
      [2.0, { pz: 0.45, az: -20, el: -40, ext: 0.5, az2: 20, el2: -40, ext2: 0.5, lean: 16, hy: 0.7 }], [2.45, { az2: 0, el2: 60, ext2: 0.4, lean: 4, hy: 0.9 }],
      [2.5, { az2: 0, el2: -22, ext2: 0.6, lean: 14 }], [2.75, { az: 0, el: 100, ext: 0.5, az2: 0, el2: 100, ext2: 0.5, lean: -10, hy: 0.9 }],
      [3.05, { az: -10, el: 100, ext: 0.5, az2: 0, el2: 100, ext2: 0.5, lean: -6, hy: 0.92, feet: 'deepL' }], [3.2, { az: -20, el: 20, ext: 0.5, lean: -22, feet: 'kickR', hy: 0.9 }],
      [3.5, { az: -10, el: 60, ext: 0.4, lean: -8, feet: 'ready', hy: 0.94 }], [4.0, { az: -10, el: 70, ext: 0.3, lean: -4 }], [4.2, { az: 20, el: 50, ext: 0.3, az2: 40, el2: -10, ext2: 0.3 }]],
    prop: [{ id: 'rope', from: 0.45, to: 4.3 }, { id: 'ropeLegs', from: 2.0, to: 4.3 }],
    grab: [{ part: 'hand.L', at: v('chest', [0.18, 0.2, -0.1]), from: 0.85, to: 1.9, soft: 0.12 }, { part: 'hand.L', at: v('hips', [0.2, -0.1, 0]), from: 2.0, to: 2.42, soft: 0.1 },
      { part: 'hand.R', at: v('hips', [-0.2, -0.1, 0]), from: 2.0, to: 2.8, soft: 0.1 }, { part: 'foot.R', at: v('hips', [0, 0.1, -0.1]), from: 3.1, to: 3.25, soft: 0.05 }],
    balls: ({ pts, tie }) => [...pts([[0.08, -2, 1.8, -1.4]]), ...tie(v('hips'), 0.45, 4.2, 90)]
  };
});

// 10. Limbo: the bar goes under, lower, lower, and she steps down onto its chest.
const LOOPV = { Z: 1.35, Y: 0, lean: -60, hy: 0.5, az: -80, el: 10, ext: 0.5, az2: 80, el2: 10, ext2: 0.5, feet: 'wide', head: -30, headYaw: 0, side: 0, roll: 0, flip: 0 };
const LIM = { az: -40, el: 8, ext: 0.56, lean: 4, hy: 0.94, feet: 'readyR', az2: 70, el2: -10, ext2: 0.3, headYaw: 0, pz: 0 };
const BAR = [0.75, 1.25, 1.0], LOW = [0.75, 0.45, 1.0];
const limbo = scene('whip', 10, K, (S, D) => {
  const v = (b, o) => on(() => S.it, b, o);
  return {
    it: [[0.3, { lean: 0 }], [0.45, { Z: 1.35, Y: 0.12, lean: -8, hy: 0.84, feet: 'wide', az: -40, el: 20, ext: 0.46 }], [0.7, { Y: 0.1, lean: -12, hy: 0.84 }], [1.0, LOOPV],
      [1.25, { side: 6, az: -70, az2: 70 }], [1.45, { Z: 1.1, side: -6, az: -90, az2: 90 }], [1.6, { Z: 1.0, lean: -70, hy: 0.42, head: -40, side: 0 }],
      [1.85, { Z: 1.35, lean: -60, hy: 0.5, head: -30 }], [2.1, LOOPV], [2.3, { lean: -60, hy: 0.46, head: -10, headYaw: 40, az: -90, az2: 90 }], [2.45, { headYaw: -40, head: -10 }],
      [2.6, { ...FLAT, flip: -88, Z: 0.5, X: 0, hy: 0.9 }], [2.9, { Z: 0.35 }], [3.3, { flip: -40, lean: 30, Y: -0.3, head: -20 }], [3.7, { flip: -88, Y: -0.72, Z: 0.5 }], [4.2, { ...FLAT, Z: 2.4 }]],
    her: [[0.1, { az: -110, el: 30, ext: 0.44, lean: -8 }], [0.3, { az: 0, el: 10, ext: 0.56, lean: 14, feet: 'lungeR' }], [0.5, { az: -30, el: 0, ext: 0.46, lean: -6, feet: 'square' }],
      [0.8, LIM], [1.1, LIM], [1.35, { hy: 0.9, lean: 8 }], [1.6, { el: -14, ext: 0.5, lean: 8, hy: 0.88 }], [1.85, { el: 0, ext: 0.56, lean: 4, hy: 0.94 }], [2.1, LIM],
      [2.3, { az: -40, el: -40, ext: 0.56, lean: 26, hy: 0.56, feet: 'wide' }], [2.5, { hy: 0.46, lean: 30, el: -60 }], [2.8, { az: -20, el: -30, ext: 0.46, lean: 12, hy: 0.6, feet: 'square' }],
      [2.95, { py: 0.9, feet: 'tuck', hy: 0.94, lean: 0, pz: 0.3, az: -10, el: 20, ext: 0.4, az2: 10, el2: 20, ext2: 0.4 }], [3.15, { py: 0.5, feet: 'tuck', pz: 0.45 }],
      [3.3, { py: 0, pz: 0.5, feet: 'square', lean: 12, hy: 0.9 }], [3.5, { feet: 'square', lean: 6 }], [3.7, { py: 0, pz: 0, feet: 'wide', lean: -4, az: -90, el: 12, ext: 0.5, az2: 90, el2: 12, ext2: 0.5, hy: 0.94 }],
      [4.2, { py: 0, pz: 0, feet: 'ready', lean: -4, az: -90, el: 12, ext: 0.5, az2: 90, el2: 12, ext2: 0.5, hy: 0.94, turn: 0 }]],
    grab: [{ part: 'foot.L', at: v('chest', [0.12, 0.05, 0]), from: 3.2, to: 3.55, soft: 0.06 }, { part: 'foot.R', at: v('chest', [-0.12, 0.05, 0]), from: 3.2, to: 3.55, soft: 0.06 }],
    balls: ({ pts, tie }) => [...pts([[0.08, -2, 1.8, -1.4]]), ...tie(v('shin.L'), 0.45, 0.6, 6), ...pts([[0.8, ...BAR]]),
      ...tie(glide(fixed(...BAR), v('chest'), 1.3, 1.45, D.duration), 1.3, 1.45, 6), ...tie(v('chest'), 1.45, 1.75, 12),
      ...tie(glide(v('chest'), fixed(...BAR), 1.75, 2.1, D.duration), 1.75, 2.1, 12), ...pts([[2.3, ...LOW]]),
      ...tie(glide(fixed(...LOW), v('neck'), 2.4, 2.5, D.duration), 2.4, 2.5, 6), ...tie(v('neck'), 2.5, 4.2, 40)]
  };
});

export default { abuse_whip_4: yoyo, abuse_whip_5: tug, abuse_whip_6: puppet, abuse_whip_7: kite, abuse_whip_8: shoe, abuse_whip_9: ret, abuse_whip_10: limbo };
