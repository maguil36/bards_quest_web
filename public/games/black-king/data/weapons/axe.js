// Axe, the feller: ONE enemy, the bigger the better. Its big chops cut a notch (`notch`), and the third notch fells: a rook or a
// bishop comes down and lies open (sim/feller.js). Small enemies cannot stop her swing (`armour`). Every blow splits a shield
// (shield: 'split'). Its kills, fellings and splits carry the swing on: the clean cut (feller.js). Four moves (X1 to X4) are
// the ones that quake, throw, toss and undercut. Few inputs and the biggest hits; waiting makes the last chop bigger. Fields: build.js.
import { makeMoves } from './build.js';
export const axe = {
  id: 'axe', name: 'Axe', power: 1.2, cancel: 0.1, beat: 0.26, vsBig: 1.35, armour: 0.5, shield: 'split',   // armour: share of a small enemy's blow she takes in a swing that goes on
  lunge: 0.85,   // share of a lunge she covers with it: it is heavy
  start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW', sprint: 'FL', sprintHeavy: 'X4', airDash: 'AD', rise: 'RS' },
  moves: makeMoves('axe', {
    L1: [0.22, 0.1, 0.34, 30, 2.7, 90, 3, 0, 0.9, 0.1, { next: { light: 'L2', heavy: 'E1' } }],
    L2: [0.23, 0.1, 0.36, 34, 2.7, 90, 3, 0, 0.9, 0.1, { next: { light: 'L3', heavy: 'E2' } }],
    L3: [0.3, 0.12, 0.5, 58, 2.9, 90, 13, 4, 1.2, 0.17, { notch: 1, opens: 'flung', combo: 'axe-lumberjack', next: { heavy: 'X1' } }],
    E1: [0.3, 0.1, 0.42, 54, 2.8, 70, 1, 0, 0.8, 0.16, { notch: 1, opens: 'dazed', daze: 1.6, combo: 'axe-timber', next: { heavy: 'E3' } }],
    E3: [0.2, 0.8, 0.5, 18, 2.8, 360, 0, 0, 0.6, 0.05, { hits: 4, paced: true, opens: 'launched', combo: 'axe-grindstone', next: { light: 'A1' },
      carry: { path: [[0, 0, 1.6, 0.5], [0.17, 147, 1.75, 0.65], [0.83, 897, 1.75, 1], [1, 1075, 1.6, 1.2]], damage: 34, knock: 1.5, lift: 12 } }],
    E2: [0.34, 0.12, 0.5, 66, 2.7, 60, 0, -10, 0.6, 0.19, { notch: 1, squash: 0.55, opens: 'dazed', daze: 2.2, combo: 'axe-stump' }],
    H1: [0.32, 0.12, 0.42, 52, 2.8, 90, 4, 0, 1, 0.15, { notch: 1, next: { heavy: 'H2', light: 'B1', heavyLate: 'H3' } }],
    H2: [0.34, 0.12, 0.52, 76, 2.9, 80, 6, 0, 1.2, 0.2, { notch: 1, squash: 0.4, opens: 'dazed', daze: 1.4, combo: 'axe-splitting-headache', next: { light: 'X2' } }],
    H3: [0.44, 0.14, 0.64, 125, 3, 80, 14, 6, 1.6, 0.3, { notch: 2, opens: 'launched', combo: 'axe-slow-burn' }],
    B1: [0.14, 0.1, 0.34, 20, 2, 80, 12, 1, 1.8, 0.09, { opens: 'flung', combo: 'axe-shoulder-check', next: { heavy: 'X3' } }],
    CO: [0.14, 0.14, 0.4, 26, 3, 360, 0, 0, 0.8, 0.14, { hits: 2, notch: 1, opens: 'dazed', daze: 1.8, combo: 'axe-counter', next: { light: 'L3', heavy: 'E2' } }],
    LA: [0.26, 0.1, 0.36, 30, 2.7, 70, 0, 11, 0.6, 0.13, { opens: 'launched', next: { light: 'A1' } }],
    A1: [0.17, 0.1, 0.24, 26, 2.7, 110, 0, 3, 0.6, 0.09, { next: { light: 'A2', heavy: 'AS' } }],
    A2: [0.18, 0.1, 0.28, 28, 2.7, 110, 1, 3, 0.6, 0.1, { next: { light: 'A3', heavy: 'AS' } }],
    A3: [0.24, 0.12, 0.38, 50, 2.8, 110, 8, -14, 0.5, 0.17, { notch: 1, squash: 0.4, opens: 'flung', combo: 'axe-woodpecker' }],
    RS: [0.1, 0.14, 0.26, 22, 2.8, 360, 0, 10.5, 0.4, 0.09, { rise: true, hop: [0, 10.5], next: { light: 'A1', heavy: 'AS' } }],
    AD: [0.28, 0.12, 0.34, 44, 2.7, 110, 2, 3, 6, 0.13, { fly: true, combo: 'axe-swing-shift', next: { light: 'A2', heavy: 'AS' } }],
    FL: [0.32, 0.14, 0.44, 60, 2.9, 100, 8, 3, 5.5, 0.17, { notch: 1, combo: 'axe-running-saw', next: { light: 'L2', heavy: 'H2' } }],
    AS: [0.24, 0.14, 0.42, 68, 2.8, 120, 0, -22, 0, 0.2, { notch: 1, opens: 'dazed', daze: 1.4 }],
    X1: [0.36, 0.14, 0.56, 88, 3, 100, 0, -14, 4.6, 0.24, { notch: 1, quake: 3.4, squash: 0.5, opens: 'dazed', daze: 1.6, combo: 'axe-clear-cut' }],
    X2: [0.26, 0.1, 0.46, 62, 2.9, 110, 26, 6, 1, 0.24, { grab: 'throw', bowl: 24, opens: 'flung', combo: 'axe-home-run' }],
    X3: [0.24, 0.6, 0.3, 44, 12, 40, 3, 2, 0, 0.08, { notch: 1, targets: 3, paced: true, toss: { radius: 0.55, back: 22 }, combo: 'axe-hatchet-job' }],
    X4: [0.2, 0.2, 0.4, 36, 2.6, 160, 0, 6, 7, 0.12, { notch: 1, opens: 'launched', combo: 'axe-undercut', next: { light: 'L2', heavy: 'H2' } }],
    SW: [0.16, 0.1, 0.3, 34, 2.8, 100, 5, 0, 1, 0.12, { next: { light: 'L2', heavy: 'E1' } }]
  })
};
