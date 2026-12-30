// fidgets.js: what she does with each weapon when nobody asks anything of her (render/poser.js decides when). `calm`: a small
// habit of hers with that weapon. `fierce`: the same wait in anger, over half Rage. Both start and end in her idle stance.
// `drain`: a loop for the time her Rage fades because there is nobody to fight: she slumps, and watches it leave her open hand.
import { choreo } from '../choreo.js';
import { standing } from './gaits.js';
import { held } from './taunts.js';
const D = Math.PI / 180;

// The tip of the whip going round at her right side, n times between t0 and t1: [t, az, height, radius].
const twirl = (n, t0, t1, cy, rad) => Array.from({ length: n * 8 + 1 }, (_, i) => {
  const a = (-90 + i * 45) * D, x = -0.62, z = 0.22 + rad * Math.cos(a);
  return [t0 + ((t1 - t0) * i) / (n * 8), Math.atan2(x, z) / D, cy + rad * Math.sin(a), Math.hypot(x, z)];
});
const LOOSE = [-60, 0.12, 0.85];   // where the end of the lash lies when she lets it hang
// The ball's wheel at her side in anger (gaits.js), n turns.
const wheel = (n) => Array.from({ length: n * 12 + 1 }, (_, i) => { const a = i * 30 * D; return [i / (n * 12), -0.86, 1.18 - 0.86 * Math.sin(a), 0.12 + 0.86 * Math.cos(a)]; });

