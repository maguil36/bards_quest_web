// rpg.js: the 13 RPG clips, named by the `clip` field in data/weapons/rpg.js. Stick-figure poses for now.
// Light is a tube smack; heavy shoulders the tube and fires on the contact phase, then kicks back.
import { READY, over, key, clip } from '../author.js';
import { sequence } from './frames.js';

const pose = (o) => over(READY, o);
const torso = (yaw = 0, lean = 0) => ({
  hips: [lean * 0.25, yaw * 0.35, 0], spine: [6 + lean * 0.6, yaw * 0.6, 0],
  chest: [10 + lean, yaw, 0], neck: [-4 - lean * 0.2, -yaw * 0.25, 0], head: [-6, -yaw * 0.2, 0]
});

// Shouldered tube. grip: right hand on the pistol grip. fore: left hand on the front grip.
const rocketPose = (o) => pose({
  hips: [0, o.hipY ?? 0.9, o.hipZ || 0],
  torso: torso(o.yaw || -10, o.lean || 0),
  hands: { 'hand.R': o.grip, 'hand.L': o.fore },
  ...(o.feet ? { feet: o.feet } : {}),
});
const AIM = { grip: [-0.22, 1.36, 0.45], fore: [0.3, 1.4, 1.05], yaw: -10, lean: -4 };
const FIRE = { grip: [-0.24, 1.3, 0.3], fore: [0.3, 1.36, 0.95], yaw: -10, lean: -12, hipZ: -0.08 };
const RAISE = { grip: [-0.2, 1.4, 0.4], fore: [0.3, 1.5, 0.95], yaw: -6, lean: -2 };

// A rocket shot: raise, shoulder, fire on contact, kick back, ready.
function fire(o) {
  return clip(1, [
    key(0, READY, 'out'),
    key(0.18, rocketPose({ ...RAISE, ...o.raise }), 'inOut'),
    key(0.35, rocketPose({ ...AIM, ...o.aim }), 'in'),
    key(0.5, rocketPose({ ...FIRE, ...o.fire }), 'out'),
    key(0.74, rocketPose({ ...AIM, ...o.aim, lean: -6 }), 'inOut'),
    key(1, READY, 'inOut'),
  ]);
}

// A horizontal tube smack: wind up on one side, swing through, follow out.
function smack(from, to, o = {}) {
  const hands = (p, dx) => ({ 'hand.R': [p[0] - 0.4 * dx, p[1] - 0.05, p[2] - 0.1], 'hand.L': [p[0] + 0.45 * dx, p[1] + 0.02, p[2] + 0.2] });
  const dx = o.dx ?? 1;
  return sequence(null, [
    [0, READY],
    [0.2, { hips: [0, 0.9, 0], torso: torso(-from.yaw, 0), hands: hands(from.p, dx) }],
    [0.35, { hips: [0, 0.9, 0], torso: torso(to.yaw, 10), hands: hands(to.p, dx) }],
    [0.5, { hips: [0, 0.9, 0], torso: torso(to.yaw, 14), hands: hands(to.p, dx) }],
    [0.74, { hips: [0, 0.9, 0], torso: torso(to.yaw * 0.5, 4), hands: hands(to.end || to.p, dx) }],
    [1, READY],
  ], 1);
}

const L1 = smack({ p: [-0.6, 1.2, 0.3], yaw: 30 }, { p: [0.5, 1.15, 0.9], yaw: -20 });
const L2 = smack({ p: [0.6, 1.2, 0.3], yaw: -30 }, { p: [-0.5, 1.15, 0.9], yaw: 20 }, { dx: -1 });
const L3 = smack({ p: [-0.7, 1.0, 0.2], yaw: 40 }, { p: [0.6, 1.2, 1.0], yaw: -26 });
const L4 = smack({ p: [-0.2, 0.7, 0.2], yaw: 20 }, { p: [0.2, 1.5, 1.1], yaw: -10, end: [0.2, 1.8, 1.0] });
const A1 = smack({ p: [-0.6, 1.1, 0.4], yaw: 30 }, { p: [0.5, 1.2, 0.9], yaw: -20 });
const A2 = smack({ p: [0.6, 1.1, 0.4], yaw: -30 }, { p: [-0.5, 1.2, 0.9], yaw: 20 }, { dx: -1 });

const H1 = fire({});
const H2 = fire({ fire: { lean: -16 }, raise: { lean: -4 } });
const E1 = fire({ aim: { grip: [-0.2, 1.0, 0.25], fore: [0.3, 1.1, 0.85] }, fire: { grip: [-0.2, 1.0, 0.1], fore: [0.3, 1.05, 0.7] } });
const E2 = fire({ aim: { yaw: -22 }, fire: { yaw: -22, lean: -14 } });
// Launcher: the tube points up and the rocket goes high.
const LA = fire({
  raise: { grip: [-0.2, 1.7, 0.3], fore: [0.3, 1.9, 0.8], lean: -18 },
  aim: { grip: [-0.22, 1.7, 0.35], fore: [0.3, 1.9, 0.9], lean: -20 },
  fire: { grip: [-0.22, 1.6, 0.25], fore: [0.3, 1.8, 0.8], lean: -26 },
});
// Air slam: the rocket goes straight down and kicks her up.
const AS = fire({
  raise: { grip: [-0.2, 1.0, 0.4], fore: [0.3, 0.95, 1.0], lean: 20, hipY: 0.92 },
  aim: { grip: [-0.22, 0.95, 0.4], fore: [0.3, 0.9, 1.0], lean: 26, hipY: 0.92 },
  fire: { grip: [-0.24, 0.9, 0.3], fore: [0.3, 0.85, 0.9], lean: 18, hipY: 0.96 },
});

// Swap kick-shot: a kick out, then the rocket fires point-blank.
const SW = sequence(null, [
  [0, READY],
  [0.2, rocketPose({ ...RAISE, hipY: 0.88, feet: { 'foot.R': [-0.1, 0.7, 0.5] } })],
  [0.35, rocketPose({ ...AIM, hipY: 0.86, feet: { 'foot.R': [-0.12, 0.75, 0.75] } })],
  [0.5, rocketPose({ ...FIRE, hipY: 0.86, feet: { 'foot.R': [-0.12, 0.6, 0.95] } })],
  [0.74, rocketPose({ ...AIM, lean: -6, hipY: 0.9 })],
  [1, READY],
], 1);

export const RPG_CLIPS = {
  rpg_L1: L1, rpg_L2: L2, rpg_L3: L3, rpg_L4: L4, rpg_H1: H1, rpg_H2: H2, rpg_E1: E1, rpg_E2: E2,
  rpg_LA: LA, rpg_A1: A1, rpg_A2: A2, rpg_AS: AS, rpg_SW: SW,
  // Held aim pose, looping. Not a move: the crosshair and aim mode use it.
  rpg_aim: clip(1, [key(0, rocketPose({ ...AIM }), 'inOut'), key(1, rocketPose({ ...AIM }), 'inOut')], true),
};
