// dualKnife.js: the 13 dual knife attack clips, named by the `clip` field in data/weapons/dualKnife.js.
// Each frame is [H, n, o]: H is the lead knife's hand, n the blade direction, o.hL the off hand. Knives alternate:
// clips built with `left` are the mirror of the right-handed frames, so the knife is in the left hand.
import { READY, mirror, key, clip } from '../author.js';
import { frame, sequence } from './frames.js';

const KW = { two: false };
const LUNGE = { 'foot.R': [-0.12, 0.07, 0.5], 'foot.L': [0.12, 0.07, -0.05] };

// Clip from four frames (wind-up, contact start, contact end, settle), as in frames.js attack().
function knifeClip(f, left = false) {
  const S = (o) => (left ? mirror(frame(KW, ...o)) : frame(KW, ...o));
  const w = S(f.w), c = S(f.c), h = S(f.h), s = S(f.s || f.h);
  return clip(1, [
    key(0, READY, 'out'),
    key(0.18, w, 'inOut'),
    key(0.35, c, 'in'),
    key(0.5, h, 'out'),
    key(0.74, s, 'inOut'),
    key(1, READY, 'inOut')
  ]);
}

// Right knife cuts down across the body, then the left knife returns it.
const L1 = { w: [[-0.6, 1.6, -0.1], [0.2, -0.5, 0.85], { yaw: -18, lean: 2, hL: [0.3, 1.2, 0.1] }],
  c: [[0.2, 1.25, 0.85], [0.5, -0.5, 0.7], { yaw: 6, lean: 10, hL: [0.1, 0.9, 0.7] }],
  h: [[0.7, 0.85, 0.7], [0.6, -0.7, 0.4], { yaw: 20, lean: 18, hipY: 0.86, feet: LUNGE, hL: [0.1, 0.6, 0.6] }] };
// Stab: the right knife is drawn back, then driven straight in.
const L3 = { w: [[-0.45, 1.25, -0.2], [0.1, -0.1, -0.9], { yaw: -8, lean: -4, hL: [0.3, 1.1, 0.0] }],
  c: [[-0.1, 1.3, 0.9], [0, 0, 1], { yaw: 4, lean: 8, hL: [0.2, 1.2, 0.5] }],
  h: [[0.0, 1.25, 1.05], [0.05, 0, 1], { yaw: 4, lean: 14, hipY: 0.84, feet: LUNGE, hL: [0.2, 1.1, 0.7] }] };
// Rising reverse slash from low to high.
const L4 = { w: [[-0.8, 0.9, -0.4], [-0.3, 0.5, 0.8], { yaw: -14, lean: -4, hL: [0.3, 1.0, 0.0] }],
  c: [[-0.1, 1.4, 0.9], [0.2, 0.7, 0.7], { yaw: 6, lean: 14, hL: [0.3, 1.0, 0.6] }],
  h: [[0.5, 2.0, 0.9], [0.4, 0.8, 0.4], { yaw: 16, lean: 26, hipY: 0.84, feet: LUNGE, hL: [0.3, 1.3, 0.5] }] };
// Dashing cross: both knives swing across each other.
const H1 = { w: [[-0.8, 1.4, -0.5], [0.4, -0.3, 0.85], { yaw: -16, lean: -2, hL: [0.8, 1.4, -0.5] }],
  c: [[0.2, 1.1, 1.0], [0.5, -0.5, 0.7], { yaw: 4, lean: 12, hL: [-0.2, 1.1, 1.0] }],
  h: [[0.8, 0.9, 0.7], [0.6, -0.6, 0.5], { yaw: 16, lean: 16, hipY: 0.84, feet: LUNGE, hL: [-0.6, 0.9, 0.7] }] };
// Both knives drive forward together.
const E2 = { w: [[-0.6, 1.2, -0.3], [0, 0, -1], { yaw: -6, lean: -4, hL: [0.6, 1.2, -0.3] }],
  c: [[-0.2, 1.3, 1.0], [0, 0, 1], { yaw: 0, lean: 8, hL: [0.2, 1.3, 1.0] }],
  h: [[-0.15, 1.25, 1.05], [0, 0, 1], { yaw: 0, lean: 14, hipY: 0.84, feet: LUNGE, hL: [0.15, 1.25, 1.05] }] };
