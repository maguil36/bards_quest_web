// abuses/axe.js: three paired abuses for the axe. Attacker is Alexis (two-handed), victim is a pawn. Cartoon, no gore.
import { READY, over, key, clip, pair } from '../author.js';
import { sequence, spinFrame } from '../weapons/frames.js';

const W = { two: true, rR: 0.9, rL: 0.35 };
const V = (x) => over(READY, x);
const hips = (y, z = 0, x = 0) => [x, y, z];
const LYING = { hips: [0, 0.2, 0.25], torso: { hips: [-85, 0, 0], spine: [-86, 0, 0], chest: [-88, 0, 0], neck: [-88, 0, 0], head: [-80, 0, 0] },
  hands: { 'hand.L': [0.55, 0.1, -0.2], 'hand.R': [-0.55, 0.1, -0.2] }, feet: { 'foot.L': [0.12, 0.07, 0.95], 'foot.R': [-0.12, 0.07, 0.9] } };

// 1. Overhead cleave: the axe comes down on the pawn, which flattens and drops.
const cleaveAtt = sequence(W, [
  [0, [[0.1, 2.4, -0.4], [0, 0.95, 0.3], { yaw: -8, lean: -8 }]],
  [0.35, [[0.1, 2.3, -0.2], [0, 0.9, 0.4], { yaw: 0, lean: -4 }]],
  [0.6, [[0.1, 0.36, 1.05], [0, -0.7, 0.7], { yaw: 6, lean: 32, hipY: 0.78,
    feet: { 'foot.R': [-0.12, 0.07, 0.6], 'foot.L': [0.12, 0.07, -0.05] } }]],
  [0.75, [[0.1, 0.36, 1.05], [0, -0.7, 0.7], { yaw: 6, lean: 32, hipY: 0.78,
    feet: { 'foot.R': [-0.12, 0.07, 0.6], 'foot.L': [0.12, 0.07, -0.05] } }]],
  [1, V({})],
], 2.0);
const cleaveVic = clip(2.0, [
  key(0, V({}), 'out'),
  key(0.5, V({ hips: hips(0.95), torso: { spine: [-4, 0, 0], chest: [-6, 0, 0] } }), 'in'),
  key(0.62, V({ hips: hips(0.42), torso: { spine: [40, 0, 0], chest: [46, 0, 0], head: [30, 0, 0] },
    hands: { 'hand.L': [0.6, 0.45, 0.2], 'hand.R': [-0.6, 0.45, 0.2] } }), 'out'),
  key(0.75, V({ hips: hips(0.3), torso: { spine: [70, 0, 0], chest: [78, 0, 0], head: [60, 0, 0] } }), 'out'),
  key(1, LYING, 'in'),
]);
const cleave = pair({ duration: 2.0, attacker: cleaveAtt, victim: cleaveVic, offset: [0, 0, 1.1], hits: [0.6] });

// 2. Spin flurry: the axe spins twice around her, a hit at each half turn, then the pawn is flung off.
const spinAtt = sequence(W, [
  [0, spinFrame(1.1, 1.25, 0, { yaw: 0 })],
  [0.15, spinFrame(1.1, 1.25, 120, { yaw: 60 })],
  [0.3, spinFrame(1.1, 1.25, 240, { yaw: 0 })],
  [0.45, spinFrame(1.1, 1.25, 360, { yaw: 60 })],
  [0.6, spinFrame(1.1, 1.25, 480, { yaw: 0 })],
  [0.75, spinFrame(1.1, 1.25, 600, { yaw: 60 })],
  [0.9, spinFrame(1.1, 1.25, 720, { yaw: 0 })],
  [1, V({})],
], 2.2);
const spinVic = clip(2.2, [
  key(0, V({}), 'out'),
  key(0.3, V({ hips: hips(0.95), torso: { hips: [0, 0, 20], spine: [-6, 90, 20], chest: [-6, 90, 20] } }), 'out'),
  key(0.5, V({ hips: hips(0.95, 0.1, 0.2), torso: { hips: [0, 180, 0], spine: [-6, 180, 0], chest: [-6, 180, 0] } }), 'out'),
  key(0.7, V({ hips: hips(0.95, 0.1, -0.2), torso: { hips: [0, 270, 0], spine: [-6, 270, 0], chest: [-6, 270, 0] } }), 'out'),
  key(0.9, V({ hips: hips(1.5, -0.4), torso: { hips: [0, 360, 60], spine: [-20, 360, 60], chest: [-30, 360, 70] } }), 'out'),
  key(1, LYING, 'in'),
]);
const spin = pair({ duration: 2.2, attacker: spinAtt, victim: spinVic, offset: [0, 0, 1.1], hits: [0.3, 0.5, 0.7, 0.9] });

// 3. Kick and launch: an upward kick and uppercut sends the pawn into the air, then the axe slams the ground.
const kickAtt = sequence(W, [
  [0, V({})],
  [0.2, [[0.3, 0.6, -0.4], [0.2, 0.2, 0.95], { yaw: -12, lean: -10, hipY: 0.84 }]],
  [0.4, [[0.1, 2.3, 0.6], [0, 0.9, 0.4], { yaw: 4, lean: -12, hipY: 0.95,
    feet: { 'foot.R': [-0.12, 0.95, 0.95], 'foot.L': [0.12, 0.07, -0.05] } }]],
  [0.55, [[0.1, 0.36, 1.05], [0, -0.7, 0.7], { yaw: 6, lean: 32, hipY: 0.78,
    feet: { 'foot.R': [-0.12, 0.07, 0.6], 'foot.L': [0.12, 0.07, -0.05] } }]],
  [1, V({})],
], 2.0);
const kickVic = clip(2.0, [
  key(0, V({}), 'out'),
  key(0.4, V({ hips: hips(1.7, -0.3), torso: { hips: [0, 180, 60], spine: [-30, 180, 60], chest: [-40, 180, 70], head: [-30, 0, 0] },
    hands: { 'hand.L': [0.6, 1.9, -0.3], 'hand.R': [-0.6, 1.7, -0.3] } }), 'out'),
  key(0.65, V({ hips: hips(0.6, -0.2), torso: { hips: [-30, 360, 90], spine: [-40, 360, 90], chest: [-50, 360, 100] } }), 'in'),
  key(0.8, V({ hips: hips(1.0, -0.3), torso: { hips: [-50, 360, 100], spine: [-60, 360, 100] } }), 'out'),
  key(1, LYING, 'in'),
]);
const kick = pair({ duration: 2.0, attacker: kickAtt, victim: kickVic, offset: [0, 0, 1.1], hits: [0.4, 0.55] });

export const ABUSES_AXE = { abuse_axe_1: cleave, abuse_axe_2: spin, abuse_axe_3: kick };
