// abuses/polearm.js: reach and leverage. A catapult, a flag, and a rug that needs beating.
import { KITS } from '../weapons/kits.js';
import { choreo, victim, pair, hers, FLAT, FLAIL, LIMP } from './stage.js';
const K = KITS.polearm;

// 1. Catapult: the blade under its feet, a heave, and she holds the pole up for the way down.
const v1 = victim(2.6, [[0.14, { lean: 20 }], [0.26, { ...FLAIL, hy: 0.7 }], [0.34, { Y: 1.6, flip: -60, Z: 1.5, feet: 'split' }], [0.48, { Y: 5.6, flip: -400, Z: 0.9, feet: 'hang' }], [0.6, { Y: 5.8, flip: -580, Z: 0.5 }],
  [0.72, { Y: 2.9, flip: -630, Z: 0.42, feet: 'hang', lean: -30, ...LIMP }], [0.76, { Y: 2.4 }], [0.9, { Y: 1.7, head: -40 }]]);
const a1 = choreo(K, 2.6, [[0.12, { az: 0, el: -46, ext: 0.44, wz: 0, we: 16, lean: 30, hy: 0.62, yaw: -10, pz: -0.9, feet: 'deepL' }], [0.24, { hy: 0.56, lean: 34 }], [0.33, { az: 0, el: 40, ext: 0.54, we: 24, lean: -18, hy: 0.94, feet: 'lungeL' }], [0.42, { el: 86, we: 4, lean: -20, feet: 'square', pz: -0.4 }],
  [0.55, { az: 0, el: 20, ext: 0.36, we: 68, lean: -12, head: -40, hy: 0.86, pz: 0, feet: 'wide' }], [0.7, { hy: 0.84 }], [0.75, { hy: 0.62, lean: 6, head: 0 }], [0.86, { hy: 0.78 }]], { samples: 60 });

// 2. Flag Day: run through, up over her head, waved, and flicked off the end.
const v2 = victim(2.4, [[0.12, { lean: 0 }], [0.18, { ...FLAIL, lean: 30, hy: 0.86, feet: 'hang' }], [0.34, { feet: 'split', lean: 20, flip: 0 }], [0.5, { flip: 20, ...LIMP, feet: 'hang' }], [0.72, { flip: 30, turn: 720 }], [0.8, { turn: 720, flip: 0, Y: 1.8, Z: 3 }], [0.88, { flip: -300, Y: 3.2, Z: 7, ...FLAIL }], [0.97, { ...FLAT, flip: -448, Z: 11 }]],
  { ride: { bone: 'chest', at: hers(() => a2, { hand: 'R', along: 2.35 }), from: 0.18, to: 0.79, soft: 0.03 } });
const a2 = choreo(K, 2.4, [[0.09, { az: -130, el: 4, ext: 0.42, wz: 130, we: 0, yaw: -36, pz: -1.2, hy: 0.74, feet: 'ready' }], [0.17, { az: -6, el: 4, ext: 0.56, wz: 6, we: 0, yaw: -20, lean: 26, pz: -0.9, hy: 0.66, feet: 'deepL' }], [0.24, { lean: 22 }],
  [0.38, { az: -4, el: 70, ext: 0.5, we: -10, wz: 4, lean: -16, yaw: 0, hy: 0.92, pz: -0.2, feet: 'square', turn: 0 }], [0.46, { el: 76, turn: 30 }], [0.7, { turn: 720, el: 58, we: -20, lean: -10, feet: 'wide' }], [0.78, { az: 0, el: 10, ext: 0.56, we: 0, turn: 720, lean: 28, hy: 0.68, pz: 0, feet: 'deepL' }], [0.9, { el: 4, lean: 20 }]], { samples: 64 });

// 3. Spring Cleaning: swept off its feet like dust, then beaten like a rug.
const beat = (t) => [[t - 0.03, { Y: -0.72 }], [t + 0.02, { Y: -0.44, lean: 24 }], [t + 0.07, { Y: -0.72, lean: 0 }]];
const v3 = victim(2.4, [[0.12, { lean: 8 }], [0.2, { ...FLAIL, Y: 0.35, flip: -50, feet: 'split' }], [0.28, { ...FLAT, Z: 1.7 }], ...beat(0.48), ...beat(0.63), ...beat(0.82), [0.94, { ...FLAT, Z: 1.7 }]]);
const down = { az: 0, el: -26, ext: 0.54, wz: 0, we: 4, lean: 36, hy: 0.62, feet: 'deepL' }, high = { az: 0, el: 92, ext: 0.5, wz: 0, we: 30, lean: -16, hy: 0.92, feet: 'square' };
const a3 = choreo(K, 2.4, [[0.08, { az: -120, el: -20, wz: -40, we: 8, lean: 22, hy: 0.6, pz: -0.8, feet: 'deepR' }], [0.18, { az: 30, el: -30, ext: 0.48, wz: 10, we: 18, feet: 'deepL' }], [0.28, { az: 100, el: -10, wz: 30, lean: 10, hy: 0.78 }],
  [0.4, high], [0.48, down], [0.56, high], [0.63, down], [0.74, { ...high, el: 98, hy: 1.1, feet: 'tuck' }], [0.82, { ...down, hy: 0.54, feet: 'wide' }], [0.92, { ...down, hy: 0.66, pz: -0.4 }]], { samples: 60 });

export const ABUSES_POLEARM = { abuse_polearm_1: pair(2.6, [0.33, 0.74], a1, v1), abuse_polearm_2: pair(2.4, [0.17, 0.78], a2, v2), abuse_polearm_3: pair(2.4, [0.18, 0.48, 0.63, 0.82], a3, v3) };

