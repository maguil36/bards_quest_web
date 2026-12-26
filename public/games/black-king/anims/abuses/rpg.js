// abuses/rpg.js: three paired abuses for the RPG. Names, durations and hit times match data/abuses.js.
// Attacker is Alexis, victim is a pawn 1.1 m in front. Cartoon, no gore.
import { READY, over, key, clip, pair } from '../author.js';
import { sequence } from '../weapons/frames.js';

const V = (x) => over(READY, x);
const hips = (y, z = 0, x = 0) => [x, y, z];
const LYING = { hips: [0, 0.2, 0.25], torso: { hips: [-85, 0, 0], spine: [-86, 0, 0], chest: [-88, 0, 0], neck: [-88, 0, 0], head: [-80, 0, 0] },
  hands: { 'hand.L': [0.55, 0.1, -0.2], 'hand.R': [-0.55, 0.1, -0.2] }, feet: { 'foot.L': [0.12, 0.07, 0.95], 'foot.R': [-0.12, 0.07, 0.9] } };
// The tube held at the shoulder, or pushed out in front (out: 0..1 how far).
const tube = (grip, fore, yaw = -10, lean = 0) => ({ hips: [0, 0.9, 0], torso: { hips: [lean * 0.25, yaw * 0.35, 0], spine: [6 + lean * 0.6, yaw * 0.6, 0], chest: [10 + lean, yaw, 0], neck: [-4, -yaw * 0.25, 0], head: [-6, 0, 0] }, hands: { 'hand.R': grip, 'hand.L': fore } });
const SHOULDER = { grip: [-0.22, 1.36, 0.45], fore: [0.3, 1.4, 1.05] };
const IN_FACE = { grip: [-0.1, 1.45, 0.45], fore: [0.1, 1.55, 0.7] };

// 1. Point-Blank Pop (1.6 s, hit 0.5): the tube shoved into its face, one short blast that spins it.
const popAtt = sequence(null, [
  [0, READY],
  [0.25, tube(IN_FACE.grip, IN_FACE.fore, -4, 4)],
  [0.42, tube(IN_FACE.grip, IN_FACE.fore, -4, 4)],
  [0.5, tube([-0.24, 1.3, 0.3], [0.3, 1.36, 0.95], -10, -12)],
  [0.7, tube(SHOULDER.grip, SHOULDER.fore, -10, -4)],
  [1, READY],
], 1.6);
const popVic = clip(1.6, [
  key(0, V({})),
  key(0.4, V({ hips: hips(0.9, -0.1), torso: { spine: [4, 0, 0], chest: [6, 0, 0] } }), 'out'),
  key(0.5, V({ hips: hips(1.0, -0.3), torso: { hips: [0, 180, 0], spine: [-20, 180, 0], chest: [-30, 180, 0] } }), 'out'),
  key(0.8, V({ hips: hips(0.5, -0.2), torso: { hips: [-40, 360, 0], spine: [-50, 360, 0], chest: [-60, 360, 0] } }), 'out'),
  key(1, LYING, 'in'),
]);
const pop = pair({ duration: 1.6, attacker: popAtt, victim: popVic, offset: [0, 0, 1.1], hits: [0.5] });

// 2. Reload Taunt (2.2 s, hits 0.3 0.8): a taunt, a clank of reloading in its face, then two point-blank shots.
const reloadAtt = sequence(null, [
  [0, READY],
  [0.15, tube([-0.2, 1.1, 0.2], [0.4, 1.7, 0.9], -6, 6)],
  [0.3, tube([-0.22, 1.36, 0.45], [0.3, 1.45, 1.0], -6, 4)],
  [0.45, tube([-0.1, 0.95, 0.4], [0.4, 1.0, 0.8], -10, 0)],
  [0.6, tube([-0.1, 1.2, 0.4], [0.4, 1.3, 0.9], -10, 0)],
  [0.8, tube(IN_FACE.grip, IN_FACE.fore, -4, 6)],
  [0.9, tube(SHOULDER.grip, SHOULDER.fore, -10, -8)],
  [1, READY],
], 2.2);
const reloadVic = clip(2.2, [
  key(0, V({})),
  key(0.3, V({ hips: hips(0.9, -0.1), torso: { spine: [10, 0, 0], chest: [12, 0, 0] } }), 'out'),
  key(0.5, V({ hips: hips(0.9, -0.1), torso: { spine: [6, 0, 0], chest: [8, 0, 0] } }), 'out'),
  key(0.8, V({ hips: hips(0.9, -0.25), torso: { spine: [14, 14, 0], chest: [18, 14, 0] } }), 'out'),
  key(0.9, V({ hips: hips(0.6, -0.4), torso: { hips: [-50, 0, 0], spine: [-60, 0, 0], chest: [-66, 0, 0] } }), 'in'),
  key(1, LYING, 'in'),
]);
const reload = pair({ duration: 2.2, attacker: reloadAtt, victim: reloadVic, offset: [0, 0, 1.1], hits: [0.3, 0.8] });

// 3. Spare Shell (1.8 s, hit 0.6): an arm hooked round its neck, a spare shell dropped by its ear, then a kick away.
const shellAtt = sequence(null, [
  [0, READY],
  [0.25, { hips: [0, 0.9, 0.2], torso: { hips: [0, 0, 0], spine: [8, 0, 0], chest: [12, 10, 0], neck: [-6, 0, 0], head: [-6, 0, 0] },
    hands: { 'hand.R': [-0.5, 1.7, 0.2], 'hand.L': [0.45, 1.25, 0.4] } }],
  [0.45, { hips: [0, 0.9, 0.2], torso: { hips: [0, 0, 0], spine: [8, 0, 0], chest: [12, 10, 0], neck: [-6, 0, 0], head: [-6, 0, 0] },
    hands: { 'hand.R': [-0.5, 1.7, 0.2], 'hand.L': [0.2, 1.0, 0.7] } }],
  [0.6, { hips: [0, 0.95, 0.3], torso: { hips: [0, -20, 0], spine: [8, -20, 0], chest: [10, -20, 0] },
    feet: { 'foot.R': [-0.12, 0.7, 0.8], 'foot.L': [0.12, 0.07, -0.05] }, hands: { 'hand.R': [-0.5, 1.5, 0.3], 'hand.L': [0.3, 1.3, 0.6] } }],
  [0.85, READY],
  [1, READY],
], 1.8);
const shellVic = clip(1.8, [
  key(0, V({})),
  key(0.4, V({ hips: hips(1.3, 0.1), torso: { spine: [-12, 0, 0], chest: [-16, 0, 0], neck: [-24, 0, 0] } }), 'in'),
  key(0.6, V({ hips: hips(1.2, -0.6), torso: { hips: [-30, 0, 0], spine: [-40, 0, 0], chest: [-44, 0, 0] } }), 'out'),
  key(0.85, V({ hips: hips(0.6, -1.0), torso: { hips: [-70, 0, 0], spine: [-80, 0, 0], chest: [-84, 0, 0] } }), 'out'),
  key(1, LYING, 'in'),
]);
const shell = pair({ duration: 1.8, attacker: shellAtt, victim: shellVic, offset: [0, 0, 1.1], hits: [0.6] });

export const ABUSES_RPG = { abuse_rpg_1: pop, abuse_rpg_2: reload, abuse_rpg_3: shell };
