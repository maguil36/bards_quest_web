// locomotion.js: Alexis's body clips (no weapon). Written as hand, foot and torso targets; see author.js.
import { READY, over, mirror, key, clip } from './author.js';

const S = (x) => over(READY, x);
const hipsAt = (y, z = 0) => [0, y, z];

// Stride pose for a run or wall run: front foot forward, back foot back, arms opposed.
function stride({ front = 0.34, back = -0.3, lift = 0.07, hipY = 0.86, lean = 14, arm = 0.3 }) {
  return S({
    hips: hipsAt(hipY),
    torso: { hips: [lean * 0.4, 0, 0], spine: [lean, 0, 0], chest: [lean + 2, 0, 0], neck: [-6, 0, 0], head: [-8, 0, 0] },
    hands: { 'hand.R': [-0.3, 1.04, -0.2 - arm * 0.9], 'hand.L': [0.3, 1.12, 0.2 + arm * 0.9] },
    feet: { 'foot.R': [-0.1, lift, front], 'foot.L': [0.1, 0.07, back] },
  });
}

// Left and right halves of a running cycle, mirrored so the cycle matches.
function runCycle({ stride: st = 0.42, back = -0.4, lift = 0.24, hipY = 0.84, lean = 18, arm = 0.45 } = {}) {
  const a = stride({ front: st, back, lift, hipY, lean, arm });
  const passing = S({
    hips: hipsAt(0.95),
    torso: { hips: [lean * 0.4, 0, 0], spine: [lean, 0, 0], chest: [lean + 2, 0, 0], neck: [-6, 0, 0], head: [-8, 0, 0] },
    hands: { 'hand.R': [-0.24, 1.1, 0.02], 'hand.L': [0.24, 1.1, 0.04] },
    feet: { 'foot.R': [-0.1, 0.07, 0.02], 'foot.L': [0.1, lift, 0.0] },
  });
  const b = mirror(a);
  const passing2 = mirror(passing);
  return [
    key(0, a, 'inOut'),
    key(0.25, passing, 'inOut'),
    key(0.5, b, 'inOut'),
    key(0.75, passing2, 'inOut'),
    key(1, a, 'inOut'),
  ];
}

// Idle: angry, restless bounce on the spot.
const idleKeys = () => {
  const base = S({ torso: { spine: [9, 0, 0], chest: [12, 0, 0], neck: [-6, 0, 0], head: [-8, 0, 0] } });
  const up = S({ hips: hipsAt(0.925), torso: { spine: [9, 0, 0], chest: [11, 0, 0], neck: [-6, 0, 0], head: [-8, 0, 0] },
    hands: { 'hand.L': [0.24, 1.2, 0.5], 'hand.R': [-0.24, 1.2, 0.5] } });
  const down = S({ hips: hipsAt(0.88), hands: { 'hand.L': [0.2, 1.08, 0.42], 'hand.R': [-0.2, 1.08, 0.42] } });
  return [key(0, base), key(0.25, up), key(0.5, down), key(0.75, up), key(1, base)];
};

const idle = clip(2.0, idleKeys(), true);

const run = clip(0.6, runCycle(), true);

const wallRun = clip(0.5, runCycle({ stride: 0.3, back: -0.2, lift: 0.18, hipY: 0.88, lean: 6, arm: 0.25 }), true);

// Jump: crouch, launch with arms up, tuck at the top.
const jump = clip(0.6, [
  key(0, S({ hips: hipsAt(0.66), torso: { spine: [30, 0, 0], chest: [34, 0, 0] },
    hands: { 'hand.L': [0.26, 0.78, -0.25], 'hand.R': [-0.26, 0.78, -0.25] }, feet: { 'foot.L': [0.12, 0.07, 0.12], 'foot.R': [-0.12, 0.07, 0.12] } }), 'out'),
  key(0.3, S({ hips: hipsAt(1.0), torso: { spine: [-4, 0, 0], chest: [-6, 0, 0], head: [-14, 0, 0] },
    hands: { 'hand.L': [0.3, 1.9, 0.02], 'hand.R': [-0.3, 1.9, 0.02] }, feet: { 'foot.L': [0.12, 0.6, 0.15], 'foot.R': [-0.12, 0.5, 0.2] } }), 'out'),
  key(0.7, S({ hips: hipsAt(1.05), torso: { spine: [6, 0, 0], chest: [8, 0, 0] },
    hands: { 'hand.L': [0.3, 1.5, 0.3], 'hand.R': [-0.3, 1.5, 0.3] }, feet: { 'foot.L': [0.14, 0.9, 0.5], 'foot.R': [-0.14, 0.9, 0.5] } }), 'inOut'),
  key(1, S({ hips: hipsAt(1.05), torso: { spine: [6, 0, 0], chest: [8, 0, 0] },
    hands: { 'hand.L': [0.3, 1.5, 0.3], 'hand.R': [-0.3, 1.5, 0.3] }, feet: { 'foot.L': [0.14, 0.9, 0.5], 'foot.R': [-0.14, 0.9, 0.5] } }), 'inOut'),
]);

