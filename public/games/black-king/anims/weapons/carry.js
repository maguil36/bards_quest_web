// carry.js: how she moves with each weapon when she is not attacking. For every weapon: idle, run, ninja (the ninja run),
// guard (Avenge held), block (a blow on the guard), deflect (a shot on the guard), runDeflect (a shot during the ninja run,
// played on the upper body only), jump, rise, fall, hover, land, hurt and three taunts.
import { choreo, gait } from '../choreo.js';
import { KITS } from './kits.js';
const D = Math.PI / 180;
const loop = (kit, dur, keys, from, o = {}) => choreo(kit, dur, keys, { loop: true, from, ...o });
const ring = (n, f) => Array.from({ length: n + 1 }, (_, i) => ({ t: i / n, ball: f(i / n) }));

const RUN = gait({ stride: 0.46, duty: 0.36, kick: 0.46, knee: 0.34 });
const NINJA = gait({ stride: 0.66, duty: 0.3, kick: 0.5, knee: 0.3, bias: -0.06 });
const LUG = gait({ stride: 0.38, duty: 0.46, kick: 0.24, knee: 0.22, width: 0.14 });
const STROLL = gait({ stride: 0.3, duty: 0.56, kick: 0.12, knee: 0.1, width: 0.12 });
// Shoulders and hips against the legs. The left foot lands at t = 0.
const sway = (yaw, y0, bob, rest = {}) => [[0.18, { hy: y0 - bob }], [0.25, { yaw: 0 }], [0.4, { hy: y0 + bob }], [0.5, { yaw: yaw, hy: y0 }], [0.68, { hy: y0 - bob }], [0.75, { yaw: 0 }], [0.9, { hy: y0 + bob }]].map(([t, f]) => [t, { ...f, ...(rest[t] || {}) }]);

