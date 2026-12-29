// gaits.js: how she stands and walks with each weapon, in two moods. `proud`: upright, chin up, whatever she carries.
// `fierce` (over half Rage, render/poser.js): low, head first, shoulders rolling. Her run and sprint are in running.js.
import { choreo, gait } from '../choreo.js';
import { KITS } from './kits.js';
const D = Math.PI / 180;
const ring = (n, f) => Array.from({ length: n + 1 }, (_, i) => ({ t: i / n, ball: f(i / n) }));

const FEET = {
  proud: { walk: gait({ stride: 0.36, duty: 0.55, kick: 0.16, knee: 0.16, width: 0.06 }) },
  fierce: { walk: gait({ stride: 0.44, duty: 0.54, kick: 0.2, knee: 0.22, width: 0.14 }) }
};
// The body in a step cycle. yaw: the shoulders turn against the legs. bob: how far she drops into each step (mid: how high she rises
// over the standing leg instead). side, hx: over the foot
// she stands on. The left foot lands at t = 0.
const BODY = {
  proud: {
    walk: { dur: 0.92, speed: 3, lean: 0, head: -7, hy: 0.885, mid: 0.935, yaw: 7, side: 3, hx: 0.035 }
  },
  fierce: {
    walk: { dur: 0.8, speed: 3, lean: 17, head: -20, hy: 0.77, bob: 0.035, yaw: 17, side: 7, hx: 0.05 }
  }
};
// The free arm, [forward, back] at t = 0.5 and 0: it swings against the leg on its side. az2 el2 ext2.
const ARM = {
  proud: { walk: [[34, -46, 0.44], [112, -58, 0.46]] },
  fierce: { walk: [[26, -34, 0.46], [116, -40, 0.5]] }
};
// Standing tall, both legs long: the weight on one, the other set out to the side. [left, right] ankles.
const TALL_R = [[0.2, 0.07, 0.1], [-0.12, 0.07, -0.05]], TALL_L = [[0.12, 0.07, -0.05], [-0.2, 0.07, 0.1]], APART = [[0.25, 0.07, 0.02], [-0.25, 0.07, -0.02]];
// Low and wide, ready to spring.
const PROWL_L = [[0.3, 0.07, 0.36], [-0.32, 0.07, -0.3]], PROWL_R = [[0.32, 0.07, -0.3], [-0.3, 0.07, 0.36]], CROUCH = [[0.38, 0.07, 0.06], [-0.38, 0.07, -0.06]];
const HIP = { az2: 78, el2: -60, ext2: 0.31 };   // the free hand on her hip