// Air jump: a second jump in mid-air. Arms sweep up, legs tuck.
const airJump = clip(0.45, [
  key(0, S({ hips: hipsAt(1.0), hands: { 'hand.L': [0.4, 1.0, 0.1], 'hand.R': [-0.4, 1.0, 0.1] } }), 'out'),
  key(0.4, S({ hips: hipsAt(1.14), torso: { spine: [-6, 0, 0], chest: [-8, 0, 0], head: [-16, 0, 0] },
    hands: { 'hand.L': [0.2, 2.0, 0.0], 'hand.R': [-0.2, 2.0, 0.0] }, feet: { 'foot.L': [0.12, 1.0, 0.5], 'foot.R': [-0.12, 0.9, 0.55] } }), 'inOut'),
  key(1, S({ hips: hipsAt(1.1), torso: { spine: [10, 0, 0], chest: [14, 0, 0] },
    hands: { 'hand.L': [0.25, 1.6, 0.3], 'hand.R': [-0.25, 1.6, 0.3] }, feet: { 'foot.L': [0.12, 1.0, 0.45], 'foot.R': [-0.12, 0.95, 0.5] } }), 'inOut'),
]);

// Fall: arms out and sway, legs apart. Loops.
const FALL_A = S({ hips: hipsAt(0.98), torso: { spine: [-8, 0, 0], chest: [-6, 0, 0], head: [-10, 0, 0] },
  hands: { 'hand.L': [0.8, 1.22, 0.1], 'hand.R': [-0.8, 1.22, 0.1] }, feet: { 'foot.L': [0.22, 0.78, 0.22], 'foot.R': [-0.24, 0.62, -0.12] } });
const FALL_B = S({ hips: hipsAt(1.02), torso: { spine: [-4, 0, 8], chest: [-4, 0, 10], head: [-10, 0, 0] },
  hands: { 'hand.L': [0.7, 1.4, 0.3], 'hand.R': [-0.85, 1.12, -0.12] }, feet: { 'foot.L': [0.26, 0.6, 0.12], 'foot.R': [-0.22, 0.82, 0.2] } });
const fall = clip(0.7, [key(0, FALL_A), key(0.5, FALL_B), key(1, FALL_A)], true);

// Land: hard touchdown, then back up.
const land = clip(0.4, [
  key(0, S({ hips: hipsAt(0.66), torso: { spine: [30, 0, 0], chest: [34, 0, 0] },
    hands: { 'hand.L': [0.3, 0.55, 0.6], 'hand.R': [-0.3, 0.55, 0.6] }, feet: { 'foot.L': [0.12, 0.07, 0.12], 'foot.R': [-0.12, 0.07, 0.12] } }), 'out'),
  key(0.45, S({ hips: hipsAt(0.84), torso: { spine: [14, 0, 0], chest: [16, 0, 0] } }), 'inOut'),
  key(1, S({}), 'inOut'),
]);

// Block: guard high, forearms up in front.
const block = clip(0.25, [
  key(0, S({}), 'out'),
  key(1, S({ hips: hipsAt(0.84), torso: { spine: [6, 0, 0], chest: [6, 0, 0], head: [-4, 0, 0] },
    hands: { 'hand.L': [0.14, 1.5, 0.4], 'hand.R': [-0.14, 1.5, 0.4] },
    feet: { 'foot.L': [0.14, 0.07, 0.2], 'foot.R': [-0.14, 0.07, -0.02] } }), 'out'),
]);

// Parry: a quick palm-out deflection, then back.
const parry = clip(0.3, [
  key(0, S({}), 'out'),
  key(0.3, S({ hips: hipsAt(0.84), torso: { spine: [16, 0, 0], chest: [20, 0, 0] },
    hands: { 'hand.L': [0.16, 1.45, 0.85], 'hand.R': [-0.2, 1.35, 0.7] } }), 'out'),
  key(1, S({}), 'inOut'),
]);