const calm = {
  // The lash goes round and round at her side, and she catches the end of it.
  whip: { time: 4.4, keys: [[0.12, { az: -72, el: -24, ext: 0.5, wz: 0, we: 0, headYaw: -24, head: 6, side: 6 }], [0.22, { el: -16 }], [0.3, { el: -28 }], [0.38, { el: -16 }], [0.46, { el: -28 }], [0.54, { el: -14 }],
    [0.64, { az: -34, el: 2, ext: 0.5, we: 10, az2: 14, el2: 2, ext2: 0.46, headYaw: 6, head: 10, side: 2 }], [0.76, { ext2: 0.4, head: 14 }]],
  tip: [[0, ...LOOSE], ...twirl(4, 0.12, 0.54, 0.72, 0.5), [0.64, 14, 1.25, 0.48], [0.8, 14, 1.2, 0.44], [1, ...LOOSE]] },
  // On guard: the butt knocks on the floor twice, and she looks for somebody under her hand, left and right.
  polearm: { time: 4.4, turn: 80, keys: [[0.1, { el: -46, ext: 0.5, we: 130, side: 3 }], [0.15, { el: -60, ext: 0.56, we: 142 }], [0.23, { el: -46, ext: 0.5, we: 130 }], [0.28, { el: -60, ext: 0.56, we: 142 }],
    [0.4, { az2: 22, el2: 48, ext2: 0.3, headYaw: 30, yaw: 12, lean: 6, head: -2 }], [0.52, { headYaw: 34, yaw: 14 }], [0.66, { headYaw: -34, yaw: -20 }], [0.78, { headYaw: -30 }]] },
  // Her nails, with the point of a knife. She blows on them, and both blades go round once.
  dualKnife: { time: 4.6, keys: [[0.14, { az2: 12, el2: 6, ext2: 0.36, wz2: 10, we2: 80, az: -2, el: 4, ext: 0.4, wz: 52, we: 16, head: 18, headYaw: 6, side: -6 }], [0.21, { ext: 0.35 }], [0.28, { ext: 0.41 }], [0.35, { ext: 0.35 }], [0.42, { ext: 0.41, head: 20 }],
    [0.52, { az: -50, el: -30, wz: 20, we: 30, ext2: 0.27, head: 10 }], [0.6, { ext2: 0.3, head: 4 }], [0.68, { az: -52, el: -30, ext: 0.46, we: 30, az2: 52, el2: -30, ext2: 0.46, wz2: -20, we2: 30, head: -7, headYaw: 0 }], [0.82, { we: 390, we2: 390 }]], end: { we: 390, we2: 390 } },
  // She pats the tube like a horse, rubs a spot clean, and pats it again.
  rpg: { time: 4.2, turn: 100, keys: [[0.12, { az2: -26, el2: 46, ext2: 0.4, headYaw: -26, head: -4, side: -7, yaw: -2 }], [0.18, { el2: 60 }], [0.24, { el2: 44 }], [0.3, { el2: 60 }], [0.36, { el2: 44, headYaw: -34 }],
    [0.44, { az2: -8 }], [0.5, { az2: -30 }], [0.56, { az2: -8 }], [0.62, { az2: -30 }], [0.7, { el2: 60, headYaw: -20 }], [0.76, { el2: 44, side: -3 }]] },
  // Three plucks on the string, her ear to it: a bit flat.
  bow: { time: 4.2, keys: [[0.16, { az2: 26, el2: 10, ext2: 0.44, wz2: -10, we2: 10, cant2: 10, az: 6, el: 10, ext: 0.36, yaw: -16, side: 8, head: 8, headYaw: 20 }], [0.24, { ext: 0.28, az: -8 }], [0.27, { ext: 0.37, az: 4 }], [0.38, { ext: 0.28, az: -8 }], [0.41, { ext: 0.37, az: 4, side: 11 }],
    [0.54, { ext: 0.26, az: -10 }], [0.57, { ext: 0.38, az: 4 }], [0.68, { head: -6, headYaw: -8, side: 2 }], [0.78, { headYaw: 10 }]] },
  // The heaviest yo-yo in Skaia.
  ballAndChain: { time: 4.6, keys: [[0.16, { az: -26, el: -2, ext: 0.52, wz: 0, we: 0, head: 10, headYaw: -14, side: 3, lean: 4 }], [0.27, { el: -14, head: 20 }], [0.37, { el: 2, head: 6 }], [0.47, { el: -14, head: 20 }], [0.57, { el: 2, head: 6 }], [0.67, { el: -14, head: 20 }], [0.77, { el: 8, head: -8, lean: 0 }]],
    balls: [[0, -0.26, 0.82, -0.5], [0.07, -0.86, 0.8, -0.1], [0.16, -0.36, 0.95, 0.62], [0.27, -0.36, 0.36, 0.64], [0.37, -0.36, 0.98, 0.62], [0.47, -0.36, 0.36, 0.64], [0.57, -0.36, 0.98, 0.62], [0.67, -0.36, 0.36, 0.64], [0.77, -0.4, 1.05, 0.6], [0.86, -0.8, 1.5, 0.1], [0.94, -0.42, 1.2, -0.44], [1, -0.26, 0.82, -0.5]] },
  // Is it still sharp? She tries the edge with her thumb. It is.
  axe: { time: 4.6, turn: 100, keys: [[0.08, { we: 62, el: 2 }], [0.13, { we: 46, el: -5 }], [0.19, { we: 62, el: 2 }], [0.24, { we: 46, el: -5 }], [0.4, { az: -30, el: -12, ext: 0.44, wz: 56, we: 34, az2: 44, el2: -14, ext2: 0.4, head: 14, headYaw: 8, side: 0 }], [0.5, { az2: 26, el2: 2, ext2: 0.52, head: 18 }], [0.56, { az2: 30, ext2: 0.5 }],
    [0.61, { az2: 74, el2: 26, ext2: 0.5, head: -12, headYaw: 14, lean: -8 }], [0.66, { az2: 58, el2: 14 }], [0.71, { az2: 78, el2: 28 }], [0.76, { az2: 58, el2: 14, lean: -4 }]] },
  // Both arms over her head, a long stretch to either side, and her neck cracks.
  hand: { time: 4.2, keys: [[0.2, { az: -16, el: 82, ext: 0.58, wz: 0, we: 0, az2: 16, el2: 82, ext2: 0.58, wz2: 0, we2: 0, lean: -8, head: -18, hy: 0.95 }], [0.34, { side: 13, hx: 0.03 }], [0.5, { side: -13, hx: -0.03 }], [0.6, { side: 0, hx: 0, lean: 0, head: -4 }],
    [0.72, { az: -60, el: -40, ext: 0.46, we: 20, az2: 60, el2: -40, ext2: 0.46, we2: 20, headYaw: 30, head: 4 }], [0.82, { headYaw: -30, head: 4 }]] }
};

