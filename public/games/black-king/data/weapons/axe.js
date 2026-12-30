// Axe, the feller: ONE enemy, the bigger the better. It hits hardest of all and takes her nowhere. Every string leaves a wound
// (sim/feller.js): light ones the legs, light into heavy the arms, heavy ones the armour. All three: down it goes. Four of
// them stun as well (daze): Stump, Shoulder Check, Splitting Headache and Deadfall; every other weapon has one that does. Every blow
// splits a shield (shield: 'split'). Kills, fellings and splits carry the swing on: the clean cut (feller.js). Hold heavy to throw
// it (X3): it stays where it hits, and she has her hands until she pulls it out (throwAxe.js). Fields: build.js.
import { makeMoves } from './build.js';
export const axe = {
  id: 'axe', name: 'Axe', power: 1.5, cancel: 0.1, beat: 0.26, vsBig: 1.35, shield: 'split', chargeWalk: 0.5, guard: { window: 0.18, cost: 0.3 },
  lunge: 0.5,   // share of a lunge she covers with it: it is heavy
  start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW', sprint: 'FL', sprintHeavy: 'X4', airDash: 'AD', rise: 'RS' },
  moves: makeMoves('axe', {
    L1: [0.22, 0.1, 0.34, 30, 2.7, 90, 3, 0, 0.9, 0.1, { next: { light: 'L2', heavy: 'E1' } }],
    L2: [0.23, 0.1, 0.36, 34, 2.7, 90, 3, 0, 0.9, 0.1, { next: { light: 'L3', heavy: 'E2' } }],
    L3: [0.3, 0.12, 0.5, 58, 2.9, 90, 13, 4, 1.2, 0.17, { wound: 'legs', opens: 'flung', combo: 'axe-lumberjack', next: { heavy: 'X1' } }],
    E1: [0.3, 0.1, 0.42, 54, 2.8, 70, 1, 0, 0.8, 0.16, { wound: 'arms', opens: 'dazed', combo: 'axe-timber', next: { heavy: 'E3' } }],
    E3: [0.2, 0.8, 0.5, 18, 2.8, 360, 0, 0, 0.6, 0.05, { wound: 'arms', hits: 4, paced: true, opens: 'launched', combo: 'axe-grindstone', next: { light: 'A1' },
      carry: { path: [[0, 0, 1.6, 0.5], [0.17, 147, 1.75, 0.65], [0.83, 897, 1.75, 1], [1, 1075, 1.6, 1.2]], damage: 34, knock: 1.5, lift: 12 } }],
    E2: [0.34, 0.12, 0.5, 66, 2.7, 60, 0, -10, 0.6, 0.19, { wound: 'arms', squash: 0.55, opens: 'dazed', daze: 2.2, combo: 'axe-stump' }],
    H1: [0.32, 0.12, 0.42, 52, 2.8, 90, 4, 0, 1, 0.15, { hold: 'X3', next: { heavy: 'H2', light: 'B1', heavyLate: 'H3' } }],
    H2: [0.34, 0.12, 0.52, 76, 2.9, 80, 6, 0, 1.2, 0.2, { wound: 'armor', squash: 0.4, opens: 'dazed', daze: 1.6, combo: 'axe-splitting-headache', next: { light: 'X2' } }],
    H3: [0.44, 0.14, 0.64, 125, 3, 80, 14, 6, 1.6, 0.3, { wound: 'armor', opens: 'launched', combo: 'axe-slow-burn' }],
    B1: [0.14, 0.1, 0.34, 20, 2, 80, 12, 1, 1.8, 0.09, { opens: 'dazed', daze: 1.2, combo: 'axe-shoulder-check' }],
    CO: [0.14, 0.14, 0.4, 26, 3, 360, 0, 0, 0.8, 0.14, { wound: 'legs', hits: 2, opens: 'dazed', combo: 'axe-counter', next: { light: 'L3', heavy: 'E2' } }],
    LA: [0.26, 0.1, 0.36, 30, 2.7, 70, 0, 11, 0.6, 0.13, { opens: 'launched', next: { light: 'A1' } }],
    A1: [0.17, 0.1, 0.24, 26, 2.7, 110, 0, 3, 0.6, 0.09, { next: { light: 'A2', heavy: 'AS' } }],
    A2: [0.18, 0.1, 0.28, 28, 2.7, 110, 1, 3, 0.6, 0.1, { next: { light: 'A3', heavy: 'AS' } }],
    A3: [0.24, 0.12, 0.38, 50, 2.8, 110, 8, -14, 0.5, 0.17, { wound: 'arms', squash: 0.4, opens: 'flung', combo: 'axe-woodpecker' }],
    RS: [0.1, 0.14, 0.26, 22, 2.8, 360, 0, 10.5, 0.4, 0.09, { rise: true, hop: [0, 10.5], next: { light: 'A1', heavy: 'AS' } }],
    AD: [0.28, 0.12, 0.34, 44, 2.7, 110, 2, 3, 6, 0.13, { wound: 'legs', fly: true, combo: 'axe-swing-shift', next: { light: 'A2', heavy: 'AS' } }],
    FL: [0.32, 0.14, 0.44, 60, 2.9, 100, 8, 3, 5.5, 0.17, { wound: 'legs', combo: 'axe-running-saw', next: { light: 'L2', heavy: 'H2' } }],
    AS: [0.24, 0.14, 0.42, 68, 2.8, 120, 0, -22, 0, 0.2, { wound: 'armor', opens: 'dazed', daze: 1.4, combo: 'axe-deadfall', next: { light: 'L2' } }],
    X1: [0.36, 0.14, 0.56, 88, 3, 100, 0, -14, 4.6, 0.24, { wound: 'arms', quake: 3.4, squash: 0.5, opens: 'dazed', combo: 'axe-clear-cut' }],
    X2: [0.26, 0.1, 0.46, 62, 2.9, 110, 26, 6, 1, 0.24, { wound: 'armor', grab: 'throw', bowl: 24, opens: 'flung', combo: 'axe-home-run' }],
    X3: [0.16, 0.06, 0.5, 60, 18, 60, 2, 0, 0, 0.14, { wound: 'legs', charge: { min: 0, full: 0.8, mult: 1.5 }, throw: true, combo: 'axe-me-anything' }],
    X4: [0.2, 0.2, 0.4, 36, 2.6, 160, 0, 6, 7, 0.12, { wound: 'legs', opens: 'launched', combo: 'axe-undercut', next: { light: 'L2', heavy: 'H2' } }],
    X5: [0.12, 0.1, 0.46, 80, 3, 120, 4, 5, 0.4, 0.26, { wound: 'armor', opens: 'launched', combo: 'axe-give-it-back', next: { light: 'L2', heavy: 'H2' } }],
    SW: [0.16, 0.1, 0.3, 34, 2.8, 100, 5, 0, 1, 0.12, { next: { light: 'L2', heavy: 'E1' } }]
  })
};
