// Whip: control of ONE enemy: pull it, take its weapon, drag it about, and in zero gravity use it to throw herself around.
// It breaks them early, while they still have a good share of their health (`breaksAt`), and her Abuse reaches further with it.
// A rhythm weapon too: lashes pressed late, on the beat, hit harder and harder. Fields: build.js.
import { makeMoves } from './build.js';
export const whip = {
  id: 'whip', name: 'Whip', power: 1, cancel: 0.05, beat: 0.16, shield: 0, guard: { window: 0.16, cost: 0.35 },
  // breaksAt: share of health at which a small or a big enemy is broken by it. abuseRange: m.
  breaksAt: { small: 0.45, big: 0.3 }, abuseRange: 7,
  start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW', driftHeavy: 'Z1', tow: 'G2', driftTow: 'Z2', sprint: 'FL', airDash: 'AD', rise: 'RS' },
  moves: makeMoves('whip', {
    L1: [0.16, 0.1, 0.38, 8, 5, 70, 1, 0, 0.4, 0.03, { next: { light: 'L2', heavy: 'P1', lightLate: 'B1' } }],
    L2: [0.14, 0.1, 0.36, 8, 5, 70, 1, 0, 0.4, 0.03, { next: { light: 'L3', heavy: 'T1' } }],
    L3: [0.16, 0.12, 0.36, 10, 5, 70, 1, 0, 0.3, 0.04, { next: { light: 'L4', heavy: 'D1' } }],
    L4: [0.28, 0.1, 0.5, 20, 6, 50, 11, 3, 0.5, 0.09, { opens: 'flung', combo: 'whip-four-count' }],
    B1: [0.2, 0.1, 0.42, 16, 5.5, 60, 1, 0, 0.3, 0.06, { next: { lightLate: 'B2', heavy: 'P1' } }],
    B2: [0.24, 0.1, 0.5, 34, 6.5, 50, 9, 6, 0.3, 0.13, { opens: 'launched', combo: 'whip-metronome' }],
    P1: [0.22, 0.1, 0.42, 8, 7, 45, 0, 0, 0, 0.06, { shield: 'take', grab: 'pull', opens: 'pulled', combo: 'whip-come-here', next: { light: 'K1', heavy: 'H2' } }],
    T1: [0.26, 0.12, 0.46, 14, 5, 60, 0, 0, 0, 0.07, { shield: 'take', opens: 'dazed', daze: 1.8, combo: 'whip-hogtie', next: { heavy: 'G1', light: 'W1' } }],
    W1: [0.24, 1, 0.5, 8, 6, 360, 0, 0, 0, 0.05, { hits: 2, paced: true, opens: 'dazed', combo: 'whip-carousel', next: { light: 'L2', heavy: 'P1' },
      carry: { path: [[0, 0, 3, 0.3], [0.12, 40, 3, 0.6], [0.5, 380, 2.8, 0.7], [0.86, 660, 2.8, 2.4], [1, 720, 3, 0.1]], damage: 26, knock: 0, lift: 3 } }],
    D1: [0.26, 0.1, 0.5, 10, 6, 70, 0, 0, 0, 0.08, { disarm: true, shield: 'take', combo: 'whip-sticky-fingers', next: { light: 'L1' } }],
    G1: [0.18, 0.1, 0.3, 6, 6, 120, 0, 0, 0, 0.05, { shield: 'take', tow: 2.8, combo: 'whip-road-rash', next: { light: 'G2', heavy: 'G2' } }],
    G2: [0.42, 0.1, 0.4, 16, 0, 360, 0, 0, 0, 0.08, { sling: 24, opens: 'flung', combo: 'whip-fetch' }],
    H1: [0.26, 0.12, 0.42, 10, 8, 30, 0, 0, 0, 0.06, { grab: 'pull', opens: 'pulled', next: { light: 'K1', heavy: 'H2' } }],
    H2: [0.32, 0.12, 0.5, 18, 4, 90, 3, 9, 0, 0.08, { opens: 'launched', next: { heavy: 'H3', light: 'RS' } }],
    H3: [0.3, 0.14, 0.6, 30, 6, 90, 0, -20, 0, 0.14, { opens: 'dazed', combo: 'whip-yo-yo' }],
    K1: [0.14, 0.1, 0.4, 16, 2.4, 80, 14, 3, 0.4, 0.09, { opens: 'flung', combo: 'whip-discard' }],
    CO: [0.1, 0.1, 0.4, 24, 4.4, 360, 3, 0, 0.3, 0.16, { opens: 'dazed', combo: 'whip-counter', next: { light: 'L2', heavy: 'P1' } }],
    LA: [0.22, 0.1, 0.38, 10, 5, 50, 0, 10, 0, 0.06, { opens: 'launched', next: { light: 'A1' } }],
    A1: [0.12, 0.1, 0.28, 8, 5, 90, 0, 3, 0.4, 0.04, { next: { light: 'A2', heavy: 'AS', heavyDrift: 'D2' } }],
    A2: [0.12, 0.12, 0.3, 10, 5, 90, 0, 3, 0.4, 0.04, { next: { light: 'A3', heavy: 'AS' } }],
    A3: [0.16, 0.12, 0.34, 14, 5, 90, 0, 7, 0.4, 0.07, { opens: 'launched', combo: 'whip-skip-rope', next: { light: 'A1', heavy: 'AS' } }],
    RS: [0.07, 0.14, 0.24, 8, 4, 360, 0, 10, 0.3, 0.05, { rise: true, hop: [0, 10], next: { light: 'A1', heavy: 'AS' } }],
    AD: [0.24, 0.1, 0.3, 16, 2.6, 140, 1, 3, 6, 0.08, { fly: true, near: 0.6, combo: 'whip-zip-line', next: { light: 'A2', heavy: 'AS' } }],
    FL: [0.24, 0.12, 0.36, 18, 2.8, 120, 6, 3, 5, 0.09, { near: 0.95, combo: 'whip-running-late', next: { light: 'L2', heavy: 'P1' } }],
    AS: [0.2, 0.16, 0.42, 20, 6, 90, 0, -20, 0, 0.1, { opens: 'dazed', combo: 'whip-whiplash', next: { light: 'L2' } }],
    D2: [0.2, 0.1, 0.4, 10, 6, 90, 0, 0, 0, 0.08, { disarm: true, shield: 'take', hop: [8, 0], combo: 'whip-pickpocket' }],
    Z1: [0.14, 0.1, 0.28, 6, 0, 360, 0, 0, 0, 0.05, { shield: 'take', hook: true, tow: 2.4, combo: 'whip-grapple', next: { light: 'Z2', heavy: 'Z2' } }],
    Z2: [0.36, 0.1, 0.34, 18, 0, 360, 0, 0, 0, 0.08, { sling: 26, opens: 'flung', combo: 'whip-slingshot' }],
    SW: [0.1, 0.12, 0.3, 10, 6, 90, 1, 0, 0.3, 0.05, { next: { light: 'L2', heavy: 'P1' } }]
  })
};
