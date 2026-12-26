// abuses/bow.js: three paired abuses for the bow. Names, durations and hit times match data/abuses.js.
// Attacker is Alexis, victim is a pawn 1.1 m in front. Cartoon, no gore.
import { READY, over, key, clip, pair } from '../author.js';
import { sequence } from '../weapons/frames.js';

const V = (x) => over(READY, x);
const hips = (y, z = 0, x = 0) => [x, y, z];
const LYING = { hips: [0, 0.2, 0.25], torso: { hips: [-85, 0, 0], spine: [-86, 0, 0], chest: [-88, 0, 0], neck: [-88, 0, 0], head: [-80, 0, 0] },
  hands: { 'hand.L': [0.55, 0.1, -0.2], 'hand.R': [-0.55, 0.1, -0.2] }, feet: { 'foot.L': [0.12, 0.07, 0.95], 'foot.R': [-0.12, 0.07, 0.9] } };
const archer = (bow, draw, yaw = -12, lean = 4) => ({ hips: [0, 0.9, 0], torso: { hips: [lean * 0.25, yaw * 0.35, 0], spine: [6 + lean * 0.6, yaw * 0.6, 0], chest: [10 + lean, yaw, 0], neck: [-4, -yaw * 0.25, 0], head: [-6, 0, 0] }, hands: { 'hand.L': bow, 'hand.R': draw } });
const JAB = { bow: [0.4, 1.1, 1.25], draw: [0.2, 1.1, 0.6] };    // bow thrust out in front
const BACK = { bow: [0.4, 1.25, 0.5], draw: [-0.2, 1.4, 0.2] };  // bow pulled back to the hip

// 1. Fencing Lesson (1.4 s, hits 0.35 0.6 0.85): three jabs with the bow tip, each one pushes the pawn back.
const fenceAtt = sequence(null, [
  [0, READY], [0.2, archer(BACK.bow, BACK.draw)], [0.35, archer(JAB.bow, JAB.draw, -4, 10)], [0.45, archer(BACK.bow, BACK.draw)],
  [0.6, archer(JAB.bow, JAB.draw, -4, 10)], [0.7, archer(BACK.bow, BACK.draw)], [0.85, archer(JAB.bow, JAB.draw, -4, 10)],
  [1, READY],
], 1.4);
const fenceVic = clip(1.4, [
  key(0, V({})),
  key(0.35, V({ hips: hips(0.9, -0.15), torso: { spine: [14, 0, 0], chest: [18, 0, 0] } }), 'out'),
  key(0.6, V({ hips: hips(0.9, -0.2), torso: { spine: [18, 20, 0], chest: [22, 30, 0], head: [-6, 30, 0] } }), 'out'),
  key(0.85, V({ hips: hips(0.9, -0.25), torso: { spine: [22, -20, 0], chest: [26, -26, 0] } }), 'out'),
  key(1, V({ hips: hips(0.85), torso: { spine: [12, 0, 0], chest: [16, 0, 0] } }), 'inOut'),
]);
const fence = pair({ duration: 1.4, attacker: fenceAtt, victim: fenceVic, offset: [0, 0, 1.1], hits: [0.35, 0.6, 0.85] });

// 2. String Snap (2.0 s, hit 0.55): the string loops the throat, the pawn is hauled up and yanked down.
const snapAtt = sequence(null, [
  [0, READY],
  [0.25, archer([0.1, 1.9, 0.5], [-0.5, 1.8, 0.2])],
  [0.45, archer([0.1, 1.8, 0.7], [-0.6, 1.7, 0.1], -10, -8)],
  [0.55, archer([0.2, 1.1, 0.6], [-0.7, 0.9, -0.1], -16, -18)],
  [0.8, archer([0.2, 1.2, 0.8], [-0.4, 1.3, 0.3], -8, 2)],
  [1, READY],
], 2.0);
const snapVic = clip(2.0, [
  key(0, V({})),
  key(0.4, V({ hips: hips(1.1), torso: { spine: [-8, 0, 0], chest: [-10, 0, 0], neck: [-20, 0, 0] } }), 'in'),
  key(0.55, V({ hips: hips(0.5, 0.2), torso: { hips: [-40, 0, 0], spine: [-60, 0, 0], chest: [-70, 0, 0] }, hands: { 'hand.L': [0.4, 1.4, 0.2], 'hand.R': [-0.4, 1.3, 0.2] } }), 'in'),
  key(0.75, V({ hips: hips(0.25, 0.3), torso: { hips: [-80, 0, 0], spine: [-86, 0, 0], chest: [-88, 0, 0] } }), 'out'),
  key(1, LYING, 'in'),
]);
const snap = pair({ duration: 2.0, attacker: snapAtt, victim: snapVic, offset: [0, 0, 1.1], hits: [0.55] });

// 3. Arrow Fan (2.3 s, hits 0.25 0.45 0.65 0.85): four quick shots into the floor around its feet, then it is pinned.
const fanAtt = sequence(null, [
  [0, READY],
  [0.15, archer([0.45, 1.3, 1.0], [-0.1, 1.5, 0.2], -20)],
  [0.25, archer([0.45, 1.4, 1.0], [-0.1, 1.5, 0.2], -20)],
  [0.35, archer([0.45, 0.9, 1.0], [-0.2, 1.1, 0.4], -30, 12)],
  [0.45, archer([0.45, 1.4, 1.0], [-0.1, 1.5, 0.2], -20)],
  [0.55, archer([0.45, 1.0, 1.0], [-0.2, 1.1, 0.4], 10, 8)],
  [0.65, archer([0.45, 1.4, 1.0], [-0.1, 1.5, 0.2], -20)],
  [0.8, archer([0.45, 1.3, 0.9], [-0.1, 1.4, 0.2], -6, 0)],
  [1, READY],
], 2.3);
const fanVic = clip(2.3, [
  key(0, V({})),
  key(0.25, V({ hips: hips(0.9, -0.1), torso: { spine: [10, 0, 0], chest: [12, 0, 0] } }), 'out'),
  key(0.45, V({ hips: hips(0.9, -0.15), torso: { spine: [12, 16, 0], chest: [14, 16, 0] } }), 'out'),
  key(0.65, V({ hips: hips(0.88, -0.1), torso: { spine: [10, -16, 0], chest: [12, -16, 0] } }), 'out'),
  key(0.85, V({ hips: hips(0.5, 0.1), torso: { hips: [-60, 0, 0], spine: [-70, 0, 0], chest: [-74, 0, 0] } }), 'in'),
  key(1, LYING, 'in'),
]);
const fan = pair({ duration: 2.3, attacker: fanAtt, victim: fanVic, offset: [0, 0, 1.1], hits: [0.25, 0.45, 0.65, 0.85] });

export const ABUSES_BOW = { abuse_bow_1: fence, abuse_bow_2: snap, abuse_bow_3: fan };
