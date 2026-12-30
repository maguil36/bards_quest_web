// cards.js: what her free hand does with the cards of her sylladex (sim/sylladex.js), one set for every weapon:
// cardTake (she snatches one out of the air beside her), cardThrow (a flick from the ear, wrist first) and cardEat (two
// bites). Played over her legs while she runs, on all of her while she stands (render/actors.js react).
import { choreo } from '../choreo.js';
import { standing } from './gaits.js';
import { held, handed } from './taunts.js';

const MOVES = {
  cardTake: { time: 0.42, keys: [[0.2, { az2: 74, el2: 24, ext2: 0.56, yaw: -26, lean: 10, headYaw: 24 }], [0.42, { az2: 40, el2: 50, ext2: 0.6, yaw: -10 }], [0.66, { az2: 12, el2: 26, ext2: 0.34, yaw: 6, head: 12, headYaw: 0 }]] },
  cardThrow: { time: 0.44, keys: [[0.22, { az2: -46, el2: 34, ext2: 0.3, yaw: 40, lean: -6, hy: 0.84 }], [0.44, { az2: 20, el2: 14, ext2: 0.62, yaw: -34, lean: 24, hy: 0.78, head: -10, feet: 'lungeL' }], [0.66, { az2: 82, el2: 2, ext2: 0.6, yaw: -44, lean: 20 }]] },
  cardEat: { time: 0.7, keys: [[0.2, { az2: 4, el2: 40, ext2: 0.25, head: -14, lean: -6 }], [0.34, { head: 8 }], [0.48, { head: -12, ext2: 0.27 }], [0.62, { head: 8, ext2: 0.25 }], [0.76, { head: -6, az2: 30, el2: 20, ext2: 0.4 }]] }
};

const out = {};
for (const id of ['whip', 'polearm', 'dualKnife', 'rpg', 'bow', 'ballAndChain', 'axe', 'hand']) {
  const { kit, balls } = standing(id, 'proud');
  for (const [name, m] of Object.entries(MOVES)) {
    out[`${id}_${name}`] = choreo(kit, m.time, held(m.keys.map(([t, f]) => [t, handed(id, f)])), { balls });
  }
}
export const CARD_CLIPS = out;
