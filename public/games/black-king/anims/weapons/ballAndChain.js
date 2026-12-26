// ballAndChain.js: the 13 ball and chain attack clips, named by the `clip` field in data/weapons/ballAndChain.js.
// Two hands on a short haft. Each frame has the haft hand position, and the ball's track (`ball`, character space,
// metres) so the rig can place the ball at the move's reach on contact. Ball keys are sampled by rig.js.
import { READY, key, clip } from '../author.js';
import { frame } from './frames.js';

const W = { two: true, rR: 0, rL: 0.4 };
const DEG = Math.PI / 180;
const polar = (th, r, y) => [r * Math.sin(th * DEG), y, r * Math.cos(th * DEG)];
const PLANT = { 'foot.R': [-0.28, 0.07, -0.02], 'foot.L': [0.28, 0.07, 0.1] };
const STEP_L = { 'foot.R': [-0.3, 0.07, -0.25], 'foot.L': [0.3, 0.07, 0.5] };   // weight to the front on the left
const STEP_R = { 'foot.R': [-0.3, 0.07, 0.5], 'foot.L': [0.3, 0.07, -0.25] };   // weight to the front on the right
const TUCK = { 'foot.R': [-0.2, 0.6, 0.35], 'foot.L': [0.2, 0.6, 0.2] };         // knees up in the air

// A pose on the swing circle. th: degrees, 0 is straight ahead, positive is her left. The haft hand sits at hr
// (metres from her middle) and hy (height). The ball is at r and y, or at `at` (absolute point), unless noBall. Roll leans her away from the ball.
export function on(t, th, o = {}) {
  const H = polar(th, o.hr ?? 0.55, o.hy ?? 1.1);
  const B = o.noBall ? null : o.at ? o.at.slice() : polar(th, o.r ?? 4.2, o.y ?? 0.9);
  const n = B ? [B[0] - H[0], B[1] - H[1], B[2] - H[2]] : [Math.sin(th * DEG), 0, Math.cos(th * DEG)];
  const roll = o.roll ?? (th / 120) * 10;
  const spec = frame(W, H, n, { yaw: o.yaw ?? th * 0.3, lean: o.lean ?? 6, roll, hipY: o.hipY ?? 0.9, feet: o.feet || PLANT });
  return { t, spec, ball: B, ease: o.ease || 'inOut' };
}

// A swing from th0 to th1 between t0 and t1, one key every 30 degrees so the ball follows the circle, not a chord.
// a and b are option objects; numbers in between are interpolated.
export function sweep(t0, t1, th0, th1, a = {}, b = a) {
  const n = Math.max(2, Math.ceil(Math.abs(th1 - th0) / 30) + 1);
  const keys = [];
  const names = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  for (let j = 0; j < n; j++) {
    const f = j / (n - 1);
    const o = {};
    for (const k of names) {
      const va = a[k], vb = b[k];
      o[k] = typeof va === 'number' && typeof vb === 'number' ? va + (vb - va) * f : (f < 0.5 ? (va ?? vb) : (vb ?? va));
    }
    o.ease = 'linear';
    keys.push(on(t0 + (t1 - t0) * f, th0 + (th1 - th0) * f, o));
  }
  return keys;
}

const rest = (t, ease = 'inOut') => ({ t, spec: READY, ball: null, ease });

// Build a clip from pose entries (each with t, spec, ball, ease). Duration 1, like the other attack clips.
export function build(frames) {
  return clip(1, frames.map((f) => {
    const k = key(f.t, f.spec, f.ease);
    if (f.ball) k.ball = f.ball;
    return k;
  }));
}

// Lights. Start-ups 0.45-0.6 s. Contact is the sweep between 0.35 and 0.5 of the clip.
const L1 = build([rest(0, 'out'), on(0.18, -150, { r: 3.6, y: 1.3, lean: -8, hipY: 0.86 }),
  ...sweep(0.35, 0.5, -110, 110, { y: 0.9, feet: STEP_L, lean: 4 }, { y: 0.9, feet: STEP_L, lean: 8 }),
  on(0.7, 150, { r: 3.8, y: 1.0, lean: 8, feet: PLANT }), rest(1)]);
const L2 = build([rest(0, 'out'), on(0.18, 150, { r: 3.6, y: 1.4, lean: -8, hipY: 0.86 }),
  ...sweep(0.35, 0.5, 115, -115, { y: 0.8, feet: STEP_R, lean: 4 }, { y: 0.8, feet: STEP_R, lean: 8 }),
  on(0.7, -150, { r: 3.8, y: 1.0, lean: 8, feet: PLANT }), rest(1)]);
const L3 = build([rest(0, 'out'), on(0.18, -170, { r: 3.4, y: 1.2, lean: -6, hipY: 0.86 }),
  ...sweep(0.35, 0.5, -150, 150, { y: 1.0, lean: 4 }, { y: 1.0, lean: 6 }),
  on(0.7, 170, { r: 3.8, y: 1.0, lean: 8 }), rest(1)]);
const L4 = build([rest(0, 'out'), on(0.2, -170, { r: 2.6, y: 2.8, hy: 2.1, lean: -14, hipY: 0.84, feet: STEP_L }),
  ...sweep(0.35, 0.5, -170, 170, { y: 1.1, lean: 6, feet: STEP_L }, { y: 1.0, lean: 10, feet: PLANT }),
  on(0.75, 90, { r: 3.4, y: 0.5, lean: 12 }), rest(1)]);

