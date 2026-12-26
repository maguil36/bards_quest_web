// pawn.js: sword pawn clips (stick figure now, 1.5 m tall in the scene). Same bone names as Alexis.
// A hit or launch moves the pawn with hips offsets, in the rig's local space.
import { READY, over, key, clip } from './author.js';

// Guard with a sword held point-up-forward in the right hand.
const PAWN = over(READY, {
  hands: { 'hand.R': [-0.2, 1.25, 0.42], 'hand.L': [0.18, 1.12, 0.32] },
  dirs: { 'hand.R': [0.0, 0.5, 0.87] },
  torso: { hips: [0, 0, 0], spine: [4, 0, 0], chest: [6, 0, 0], neck: [-2, 0, 0], head: [-4, 0, 0] },
});
const S = (x) => over(PAWN, x);
const hipsAt = (y, z = 0, x = 0) => [x, y, z];
const LEG = { 'foot.L': [0.1, 0.07, 0.2], 'foot.R': [-0.1, 0.07, -0.08] };
const LEG2 = { 'foot.L': [0.1, 0.07, -0.08], 'foot.R': [-0.1, 0.07, 0.2] };

const idle = clip(2.4, [
  key(0, S({ hips: hipsAt(0.9), torso: { head: [-4, -14, 0] } })),
  key(0.3, S({ hips: hipsAt(0.91), torso: { head: [-4, -14, 0] } })),
  key(0.6, S({ hips: hipsAt(0.9), torso: { head: [-4, 0, 0] } })),
  key(0.85, S({ hips: hipsAt(0.91), torso: { head: [-4, 16, 0] } })),
  key(1, S({ hips: hipsAt(0.9), torso: { head: [-4, -14, 0] } })),
], true);

const walk = clip(0.9, [
  key(0, S({ hips: hipsAt(0.88), feet: LEG, torso: { spine: [6, 0, 0], chest: [8, 0, 0] } })),
  key(0.25, S({ hips: hipsAt(0.92), feet: { 'foot.L': [0.1, 0.1, 0.05], 'foot.R': [-0.1, 0.07, -0.12] }, torso: { spine: [6, 0, 0], chest: [8, 0, 0] } })),
  key(0.5, S({ hips: hipsAt(0.88), feet: LEG2, torso: { spine: [6, 0, 0], chest: [8, 0, 0] } })),
  key(0.75, S({ hips: hipsAt(0.92), feet: { 'foot.R': [-0.1, 0.1, 0.05], 'foot.L': [0.1, 0.07, -0.12] }, torso: { spine: [6, 0, 0], chest: [8, 0, 0] } })),
  key(1, S({ hips: hipsAt(0.88), feet: LEG, torso: { spine: [6, 0, 0], chest: [8, 0, 0] } })),
], true);

const run = clip(0.5, [
  key(0, S({ hips: hipsAt(0.84), feet: { 'foot.L': [0.12, 0.07, 0.4], 'foot.R': [-0.1, 0.07, -0.3] },
    torso: { spine: [16, 0, 0], chest: [18, 0, 0] }, hands: { 'hand.R': [-0.3, 1.1, 0.3], 'hand.L': [0.3, 1.0, -0.1] } })),
  key(0.25, S({ hips: hipsAt(0.9), feet: { 'foot.L': [0.12, 0.25, 0.05], 'foot.R': [-0.1, 0.07, -0.12] },
    torso: { spine: [16, 0, 0], chest: [18, 0, 0] }, hands: { 'hand.R': [-0.2, 1.2, 0.2], 'hand.L': [0.2, 1.2, 0.2] } })),
  key(0.5, S({ hips: hipsAt(0.84), feet: { 'foot.R': [-0.12, 0.07, 0.4], 'foot.L': [0.1, 0.07, -0.3] },
    torso: { spine: [16, 0, 0], chest: [18, 0, 0] }, hands: { 'hand.L': [0.3, 1.1, 0.3], 'hand.R': [-0.3, 1.0, -0.1] } })),
  key(0.75, S({ hips: hipsAt(0.9), feet: { 'foot.R': [-0.12, 0.25, 0.05], 'foot.L': [0.1, 0.07, -0.12] },
    torso: { spine: [16, 0, 0], chest: [18, 0, 0] }, hands: { 'hand.L': [0.2, 1.2, 0.2], 'hand.R': [-0.2, 1.2, 0.2] } })),
  key(1, S({ hips: hipsAt(0.84), feet: { 'foot.L': [0.12, 0.07, 0.4], 'foot.R': [-0.1, 0.07, -0.3] },
    torso: { spine: [16, 0, 0], chest: [18, 0, 0] }, hands: { 'hand.R': [-0.3, 1.1, 0.3], 'hand.L': [0.3, 1.0, -0.1] } })),
], true);

