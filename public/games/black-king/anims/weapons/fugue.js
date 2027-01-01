// fugue.js: her moves in the endings of Fury Fugue (sim/motifs/fugueEndings.js), one set for each weapon that has one.
// The sim says when each of them plays and for how long (event fugueClip), and moves and turns her; the clips only act.
import { choreo } from '../choreo.js';
import { KITS } from './kits.js';
import { FUGUE } from '../../data/fugue.js';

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
  // One low lash along the floor, from far behind her right side, and up with it: both arms and her whole back in it.
  Rip: { time: 0.82, from: { ...HAUL, el: -14, el2: -20, lean: 40, hy: 0.64, feet: 'deepR' }, keys: [
    [0.2, { az: -120, el: -30, ext: 0.58, wz: -20, we: 0, az2: 60, el2: 10, ext2: 0.5, yaw: -58, lean: 34, side: -6, hy: 0.52, head: -20, feet: 'deepL' }],
    [0.39, { az: 0, el: -24, ext: 0.62, wz: 0, we: 0, az2: 84, el2: 24, ext2: 0.56, yaw: 4, lean: 40, side: 0, hy: 0.54, feet: 'deepL' }],
    [0.6, { az: 14, el: 96, ext: 0.64, wz: 0, we: 14, az2: 96, el2: -30, ext2: 0.56, yaw: 26, lean: -26, hy: 0.95, head: -34, feet: 'lungeL' }]],
  end: { az: -30, el: 70, ext: 0.56, wz: 0, we: 0, az2: 80, el2: -10, ext2: 0.5, yaw: -14, lean: -18, hy: 0.84, head: -34, feet: 'wide' } },
  // Left and right over her head, again and again, eyes on the sky.
  Storm: { time: 0.34, loop: true, from: { az: -64, el: 62, ext: 0.56, wz: 0, we: 24, az2: 74, el2: -16, ext2: 0.5, yaw: -40, lean: -20, side: -8, hy: 0.8, head: -36, feet: 'wide' }, keys: [
    [0.24, { az: 10, el: 44, ext: 0.64, we: 0, yaw: 6, lean: -4, side: 0, hy: 0.74 }], [0.5, { az: 72, el: 56, ext: 0.56, we: 24, az2: -40, el2: -20, yaw: 44, lean: -20, side: 8, hy: 0.8 }],
    [0.74, { az: 0, el: 40, ext: 0.64, we: 0, az2: 40, yaw: 0, lean: -4, side: 0, hy: 0.74 }]] },
  // All the way back, low and still, with her free hand laid on them like a sight.
  Draw: { time: 0.62, from: { az: -64, el: 62, ext: 0.56, wz: 0, we: 24, az2: 74, el2: -16, ext2: 0.5, yaw: -40, lean: -20, hy: 0.8, head: -36, feet: 'wide' }, keys: [
    [0.34, { az: -140, el: 60, ext: 0.58, wz: -20, we: 20, az2: 20, el2: 30, ext2: 0.54, yaw: -60, lean: -20, hy: 0.74 }],
    [0.66, { az: -166, el: 6, ext: 0.62, wz: -10, we: -6, az2: 6, el2: 46, ext2: 0.62, yaw: -78, lean: -16, side: -6, hy: 0.58, headYaw: 40, head: -24, feet: 'deepL' }]],
  end: { az: -170, el: 2, ext: 0.64, wz: -10, we: -8, az2: 6, el2: 47, ext2: 0.63, yaw: -82, lean: -18, side: -7, hy: 0.55, headYaw: 42, head: -26, feet: 'deepL' } },
  // Everything at once, and she holds the end of it.
  Crack: { time: 0.62, from: { az: -120, el: 60, ext: 0.62, wz: 0, we: 20, az2: 30, el2: 20, ext2: 0.5, yaw: -40, lean: -6, hy: 0.66, head: -20, feet: 'deepL' }, keys: [
    [0.14, { az: 6, el: 44, ext: 0.66, wz: 0, we: 4, az2: 130, el2: -10, ext2: 0.58, yaw: 40, lean: 22, side: 6, hy: 0.6, head: -34, feet: 'deepR' }],
    [0.62, { az: 8, el: 42, ext: 0.66, az2: 134, el2: -14, yaw: 42, lean: 24, hy: 0.59 }]],
  end: { az: 8, el: 30, ext: 0.6, wz: 0, we: 0, az2: 120, el2: -30, ext2: 0.5, yaw: 30, lean: 16, hy: 0.66, head: -24, feet: 'deepR' } },
  // Her back to it before the last of them is down. Two loops of the whip over her hand, and a flick of the head.
  Done: { time: 1.1, from: { az: 8, el: 30, ext: 0.6, wz: 0, we: 0, az2: 120, el2: -30, ext2: 0.5, yaw: 30, lean: 16, hy: 0.66, head: -24, feet: 'deepR' }, keys: [
    [0.3, { az: -34, el: -30, ext: 0.4, wz: -30, we: 0, az2: 30, el2: -10, ext2: 0.36, yaw: -6, lean: 0, hy: 0.87, head: 4, feet: 'readyR' }],
    [0.42, { az: -24, el: -4, ext: 0.42, az2: 20, el2: -20 }], [0.52, { az: -40, el: -30, ext: 0.38 }], [0.62, { az: -24, el: -4, ext: 0.42 }],
    [0.74, { az: -46, el: -46, ext: 0.4, az2: 78, el2: -50, ext2: 0.34, side: 7, hx: 0.04, head: -10, headYaw: 14, lean: -5 }]],
  end: { az: -50, el: -50, ext: 0.42, wz: -30, we: 0, az2: 78, el2: -50, ext2: 0.34, yaw: -6, side: 8, hx: 0.05, head: -4, headYaw: 20, lean: -6, hy: 0.87, feet: 'readyR' } }
});