const fierce = {
  // Two cracks on the floor, left and right.
  whip: { time: 2.8, keys: [[0.2, { az: -104, el: 44, ext: 0.5, wz: 0, we: 20, lean: 16, yaw: 0 }], [0.31, { az: -16, el: -14, ext: 0.58, we: -14, lean: 34, side: -7 }], [0.48, { az: -104, el: 48, we: 20, lean: 16, side: 0 }], [0.59, { az: -52, el: -14, we: -14, lean: 34, side: 7 }], [0.76, { headYaw: 16 }]],
    tip: [[0, ...LOOSE], [0.2, -140, 2.1, 1.5], [0.33, 0, 0.06, 2.5], [0.48, -140, 2.1, 1.5], [0.61, -52, 0.06, 2.5], [1, ...LOOSE]] },
  // Two stabs at nobody yet.
  polearm: { turn: 80, time: 2.6, keys: [[0.18, { ext: 0.24, lean: 8, wz: 74, yaw: -44, hz: -0.06 }], [0.27, { ext: 0.62, lean: 36, yaw: 6, hz: 0.12, feet: 'lungeL' }], [0.42, { ext: 0.24, lean: 8, yaw: -44, hz: -0.06, feet: 'ready' }], [0.51, { ext: 0.62, lean: 36, yaw: 6, hz: 0.12, feet: 'lungeL' }], [0.68, { ext: 0.44, headYaw: 22, side: 6 }], [0.8, { headYaw: -22, side: -6 }]] },
  // The blades go round, and again.
  dualKnife: { time: 2.4, keys: [[0.2, { we: 220, ext: 0.5, side: 5 }], [0.38, { we: 400, ext: 0.4, we2: 40, side: -5 }], [0.56, { we2: 220, ext2: 0.52 }], [0.74, { we2: 400, ext2: 0.44, side: 5 }]], end: { we: 400, we2: 400 } },
  // Her fist on the tube: is this thing on?
  rpg: { turn: 100, time: 2.6, keys: [[0.16, { az2: 20, el2: 40, ext2: 0.46, headYaw: -10 }], [0.24, { az2: -16, el2: -8, ext2: 0.44 }], [0.36, { az2: 20, el2: 40 }], [0.44, { az2: -16, el2: -8 }], [0.6, { az2: 40, el2: -20, side: 7, headYaw: 20 }], [0.76, { side: -7, headYaw: -20 }]] },
  // She keeps half drawing it.
  bow: { time: 2.8, keys: [[0.18, { az2: 2, el2: -4, ext2: 0.58, cant2: -10, az: -8, el: -2, ext: 0.4, yaw: -44, lean: 20 }], [0.32, { ext: 0.22, elbow: 0.5 }], [0.42, { ext: 0.4, elbow: 0.2 }], [0.56, { ext: 0.22, elbow: 0.5 }], [0.66, { ext: 0.4, elbow: 0 }], [0.78, { headYaw: 18 }]] },
  // The wheel turns, and her foot stamps to it.
  ballAndChain: { time: 2.6, keys: [[0.12, { feet: [[0.36, 0.07, 0.02], [-0.32, 0.36, 0.16]], hy: 0.74, side: 6 }], [0.22, { feet: [[0.36, 0.07, 0.02], [-0.36, 0.07, 0.06]], hy: 0.66, side: 0 }], [0.48, { feet: [[0.36, 0.07, 0.02], [-0.32, 0.36, 0.16]], hy: 0.74, side: 6 }], [0.58, { feet: [[0.36, 0.07, 0.02], [-0.36, 0.07, 0.06]], hy: 0.66, side: 0 }], [0.74, { headYaw: 20 }]],
    balls: wheel(2) },
  // A short chop to loosen the arms, and one more.
  axe: { turn: 80, time: 2.8, two: true, keys: [[0.18, { az: -88, el: 6, wz: -40, we: 30, lean: 18 }], [0.32, { az: -10, el: -34, ext: 0.48, wz: 0, we: -6, lean: 34, yaw: -6 }], [0.5, { az: -88, el: 6, ext: 0.4, wz: -40, we: 30, lean: 18, yaw: -26 }], [0.64, { az: -10, el: -34, ext: 0.48, wz: 0, we: -6, lean: 34, yaw: -6 }], [0.78, { headYaw: 16 }]] },
  // One, two, and the thumb across her nose.
  hand: { time: 2.6, keys: [[0.14, { az2: -2, el2: 6, ext2: 0.6, we2: 0, hy: 0.74, lean: 30 }], [0.22, { az2: 18, ext2: 0.42, we2: 46, hy: 0.8 }], [0.32, { az: 2, el: 6, ext: 0.6, we: 0, yaw: 10, hy: 0.74 }], [0.42, { az: -18, ext: 0.34, we: 52, yaw: -20, hy: 0.8 }], [0.58, { az: -8, el: 34, ext: 0.28, we: 40, wz: -20, head: -20 }], [0.68, { az: 6, el: 32 }], [0.78, { hy: 0.75 }]] }
};