// Circle: sidestep around the target, sword in front, torso turned to face it.
const circle = clip(1.2, [
  key(0, S({ hips: hipsAt(0.9), torso: { spine: [4, 14, 0], chest: [6, 18, 0] }, feet: { 'foot.L': [0.45, 0.07, 0.1], 'foot.R': [-0.25, 0.07, 0.0] } })),
  key(0.5, S({ hips: hipsAt(0.9), torso: { spine: [4, -12, 0], chest: [6, -16, 0] }, feet: { 'foot.L': [0.25, 0.07, 0.0], 'foot.R': [-0.45, 0.07, 0.1] } })),
  key(1, S({ hips: hipsAt(0.9), torso: { spine: [4, 14, 0], chest: [6, 18, 0] }, feet: { 'foot.L': [0.45, 0.07, 0.1], 'foot.R': [-0.25, 0.07, 0.0] } })),
], true);

const windup = clip(0.5, [
  key(0, S({}), 'out'),
  key(1, S({ hips: hipsAt(0.84), torso: { spine: [-4, 0, 0], chest: [-6, 0, 0], head: [-14, 0, 0] },
    hands: { 'hand.R': [-0.34, 1.9, -0.28], 'hand.L': [0.2, 1.7, -0.02] }, dirs: { 'hand.R': [0.1, 0.8, -0.6] } }), 'in'),
]);

const strike = clip(0.3, [
  key(0, S({ hips: hipsAt(0.84), torso: { spine: [-4, 0, 0], chest: [-6, 0, 0] },
    hands: { 'hand.R': [-0.34, 1.9, -0.28], 'hand.L': [0.2, 1.7, -0.02] }, dirs: { 'hand.R': [0.1, 0.8, -0.6] } }), 'in'),
  key(0.6, S({ hips: hipsAt(0.8, 0.12), torso: { spine: [22, 0, 0], chest: [26, 0, 0] },
    hands: { 'hand.R': [-0.2, 0.7, 0.9], 'hand.L': [0.12, 0.8, 0.8] }, dirs: { 'hand.R': [0.0, -0.4, 0.92] },
    feet: { 'foot.L': [0.1, 0.07, 0.3], 'foot.R': [-0.1, 0.07, -0.1] } }), 'out'),
  key(1, S({ hips: hipsAt(0.84, 0.05), torso: { spine: [18, 0, 0], chest: [22, 0, 0] },
    hands: { 'hand.R': [-0.2, 0.75, 0.8], 'hand.L': [0.12, 0.85, 0.7] }, dirs: { 'hand.R': [0.0, -0.4, 0.92] },
    feet: { 'foot.L': [0.1, 0.07, 0.3], 'foot.R': [-0.1, 0.07, -0.1] } }), 'inOut'),
]);

const recover = clip(0.4, [
  key(0, S({ hips: hipsAt(0.8, 0.05), torso: { spine: [18, 0, 0], chest: [22, 0, 0] } }), 'out'),
  key(1, S({}), 'inOut'),
]);

const flinch = clip(0.35, [
  key(0, S({}), 'out'),
  key(0.3, S({ hips: hipsAt(0.84, -0.12), torso: { spine: [-20, 0, 0], chest: [-24, 0, 0], head: [-30, 0, 0] },
    hands: { 'hand.R': [-0.6, 1.4, 0.2], 'hand.L': [0.5, 1.35, 0.2] } }), 'out'),
  key(1, S({}), 'inOut'),
]);

