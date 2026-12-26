// abuses/polearm.js: three paired abuses for the polearm. Attacker is Alexis, victim is a pawn. Cartoon, no gore.
// Each pair: { duration, attacker, victim, offset (victim relative to attacker, m), hits (normalized t) }.
import { READY, over, key, clip, pair } from '../author.js';
import { sequence } from '../weapons/frames.js';
import { pf, ring } from '../weapons/polearm.js';

const W = { two: true, rR: 1.3, rL: 0.6 };
const V = (x) => over(READY, x);
const LYING = { hips: [0, 0.2, 0.25], torso: { hips: [-85, 0, 0], spine: [-86, 0, 0], chest: [-88, 0, 0], neck: [-88, 0, 0], head: [-80, 0, 0] },
  hands: { 'hand.L': [0.55, 0.1, -0.2], 'hand.R': [-0.55, 0.1, -0.2] }, feet: { 'foot.L': [0.12, 0.07, 0.95], 'foot.R': [-0.12, 0.07, 0.9] } };
const LUNGE = { 'foot.R': [-0.12, 0.07, 0.5], 'foot.L': [0.12, 0.07, -0.05] };
const G = [0, 1.35, 0.2];

// 1. Impale Spin: the shaft is pushed under the victim's chin and turned in a full circle. Its tip is the pivot.
// The victim rides the tip: at angle a it sits 1.15 m out from the grip, so its hips offset is that point minus the root.
const spinAtt = sequence(W, [
  [0, READY],
  [0.15, pf([0.3, 1.2, 0.2], [0.2, 0.1, 1], { yaw: -8, lean: -4 })],
  [0.3, ring(0, G, { lean: 4 })],
  [0.45, ring(120, G, { lean: 6 })],
  [0.6, ring(240, G, { lean: 6 })],
  [0.75, ring(360, G, { lean: 4 })],
  [0.9, ring(480, G, { lean: 4 })],
  [1, READY]], 2.2);
const onRing = (a) => {
  const r = (a * Math.PI) / 180;
  return [1.15 * Math.sin(r), 0.2 + 1.15 * Math.cos(r) - 1.1];
};
const pinned = (a, extra = {}) => {
  const [x, z] = onRing(a);
  return V({ hips: [x, 1.05, z], torso: { hips: [0, a, 0], spine: [-25, a, 0], chest: [-30, a, 0], head: [-35, a, 0] }, ...extra });
};
const spinVic = clip(2.2, [
  key(0, V({}), 'out'),
  key(0.2, V({ hips: [0, 0.95, 0], torso: { spine: [-10, 0, 0], chest: [-14, 0, 0] } }), 'out'),
  key(0.3, pinned(0), 'out'),
  key(0.45, pinned(120), 'linear'),
  key(0.6, pinned(240), 'linear'),
  key(0.75, pinned(360), 'linear'),
  key(0.9, pinned(480), 'linear'),
  key(1, LYING, 'in'),
]);
const spin = pair({ duration: 2.2, attacker: spinAtt, victim: spinVic, offset: [0, 0, 1.1], hits: [0.3, 0.6, 0.9] });

// 2. Skewer Stomp: the head goes through the victim's shoulder and pins it. Stomp, then a jab up.
const stompAtt = sequence(W, [
  [0, READY],
  [0.25, pf([0, 1.6, -0.1], [0, 0.6, -0.8], { yaw: 0, lean: -6 })],
  [0.4, pf([0, 1.2, 0.25], [0, -0.6, 0.8], { yaw: 0, lean: 30, hipY: 0.85, feet: LUNGE })],
  [0.55, pf([0, 0.9, 0.4], [0, -0.9, 0.3], { yaw: 0, lean: 24, hipY: 0.8, feet: LUNGE })],
  [0.7, pf([0, 0.75, 0.35], [0, 0.9, 0.5], { yaw: 0, lean: 20, hipY: 0.8, feet: LUNGE })],
  [0.85, READY],
  [1, READY]], 1.5);
const stompVic = clip(1.5, [
  key(0, V({}), 'out'),
  key(0.3, V({ hips: [0, 0.6, 0.2], torso: { spine: [-40, 0, 0], chest: [-50, 0, 0] } }), 'in'),
  key(0.42, V({ hips: [0, 0.25, 0.25], torso: { hips: [-85, 0, 0], spine: [-80, 0, 0], chest: [-85, 0, 0], head: [-80, 0, 0] } }), 'out'),
  key(0.55, V({ hips: [0, 0.2, 0.25], torso: { hips: [-85, 0, 0], spine: [-86, 0, 0], chest: [-88, 0, 0] } }), 'snap'),
  key(0.7, V({ hips: [0, 0.6, 0.2], torso: { spine: [-60, 0, 0], chest: [-66, 0, 0] } }), 'out'),
  key(0.85, LYING, 'in'),
  key(1, LYING, 'in'),
]);
const stomp = pair({ duration: 1.5, attacker: stompAtt, victim: stompVic, offset: [0, 0, 1.1], hits: [0.4, 0.7] });

// 3. Broom Sweep: the staff sweeps the victim's legs twice, then cracks down on it.
const broomAtt = sequence(W, [
  [0, READY],
  [0.12, pf([0.5, 1.0, 0.3], [0.6, 0.0, 0.8], { yaw: 20, lean: 6 })],
  [0.25, pf([-0.6, 0.95, 0.4], [-0.8, 0.0, 0.6], { yaw: -24, lean: 10, hipY: 0.86 })],
  [0.5, pf([0.6, 0.95, 0.4], [0.8, 0.0, 0.6], { yaw: 24, lean: 10 })],
  [0.62, pf([0.2, 1.3, 0.1], [0.4, 0.6, -0.4], { yaw: 6, lean: -4 })],
  [0.75, pf([0.0, 1.3, 0.6], [0, -0.5, 0.9], { yaw: 0, lean: 22, hipY: 0.84 })],
  [0.9, READY],
  [1, READY]], 1.8);
const broomVic = clip(1.8, [
  key(0, V({}), 'out'),
  key(0.25, V({ hips: [0, 0.7, 0.1], torso: { spine: [-10, 0, 0], chest: [-10, 0, 0] } }), 'out'),
  key(0.4, V({ hips: [0, 0.9, 0.1] }), 'in'),
  key(0.5, V({ hips: [0, 0.65, 0.2], torso: { spine: [-16, 0, 0], chest: [-16, 0, 0] } }), 'out'),
  key(0.7, V({ hips: [0, 0.9, 0.2] }), 'in'),
  key(0.75, V({ hips: [0, 0.4, 0.2], torso: { spine: [-60, 0, 0], chest: [-70, 0, 0], head: [-30, 0, 0] } }), 'in'),
  key(0.88, LYING, 'in'),
  key(1, LYING, 'in'),
]);
const broom = pair({ duration: 1.8, attacker: broomAtt, victim: broomVic, offset: [0, 0, 1.1], hits: [0.25, 0.5, 0.75] });

export const ABUSES_POLEARM = { abuse_polearm_1: spin, abuse_polearm_2: stomp, abuse_polearm_3: broom };
