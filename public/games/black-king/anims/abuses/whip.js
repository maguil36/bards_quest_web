// abuses/whip.js: three paired abuses for the whip. Attacker is Alexis, victim is a pawn. Cartoon and showy, no gore.
// Each pair: { duration, attacker, victim, offset (victim relative to attacker, m), hits (normalized t) }.
import { READY, over, key, clip, pair } from '../author.js';
import { sequence } from '../weapons/frames.js';

const W = { two: false };
const V = (x) => over(READY, x);
const hips = (y, z = 0, x = 0) => [x, y, z];
const LYING = { hips: [0, 0.2, 0.25], torso: { hips: [-85, 0, 0], spine: [-86, 0, 0], chest: [-88, 0, 0], neck: [-88, 0, 0], head: [-80, 0, 0] },
  hands: { 'hand.L': [0.55, 0.1, -0.2], 'hand.R': [-0.55, 0.1, -0.2] }, feet: { 'foot.L': [0.12, 0.07, 0.95], 'foot.R': [-0.12, 0.07, 0.9] } };

// 1. Lasso spin: the pawn is wrapped up, spun three times, then slammed into the ground.
const lassoAtt = sequence(W, [
  [0, [[-0.4, 1.3, -0.3], [-0.3, 0.2, 0.9], { yaw: -10 }]],
  [0.2, [[-0.5, 1.6, -0.3], [-0.3, 0.3, 0.9], { yaw: -30, lean: 6 }]],
  [0.35, [[0.2, 1.4, 0.5], [0, 0.1, 1], { yaw: 0, lean: 10 }]],
  [0.5, [[0.7, 1.3, 0.3], [0.5, 0.1, 0.8], { yaw: 90, lean: 6 }]],
  [0.62, [[0.0, 1.4, 0.7], [0, 0.1, 1], { yaw: 200, lean: 6 }]],
  [0.74, [[-0.7, 1.2, 0.3], [-0.5, 0.1, 0.8], { yaw: 300, lean: 6 }]],
  [0.84, [[0.0, 0.25, 1.2], [0, -0.6, 0.8], { yaw: 360, lean: 30, hipY: 0.8 }]],
  [1, V({})],
], 2.0);
const lassoVic = clip(2.0, [
  key(0, V({}), 'out'),
  key(0.3, V({ hips: hips(0.95), torso: { hips: [0, 0, 0], spine: [-6, 0, 0], chest: [-6, 0, 0] } }), 'out'),
  key(0.5, V({ hips: hips(1.25), torso: { hips: [0, 90, 0], spine: [-8, 90, 0], chest: [-8, 90, 0], head: [-10, 90, 0] } }), 'inOut'),
  key(0.64, V({ hips: hips(1.35), torso: { hips: [0, 200, 0], spine: [-8, 200, 0], chest: [-8, 200, 0] } }), 'inOut'),
  key(0.78, V({ hips: hips(1.25), torso: { hips: [0, 300, 0], spine: [-8, 300, 0], chest: [-8, 300, 0] } }), 'inOut'),
  key(0.84, V({ hips: hips(1.1), torso: { hips: [0, 360, 0], spine: [-30, 360, 0], chest: [-40, 360, 0] } }), 'in'),
  key(1, LYING, 'in'),
]);
const lasso = pair({ duration: 2.0, attacker: lassoAtt, victim: lassoVic, offset: [0, 0, 1.1], hits: [0.84] });