// Per weapon and mood: `hold` is where the weapon is in every clip; idle changes it. `keys`: idle keys.
// mode: how many hands ('two' only where named). balls: the path of the ball. swing: the right arm swings too (dual).
const W = {
  whip: {
    proud: {
      hold: { az: -58, el: -52, ext: 0.4, wz: 30, we: 0 }, idle: { ...HIP, yaw: 8, side: 4, hx: -0.03, hz: -0.05, feet: TALL_R },
      keys: [[0.3, { side: 6, yaw: 4 }], [0.45, { wz: 60, we: 40 }], [0.55, { wz: 10, we: 0 }], [0.75, { side: 5 }]]
    },
    fierce: {
      hold: { az: -96, el: -26, ext: 0.52, wz: -10, we: 0 }, idle: { az: -66, el: -34, az2: 44, el2: -30, ext2: 0.46, yaw: 20, feet: PROWL_R },
      keys: [[0.25, { wz: 60, we: 10 }], [0.4, { wz: -40, we: 0 }], [0.6, { wz: 50 }], [0.78, { wz: -30 }]]
    }
  },
  polearm: {
    // Upright behind her straight arm, like a guard on parade.
    proud: {
      hold: { az: -92, el: -60, ext: 0.56, wz: -50, we: 142 }, idle: { ...HIP, yaw: -6, side: 0, hx: 0, feet: APART },
      keys: [[0.4, { side: 2 }], [0.6, { headYaw: 14 }], [0.8, { headYaw: 0 }]]
    },
    // Levelled at someone, like a lance.
    fierce: {
      hold: { az: -74, el: -40, ext: 0.44, wz: 72, we: 42 }, idle: { az2: 40, el2: -20, ext2: 0.46, yaw: -18, feet: PROWL_L },
      keys: [[0.3, { ext: 0.5, wz: 76 }], [0.45, { ext: 0.38 }], [0.7, { wz: 66, we: 48 }]]
    }
  },
  dualKnife: {
    proud: {
      hold: { az: -58, el: -56, ext: 0.44, wz: 40, we: 30, az2: 58, el2: -56, ext2: 0.44, wz2: -40, we2: 30 }, idle: { yaw: -8, side: -4, hx: 0.03, hz: -0.05, feet: TALL_L, we2: 30 },
      keys: [[0.3, { side: -6 }], [0.42, { el2: -34, ext2: 0.4, we2: 30 }], [0.54, { we2: 210 }], [0.66, { we2: 390, el2: -34 }], [0.8, { el2: -56, we2: 390 }]], end: { we2: 390 },
      swing: true
    },
    fierce: {
      hold: { az: -40, el: -16, ext: 0.46, wz: 60, we: 40, az2: 40, el2: -16, ext2: 0.46, wz2: -60, we2: 40 }, idle: { yaw: -14, feet: CROUCH, az: -34, az2: 38 },
      keys: [[0.22, { ext: 0.38, ext2: 0.5, side: 5 }], [0.36, { ext: 0.5, ext2: 0.38, side: -5 }], [0.6, { ext: 0.4, ext2: 0.48, side: 4 }], [0.8, { ext: 0.48, ext2: 0.4 }]],
      swing: true
    }
  },
  hand: {
    // Both fists on her hips: she does not need it anyway.
    proud: {
      hold: { az: -66, el: -46, ext: 0.44, wz: 30, we: -20, az2: 66, el2: -46, ext2: 0.44, wz2: -30, we2: -20 }, idle: { az: -76, el: -60, ext: 0.31, wz: 60, az2: 76, el2: -60, ext2: 0.31, wz2: -60, yaw: 8, side: 4, hx: -0.03, hz: -0.05, feet: TALL_R },
      keys: [[0.3, { side: 6, yaw: 4 }], [0.5, { headYaw: -14 }], [0.7, { headYaw: 0, side: 5 }]],
      swing: true
    },
    // A boxer, bouncing on her toes.
    fierce: {
      hold: { az: -18, el: 4, ext: 0.34, wz: 8, we: 52, az2: 18, el2: 8, ext2: 0.44, wz2: -8, we2: 46 }, idle: { yaw: -20, feet: PROWL_L },
      keys: [[0.12, { hy: 0.74 }], [0.25, { hy: 0.8, ext2: 0.5 }], [0.37, { hy: 0.74, ext2: 0.42 }], [0.5, { hy: 0.8, side: 5 }], [0.62, { hy: 0.74, ext: 0.4 }], [0.75, { hy: 0.8, side: -5, ext: 0.32 }], [0.88, { hy: 0.74 }]],
      swing: true
    }
  },
  rpg: {
    proud: {
      hold: { az: -46, el: 26, ext: 0.3, wz: 40, we: -8 }, idle: { ...HIP, yaw: -8, side: -4, hx: 0.03, hz: -0.05, feet: TALL_L },
      keys: [[0.4, { side: -6 }], [0.5, { ext: 0.34, el: 36 }], [0.58, { ext: 0.29, el: 24, hy: 0.92 }], [0.8, { side: -4 }]]
    },
    fierce: {
      hold: { az: -34, el: -16, ext: 0.36, wz: 30, we: 20 }, idle: { az2: 10, el2: -10, ext2: 0.46, yaw: -20, feet: PROWL_L },
      keys: [[0.3, { wz: 44, we: 14 }], [0.5, { wz: 20, we: 26 }], [0.75, { wz: 40 }]]
    }
  },
  bow: {   // az.. is the string hand, az2.. the bow
    proud: {
      hold: { az: -66, el: -56, ext: 0.4, wz: 0, we: 20, az2: 58, el2: -50, ext2: 0.46, wz2: -20, we2: 30, cant2: -40 }, idle: { yaw: -10, side: -3, hx: 0.03, hz: -0.05, feet: TALL_L },
      keys: [[0.3, { az: 6, el: -26, ext: 0.36, side: -5 }], [0.42, { az: 0, el: -24 }], [0.6, { az: -66, el: -56 }], [0.8, { side: -3 }]],
      swing: true
    },
    fierce: {
      hold: { az: -10, el: -14, ext: 0.34, wz: 0, we: 10, az2: 16, el2: -16, ext2: 0.54, wz2: -6, we2: 6, cant2: -30 }, idle: { yaw: -30, feet: PROWL_L },
      keys: [[0.3, { ext: 0.28, az2: 24 }], [0.5, { ext: 0.36, az2: 8, el2: -10 }], [0.75, { ext: 0.3, az2: 20 }]]
    }
  },
  ballAndChain: {
    // The chain over her shoulder in one hand, the ball swinging at her back: it weighs nothing to her.
    proud: {
      hold: { az: -36, el: 30, ext: 0.28, wz: -110, we: -30 }, idle: { ...HIP, yaw: -4, side: 0, hx: 0, lean: 2, feet: APART },
      keys: [[0.35, { side: 2 }], [0.5, { ext: 0.32, el: 38 }], [0.6, { ext: 0.27, el: 28 }], [0.8, { side: 0 }]],
      balls: { idle: ring(12, (u) => [-0.26 + 0.05 * Math.sin(u * 360 * D), 0.82, -0.5]), walk: ring(12, (u) => [-0.24 + 0.1 * Math.sin(u * 360 * D), 0.84 + 0.02 * Math.cos(u * 720 * D), -0.52]) }
    },
    // It never stops: a wheel at her side.
    fierce: {
      hold: { az: -78, el: 0, ext: 0.5, wz: 0, we: 0 }, idle: { az2: 40, el2: -20, ext2: 0.46, yaw: -8, feet: CROUCH }, keys: [[0.25, { el: 12 }], [0.5, { el: 0 }], [0.75, { el: -12 }]],
      balls: { idle: wheel(12, 1), walk: wheel(12, 1) }
    }
  },
  axe: {
    proud: {
      hold: { az: -48, el: -4, ext: 0.32, wz: -92, we: 48 }, idle: { ...HIP, yaw: -8, side: -4, hx: 0.03, hz: -0.05, feet: TALL_L },
      keys: [[0.4, { side: -6 }], [0.5, { we: 62, el: 2 }], [0.6, { we: 44, el: -6 }], [0.8, { side: -3 }]]
    },
    // Low at her side in both hands, the head already swung back.
    fierce: {
      mode: 'two', hold: { az: -66, el: -34, ext: 0.4, wz: -60, we: 20, grip: 0.34 }, idle: { yaw: -26, feet: PROWL_L },
      keys: [[0.3, { az: -72, wz: -70 }], [0.5, { az: -58, wz: -46, we: 30 }], [0.75, { az: -70, wz: -66 }]]
    }
  }
};
function wheel(n, turns) { return ring(n, (u) => [-0.86, 1.18 + 0.86 * Math.sin(-u * 360 * D * turns), 0.12 + 0.86 * Math.cos(u * 360 * D * turns)]); }