// Heavies. Start-ups 0.8-1.1 s. The ball loads high, then crashes through the contact arc.
const H1 = build([rest(0, 'out'), on(0.22, -160, { r: 3.4, y: 2.4, hy: 2.1, lean: -14, hipY: 0.82 }),
  ...sweep(0.35, 0.5, -100, 60, { y: 0.5, r: 4.2, hy: 0.9, lean: 10, feet: STEP_L }, { y: 0.45, r: 4.3, hy: 0.9, lean: 14, feet: STEP_L }),
  on(0.75, 110, { r: 3.6, y: 0.4, lean: 14, hipY: 0.84 }), rest(1)]);
const H2 = build([rest(0, 'out'), on(0.25, -120, { r: 2.2, y: 3.4, hy: 2.1, lean: -20, hipY: 0.8 }),
  ...sweep(0.35, 0.5, -150, 150, { y: 0.5, r: 4.4, hy: 1.0, lean: 10, hipY: 0.84, feet: STEP_L },
    { y: 0.5, r: 4.4, hy: 1.0, lean: 12, hipY: 0.84, feet: STEP_R }),
  on(0.8, 170, { r: 3.8, y: 0.3, lean: 12, hipY: 0.84 }), rest(1)]);
const E1 = build([rest(0, 'out'), on(0.25, 0, { r: 2.2, y: 3.0, hy: 2.1, lean: -16, hipY: 0.84 }),
  ...sweep(0.35, 0.5, -40, 40, { y: 0.35, r: 4.0, hy: 0.9, lean: 20, hipY: 0.8 }, { y: 0.35, r: 4.0, hy: 0.9, lean: 20, hipY: 0.8 }),
  on(0.75, 60, { r: 3.6, y: 0.3, lean: 16 }), rest(1)]);
const E2 = build([rest(0, 'out'), on(0.25, -120, { r: 2.6, y: 3.2, hy: 2.1, lean: -14, hipY: 0.84 }),
  ...sweep(0.35, 0.5, -170, 170, { y: 1.6, r: 4.6, lean: 8, feet: STEP_L }, { y: 1.0, r: 4.4, lean: 12, feet: PLANT }),
  on(0.75, 120, { r: 3.8, y: 0.5, lean: 10 }), rest(1)]);

// Launcher: a low scoop behind, then the ball rises through the arc and lofts her target.
const LA = build([rest(0, 'out'), on(0.22, -170, { r: 3.2, y: 0.2, hy: 0.9, lean: -10, hipY: 0.8 }),
  ...sweep(0.35, 0.5, -30, 30, { y: 0.4, r: 4.0, hy: 1.0, lean: -6, feet: STEP_L }, { y: 2.8, r: 3.8, hy: 1.9, lean: 10, feet: STEP_L }),
  on(0.75, 60, { r: 3.0, y: 3.2, hy: 2.0, lean: 4 }), rest(1)]);

// Air strings: knees up, the ball hangs out to the side and flies round.
const A1 = build([rest(0, 'out'), on(0.18, -150, { r: 3.6, y: 1.4, lean: -6, hipY: 1.0, feet: TUCK }),
  ...sweep(0.35, 0.5, -110, 110, { y: 1.1, hipY: 1.0, feet: TUCK, lean: 4 }, { y: 1.1, hipY: 1.0, feet: TUCK, lean: 8 }),
  on(0.7, 150, { r: 3.8, y: 1.2, hipY: 1.0, feet: TUCK }), rest(1)]);
const A2 = build([rest(0, 'out'), on(0.18, 150, { r: 3.6, y: 1.4, lean: -6, hipY: 1.0, feet: TUCK }),
  ...sweep(0.35, 0.5, 110, -110, { y: 1.1, hipY: 1.0, feet: TUCK, lean: 4 }, { y: 1.1, hipY: 1.0, feet: TUCK, lean: 8 }),
  on(0.7, -150, { r: 3.8, y: 1.2, hipY: 1.0, feet: TUCK }), rest(1)]);

// Air slam: the ball goes up over her head and falls on the spot in front, a meteor.
const AS = build([rest(0, 'out'), on(0.25, 0, { r: 1.2, y: 3.4, hy: 2.1, lean: -20, hipY: 1.0, feet: TUCK }),
  on(0.5, 0, { r: 2.2, y: 0.3, hy: 0.9, lean: 30, hipY: 0.78, feet: STEP_L, ease: 'in' }),
  on(0.75, 0, { r: 2.4, y: 0.3, hy: 0.9, lean: 22, hipY: 0.8, feet: STEP_L }), rest(1)]);

// Swap: a quick half-turn of the ball from her right to her left.
const SW = build([rest(0, 'out'), on(0.18, -100, { r: 3.5, y: 1.2, lean: -6 }),
  ...sweep(0.35, 0.5, -70, 70, { y: 0.9, r: 4.0, lean: 4, feet: STEP_L }, { y: 0.9, r: 4.0, lean: 8, feet: STEP_L }),
  on(0.7, 110, { r: 3.6, y: 1.1, lean: 6 }), rest(1)]);

export const BALL_AND_CHAIN_CLIPS = {
  ballAndChain_L1: L1, ballAndChain_L2: L2, ballAndChain_L3: L3, ballAndChain_L4: L4,
  ballAndChain_H1: H1, ballAndChain_H2: H2, ballAndChain_E1: E1, ballAndChain_E2: E2,
  ballAndChain_LA: LA, ballAndChain_A1: A1, ballAndChain_A2: A2, ballAndChain_AS: AS, ballAndChain_SW: SW,
};
