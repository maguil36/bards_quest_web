// fugue.js: her moves in the endings of Fury Fugue (sim/motifs/fugueEndings.js), one set for each weapon that has one.
// The sim says when each of them plays and for how long (event fugueClip), and moves and turns her; the clips only act.
import { choreo } from '../choreo.js';
import { KITS } from './kits.js';

// free: her left hand lets go of the weapon (and az2 el2 ext2 say where it is).
const make = (kit, clips) => Object.fromEntries(Object.entries(clips).map(([name, { time, keys = [], free, ...opts }]) =>
  [`${kit}_fugue${name}`, choreo(free ? { ...KITS[kit], mode: 'one' } : KITS[kit], time, keys, opts)]));

// Turning on the spot: small quick steps under her.
const STEPS = [[[0.22, 0.07, 0.12], [-0.24, 0.26, -0.02]], [[0.24, 0.26, 0.02], [-0.22, 0.07, -0.12]]];

const HAUL = { az: 0, el: 6, ext: 0.58, wz: 0, we: 0, az2: 5, el2: -2, ext2: 0.52, yaw: 0 };   // both hands on the rope, out in front
const whip = make('whip', {
  Lash: { time: 0.5, keys: [[0.24, { az: -130, el: 46, ext: 0.52, wz: 0, we: 20, yaw: -30, lean: -10, feet: 'readyR' }], [0.52, { az: 4, el: 4, ext: 0.62, wz: 0, we: 0, yaw: 10, lean: 28, hy: 0.76, feet: 'lungeR' }], [0.8, { ...HAUL, lean: -8, hy: 0.78 }]], end: { ...HAUL, lean: -22, hy: 0.76, feet: 'square' } },
  Swing: { time: 0.44, loop: true, from: { ...HAUL, lean: -26, hy: 0.76, head: 10, feet: STEPS[0] }, keys: [[0.25, { side: 6, hy: 0.79 }], [0.5, { feet: STEPS[1], hy: 0.76 }], [0.75, { side: -6, hy: 0.79 }]] },
  Slam: { time: 0.8, from: { ...HAUL, lean: -26, hy: 0.76, feet: 'square' }, keys: [[0.36, { el: 100, az: 0, ext: 0.6, el2: 96, ext2: 0.56, lean: -34, hy: 0.94, head: -14, feet: 'square' }], [0.7, { el: -16, ext: 0.6, el2: -22, ext2: 0.54, lean: 52, hy: 0.6, head: -24, feet: 'deepR' }]], end: { ...HAUL, el: -14, el2: -20, lean: 40, hy: 0.64, feet: 'deepR' } },
  // The rope goes round and round them.
  Coil: { time: 0.7, from: { ...HAUL, lean: 24, hy: 0.72, feet: 'lungeR' }, keys: [[0.12, { az: -40, el: 40, ext: 0.6, side: -8 }], [0.24, { az: 0, el: 62, side: 0 }], [0.36, { az: 40, el: 40, side: 8 }], [0.48, { az: 0, el: 14, side: 0 }], [0.6, { az: -40, el: 40, side: -8 }], [0.72, { az: 0, el: 62, side: 0 }], [0.86, { az: 30, el: 30 }]], end: { ...HAUL, lean: -10, hy: 0.74, feet: 'lungeL' } },
  // Heels in, and heave.
  Pull: { time: 0.36, loop: true, from: { az: -6, el: -10, ext: 0.4, wz: 6, we: 6, az2: 4, el2: -4, ext2: 0.52, yaw: -26, lean: -34, hy: 0.64, hz: -0.12, head: 16, feet: [[0.17, 0.07, 0.5], [-0.24, 0.07, 0.26]] }, keys: [[0.5, { ext: 0.3, ext2: 0.44, yaw: -38, lean: -46, hy: 0.58, hz: -0.22, side: 4 }]] },
  // It gives all at once: she stumbles back, finds her feet, and dusts off her hands.
  Pop: { time: 1.25, from: { az: -6, el: -10, ext: 0.3, yaw: -38, lean: -46, hy: 0.58, hz: -0.22, az2: 4, el2: -4, ext2: 0.44, feet: [[0.17, 0.07, 0.5], [-0.24, 0.07, 0.26]] },
    keys: [[0.1, { az: -80, el: 30, ext: 0.56, az2: 84, el2: 30, ext2: 0.56, lean: -50, hy: 0.62, hz: -0.5, feet: [[0.2, 0.3, 0.1], [-0.22, 0.07, -0.55]] }], [0.24, { hz: -0.62, lean: -12, hy: 0.8, feet: [[0.17, 0.07, -0.35], [-0.2, 0.07, -0.75]] }], [0.42, { az: -14, el: -6, ext: 0.32, wz: -40, az2: 10, el2: 0, ext2: 0.34, lean: 4, hy: 0.88, head: 8 }], [0.5, { el2: -16 }], [0.58, { el2: 4 }], [0.66, { el2: -16 }], [0.8, { az2: 70, el2: -40, ext2: 0.34, head: -14, lean: -8, side: 8 }]], end: { hz: -0.62, feet: [[0.17, 0.07, -0.79], [-0.15, 0.07, -0.45]] } }
});

