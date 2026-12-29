// Dual knife: the fastest weapon and the longest strings, on ONE enemy at arm's length. Fields: build.js.
import { makeMoves } from './build.js';
export const dualKnife = {
  id: 'dualKnife', name: 'Dual Knife', power: 1, cancel: 0, beat: 0.12, shield: 0, guard: { window: 0.18, cost: 0.3 },
  start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW', sprint: 'FL', sprintHeavy: 'S1', airDash: 'AD', rise: 'RS', driftHeavy: 'Y1' },
  moves: makeMoves('dualKnife', {
    L1: [0.06, 0.07, 0.24, 6, 1.7, 90, 0.2, 0, 1.4, 0.015, { next: { light: 'L2', heavy: 'X1' } }],
    L2: [0.05, 0.07, 0.24, 6, 1.7, 90, 0.2, 0, 0.9, 0.015, { next: { light: 'L3', heavy: 'X2' } }],
    L3: [0.05, 0.07, 0.26, 6, 1.7, 90, 0.2, 0, 0.9, 0.015, { next: { light: 'L4', heavy: 'X2', lightLate: 'Z1' } }],
    L4: [0.05, 0.07, 0.24, 6, 1.7, 90, 0.2, 0, 0.9, 0.015, { next: { light: 'L5', heavy: 'X3' } }],
    L5: [0.05, 0.07, 0.24, 6, 1.7, 90, 0.2, 0, 0.9, 0.015, { next: { light: 'L6', heavy: 'X3' } }],
    L6: [0.12, 0.1, 0.36, 16, 1.9, 90, 5, 0, 1.2, 0.07, { combo: 'dualKnife-paper-cuts' }],
    X1: [0.08, 0.12, 0.28, 7, 1.9, 120, 0.3, 0, 1, 0.03, { hits: 2, next: { light: 'X4', heavy: 'H2' } }],
    X2: [0.14, 0.12, 0.36, 15, 1.9, 120, 0.2, 0, 0, 0.06, { hits: 2, behind: true, opens: 'dazed', combo: 'dualKnife-backstab' }],
    X3: [0.1, 0.42, 0.42, 5, 1.9, 100, 0.2, 0, 0.5, 0.02, { hits: 6, opens: 'dazed', daze: 1.6, combo: 'dualKnife-pincushion', next: { heavy: 'Q1' } }],
    Q1: [0.62, 0.2, 0.5, 9, 5, 360, 11, 3.5, 0, 0.03, { hits: 6, paced: true, opens: 'flung', combo: 'dualKnife-already-dead' }],
    X4: [0.07, 0.14, 0.3, 8, 1.9, 140, 0.3, 0, 0.8, 0.03, { hits: 2, next: { heavy: 'X5' } }],
    X5: [0.09, 0.2, 0.42, 9, 2, 160, 6, 2, 1, 0.06, { hits: 3, shield: 'break', opens: 'flung', combo: 'dualKnife-fan-dance' }],
    Z1: [0.16, 0.1, 0.36, 28, 2.2, 70, 3, 0, 3.4, 0.1, { opens: 'dazed', combo: 'dualKnife-held-breath' }],
    H1: [0.1, 0.12, 0.3, 9, 2, 100, 0.5, 0, 2.6, 0.04, { hits: 2, next: { heavy: 'H2', light: 'L3', heavyLate: 'R1' } }],
    H2: [0.1, 0.12, 0.38, 13, 2, 100, 1, 0, 1.6, 0.07, { hits: 2, combo: 'dualKnife-crossed-out', next: { heavy: 'E1' } }],
    CO: [0.12, 0.1, 0.34, 14, 2.4, 360, 0.3, 0, 0, 0.09, { hits: 2, behind: true, opens: 'dazed', combo: 'dualKnife-counter', next: { light: 'L3', heavy: 'X3' } }],
    LA: [0.09, 0.12, 0.3, 6, 1.9, 90, 0, 9, 0.8, 0.04, { hits: 2, opens: 'launched', next: { light: 'A1' } }],
    A1: [0.06, 0.08, 0.22, 6, 1.9, 140, 0, 2.6, 0.8, 0.02, { next: { light: 'A2', heavy: 'AS' } }],
    A2: [0.06, 0.08, 0.22, 6, 1.9, 140, 0, 2.6, 0.8, 0.02, { next: { light: 'A3', heavy: 'AS' } }],
    A3: [0.08, 0.2, 0.3, 5, 2, 200, 0, 3, 0.6, 0.02, { hits: 3, next: { light: 'A4', heavy: 'AS' } }],
    A4: [0.1, 0.26, 0.34, 6, 2.1, 360, 6, -9, 0.4, 0.03, { hits: 4, opens: 'flung', combo: 'dualKnife-blender' }],
    RS: [0.05, 0.16, 0.2, 4, 2, 360, 0, 10, 0.4, 0.02, { hits: 3, rise: true, hop: [0, 10], next: { light: 'A1', heavy: 'AS' } }],
    AD: [0.18, 0.1, 0.24, 14, 2, 160, 0.5, 3, 7, 0.06, { hits: 2, fly: true, combo: 'dualKnife-swoop', next: { light: 'A2', heavy: 'AS' } }],
    FL: [0.16, 0.12, 0.28, 11, 2, 140, 1, 0, 6.5, 0.05, { hits: 2, combo: 'dualKnife-drive-by', next: { light: 'L3', heavy: 'X2' } }],
    AS: [0.12, 0.14, 0.32, 18, 2, 180, 0, -18, 0, 0.09, { near: 0.6, combo: 'dualKnife-pin-drop', next: { light: 'L2' } }],
    E1: [0.09, 0.12, 0.3, 6, 1.9, 90, 0, 9, 0.8, 0.04, { clip: 'dualKnife_LA', combo: 'dualKnife-elevator', hits: 2, opens: 'launched', next: { light: 'A1' } }],
    R1: [0.26, 0.45, 0.3, 13, 2.2, 120, 0, 0, 2.6, 0.05, { hits: 3, vsBig: 1.7, climb: true, combo: 'dualKnife-tall-order', next: { light: 'A1', heavy: 'AS' } }],
    S1: [0.24, 0.12, 0.34, 17, 2.2, 140, 0.2, 0, 0, 0.07, { hits: 2, behind: true, opens: 'dazed', combo: 'dualKnife-cutting-in-line', next: { light: 'L3', heavy: 'X3' } }],
    Y1: [0.22, 0.8, 0.34, 6, 2.4, 360, 0, 0, 0, 0.02, { hits: 6, paced: true, cling: true, combo: 'dualKnife-hitchhiker', next: { light: 'A2', heavy: 'Y1' } }],
    SW: [0.05, 0.1, 0.24, 7, 1.9, 140, 0.3, 0, 2, 0.03, { hits: 2, next: { light: 'L2', heavy: 'X1' } }]
  })
};