// 2. Yank and hurl: she pulls the pawn in, then throws it down in front of her.
const yankAtt = sequence(W, [
  [0, [[-0.5, 1.4, -0.4], [-0.3, 0.2, 0.9], { yaw: -18, lean: -6 }]],
  [0.25, [[-0.3, 1.2, -0.1], [-0.2, 0.2, 0.95], { yaw: -6, lean: -14 }]],
  [0.42, [[0.1, 1.1, -0.4], [0.0, 0.1, 1.0], { yaw: 4, lean: -18 }]],
  [0.5, [[0.1, 2.1, 0.3], [0, 0.6, 0.8], { yaw: 0, lean: 6 }]],
  [0.6, [[0.2, 0.4, 1.2], [0.1, -0.7, 0.7], { yaw: 4, lean: 30, hipY: 0.8 }]],
  [0.7, [[0.2, 0.3, 1.25], [0.0, -0.8, 0.6], { yaw: 4, lean: 30, hipY: 0.8 }]],
  [1, V({})],
], 1.9);
const yankVic = clip(1.9, [
  key(0, V({}), 'out'),
  key(0.3, V({ hips: [0, 0.9, -0.2], torso: { spine: [-6, 0, 0], chest: [-6, 0, 0], head: [-10, 0, 0] } }), 'in'),
  key(0.44, V({ hips: [0, 0.9, -0.6], torso: { spine: [-6, 0, 0], chest: [-6, 0, 0] }, hands: { 'hand.L': [0.3, 1.2, 0.3], 'hand.R': [-0.3, 1.2, 0.3] } }), 'out'),
  key(0.6, V({ hips: [0, 1.6, 0.2], torso: { spine: [-40, 0, 0], chest: [-50, 0, 0], head: [-30, 0, 0] } }), 'out'),
  key(0.8, V({ hips: [0, 0.6, 0.7], torso: { spine: [-70, 0, 0], chest: [-80, 0, 0] } }), 'in'),
  key(1, LYING, 'in'),
]);
const yank = pair({ duration: 1.9, attacker: yankAtt, victim: yankVic, offset: [0, 0, 1.2], hits: [0.5, 0.78] });

// 3. Crack cascade: three quick cracks rattle the pawn, then an uppercut lifts it.
const crackAtt = sequence(W, [
  [0, [[0.6, 1.3, 0.6], [0.3, 0.1, 0.9], { yaw: 20 }]],
  [0.18, [[-0.7, 1.3, 0.6], [-0.4, 0.0, 0.9], { yaw: -26, lean: 6 }]],
  [0.3, [[0.6, 1.5, 0.8], [0.3, 0.2, 0.9], { yaw: 20, lean: 8 }]],
  [0.42, [[-0.6, 1.25, 0.6], [-0.4, 0.0, 0.9], { yaw: -24, lean: 8 }]],
  [0.58, [[0.5, 1.5, 0.8], [0.3, 0.2, 0.9], { yaw: 20, lean: 8 }]],
  [0.7, [[0.2, 0.7, 1.2], [0.1, 0.0, 1.0], { yaw: 10, lean: 20, hipY: 0.84 }]],
  [0.82, [[0.2, 2.2, 0.8], [0.0, 0.8, 0.6], { yaw: 0, lean: -10, hipY: 0.95 }]],
  [1, V({})],
], 2.0);
const crackVic = clip(2.0, [
  key(0, V({}), 'out'),
  key(0.2, V({ hips: [0, 0.9, -0.1], torso: { spine: [-20, 0, 0], chest: [-24, 0, 0], head: [-30, 0, 0] } }), 'out'),
  key(0.32, V({}), 'inOut'),
  key(0.44, V({ hips: [0, 0.9, -0.12], torso: { spine: [-20, 0, 0], chest: [-24, 0, 0] } }), 'out'),
  key(0.56, V({}), 'inOut'),
  key(0.64, V({ hips: [0, 0.9, -0.12], torso: { spine: [-20, 0, 0], chest: [-24, 0, 0] } }), 'out'),
  key(0.72, V({}), 'inOut'),
  key(0.86, V({ hips: [0, 1.7, 0.2], torso: { spine: [-16, 0, 0], chest: [-20, 0, 0], head: [-26, 0, 0] },
    hands: { 'hand.L': [0.5, 1.9, 0.1], 'hand.R': [-0.5, 1.9, 0.1] } }), 'out'),
  key(1, LYING, 'in'),
]);
const crack = pair({ duration: 2.0, attacker: crackAtt, victim: crackVic, offset: [0, 0, 1.0], hits: [0.22, 0.44, 0.6, 0.84] });

export const ABUSES_WHIP = { abuse_whip_1: lasso, abuse_whip_2: yank, abuse_whip_3: crack };