// The keys of a step cycle: the second half mirrors the first.
function steps(b, arm, right) {
  const put = (o, a) => { if (a) { o.az2 = a[0]; o.el2 = a[1]; o.ext2 = a[2]; } return o; };
  const putR = (o, a) => { if (a) { o.az = -a[0]; o.el = a[1]; o.ext = a[2]; } return o; };
  const low = { side: b.side, hx: b.hx }, drop = b.mid ? { hy: b.mid } : { hy: b.hy - b.bob, lean: b.lean + b.bob * 60 };
  const up = b.mid ? null : { hy: b.hy + b.bob, lean: b.lean }, at = b.mid ? 0.26 : 0.16;
  return {
    from: putR(put({ yaw: b.yaw, hy: b.hy, side: 0, hx: 0, lean: b.lean, head: b.head }, arm && arm[1]), right && right[0]),
    keys: [[at, { ...low, ...drop }], ...(up ? [[0.36, up]] : []),
      [0.5, putR(put({ yaw: -b.yaw, hy: b.hy, side: 0, hx: 0 }, arm && arm[0]), right && right[1])],
      [0.5 + at, { side: -b.side, hx: -b.hx, ...drop }], ...(up ? [[0.86, up]] : [])]
  };
}

const out = {};
const IDLE = { proud: { dur: 3, lean: 0, head: -7, hy: 0.942 }, fierce: { dur: 1.3, lean: 26, head: -28, hy: 0.69 } };
const NAME = { proud: (s) => s, fierce: (s) => `fierce${s[0].toUpperCase()}${s.slice(1)}` };
for (const [id, moods] of Object.entries(W)) for (const [mood, w] of Object.entries(moods)) {
  const kit = KITS[id], base = { az2: 60, el2: -50, ext2: 0.4, ...kit.guard, ...w.hold };
  const kitFor = (mode) => ({ ...kit, mode: kit.mode === 'dual' ? 'dual' : mode || 'one', follow: 0.25, guard: base });
  const I = IDLE[mood];
  // Standing: slow and tall, or heaving for breath.
  const heave = mood === 'fierce' ? [[0.25, { hy: I.hy - 0.03, lean: I.lean + 5 }], [0.5, { hy: I.hy, lean: I.lean }], [0.75, { hy: I.hy - 0.03, lean: I.lean + 5 }]] : [[0.5, { hy: I.hy - 0.01 }]];
  out[`${id}_${NAME[mood]('idle')}`] = choreo(kitFor(w.mode), I.dur, [...w.keys, ...heave].sort((a, b) => a[0] - b[0]),
    { loop: true, from: { ...base, side: 0, hx: 0, lean: I.lean, head: I.head, hy: I.hy, ...w.idle }, end: w.end, balls: w.balls && w.balls.idle });
  const b = BODY[mood].walk, arm = ARM[mood].walk, dual = kit.mode === 'dual', two = w.mode === 'two' && !dual;
  const s = steps(b, two || (dual && !w.swing) || id === 'bow' ? null : arm, w.swing ? arm : null);
  out[`${id}_${NAME[mood]('walk')}`] = choreo(kitFor(w.mode), b.dur, s.keys,
    { loop: true, from: { ...base, feet: 'square', ...s.from }, gait: FEET[mood].walk, balls: w.balls && w.balls.walk, speed: b.speed });
}
export const GAIT_CLIPS = out;

// The way she stands with a weapon, for clips that start and end there (taunts.js). `two`: both hands on it.
export function standing(id, mood, two) {
  const w = W[id][mood], kit = KITS[id], I = IDLE[mood];
  const guard = { az2: 60, el2: -50, ext2: 0.4, ...kit.guard, ...w.hold, side: 0, hx: 0, lean: I.lean, head: I.head, hy: I.hy, ...w.idle };
  return { kit: { ...kit, mode: kit.mode === 'dual' ? 'dual' : two ? 'two' : 'one', follow: 0.3, guard }, balls: w.balls && w.balls.idle };
}
