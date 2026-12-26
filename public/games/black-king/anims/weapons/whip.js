// whip.js: the 13 whip attack clips, named by the `clip` field in data/weapons/whip.js.
// Paths are where the handle goes (the rope follows by physics). Frames: [head, direction, body options].
import { attack, mirrorAttack } from './frames.js';

const W = { two: false };
const LUNGE = { 'foot.R': [-0.12, 0.07, 0.5], 'foot.L': [0.12, 0.07, -0.05] };

const L1 = { w: [[-0.7, 1.5, -0.2], [-0.4, 0.1, 0.9], { yaw: -22, lean: 4, hL: [-0.1, 1.35, 0.5] }],
  c: [[-0.3, 1.4, 0.4], [-0.2, -0.05, 0.98], { yaw: -6 }],
  h: [[0.7, 1.3, 0.7], [0.4, -0.2, 0.9], { yaw: 24, lean: 8 }] };
const L3 = { w: [[-0.8, 1.6, 0.0], [0, 0.3, 1], { yaw: -40 }],
  c: [[0, 1.4, 0.9], [0, 0, 1], { yaw: 0 }],
  h: [[0.8, 1.2, 0.4], [0.7, -0.2, 0.7], { yaw: 44, lean: 8 }] };
const L4 = { w: [[0.3, 2.0, -0.6], [0, 0.7, 0.7], { yaw: -12, lean: -8 }],
  c: [[0.2, 1.8, 0.0], [0, 0.4, 0.9], { yaw: 0 }],
  h: [[0.4, 0.2, 1.3], [0.1, -0.7, 0.7], { yaw: 6, lean: 28, hipY: 0.8, feet: LUNGE }] };
const H1 = { w: [[-0.3, 1.35, -0.3], [0, 0.1, 1], { yaw: -8, lean: -4 }],
  c: [[0.1, 1.3, 0.9], [0, 0, 1], { yaw: 6, lean: 14 }],
  h: [[-0.2, 1.25, 0.6], [0, 0, 1], { yaw: -4, lean: -6 }] };
const H2 = { w: [[-0.2, 2.3, -0.4], [0, 0.6, 0.8], { yaw: -14, lean: -6 }],
  c: [[0.1, 2.1, 0.2], [0, 0.5, 0.87], { yaw: 6, lean: 8 }],
  h: [[0.2, 1.3, 1.4], [0, -0.1, 1], { yaw: 14, lean: 24, hipY: 0.86, feet: LUNGE }] };
const E1 = { w: [[0.8, 1.1, 0.3], [0.4, 0.1, 0.9], { yaw: 30, lean: 6 }],
  c: [[0.3, 1.2, 0.9], [0, 0, 1], { yaw: 14 }],
  h: [[-0.9, 1.0, 0.4], [-0.5, -0.1, 0.85], { yaw: -30, lean: 10 }] };
const E2 = { w: [[-1.0, 1.5, 0.0], [-0.4, 0.3, 0.9], { yaw: -60, lean: 4 }],
  c: [[0.0, 1.5, 0.9], [0, 0, 1], { yaw: -10 }],
  h: [[1.0, 1.3, 0.1], [0.5, -0.1, 0.85], { yaw: 60, lean: 6 }] };
const LA = { w: [[0.4, 0.3, -0.2], [0.2, 0.2, 0.95], { yaw: 14, lean: -6, hipY: 0.8 }],
  c: [[0.1, 0.5, 0.4], [0.05, 0.4, 0.9], { yaw: 4 }],
  h: [[-0.2, 2.3, 0.7], [-0.1, 0.8, 0.5], { yaw: -10, lean: -14, hipY: 0.9 }] };
const A1 = { w: [[-0.6, 2.0, -0.2], [-0.2, 0.6, 0.8], { yaw: -14, lean: -8 }],
  c: [[-0.1, 1.7, 0.3], [0.1, 0.3, 0.95], { yaw: 6 }],
  h: [[0.6, 1.2, 0.9], [0.3, -0.2, 0.9], { yaw: 22, lean: 12 }] };
const AS = { w: [[0.2, 2.3, -0.3], [0, 0.6, 0.8], { yaw: 0, lean: -10 }],
  c: [[0.1, 2.0, 0.0], [0, 0.2, 0.98], { yaw: 0, lean: -4 }],
  h: [[0.2, 0.3, 1.0], [0, -0.9, 0.4], { yaw: 0, lean: 30, hipY: 0.9 }] };
const SW = { w: [[0.6, 1.6, -0.2], [0.4, 0.2, 0.85], { yaw: 18 }],
  c: [[0.1, 1.4, 0.4], [0.1, 0, 0.98], { yaw: 4 }],
  h: [[-0.6, 1.2, 0.6], [-0.4, -0.2, 0.9], { yaw: -22, lean: 6 }] };

const spec = { whip_L1: L1, whip_L2: mirrorAttack(L1), whip_L3: L3, whip_L4: L4, whip_H1: H1, whip_H2: H2,
  whip_E1: E1, whip_E2: E2, whip_LA: LA, whip_A1: A1, whip_A2: mirrorAttack(A1), whip_AS: AS, whip_SW: SW };

export const WHIP_CLIPS = Object.fromEntries(Object.entries(spec).map(([k, f]) => [k, attack(W, f)]));