const OVER = { az: -10, el: 84, ext: 0.62, we: -82, grip: 0.24, yaw: 0, lean: -4, head: -26, side: 0 };   // the shaft level, above her cap
const polearm = make('polearm', {
  Raise: { time: 0.4, keys: [[0.3, { hy: 0.62, lean: 24, wz: 120 }], [0.7, { ...OVER, wz: 260, hy: 0.92, feet: 'square' }]], end: { ...OVER, wz: 360, hy: 0.96, feet: 'hang' } },
  Spin: { time: 0.36, loop: true, from: { ...OVER, wz: 0, hy: 0.9, feet: 'hang' }, end: { wz: 360 }, keys: [[0.25, { wz: 90, side: 5, hx: 0.03 }], [0.5, { wz: 180, feet: [[0.14, 0.34, 0.12], [-0.12, 0.16, -0.1]], side: 0, hx: 0 }], [0.75, { wz: 270, side: -5, hx: -0.03 }]] },
  // Down on one knee behind the blade, and up with the shaft over her shoulders.
  Land: { time: 1.1, from: { ...OVER, wz: 0, hy: 0.9, feet: 'hang' }, keys: [[0.2, { wz: 200, hy: 0.94, feet: 'tuck' }], [0.5, { az: -40, el: -6, ext: 0.44, wz: 420, we: 6, lean: 38, hy: 0.52, head: -30, feet: 'kneelR' }], [0.66, { hy: 0.5, lean: 40 }]], end: { wz: 422 } }
});

