// Polearm: the ONLY weapon that hits crowds. Long sweeps that carry into each other, light blows, and little use against a
// rook or a bishop (vsBig: damage factor on those). Fields: build.js.
import { makeMoves } from './build.js';
const ALL = { targets: 99 };
export const polearm = {
  id: 'polearm', name: 'Polearm', power: 1, cancel: 0.08, beat: 0.18, vsBig: 0.55, shield: [0.5, 1], guard: { window: 0.16, cost: 0.35 },
  start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW', sprint: 'FL', sprintHeavy: 'X1', airDash: 'AD', rise: 'RS', driftHeavy: 'Z1' },
  moves: makeMoves('polearm', {
    L1: [0.18, 0.14, 0.34, 7, 3.6, 170, 2.5, 0, 0.3, 0.03, { ...ALL, next: { light: 'L2', heavy: 'S1' } }],
    L2: [0.17, 0.14, 0.36, 7, 3.6, 200, 2.5, 0, 0.3, 0.03, { ...ALL, next: { light: 'L3', heavy: 'C1', heavyLate: 'V1' } }],
    L3: [0.2, 0.18, 0.36, 8, 3.8, 360, 3, 0, 0, 0.04, { ...ALL, next: { light: 'L4', heavy: 'U1' } }],
    L4: [0.24, 0.24, 0.5, 14, 4.2, 360, 9, 2, 0, 0.09, { ...ALL, opens: 'flung', combo: 'polearm-full-circle' }],
    S1: [0.26, 0.12, 0.46, 16, 5, 34, 5, 0, 1.4, 0.08, { ...ALL, combo: 'polearm-skewer', next: { light: 'W1', heavy: 'F1' } }],
    W1: [0.26, 0.2, 0.5, 11, 3.8, 200, 1, 9, 0.2, 0.07, { ...ALL, opens: 'launched', combo: 'polearm-hay-bale', next: { light: 'A1' } }],
    F1: [0.22, 0.95, 0.5, 6, 4.2, 60, 6, 2, 0.8, 0.05, { ...ALL, hits: 3, paced: true, opens: 'flung', combo: 'polearm-flag-day',
      carry: { clip: 'pawn_hung', damage: 19, knock: 20, lift: 4,
        path: [[0, 0, 2.5, 0.5], [0.1, 0, 2.3, 1.5], [0.2, 0, 1.65, 2.35], [0.3, 28, 0.86, 2.85], [0.45, 55, 1.18, 2.8], [0.55, 0, 1.04, 2.85], [0.62, -47, 1.05, 2.9],
          [0.7, 14, 0.89, 2.9], [0.77, 49, 1.1, 2.9], [0.9, 0, 0.45, 3.05], [0.95, 0, 1.27, 2.65], [1, 0, 2.55, 1.5]] } }],
    C1: [0.3, 0.16, 0.52, 14, 4.2, 360, 14, 1, 0, 0.1, { ...ALL, opens: 'flung', combo: 'polearm-crowd-breaker' }],
    V1: [0.42, 0.16, 0.56, 24, 4, 360, 7, 4, 2.6, 0.14, { ...ALL, breaksBlock: true, opens: 'dazed', daze: 1, combo: 'polearm-pole-vault' }],
    H1: [0.3, 0.2, 0.42, 11, 3.8, 360, 2, 0, 0.3, 0.05, { ...ALL, next: { heavy: 'H2', light: 'S1', heavyLate: 'R1' } }],
    H2: [0.12, 0.36, 0.42, 6, 3.8, 360, 1, 0, 0.5, 0.03, { ...ALL, hits: 2, next: { heavy: 'H3', light: 'S1' } }],
    H3: [0.12, 0.5, 0.6, 6, 4.2, 360, 6, 2, 0.6, 0.04, { ...ALL, hits: 3, opens: 'flung', combo: 'polearm-merry-go-round' }],
    CO: [0.12, 0.12, 0.4, 18, 3.8, 360, 14, 3, 1.2, 0.16, { targets: 99, opens: 'flung', combo: 'polearm-counter', next: { light: 'L2' } }],
    LA: [0.26, 0.14, 0.42, 10, 3.6, 120, 0, 10, 0, 0.07, { ...ALL, opens: 'launched', next: { light: 'A1' } }],
    A1: [0.14, 0.14, 0.28, 7, 3.6, 160, 0, 3, 0.4, 0.04, { ...ALL, next: { light: 'A2', heavy: 'AS' } }],
    A2: [0.14, 0.18, 0.3, 8, 3.8, 360, 1, 3, 0, 0.04, { ...ALL, next: { light: 'A3', heavy: 'AS' } }],
    A3: [0.18, 0.18, 0.36, 12, 4, 360, 6, -9, 0, 0.08, { ...ALL, opens: 'flung', combo: 'polearm-windmill' }],
    RS: [0.08, 0.16, 0.26, 7, 3.6, 360, 0, 10, 0.3, 0.05, { ...ALL, rise: true, hop: [0, 10], next: { light: 'A1', heavy: 'AS' } }],
    AD: [0.24, 0.12, 0.32, 14, 3.2, 60, 3, 3, 6, 0.08, { ...ALL, fly: true, combo: 'polearm-javelin', next: { light: 'A2', heavy: 'AS' } }],
    FL: [0.28, 0.14, 0.4, 16, 3.6, 200, 7, 4, 5, 0.09, { ...ALL, combo: 'polearm-hurdle', next: { light: 'L2', heavy: 'S1' } }],
    AS: [0.22, 0.16, 0.46, 16, 3.8, 360, 5, -16, 0, 0.1, { ...ALL, fling: 5, opens: 'dazed', combo: 'polearm-planted', next: { light: 'L2' } }],
    R1: [0.32, 0.3, 0.46, 8, 5.4, 360, 0, 0, 0, 0.07, { ...ALL, gather: true, opens: 'pulled', combo: 'polearm-round-up', next: { light: 'L3', heavy: 'H2' } }],
    U1: [0.24, 0.16, 0.34, 10, 4, 360, 0, 10.5, 0, 0.08, { ...ALL, rise: true, hop: [0, 10.5], opens: 'launched', combo: 'polearm-pogo', next: { light: 'A1', heavy: 'AS' } }],
    X1: [0.2, 0.55, 0.44, 6, 3, 150, 9, 2, 2, 0.03, { ...ALL, hits: 4, paced: true, drive: 11, opens: 'flung', combo: 'polearm-snow-plow', next: { light: 'L2', heavy: 'S1' } }],
    Z1: [0.16, 0.6, 0.34, 6, 3.8, 360, 5, 2, 0, 0.03, { ...ALL, hits: 4, paced: true, drive: 9, opens: 'flung', combo: 'polearm-propeller', next: { heavy: 'Z1', light: 'A2' } }],
    SW: [0.14, 0.16, 0.34, 8, 3.6, 220, 3, 0, 0.3, 0.05, { ...ALL, next: { light: 'L2', heavy: 'S1' } }]
  })
};
