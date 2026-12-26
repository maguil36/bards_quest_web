// abuses/dualKnife.js: three paired abuses for the dual knife. Attacker is Alexis (both knives), victim is a pawn.
// Cartoon and quick, no gore. Each pair: { duration, attacker, victim, offset, hits (normalized t) }.
import { READY, over, key, clip, pair } from '../author.js';
import { sequence } from '../weapons/frames.js';

const KW = { two: false };
const V = (x) => over(READY, x);
const LYING = { hips: [0, 0.2, 0.25], torso: { hips: [-85, 0, 0], spine: [-86, 0, 0], chest: [-88, 0, 0], neck: [-88, 0, 0], head: [-80, 0, 0] },
  hands: { 'hand.L': [0.55, 0.1, -0.2], 'hand.R': [-0.55, 0.1, -0.2] }, feet: { 'foot.L': [0.12, 0.07, 0.95], 'foot.R': [-0.12, 0.07, 0.9] } };
const LUNGE = { 'foot.R': [-0.12, 0.07, 0.5], 'foot.L': [0.12, 0.07, -0.05] };

// 1. Flurry of Spite: six X cuts, the knives alternating across the chest.
const cut = (t, side) => [t, [[side * -0.4, 1.7, 0.9], [side * 0.5, -0.6, 0.2], { yaw: -12 * side, lean: 8, hL: [side * 0.4, 0.9, 0.9] }]];
const flurryAtt = sequence(KW, [
  [0, READY],
  [0.05, [[-0.6, 1.5, 0.4], [0.3, -0.6, 0.7], { yaw: -10, hL: [0.6, 1.5, 0.4] }]],
  cut(0.1, 1), cut(0.2, -1), cut(0.3, 1), cut(0.4, -1), cut(0.5, 1), cut(0.6, -1),
  [0.75, [[0, 1.2, 0.9], [0, -0.3, 0.9], { yaw: 0, lean: 12, hL: [0, 1.2, 0.9] }]],
  [1, READY]], 1.6);
const flinch = (t, s) => key(t, V({ hips: [0, 0.95, 0.04 * s], torso: { spine: [-6, 14 * s, 0], chest: [-8, 18 * s, 0], head: [-4, -14 * s, 0] } }), 'snap');
const flurryVic = clip(1.6, [
  key(0, V({}), 'out'),
  flinch(0.12, 1), flinch(0.22, -1), flinch(0.32, 1), flinch(0.42, -1), flinch(0.52, 1), flinch(0.62, -1),
  key(0.75, V({ hips: [0, 0.7, 0.1], torso: { spine: [-30, 0, 0], chest: [-36, 0, 0] } }), 'in'),
  key(0.9, LYING, 'in'),
  key(1, LYING, 'in'),
]);
const flurry = pair({ duration: 1.6, attacker: flurryAtt, victim: flurryVic, offset: [0, 0, 1.0], hits: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6] });

// 2. Backstab Ballet: she steps round the back of the victim, stabs both knees, then flips it over her shoulder.
const knees = (H, hL) => [H, [0.1, -0.9, 0.4], { yaw: -20, lean: 30, hipY: 0.8, feet: LUNGE, hL }];
const balletAtt = sequence(KW, [
  [0, READY],
  [0.15, [[-0.5, 1.3, 0.2], [0.3, -0.3, 0.9], { yaw: -30, lean: 8, hipX: 0.4, hL: [0.5, 1.3, 0.2] }]],
  [0.3, knees([-0.2, 0.55, 0.95], [0.2, 0.55, 0.95])],
  [0.45, knees([-0.25, 0.5, 0.9], [0.25, 0.5, 0.9])],
  [0.6, knees([-0.2, 0.85, 1.0], [0.2, 0.85, 1.0])],
  [0.72, [[-0.1, 1.5, 0.6], [0, 0.4, 0.9], { yaw: 0, lean: -6, hL: [0.1, 1.5, 0.6] }]],
  [0.85, [[0, 2.2, 0.5], [0, 0.5, -0.9], { yaw: 0, lean: -20, hL: [0, 2.4, 0.4] }]],
  [1, READY]], 2.0);
const balletVic = clip(2.0, [
  key(0, V({}), 'out'),
  key(0.3, V({ hips: [0, 0.75, 0.1], torso: { spine: [20, 0, 0], chest: [24, 0, 0] } }), 'snap'),
  key(0.45, V({ hips: [0, 0.7, 0.1], torso: { spine: [24, 0, 0], chest: [28, 0, 0] } }), 'snap'),
  key(0.6, V({ hips: [0, 0.65, 0.1], torso: { spine: [30, 0, 0], chest: [34, 0, 0] } }), 'snap'),
  key(0.8, V({ hips: [0, 1.6, 0.3], torso: { spine: [-90, 0, 0], chest: [-100, 0, 0], head: [-80, 0, 0] } }), 'out'),
  key(0.92, LYING, 'in'),
  key(1, LYING, 'in'),
]);
const ballet = pair({ duration: 2.0, attacker: balletAtt, victim: balletVic, offset: [0, 0, 1.0], hits: [0.3, 0.45, 0.6, 0.85] });

// 3. Throat Tease: both knives tap the throat, then drive in twice.
const tease = (H, hL, o = {}) => [H, [0.2, 0, 1], { yaw: 4, lean: 6, hL, ...o }];
const teaseAtt = sequence(KW, [
  [0, READY],
  [0.2, tease([-0.4, 1.4, 0.7], [0.3, 1.4, 0.7])],
  [0.35, tease([-0.2, 1.5, 0.85], [0.2, 1.5, 0.85])],
  [0.42, tease([-0.35, 1.4, 0.7], [0.05, 1.5, 0.9])],
  [0.5, tease([-0.1, 1.45, 1.0], [0.1, 1.45, 1.0], { lean: 14, hipY: 0.86, feet: LUNGE })],
  [0.65, tease([-0.4, 1.5, 0.7], [0.3, 1.5, 0.7])],
  [0.72, tease([-0.2, 1.5, 0.85], [0.2, 1.5, 0.85])],
  [0.8, tease([-0.1, 1.45, 1.0], [0.1, 1.45, 1.0], { lean: 14, hipY: 0.86, feet: LUNGE })],
  [0.92, READY],
  [1, READY]], 1.2);
const teaseVic = clip(1.2, [
  key(0, V({}), 'out'),
  key(0.35, V({ torso: { head: [-10, -20, 0] } }), 'out'),
  key(0.5, V({ torso: { head: [-20, -20, 0], spine: [-10, 0, 0] } }), 'snap'),
  key(0.65, V({ torso: { head: [-10, 15, 0] } }), 'out'),
  key(0.8, V({ torso: { head: [-24, 15, 0], spine: [-14, 0, 0] } }), 'snap'),
  key(0.92, LYING, 'in'),
  key(1, LYING, 'in'),
]);
const tease2 = pair({ duration: 1.2, attacker: teaseAtt, victim: teaseVic, offset: [0, 0, 1.0], hits: [0.5, 0.8] });

export const ABUSES_DUAL_KNIFE = { abuse_dualKnife_1: flurry, abuse_dualKnife_2: ballet, abuse_dualKnife_3: tease2 };