const dualKnife = make('dualKnife', {
  Crouch: { time: 0.3, keys: [[0.6, { az: -70, el: -34, ext: 0.5, wz: -20, we: 0, az2: 70, el2: -34, ext2: 0.5, wz2: 20, we2: 0, lean: 52, hy: 0.5, head: -40, feet: 'lungeL' }]], end: { az: -80, el: -30, ext: 0.56, az2: 80, el2: -30, ext2: 0.56, lean: 58, hy: 0.52, head: -44, feet: 'lungeL' } },
  // Flat out through the air, both blades in one cut as she goes by, and half a roll.
  Leap: { time: 0.3, from: { az: -80, el: -10, ext: 0.56, wz: -20, we: 0, az2: 80, el2: -10, ext2: 0.56, wz2: 20, we2: 0, lean: 66, hy: 0.62, head: -50, feet: 'lungeL' },
    keys: [[0.3, { az: 50, el: 20, az2: -40, el2: 30, lean: 74, hy: 0.86, roll: 0, feet: 'dive' }], [0.62, { az: -96, el: 0, ext: 0.62, az2: 96, el2: 0, ext2: 0.62, roll: 200, feet: 'dive' }], [0.84, { roll: 340, lean: 50, hy: 0.7, feet: 'tuck' }]],
    end: { az: -80, el: -10, ext: 0.56, wz: -20, we: 0, az2: 80, el2: -10, ext2: 0.56, wz2: 20, we2: 0, lean: 62, hy: 0.56, head: -50, feet: 'lungeL' } },
  // Over the top, heels over head, one blade after the other.
  Leap2: { time: 0.3, from: { az: -80, el: -10, ext: 0.56, wz: -20, we: 0, az2: 80, el2: -10, ext2: 0.56, wz2: 20, we2: 0, lean: 62, hy: 0.6, head: -50, feet: 'lungeL' },
    keys: [[0.24, { flip: 60, az: -20, el: 70, az2: 20, el2: 60, lean: 20, hy: 0.9, feet: 'tuck' }], [0.6, { flip: 210, az: -8, el: -30, ext: 0.62, az2: 20, el2: 40, feet: 'ball' }], [0.82, { flip: 330, az2: 8, el2: -40, ext2: 0.62, hy: 0.8, feet: 'split' }]],
    end: { az: -80, el: -10, ext: 0.56, wz: -20, we: 0, az2: 80, el2: -10, ext2: 0.56, wz2: 20, we2: 0, lean: 62, hy: 0.56, head: -50, feet: 'lungeL' } },
  Flip: { time: 0.55, from: { az: -80, el: -10, ext: 0.56, az2: 80, el2: -10, ext2: 0.56, lean: 62, hy: 0.56, feet: 'lungeL' }, keys: [[0.16, { flip: 20, lean: 10, hy: 0.84, az: -100, el: 20, az2: 100, el2: 20 }], [0.5, { flip: 190, hy: 0.96, feet: 'ball', ext: 0.4, ext2: 0.4 }], [0.82, { flip: 345, hy: 0.86, feet: 'hang', ext: 0.56, ext2: 0.56 }]],
    end: { az: -92, el: -26, ext: 0.58, wz: -10, we: 0, az2: 92, el2: -26, ext2: 0.58, wz2: 10, we2: 0, lean: 34, hy: 0.5, head: 10, feet: 'kneelR' } },
  // She stays down with her back to them. Up, a flick of both blades, and that is the moment they come apart.
  Pose: { time: 1.8, from: { az: -92, el: -26, ext: 0.58, wz: -10, we: 0, az2: 92, el2: -26, ext2: 0.58, wz2: 10, we2: 0, lean: 34, hy: 0.5, head: 10, feet: 'kneelR' },
    keys: [[0.12, { hy: 0.49, lean: 36 }], [0.27, { az: -10, el: 10, ext: 0.4, wz: 40, we: 20, az2: 10, el2: 14, ext2: 0.44, wz2: -40, we2: 20, lean: 6, hy: 0.84, head: 0, feet: 'readyR' }], [0.36, { az: -84, el: -40, ext: 0.62, wz: 0, we: -10, az2: 84, el2: -40, ext2: 0.62, wz2: 0, we2: -10, lean: -8, hy: 0.88, head: -12 }], [0.6, { lean: -10, headYaw: 34, side: 5 }], [0.82, { headYaw: 26 }]] }
});

const OUT = { az: 0, el: -4, ext: 0.6, wz: 0, we: 0, grip: 0.14, yaw: 0, head: 6 };   // arms straight out to the chain, leaning away from it
const ballAndChain = make('ballAndChain', {
  Wind: { time: 0.5, keys: [[0.36, { az: -110, el: -10, ext: 0.5, wz: -20, we: 0, yaw: -50, lean: 14, hy: 0.7, feet: 'wide' }]], end: { ...OUT, lean: -20, hy: 0.74, feet: STEPS[0] } },
  Spin: { time: 0.4, loop: true, from: { ...OUT, lean: -30, hy: 0.74, feet: STEPS[0] }, keys: [[0.25, { side: 6, hy: 0.77 }], [0.5, { feet: STEPS[1], hy: 0.74 }], [0.75, { side: -6, hy: 0.77 }]] },
  // Over her head, off both feet, and down with everything she has.
  Smash: { time: 1.6, from: { ...OUT, lean: -30, hy: 0.74, feet: 'square' }, keys: [[0.2, { el: 104, ext: 0.62, lean: -36, hy: 1.12, head: -20, feet: 'tuck' }], [0.375, { el: -34, ext: 0.62, lean: 64, hy: 0.5, head: -30, feet: 'wide' }], [0.5, { el: -34, lean: 62, hy: 0.52, head: -40 }], [0.72, { el: -20, lean: 20, hy: 0.76, head: -10 }]] }
});

