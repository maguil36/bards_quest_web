// Whip: control of ONE enemy. A rhythm weapon: lashes pressed late, on the beat, hit harder and harder. Fields: build.js.
import { makeMoves } from './build.js';
export const whip = {
  id: 'whip', name: 'Whip', cancel: 0.05, beat: 0.16,
  start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW' },
  moves: makeMoves('whip', {
    L1: [0.16, 0.1, 0.38, 8, 5, 70, 1, 0, 0.4, 0.03, { next: { light: 'L2', heavy: 'P1', lightLate: 'B1' } }],
    L2: [0.14, 0.1, 0.36, 8, 5, 70, 1, 0, 0.4, 0.03, { next: { light: 'L3', heavy: 'T1' } }],
    L3: [0.16, 0.12, 0.36, 10, 5, 70, 1, 0, 0.3, 0.04, { next: { light: 'L4', heavy: 'T1' } }],
    L4: [0.28, 0.1, 0.5, 20, 6, 50, 11, 3, 0.5, 0.09, { opens: 'flung', combo: 'whip-four-count' }],
    B1: [0.2, 0.1, 0.42, 16, 5.5, 60, 1, 0, 0.3, 0.06, { next: { lightLate: 'B2', heavy: 'P1' } }],
    B2: [0.24, 0.1, 0.5, 34, 6.5, 50, 9, 6, 0.3, 0.13, { opens: 'launched', combo: 'whip-metronome' }],
    P1: [0.22, 0.1, 0.42, 8, 7, 45, 0, 0, 0, 0.06, { grab: 'pull', opens: 'pulled', combo: 'whip-come-here', next: { light: 'K1', heavy: 'H2' } }],
    T1: [0.26, 0.12, 0.46, 14, 5, 60, 0, 0, 0, 0.07, { opens: 'dazed', daze: 1.8, combo: 'whip-hogtie', next: { heavy: 'H2' } }],
    H1: [0.26, 0.12, 0.42, 10, 8, 30, 0, 0, 0, 0.06, { grab: 'pull', opens: 'pulled', next: { light: 'K1', heavy: 'H2' } }],
    H2: [0.32, 0.12, 0.5, 18, 4, 90, 12, 8, 0, 0.08, { opens: 'launched', next: { heavy: 'H3' } }],
    H3: [0.3, 0.14, 0.6, 30, 6, 90, 0, -20, 0, 0.14, { opens: 'dazed', daze: 1.2, combo: 'whip-yo-yo' }],
    K1: [0.14, 0.1, 0.4, 16, 2.4, 80, 14, 3, 0.4, 0.09, { opens: 'flung', combo: 'whip-discard' }],
    LA: [0.22, 0.1, 0.38, 10, 5, 50, 0, 10, 0, 0.06, { opens: 'launched', next: { light: 'A1' } }],
    A1: [0.12, 0.1, 0.28, 8, 5, 90, 0, 3, 0.4, 0.04, { next: { light: 'A2', heavy: 'AS' } }],
    A2: [0.12, 0.12, 0.3, 10, 5, 90, 0, 3, 0.4, 0.04, { next: { light: 'A1', heavy: 'AS' } }],
    AS: [0.2, 0.16, 0.42, 20, 6, 90, 0, -20, 0, 0.1, { opens: 'dazed', daze: 1 }],
    SW: [0.1, 0.12, 0.3, 10, 6, 90, 1, 0, 0.3, 0.05, { next: { light: 'L2', heavy: 'P1' } }]
  })
};
