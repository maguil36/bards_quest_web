// whip.js: the 13 whip attack clips, named by the `clip` field in data/weapons/whip.js.
// Paths are where the handle goes. The rope's tip follows TIPS during the lash and physics otherwise. Frames: [head, direction, body options].
import { attack, mirrorAttack } from './frames.js';
import { whip } from '../../data/weapons/whip.js';

const W = { two: false };
const LUNGE = { 'foot.R': [-0.12, 0.07, 0.5], 'foot.L': [0.12, 0.07, -0.05] };

const L1 = { w: [[-0.7, 1.5, -0.2], [-0.4, 0.1, 0.9], { yaw: -22, lean: 4, hL: [-0.1, 1.35, 0.5] }],
  c: [[-0.3, 1.4, 0.4], [-0.2, -0.05, 0.98], { yaw: -6 }],
  h: [[0.7, 1.3, 0.7], [0.4, -0.2, 0.9], { yaw: 24, lean: 8 }] };
const L3 = { w: [[-0.8, 1.6, 0.0], [0, 0.3, 1], { yaw: -40 }],
  c: [[0, 1.4, 0.9], [0, 0, 1], { yaw: 0 }],
  h: [[0.8, 1.2, 0.4], [0.7, -0.2, 0.7], { yaw: 44, lean: 8 }] };
const L4 = { w: [[0.3, 2.0, -0.6], [0, 0.7, 0.7], { yaw: -12, lean: -8 }],
  c: [[0.2, 1.8, 0.0], [0, 0.4, 0.9], { yaw: 0 }],
  h: [[0.4, 0.2, 1.3], [0.1, -0.7, 0.7], { yaw: 6, lean: 28, hipY: 0.8, feet: LUNGE }] };
const H1 = { w: [[-0.3, 1.35, -0.3], [0, 0.1, 1], { yaw: -8, lean: -4 }],
  c: [[0.1, 1.3, 0.9], [0, 0, 1], { yaw: 6, lean: 14 }],
  h: [[-0.2, 1.25, 0.6], [0, 0, 1], { yaw: -4, lean: -6 }] };
const H2 = { w: [[-0.2, 2.3, -0.4], [0, 0.6, 0.8], { yaw: -14, lean: -6 }],
  c: [[0.1, 2.1, 0.2], [0, 0.5, 0.87], { yaw: 6, lean: 8 }],
  h: [[0.2, 1.3, 1.4], [0, -0.1, 1], { yaw: 14, lean: 24, hipY: 0.86, feet: LUNGE }] };
const E1 = { w: [[0.8, 1.1, 0.3], [0.4, 0.1, 0.9], { yaw: 30, lean: 6 }],
  c: [[0.3, 1.2, 0.9], [0, 0, 1], { yaw: 14 }],
  h: [[-0.9, 1.0, 0.4], [-0.5, -0.1, 0.85], { yaw: -30, lean: 10 }] };
const E2 = { w: [[-1.0, 1.5, 0.0], [-0.4, 0.3, 0.9], { yaw: -60, lean: 4 }],
  c: [[0.0, 1.5, 0.9], [0, 0, 1], { yaw: -10 }],
  h: [[1.0, 1.3, 0.1], [0.5, -0.1, 0.85], { yaw: 60, lean: 6 }] };
const LA = { w: [[0.4, 0.3, -0.2], [0.2, 0.2, 0.95], { yaw: 14, lean: -6, hipY: 0.8 }],
  c: [[0.1, 0.5, 0.4], [0.05, 0.4, 0.9], { yaw: 4 }],
  h: [[-0.2, 2.3, 0.7], [-0.1, 0.8, 0.5], { yaw: -10, lean: -14, hipY: 0.9 }] };
const A1 = { w: [[-0.6, 2.0, -0.2], [-0.2, 0.6, 0.8], { yaw: -14, lean: -8 }],
  c: [[-0.1, 1.7, 0.3], [0.1, 0.3, 0.95], { yaw: 6 }],
  h: [[0.6, 1.2, 0.9], [0.3, -0.2, 0.9], { yaw: 22, lean: 12 }] };
const AS = { w: [[0.2, 2.3, -0.3], [0, 0.6, 0.8], { yaw: 0, lean: -10 }],
  c: [[0.1, 2.0, 0.0], [0, 0.2, 0.98], { yaw: 0, lean: -4 }],
  h: [[0.2, 0.3, 1.0], [0, -0.9, 0.4], { yaw: 0, lean: 30, hipY: 0.9 }] };
const SW = { w: [[0.6, 1.6, -0.2], [0.4, 0.2, 0.85], { yaw: 18 }],
  c: [[0.1, 1.4, 0.4], [0.1, 0, 0.98], { yaw: 4 }],
  h: [[-0.6, 1.2, 0.6], [-0.4, -0.2, 0.9], { yaw: -22, lean: 6 }] };

const spec = { whip_L1: L1, whip_L2: mirrorAttack(L1), whip_L3: L3, whip_L4: L4, whip_H1: H1, whip_H2: H2,
  whip_E1: E1, whip_E2: E2, whip_LA: LA, whip_A1: A1, whip_A2: mirrorAttack(A1), whip_AS: AS, whip_SW: SW };

// Where the tip flies: [from angle, to angle, height at the start, height at the end]. Degrees, 0 ahead, positive to
// her left. The distance is the move's own reach, so the lash you see is the lash that hits.
const TIPS = {
  L1: [-35, 35, 1.4, 1.0], L2: [35, -35, 1.4, 1.0], L3: [-180, 180, 1.1, 1.1], L4: [-12, 12, 3.2, 0.1],
  H1: [-6, 0, 1.4, 1.1], H2: [-30, 30, 2.6, 0.8], E1: [60, -60, 1.1, 0.9], E2: [-180, 180, 1.4, 1.0],
  LA: [-10, 5, 0.1, 3.6], A1: [-45, 45, 1.6, 0.6], A2: [180, -180, 0.9, 0.9], AS: [-10, 10, 2.8, -0.6], SW: [90, -90, 1.2, 1.0]
};
const tipAt = (deg, r, y) => [r * Math.sin((deg * Math.PI) / 180), y, r * Math.cos((deg * Math.PI) / 180)];

function tipTrack(move, [a0, a1, y0, y1]) {
  const reach = whip.moves[move].reach;
  const wide = Math.abs(a1 - a0) > 90;
  // Coil behind her, unroll, sweep at full reach, then start to fall back in.
  const out = [{ t: 0.12, ball: tipAt(a0 + 180, reach * 0.35, 1.6) }];
  if (!wide) out.push({ t: 0.28, ball: tipAt(a0, reach * 0.45, y0 + 0.5) });
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 30) + 1);
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    out.push({ t: 0.35 + 0.15 * f, ball: tipAt(a0 + (a1 - a0) * f, reach * (wide ? 1 : 0.8 + 0.2 * f), y0 + (y1 - y0) * f) });
  }
  out.push({ t: 0.62, ball: tipAt(a1, reach * 0.6, 0.4) });
  return out;
}

export const WHIP_CLIPS = Object.fromEntries(Object.entries(spec).map(([k, f]) => {
  const move = k.slice('whip_'.length);
  return [k, { ...attack(W, f), balls: tipTrack(move, TIPS[move]) }];
}));
