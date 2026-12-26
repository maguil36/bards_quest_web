// heavy.js: rook and bishop clips (stick figures now). Same bone names as Alexis, authored with author.js.
// Rook: heavy, wide, slow. Bishop: upright, floating, with long arms for casting.
import { READY, over, key, clip } from './author.js';

const S = (x) => over(READY, x);
const LEG = { 'foot.L': [0.22, 0.07, 0.1], 'foot.R': [-0.22, 0.07, 0.1] };
const LEG_A = { 'foot.L': [0.22, 0.07, 0.35], 'foot.R': [-0.22, 0.07, -0.1] };
const LEG_B = { 'foot.L': [0.22, 0.07, -0.1], 'foot.R': [-0.22, 0.07, 0.35] };

// ----- rook -----
const rookIdle = clip(2.6, [
  key(0, S({ hips: [0, 0.92, 0], feet: LEG, torso: { spine: [6, 0, 0], chest: [8, 0, 0], head: [-6, 0, 0] } })),
  key(0.19, S({ hips: [0, 0.95, 0], feet: LEG, torso: { spine: [6, 0, 0], chest: [8, 0, 0], head: [-6, 6, 0] } })),
  key(0.38, S({ hips: [0, 0.92, 0], feet: LEG, torso: { spine: [6, 0, 0], chest: [8, 0, 0], head: [-6, 0, 0] } })),
  key(0.58, S({ hips: [0, 0.95, 0], feet: LEG, torso: { spine: [6, 0, 0], chest: [8, 0, 0], head: [-6, -6, 0] } })),
  key(1, S({ hips: [0, 0.92, 0], feet: LEG, torso: { spine: [6, 0, 0], chest: [8, 0, 0], head: [-6, 0, 0] } })),
], true);

// Slow, heavy steps: the hips sway over the planted foot.
const rookWalk = clip(1.6, [
  key(0, S({ hips: [0.06, 0.9, 0], feet: LEG_A, torso: { spine: [8, 0, 0], chest: [10, 0, 0] } })),
  key(0.5, S({ hips: [-0.06, 0.9, 0], feet: LEG_B, torso: { spine: [8, 0, 0], chest: [10, 0, 0] } })),
  key(1, S({ hips: [0.06, 0.9, 0], feet: LEG_A, torso: { spine: [8, 0, 0], chest: [10, 0, 0] } })),
], true);

const rookRun = clip(0.7, [
  key(0, S({ hips: [0, 0.84, 0], feet: { 'foot.L': [0.22, 0.07, 0.5], 'foot.R': [-0.22, 0.07, -0.35] },
    torso: { spine: [18, 0, 0], chest: [20, 0, 0] }, hands: { 'hand.R': [-0.5, 1.0, 0.4], 'hand.L': [0.5, 1.0, -0.2] } })),
  key(0.5, S({ hips: [0, 0.84, 0], feet: { 'foot.R': [-0.22, 0.07, 0.5], 'foot.L': [0.22, 0.07, -0.35] },
    torso: { spine: [18, 0, 0], chest: [20, 0, 0] }, hands: { 'hand.L': [0.5, 1.0, 0.4], 'hand.R': [-0.5, 1.0, -0.2] } })),
  key(1, S({ hips: [0, 0.84, 0], feet: { 'foot.L': [0.22, 0.07, 0.5], 'foot.R': [-0.22, 0.07, -0.35] },
    torso: { spine: [18, 0, 0], chest: [20, 0, 0] }, hands: { 'hand.R': [-0.5, 1.0, 0.4], 'hand.L': [0.5, 1.0, -0.2] } })),
], true);

// Overhead slam. Contact (t 0.35 to 0.5) is the downswing; the club ends at the ground in front.
const rookSlam = clip(1.2, [
  key(0, S({ hips: [0, 0.9, 0], feet: LEG, torso: { spine: [6, 0, 0], chest: [8, 0, 0] } }), 'out'),
  key(0.3, S({ hips: [0, 0.95, 0], feet: LEG, torso: { spine: [-6, 0, 0], chest: [-10, 0, 0], head: [-16, 0, 0] },
    hands: { 'hand.R': [-0.3, 2.3, -0.2], 'hand.L': [0.3, 2.3, -0.2] }, dirs: { 'hand.R': [0, 0.6, -0.8], 'hand.L': [0, 0.6, -0.8] } }), 'in'),
  key(0.5, S({ hips: [0, 0.6, 0.25], feet: LEG, torso: { spine: [36, 0, 0], chest: [44, 0, 0], head: [-10, 0, 0] },
    hands: { 'hand.R': [-0.3, 0.25, 1.1], 'hand.L': [0.3, 0.25, 1.1] }, dirs: { 'hand.R': [0, -0.4, 0.9], 'hand.L': [0, -0.4, 0.9] } }), 'out'),
  key(0.75, S({ hips: [0, 0.88, 0.1], feet: LEG, torso: { spine: [14, 0, 0], chest: [18, 0, 0] },
    hands: { 'hand.R': [-0.3, 0.4, 0.9], 'hand.L': [0.3, 0.4, 0.9] } }), 'inOut'),
  key(1, S({ hips: [0, 0.9, 0], feet: LEG, torso: { spine: [6, 0, 0], chest: [8, 0, 0] } })),
]);

