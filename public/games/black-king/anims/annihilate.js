// annihilate.js: Alexis's clips for Raucous Ritardando's blade mode, built on the axe grip. Her last slash is axe_lastSlash in
// anims/weapons/fugue.js.
// annihilate_stance: low on spread legs, the axe wound up at the end of the line the player draws. Its time is that end's
// angle, not seconds: 0 up, 0.25 her left, 0.5 down, 0.75 her right (render/poser.js turns it there and keeps her breathing).
// annihilate_cut_0 to _7: a cut from that end (k eighths of the circle) through to the other one, where the stance goes on.
import { choreo } from './choreo.js';
import { KITS } from './weapons/kits.js';

const FEET = [[0.36, 0.07, 0.3], [-0.42, 0.07, -0.26]];   // left foot forward, wide enough to stand against the swing

// The stance at each eighth of the circle. Her eyes stay ahead while her chest winds up. elbow: keeps her right arm from
// turning over where it crosses her body.
const ROUND = [
  { az: 0, el: 92, ext: 0.44, wz: 0, we: 62, yaw: 0, lean: -12, side: 0, hx: 0, hy: 0.72, head: 10, headYaw: 0 },
  { az: 58, el: 56, ext: 0.58, wz: 46, we: 24, yaw: 12, lean: -2, side: 5, hx: 0.03, hy: 0.7, head: 4, headYaw: -26, elbow: -0.6 },
  { az: 104, el: 2, ext: 0.4, wz: 58, we: 8, yaw: 18, lean: 14, side: 4, hx: 0.06, hy: 0.66, head: -6, headYaw: -42, elbow: 0 },
  { az: 84, el: -44, ext: 0.44, wz: 50, we: 0, yaw: 12, lean: 24, side: 4, hx: 0.05, hy: 0.62, head: -16, headYaw: -30, elbow: 0.5 },
  { az: 0, el: -62, ext: 0.46, wz: 0, we: 18, yaw: 0, lean: 30, side: 0, hx: 0, hy: 0.62, head: -24, headYaw: 0 },
  { az: -84, el: -44, ext: 0.44, wz: -50, we: 0, yaw: -12, lean: 24, side: -4, hx: -0.05, hy: 0.62, head: -16, headYaw: 30 },
  { az: -104, el: 2, ext: 0.4, wz: -58, we: 8, yaw: -18, lean: 14, side: -4, hx: -0.06, hy: 0.66, head: -6, headYaw: 42 },
  { az: -58, el: 56, ext: 0.42, wz: -46, we: 24, yaw: -12, lean: -2, side: -5, hx: -0.03, hy: 0.7, head: 4, headYaw: 26 }
];
const at = (k) => ({ ...ROUND[(k + 8) % 8], grip: 0.3, feet: FEET });

// Through the middle with her arms out and all her weight behind it, and on to the far end, where she turns the axe over for
// the cut back.
const cut = (k) => choreo(KITS.axe, 0.5, [
  [0.12, at(k)],
  [0.36, { az: 0, el: ROUND[k].el > 80 || ROUND[k].el < -60 ? 0 : 4, ext: 0.58, wz: 0, we: 0, yaw: 0, lean: 24, side: 0, hx: 0, hy: 0.62, head: -12, headYaw: 0 }],
  [0.62, at(k + 4)]
], { from: at(k), end: at(k + 4), ahead: [0.58, 1] });

export const ANNIHILATE_CLIPS = {
  annihilate_stance: choreo(KITS.axe, 1, ROUND.slice(1).map((_, i) => [(i + 1) / 8, at(i + 1)]), { from: at(0), loop: true, samples: 64, lag: 0, ahead: [-1, 0] }),
  ...Object.fromEntries(ROUND.map((_, k) => [`annihilate_cut_${k}`, cut(k)]))
};