const launched = clip(0.9, [
  key(0, S({}), 'out'),
  key(0.3, S({ hips: [0.1, 1.3, -0.3], torso: { hips: [0, 0, 60], spine: [-20, 0, 60], chest: [-30, 0, 70], head: [-20, 0, 30] },
    hands: { 'hand.R': [-0.9, 1.6, -0.1], 'hand.L': [0.9, 1.1, -0.2] },
    feet: { 'foot.L': [0.3, 0.9, 0.2], 'foot.R': [-0.25, 0.4, 0.3] } }), 'out'),
  key(0.7, S({ hips: [0.1, 1.0, -0.2], torso: { hips: [-40, 0, -50], spine: [-60, 0, -50], chest: [-65, 0, -60], head: [-30, 0, -20] },
    hands: { 'hand.R': [-0.8, 1.2, -0.4], 'hand.L': [0.8, 1.3, -0.4] },
    feet: { 'foot.L': [0.3, 0.6, -0.2], 'foot.R': [-0.25, 0.5, -0.2] } }), 'inOut'),
  key(1, S({ hips: [0.1, 0.2, -0.2], torso: { hips: [-85, 0, -70], spine: [-86, 0, -70], chest: [-88, 0, -72], head: [-80, 0, -30] },
    hands: { 'hand.R': [-0.6, 0.1, -0.5], 'hand.L': [0.6, 0.1, -0.5] },
    feet: { 'foot.L': [0.3, 0.07, -0.4], 'foot.R': [-0.25, 0.07, -0.4] } }), 'inOut'),
]);

const getUp = clip(0.9, [
  key(0, S({ hips: [0.1, 0.2, -0.2], torso: { hips: [-85, 0, -70], spine: [-86, 0, -70], chest: [-88, 0, -72], head: [-80, 0, -30] },
    hands: { 'hand.R': [-0.6, 0.1, -0.5], 'hand.L': [0.6, 0.1, -0.5] },
    feet: { 'foot.L': [0.3, 0.07, -0.4], 'foot.R': [-0.25, 0.07, -0.4] } })),
  key(0.5, S({ hips: hipsAt(0.6, 0.05), torso: { spine: [30, 0, 0], chest: [34, 0, 0], head: [-8, 0, 0] },
    hands: { 'hand.R': [-0.2, 0.6, 0.3], 'hand.L': [0.2, 0.6, 0.3] } }), 'inOut'),
  key(1, S({}), 'inOut'),
]);

const scaredHop = clip(0.45, [
  key(0, S({}), 'out'),
  key(0.35, S({ hips: hipsAt(1.0, -0.25), torso: { spine: [-10, 0, 0], chest: [-12, 0, 0] },
    hands: { 'hand.R': [-0.45, 1.6, 0.25], 'hand.L': [0.45, 1.55, 0.25] }, feet: { 'foot.L': [0.12, 0.2, -0.15], 'foot.R': [-0.12, 0.22, -0.2] } }), 'out'),
  key(1, S({ hips: hipsAt(0.84, -0.3) }), 'inOut'),
]);

// Flee: panicked run, arms flailing, head turning.
const flee = clip(0.5, [
  key(0, S({ hips: hipsAt(0.86), torso: { spine: [20, 0, 0], chest: [24, 0, 0], head: [-10, 20, 0] },
    hands: { 'hand.R': [-0.5, 1.7, 0.0], 'hand.L': [0.5, 0.9, -0.2] }, feet: { 'foot.L': [0.12, 0.07, 0.4], 'foot.R': [-0.1, 0.07, -0.3] } })),
  key(0.25, S({ hips: hipsAt(0.9), torso: { spine: [20, 0, 0], chest: [24, 0, 0], head: [-10, -20, 0] },
    hands: { 'hand.R': [-0.5, 0.9, -0.2], 'hand.L': [0.5, 1.7, 0.0] }, feet: { 'foot.L': [0.12, 0.25, 0.05], 'foot.R': [-0.1, 0.07, -0.1] } })),
  key(0.5, S({ hips: hipsAt(0.86), torso: { spine: [20, 0, 0], chest: [24, 0, 0], head: [-10, 20, 0] },
    hands: { 'hand.R': [-0.5, 1.7, 0.0], 'hand.L': [0.5, 0.9, -0.2] }, feet: { 'foot.R': [-0.12, 0.07, 0.4], 'foot.L': [0.1, 0.07, -0.3] } })),
  key(1, S({ hips: hipsAt(0.86), torso: { spine: [20, 0, 0], chest: [24, 0, 0], head: [-10, 20, 0] },
    hands: { 'hand.R': [-0.5, 1.7, 0.0], 'hand.L': [0.5, 0.9, -0.2] }, feet: { 'foot.L': [0.12, 0.07, 0.4], 'foot.R': [-0.1, 0.07, -0.3] } })),
], true);

const regroup = clip(1.0, [
  key(0, S({ hips: hipsAt(0.9), torso: { spine: [-2, 0, 0], chest: [0, 30, 0], head: [-4, 40, 0] } })),
  key(0.5, S({ hips: hipsAt(0.92), torso: { spine: [-2, 0, 0], chest: [0, -10, 0], head: [-4, -20, 0] } })),
  key(1, S({ hips: hipsAt(0.9), torso: { spine: [-2, 0, 0], chest: [0, 30, 0], head: [-4, 40, 0] } })),
], true);

