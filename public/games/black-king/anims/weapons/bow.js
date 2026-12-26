// bow.js: the 13 bow clips, named by the `clip` field in data/weapons/bow.js. Stick-figure poses for now.
// Left hand holds the bow grip out front; right hand draws the string to the cheek and lets go on the contact phase.
// Shots are short: the draw sits on 0.35 and the release on 0.5, so the arrow leaves on the first active step.
import { READY, over, key, clip } from '../author.js';
import { sequence } from './frames.js';

const pose = (o) => over(READY, o);
// Torso turns: yaw turns the shoulders toward the target, lean bends forward.
const torso = (yaw = 0, lean = 0) => ({
  hips: [lean * 0.25, yaw * 0.35, 0], spine: [6 + lean * 0.6, yaw * 0.6, 0],
  chest: [10 + lean, yaw, 0], neck: [-4 - lean * 0.2, -yaw * 0.25, 0], head: [-6, -yaw * 0.2, 0]
});
const FEET_STEP = { 'foot.R': [-0.12, 0.07, 0.42], 'foot.L': [0.12, 0.07, -0.1] };

// One archer pose from its parts. bow: left hand (grip), draw: right hand (string).
const archer = (o) => pose({
  hips: [o.hipX || 0, o.hipY ?? 0.9, 0],
  torso: torso(o.yaw || 0, o.lean || 0),
  hands: { 'hand.L': o.bow, 'hand.R': o.draw },
  ...(o.feet ? { feet: o.feet } : {}),
});

// A shot: raise, draw, release (contact), follow through, ready.
function shot(o) {
  const raise = archer({ ...o, draw: o.raiseDraw || [-0.2, 1.5, 0.4], bow: o.raiseBow || o.bow });
  const draw = archer(o);
  const loose = archer({ ...o, draw: o.loose, bow: o.bow });
  const follow = archer({ ...o, draw: [o.loose[0] - 0.1, o.loose[1] - 0.1, o.loose[2] - 0.05], bow: o.bow, lean: (o.lean || 0) - 2 });
  return clip(1, [
    key(0, READY, 'out'),
    key(0.18, raise, 'inOut'),
    key(0.35, draw, 'in'),
    key(0.5, loose, 'out'),
    key(0.74, follow, 'inOut'),
    key(1, READY, 'inOut'),
  ]);
}

const STAND = { bow: [0.42, 1.34, 1.0], draw: [-0.12, 1.5, 0.22], loose: [-0.5, 1.42, -0.02] };
const L1 = shot({ ...STAND, yaw: -16, lean: 4 });
const L2 = shot({ bow: [0.4, 1.2, 1.0], draw: [-0.1, 1.38, 0.24], loose: [-0.5, 1.3, -0.02], yaw: -14, lean: 2, hipY: 0.86 });
const L3 = shot({ bow: [0.46, 1.36, 0.9], draw: [-0.14, 1.52, 0.2], loose: [-0.52, 1.44, -0.1], yaw: -26, lean: 6, hipX: 0.12 });
const L4 = shot({ bow: [0.44, 1.42, 1.05], draw: [-0.08, 1.56, 0.26], loose: [-0.56, 1.5, -0.06], yaw: -20, lean: -8, hipY: 0.84, feet: FEET_STEP });
const H1 = shot({ ...STAND, yaw: -18, lean: 6 });
const H2 = shot({ bow: [0.42, 1.7, 1.0], draw: [-0.1, 1.7, 0.2], loose: [-0.5, 1.6, -0.04], yaw: -22, lean: 4 });
const E1 = shot({ bow: [0.5, 1.0, 0.8], draw: [-0.1, 1.05, 0.1], loose: [-0.5, 1.0, -0.2], yaw: -30, lean: 10, hipY: 0.82 });
const E2 = shot({ bow: [0.36, 1.35, 1.0], draw: [-0.15, 1.5, 0.3], loose: [-0.55, 1.45, 0.02], yaw: -10 });
// Air: the body folds up and the bow points down for the volley.
const AS = shot({ bow: [0.5, 0.95, 0.8], draw: [-0.1, 0.85, 0.3], loose: [-0.25, 0.55, 0.2], raiseBow: [0.5, 1.2, 0.9], raiseDraw: [-0.2, 1.1, 0.4], yaw: 0, lean: 30, hipY: 0.92 });
const A1 = shot({ bow: [0.42, 1.3, 0.95], draw: [-0.12, 1.46, 0.22], loose: [-0.5, 1.38, -0.04], yaw: -14, lean: 2, hipY: 0.9 });
const A2 = shot({ bow: [0.42, 1.3, 0.95], draw: [-0.12, 1.46, 0.22], loose: [-0.5, 1.38, -0.04], yaw: 8, lean: 2, hipY: 0.9 });

// Launcher: the bow swings up in an arc from the hip over her head.
const LA = sequence(null, [
  [0, READY],
  [0.2, { hips: [0, 0.9, 0], torso: torso(0, -6), hands: { 'hand.L': [0.5, 0.55, 0.6], 'hand.R': [-0.2, 0.5, 0.4] } }],
  [0.35, { hips: [0, 0.95, 0], torso: torso(0, -14), hands: { 'hand.L': [0.3, 2.2, 0.5], 'hand.R': [-0.3, 2.3, 0.3] } }],
  [0.5, { hips: [0, 0.95, 0], torso: torso(0, -14), hands: { 'hand.L': [0.3, 2.4, 0.45], 'hand.R': [-0.3, 2.45, 0.25] } }],
  [0.74, { hips: [0, 0.92, 0], torso: torso(0, -4), hands: { 'hand.L': [0.3, 1.9, 0.5], 'hand.R': [-0.3, 1.9, 0.35] } }],
  [1, READY],
], 1);

// Swap kick-shot: the front foot kicks out and the bow pushes it, then the arrow goes at point-blank range.
const SW = sequence(null, [
  [0, READY],
  [0.2, { hips: [0, 0.88, 0], torso: torso(-12, -6), hands: { 'hand.L': [0.4, 1.3, 0.9], 'hand.R': [-0.2, 1.45, 0.4] }, feet: { 'foot.R': [-0.1, 0.7, 0.5] } }],
  [0.35, { hips: [0, 0.86, -0.1], torso: torso(-6, 2), hands: { 'hand.L': [0.4, 1.2, 1.1], 'hand.R': [-0.2, 1.4, 0.8] }, feet: { 'foot.R': [-0.12, 0.75, 0.75] } }],
  [0.5, { hips: [0, 0.86, -0.1], torso: torso(-4, 4), hands: { 'hand.L': [0.4, 1.2, 1.2], 'hand.R': [-0.4, 1.3, 0.8] }, feet: { 'foot.R': [-0.12, 0.6, 0.95] } }],
  [0.74, { hips: [0, 0.9, 0], torso: torso(-8, 0), hands: { 'hand.L': [0.4, 1.3, 0.9], 'hand.R': [-0.2, 1.4, 0.4] } }],
  [1, READY],
], 1);

export const BOW_CLIPS = {
  bow_L1: L1, bow_L2: L2, bow_L3: L3, bow_L4: L4, bow_H1: H1, bow_H2: H2, bow_E1: E1, bow_E2: E2,
  bow_LA: LA, bow_A1: A1, bow_A2: A2, bow_AS: AS, bow_SW: SW,
  // Held aim pose, looping. Not a move: the crosshair and aim mode use it.
  bow_aim: clip(1, [key(0, archer({ ...STAND, yaw: -16, lean: 4 }), 'inOut'), key(1, archer({ ...STAND, yaw: -16, lean: 4 }), 'inOut')], true),
};
