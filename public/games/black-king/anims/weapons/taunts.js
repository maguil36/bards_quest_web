// taunts.js: the taunts of Antagonize (data/taunts.js lists them with their lengths). The free hand does the talking, the
// weapon hand joins in. The shared ones are made for every weapon; each weapon also has two of its own.
import { choreo } from '../choreo.js';
import { standing } from './gaits.js';
import { TAUNTS } from '../../data/taunts.js';
const T = { ...TAUNTS.any, ...TAUNTS.proud, ...TAUNTS.fierce, ...TAUNTS.air };

const TAP = [[[0.14, 0.07, -0.02], [-0.16, 0.07, 0.2]], [[0.14, 0.07, -0.02], [-0.16, 0.2, 0.22]]];   // the toes of the right foot
const PRANCE = [[[0.1, 0.07, -0.04], [-0.12, 0.4, 0.16]], [[0.12, 0.4, 0.16], [-0.1, 0.07, -0.04]]];

// f: writes a pose with the free hand (az2 el2 ext2) and the weapon hand (az el ext) where this weapon has them.
const SHARED = {
  // Palm up, two curls of the fingers: come here, then.
  beckon: [[0.16, { az2: 52, el2: 8, ext2: 0.6, yaw: -22, side: 8, lean: -6, head: -10 }], [0.3, { az2: 66, el2: 70, ext2: 0.42, side: 4 }], [0.44, { az2: 52, el2: 8, ext2: 0.6, side: 9, head: -4 }], [0.58, { az2: 66, el2: 70, ext2: 0.42, side: 4, head: -12 }], [0.7, { az2: 52, el2: 8, ext2: 0.6, side: 9 }], [0.84, { az2: 66, el2: 74, ext2: 0.4, side: 2, lean: 4 }]],
  // One finger, side to side, and the head goes the other way.
  wag: [[0.14, { az2: 50, el2: 62, ext2: 0.56, lean: 6, head: -6, side: 4 }], [0.26, { az2: 0, el2: 72, headYaw: 20, side: 8 }], [0.4, { az2: 84, el2: 52, headYaw: -20, side: -6 }], [0.54, { az2: 0, el2: 72, headYaw: 20, side: 8 }], [0.68, { az2: 84, el2: 52, headYaw: -20, side: -6 }], [0.84, { headYaw: 0, side: 0, az2: 80, el2: -10 }]],
  // Both arms flung wide, chin up: well? Here I am.
  openArms: [[0.18, { az2: 96, el2: 16, ext2: 0.6, az: -96, el: 12, ext: 0.58, lean: -18, head: -22, feet: 'wide', hy: 0.88 }], [0.36, { lean: -24, side: 7, hx: 0.04 }], [0.52, { side: -7, hx: -0.04, el2: 24, el: 20 }], [0.64, { lean: -8, side: 0, hx: 0, el2: 6, el: 2 }], [0.76, { lean: -26, el2: 26, el: 22, head: -28 }]],
  // A deep bow, and halfway down she looks up at it.
  bow: [[0.24, { az2: 104, el2: 12, ext2: 0.56, lean: 62, hy: 0.78, head: 26, feet: 'crossL', yaw: 0, side: 0 }], [0.46, { lean: 66, head: -46 }], [0.62, { head: 20, lean: 60 }], [0.82, { lean: -4, head: -12, az2: 80, el2: 30 }]],
  // She yawns, stretches to both sides, and could not care less.
  yawn: [[0.16, { az2: 6, el2: 60, ext2: 0.25, lean: -10, head: -20 }], [0.26, { ext2: 0.3 }], [0.34, { ext2: 0.24 }], [0.5, { az2: 60, el2: 76, ext2: 0.6, lean: -28, head: -36, side: 12, hy: 0.94 }], [0.66, { side: -10, az2: 40 }], [0.84, { az2: 74, el2: -46, ext2: 0.4, lean: 6, head: 8, side: 0 }]],
  // Dust off her shoulder, and she flicks it over.
  brush: [[0.16, { az2: -40, el2: 20, ext2: 0.32, headYaw: -40, head: 12, side: -8, yaw: 24 }], [0.27, { az2: -10, el2: 4, ext2: 0.44 }], [0.37, { az2: -40, el2: 20, ext2: 0.32 }], [0.47, { az2: -10, el2: 4, ext2: 0.44 }], [0.58, { az2: 6, el2: 10, ext2: 0.36, headYaw: 0, head: -4, side: 0 }], [0.68, { az2: 58, el2: 24, ext2: 0.62, lean: 14, yaw: -24 }], [0.84, { el2: 16, lean: 4 }]],
  // She turns her back on it, waves over her shoulder, and comes round again.
  goodbye: [[0.2, { turn: 165, headYaw: 40, yaw: 20, az2: 90, el2: 50, ext2: 0.52, side: 8 }], [0.32, { turn: 180, az2: 120, headYaw: 62 }], [0.42, { az2: 76 }], [0.52, { az2: 120 }], [0.62, { az2: 76, turn: 180 }], [0.76, { turn: 270, headYaw: 20, az2: 80, el2: 0 }], [0.9, { turn: 360, headYaw: 0, side: 0 }]],
  // Her foot taps, she looks at a wrist with no watch on it: any day now.
  impatient: [[0.14, { az2: 6, el2: -4, ext2: 0.32, head: 28, feet: TAP[0], side: -5 }], [0.22, { feet: TAP[1] }], [0.29, { feet: TAP[0] }], [0.36, { feet: TAP[1] }], [0.43, { feet: TAP[0] }], [0.5, { feet: TAP[1], head: 24 }], [0.57, { feet: TAP[0] }], [0.7, { az2: 92, el2: 12, ext2: 0.56, head: -16, lean: -10, side: 0 }], [0.8, { el2: 20, lean: -14 }]],
  // Bent double, then it all comes out at once.
  roar: [[0.18, { az2: 30, el2: -50, ext2: 0.36, az: -34, el: -40, ext: 0.4, lean: 54, head: 34, hy: 0.64, feet: 'wide', yaw: 0 }], [0.32, { az2: 104, el2: -14, ext2: 0.6, az: -104, el: -14, ext: 0.58, lean: -20, head: -40, hy: 0.82 }], [0.4, { side: 5, hx: 0.03 }], [0.47, { side: -5, hx: -0.03 }], [0.54, { side: 5, hx: 0.03 }], [0.61, { side: -5, hx: -0.03, lean: -22 }], [0.7, { side: 0, hx: 0 }], [0.86, { lean: 30, head: -30, hy: 0.7 }]],
  // A stamp, and the weapon says who is next.
  point: [[0.16, { az: -60, el: 60, ext: 0.5, wz: 0, we: 0, feet: 'stompR', lean: -14, hy: 0.88, az2: 80, el2: -30 }], [0.32, { az: 0, el: 4, ext: 0.62, wz: 0, we: 0, lean: 30, head: -28, hy: 0.7, feet: 'lungeR', az2: 124, el2: 4, ext2: 0.54 }], [0.5, { ext: 0.62, lean: 32 }], [0.6, { ext: 0.46, lean: 24 }], [0.68, { ext: 0.63, lean: 34 }], [0.84, { ext: 0.6 }]],
  // In mid-air: she lies down on nothing, her head on her hand.
  air: [[0.22, { roll: 76, az2: 34, el2: 64, ext2: 0.27, side: -14, head: -4, hy: 0.92, feet: [[0.09, 0.09, 0], [-0.1, 0.42, 0.3]], yaw: 0, lean: 0 }], [0.42, { feet: [[0.09, 0.09, 0], [-0.1, 0.34, 0.34]], roll: 80 }], [0.62, { feet: [[0.09, 0.09, 0], [-0.1, 0.46, 0.26]], roll: 76 }], [0.76, { roll: 78 }], [0.96, { roll: 0, side: 0, feet: 'tuck' }]]
};

