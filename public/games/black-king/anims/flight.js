// flight.js: Alexis in the air during Discordant Crescendo. Legs trail behind her, the body leans into the movement.
// Three loops: fly_idle (hovering), fly_move (drifting) and fly_fast (full speed). Written like locomotion.js.
import { READY, over, mirror, key, clip } from './author.js';

const S = (x) => over(READY, x);

// One pose: lean is the forward torso angle in degrees, hipY the pelvis height, arms and feet the hand and ankle points.
const pose = ({ lean, hipY, arms, feet, head = -10 }) => S({
  hips: [0, hipY, 0],
  torso: { hips: [lean * 0.3, 0, 0], spine: [lean, 0, 0], chest: [lean * 0.8, 0, 0], neck: [-8, 0, 0], head: [head, 0, 0] },
  hands: { 'hand.R': arms.R, 'hand.L': arms.L },
  feet: { 'foot.R': feet.R, 'foot.L': feet.L },
});

// A loop: a, then b half way, then back to a. b is usually the mirror of a, so the legs swap sides.
const loop = (duration, a, b) => clip(duration, [key(0, a), key(0.5, b), key(1, a)], true);

const idleA = pose({ lean: 24, hipY: 1.12, arms: { R: [-0.42, 1.0, 0.05], L: [0.42, 1.0, 0.05] }, feet: { R: [-0.12, 0.36, -0.45], L: [0.12, 0.4, -0.4] } });
const idleB = pose({ lean: 26, hipY: 1.06, arms: { R: [-0.46, 0.98, 0.0], L: [0.46, 0.98, 0.0] }, feet: { R: [-0.12, 0.42, -0.38], L: [0.12, 0.34, -0.46] } });
const fly_idle = loop(1.8, idleA, idleB);

const moveA = pose({ lean: 50, hipY: 1.0, arms: { R: [-0.5, 1.0, -0.1], L: [0.5, 1.0, -0.1] }, feet: { R: [-0.14, 0.55, -0.72], L: [0.14, 0.4, -0.6] }, head: 4 });
const fly_move = loop(0.9, moveA, mirror(moveA));

const fastA = pose({ lean: 78, hipY: 1.0, arms: { R: [-0.5, 0.95, -0.15], L: [0.5, 0.95, -0.15] }, feet: { R: [-0.16, 0.95, -0.86], L: [0.16, 0.82, -0.84] }, head: 20 });
const fly_fast = loop(0.6, fastA, mirror(fastA));

export const FLIGHT_CLIPS = { fly_idle, fly_move, fly_fast };
