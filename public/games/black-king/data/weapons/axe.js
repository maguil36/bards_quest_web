// Axe: slow, strong and solid, ONE enemy. Few inputs, big hits; waiting makes the last chop bigger. Fields: build.js.
import { makeMoves } from './build.js';
const BIG = { breaksBlock: true };
export const axe = {
  id: 'axe', name: 'Axe', cancel: 0.2, beat: 0.34,
  start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW' },
  moves: makeMoves('axe', {
    L1: [0.32, 0.12, 0.5, 22, 2.7, 90, 3, 0, 0.9, 0.1, { next: { light: 'L2', heavy: 'E1' } }],
    L2: [0.34, 0.12, 0.54, 24, 2.7, 90, 3, 0, 0.9, 0.1, { next: { light: 'L3', heavy: 'E2' } }],
    L3: [0.42, 0.14, 0.7, 40, 2.9, 90, 13, 4, 1.2, 0.17, { opens: 'flung', combo: 'axe-lumberjack' }],
    E1: [0.42, 0.12, 0.62, 38, 2.8, 70, 1, 0, 0.8, 0.16, { ...BIG, opens: 'dazed', daze: 1.6, combo: 'axe-timber' }],
    E2: [0.46, 0.14, 0.7, 46, 2.7, 60, 0, -10, 0.6, 0.19, { ...BIG, opens: 'dazed', daze: 2.2, combo: 'axe-stump' }],
    H1: [0.46, 0.14, 0.62, 36, 2.8, 90, 4, 0, 1, 0.15, { ...BIG, next: { heavy: 'H2', light: 'B1', heavyLate: 'H3' } }],
    H2: [0.48, 0.14, 0.76, 52, 2.9, 80, 6, 0, 1.2, 0.2, { ...BIG, opens: 'dazed', daze: 1.4, combo: 'axe-splitting-headache' }],
    H3: [0.6, 0.14, 0.9, 85, 3, 80, 14, 6, 1.6, 0.3, { ...BIG, opens: 'launched', combo: 'axe-slow-burn' }],
    B1: [0.2, 0.1, 0.46, 14, 2, 80, 12, 1, 1.8, 0.09, { opens: 'flung', combo: 'axe-shoulder-check' }],
    LA: [0.36, 0.12, 0.5, 22, 2.7, 70, 0, 11, 0.6, 0.13, { opens: 'launched', next: { light: 'A1' } }],
    A1: [0.24, 0.12, 0.34, 18, 2.7, 110, 0, 3, 0.6, 0.09, { next: { light: 'A2', heavy: 'AS' } }],
    A2: [0.26, 0.12, 0.38, 20, 2.7, 110, 1, 3, 0.6, 0.1, { next: { heavy: 'AS' } }],
    AS: [0.32, 0.16, 0.6, 48, 2.8, 120, 0, -22, 0, 0.2, { ...BIG, opens: 'dazed', daze: 1.4 }],
    SW: [0.24, 0.12, 0.44, 24, 2.8, 100, 5, 0, 1, 0.12, { next: { light: 'L2', heavy: 'E1' } }]
  })
};
