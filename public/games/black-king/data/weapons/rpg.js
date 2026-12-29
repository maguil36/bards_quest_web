// RPG: loud and wild. Hold light to aim, release to fire; rockets veer off in random directions. The blast hurts ONE enemy
// (the nearest), throws everyone near it far, and leaves the living confused. Six rockets (data/ranged.js AMMO).
// Out of rockets she swings the tube. Heavy swings the tube. Shot fields: bow.js. Move fields: build.js.
import { makeMoves } from './build.js';
const rocket = (o = {}) => ({ type: 'rocket', speed: 24, damage: 25, spread: 7, blast: { radius: 4, damage: 60 }, gravity: 0, pierce: false, count: 1, headMult: 1, life: 6, drift: 26, recoil: 9, ...o });
const aim = (min, full) => ({ min, full, mult: 1, aim: true });
const fire = (rec, charge, shot, extras = {}) => [0.05, 0.06, rec, 0, 0, 360, 0, 0, 0, 0.06, { charge, shot, ...extras }];
export const rpg = {
  id: 'rpg', name: 'RPG', power: 1.2, rage: false, ranged: true, cancel: 0.12, beat: 0.3, chargeWalk: 0.4, shield: 1,
  start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW', sprint: 'FL', airDash: 'AD' },
  moves: makeMoves('rpg', {
    L1: fire(1, aim(0.4, 0.8), rocket(), { combo: 'rpg-return-postage', next: {} }),
    H1: [0.26, 0.12, 0.44, 14, 2.4, 100, 4, 0, 0.7, 0.08, { next: { heavy: 'H2', light: 'P1', heavyLate: 'B1' } }],
    B1: [0.36, 0.1, 0.62, 4, 2.6, 100, 0, 0, 0.8, 0.04, { hop: [19, 5], opens: 'dazed', daze: 1.5, fuse: { time: 1.15, radius: 4, damage: 95 }, combo: 'rpg-hold-this' }],
    H2: [0.28, 0.12, 0.46, 16, 2.4, 100, 2, 0, 0.7, 0.09, { opens: 'dazed', daze: 1.4, combo: 'rpg-tube-time', next: { heavy: 'H3', light: 'P1' } }],
    H3: [0.38, 0.14, 0.7, 30, 2.6, 100, 18, 5, 1, 0.16, { opens: 'flung', combo: 'rpg-batter-up' }],
    P1: fire(1, aim(0.3, 0.6), rocket({ spread: 0, drift: 0, damage: 40, recoil: 15 }), { opens: 'launched', combo: 'rpg-danger-close' }),
    CO: [0.16, 0.1, 0.5, 30, 3.2, 360, 10, 12, 0.8, 0.2, { opens: 'launched', combo: 'rpg-counter', next: { light: 'P1' } }],
    LA: [0.28, 0.1, 0.5, 20, 3, 360, 0, 11, 0, 0.12, { hop: [0, 15], opens: 'launched', combo: 'rpg-rocket-jump', next: { light: 'A1' } }],
    A1: fire(0.8, aim(0.3, 0.6), rocket({ recoil: 11 }), { next: { heavy: 'AS' } }),
    AD: [0.26, 0.12, 0.44, 26, 2.6, 120, 8, 4, 6, 0.12, { fly: true, combo: 'rpg-broomstick', next: { heavy: 'AS', light: 'A1' } }],
    FL: [0.28, 0.12, 0.5, 28, 2.5, 100, 12, 5, 5.5, 0.13, { opens: 'flung', combo: 'rpg-battering-ram', next: { heavy: 'H2', light: 'P1' } }],
    AS: [0.26, 0.16, 0.6, 34, 2.6, 120, 2, -20, 0, 0.16, { opens: 'dazed', daze: 1 }],
    SW: [0.18, 0.12, 0.4, 14, 2.6, 120, 8, 0, 0.6, 0.08, { next: { heavy: 'H2', light: 'P1' } }]
  })
};