const axe = make('axe', {
  Throw: { time: 0.56, keys: [[0.34, { az: -150, el: 40, ext: 0.5, wz: -30, we: 40, yaw: -60, lean: -14, hy: 0.8, feet: 'readyR' }], [0.64, { az: 6, el: 8, ext: 0.62, wz: 0, we: 0, yaw: 30, lean: 36, hy: 0.68, grip: 0.1, feet: 'lungeR' }]], end: { az: 40, el: -20, ext: 0.56, wz: 0, we: 0, az2: 80, el2: -30, ext2: 0.4, yaw: 24, lean: 14, hy: 0.8, feet: 'lungeR' } },
  // Not looking. Her nails are more interesting.
  Wait: { time: 1.3, free: true, from: { az: 40, el: -20, ext: 0.56, wz: 0, we: 0, az2: 80, el2: -30, ext2: 0.4, yaw: 24, lean: 14, hy: 0.8, feet: 'lungeR' }, keys: [[0.3, { az: -84, el: -52, ext: 0.3, az2: 16, el2: 12, ext2: 0.36, yaw: 0, lean: -6, side: -8, hx: -0.04, head: 18, hy: 0.87, feet: 'readyR' }], [0.5, { ext2: 0.3, head: 22 }], [0.7, { az2: 10, ext2: 0.38 }]], end: { az: -84, el: -40, ext: 0.4, wz: 0, we: 0, az2: 30, el2: -10, ext2: 0.4, yaw: 0, lean: -4, side: -4, head: 0, hy: 0.87, feet: 'readyR' } },
  // A hand up beside her head, and there it is. The weight turns her a little.
  Catch: { time: 1.22, free: true, from: { az: -84, el: -40, ext: 0.4, wz: 0, we: 0, az2: 30, el2: -10, ext2: 0.4, yaw: 0, lean: -4, side: -4, hy: 0.87, feet: 'readyR' },
    keys: [[0.12, { az: -70, el: 50, ext: 0.56, wz: 0, we: 30 }], [0.18, { az: -70, el: 54, ext: 0.58, lean: 0, yaw: -10 }], [0.27, { az: -36, el: 30, ext: 0.56, yaw: 26, lean: 16, hy: 0.76, feet: 'lungeR' }], [0.46, { az: -60, el: 10, ext: 0.44, wz: -60, we: 50, lean: -4, yaw: -10, hy: 0.86, az2: 70, el2: -46, ext2: 0.34, side: 9, hx: 0.04, head: -14 }], [0.74, { side: 10, headYaw: 14, az2: 70, el2: -46, ext2: 0.34 }]] }
});

// Raucous Ritardando's last slash. She sinks and winds up, with her eyes on them over her shoulder; the cut runs through
// t 0.25 (0.75 s: RITARDANDO.slashDraw); she stays at the end of it until they have come apart, and shakes off the blade.
const LAST = { axe_lastSlash: choreo(KITS.axe, 3, [
  [0.08, { az: -104, el: -16, ext: 0.48, wz: -50, we: 10, yaw: -52, lean: 24, hy: 0.62, hx: -0.05, head: -16, headYaw: 34, feet: 'deepL' }],
  [0.225, { az: -128, el: -20, ext: 0.44, wz: -66, we: 6, yaw: -70, lean: 32, hy: 0.52, hx: -0.08, head: -22, headYaw: 52, feet: 'deepL' }],
  [0.25, { az: -4, el: 0, ext: 0.62, wz: 0, we: 0, yaw: 6, lean: 26, hy: 0.56, hx: 0, headYaw: 0, feet: 'deepL' }],
  [0.275, { az: 112, el: 4, ext: 0.6, wz: 40, we: 0, yaw: 68, lean: 30, hy: 0.5, hx: 0.06, headYaw: -30, feet: 'deepL' }],
  [0.42, { az: 118, el: 6, wz: 48, yaw: 72, lean: 32, hy: 0.49 }],
  [0.7, { az: 118, el: 6, ext: 0.6, wz: 48, we: 0, yaw: 70, lean: 30, hy: 0.5, headYaw: -30, feet: 'deepL' }],
  [0.8, { az: -10, el: 20, ext: 0.5, wz: 0, we: 40, yaw: 6, lean: 2, hy: 0.86, head: -8, headYaw: 0, feet: 'wide' }],
  [0.86, { az: -40, el: -36, ext: 0.58, wz: -10, we: -20, yaw: -16, lean: 6, hy: 0.84 }]
]) };

export const FUGUE_CLIPS = { ...LAST, ...whip, ...polearm, ...dualKnife, ...ballAndChain, ...axe };
