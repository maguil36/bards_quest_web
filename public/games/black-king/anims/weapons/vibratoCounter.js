// vibratoCounter.js: Vengeful Vibrato's last counter, with each weapon (sim/motifs/vibratoCounter.js plays it over its whole
// film, COUNTER). She takes the blow on her weapon and holds; it shakes her, and she winds up against it, lower and lower;
// one whole turn, and it goes back through the one in front of her; she stays in the lunge while they all fly, and stands up.
import { choreo } from '../choreo.js';
import { standing } from './gaits.js';
import { held } from './taunts.js';
import { COUNTER as C } from '../../data/fraymotifs.js';

const TOTAL = C.catch + C.hum + C.strike + C.after;
const at = (s) => s / TOTAL;
const hum = at(C.catch), go = at(C.catch + C.hum), hit = at(C.catch + C.hum + C.strike);

const GUARD = { az: 6, el: 16, ext: 0.42, wz: 78, we: 0, az2: 34, el2: 14, ext2: 0.42 };
const WOUND = { az: -118, el: -4, ext: 0.5, wz: -20, we: 6, az2: 20, el2: 6, ext2: 0.4 };
const KEYS = held([
  [at(0.1), { ...GUARD, lean: -14, head: -6, hy: 0.76, yaw: 0, feet: 'lungeR' }],
  [at(0.2), { ext: 0.34, lean: -20, hy: 0.7 }],
  [at(C.catch * 0.8), { ...GUARD, lean: 4, hy: 0.7, head: 0 }],
  // It rings in her hands, harder and harder.
  ...Array.from({ length: 13 }, (_, i) => { const u = i / 12, s = i % 2 ? -1 : 1; return [hum + (go - hum) * u * 0.92, { side: s * (1.5 + 6 * u), hx: s * (0.004 + 0.016 * u) }]; }),
  [hum + (go - hum) * 0.5, { ...GUARD, ext: 0.36, lean: 14, hy: 0.62, yaw: 0, turn: 0 }],
  [go - at(0.06), { ...WOUND, lean: 26, hy: 0.5, yaw: -62, head: -18, turn: 0, side: 0, hx: 0, feet: 'wide' }],
  [(go + hit) / 2, { az: -40, el: 2, ext: 0.6, wz: 0, yaw: -10, lean: 12, hy: 0.66, turn: -200 }],
  [hit, { az: 26, el: 2, ext: 0.7, wz: 0, we: 0, az2: 120, el2: 10, ext2: 0.56, yaw: 34, lean: 30, hy: 0.56, head: -20, turn: -360, feet: 'deepR' }],
  [hit + at(0.1), { az: 84, el: 10, ext: 0.66, yaw: 58, lean: 34, hy: 0.53 }],
  [hit + at(C.after * 0.5), { az: 92, el: 6, ext: 0.64, yaw: 54, lean: 30, hy: 0.54, head: -26 }],
  [hit + at(C.after * 0.72), { az: 40, el: -46, ext: 0.56, yaw: 10, lean: 6, hy: 0.84, head: -6, feet: 'ready' }]
].sort((a, b) => a[0] - b[0]));

// The lash and the ball go where the blow goes: round behind her, and out to the front.
const tip = (low) => [[0, 20, 0.7, 0.9], [hum, 30, 0.8, 0.9], [go - at(0.06), -150, low, 1.6], [(go + hit) / 2, -330, 0.9, 2.2], [hit, -352, 1, 2.8], [hit + at(0.12), -280, 1, 2.6], [hit + at(C.after * 0.6), -265, low, 1.8], [1, -330, low, 1]];
const TIPS = { whip: tip(0.1), ballAndChain: tip(0.3) };

const out = {};
for (const id of ['whip', 'polearm', 'dualKnife', 'rpg', 'bow', 'ballAndChain', 'axe', 'hand']) {
  const { kit } = standing(id, 'fierce');
  out[`${id}_vibratoCounter`] = choreo({ ...kit, follow: 0.4 }, TOTAL, KEYS, { samples: 150, tip: TIPS[id] });
}
export const VIBRATO_COUNTER_CLIPS = out;