// Their own. `two`: both hands stay on the weapon.
const circles = (n, t0, t1, r, h) => Array.from({ length: n * 8 + 1 }, (_, i) => [t0 + ((t1 - t0) * i) / (n * 8), (i * 45) % 360 > 180 ? ((i * 45) % 360) - 360 : (i * 45) % 360, h, r]);
const NAILS = { az2: 16, el2: 12, ext2: 0.36, head: 20 };   // looking at her nails
const FOOT_ON = [[0.13, 0.07, -0.12], [-0.05, 0.76, 0.56]];
const OWN = {
  whip: {
    // Left, right, and the crack goes past its ear.
    crack: { keys: [[0.14, { az: -110, el: 66, ext: 0.5, we: 30, wz: 0, lean: -8, az2: 90, el2: -20 }], [0.28, { az: -50, el: -24, ext: 0.6, we: -10, lean: 16, side: -8, feet: 'lungeR' }], [0.42, { az: 50, el: 70, ext: 0.46, we: 30, lean: -6, side: 0 }], [0.56, { az: 44, el: -20, ext: 0.56, we: -10, lean: 16, side: 8, feet: 'lungeL' }], [0.76, { az: 0, el: 6, ext: 0.62, wz: 0, we: 0, lean: 6, side: 0, head: -14 }]],
      tip: [[0, -50, 0.5, 1.2], [0.16, -160, 2.7, 1.8], [0.3, -50, 0.1, 2.8], [0.44, 160, 2.7, 1.8], [0.58, 46, 0.1, 2.8], [0.68, 100, 1.6, 2], [0.8, 0, 1.5, 3], [1, -40, 0.5, 1.4]] },
    // The rope goes round over her head: who wants it?
    lasso: { keys: [[0.14, { az: -20, el: 82, ext: 0.56, wz: 0, we: 0, side: 7, lean: -6, head: -10 }], [0.3, { az: 50, el: 80, side: -7, hx: 0.04 }], [0.46, { az: -40, side: 7, hx: -0.04 }], [0.62, { az: 50, side: -7, hx: 0.04 }], [0.76, { az: 0, el: 8, ext: 0.6, lean: 18, side: 0, hx: 0, feet: 'lungeR' }]],
      tip: [[0, -50, 0.5, 1.2], ...circles(4, 0.12, 0.68, 1.5, 2.5), [0.8, 0, 1.3, 3.4], [1, -40, 0.4, 1.6]] }
  },
  polearm: {
    // Leaning on the shaft, ankles crossed, looking at her nails.
    lean: { keys: [[0.18, { az: -36, el: -4, ext: 0.4, wz: 0, we: 92, side: -13, hx: -0.05, lean: 2, feet: 'crossR', ...NAILS }], [0.36, { ext2: 0.3, head: 24 }], [0.46, { az2: 10, el2: 16, ext2: 0.38 }], [0.58, { ext2: 0.3 }], [0.7, { az2: 44, el2: 10, ext2: 0.58, head: -12, side: -10 }], [0.84, { side: 0, hx: 0, feet: 'square' }]] },
    // Round over her head like a rotor, and it stops at someone's nose.
    rotor: { keys: [[0.14, { az: -20, el: 82, ext: 0.62, wz: 0, we: -78, lean: 0, feet: 'wide', hy: 0.88 }], [0.34, { wz: 380 }], [0.54, { wz: 740, el: 82, we: -78, az: -20 }], [0.68, { az: 0, el: 2, ext: 0.6, wz: 720, we: 0, lean: 26, head: -22, hy: 0.72, feet: 'lungeR', az2: 120, el2: 0, ext2: 0.5 }], [0.86, { ext: 0.6 }]], end: { wz: 720 } }
  },
  dualKnife: {
    // Steel along steel, three strokes, and she smiles.
    sharpen: { keys: [[0.14, { az: 16, el: -2, ext: 0.38, wz: 50, we: 20, az2: -8, el2: 8, ext2: 0.42, wz2: -50, we2: 30, lean: 8, head: 6 }], [0.26, { ext: 0.5, ext2: 0.3, wz: 70 }], [0.38, { ext: 0.34, ext2: 0.48, wz: 40 }], [0.5, { ext: 0.5, ext2: 0.3, wz: 70, head: -6 }], [0.62, { ext: 0.34, ext2: 0.48, wz: 40 }], [0.74, { az: -70, el: 10, ext: 0.56, wz: -20, we: 10, az2: 70, el2: 10, ext2: 0.56, wz2: 20, we2: 10, lean: 14, head: -20 }]] },
    // One blade for a mirror, the other hand sets her cap straight.
    mirror: { keys: [[0.16, { az2: 8, el2: 14, ext2: 0.42, wz2: 0, we2: 76, az: -40, el: 58, ext: 0.33, wz: -60, we: 40, head: 4, yaw: -6, side: 5 }], [0.32, { headYaw: 20, side: -4 }], [0.46, { headYaw: -20, side: 5, el: 64 }], [0.58, { headYaw: 0, head: -10 }], [0.72, { az2: 40, el2: 10, we2: 10, ext2: 0.56, az: -50, el: 0, ext: 0.5, wz: -10, we: 10, lean: 8 }]] }
  },
  rpg: {
    // The tube is a guitar now.
    guitar: { keys: [[0.14, { az: -26, el: -30, ext: 0.34, wz: 96, we: 52, az2: 66, el2: 2, ext2: 0.5, lean: -12, head: -6, feet: 'wide', hy: 0.84 }], [0.24, { el: -44, head: 14 }], [0.32, { el: -26, head: -10, side: 5 }], [0.4, { el: -44, head: 14 }], [0.48, { el: -26, head: -10, side: -5 }], [0.56, { el: -44, head: 14 }], [0.64, { el: -26, lean: -30, hy: 0.74, head: -30, side: 0 }], [0.8, { lean: -26, el: -20 }]] },
    // A telescope: she looks for it left and right, and there it is, right in front of her.
    telescope: { keys: [[0.16, { az: -14, el: 12, ext: 0.36, wz: 14, we: -12, lean: 16, head: 0, az2: 6, el2: 10, ext2: 0.52, feet: 'readyR' }], [0.32, { yaw: 30 }], [0.5, { yaw: -34 }], [0.62, { yaw: 0, lean: 24 }], [0.76, { lean: -10, az2: 92, el2: 16, ext2: 0.54, el: 28, head: -8 }]] }
  },
  bow: {   // the free hand is the string hand here: az el ext
    // A small sad tune on the string.
    fiddle: { keys: [[0.16, { az2: 44, el2: 22, ext2: 0.4, wz2: 40, we2: 0, cant2: 50, az: 20, el: 8, ext: 0.32, side: 10, head: 10, headYaw: 24 }], [0.28, { az: 34, ext: 0.42, side: 13 }], [0.4, { az: 14, ext: 0.3, side: 7 }], [0.52, { az: 34, ext: 0.42, side: 13 }], [0.64, { az: 14, ext: 0.3, side: 8, head: 20 }], [0.8, { az: -20, el: 30, ext: 0.5, side: 0, head: -8, headYaw: 0 }]] },
    // No arrow: she shoots it anyway, and blows on her finger.
    pew: { keys: [[0.16, { az2: 0, el2: 6, ext2: 0.6, wz2: 0, we2: 0, cant2: 0, yaw: -60, az: 0, el: 8, ext: 0.34, feet: 'lungeL', elbow: 0.6 }], [0.32, { az: -30, el: 10, ext: 0.24, elbow: 0.9 }], [0.4, { az: -70, el: 26, ext: 0.42, lean: -8 }], [0.58, { az: 2, el: 40, ext: 0.27, yaw: -20, head: 8, lean: 0, elbow: 0.2, az2: 50, el2: -30, wz2: -10, we2: 14, cant2: -24 }], [0.68, { ext: 0.31 }], [0.82, { az: -40, el: 10, ext: 0.5, head: -10 }]] }
  },
  ballAndChain: {
    // One boot up on the ball: come and get it.
    rest: { keys: [[0.18, { az: -66, el: -50, ext: 0.5, wz: 0, we: 0, feet: FOOT_ON, lean: 6, yaw: -10, az2: 14, el2: 4, ext2: 0.56 }], [0.34, { el2: 38, ext2: 0.34 }], [0.46, { el2: 4, ext2: 0.56, head: -12 }], [0.6, { el2: 38, ext2: 0.34 }], [0.72, { el2: 8, ext2: 0.56, lean: 14 }], [0.86, { feet: 'square', lean: 0 }]],
      balls: [[0, -0.26, 0.82, -0.5], [0.08, -0.7, 0.6, 0], [0.16, -0.06, 0.34, 0.62], [0.84, -0.06, 0.34, 0.62], [0.92, -0.7, 0.6, 0.1], [1, -0.26, 0.82, -0.5]] },
    // Three on the foot, one on the head.
    keepy: { keys: [[0.12, { az: -96, el: -20, ext: 0.5, wz: 0, we: 0, az2: 96, el2: -10, ext2: 0.54, feet: PRANCE[0], lean: -6, head: 14 }], [0.24, { feet: PRANCE[1], side: 5 }], [0.38, { feet: PRANCE[0], side: -5 }], [0.52, { feet: PRANCE[1], side: 4, head: -10 }], [0.64, { feet: 'wide', side: 0, hy: 0.84, lean: -10, head: -30 }], [0.72, { hy: 0.93, head: -16 }], [0.88, { lean: 0, head: -8 }]],
      balls: [[0, -0.26, 0.82, -0.5], [0.06, -0.8, 1.1, 0.1], [0.12, -0.12, 0.8, 0.5], [0.18, 0, 1.7, 0.55], [0.24, 0.12, 0.8, 0.5], [0.31, 0, 1.7, 0.55], [0.38, -0.12, 0.8, 0.5], [0.45, 0, 1.7, 0.55], [0.52, 0.12, 0.8, 0.5], [0.61, 0, 2.7, 0.4], [0.71, 0, 2.06, 0.1], [0.8, -0.4, 2.7, 0], [0.92, -0.7, 1.2, -0.4], [1, -0.26, 0.82, -0.5]] }
  },
  axe: {
    // The axe is a walking stick, and her nails are very interesting.
    cane: { keys: [[0.18, { az: -44, el: -34, ext: 0.48, wz: 0, we: -52, side: -11, hx: -0.04, lean: 4, feet: 'crossR', ...NAILS }], [0.34, { ext2: 0.3, head: 24 }], [0.46, { az2: 10, el2: 16, ext2: 0.38 }], [0.6, { ext2: 0.3 }], [0.72, { az2: 60, el2: 10, ext2: 0.56, head: -14 }], [0.86, { side: 0, hx: 0, feet: 'square' }]] },
    // Fore! Two small swings to line it up, one big one, and she watches it go.
    golf: { two: true, keys: [[0.12, { az: 0, el: -46, ext: 0.5, wz: 0, we: -14, lean: 26, head: 22, hy: 0.84, feet: 'wide', yaw: 0 }], [0.2, { az: -26 }], [0.27, { az: 4 }], [0.34, { az: -26 }], [0.41, { az: 2, head: 22 }], [0.53, { az: -110, el: 46, ext: 0.5, we: 20, yaw: -30, lean: 4, head: 18 }], [0.6, { az: 0, el: -46, ext: 0.56, we: -14, yaw: 0, lean: 24 }], [0.68, { az: 100, el: 50, ext: 0.5, we: 30, yaw: 40, lean: -10, head: -20, hy: 0.93, feet: [[0.2, 0.07, 0.04], [-0.2, 0.16, -0.1]] }], [0.86, { head: -34, headYaw: -20, side: 5 }]] }
  },
  hand: {
    // Bobbing from foot to foot, two jabs, an uppercut at nobody, and a thumb across her nose.
    shadowbox: { keys: [[0.1, { hy: 0.78, feet: 'ready' }], [0.18, { hy: 0.86, feet: 'readyR', az2: 30, el2: 16, ext2: 0.34, we2: 60 }], [0.25, { az2: -2, el2: 4, ext2: 0.6, we2: 0, hy: 0.8 }],
      [0.32, { az2: 16, el2: 10, ext2: 0.42, we2: 46, hy: 0.86, feet: 'ready' }], [0.39, { az: -30, el: 20, ext: 0.32, we: 70, hy: 0.8, feet: 'readyR' }], [0.46, { az: -2, el: 4, ext: 0.6, we: 0, hy: 0.84 }],
      [0.53, { az: -16, el: 6, ext: 0.32, we: 52, hy: 0.8, feet: 'ready' }], [0.6, { az: -14, el: -30, ext: 0.34, we: 0, hy: 0.7, feet: 'lungeL' }], [0.68, { az: -6, el: 80, ext: 0.5, we: 20, hy: 0.94, lean: -4 }],
      [0.76, { az: -14, el: 40, ext: 0.4, we: 60, hy: 0.8, lean: 4, feet: 'ready' }], [0.8, { az: -12, el: 32, ext: 0.3, we: 40, wz: -30 }]] },
    // Cracks them left, right, then rolls her neck and grins.
    knuckles: { keys: [[0.14, { az2: 30, el2: 40, ext2: 0.4, we2: 40, wz2: 20 }], [0.22, { az2: 30, el2: 8, ext2: 0.48, we2: 130, wz2: -24 }], [0.3, { az2: 30, el2: 30, ext2: 0.42, we2: 60, wz2: 0 }],
      [0.42, { az: -30, el: 40, ext: 0.4, we: 40, wz: -20 }], [0.5, { az: -30, el: 8, ext: 0.48, we: 130, wz: 24 }], [0.58, { az: -30, el: 30, ext: 0.42, we: 60, wz: 0 }],
      [0.7, { head: 10, headYaw: 40, lean: 4 }], [0.8, { head: -14, headYaw: -40, side: 4 }], [0.84, { head: -10, headYaw: -10, side: 6, lean: -2 }]] }
  }
};

