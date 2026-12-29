// Hand: what is left when her weapon is empty, or stuck in someone (sim/hands.js). The weakest of all, on ONE enemy at arm's
// length: quick, no launcher of its own (only Uppercut lifts, on the beat, and who she lifts drops sooner: `float`), and the
// worst guard. Fields: build.js.
import { makeMoves } from './build.js';
export const hand = {
  id: 'hand', name: 'Bare Hands', power: 0.5, cancel: 0.04, beat: 0.16, shield: 0, float: 0.5, near: 0.55, guard: { window: 0.08, cost: 0.6 },
  start: { light: 'L1', heavy: 'H1', airLight: 'A1', airHeavy: 'AS', swap: null, sprint: 'FL', sprintHeavy: 'X1', airDash: 'AD', rise: 'RS', driftHeavy: 'Z1', nail: 'N1' },
  moves: makeMoves('hand', {
    L1: [0.09, 0.07, 0.26, 6, 1.6, 80, 0.4, 0, 1, 0.02, { next: { light: 'L2', heavy: 'G1' } }],
    L2: [0.09, 0.07, 0.28, 7, 1.6, 80, 0.4, 0, 0.9, 0.025, { next: { light: 'L3', heavy: 'K1' } }],
    L3: [0.12, 0.08, 0.36, 11, 1.7, 90, 3, 0, 0.9, 0.05, { combo: 'hand-one-two', next: { heavyLate: 'U1' } }],
    K1: [0.3, 0.1, 0.52, 28, 1.8, 90, 13, 3, 1.4, 0.13, { opens: 'flung', combo: 'hand-haymaker' }],
    G1: [0.14, 0.1, 0.32, 8, 1.6, 80, 0, 0, 0.8, 0.03, { next: { light: 'G2' } }],
    G2: [0.1, 0.08, 0.3, 8, 1.6, 80, 0.4, 0, 0.8, 0.03, { next: { heavy: 'G3' } }],
    G3: [0.22, 0.12, 0.46, 16, 1.8, 90, 1, 0, 0.8, 0.08, { shield: 'take', opens: 'pulled', combo: 'hand-give-me-that' }],
    H1: [0.17, 0.1, 0.36, 12, 1.7, 80, 1.5, 0, 1.1, 0.05, { next: { heavy: 'H2', heavyLate: 'J1' } }],
    H2: [0.18, 0.1, 0.42, 15, 1.5, 70, 0.6, 0, 1, 0.1, { near: 0.3, opens: 'dazed', daze: 1.2, combo: 'hand-headbutt', next: { heavy: 'H3' } }],
    H3: [0.22, 0.1, 0.5, 22, 1.9, 80, 15, 3, 1, 0.11, { opens: 'flung', combo: 'hand-boot' }],
    J1: [0.26, 0.3, 0.44, 3, 1.8, 90, 0, 0, 0.8, 0.04, { paced: true, opens: 'flung', combo: 'hand-judo',   // over her shoulder, to where her back was
      carry: { clip: 'pawn_hung', path: [[0, 0, 1.2, 0.2], [0.45, 0, 0.3, 1.35], [0.75, 0, -0.7, 1.3], [1, 0, -1.3, 0.8]], damage: 15, knock: -13, lift: 4 } }],
    U1: [0.16, 0.1, 0.46, 14, 1.6, 70, 0, 9.5, 0.6, 0.09, { opens: 'launched', combo: 'hand-uppercut', next: { light: 'A1' } }],
    A1: [0.1, 0.08, 0.26, 6, 1.7, 120, 0, 2.2, 0.8, 0.02, { next: { light: 'A2', heavy: 'AS' } }],
    A2: [0.1, 0.08, 0.28, 7, 1.7, 120, 0, 2.2, 0.8, 0.025, { next: { light: 'A3', heavy: 'AS' } }],
    A3: [0.16, 0.12, 0.38, 14, 1.8, 120, 6, -9, 0.6, 0.07, { opens: 'flung', combo: 'hand-hang-on' }],
    RS: [0.08, 0.14, 0.24, 6, 1.9, 360, 0, 9.5, 0.4, 0.04, { rise: true, hop: [0, 9.5], next: { light: 'A1', heavy: 'AS' } }],
    AS: [0.22, 0.14, 0.46, 24, 1.9, 140, 0, -20, 0, 0.12, { near: 0.2, squash: 0.8, combo: 'hand-elbow-drop', next: { light: 'L2' } }],
    AD: [0.2, 0.1, 0.32, 16, 1.7, 120, 2, 3, 5.5, 0.07, { fly: true, near: 0.25, combo: 'hand-flying-knee', next: { light: 'A2', heavy: 'AS' } }],
    FL: [0.18, 0.18, 0.42, 14, 1.9, 120, 3, 4.5, 6, 0.06, { opens: 'flung', combo: 'hand-slide-tackle', next: { light: 'L2', heavy: 'H2' } }],
    X1: [0.24, 0.12, 0.62, 26, 2, 80, 17, 4, 5, 0.13, { opens: 'flung', combo: 'hand-drop-kick' }],
    Z1: [0.16, 0.1, 0.36, 12, 2, 360, 18, 0, 0, 0.06, { hop: [13, 0], opens: 'flung', combo: 'hand-shove-off' }],
    CO: [0.12, 0.42, 0.4, 9, 2.4, 360, 0.5, 0, 0.8, 0.05, { hits: 3, paced: true, opens: 'dazed', combo: 'hand-counter', next: { light: 'L3', heavy: 'H2' } }],
    N1: [0.28, 0.1, 0.4, 18, 2, 90, 1, 0, 1, 0.12, { nail: true, combo: 'axe-nail-it', next: { light: 'L2', heavy: 'H2' } }]
  })
};