// The polearm goes round over her head from the first moment to the last, in one clip as long as the film: a loop would stop
// for a blink at its seam on every turn. wz is how far it has gone round, in degrees; it drives on through the slow motion of
// the throw, and only comes to rest as she stands up behind the blade.
const OVER = { az: -10, el: 84, ext: 0.62, we: -82, grip: 0.24, yaw: 0, lean: -4, head: -26, side: 0 };   // the shaft level, above her cap
function whirl() {
  const P = FUGUE.polearm, up = P.raise, out = up + P.draw + P.spin, slowed = out + P.slowFor, down = out + P.land, end = down + P.after, rest = end - 0.42;
  const f = (s) => s / end, turn = 360 * P.whirl;   // degrees a second
  const wz = [[0, 0], [up * 0.5, turn * up * 0.3]];
  let at = turn * up * 0.72;
  wz.push([up, at]);
  for (const [from, to, rate] of [[up, out, 1], [out, slowed, 0.8 / P.slow], [slowed, down, 1], [down, rest, 0.95]]) {
    const n = Math.max(1, Math.round((to - from) / 0.12));
    for (let i = 1; i <= n; i++) wz.push([from + ((to - from) * i) / n, at + (turn * rate * (to - from) * i) / n]);
    at += turn * rate * (to - from);
  }
  const last = Math.ceil((at + 90 - 62) / 360) * 360 + 62;   // the way she holds it at the end is 62 degrees round
  const HANG = [[[0.12, 0.2, -0.08], [-0.13, 0.32, 0.1]], [[0.14, 0.34, 0.12], [-0.12, 0.16, -0.1]]];
  const body = [[up * 0.3, { hy: 0.62, lean: 24 }], [up * 0.7, { ...OVER, hy: 0.92, feet: 'square' }], [up, { hy: 0.96, feet: 'hang' }]];
  for (let s = up + 0.18, i = 0; s < out; s += 0.18, i++) body.push([s, { side: i % 2 ? -5 : 5, hx: i % 2 ? -0.03 : 0.03, feet: HANG[i % 2], hy: 0.9 }]);
  body.push([out, { ...OVER, hx: 0, lean: -10 }], [out + P.land * 0.6, { feet: 'tuck', hy: 0.94 }],
    // Down on one knee with the blade still going round over her, up, and she stops it dead beside her.
    [down + 0.03, { ...OVER, lean: 22, hy: 0.52, head: -34, feet: 'kneelR' }], [down + 0.3, { lean: 20, hy: 0.53 }], [rest, { ...OVER, lean: 2, hy: 0.84, head: -14, feet: 'wide' }],
    [rest + 0.2, { az: -40, el: -6, ext: 0.44, we: 6, lean: 12, hy: 0.8, head: -12, feet: 'readyR' }]);
  const keys = [...wz.slice(1).map(([s, z]) => [f(s), { wz: z }]), ...body.map(([s, k]) => [f(s), k]), [f(rest + 0.24), { wz: last }]].sort((x, y) => x[0] - y[0]);
  return { time: end, keys, end: { wz: last }, samples: Math.round(end * 40) };
}
const polearm = make('polearm', { Whirl: whirl() });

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
