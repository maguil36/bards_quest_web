// RPG: loud and wild. Hold light to aim, release to fire; rockets veer off in random directions. The blast hurts ONE enemy
// (the nearest), throws everyone near it far, and leaves the living confused. Six rockets (data/ranged.js AMMO), and nothing else:
// heavy is one quick shove with the tube, and without rockets she has her hands (sim/hands.js). Shot fields: bow.js. Move fields: build.js.
import { makeMoves } from './build.js';
const rocket = (o = {}) => ({ type: 'rocket', speed: 24, damage: 25, spread: 7, blast: { radius: 4, damage: 60 }, gravity: 0, pierce: false, count: 1, headMult: 1, life: 6, drift: 26, recoil: 9, ...o });
const aim = (min, full) => ({ min, full, mult: 1, aim: true });
const hold = (min, full) => ({ min, full, mult: 1 });   // from the hip: no aiming
const fire = (rec, charge, shot, extras = {}) => [0.05, 0.06, rec, 0, 0, 360, 0, 0, 0, 0.06, { charge, shot, ...extras }];
const STRAIGHT = { spread: 0, drift: 0 };
export const rpg = {
  id: 'rpg', name: 'RPG', power: 1.2, rage: false, ranged: true, falls: true, cancel: 0.12, beat: 0.3, chargeWalk: 0.4, shield: 1, guard: { window: 0.13, cost: 0.4 },
  start: { light: 'L1', heavy: 'H1', back: 'J1', airLight: 'A1', airHeavy: 'H1', swap: 'SW', sprint: 'FL', sprintHeavy: 'H1', driftLight: 'Z1' },
  moves: makeMoves('rpg', {
    L1: fire(1, { ...aim(0.4, 0.8), bonus: { glint: 0.2, mult: 1, count: 2, combo: 'rpg-double-postage' } }, rocket(), { combo: 'rpg-return-postage', next: {} }),
    H1: [0.14, 0.1, 0.38, 12, 2, 90, 6, 0, 0.6, 0.06, { next: { light: 'P1', lightLate: 'B1' } }],
    B1: [0.2, 0.1, 0.62, 4, 2.6, 100, 0, 0, 0.8, 0.04, { charge: hold(0.2, 0.5), hop: [19, 5], opens: 'dazed', daze: 1.5, fuse: { time: 1.15, radius: 4, damage: 95 }, combo: 'rpg-hold-this' }],
    P1: fire(1, aim(0.3, 0.6), rocket({ ...STRAIGHT, damage: 40, recoil: 15, shield: 'break' }), { opens: 'launched', combo: 'rpg-danger-close' }),
    CO: [0.12, 0.06, 0.6, 0, 0, 360, 0, 0, 0, 0.1, { shot: rocket({ ...STRAIGHT, damage: 40, recoil: 12, shield: 'break' }), opens: 'launched', combo: 'rpg-counter' }],
    J1: fire(0.5, hold(0.2, 0.5), rocket({ ...STRAIGHT, dir: 'down', recoil: 0 }), { hop: [0, 15], opens: 'launched', combo: 'rpg-rocket-jump', next: { light: 'J2' } }),
    J2: fire(0.6, { ...aim(0.2, 0.45), assist: 75 }, rocket({ ...STRAIGHT, recoil: 5 }), { opens: 'launched', combo: 'rpg-fireworks', next: { light: 'A1' } }),
    FL: fire(0.5, { ...hold(0.15, 0.4), slide: 0.5 }, rocket({ ...STRAIGHT, dir: 'back', recoil: 26 }), { opens: 'launched', combo: 'rpg-burnout', next: { light: 'P1', heavy: 'H1' } }),
    A1: fire(0.8, aim(0.3, 0.6), rocket({ recoil: 11 }), { combo: 'rpg-air-raid', next: { heavy: 'H1' } }),
    Z1: fire(0.7, aim(0.25, 0.5), rocket(), { combo: 'rpg-booster-seat', next: { light: 'Z1', heavy: 'H1' } }),
    SW: [0.18, 0.12, 0.4, 14, 2.6, 120, 8, 0, 0.6, 0.08, { next: { light: 'P1' } }]
  })
};