// Rally: sword up, two pumps.
const rally = clip(1.2, [
  key(0, S({}), 'out'),
  key(0.3, S({ hips: hipsAt(0.95), torso: { spine: [-8, 0, 0], chest: [-12, 0, 0], head: [-20, 0, 0] },
    hands: { 'hand.R': [-0.2, 2.15, 0.05], 'hand.L': [0.3, 1.4, 0.2] }, dirs: { 'hand.R': [0, 1, 0.05] } }), 'out'),
  key(0.5, S({ hips: hipsAt(0.9), torso: { spine: [-8, 0, 0], chest: [-12, 0, 0], head: [-20, 0, 0] },
    hands: { 'hand.R': [-0.2, 1.95, 0.1], 'hand.L': [0.3, 1.4, 0.2] }, dirs: { 'hand.R': [0, 1, 0.05] } }), 'inOut'),
  key(0.7, S({ hips: hipsAt(0.95), torso: { spine: [-8, 0, 0], chest: [-12, 0, 0], head: [-20, 0, 0] },
    hands: { 'hand.R': [-0.2, 2.15, 0.05], 'hand.L': [0.3, 1.4, 0.2] }, dirs: { 'hand.R': [0, 1, 0.05] } }), 'inOut'),
  key(1, S({}), 'inOut'),
]);

// Broken: knees bent, arms hanging, wobbling.
const broken = clip(1.4, [
  key(0, S({ hips: [0.0, 0.78, 0], torso: { spine: [24, 0, 8], chest: [30, 0, 10], head: [-10, 0, 0] },
    hands: { 'hand.R': [-0.35, 0.85, 0.3], 'hand.L': [0.35, 0.9, 0.2] }, feet: { 'foot.L': [0.12, 0.07, 0.1], 'foot.R': [-0.12, 0.07, 0.1] } }), 'inOut'),
  key(0.5, S({ hips: [0.05, 0.76, 0], torso: { spine: [26, 0, -10], chest: [32, 0, -12], head: [-10, 0, 0] },
    hands: { 'hand.R': [-0.35, 0.8, 0.3], 'hand.L': [0.4, 0.95, 0.25] }, feet: { 'foot.L': [0.12, 0.07, 0.1], 'foot.R': [-0.12, 0.07, 0.1] } }), 'inOut'),
  key(1, S({ hips: [0.0, 0.78, 0], torso: { spine: [24, 0, 8], chest: [30, 0, 10], head: [-10, 0, 0] },
    hands: { 'hand.R': [-0.35, 0.85, 0.3], 'hand.L': [0.35, 0.9, 0.2] }, feet: { 'foot.L': [0.12, 0.07, 0.1], 'foot.R': [-0.12, 0.07, 0.1] } }), 'inOut'),
], true);

const death = clip(1.2, [
  key(0, S({}), 'out'),
  key(0.4, S({ hips: [0, 0.5, -0.2], torso: { spine: [-30, 0, 0], chest: [-40, 0, 0], head: [-30, 0, 0] },
    hands: { 'hand.R': [-0.5, 0.8, 0.2], 'hand.L': [0.5, 0.8, 0.2] }, feet: { 'foot.L': [0.12, 0.07, 0.25], 'foot.R': [-0.12, 0.07, 0.15] } }), 'in'),
  key(1, S({ hips: [0, 0.2, 0.2], torso: { hips: [-85, 0, 0], spine: [-86, 0, 0], chest: [-88, 0, 0], neck: [-88, 0, 0], head: [-80, 0, 0] },
    hands: { 'hand.R': [-0.6, 0.1, -0.2], 'hand.L': [0.6, 0.1, -0.2] }, feet: { 'foot.L': [0.12, 0.07, 0.95], 'foot.R': [-0.12, 0.07, 0.9] } }), 'in'),
]);

// Shield pawn: the shield arm (hand.L) carries the shield; the sword hand stays low.
const SHIELD_UP = { 'hand.L': [0.22, 1.32, 0.5], 'hand.R': [-0.12, 1.02, 0.5] };
const shieldBlock = clip(1.6, [
  key(0, S({ hands: SHIELD_UP, dirs: { 'hand.R': [0, 0.3, 0.95] }, hips: hipsAt(0.9) })),
  key(0.5, S({ hands: { 'hand.L': [0.26, 1.34, 0.52], 'hand.R': [-0.1, 1.04, 0.52] }, dirs: { 'hand.R': [0, 0.3, 0.95] }, hips: hipsAt(0.92) })),
  key(1, S({ hands: SHIELD_UP, dirs: { 'hand.R': [0, 0.3, 0.95] }, hips: hipsAt(0.9) })),
], true);

