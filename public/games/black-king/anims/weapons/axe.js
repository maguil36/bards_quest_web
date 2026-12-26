// axe.js: the 13 axe attack clips, named by the `clip` field in data/weapons/axe.js. Two-handed: the head path
// sets the haft; the hands sit along it (butt 0.9 m behind the head, left hand 0.35 m behind the head).
import { attack, mirrorAttack } from './frames.js';

const W = { two: true, rR: 0.9, rL: 0.35 };
const LUNGE = { 'foot.R': [-0.12, 0.07, 0.6], 'foot.L': [0.12, 0.07, -0.05] };

const L1 = { w: [[-0.5, 1.9, -0.2], [0.26, 0.82, 0.51], { yaw: -18, lean: 6 }],
  c: [[-0.2, 1.65, 0.25], [0.2, 0.6, 0.77], { yaw: 6, lean: 14 }],
  h: [[0.45, 0.75, 0.85], [0.3, 0.1, 0.95], { yaw: 22, lean: 20, hipY: 0.86 }] };
const L3 = { w: [[-1.0, 1.3, 0.0], [-0.4, 0.1, 0.9], { yaw: -40, lean: 4 }],
  c: [[-0.3, 1.3, 0.7], [-0.1, 0.0, 1.0], { yaw: -10, lean: 8 }],
  h: [[0.9, 1.25, 0.1], [0.4, 0.05, 0.9], { yaw: 40, lean: 10 }] };
const L4 = { w: [[0.2, 2.25, -0.5], [0, 0.95, 0.3], { yaw: -6, lean: -6 }],
  c: [[0.1, 2.0, -0.2], [0, 0.8, 0.6], { yaw: 0, lean: 6 }],
  h: [[0.1, 0.36, 1.05], [0, -0.7, 0.7], { yaw: 8, lean: 30, hipY: 0.8, feet: LUNGE }] };
const H1 = { w: [[-0.6, 0.5, -0.5], [-0.2, 0.3, 0.9], { yaw: -30, lean: -4, hipY: 0.8 }],
  c: [[-0.3, 0.6, -0.1], [0.0, 0.25, 0.97], { yaw: -14, lean: 4 }],
  h: [[0.4, 1.6, 0.9], [0.3, 0.7, 0.6], { yaw: 26, lean: 16, hipY: 0.86, feet: LUNGE }] };
const H2 = { w: [[0.1, 2.3, -0.4], [0, 0.95, 0.3], { yaw: -8, lean: -8 }],
  c: [[0.1, 2.05, -0.1], [0, 0.8, 0.6], { yaw: 0, lean: 4 }],
  h: [[0.0, 0.36, 1.05], [0, -0.7, 0.7], { yaw: 0, lean: 34, hipY: 0.8, feet: LUNGE }] };
const E1 = { w: [[0.9, 1.0, 0.3], [0.5, 0.05, 0.85], { yaw: 36, lean: 8 }],
  c: [[0.4, 1.1, 0.8], [0.2, 0, 0.98], { yaw: 20, lean: 10 }],
  h: [[-0.9, 1.0, 0.3], [-0.45, 0.05, 0.9], { yaw: -36, lean: 8 }] };
const E2 = { w: [[-0.2, 2.1, -0.6], [0.2, 0.85, 0.5], { yaw: -20, lean: -4 }],
  c: [[0.1, 1.8, -0.2], [0.2, 0.6, 0.77], { yaw: 0, lean: 8 }],
  h: [[0.8, 0.2, 0.8], [0.5, -0.7, 0.5], { yaw: 24, lean: 26, hipY: 0.8, feet: LUNGE }] };
const LA = { w: [[0.3, 0.25, -0.1], [0.1, 0.2, 0.97], { yaw: 10, lean: -4, hipY: 0.8 }],
  c: [[0.2, 0.4, 0.2], [0.05, 0.4, 0.92], { yaw: 4 }],
  h: [[0.1, 2.2, 0.7], [0, 0.9, 0.4], { yaw: -6, lean: -14, hipY: 0.9 }] };
const A1 = { w: [[-0.6, 2.0, -0.2], [0.25, 0.7, 0.6], { yaw: -14, lean: -8 }],
  c: [[-0.2, 1.7, 0.3], [0.2, 0.4, 0.9], { yaw: 4 }],
  h: [[0.5, 1.1, 0.8], [0.3, -0.1, 0.95], { yaw: 20, lean: 12 }] };
const AS = { w: [[0.2, 2.3, -0.3], [0, 0.95, 0.3], { yaw: 0, lean: -10 }],
  c: [[0.1, 2.0, -0.1], [0, 0.8, 0.6], { yaw: 0, lean: -4 }],
  h: [[0.1, 0.36, 1.0], [0, -0.7, 0.7], { yaw: 0, lean: 30, hipY: 0.9 }] };
const SW = { w: [[0.8, 0.7, 0.2], [0.6, 0.0, 0.8], { yaw: 30, lean: 6 }],
  c: [[0.2, 0.8, 0.7], [0.2, 0.0, 0.97], { yaw: 10 }],
  h: [[-0.7, 0.9, 0.4], [-0.6, 0.05, 0.8], { yaw: -28, lean: 8 }] };

const spec = { axe_L1: L1, axe_L2: mirrorAttack(L1), axe_L3: L3, axe_L4: L4, axe_H1: H1, axe_H2: H2,
  axe_E1: E1, axe_E2: E2, axe_LA: LA, axe_A1: A1, axe_A2: mirrorAttack(A1), axe_AS: AS, axe_SW: SW };

export const AXE_CLIPS = Object.fromEntries(Object.entries(spec).map(([k, f]) => [k, attack(W, f)]));