// How the weapon hangs from her hand while she is empty.
const DROOP = {
  whip: { az: -52, el: -72, ext: 0.5, wz: 0, we: 0 },
  polearm: { az: -34, el: -22, ext: 0.44, wz: 0, we: 110, side: -9 },          // she leans on it
  dualKnife: { az: -54, el: -70, ext: 0.5, wz: 10, we: 0, wz2: -10, we2: 0 },
  rpg: { az: -46, el: 18, ext: 0.3, wz: 40, we: -20 },
  bow: { az2: 54, el2: -68, ext2: 0.5, wz2: -20, we2: 50, cant2: -40 },
  ballAndChain: { az: -56, el: -66, ext: 0.5, wz: 0, we: 0 },
  axe: { az: -44, el: -40, ext: 0.48, wz: 0, we: -42 },                         // the head rests on the floor
  hand: { az: -56, el: -70, ext: 0.5, wz: 0, we: 0, wz2: 0, we2: 0 }
};
const PALM = [[0.2, { az2: 16, el2: -4, ext2: 0.4 }], [0.32, { ext2: 0.37 }], [0.42, { ext2: 0.41 }], [0.52, { ext2: 0.37 }], [0.62, { ext2: 0.4 }], [0.7, { az2: 18, el2: -8 }], [0.86, { az2: 46, el2: -66, ext2: 0.5 }]];
const BREATH = [[0.12, { lean: 27, hy: 0.845, head: 14 }], [0.24, { lean: 22, hy: 0.86, head: 26 }], [0.4, { lean: 28, hy: 0.845 }], [0.54, { lean: 22, hy: 0.86, head: 28 }], [0.68, { lean: 28, hy: 0.845, head: 26 }],
  [0.76, { headYaw: 16, head: 20 }], [0.84, { headYaw: -16, lean: 22, hy: 0.86 }], [0.92, { headYaw: 0 }]];
// In her left hand is the bow, so there it is the right palm.
const mirrored = (f) => ({ az: -f.az2, el: f.el2, ext: f.ext2 });
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, x]) => x === x && x !== undefined));

// How far up the shaft she holds the spear, so that its butt stands on the floor (render/rig.js slides it through her hand).
const SLIDE = { polearm_fidget: 0.23, polearm_drain: 0.44 };

const path = (list) => list && list.map(([t, x, y, z]) => ({ t, ball: [x, y, z] }));
// The camera is behind her, so what she does in front of her chest she does half turned round (f.turn, degrees).
const sideways = (keys, turn) => (turn ? [...keys, [0.12, { turn }], [0.88, { turn }]].sort((a, b) => a[0] - b[0]) : keys);
const out = {};
for (const id of Object.keys(calm)) {
  for (const [mood, name, f] of [['proud', 'fidget', calm[id]], ['fierce', 'fierceFidget', fierce[id]]]) {
    const { kit, balls } = standing(id, mood, f.two);
    out[`${id}_${name}`] = choreo({ ...kit, follow: 0.25 }, f.time, sideways(held(f.keys), f.turn), { tip: f.tip, balls: path(f.balls) || balls, end: f.end });
  }
  const { kit } = standing(id, 'proud'), bow = id === 'bow', open = { az2: 46, el2: -66, ext2: 0.5 };
  const from = { ...kit.guard, yaw: 0, side: 0, hx: 0, hz: 0, headYaw: 0, lean: 22, head: 18, hy: 0.86, feet: [[0.15, 0.07, 0.05], [-0.15, 0.07, -0.05]], ...(bow ? mirrored(open) : open), ...DROOP[id] };
  const palm = bow ? PALM.map(([t, f]) => [t, clean(mirrored(f))]) : PALM;
  out[`${id}_drain`] = choreo({ ...kit, follow: 0.25 }, 5, [...palm, ...BREATH].sort((a, b) => a[0] - b[0]),
    { loop: true, from, balls: id === 'ballAndChain' ? path([[0, -0.5, 0.26, 0.2], [1, -0.5, 0.26, 0.2]]) : undefined });
}
for (const [name, slide] of Object.entries(SLIDE)) out[name].slide = slide;
export const FIDGET_CLIPS = out;
