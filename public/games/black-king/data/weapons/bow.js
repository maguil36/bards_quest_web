// Bow: precise, ONE small target, and nothing but arrows: twelve, which stay where they hit until she takes them back
// (sim/arrows.js). Hold light to draw, release to loose: an undrawn arrow never fires. Heavy is one quick knock with the bow, to
// make room. Without arrows she has her hands (sim/hands.js). Shot fields: type, speed (m/s), damage, spread (degrees), blast,
// gravity, count, headMult, dir ('up' | 'down' | 'back'), drift, recoil (m/s), life (s), knock, lift (m/s), shield (what it does to a
// raised one). Damage at full draw is damage x charge.mult. `assist`: the draw looks for an enemy in the air within this many degrees
// of the view, the camera tilts to it, and the arrow goes there. Move fields: build.js.
import { makeMoves } from './build.js';
const arrow = (o = {}) => ({ type: 'arrow', speed: 60, damage: 16, spread: 0, blast: null, gravity: 0, pierce: false, count: 1, headMult: 3, life: 3, ...o });
const draw = (min, full, mult = 3) => ({ min, full, mult, aim: true });
const shoot = (rec, charge, shot, extras = {}) => [0.03, 0.06, rec, 0, 0, 360, 0, 0, 0, 0.03, { charge, shot, ...extras }];
export const bow = {
  id: 'bow', name: 'Bow', power: 0.8, ranged: true, falls: true, cancel: 0, beat: 0.3, chargeWalk: 0.5, shield: 0.5, guard: { window: 0.13, cost: 0.4 },
  start: { light: 'L1', heavy: 'H1', back: 'K1', airLight: 'A1', airHeavy: 'H1', swap: 'SW', sprint: 'FL', sprintHeavy: 'H1', driftLight: 'Z1' },
  moves: makeMoves('bow', {
    L1: shoot(0.4, { ...draw(0.45, 1), bonus: { glint: 0.2, mult: 1.5, combo: 'bow-dead-center' } }, arrow(), { combo: 'bow-clean-shot', next: { light: 'L2', heavy: 'H1' } }),
    L2: shoot(0.36, draw(0.32, 0.75), arrow(), { next: { light: 'L3', heavy: 'H1' } }),
    L3: shoot(0.5, draw(0.22, 0.5), arrow({ speed: 80, damage: 22 }), { opens: 'dazed', daze: 1.4, combo: 'bow-quick-nock' }),
    H1: [0.1, 0.08, 0.3, 10, 1.9, 90, 5, 0, 0.6, 0.05, { next: { light: 'P1' } }],
    P1: shoot(0.5, draw(0.25, 0.6, 2.4), arrow({ damage: 24, knock: 14, shield: 'break' }), { opens: 'flung', combo: 'bow-point-blank' }),
    CO: [0.1, 0.06, 0.4, 0, 0, 360, 0, 0, 0, 0.05, { shot: arrow({ damage: 44, headMult: 1, knock: 8, shield: 'break' }), opens: 'dazed', combo: 'bow-counter', next: { light: 'P1' } }],
    K1: shoot(0.4, draw(0.25, 0.6, 2.4), arrow({ damage: 22, speed: 80, lift: 11, knock: 0 }), { opens: 'launched', combo: 'bow-upshot', next: { light: 'K2' } }),
    K2: shoot(0.36, { ...draw(0.16, 0.45, 2), assist: 75 }, arrow({ damage: 20, speed: 80, lift: 8 }), { opens: 'launched', next: { light: 'K3' } }),
    K3: shoot(0.6, { ...draw(0.16, 0.45, 2.4), assist: 75 }, arrow({ damage: 34, speed: 90, knock: 16, lift: 5 }), { opens: 'flung', combo: 'bow-clay-pigeon' }),
    FL: shoot(0.36, { ...draw(0.2, 0.55, 2.4), slide: 0.7 }, arrow({ damage: 22, speed: 80, knock: 9 }), { opens: 'flung', combo: 'bow-slide-rule', next: { light: 'L2', heavy: 'H1' } }),
    A1: shoot(0.36, draw(0.35, 0.8), arrow({ lift: -16 }), { combo: 'bow-drop-shot', next: { light: 'A1', heavy: 'H1' } }),
    Z1: shoot(0.4, draw(0.35, 0.9), arrow({ damage: 20, speed: 100, knock: 20 }), { opens: 'flung', combo: 'bow-shooting-star', next: { light: 'Z1', heavy: 'H1' } }),
    SW: [0.12, 0.1, 0.3, 10, 2.2, 120, 4, 0, 0.6, 0.06, { next: { light: 'P1' } }]
  })
};