// Wide sweep: the club comes round from her right to her left at hip height. Contact is t 0.35 to 0.5.
const rookSweep = clip(1.0, [
  key(0, S({ hips: [0, 0.9, 0], feet: LEG, torso: { spine: [6, 0, 0], chest: [8, 30, 0] },
    hands: { 'hand.R': [-1.1, 1.2, 0.2], 'hand.L': [-0.7, 1.2, 0.5] } }), 'out'),
  key(0.35, S({ hips: [0, 0.9, 0], feet: LEG, torso: { spine: [6, 0, 0], chest: [8, -10, 0] },
    hands: { 'hand.R': [-0.6, 1.1, 0.6], 'hand.L': [0.2, 1.1, 0.8] } }), 'in'),
  key(0.5, S({ hips: [0, 0.9, 0], feet: LEG, torso: { spine: [6, 0, 0], chest: [8, -40, 0] },
    hands: { 'hand.R': [1.0, 1.1, 0.5], 'hand.L': [1.1, 1.1, 0.3] } }), 'out'),
  key(0.75, S({ hips: [0, 0.9, 0], feet: LEG, torso: { spine: [6, 0, 0], chest: [8, -44, 0] },
    hands: { 'hand.R': [1.0, 1.0, 0.4], 'hand.L': [1.1, 1.0, 0.2] } }), 'inOut'),
  key(1, S({ hips: [0, 0.9, 0], feet: LEG, torso: { spine: [6, 0, 0], chest: [8, 0, 0] } })),
]);

// Charge: head down, shoulders forward, legs pumping, the club held back.
const rookCharge = clip(0.5, [
  key(0, S({ hips: [0, 0.8, 0], feet: { 'foot.L': [0.22, 0.07, 0.45], 'foot.R': [-0.22, 0.07, -0.3] },
    torso: { spine: [24, 0, 0], chest: [26, 0, 0], head: [-14, 0, 0] }, hands: { 'hand.R': [-0.5, 1.2, -0.3], 'hand.L': [0.5, 1.2, 0.1] } })),
  key(0.5, S({ hips: [0, 0.8, 0], feet: { 'foot.R': [-0.22, 0.07, 0.45], 'foot.L': [0.22, 0.07, -0.3] },
    torso: { spine: [24, 0, 0], chest: [26, 0, 0], head: [-14, 0, 0] }, hands: { 'hand.L': [0.5, 1.2, -0.3], 'hand.R': [-0.5, 1.2, 0.1] } })),
  key(1, S({ hips: [0, 0.8, 0], feet: { 'foot.L': [0.22, 0.07, 0.45], 'foot.R': [-0.22, 0.07, -0.3] },
    torso: { spine: [24, 0, 0], chest: [26, 0, 0], head: [-14, 0, 0] }, hands: { 'hand.R': [-0.5, 1.2, -0.3], 'hand.L': [0.5, 1.2, 0.1] } })),
], true);

// Kneeling after full stagger: knees down, hands on the ground, head low. Holds the last pose while it kneels.
const KNEEL = { hips: [0, 0.5, 0], feet: { 'foot.L': [0.22, 0.07, 0.25], 'foot.R': [-0.22, 0.07, 0.25] },
  torso: { spine: [30, 0, 0], chest: [30, 0, 0], head: [-20, 0, 0] },
  hands: { 'hand.R': [-0.4, 0.45, 0.5], 'hand.L': [0.4, 0.45, 0.5] } };
const rookStagger = clip(2.0, [
  key(0, S({}), 'out'),
  key(0.25, S(KNEEL), 'in'),
  key(0.5, S({ ...KNEEL, hips: [0, 0.48, 0.02] }), 'inOut'),
  key(0.75, S(KNEEL), 'inOut'),
  key(1, S({ ...KNEEL, hips: [0, 0.48, 0.02] }), 'inOut'),
]);

