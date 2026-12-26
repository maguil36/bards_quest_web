// Polearm: the ONLY weapon that hits crowds. Long sweeps that carry into each other. Fields: build.js.
import { makeMoves } from './build.js';
const ALL = { targets: 99 };
export const polearm = {
  id: 'polearm', name: 'Polearm', cancel: 0.08, beat: 0.18,
  start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW' },
  moves: makeMoves('polearm', {
    L1: [0.18, 0.14, 0.34, 9, 3.6, 170, 2.5, 0, 0.3, 0.03, { ...ALL, next: { light: 'L2', heavy: 'S1' } }],
    L2: [0.17, 0.14, 0.36, 9, 3.6, 200, 2.5, 0, 0.3, 0.03, { ...ALL, next: { light: 'L3', heavy: 'C1', heavyLate: 'V1' } }],
    L3: [0.2, 0.18, 0.36, 10, 3.8, 360, 3, 0, 0, 0.04, { ...ALL, next: { light: 'L4', heavy: 'C1' } }],
    L4: [0.24, 0.24, 0.5, 18, 4.2, 360, 9, 2, 0, 0.09, { ...ALL, opens: 'flung', combo: 'polearm-full-circle' }],
    S1: [0.26, 0.12, 0.46, 20, 5, 34, 5, 0, 1.4, 0.08, { ...ALL, combo: 'polearm-skewer', next: { light: 'W1', heavy: 'F1' } }],
    W1: [0.26, 0.2, 0.5, 14, 3.8, 200, 1, 9, 0.2, 0.07, { ...ALL, opens: 'launched', combo: 'polearm-hay-bale', next: { light: 'A1' } }],
    F1: [0.22, 0.95, 0.5, 8, 4.2, 60, 6, 2, 0.8, 0.05, { ...ALL, hits: 3, paced: true, opens: 'flung', combo: 'polearm-flag-day',
      carry: { clip: 'pawn_hung', damage: 24, knock: 20, lift: 4,
        path: [[0, 0, 2.5, 0.5], [0.1, 0, 2.3, 1.5], [0.2, 0, 1.65, 2.35], [0.3, 28, 0.86, 2.85], [0.45, 55, 1.18, 2.8], [0.55, 0, 1.04, 2.85], [0.62, -47, 1.05, 2.9],
          [0.7, 14, 0.89, 2.9], [0.77, 49, 1.1, 2.9], [0.9, 0, 0.45, 3.05], [0.95, 0, 1.27, 2.65], [1, 0, 2.55, 1.5]] } }],
    C1: [0.3, 0.16, 0.52, 18, 4.2, 360, 14, 1, 0, 0.1, { ...ALL, opens: 'flung', combo: 'polearm-crowd-breaker' }],
    V1: [0.42, 0.16, 0.56, 30, 4, 360, 7, 4, 2.6, 0.14, { ...ALL, breaksBlock: true, opens: 'dazed', daze: 1, combo: 'polearm-pole-vault' }],
    H1: [0.3, 0.2, 0.42, 14, 3.8, 360, 2, 0, 0.3, 0.05, { ...ALL, next: { heavy: 'H2', light: 'S1' } }],
    H2: [0.12, 0.36, 0.42, 7, 3.8, 360, 1, 0, 0.5, 0.03, { ...ALL, hits: 2, next: { heavy: 'H3', light: 'S1' } }],
    H3: [0.12, 0.5, 0.6, 7, 4.2, 360, 6, 2, 0.6, 0.04, { ...ALL, hits: 3, opens: 'flung', combo: 'polearm-merry-go-round' }],
    CO: [0.12, 0.12, 0.4, 22, 3.8, 360, 14, 3, 1.2, 0.16, { targets: 99, opens: 'flung', combo: 'polearm-counter', next: { light: 'L2' } }],
    LA: [0.26, 0.14, 0.42, 12, 3.6, 120, 0, 10, 0, 0.07, { ...ALL, opens: 'launched', next: { light: 'A1' } }],
    A1: [0.14, 0.14, 0.28, 9, 3.6, 160, 0, 3, 0.4, 0.04, { ...ALL, next: { light: 'A2', heavy: 'AS' } }],
    A2: [0.14, 0.18, 0.3, 10, 3.8, 360, 1, 3, 0, 0.04, { ...ALL, next: { light: 'A1', heavy: 'AS' } }],
    AS: [0.22, 0.16, 0.46, 20, 3.8, 360, 5, -16, 0, 0.1, { ...ALL, opens: 'dazed', daze: 0.8 }],
    SW: [0.14, 0.16, 0.34, 10, 3.6, 220, 3, 0, 0.3, 0.05, { ...ALL, next: { light: 'L2', heavy: 'S1' } }]
  })
};