// Low cross-slash that rises to the left.
const E1 = { w: [[-0.6, 0.7, -0.2], [0.3, 0.7, 0.6], { yaw: -14, lean: 4, hL: [0.4, 0.9, -0.1] }],
  c: [[0.3, 1.5, 0.9], [0.4, -0.4, 0.8], { yaw: 10, lean: 10, hL: [-0.2, 1.2, 0.8] }],
  h: [[0.9, 1.2, 0.6], [0.6, -0.5, 0.5], { yaw: 20, lean: 16, hipY: 0.86, feet: LUNGE, hL: [-0.5, 1.0, 0.6] }] };
// Launcher: the knife rises from low to high.
const LA = { w: [[-0.4, 0.5, -0.3], [-0.2, -0.4, -0.9], { yaw: -8, lean: -2, hipY: 0.8, hL: [0.3, 0.8, -0.3] }],
  c: [[0.0, 1.0, 0.7], [0.1, 0.5, 0.85], { yaw: 4, hL: [0.3, 1.0, 0.4] }],
  h: [[0.2, 2.2, 0.7], [0.1, 0.9, 0.4], { yaw: -6, lean: -14, hipY: 0.9, hL: [0.4, 1.4, 0.4] }] };
// Air slash from high-left down to low-right.
const A1 = { w: [[-0.6, 1.7, -0.2], [0.3, -0.4, 0.85], { yaw: -12, lean: 4, hL: [0.5, 1.0, -0.1] }],
  c: [[0.1, 1.3, 0.9], [0.4, -0.5, 0.7], { yaw: 4, lean: 10, hL: [-0.1, 1.2, 0.7] }],
  h: [[0.6, 0.9, 0.8], [0.5, -0.7, 0.5], { yaw: 14, lean: 14, hL: [-0.5, 1.4, 0.7] }] };
// Air slam: both knives down.
const AS = { w: [[-0.4, 2.2, 0.0], [0.1, 0.6, -0.8], { yaw: 0, lean: -8, hL: [0.4, 2.2, 0.0] }],
  c: [[-0.2, 1.9, 0.5], [0, -0.6, 0.8], { yaw: 0, lean: 10, hL: [0.2, 1.9, 0.5] }],
  h: [[-0.2, 0.5, 0.9], [0, -0.9, 0.4], { yaw: 0, lean: 30, hipY: 0.9, hL: [0.2, 0.5, 0.9] }] };
// Swap flick: a quick cut across in front.
const SW = { w: [[-0.7, 1.0, 0.1], [0.3, 0.2, 0.9], { yaw: -14, hL: [0.3, 1.1, 0.1] }],
  c: [[0.1, 1.2, 0.8], [0.4, 0, 0.9], { yaw: 6, hL: [-0.2, 1.1, 0.6] }],
  h: [[0.6, 1.2, 0.5], [0.6, 0, 0.7], { yaw: 18, lean: 4, hL: [-0.4, 1.0, 0.4] }] };

// Flurry: five cuts through the contact window, the knives crossing in an X each time.
const X = (side, t) => [t, [[side * -0.4, 1.6, 0.9], [side * 0.5, -0.6, 0.3], { yaw: -12 * side, lean: 10, hL: [side * 0.4, 0.9, 0.9] }]];
const H2 = sequence(KW, [
  [0, READY],
  [0.18, [[-0.7, 1.5, 0.2], [0.2, -0.6, 0.8], { yaw: 20, lean: -6, hL: [0.7, 1.5, 0.2] }]],
  X(1, 0.35), X(-1, 0.39), X(1, 0.43), X(-1, 0.47), X(1, 0.5),
  [0.74, [[0.5, 0.9, 0.8], [0.5, -0.5, 0.6], { yaw: 14, lean: 16, hipY: 0.84, feet: LUNGE, hL: [-0.5, 0.9, 0.7] }]],
  [1, READY]], 1);

// Dual knife's clips. Right-handed frames, then the mirrored ones for the alternate hand.
export const DUAL_KNIFE_CLIPS = {
  dualKnife_L1: knifeClip(L1),
  dualKnife_L2: knifeClip(L1, true),
  dualKnife_L3: knifeClip(L3),
  dualKnife_L4: knifeClip(L4, true),
  dualKnife_H1: knifeClip(H1),
  dualKnife_H2: H2,
  dualKnife_E1: knifeClip(E1),
  dualKnife_E2: knifeClip(E2),
  dualKnife_LA: knifeClip(LA),
  dualKnife_A1: knifeClip(A1),
  dualKnife_A2: knifeClip(A1, true),
  dualKnife_AS: knifeClip(AS),
  dualKnife_SW: knifeClip(SW),
};