// Whatever a key sets stays as it is until she is done; without this every field would start back at once.
const LET_GO = 0.86;
export function held(keys) {
  const last = {};
  for (const [t, f] of keys) for (const k in f) last[k] = [t, f[k]];
  const stay = Object.fromEntries(Object.entries(last).filter(([k, [t]]) => t < LET_GO - 0.02 && !['turn', 'flip', 'roll'].includes(k)).map(([k, [, x]]) => [k, x]));
  // The feet stay planted too, and step just before the next stance.
  let was = null;
  for (const [t, f] of [...keys]) if (f.feet) { if (was && t - was[0] > 0.24) keys = [...keys, [t - 0.13, { feet: was[1] }]].sort((a, b) => a[0] - b[0]); was = [t, f.feet]; }
  const at = keys.find((k) => k[0] >= LET_GO - 0.02 && k[0] <= LET_GO + 0.02);
  return at ? keys.map((k) => (k === at ? [k[0], { ...stay, ...k[1] }] : k)) : [...keys, [LET_GO, stay]].sort((a, b) => a[0] - b[0]);
}

const path = (list) => list && list.map(([t, x, y, z]) => ({ t, ball: [x, y, z] }));
// The bow is in her left hand, so what the free hand does goes to the right one, mirrored. A blade hand keeps its weapon low.
export const handed = (id, f) => {
  if (id !== 'bow') return f;
  const o = {};
  for (const [k, v] of Object.entries(f)) { if (k === 'az2') o.az = -v; else if (k === 'el2') o.el = v; else if (k === 'ext2') o.ext = v; else if (k === 'az') o.az2 = -v; else if (k === 'el') o.el2 = v; else if (k === 'ext') o.ext2 = v; else if (k !== 'wz' && k !== 'we') o[k] = v; }
  return o;
};

const out = {};
for (const id of Object.keys(OWN)) {
  const put = (key, time, t, mood = 'proud') => {
    const { kit, balls } = standing(id, mood, t.two);
    out[`${id}_taunt_${key}`] = choreo(kit, time, held(t.keys), { tip: t.tip, balls: path(t.balls) || balls, end: t.end });
  };
  for (const [key, keys] of Object.entries(SHARED)) put(key, T[key], { keys: keys.map(([t, f]) => [t, handed(id, f)]) }, TAUNTS.fierce[key] ? 'fierce' : 'proud');
  for (const [key, t] of Object.entries(OWN[id])) put(key, TAUNTS.own[id][key], t);
}
export const TAUNT_CLIPS = out;