const shieldWalk = clip(1.0, [
  key(0, S({ hips: hipsAt(0.88), hands: SHIELD_UP, feet: LEG, torso: { spine: [6, 0, 0], chest: [8, 0, 0] } })),
  key(0.25, S({ hips: hipsAt(0.92), hands: SHIELD_UP, feet: { 'foot.L': [0.1, 0.1, 0.05], 'foot.R': [-0.1, 0.07, -0.12] }, torso: { spine: [6, 0, 0], chest: [8, 0, 0] } })),
  key(0.5, S({ hips: hipsAt(0.88), hands: SHIELD_UP, feet: LEG2, torso: { spine: [6, 0, 0], chest: [8, 0, 0] } })),
  key(0.75, S({ hips: hipsAt(0.92), hands: SHIELD_UP, feet: { 'foot.R': [-0.1, 0.1, 0.05], 'foot.L': [0.1, 0.07, -0.12] }, torso: { spine: [6, 0, 0], chest: [8, 0, 0] } })),
  key(1, S({ hips: hipsAt(0.88), hands: SHIELD_UP, feet: LEG, torso: { spine: [6, 0, 0], chest: [8, 0, 0] } })),
], true);

// Bash: the shield arm pulls back (the shield is down), then drives forward into the contact at t 0.6.
const shieldBash = clip(0.7, [
  key(0, S({ hips: hipsAt(0.88), torso: { spine: [-4, 0, 0], chest: [-6, 0, 0] },
    hands: { 'hand.L': [0.34, 1.0, -0.3], 'hand.R': [-0.3, 1.0, -0.2] }, dirs: { 'hand.L': [0, 0, -1] } }), 'in'),
  key(0.6, S({ hips: hipsAt(0.84, 0.14), torso: { spine: [14, 0, 0], chest: [18, 0, 0] },
    hands: { 'hand.L': [0.14, 1.1, 0.95], 'hand.R': [-0.12, 0.95, 0.6] }, dirs: { 'hand.L': [0, 0, 1] },
    feet: { 'foot.L': [0.1, 0.07, 0.3], 'foot.R': [-0.1, 0.07, -0.1] } }), 'out'),
  key(1, S({ hips: hipsAt(0.88, 0.05), torso: { spine: [8, 0, 0], chest: [10, 0, 0] },
    hands: { 'hand.L': [0.22, 1.2, 0.7], 'hand.R': [-0.2, 1.0, 0.4] }, dirs: { 'hand.L': [0, 0, 1] } }), 'inOut'),
]);

// Shield broken: the shield arm is flung out, knees dip, head snaps back. Held for the 1 s stagger.
const shieldBreak = clip(1.0, [
  key(0, S({ hips: [0, 0.8, -0.1], torso: { spine: [-16, 0, 0], chest: [-20, 0, 0], head: [-24, 0, 0] },
    hands: { 'hand.L': [0.7, 1.5, -0.1], 'hand.R': [-0.5, 1.1, 0.1] }, feet: { 'foot.L': [0.12, 0.07, 0.1], 'foot.R': [-0.12, 0.07, 0.1] } }), 'out'),
  key(0.35, S({ hips: [0, 0.76, -0.12], torso: { spine: [-22, 0, 0], chest: [-26, 0, 0], head: [-30, 0, 0] },
    hands: { 'hand.L': [0.8, 1.7, -0.2], 'hand.R': [-0.6, 1.0, 0.1] }, feet: { 'foot.L': [0.12, 0.07, 0.1], 'foot.R': [-0.12, 0.07, 0.1] } }), 'inOut'),
  key(1, S({ hips: [0, 0.8, -0.1], torso: { spine: [-16, 0, 0], chest: [-20, 0, 0], head: [-24, 0, 0] },
    hands: { 'hand.L': [0.7, 1.5, -0.1], 'hand.R': [-0.5, 1.1, 0.1] }, feet: { 'foot.L': [0.12, 0.07, 0.1], 'foot.R': [-0.12, 0.07, 0.1] } }), 'inOut'),
]);