// The dodge: a low dash, one for each way she can go as seen from her facing (render/poser.js picks it). She is down at
// once, slides through and comes up.
const dash = (pose) => clip(0.42, [key(0, S({}), 'out'), key(0.2, pose, 'inOut'), key(0.72, pose, 'inOut'), key(1, S({}), 'inOut')]);
const LEFT = S({
  hips: [0.22, 0.66, 0], torso: { hips: [4, 0, -16], spine: [10, 0, -24], chest: [12, 0, -28], head: [-8, 0, 10] },
  hands: { 'hand.L': [0.72, 0.8, 0.3], 'hand.R': [-0.42, 1.25, -0.2] },
  feet: { 'foot.L': [0.68, 0.07, 0.12], 'foot.R': [-0.46, 0.07, -0.1] }
});
const dodge = dash(LEFT), dodgeRight = dash(mirror(LEFT));
const dodgeAhead = dash(S({
  hips: [0, 0.64, 0.12], torso: { hips: [14, 0, 0], spine: [34, 0, 0], chest: [40, 0, 0], neck: [-14, 0, 0], head: [-26, 0, 0] },
  hands: { 'hand.L': [0.42, 0.86, -0.18], 'hand.R': [-0.44, 0.9, -0.22] },
  feet: { 'foot.L': [0.14, 0.07, 0.66], 'foot.R': [-0.14, 0.12, -0.62] }
}));
const dodgeBack = dash(S({
  hips: [0, 0.64, -0.14], torso: { hips: [8, 0, 0], spine: [24, 0, 0], chest: [30, 0, 0], neck: [-10, 0, 0], head: [-20, 0, 0] },
  hands: { 'hand.L': [0.4, 0.86, 0.5], 'hand.R': [-0.5, 0.94, 0.16] },
  feet: { 'foot.L': [0.18, 0.07, 0.56], 'foot.R': [-0.24, 0.07, -0.52] }
}));

// Hurt: snaps back with arms flung out.
const hurt = clip(0.4, [
  key(0, S({}), 'out'),
  key(0.2, S({ hips: [0, 0.86, -0.12], torso: { spine: [-18, 0, 0], chest: [-22, 0, 0], head: [-30, 0, 0] },
    hands: { 'hand.L': [0.85, 1.25, 0.0], 'hand.R': [-0.85, 1.25, 0.0] } }), 'out'),
  key(1, S({}), 'inOut'),
]);

// Death: stagger, buckle, lie on the back.
const death = clip(1.4, [
  key(0, S({}), 'out'),
  key(0.25, S({ hips: [0, 0.82, -0.2], torso: { spine: [-16, 0, 0], chest: [-20, 0, 0], head: [-24, 0, 0] },
    hands: { 'hand.L': [0.6, 1.1, 0.2], 'hand.R': [-0.6, 1.05, 0.05] } }), 'out'),
  key(0.6, S({ hips: [0, 0.42, -0.3], torso: { spine: [-40, 0, 0], chest: [-55, 0, 0], head: [-30, 0, 0] },
    hands: { 'hand.L': [0.55, 0.6, 0.35], 'hand.R': [-0.55, 0.5, 0.3] },
    feet: { 'foot.L': [0.12, 0.07, 0.2], 'foot.R': [-0.12, 0.07, 0.1] } }), 'in'),
  key(1, S({ hips: [0, 0.2, 0.25], torso: { hips: [-85, 0, 0], spine: [-86, 0, 0], chest: [-88, 0, 0], neck: [-88, 0, 0], head: [-80, 0, 0] },
    hands: { 'hand.L': [0.55, 0.1, -0.2], 'hand.R': [-0.55, 0.1, -0.2] },
    feet: { 'foot.L': [0.12, 0.07, 0.95], 'foot.R': [-0.12, 0.07, 0.9] } }), 'in'),
]);

// Taunt (antagonize): chest out, one arm pointing at the enemy, head tilted back.
const taunt = clip(1.6, [
  key(0, S({}), 'out'),
  key(0.3, S({ hips: hipsAt(0.9), torso: { spine: [4, 0, 0], chest: [-4, 0, 0], neck: [-14, 0, 0], head: [-18, 0, 0] },
    hands: { 'hand.R': [-0.2, 1.45, 0.95], 'hand.L': [0.28, 0.98, -0.02] } }), 'out'),
  key(0.65, S({ hips: hipsAt(0.9), torso: { spine: [4, 0, 0], chest: [-4, 0, 0], neck: [-14, 0, 0], head: [-18, 0, 0] },
    hands: { 'hand.R': [-0.55, 1.5, 0.7], 'hand.L': [0.28, 0.98, -0.02] } }), 'inOut'),
  key(1, S({}), 'inOut'),
]);

// Heal: hands cupped at the chest, the body breathes. Loops while she holds the button.
const heal = clip(1.4, [
  key(0, S({ hips: hipsAt(0.9), hands: { 'hand.L': [0.14, 1.22, 0.42], 'hand.R': [-0.14, 1.22, 0.42] }, torso: { head: [8, 0, 0] } })),
  key(0.5, S({ hips: hipsAt(0.92), torso: { spine: [10, 0, 0], chest: [12, 0, 0], head: [6, 0, 0] },
    hands: { 'hand.L': [0.1, 1.28, 0.44], 'hand.R': [-0.1, 1.28, 0.44] } })),
  key(1, S({ hips: hipsAt(0.9), hands: { 'hand.L': [0.14, 1.22, 0.42], 'hand.R': [-0.14, 1.22, 0.42] }, torso: { head: [8, 0, 0] } })),
], true);

export const LOCOMOTION = { idle, run, jump, airJump, fall, land, block, parry, dodge, dodgeRight, dodgeAhead, dodgeBack, hurt, death, wallRun, taunt, heal };