// Per weapon: `one` is the kit for clips where the left hand is free. run / ninja / guard are the poses (fields of choreo.js).
const W = {
  whip: {
    idle: [3, [[0.3, { hx: 0.03, side: -5, az: -44, wz: 60, hy: 0.86 }], [0.42, { we: 50 }], [0.5, { we: 0, wz: 20 }], [0.58, { we: 44, wz: 60 }], [0.75, { hx: 0.02, side: -4, we: 20 }]]],
    run: { az: -96, el: -38, ext: 0.44, wz: -30, we: -10, az2: 40, el2: -20, ext2: 0.38, lean: 16 }, arm: { 0.25: { az2: 80, el2: -34 }, 0.5: { az2: 120, el2: -40 }, 0.75: { az2: 80, el2: -34 } },
    ninja: { az: -136, el: -8, ext: 0.5, wz: -20, we: 0, az2: 138, el2: -6, ext2: 0.5, lean: 40 },
    // The whip is spun into a wheel in front of her: nothing gets through the blur.
    guard: { az: -14, el: 14, ext: 0.48, wz: 14, we: -10, az2: 70, el2: -30, ext2: 0.36, yaw: -10, lean: 10, hy: 0.78, feet: 'ready' }, guardDur: 0.34,
    guardKeys: [[0.25, { el: 20, az: -20 }], [0.5, { el: 14, az: -26 }], [0.75, { el: 8, az: -20 }]],
    guardBalls: ring(24, (u) => [-0.1 + Math.cos(u * 360 * D) * 1.05, 1.2 + Math.sin(u * 360 * D) * 1.05, 1.15]),
    // She snatches the shot out of the air with the tip and slings it away behind her.
    deflect: [[0.3, { az: 6, el: 10, ext: 0.56, wz: 0, we: 0, lean: 18, feet: 'lungeR' }], [0.62, { az: -120, el: 60, ext: 0.48, wz: -20, we: 10, lean: -8, yaw: -20 }]],
    deflectTip: [[0, 40, 1.9, 1.4], [0.28, 0, 1.3, 3.2], [0.4, -20, 1.7, 2.4], [0.62, -120, 2.6, 2.6], [0.85, -170, 1.6, 3.4]],
    runDeflect: [[0.3, { az: 40, el: 30, ext: 0.5, wz: 10, lean: 30 }], [0.65, { az: -120, el: 20, ext: 0.5, wz: -20 }]], runTip: [[0, -150, 1, 2], [0.3, 30, 1.7, 2.4], [0.6, -90, 1.6, 2.8], [0.9, -170, 1.1, 3]]
  },
  polearm: {
    idle: [2.6, [[0.35, { hy: 0.78, el: -36, we: 44 }], [0.5, { hy: 0.79, cant: 0 }], [0.7, { hy: 0.81, el: -32, we: 36 }]]],
    run: { az: -84, el: -46, ext: 0.42, wz: -70, we: 34, grip: 0.4, lean: 20, yaw: -10, az2: 40, el2: -10, ext2: 0.4 }, runOne: true, arm: { 0.25: { az2: 76, el2: -30 }, 0.5: { az2: 118, el2: -40 }, 0.75: { az2: 76, el2: -30 } },
    ninja: { az: -128, el: -24, ext: 0.48, wz: -40, we: 14, az2: 138, el2: -6, ext2: 0.5, lean: 42 },
    guard: { az: 0, el: 10, ext: 0.42, wz: 84, we: 34, grip: 0.5, yaw: 0, lean: 8, hy: 0.76, feet: 'lungeL' }, guardDur: 1.6, guardKeys: [[0.5, { hy: 0.75, el: 8 }]],
    // The shaft sweeps across her like a windscreen wiper and knocks the shot out of its way.
    deflect: [[0.12, { wz: 96, we: 16, side: 5 }], [0.36, { wz: 0, we: 72, ext: 0.48, lean: 14, feet: 'deepL' }], [0.62, { az: -20, wz: -70, we: 34, side: -8 }], [0.8, { wz: -20, we: 76 }]],
    runDeflect: [[0.36, { az: 20, el: 16, ext: 0.5, wz: 10, we: 4, lean: 32 }], [0.7, { az: -90, el: 0, wz: -10, we: 10 }]]
  },
  dualKnife: {
    idle: [2.2, [[0.2, { hy: 0.74, side: 3 }], [0.42, { wz2: -44, we2: 30, hy: 0.77 }], [0.56, { we2: 210 }], [0.66, { we2: 390, side: -3, hy: 0.745 }], [0.84, { hy: 0.77 }]], { we2: 390 }],
    run: { az: -34, el: -34, ext: 0.4, wz: 10, we: 30, az2: 100, el2: -44, ext2: 0.42, wz2: 20, we2: 20, lean: 24 }, arm: { 0.25: { az: -76, az2: 70 }, 0.5: { az: -104, el: -44, az2: 34, el2: -30 }, 0.75: { az: -76, az2: 70 } },
    ninja: { az: -138, el: 4, ext: 0.52, wz: -8, we: 4, az2: 138, el2: 4, ext2: 0.52, wz2: 8, we2: 4, lean: 46 },
    guard: { az: 12, el: 10, ext: 0.42, wz: 26, we: 40, az2: -12, el2: 14, ext2: 0.46, wz2: -26, we2: 40, yaw: 0, lean: 14, hy: 0.74, feet: 'ready' }, guardDur: 1.2, guardKeys: [[0.5, { hy: 0.73, el: 8, el2: 12 }]],
    // One blade flicks each shot aside; the other stays up. The second clip uses the other hand.
    deflect: [[0.3, { az: -60, el: 24, ext: 0.52, wz: -20, we: 10, side: -6, lean: 10 }], [0.6, { az: -74, el: 30 }]],
    deflect2: [[0.3, { az2: 60, el2: 24, ext2: 0.52, wz2: 20, we2: 10, side: 6, lean: 10 }], [0.6, { az2: 74, el2: 30 }]],
    runDeflect: [[0.16, { az: 30, el: 20, ext: 0.44, az2: -30, el2: 24, ext2: 0.44, we: 20, we2: 20 }], [0.42, { az: -70, el: 26, ext: 0.54, az2: 70, el2: 26, ext2: 0.54, lean: 34 }], [0.7, { az: -110, az2: 110 }]]
  },
  rpg: {
    idle: [3.2, [[0.3, { hy: 0.86, hx: 0.03 }], [0.5, { hy: 0.85, side: -6 }], [0.56, { hy: 0.9, ext: 0.33, el: 34 }], [0.64, { hy: 0.85, ext: 0.29, el: 24, side: 2 }], [0.8, { hy: 0.87, side: 0 }]]],
    run: { az: -50, el: 28, ext: 0.3, wz: 44, we: -14, az2: 30, el2: 14, ext2: 0.4, lean: 14, side: -4 }, arm: { 0.25: { el: 32 }, 0.5: { el: 26, az2: 34 }, 0.75: { el: 32 } },
    // Tucked under the arm, pointing backwards: she runs as if it were pushing her.
    ninja: { az: -118, el: -28, ext: 0.36, wz: -62, we: 20, az2: 134, el2: -8, ext2: 0.5, lean: 42 },
    guard: { az: -8, el: -6, ext: 0.4, wz: 0, we: 88, az2: 16, el2: 26, ext2: 0.42, yaw: -4, lean: 14, hy: 0.7, feet: 'lungeL' }, guardDur: 1.4, guardKeys: [[0.5, { hy: 0.69 }]],
    // The shot goes in at the front of the tube and comes out as a puff behind her.
    deflect: [[0.22, { az: -34, el: 14, ext: 0.42, wz: 34, we: -14, az2: 4, el2: 8, ext2: 0.48, lean: 14 }], [0.4, { hz: -0.14, lean: -10, ext: 0.34, el: 20 }], [0.66, { hz: 0, lean: 6 }]],
    runDeflect: [[0.3, { az: -20, el: 10, ext: 0.44, wz: 60, we: 10, lean: 30 }], [0.62, { az: -90, el: 10, wz: -40, we: 20 }]]
  },
  bow: {
    idle: [2.8, [[0.25, { hy: 0.86, az: 12, el: -30, ext: 0.36 }], [0.36, { az: -30, el: -26 }], [0.6, { hy: 0.875, az2: 30, cant2: -30 }], [0.8, { az: -24, el: -40, ext: 0.32 }]]],
    run: { az: -30, el: -24, ext: 0.4, az2: 78, el2: -44, ext2: 0.48, wz2: -30, we2: 40, cant2: -70, yaw: -4, lean: 16 }, arm: { 0.25: { az: -76, el: -36 }, 0.5: { az: -112, el: -40 }, 0.75: { az: -76, el: -36 } },
    ninja: { az: -138, el: -4, ext: 0.5, wz: 0, we: 0, az2: 132, el2: -10, ext2: 0.5, wz2: 10, we2: 0, cant2: -84, yaw: 0, lean: 42 },
    guard: { az: -40, el: -10, ext: 0.34, az2: 6, el2: 8, ext2: 0.46, wz2: 40, we2: 0, cant2: -30, yaw: -30, lean: 10, hy: 0.76, feet: 'lungeL' }, guardDur: 1.4, guardKeys: [[0.5, { hy: 0.75, el2: 6 }]],
    // The bow turns like a wheel and the limb swats the shot down.
    deflect: [[0.3, { cant2: 110, az2: 0, el2: 16, ext2: 0.56, wz2: 0, lean: 16 }], [0.66, { cant2: 290, az2: 20, el2: -10 }]], deflectEnd: { cant2: 330 },
    runDeflect: [[0.3, { az2: 10, el2: 20, ext2: 0.54, cant2: 60, wz2: 0, lean: 30 }], [0.66, { az2: 90, el2: 10, cant2: 220 }]], runEnd: { cant2: 276 }
  },
  ballAndChain: {
    idle: [2.8, [[0.4, { hy: 0.76, side: 10, lean: 14 }], [0.52, { hy: 0.76, side: 10 }], [0.6, { hy: 0.8, side: 4, el: -24 }], [0.72, { hy: 0.77, side: 8, el: -30 }]]],
    // The chain over her shoulder, the ball ploughing along behind.
    run: { az: -40, el: 36, ext: 0.3, wz: -110, we: -20, grip: 0.16, yaw: 0, side: 0, lean: 34 }, arm: { 0.25: { lean: 38 }, 0.5: { lean: 34 }, 0.75: { lean: 38 } }, lug: true, runBalls: ring(8, (u) => [-0.25, 0.31 + 0.12 * Math.abs(Math.sin(u * 360 * D)), -2.4 - 0.12 * Math.sin(u * 720 * D)]),
    // At full speed the ball flies behind her like a comet.
    ninja: { az: -128, el: 14, ext: 0.46, wz: -40, we: 0, az2: 130, el2: 0, ext2: 0.5, lean: 42 }, ninjaBalls: ring(16, (u) => [-0.5 + 0.25 * Math.sin(u * 360 * D), 1.25 + 0.2 * Math.sin(u * 720 * D), -2.6]),
    guard: { az: -10, el: 22, ext: 0.42, wz: 10, we: 40, grip: 0.16, yaw: -6, side: 0, lean: 10, hy: 0.74, feet: 'wide' }, guardDur: 1.4, guardKeys: [[0.5, { hy: 0.73 }]],
    guardBalls: ring(10, (u) => [0.02, 1.02 + 0.03 * Math.sin(u * 360 * D), 0.82]),
    // She kicks the ball into the shot.
    deflect: [[0.28, { feet: 'kickR', lean: -14, hy: 0.86, el: 40, ext: 0.44 }], [0.5, { feet: 'stompR', lean: -4 }], [0.72, { feet: 'wide' }]],
    deflectBalls: [[0, 0.02, 1.02, 0.82], [0.12, 0, 0.8, 0.74], [0.3, 0, 1.3, 2.3], [0.5, 0, 1.6, 1.8], [0.8, 0.02, 1.02, 0.82], [1, 0.02, 1.02, 0.82]],
    runDeflect: [[0.35, { az: 10, el: 60, ext: 0.48, wz: 0, we: 0, lean: 30 }], [0.7, { az: -90, el: 30 }]], runBallsD: [[0, -0.5, 1.25, -2.6], [0.2, -1.4, 2.2, -0.6], [0.4, 0.2, 1.4, 2.0], [0.65, 1.7, 1.3, -0.4], [1, -0.5, 1.25, -2.6]]
  },
  axe: {
    idle: [2.8, [[0.3, { hy: 0.82, side: -4 }], [0.46, { hy: 0.81, we: 60, el: 0 }], [0.54, { hy: 0.85, we: 40, el: -8 }], [0.62, { hy: 0.825, we: 50 }], [0.8, { side: -1, hy: 0.835 }]]],
    run: { az: -26, el: -38, ext: 0.36, wz: 100, we: 50, grip: 0.36, lean: 20 }, arm: { 0.25: { el: -34 }, 0.5: { az: -34, el: -38 }, 0.75: { el: -34 } },
    // The head drags behind and throws sparks.
    ninja: { az: -128, el: -40, ext: 0.5, wz: -20, we: 2, az2: 136, el2: -4, ext2: 0.5, lean: 44 },
    guard: { az: -4, el: 2, ext: 0.4, wz: 30, we: 74, grip: 0.4, yaw: -8, side: 0, lean: 10, hy: 0.74, feet: 'lungeL' }, guardDur: 1.6, guardKeys: [[0.5, { hy: 0.73 }]],
    // She bats it like a ball.
    deflect: [[0.14, { az: -60, el: 10, wz: -20, we: 30, yaw: -20 }], [0.36, { az: 30, el: 14, ext: 0.52, wz: 10, we: 0, lean: 14, yaw: 10 }], [0.6, { az: 80, el: 30, wz: 40, we: 10 }]],
    runDeflect: [[0.34, { az: 10, el: 10, ext: 0.5, wz: 0, we: 0, lean: 30 }], [0.64, { az: 60, el: 40, wz: 10 }]]
  }
};

