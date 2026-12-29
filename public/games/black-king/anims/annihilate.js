// annihilate.js: Alexis's clips for Raucous Ritardando (blade mode and the final slash), built on the axe grip.
// annihilate_stance loops while she holds the blade out; annihilate_cut plays on each cut; annihilate_slash plays on
// the final slash. Named in render/actors.js.
import { key, clip } from './author.js';

// Where her hands sit on the haft: metres from the axe head, and how far they spread, so the arms do not cross the chest.
const RIGHT = 0.9, LEFT = 0.35, GRIP = 0.14;

// A pose from [head, n, o]: head is where the axe head is, n points from butt to head, o turns the body: yaw and lean in
// degrees (left, forward), hipY its height. The hands follow along the haft.
function frame(head, n, { yaw = 0, lean = 0, hipY = 0.9 } = {}) {
  const l = Math.hypot(...n), d = n.map((x) => x / l);
  const hand = (back, side) => [head[0] - d[0] * back + side, head[1] - d[1] * back, head[2] - d[2] * back];
  return {
    hips: [0, hipY, 0],
    torso: {
      hips: [lean * 0.25, yaw * 0.35, 0],
      spine: [lean * 0.6 + 6, yaw * 0.6, 0],
      chest: [lean + 10, yaw, 0],
      neck: [-lean * 0.2 - 4, -yaw * 0.25, 0],
      head: [-6, -yaw * 0.2, 0]
    },
    hands: { 'hand.R': hand(RIGHT, -GRIP), 'hand.L': hand(LEFT, GRIP) },
    dirs: { 'hand.R': [...d], 'hand.L': [...d] }
  };
}

// A clip from timed poses: [[t, pose], ...], t from 0 to 1.
const sequence = (steps, duration, loop = false) => clip(duration, steps.map(([t, pose]) => key(t, frame(...pose))), loop);

// Ready with the axe up by her right shoulder, the blade pointing forward.
const STANCE = [[0.5, 1.7, 0.2], [0.2, 0.8, 0.5], { yaw: -10, lean: 4 }];

export const ANNIHILATE_CLIPS = {
  annihilate_stance: sequence([
    [0, STANCE],
    [0.5, [[0.55, 1.75, 0.2], [0.25, 0.78, 0.55], { yaw: -6, lean: 2 }]],
    [1, STANCE],
  ], 1.2, true),

  // A diagonal cut: high on her left, down to her right hip.
  annihilate_cut: sequence([
    [0, STANCE],
    [0.35, [[-0.6, 1.6, 0.5], [-0.3, 0.6, 0.7], { yaw: -25, lean: -4 }]],
    [0.6, [[0.6, 0.5, 0.9], [0.4, -0.6, 0.7], { yaw: 20, lean: 18, hipY: 0.85 }]],
    [1, STANCE],
  ], 0.5),

  // The final slash: a level sweep from her right to her left, at chest height.
  annihilate_slash: sequence([
    [0, STANCE],
    [0.3, [[1.0, 1.3, 0.6], [0.3, 0, 0.95], { yaw: 40, lean: 6 }]],
    [0.6, [[-1.0, 1.3, 0.9], [-0.9, 0, 0.4], { yaw: -30, lean: 10 }]],
    [1, STANCE],
  ], 0.9),
};