// Ranged pawn: a blaster held at the chest. Aim raises it toward her during the windup.
const BLASTER = { 'hand.R': [-0.2, 1.3, 0.42], 'hand.L': [0.12, 1.28, 0.6] };
const rangedAim = clip(0.6, [
  key(0, S({ hands: { 'hand.R': [-0.22, 1.16, 0.46], 'hand.L': [0.22, 1.16, 0.46] } }), 'out'),
  key(1, S({ hips: hipsAt(0.88), torso: { spine: [4, 0, 0], chest: [6, 0, 0], head: [-8, 0, 0] },
    hands: BLASTER, dirs: { 'hand.R': [0, 0.05, 1] } }), 'in'),
]);

// Shooting: the blaster kicks back on each shot of the burst (three kicks over the clip).
const rangedShoot = clip(0.6, [
  key(0, S({ hips: hipsAt(0.88), hands: BLASTER, dirs: { 'hand.R': [0, 0.05, 1] } }), 'out'),
  key(0.12, S({ hips: hipsAt(0.86, -0.06), torso: { spine: [-4, 0, 0], chest: [-4, 0, 0] },
    hands: { 'hand.R': [-0.2, 1.3, 0.2], 'hand.L': [0.12, 1.28, 0.4] }, dirs: { 'hand.R': [0, 0.1, 1] } }), 'out'),
  key(0.3, S({ hips: hipsAt(0.88), hands: BLASTER, dirs: { 'hand.R': [0, 0.05, 1] } }), 'inOut'),
  key(0.42, S({ hips: hipsAt(0.86, -0.06), torso: { spine: [-4, 0, 0], chest: [-4, 0, 0] },
    hands: { 'hand.R': [-0.2, 1.3, 0.2], 'hand.L': [0.12, 1.28, 0.4] }, dirs: { 'hand.R': [0, 0.1, 1] } }), 'out'),
  key(1, S({ hips: hipsAt(0.88), hands: BLASTER, dirs: { 'hand.R': [0, 0.05, 1] } }), 'inOut'),
]);

// Backing away: a quick run with the blaster held in both hands, looking back at her.
const rangedRun = clip(0.5, [
  key(0, S({ hips: hipsAt(0.84), torso: { spine: [14, 0, 0], chest: [16, 0, 0], head: [-6, 20, 0] }, hands: BLASTER,
    feet: { 'foot.L': [0.12, 0.07, 0.4], 'foot.R': [-0.1, 0.07, -0.3] } })),
  key(0.25, S({ hips: hipsAt(0.9), torso: { spine: [14, 0, 0], chest: [16, 0, 0], head: [-6, 20, 0] }, hands: BLASTER,
    feet: { 'foot.L': [0.12, 0.25, 0.05], 'foot.R': [-0.1, 0.07, -0.12] } })),
  key(0.5, S({ hips: hipsAt(0.84), torso: { spine: [14, 0, 0], chest: [16, 0, 0], head: [-6, 20, 0] }, hands: BLASTER,
    feet: { 'foot.R': [-0.12, 0.07, 0.4], 'foot.L': [0.1, 0.07, -0.3] } })),
  key(0.75, S({ hips: hipsAt(0.9), torso: { spine: [14, 0, 0], chest: [16, 0, 0], head: [-6, 20, 0] }, hands: BLASTER,
    feet: { 'foot.R': [-0.12, 0.25, 0.05], 'foot.L': [0.1, 0.07, -0.12] } })),
  key(1, S({ hips: hipsAt(0.84), torso: { spine: [14, 0, 0], chest: [16, 0, 0], head: [-6, 20, 0] }, hands: BLASTER,
    feet: { 'foot.L': [0.12, 0.07, 0.4], 'foot.R': [-0.1, 0.07, -0.3] } })),
], true);

export const PAWN_CLIPS = {
  pawn_idle: idle, pawn_walk: walk, pawn_run: run, pawn_circle: circle,
  pawn_windup: windup, pawn_strike: strike, pawn_recover: recover, pawn_flinch: flinch,
  pawn_launched: launched, pawn_getUp: getUp, pawn_scaredHop: scaredHop, pawn_flee: flee,
  pawn_regroup: regroup, pawn_rally: rally, pawn_broken: broken, pawn_death: death,
  shield_block: shieldBlock, shield_walk: shieldWalk, shield_bash: shieldBash, shield_break: shieldBreak,
  ranged_aim: rangedAim, ranged_shoot: rangedShoot, ranged_run: rangedRun,
};