const mk = {};
for (const [id, w] of Object.entries(W)) {
  const kit = KITS[id];
  const one = { ...kit, mode: kit.mode === 'two' ? 'one' : kit.mode, guard: { az2: 60, el2: -50, ext2: 0.38, ...kit.guard } };
  const pts = (list) => list && list.map(([t, x, y, z]) => ({ t, ball: [x, y, z] }));
  const put = (name, clip) => { mk[`${id}_${name}`] = clip; };
  put('idle', loop(kit, w.idle[0], w.idle[1], undefined, w.idle[2] ? { end: w.idle[2] } : {}));

  const rk = w.runOne ? one : kit;
  const run = { head: -8, side: 0, hx: 0, hz: 0, feet: 'square', ...w.run };
  put('run', loop(rk, w.lug ? 0.62 : 0.52, sway(w.lug ? 6 : 10, w.lug ? 0.78 : 0.86, 0.03, w.arm), { ...run, yaw: (w.run.yaw || 0) - (w.lug ? 6 : 10), hy: w.lug ? 0.78 : 0.86 }, { gait: w.lug ? LUG : RUN, balls: w.runBalls, speed: 7.5 }));
  put('walk', loop(kit, 0.8, sway(4, 0.84, 0.012), { ...kit.guard, yaw: (kit.guard.yaw || 0) - 4, hy: 0.84, side: 0, hx: 0 }, { gait: STROLL, speed: 3 }));
  const nin = { head: -26, side: 0, hx: 0, yaw: -5, hy: 0.74, feet: 'square', ...w.ninja };
  put('ninja', loop(one, 0.42, sway(5, 0.74, 0.025), nin, { gait: NINJA, balls: w.ninjaBalls, speed: 14 }));

  const g = { ...kit.guard, ...w.guard };
  const gk = { ...kit, guard: g };
  put('guard', loop(gk, w.guardDur, w.guardKeys, undefined, { balls: w.guardBalls }));
  put('block', choreo(gk, 0.32, [[0.18, { hz: -0.16, lean: -10, hy: g.hy - 0.06, ext: (g.ext || 0.4) - 0.1, ext2: (g.ext2 ?? 0.4) - 0.1, head: 10 }], [0.5, { hz: -0.12, lean: 0 }]], { balls: w.guardBalls && w.guardBalls.slice(0, 2).map((b, i) => ({ t: i, ball: w.guardBalls[0].ball })) }));
  const dx = { tip: w.deflectTip, balls: pts(w.deflectBalls), end: w.deflectEnd && { ...g, ...w.deflectEnd } };
  put('deflect', choreo(gk, 0.36, w.deflect, dx));
  if (w.deflect2) put('deflect2', choreo(gk, 0.36, w.deflect2, dx));
  put('runDeflect', choreo({ ...one, guard: { ...one.guard, ...nin } }, 0.34, w.runDeflect, { tip: w.runTip, balls: pts(w.runBallsD), end: w.runEnd }));

  // In the air the weapon stays in her guard; the body does the talking.
  put('jump', choreo(kit, 0.5, [[0.2, { hy: 1.02, lean: -8, feet: 'hang', head: -12 }], [0.55, { hy: 1.0, lean: 4, feet: 'split' }]], { from: { hy: 0.64, lean: 26, feet: 'square' }, end: { hy: 0.98, feet: 'tuck', lean: 8 } }));
  const dual = kit.mode === 'dual', L = (o) => (dual ? {} : o);
  // Zero gravity: nothing pulls on her. Lying back on the air, one knee up, the free arm floating, all of it slowly turning over.
  const low = id === 'rpg' ? {} : { az: -74, el: -8, ext: 0.5, wz: -20, we: 10 };
  put('drift', loop(one, 3.4, [[0.25, { side: 12, yaw: 26, lean: 4, head: -6, ...L({ az2: 104, el2: 40, ext2: 0.44 }) }], [0.5, { side: -4, yaw: 0, lean: -26, head: 12, ...L({ az2: 60, el2: 58, ext2: 0.5 }) }], [0.75, { side: -12, yaw: -24, lean: -10, head: 0, ...L({ az2: 92, el2: -14, ext2: 0.5 }) }]], { ...one.guard, ...low, ...L({ az2: 84, el2: 6, ext2: 0.46 }), hy: 1.0, lean: -14, head: 6, yaw: 0, side: 0, hx: 0 },
    { gait: (t, side) => { const a = t * 360 * D + (side ? 0 : 2.6), k = 0.5 + 0.5 * Math.sin(a); return [side ? -0.15 : 0.15, 0.2 + 0.32 * k, -0.3 + 0.62 * k]; } }));
  // Falling: legs running on nothing, the free arm winding.
  put('fall', loop(one, 0.62, [[0.25, { side: 5, ...L({ az2: 60, el2: 50 }) }], [0.5, { hy: 1.0, lean: 16, ...L({ az2: 100, el2: 66 }) }], [0.75, { side: -5, ...L({ az2: 124, el2: 24 }) }]], { ...one.guard, ...L({ az2: 84, el2: 6, ext2: 0.5 }), hy: 0.98, lean: 10, side: 0, head: 14 },
    { gait: (t, side) => { const a = (t + side * 0.5) * 360 * D; return [side ? -0.13 : 0.13, 0.26 + 0.2 * Math.sin(a), 0.3 * Math.cos(a)]; } }));
  // Hovering: treading air, slowly, balancing on nothing.
  put('hover', loop(one, 1.5, [[0.25, { side: 5, yaw: 6, ...L({ el2: 22 }) }], [0.5, { hy: 1.01, lean: 0 }], [0.75, { side: -5, yaw: -6, ...L({ el2: -6 }) }]], { ...one.guard, ...L({ az2: 88, el2: 8, ext2: 0.52 }), hy: 0.95, lean: 6, side: 0, yaw: 0, head: 6 },
    { gait: (t, side) => { const a = (t + side * 0.5) * 360 * D; return [side ? -0.1 : 0.1, 0.2 + 0.12 * Math.sin(a), 0.2 * Math.cos(a)]; } }));
  put('land', choreo(kit, 0.3, [[0.25, { hy: 0.58, lean: 34, feet: 'wide' }], [0.6, { hy: 0.74, lean: 14 }]], { from: { hy: 0.8, lean: 12, feet: 'hang' } }));
  put('hurt', choreo(one, 0.4, [[0.16, { yaw: 34, lean: -22, side: 12, hz: -0.14, hy: 0.8, head: -18, limp: 16, az: -80, el: 20, feet: 'lungeR', az2: 90, el2: 20, ext2: 0.46 }], [0.5, { yaw: 20, lean: 12, side: 4, hz: -0.1, hy: 0.76, limp: 4 }]], {}));

  // Antagonize: three ways to make someone lose their temper. The left hand talks.
  const tk = kit.mode === 'dual' ? one : { ...one, follow: 0.3 };
  const hold = id === 'bow' ? { az: -20, el: -40, ext: 0.3 } : {};
  const talk = (o) => (id === 'bow' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k === 'az2' ? 'az' : k === 'el2' ? 'el' : k === 'ext2' ? 'ext' : k, k === 'az2' ? -v : v])) : o);
  put('taunt_1', choreo(tk, 0.8, [ // come here, then: two curls of the fingers
    [0.2, { ...hold, ...talk({ az2: 14, el2: 6, ext2: 0.54 }), yaw: -16, side: 6, lean: -6, hx: -0.05, hy: 0.86, feet: 'readyR', headYaw: 0, limp: 12 }], [0.34, talk({ el2: 30, ext2: 0.36 })], [0.46, talk({ el2: 6, ext2: 0.54 })], [0.6, talk({ el2: 30, ext2: 0.36 })], [0.74, talk({ el2: 10, ext2: 0.5 })]]));
  put('taunt_2', choreo(tk, 0.9, [ // a deep, false bow
    [0.3, { ...talk({ az2: 96, el2: 10, ext2: 0.5 }), lean: 56, hy: 0.78, head: 20, feet: 'crossL', yaw: 0 }], [0.56, { ...talk({ az2: 110, el2: 20 }), lean: 58, head: -30 }], [0.8, { lean: 0, head: -6 }]]));
  put('taunt_3', choreo(tk, 0.9, [ // she yawns, pats her mouth, and flicks it away
    [0.24, { ...talk({ az2: 6, el2: 62, ext2: 0.24 }), lean: -16, head: -26, hy: 0.88, feet: 'square', limp: 8 }], [0.34, talk({ ext2: 0.3 })], [0.42, talk({ ext2: 0.24 })], [0.5, talk({ ext2: 0.3 })], [0.72, { ...talk({ az2: 80, el2: 10, ext2: 0.54 }), lean: 6, head: 4 }]]));
}
export const CARRY_CLIPS = mk;
