// annihilate.js: Alexis's clips for Raucous Ritardando (blade mode and the final slash), built on the axe grip.
// annihilate_stance loops while she holds the blade out; annihilate_cut plays on each cut; annihilate_slash plays on
// the final slash. Named in render/actors.js. Frames are [head, weapon direction, body options] (anims/weapons/frames.js).
import { sequence } from './weapons/frames.js';

const W = { two: true, rR: 0.9, rL: 0.35 };

// Ready with the axe up by her right shoulder, the blade pointing forward.
const STANCE = [[0.5, 1.7, 0.2], [0.2, 0.8, 0.5], { yaw: -10, lean: 4 }];

export const ANNIHILATE_CLIPS = {
  annihilate_stance: sequence(W, [
    [0, STANCE],
    [0.5, [[0.55, 1.75, 0.2], [0.25, 0.78, 0.55], { yaw: -6, lean: 2 }]],
    [1, STANCE],
  ], 1.2, true),

  // A diagonal cut: high on her left, down to her right hip.
  annihilate_cut: sequence(W, [
    [0, STANCE],
    [0.35, [[-0.6, 1.6, 0.5], [-0.3, 0.6, 0.7], { yaw: -25, lean: -4 }]],
    [0.6, [[0.6, 0.5, 0.9], [0.4, -0.6, 0.7], { yaw: 20, lean: 18, hipY: 0.85 }]],
    [1, STANCE],
  ], 0.5),

  // The final slash: a level sweep from her right to her left, at chest height.
  annihilate_slash: sequence(W, [
    [0, STANCE],
    [0.3, [[1.0, 1.3, 0.6], [0.3, 0, 0.95], { yaw: 40, lean: 6 }]],
    [0.6, [[-1.0, 1.3, 0.9], [-0.9, 0, 0.4], { yaw: -30, lean: 10 }]],
    [1, STANCE],
  ], 0.9),
};
