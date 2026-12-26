// Axe: strong and solid, ONE enemy. Few inputs and the biggest hits; waiting makes the last chop bigger. Fields: build.js.
import { makeMoves } from './build.js';
const BIG = { breaksBlock: true };
export const axe = {
  id: 'axe', name: 'Axe', cancel: 0.1, beat: 0.26,
  start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW' },
  moves: makeMoves('axe', {
    L1: [0.22, 0.1, 0.34, 30, 2.7, 90, 3, 0, 0.9, 0.1, { next: { light: 'L2', heavy: 'E1' } }],
    L2: [0.23, 0.1, 0.36, 34, 2.7, 90, 3, 0, 0.9, 0.1, { next: { light: 'L3', heavy: 'E2' } }],
    L3: [0.3, 0.12, 0.5, 58, 2.9, 90, 13, 4, 1.2, 0.17, { opens: 'flung', combo: 'axe-lumberjack' }],
    E1: [0.3, 0.1, 0.42, 54, 2.8, 70, 1, 0, 0.8, 0.16, { ...BIG, opens: 'dazed', daze: 1.6, combo: 'axe-timber', next: { heavy: 'E3' } }],
    E3: [0.2, 0.8, 0.5, 18, 2.8, 360, 0, 0, 0.6, 0.05, { ...BIG, hits: 4, paced: true, opens: 'launched', combo: 'axe-grindstone', next: { light: 'A1' },
      carry: { path: [[0, 0, 1.6, 0.5], [0.17, 147, 1.75, 0.65], [0.83, 897, 1.75, 1], [1, 1075, 1.6, 1.2]], damage: 34, knock: 1.5, lift: 12 } }],
    E2: [0.34, 0.12, 0.5, 66, 2.7, 60, 0, -10, 0.6, 0.19, { ...BIG, squash: 0.55, opens: 'dazed', daze: 2.2, combo: 'axe-stump' }],
    H1: [0.32, 0.12, 0.42, 52, 2.8, 90, 4, 0, 1, 0.15, { ...BIG, next: { heavy: 'H2', light: 'B1', heavyLate: 'H3' } }],
    H2: [0.34, 0.12, 0.52, 76, 2.9, 80, 6, 0, 1.2, 0.2, { ...BIG, squash: 0.4, opens: 'dazed', daze: 1.4, combo: 'axe-splitting-headache' }],
    H3: [0.44, 0.14, 0.64, 125, 3, 80, 14, 6, 1.6, 0.3, { ...BIG, opens: 'launched', combo: 'axe-slow-burn' }],
    B1: [0.14, 0.1, 0.34, 20, 2, 80, 12, 1, 1.8, 0.09, { opens: 'flung', combo: 'axe-shoulder-check' }],
    CO: [0.14, 0.14, 0.4, 26, 3, 360, 0, 0, 0.8, 0.14, { ...BIG, hits: 2, opens: 'dazed', daze: 1.8, combo: 'axe-counter', next: { light: 'L3', heavy: 'E2' } }],
    LA: [0.26, 0.1, 0.36, 30, 2.7, 70, 0, 11, 0.6, 0.13, { opens: 'launched', next: { light: 'A1' } }],
    A1: [0.17, 0.1, 0.24, 26, 2.7, 110, 0, 3, 0.6, 0.09, { next: { light: 'A2', heavy: 'AS' } }],
    A2: [0.18, 0.1, 0.28, 28, 2.7, 110, 1, 3, 0.6, 0.1, { next: { heavy: 'AS' } }],
    AS: [0.24, 0.14, 0.42, 68, 2.8, 120, 0, -22, 0, 0.2, { ...BIG, opens: 'dazed', daze: 1.4 }],
    SW: [0.16, 0.1, 0.3, 34, 2.8, 100, 5, 0, 1, 0.12, { next: { light: 'L2', heavy: 'E1' } }]
  })
};
