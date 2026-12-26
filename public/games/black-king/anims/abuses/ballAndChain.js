// abuses/ballAndChain.js: three paired abuses for the ball and chain. Attacker is Alexis (haft in both hands), victim
// is a pawn. Cartoon and showy, no gore. Names, durations and hit times match data/abuses.js.
// The attacker's `ball` track is the ball's path in her space (the victim is 1.1 m in front of her).
import { READY, over, key, clip, pair } from '../author.js';
import { on, build } from '../weapons/ballAndChain.js';

const V = (x) => over(READY, x);
const hips = (y, z = 0, x = 0) => [x, y, z];
const LYING = { hips: [0, 0.2, 0.25], torso: { hips: [-85, 0, 0], spine: [-86, 0, 0], chest: [-88, 0, 0], neck: [-88, 0, 0], head: [-80, 0, 0] },
  hands: { 'hand.L': [0.55, 0.1, -0.2], 'hand.R': [-0.55, 0.1, -0.2] }, feet: { 'foot.L': [0.12, 0.07, 0.95], 'foot.R': [-0.12, 0.07, 0.9] } };
const TUCK = { 'foot.R': [-0.2, 0.6, 0.35], 'foot.L': [0.2, 0.6, 0.2] };
const STEP = { 'foot.R': [-0.3, 0.07, -0.25], 'foot.L': [0.3, 0.07, 0.5] };
const rest = (t, ease = 'inOut') => ({ t, spec: READY, ball: null, ease });

// 1. Wrecking Wind-up (2.4 s, hits 0.6 and 0.8): the ball circles over her head, crashes onto the victim, then drags.
const windAtt = build([rest(0, 'out'),
  on(0.1, -90, { at: [-2.4, 2.6, 0.2], hy: 2.0, lean: -10 }),
  on(0.2, 0, { at: [0, 3.0, 2.2], hy: 2.1, lean: -12 }),
  on(0.3, 90, { at: [2.4, 2.6, 0.2], hy: 2.0, lean: -8 }),
  on(0.4, 180, { at: [0, 2.8, -2.2], hy: 2.1, lean: -12 }),
  on(0.5, 270, { at: [-2.2, 2.4, 0.4], hy: 2.0, lean: -6 }),
  on(0.6, 0, { at: [0.1, 0.3, 1.1], hy: 0.9, lean: 30, hipY: 0.78, feet: STEP }),
  on(0.8, 0, { at: [0.8, 0.3, 1.6], hy: 0.9, lean: 22, hipY: 0.8, feet: STEP }),
  on(0.95, 0, { at: [0.9, 0.3, 1.6], hy: 1.0, lean: 10, hipY: 0.9 }), rest(1)]);
const windVic = clip(1, [
  key(0, V({}), 'out'),
  key(0.35, V({ hips: hips(0.92), torso: { spine: [-8, 0, 0], chest: [-10, 0, 0], head: [-12, 0, 0] } }), 'inOut'),
  key(0.6, V({ hips: hips(0.6), torso: { spine: [30, 0, 0], chest: [36, 0, 0], head: [20, 0, 0] } }), 'out'),
  key(0.72, V({ hips: hips(0.3), torso: { spine: [70, 0, 0], chest: [78, 0, 0], head: [60, 0, 0] } }), 'out'),
  key(1, LYING, 'in'),
]);
const wind = pair({ duration: 2.4, attacker: windAtt, victim: windVic, offset: [0, 0, 1.1], hits: [0.6, 0.8] });

// 2. Chain Wrap (1.8 s, hits 0.4 and 0.7): the ball goes round the victim, lifts it by the chain, and slams twice.
const wrapAtt = build([rest(0, 'out'),
  on(0.15, -60, { at: [1.6, 1.2, 0.9], hy: 1.4, lean: -6, feet: STEP }),
  on(0.25, 60, { at: [0.2, 2.2, 2.4], hy: 1.8, lean: -4 }),
  on(0.32, 150, { at: [-1.4, 1.2, 1.0], hy: 1.4, lean: 0 }),
  on(0.4, 0, { at: [0.0, 0.3, 1.1], hy: 0.9, lean: 26, hipY: 0.78, feet: STEP }),
  on(0.55, 0, { at: [0.0, 2.4, 1.0], hy: 2.0, lean: -8, hipY: 0.9 }),
  on(0.7, 0, { at: [0.2, 0.3, 1.2], hy: 0.9, lean: 26, hipY: 0.78, feet: STEP }),
  on(0.85, 0, { at: [0.5, 0.3, 1.4], hy: 1.0, lean: 8, hipY: 0.9 }), rest(1)]);
const wrapVic = clip(1, [
  key(0, V({}), 'out'),
  key(0.3, V({ hips: hips(1.25), torso: { spine: [-6, 0, 0], chest: [-6, 0, 0], head: [-14, 0, 0] },
    hands: { 'hand.L': [0.5, 1.9, 0.1], 'hand.R': [-0.5, 1.9, 0.1] } }), 'out'),
  key(0.4, V({ hips: hips(0.42), torso: { spine: [40, 0, 0], chest: [46, 0, 0], head: [30, 0, 0] } }), 'out'),
  key(0.55, V({ hips: hips(1.2), torso: { spine: [-6, 0, 0], chest: [-6, 0, 0] } }), 'inOut'),
  key(0.7, V({ hips: hips(0.42), torso: { spine: [40, 0, 0], chest: [46, 0, 0], head: [30, 0, 0] } }), 'out'),
  key(1, LYING, 'in'),
]);
const wrap = pair({ duration: 1.8, attacker: wrapAtt, victim: wrapVic, offset: [0, 0, 1.1], hits: [0.4, 0.7] });

// 3. Anchor Drop (1.3 s, hit 0.5): the ball is hurled up, caught on the way down, and ground through the victim.
const anchorAtt = build([rest(0, 'out'),
  on(0.2, 0, { at: [0.0, 1.2, 1.0], hy: 1.3, lean: -12, hipY: 0.84 }),
  on(0.35, 0, { at: [0.0, 4.0, 1.0], hy: 2.1, lean: -18, hipY: 0.9 }),
  on(0.5, 0, { at: [0.0, 0.4, 1.1], hy: 0.9, lean: 30, hipY: 0.78, feet: STEP }),
  on(0.65, 0, { at: [0.6, 0.3, 1.2], hy: 0.9, lean: 24, hipY: 0.8, feet: STEP }),
  on(0.85, 0, { at: [-0.4, 0.3, 1.2], hy: 0.9, lean: 18, hipY: 0.8, feet: STEP }), rest(1)]);
const anchorVic = clip(1, [
  key(0, V({}), 'out'),
  key(0.3, V({ hips: hips(0.95), torso: { spine: [-6, 0, 0], chest: [-8, 0, 0], head: [-16, 0, 0] } }), 'inOut'),
  key(0.5, V({ hips: hips(0.5), torso: { spine: [48, 0, 0], chest: [54, 0, 0], head: [30, 0, 0] } }), 'out'),
  key(0.7, V({ hips: hips(0.3), torso: { spine: [70, 0, 0], chest: [78, 0, 0], head: [60, 0, 0] } }), 'out'),
  key(1, LYING, 'in'),
]);
const anchor = pair({ duration: 1.3, attacker: anchorAtt, victim: anchorVic, offset: [0, 0, 1.1], hits: [0.5] });

export const ABUSES_BALL_AND_CHAIN = { abuse_ballAndChain_1: wind, abuse_ballAndChain_2: wrap, abuse_ballAndChain_3: anchor };