const rookDeath = clip(1.4, [
  key(0, S({}), 'out'),
  key(0.4, S({ hips: [0, 0.6, -0.3], torso: { spine: [-30, 0, 0], chest: [-40, 0, 0], head: [-30, 0, 0] },
    hands: { 'hand.R': [-0.6, 0.8, 0.2], 'hand.L': [0.6, 0.8, 0.2] }, feet: LEG }), 'in'),
  key(1, S({ hips: [0, 0.2, 0.3], torso: { hips: [-85, 0, 0], spine: [-86, 0, 0], chest: [-88, 0, 0], neck: [-88, 0, 0], head: [-80, 0, 0] },
    hands: { 'hand.R': [-0.7, 0.1, -0.2], 'hand.L': [0.7, 0.1, -0.2] }, feet: { 'foot.L': [0.22, 0.07, 0.95], 'foot.R': [-0.22, 0.07, 0.9] } }), 'in'),
]);

// ----- bishop -----
const FLOAT = { feet: { 'foot.L': [0.1, 0.35, 0.05], 'foot.R': [-0.1, 0.35, 0.05] } };
const bishopFloat = clip(2.4, [
  key(0, S({ hips: [0, 1.0, 0], ...FLOAT, torso: { spine: [-4, 0, 0], chest: [-4, 0, 0], head: [-4, 0, 0] },
    hands: { 'hand.R': [-0.5, 1.1, 0.25], 'hand.L': [0.5, 1.1, 0.25] } })),
  key(0.21, S({ hips: [0, 1.06, 0], ...FLOAT, torso: { spine: [-4, 0, 0], chest: [-4, 0, 0], head: [-4, 0, 0] },
    hands: { 'hand.R': [-0.55, 1.2, 0.3], 'hand.L': [0.55, 1.2, 0.3] } })),
  key(0.5, S({ hips: [0, 1.0, 0], ...FLOAT, torso: { spine: [-4, 0, 0], chest: [-4, 0, 0], head: [-4, 0, 0] },
    hands: { 'hand.R': [-0.5, 1.1, 0.25], 'hand.L': [0.5, 1.1, 0.25] } })),
  key(0.71, S({ hips: [0, 1.06, 0], ...FLOAT, torso: { spine: [-4, 0, 0], chest: [-4, 0, 0], head: [-4, 0, 0] },
    hands: { 'hand.R': [-0.55, 1.2, 0.3], 'hand.L': [0.55, 1.2, 0.3] } })),
  key(1, S({ hips: [0, 1.0, 0], ...FLOAT, torso: { spine: [-4, 0, 0], chest: [-4, 0, 0], head: [-4, 0, 0] },
    hands: { 'hand.R': [-0.5, 1.1, 0.25], 'hand.L': [0.5, 1.1, 0.25] } })),
], true);

// Spell telegraph: both hands raised, palms out in front, body rising on its toes.
const bishopCast = clip(0.9, [
  key(0, S({ hips: [0, 1.0, 0], ...FLOAT }), 'out'),
  key(0.5, S({ hips: [0, 1.12, 0], ...FLOAT, torso: { spine: [-8, 0, 0], chest: [-10, 0, 0], head: [-10, 0, 0] },
    hands: { 'hand.R': [-0.35, 1.9, 0.35], 'hand.L': [0.35, 1.9, 0.35] }, dirs: { 'hand.R': [0, 0.3, 1], 'hand.L': [0, 0.3, 1] } }), 'in'),
  key(1, S({ hips: [0, 1.1, 0], ...FLOAT, torso: { spine: [-8, 0, 0], chest: [-10, 0, 0], head: [-10, 0, 0] },
    hands: { 'hand.R': [-0.35, 1.8, 0.4], 'hand.L': [0.35, 1.8, 0.4] } })),
]);

// Hex: one hand pushes forward and the other cups the orb.
const bishopHex = clip(0.8, [
  key(0, S({ hips: [0, 1.0, 0], ...FLOAT }), 'out'),
  key(0.5, S({ hips: [0, 1.0, -0.05], ...FLOAT, torso: { spine: [-6, 0, 0], chest: [-8, 0, 0] },
    hands: { 'hand.R': [-0.2, 1.4, 0.6], 'hand.L': [0.15, 1.35, 0.7] }, dirs: { 'hand.R': [0, 0, 1] } }), 'in'),
  key(1, S({ hips: [0, 1.02, 0], ...FLOAT, torso: { spine: [-4, 0, 0], chest: [-4, 0, 0] },
    hands: { 'hand.R': [-0.4, 1.3, 0.25], 'hand.L': [0.4, 1.25, 0.2] } })),
]);

