// rageUnlock.js: how Rage Mode begins, with each weapon in her hands (sim/motifs/discordant-crescendo.js plays it over its
// whole film, UNLOCK). She folds up round it, shaking, as it lifts her off the floor; it bursts out of her, arms flung wide
// and head back; she hangs there, comes down on one knee, and gets up.
import { choreo } from '../choreo.js';
import { standing } from './gaits.js';
import { held } from './taunts.js';
import { UNLOCK as U } from '../../data/fraymotifs.js';

const TOTAL = U.gather + U.hang + U.land + U.after;
const at = (s) => s / TOTAL;
const burst = at(U.gather), down = at(U.gather + U.hang), stand = at(U.gather + U.hang + U.land);
// A shiver between t0 and t1 that grows from a to b degrees.
const shiver = (n, t0, t1, a, b, more = {}) => Array.from({ length: n }, (_, i) => {
  const u = i / (n - 1), s = i % 2 ? -1 : 1, k = a + (b - a) * u;
  return [t0 + (t1 - t0) * u, { side: s * k, hx: s * k * 0.004, ...more }];
});

const FOLD = { az: -10, el: -24, ext: 0.3, az2: 10, el2: -16, ext2: 0.28 };
const WIDE = { az: -104, el: 26, ext: 0.62, wz: 0, we: 10, az2: 104, el2: 26, ext2: 0.62 };
const KEYS = held([
  [burst * 0.16, { ...FOLD, lean: 44, head: 30, hy: 0.7, yaw: 0, headYaw: 0, feet: 'wide' }],
  ...shiver(9, burst * 0.24, burst * 0.86, 2, 7),
  [burst * 0.6, { ...FOLD, ext: 0.25, ext2: 0.24, lean: 58, head: 40, hy: 0.62, feet: 'wide' }],
  [burst * 0.93, { az: -6, el: -30, ext: 0.24, az2: 6, el2: -24, ext2: 0.24, lean: 64, head: 44, hy: 0.72, side: 0, hx: 0, feet: 'tuck' }],
  [burst + 0.018, { ...WIDE, lean: -30, head: -44, hy: 0.96, feet: [[0.34, 0.24, -0.1], [-0.36, 0.34, 0.06]] }],
  ...shiver(10, burst + 0.05, down - 0.09, 5, 2.5),
  [(burst + down) / 2, { ...WIDE, el: 18, el2: 18, lean: -34, head: -48 }],
  [down - 0.05, { az: -92, el: 2, az2: 92, el2: 2, lean: -16, head: -20, side: 0, hx: 0, hy: 0.94, feet: 'hang' }],
  [(down + stand) / 2, { az: -100, el: 50, ext: 0.56, az2: 50, el2: 40, ext2: 0.5, lean: 10, head: -20, hy: 0.86, feet: 'tuck' }],
  [stand + 0.008, { az: -96, el: 24, ext: 0.6, az2: 26, el2: -72, ext2: 0.6, lean: 44, head: -24, hy: 0.5, feet: 'kneelR' }],
  [stand + 0.06, { lean: 46, hy: 0.49, head: -34 }]
].sort((a, b) => a[0] - b[0]));

// The bow is in the hand she would put on the floor: she keeps it up.
const UP = KEYS.map(([t, k]) => [t, k.el2 === -72 ? { ...k, el2: 4 } : k]);
const out = {};
for (const id of ['whip', 'polearm', 'dualKnife', 'rpg', 'bow', 'ballAndChain', 'axe', 'hand']) {
  const { kit, balls } = standing(id, 'fierce');
  out[`${id}_rageUnlock`] = choreo({ ...kit, follow: 0.15 }, TOTAL, id === 'bow' ? UP : KEYS, { samples: 90, balls });
}
export const RAGE_UNLOCK_CLIPS = out;
