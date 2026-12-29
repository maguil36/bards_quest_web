// Bow: precise, ONE small target. Twelve arrows, which stay where they hit until she walks over them (sim/arrows.js). Hold light to draw, release to loose: an undrawn arrow never fires. Heavy strikes with
// the bow itself. Shot fields: type, speed (m/s), damage, spread (degrees), blast, gravity, count, headMult, dir, drift,
// recoil (m/s), life (s), lift (m/s up). Damage at full draw is damage x charge.mult. `assist`: the draw looks for an enemy in
// the air within this many degrees of the view, the camera tilts to it, and the arrow goes there. Move fields: build.js.
import { makeMoves } from './build.js';
const arrow = (o = {}) => ({ type: 'arrow', speed: 60, damage: 16, spread: 0, blast: null, gravity: 0, pierce: false, count: 1, headMult: 3, life: 3, ...o });
const draw = (min, full, mult = 3) => ({ min, full, mult, aim: true });
const shoot = (rec, charge, shot, extras = {}) => [0.03, 0.06, rec, 0, 0, 360, 0, 0, 0, 0.03, { charge, shot, ...extras }];
export const bow = {
  id: 'bow', name: 'Bow', power: 0.8, ranged: true, cancel: 0, beat: 0.3, chargeWalk: 0.5, shield: 0.5,
  start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW', sprint: 'FL', airDash: 'AD', rise: 'RS' },
  moves: makeMoves('bow', {
    L1: shoot(0.4, draw(0.45, 1), arrow(), { combo: 'bow-clean-shot', next: { light: 'L2', heavy: 'H1' } }),
    L2: shoot(0.36, draw(0.32, 0.75), arrow(), { next: { light: 'L3', heavy: 'H1' } }),
    L3: shoot(0.5, draw(0.22, 0.5), arrow({ speed: 80, damage: 22 }), { opens: 'dazed', daze: 1.4, combo: 'bow-quick-nock' }),
    H1: [0.16, 0.1, 0.36, 10, 2.1, 90, 1, 0, 0.8, 0.05, { next: { heavy: 'H2', light: 'P1' } }],
    H2: [0.18, 0.12, 0.38, 12, 2.2, 90, 0, 0, 0.6, 0.06, { opens: 'dazed', daze: 1, combo: 'bow-string-slap', next: { heavy: 'H3', light: 'P1' } }],
    H3: [0.16, 0.1, 0.4, 14, 2.1, 80, 7, 1, 0, 0.08, { hop: [11, 6], opens: 'flung', combo: 'bow-kick-off', next: { light: 'L3' } }],
    P1: shoot(0.5, draw(0.25, 0.6, 2.4), arrow({ damage: 24, knock: 14 }), { opens: 'flung', combo: 'bow-point-blank' }),
    CO: [0.12, 0.2, 0.34, 9, 3, 360, 1, 0, 1.4, 0.05, { hits: 3, opens: 'dazed', daze: 1.4, combo: 'bow-counter', next: { light: 'P1', heavy: 'H3' } }],
    LA: [0.2, 0.12, 0.38, 12, 2.2, 80, 0, 11, 0.4, 0.08, { opens: 'launched', next: { light: 'K1' } }],
    K1: shoot(0.4, { ...draw(0.25, 0.6, 2.4), assist: 75 }, arrow({ damage: 26, speed: 80, lift: 8 }), { opens: 'launched', combo: 'bow-skeet', next: { light: 'K2' } }),
    K2: shoot(0.36, { ...draw(0.16, 0.45, 2), assist: 75 }, arrow({ damage: 20, speed: 80, lift: 8 }), { opens: 'launched', next: { light: 'K3' } }),
    K3: shoot(0.6, { ...draw(0.16, 0.45, 2.4), assist: 75 }, arrow({ damage: 34, speed: 90, knock: 16, lift: 5 }), { opens: 'flung', combo: 'bow-clay-pigeon' }),
    A1: shoot(0.36, draw(0.35, 0.8), arrow(), { next: { light: 'A1', heavy: 'AS' } }),
    RS: [0.07, 0.14, 0.22, 8, 2.4, 360, 0, 10, 0.4, 0.05, { rise: true, hop: [0, 10], next: { light: 'K1', heavy: 'AS' } }],
    AD: [0.2, 0.12, 0.3, 14, 2.2, 140, 1, 4, 6, 0.07, { fly: true, combo: 'bow-death-from-above', next: { light: 'A1', heavy: 'AS' } }],
    FL: [0.22, 0.12, 0.34, 14, 2.2, 120, 5, 2, 5.5, 0.07, { combo: 'bow-hang-time', next: { light: 'L2', heavy: 'H2' } }],
    AS: [0.2, 0.14, 0.4, 18, 2.2, 120, 0, -18, 0, 0.09, {}],
    SW: [0.12, 0.1, 0.3, 10, 2.2, 120, 4, 0, 0.6, 0.06, { next: { heavy: 'H2', light: 'P1' } }]
  })
};