// Bolt: the right arm is thrown straight out, the left hand trails back.
const bishopBolt = clip(0.7, [
  key(0, S({ hips: [0, 1.0, 0], ...FLOAT }), 'out'),
  key(0.5, S({ hips: [0, 1.0, -0.05], ...FLOAT, torso: { spine: [-4, 0, 0], chest: [-6, 14, 0] },
    hands: { 'hand.R': [-0.3, 1.5, 0.9], 'hand.L': [0.5, 1.0, -0.2] }, dirs: { 'hand.R': [0, 0.1, 1] } }), 'in'),
  key(1, S({ hips: [0, 1.0, 0], ...FLOAT, torso: { spine: [-4, 0, 0], chest: [-4, 0, 0] },
    hands: { 'hand.R': [-0.4, 1.3, 0.4], 'hand.L': [0.4, 1.1, 0.2] } })),
]);

// Blink telegraph: arms spread wide, the body stretches. Then it is gone.
const bishopBlink = clip(0.6, [
  key(0, S({ hips: [0, 1.0, 0], ...FLOAT }), 'out'),
  key(1, S({ hips: [0, 1.2, 0], ...FLOAT, torso: { spine: [-10, 0, 0], chest: [-12, 0, 0], head: [-12, 0, 0] },
    hands: { 'hand.R': [-1.0, 1.5, 0.1], 'hand.L': [1.0, 1.5, 0.1] } }), 'in'),
]);

// Broken: the floating stops, the body folds and drifts down, arms limp.
const bishopBroken = clip(1.4, [
  key(0, S({ hips: [0, 0.8, 0], feet: { 'foot.L': [0.1, 0.07, 0.1], 'foot.R': [-0.1, 0.07, 0.1] },
    torso: { spine: [24, 0, 8], chest: [30, 0, 10], head: [-10, 0, 0] }, hands: { 'hand.R': [-0.35, 0.85, 0.3], 'hand.L': [0.35, 0.9, 0.2] } })),
  key(0.5, S({ hips: [0.05, 0.76, 0], feet: { 'foot.L': [0.1, 0.07, 0.1], 'foot.R': [-0.1, 0.07, 0.1] },
    torso: { spine: [26, 0, -10], chest: [32, 0, -12], head: [-10, 0, 0] }, hands: { 'hand.R': [-0.35, 0.8, 0.3], 'hand.L': [0.4, 0.95, 0.25] } })),
  key(1, S({ hips: [0, 0.8, 0], feet: { 'foot.L': [0.1, 0.07, 0.1], 'foot.R': [-0.1, 0.07, 0.1] },
    torso: { spine: [24, 0, 8], chest: [30, 0, 10], head: [-10, 0, 0] }, hands: { 'hand.R': [-0.35, 0.85, 0.3], 'hand.L': [0.35, 0.9, 0.2] } })),
], true);

const bishopDeath = clip(1.2, [
  key(0, S({}), 'out'),
  key(0.5, S({ hips: [0, 0.6, -0.2], torso: { spine: [-30, 0, 0], chest: [-40, 0, 0], head: [-30, 0, 0] },
    hands: { 'hand.R': [-0.5, 0.8, 0.2], 'hand.L': [0.5, 0.8, 0.2] }, feet: { 'foot.L': [0.1, 0.07, 0.3], 'foot.R': [-0.1, 0.07, 0.2] } }), 'in'),
  key(1, S({ hips: [0, 0.2, 0.2], torso: { hips: [-85, 0, 0], spine: [-86, 0, 0], chest: [-88, 0, 0], neck: [-88, 0, 0], head: [-80, 0, 0] },
    hands: { 'hand.R': [-0.6, 0.1, -0.2], 'hand.L': [0.6, 0.1, -0.2] }, feet: { 'foot.L': [0.1, 0.07, 0.95], 'foot.R': [-0.1, 0.07, 0.9] } }), 'in'),
]);

export const HEAVY_CLIPS = {
  rook_idle: rookIdle, rook_walk: rookWalk, rook_run: rookRun, rook_slam: rookSlam, rook_sweep: rookSweep,
  rook_charge: rookCharge, rook_stagger: rookStagger, rook_death: rookDeath,
  bishop_idle: bishopFloat, bishop_float: bishopFloat, bishop_cast: bishopCast, bishop_hex: bishopHex,
  bishop_bolt: bishopBolt, bishop_blink: bishopBlink, bishop_broken: bishopBroken, bishop_death: bishopDeath,
};
