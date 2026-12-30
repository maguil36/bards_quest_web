// Ball and chain: works ONLY by charging, and hits ONE enemy. Hold to spin the ball, release to throw it. The ball keeps its
// momentum, so each charge in a chain fills faster (`charge.full` falls), and held on past full it hits harder still (Overtime).
// A sprint is a charge of its own (FL, X1), and so is a swing in from the air (AD). A shield takes two of its blows. No swap attack.
// `crush`: at full charge it may knock out an enemy that was not broken yet. No other weapon can (sim/combat.js damageEnemy).
// In zero gravity its weight takes her along, forward and down (haul: m/s after a quick and after a full charge, and
// degrees under level at least). Fields: build.js.
import { makeMoves } from './build.js';
const hold = (min, full, mult = 2.4) => ({ min, full, mult });
export const ballAndChain = {
  id: 'ballAndChain', name: 'Ball and Chain', power: 0.85, cancel: 0.1, beat: 0.4, chargeOnly: true, chargeWalk: 0.45, crush: true, shield: 3, guard: { window: 0.1, cost: 0.5 }, haul: { quick: 8, full: 14, down: 30 },
  start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: null, sprint: 'FL', sprintHeavy: 'X1', airDash: 'AD', rise: 'RS' },
  moves: makeMoves('ballAndChain', {
    L1: [0.16, 0.12, 0.7, 54, 6, 24, 8, 0, 0.3, 0.16, { charge: { ...hold(0.6, 1.6), bonus: { over: 0.7, mult: 1.4, combo: 'ballAndChain-overtime' } }, combo: 'ballAndChain-drop', next: { light: 'L2', heavy: 'H2' } }],
    L2: [0.18, 0.12, 0.75, 68, 6, 24, 10, 0, 0.3, 0.2, { charge: hold(0.45, 1.2), opens: 'flung', combo: 'ballAndChain-wrecking-ball', next: { light: 'L3', heavy: 'P1' } }],
    L3: [0.24, 0.14, 1, 95, 6.5, 24, 20, 6, 0.4, 0.32, { charge: hold(0.35, 0.9), opens: 'flung', combo: 'ballAndChain-demolition' }],
    H1: [0.18, 0.12, 0.7, 46, 5, 26, 0, 12, 0.2, 0.15, { charge: hold(0.6, 1.5, 2), opens: 'launched', combo: 'ballAndChain-liftoff', next: { light: 'D1', heavy: 'H2' } }],
    H2: [0.2, 0.14, 0.8, 74, 5, 26, 0, 0, 0.2, 0.2, { charge: hold(0.5, 1.2, 2), squash: 0.55, opens: 'dazed', daze: 1.8, combo: 'ballAndChain-anchor', next: { heavy: 'H3' } }],
    H3: [0.2, 0.95, 0.7, 36, 5, 30, 0, 0, 0.2, 0.14, { charge: hold(0.3, 0.8, 1.8), hits: 3, paced: true, squash: 0.5, opens: 'dazed', combo: 'ballAndChain-tent-peg' }],
    D1: [0.2, 0.14, 0.95, 100, 5.5, 40, 0, -26, 0.2, 0.3, { charge: hold(0.3, 0.8, 1.8), squash: 0.6, opens: 'dazed', combo: 'ballAndChain-pendulum' }],
    CO: [0.14, 0.1, 0.5, 48, 3, 360, 0, 12, 0.6, 0.24, { opens: 'launched', combo: 'ballAndChain-counter', next: { light: 'D1', heavy: 'D1' } }],
    LA: [0.18, 0.12, 0.7, 46, 5, 26, 0, 13, 0, 0.15, { charge: hold(0.6, 1.5, 2), opens: 'launched', next: { light: 'D1' } }],
    A1: [0.16, 0.14, 0.6, 52, 5.5, 30, 1, 5, 0.2, 0.15, { charge: hold(0.5, 1.3), next: { light: 'A2', heavy: 'AS' } }],
    A2: [0.16, 0.14, 0.6, 60, 5.5, 30, 12, -10, 0.2, 0.2, { charge: hold(0.3, 0.8), squash: 0.5, opens: 'flung', combo: 'ballAndChain-tetherball', next: { heavy: 'AS' } }],
    RS: [0.1, 0.14, 0.3, 24, 3, 360, 0, 10.5, 1.6, 0.09, { rise: true, hop: [0, 10.5], next: { light: 'A1', heavy: 'AS' } }],
    FL: [0.24, 0.14, 0.6, 58, 4.4, 60, 14, 5, 5.5, 0.2, { opens: 'flung', combo: 'ballAndChain-runaway', next: { light: 'L2', heavy: 'H2' } }],
    AD: [0.3, 0.14, 0.5, 52, 4, 60, 11, 3, 7, 0.18, { fly: true, opens: 'flung', combo: 'ballAndChain-swing-by', next: { light: 'A2', heavy: 'AS' } }],
    P1: [0.2, 0.12, 0.6, 38, 7.5, 24, 0, 0, 0, 0.14, { charge: hold(0.35, 0.9, 2), grab: 'pull', opens: 'pulled', combo: 'ballAndChain-short-leash', next: { light: 'L3', heavy: 'H3' } }],
    X1: [0.26, 0.45, 0.6, 50, 9, 20, 12, 6, 1.5, 0.18, { grows: true, paced: true, opens: 'launched', combo: 'ballAndChain-gutter-ball', next: { light: 'L2', heavy: 'H2' } }],
    AS: [0.22, 0.18, 0.95, 95, 3.2, 60, 0, -26, 0, 0.3, { charge: hold(0.5, 1.3, 2), squash: 0.6, opens: 'dazed', combo: 'ballAndChain-meteor', next: { light: 'L2' } }]
  })
};
