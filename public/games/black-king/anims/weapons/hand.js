// hand.js: every move of her bare hands. Kit: dual, the boxer's guard. Both fists are free, so every key may set both.
import { choreo } from '../choreo.js';
import { KITS } from './kits.js';
const K = KITS.hand;
const h = (keys, opts = {}) => choreo(K, 1, keys, opts);
const AIR = { hy: 0.98, feet: 'tuck' };
const HOP = [[0.14, 0.22, 0.1], [-0.12, 0.2, -0.1]];
const TOES = [[0.15, 0.22, 0.17], [-0.17, 0.22, -0.17]];
const CROSS = [[0.15, 0.07, 0.3], [-0.17, 0.2, -0.2]];          // right heel lifted behind the punch
const BACK = [[0.14, 0.07, 0.1], [-0.1, 0.92, -0.8]];           // right leg up and straight back (she has turned round)
const SLIDE = [[0.14, 0.09, -0.18], [-0.1, 0.1, 0.95]];         // left leg bent under, right stretched out in front
const STEP_BACK = [[0.15, 0.07, -0.22], [-0.17, 0.07, -0.42]];

export const HAND_CLIPS = {
  // A quick left jab: the fist cocked by her cheek, straight out at the face, and snapped back.
  hand_L1: h([
    [0.14, { az2: 58, el2: 24, ext2: 0.3, we2: 70, yaw: -30, lean: 4, hy: 0.84 }],
    [0.42, { az2: -2, el2: 4, ext2: 0.62, we2: 0, yaw: 6, lean: 24, hy: 0.74, hz: 0.06, head: -8, feet: 'lungeL' }],
    [0.6, { az2: 16, el2: 10, ext2: 0.42, we2: 46, yaw: -14, lean: 12, hy: 0.8, feet: 'ready' }]]),
  // A right cross: the fist back by her chin, hips and shoulder swing into it, the back heel comes up.
  hand_L2: h([
    [0.14, { az: -44, el: 24, ext: 0.3, we: 70, yaw: 30, lean: -4, hy: 0.84 }],
    [0.42, { az: -2, el: 2, ext: 0.62, we: 0, wz: 0, yaw: -34, lean: 30, hy: 0.72, hz: 0.06, head: -8, feet: CROSS }],
    [0.62, { az: -16, el: 6, ext: 0.32, we: 52, yaw: -22, lean: 12, hy: 0.8, feet: 'ready' }]]),
  // A left hook: the elbow up high and out, then the whole body turns through it, the feet cross.
  hand_L3: h([
    [0.14, { az2: 84, el2: 46, ext2: 0.36, we2: 100, yaw: 30, lean: -2, hy: 0.8 }],
    [0.42, { az2: -30, el2: 4, ext2: 0.58, we2: 60, yaw: -28, lean: 22, hy: 0.7, hz: 0.04, head: -12, feet: 'crossL' }],
    [0.62, { az2: 16, el2: 10, ext2: 0.42, we2: 46, yaw: -22, lean: 12, hy: 0.8, feet: 'ready' }]]),
  // A silly huge right hook: the arm wound right back behind her, a hop, then a spin she has to catch.
  hand_K1: h([
    [0.16, { az: -150, el: 30, ext: 0.5, we: 40, turn: -60, lean: -12, hy: 0.7, feet: 'readyR' }],
    [0.3, { az: -162, el: 46, ext: 0.5, we: 50, turn: -70, lean: -18, hy: 0.62, feet: 'deepR' }],
    [0.42, { az: 8, el: 6, ext: 0.62, we: 0, turn: -20, lean: 34, hy: 1.02, hz: 0.08, head: -12, feet: HOP }],
    [0.6, { az: -30, el: 30, ext: 0.5, turn: -200, lean: -4, hy: 0.9, feet: 'ready' }],
    [0.72, { turn: -330, lean: -14, hy: 0.84, feet: 'wide' }],
    [0.86, { turn: -350, lean: 6, hy: 0.82, feet: 'ready' }]]),
  // She leans in and slaps something aside with the left hand, the right hand open and low on a shield's edge.
  hand_G1: h([
    [0.14, { az2: 56, el2: 36, ext2: 0.38, we2: 80, yaw: 16, lean: -4, hy: 0.82 }],
    [0.2, { az: -30, el: -34, ext: 0.5, we: 0 }],
    [0.42, { az2: -42, el2: -2, ext2: 0.62, we2: 0, yaw: -20, lean: 36, hy: 0.7, hz: 0.08, head: -10, az: -24, el: -30, ext: 0.56, feet: 'lungeL' }],
    [0.64, { az: -16, el: 6, ext: 0.32, we: 52, az2: 16, el2: 10, ext2: 0.42, we2: 46, yaw: -22, lean: 12, hy: 0.8, feet: 'ready' }]]),
  // Both hands grab forward at chest height and she sets a foot against it.
  hand_G2: h([
    [0.2, { az: -20, el: 20, ext: 0.4, we: 40, az2: 20, el2: 20, ext2: 0.4, we2: 40, lean: 8 }],
    [0.42, { az: -16, el: 0, ext: 0.56, we: 0, wz: 0, az2: 16, el2: 0, ext2: 0.56, we2: 0, lean: 26, hy: 0.8, hz: 0.06, feet: [[0.15, 0.07, 0.3], [-0.12, 0.5, 0.5]] }],
    [0.72, { lean: 18, hy: 0.8 }],
    [0.86, { az: -16, el: 6, ext: 0.32, we: 52, az2: 16, el2: 10, ext2: 0.42, we2: 46, lean: 12, hy: 0.8, feet: 'ready' }]]),
  // Give Me That: both hands wrenched to her sides with her whole weight, then the prize held high for a moment.
  hand_G3: h([
    [0.2, { az: -22, el: 10, ext: 0.44, we: 40, az2: 22, el2: 10, ext2: 0.44, we2: 40, lean: 10, hy: 0.8 }],
    [0.42, { az: -84, el: -6, ext: 0.5, we: 0, az2: 84, el2: -6, ext2: 0.5, we2: 0, lean: -36, hy: 0.56, hz: -0.18, head: -14, feet: 'deepL' }],
    [0.56, { az: -10, el: 112, ext: 0.46, we: 0, az2: 10, el2: 112, ext2: 0.46, we2: 0, lean: -6, hy: 0.84, hz: 0, feet: 'ready' }],
    [0.8, { lean: -4, hy: 0.86 }]]),
  // A front kick to the belly: the knee chambered, the foot out, the body leaning back, fists still up.
  hand_H1: h([
    [0.16, { lean: 6, hy: 0.7, feet: [[0.15, 0.07, 0.17], [-0.12, 0.6, -0.12]] }],
    [0.42, { lean: -20, hy: 0.84, az: -10, el: 20, ext: 0.4, we: 40, feet: 'kickR' }],
    [0.62, { lean: -6, hy: 0.78, az: -16, el: 6, ext: 0.32, we: 52, feet: 'ready' }]]),
  // Headbutt: both hands grab the collar, she pulls back, slams her forehead in, and wobbles afterwards.
  hand_H2: h([
    [0.2, { az: -14, el: 22, ext: 0.5, we: 40, az2: 14, el2: 22, ext2: 0.5, we2: 40, lean: 8, feet: 'lungeL' }],
    [0.29, { lean: -26, head: -24, hy: 0.76 }],
    [0.37, { ext: 0.36, ext2: 0.36, lean: 46, head: 24, hy: 0.84, hz: 0.24 }],
    [0.47, { ext: 0.36, ext2: 0.36, lean: 44, head: 20, hy: 0.84, hz: 0.24 }],
    [0.6, { lean: 14, head: 8, hy: 0.8, hz: 0, headYaw: 14 }],
    [0.7, { lean: 2, head: 6, headYaw: -22 }],
    [0.8, { lean: -4, head: -6, headYaw: 18 }],
    [0.92, { lean: 2, head: 0, headYaw: 0, feet: 'ready' }]]),
  // The Boot: she turns her back on it, and stamps a big back kick, then turns round again.
  hand_H3: h([
    [0.14, { lean: 8, hy: 0.78 }],
    [0.3, { turn: 150, lean: -6, hy: 0.84 }],
    [0.42, { turn: 180, lean: -14, hy: 0.86, feet: BACK }],
    [0.6, { turn: 180, lean: -6, hy: 0.84, feet: 'ready' }],
    [0.9, { turn: 360, lean: 0, hy: 0.82 }]]),
  // Judo throw: grab, turn her back in, hips low, and over the shoulder; then turn round and dust her hands off.
  hand_J1: h([
    [0.2, { az: -26, el: 40, ext: 0.44, we: 30, az2: 26, el2: 40, ext2: 0.44, we2: 30, lean: 10, hy: 0.8, feet: 'lungeL' }],
    [0.3, { turn: 180, az: -30, el: 70, ext: 0.42, az2: 30, el2: 70, ext2: 0.42, lean: 8, hy: 0.62, feet: 'deepL' }],
    [0.42, { turn: 180, az: -24, el: -40, ext: 0.5, we: 0, az2: 24, el2: -40, ext2: 0.5, we2: 0, lean: 60, hy: 0.66 }],
    [0.58, { turn: 180, az: -40, el: -10, az2: 40, el2: -10, lean: 36, hy: 0.7 }],
    [0.72, { turn: 360, az: -60, el: 20, ext: 0.4, az2: 60, el2: 20, ext2: 0.4, lean: 4, hy: 0.84, feet: 'ready' }],
    [0.8, { az: -50, el: 10, ext: 0.36, az2: 50, el2: 10, ext2: 0.36 }],
    [0.88, { az: -20, el: 4, ext: 0.42, az2: 20, el2: 4, ext2: 0.42 }]]),
  // Uppercut: a deep crouch, then the right fist straight up as she rises onto her toes and off the floor.
  hand_U1: h([
    [0.2, { az: -30, el: -30, ext: 0.36, az2: 30, el2: -30, ext2: 0.36, hy: 0.56, lean: 14, feet: 'deepL' }],
    [0.42, { az: -2, el: 78, ext: 0.52, we: 20, az2: 50, el2: -50, ext2: 0.4, hy: 1.1, lean: -6, feet: TOES }],
    [0.6, { az: -16, el: 40, ext: 0.42, we: 40, az2: 40, el2: -40, ext2: 0.4, hy: 0.9, lean: 2, feet: 'ready' }]]),
  // Nail It: an axe stuck in the enemy. A small jump, both fists together over her head and hammered down from above.
  hand_N1: h([
    [0.12, { az: -6, el: 20, ext: 0.4, we: 40, az2: 6, el2: 20, ext2: 0.4, we2: 40, hy: 0.62, lean: 24, feet: 'deepL' }],
    [0.28, { az: -3, el: 100, ext: 0.56, we: 40, az2: 3, el2: 100, ext2: 0.56, we2: 40, hy: 1.16, lean: -22, feet: HOP }],
    [0.36, { az: -3, el: 104, ext: 0.56, we: 40, az2: 3, el2: 104, ext2: 0.56, we2: 40, hy: 1.2, lean: -26, feet: HOP }],
    [0.45, { az: -5, el: 14, ext: 0.6, we: 0, az2: 5, el2: 14, ext2: 0.6, we2: 0, hy: 0.64, lean: 36, feet: 'deepL' }],
    [0.64, { az: -6, el: 8, ext: 0.58, az2: 6, el2: 8, ext2: 0.58, lean: 38, hy: 0.6 }]]),
  // In the air: a left jab and a right cross, legs tucked.
  hand_A1: h([
    [0.18, { az: -40, el: 20, ext: 0.3, we: 60, az2: 50, el2: 20, ext2: 0.3, we2: 60, lean: 6 }],
    [0.36, { az: -40, el: 20, ext: 0.3, we: 60, az2: -2, el2: 4, ext2: 0.6, we2: 0, lean: 20 }],
    [0.52, { az: -2, el: 4, ext: 0.6, we: 0, az2: 20, el2: 10, ext2: 0.4, we2: 46, lean: 24 }],
    [0.72, { az: -16, el: 6, ext: 0.32, we: 52, az2: 16, el2: 10, ext2: 0.42, we2: 46, lean: 14 }]], { from: AIR, end: AIR }),
  // In the air: she pulls the enemy down by the shoulders onto a knee.
  hand_A2: h([
    [0.2, { az: -30, el: 60, ext: 0.4, we: 40, az2: 30, el2: 60, ext2: 0.4, we2: 40, lean: 6 }],
    [0.42, { az: -16, el: -34, ext: 0.5, we: 0, az2: 16, el2: -34, ext2: 0.5, we2: 0, lean: 34, hy: 0.84, feet: [[0.14, 0.4, 0.18], [-0.12, 0.92, 0.42]] }],
    [0.62, { lean: 20, hy: 0.9 }]], { from: AIR, end: AIR }),
  // Hang On: both hands grab it, she hangs off it and swings both feet into it so that it flies down.
  hand_A3: h([
    [0.2, { az: -18, el: 26, ext: 0.5, az2: 18, el2: 26, ext2: 0.5, lean: 16, hy: 0.98, feet: 'tuck' }],
    [0.36, { az: -18, el: 20, ext: 0.5, az2: 18, el2: 20, ext2: 0.5, lean: -16, hy: 1.02, feet: 'hang' }],
    [0.46, { az: -18, el: 12, ext: 0.5, az2: 18, el2: 12, ext2: 0.5, lean: 46, hy: 1.0, feet: 'dropkick' }],
    [0.62, { lean: 20, hy: 0.98, feet: 'tuck' }]], { from: AIR, end: AIR }),
  // Rising: from the floor, a rising knee, one arm up like a superhero, and one half turn in the air.
  hand_RS: h([
    [0.14, { hy: 0.56, lean: 22, az: -40, el: -30, ext: 0.4, az2: 40, el2: -30, ext2: 0.4, feet: 'deepL' }],
    [0.36, { hy: 0.9, lean: -4, az: -40, el: -30, az2: 0, el2: 120, ext2: 0.5, feet: [[0.14, 0.07, 0.1], [-0.12, 0.9, 0.5]] }],
    [0.56, { hy: 1.04, lean: -6, turn: 90, az: -60, el: 20, ext: 0.44, az2: 0, el2: 120, ext2: 0.5, feet: HOP }],
    [0.8, { hy: 1.08, lean: -4, turn: 150, az2: 0, el2: 118, ext2: 0.5 }]], { end: { ...AIR, turn: 180 } }),
  // Elbow Drop: from the air, flat out, taps her elbow and lands on it.
  hand_AS: h([
    [0.2, { flip: 40, hy: 1.1, lean: 0, az: -20, el: 30, ext: 0.5, az2: 20, el2: 30, ext2: 0.5, feet: 'ball' }],
    [0.3, { flip: 84, hy: 1.12, az: -10, el: -40, ext: 0.46, we: -20, az2: 10, el2: -30, ext2: 0.4, feet: 'ball' }],
    [0.36, { flip: 82, hy: 0.9, az: -20, el: 6, ext: 0.3, we: 80, az2: 30, el2: 60, ext2: 0.46, lean: 0, feet: 'dive' }],   // flat out, elbow first
    [0.44, { flip: 84, hy: 0.36, az: -20, el: 6, ext: 0.3, we: 80, az2: 60, el2: 40, ext2: 0.5, lean: 0, feet: 'dive' }],
    [0.66, { flip: 82, hy: 0.34, az: -20, el: 6, ext: 0.3, we: 80, az2: 50, el2: 20, ext2: 0.46, lean: 0, feet: 'dive' }]], { from: AIR }),
  // Flying Knee: from the air, arms swept back, the right knee drives in at chest height.
  hand_AD: h([
    [0.2, { az: -30, el: 40, ext: 0.5, we: 0, az2: 30, el2: 40, ext2: 0.5, we2: 0, lean: 18, hy: 0.94, feet: [[0.12, 0.46, -0.3], [-0.12, 0.42, -0.34]] }],
    [0.36, { az: -24, el: 4, ext: 0.4, az2: 24, el2: 4, ext2: 0.4, lean: -4, hy: 1.06, hz: 0.26, feet: [[0.12, 0.4, -0.4], [-0.06, 0.74, 0.5]] }],
    [0.48, { az: -38, el: -46, ext: 0.46, az2: 38, el2: -46, ext2: 0.46, lean: -14, hy: 1.1, hz: 0.28, feet: [[0.12, 0.42, -0.42], [-0.04, 0.84, 0.54]] }],
    [0.64, { az: -44, el: -30, ext: 0.44, az2: 44, el2: -30, ext2: 0.44, lean: 6, hy: 1, hz: 0, feet: [[0.12, 0.4, -0.4], [-0.1, 0.56, 0.2]] }]], { from: AIR, end: AIR }),
  // Slide Tackle: a dive, a slide on her hip with the right leg stretched out, one hand on the floor, then up again.
  hand_FL: h([
    [0.16, { hy: 0.7, lean: 30, feet: 'lungeL' }],
    [0.36, { hy: 0.5, lean: 24, feet: SLIDE }],
    [0.42, { hy: 0.3, lean: -28, az2: 170, el2: -78, ext2: 0.42, feet: SLIDE }],
    [0.62, { hy: 0.34, lean: -36, feet: SLIDE }],
    [0.8, { hy: 0.84, lean: 6, az2: 40, el2: 6, ext2: 0.46, feet: 'lungeL' }]]),
  // Drop Kick: from a sprint, both feet at chest height, then she lands on her back and kips up.
  hand_X1: h([
    [0.2, { hy: 0.84, lean: 30, az: -120, el: 20, ext: 0.4, az2: 120, el2: 20, ext2: 0.4, feet: 'lungeL' }],
    [0.3, { hy: 1.0, lean: 10, feet: 'tuck' }],
    [0.42, { hy: 1.05, lean: -60, az: -20, el: 30, ext: 0.44, az2: 20, el2: 30, ext2: 0.44, feet: 'dropkick' }],
    [0.6, { hy: 0.4, lean: -86, az: -100, el: 10, az2: 100, el2: 10, feet: 'ball' }],
    [0.8, { hy: 0.84, lean: -20, az: -40, el: 60, az2: 40, el2: 60, feet: 'tuck' }],
    [0.92, { hy: 0.86, lean: 0, feet: 'ready' }]]),
  // Shove Off: in zero gravity, both feet against it, then she kicks away and glides with her arms over her head.
  hand_Z1: h([
    [0.3, { hy: 0.8, lean: 30, az: -20, el: -20, ext: 0.4, az2: 20, el2: -20, ext2: 0.4, feet: 'tuck' }],
    [0.42, { hy: 1.0, lean: 14, az: -20, el: 6, ext: 0.5, az2: 20, el2: 6, ext2: 0.5, feet: 'dropkick' }],
    [0.56, { hy: 1.1, lean: -40, az: -10, el: 120, ext: 0.5, az2: 10, el2: 120, ext2: 0.5, feet: 'split' }],
    [0.8, { hy: 1.04, lean: -46, az: 0, el: 130, ext: 0.5, az2: 0, el2: 130, ext2: 0.5 }]], { from: AIR, end: AIR }),
  // Counter: a slap, a backhand, and two fingers in its eyes, then a cheeky step back.
  hand_CO: h([
    [0.2, { az: -50, el: 30, ext: 0.34, we: 60, az2: 24, el2: 14, ext2: 0.36, we2: 50, yaw: 14, lean: 2 }],
    [0.37, { az: -6, el: 4, ext: 0.6, we: 0, az2: 22, el2: 10, ext2: 0.36, we2: 50, yaw: -14, lean: 18, head: -10, feet: 'lungeL' }],
    [0.43, { az: 22, el: 8, ext: 0.48, we: 20, wz: 30, az2: 22, el2: 10, ext2: 0.36, we2: 50, yaw: -20, lean: 20, head: 8 }],
    [0.49, { az: 22, el: 8, ext: 0.48, we: 20, wz: 30, az2: -4, el2: 14, ext2: 0.6, we2: 0, yaw: -6, lean: 16, head: -6 }],
    [0.62, { az: -8, el: 6, ext: 0.4, we: 46, az2: 0, el2: 6, ext2: 0.46, we2: 30, yaw: 6, lean: -6, hy: 0.8, feet: STEP_BACK, head: 10, headYaw: 16 }],
    [0.8, { az: -16, el: 6, ext: 0.32, we: 52, az2: 16, el2: 10, ext2: 0.42, we2: 46, yaw: 0, lean: 2, hy: 0.84, feet: 'ready' }]])
};
