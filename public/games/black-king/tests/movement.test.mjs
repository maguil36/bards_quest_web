// movement.test.mjs: player movement, jumps, zero gravity, wall and ceiling attach, glide, flight, fall damage and respawn.
import { TUNING } from '../data/tuning.js';
import { test, eq, ok, near, run, inStance } from './kit.mjs';
import { createWorld, step, emptyInput } from '../sim/world.js';
import { setState, moveBasis } from '../sim/player.js';
import { startMove } from '../sim/combat.js';
import { rushes, sprintSpeed } from '../sim/ninja.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { WEAPONS } from '../data/weapons.js';
import { v, len } from '../sim/vec.js';

const fresh = () => createWorld({ seed: 1 });
// The arena's wall and ceiling, from the tuning: the tests place her by these, not by numbers.
const H = TUNING.arena.wallHeight, HALF = TUNING.arena.half;
const speedXZ = (p) => Math.hypot(p.vel.x, p.vel.z);
const speed = (p) => len(p.vel);
const find = (events, type) => events.find((e) => e.type === type);
const onWall = (w, pos, up) => {
  const p = w.player;
  p.pos = v(pos.x, pos.y, pos.z); p.up = v(up.x, up.y, up.z); p.grounded = false; p.vel = v();
};
// Her in the air at pos with jump held and the look pointing along `look`: she sticks to a wall she walks into.
const stick = (w, pos, look, seconds = 1) => {
  onWall(w, pos, { x: 0, y: 1, z: 0 });
  return run(w, seconds, { move: { x: 0, y: 1 }, look: v(look.x, look.y, look.z), held: { jump: true } });
};

test('walking on the floor reaches runSpeed', () => {
  const w = fresh();
  run(w, 1.5, { move: { x: 0, y: 1 } });
  near(speedXZ(w.player), 7.5, 0.05, 'speed');
  ok(w.player.pos.z < -5, 'moved forward');
});

test('block walks at 35 percent speed', () => {
  const w = fresh();
  inStance(w, 2);
  run(w, 1.5, { move: { x: 0, y: 1 } });
  near(speedXZ(w.player), 7.5 * 0.35, 0.05, 'block speed');
});

test('a ground jump rises, lands, and does no damage at a normal landing', () => {
  const w = fresh();
  const events = run(w, 1.5, (i) => ({ pressed: i === 0 ? { jump: true } : {} }));
  const jump = find(events, 'jump');
  ok(jump && jump.air === false, 'ground jump event');
  const land = find(events, 'land');
  ok(land && land.speed > 8 && land.speed < 10, 'landing speed near jumpSpeed');
  eq(w.player.hp, w.player.maxHp, 'hp');
});

// Every weapon with a blow from the air downward.
const SLAMS = Object.values(WEAPONS).filter((x) => x.start.airHeavy && x.moves[x.start.airHeavy].lift < 0);
test('a slam hits the one below her out of a normal jump and from 10 m up, and never hurts her', () => {
  for (const { id, start } of SLAMS) for (const height of [1.4, 10]) {
    const w = fresh();
    w.debug.freezeAI = true;
    w.player.weapon = id;
    w.player.pos.y = height; w.player.grounded = false;
    const e = spawnEnemy(w, 'pawn', { x: 0, y: 0, z: -1.2 });
    e.hp = e.maxHp = 1e6;
    ok(startMove(w, start.airHeavy, id, { heavy: true }), `${id} slams`);
    const ev = run(w, 2);
    ok(ev.some((x) => x.type === 'hit' && x.amount > 0), `${id} from ${height} m hits`);
    eq(w.player.hp, w.player.maxHp, `${id} from ${height} m: her health`);
  }
});

test('light goes on with the ground string after a slam has landed', () => {
  for (const { id, start, chargeOnly, ranged } of SLAMS) {
    if (chargeOnly || ranged) continue;
    const w = fresh();
    w.player.weapon = id;
    w.player.pos.y = 3; w.player.grounded = false;
    startMove(w, start.airHeavy, id, { heavy: true });
    const ev = run(w, 1.5, (i) => (i === 10 ? { pressed: { light: true } } : {}));
    eq(ev.filter((x) => x.type === 'swing').at(-1).move, 'L2', `${id}: second light`);
    ok(w.player.grounded, 'on her feet');
  }
});

test('tapping jump five times in the air never raises her', () => {
  const w = fresh();
  onWall(w, { x: 0, y: 5, z: 0 }, { x: 0, y: 1, z: 0 });
  const y0 = w.player.pos.y;
  let top = -Infinity;
  const events = run(w, 0.6, (i, world) => {
    top = Math.max(top, world.player.pos.y);
    // Five taps, each held for one step only.
    const tap = i % 6 === 0 && i < 30;
    return tap ? { pressed: { jump: true }, held: { jump: true } } : {};
  });
  eq(events.filter((e) => e.type === 'jump').length, 0, 'no jump in the air');
  ok(top <= y0 + 1e-6, `never above the start (top ${top.toFixed(3)})`);
});

test('a jump press in the air is dropped and does not jump on landing', () => {
  const w = fresh();
  onWall(w, { x: 0, y: 3, z: 0 }, { x: 0, y: 1, z: 0 });
  const events = run(w, 1.5, (i) => (i === 0 ? { pressed: { jump: true } } : {}));
  eq(events.filter((e) => e.type === 'jump').length, 0, 'no jump');
  ok(w.player.grounded, 'landed');
});

// Two taps of jump, the second one held from step `at` on, starting in the air or on the ground.
const tapTap = (w, seconds, more = {}) => run(w, seconds, (i) => ({ ...more, pressed: { jump: i === 0 || i === 8 }, held: { ...(more.held || {}), jump: i < 3 || i >= 8 } }));
const airborne = (w, y, vel) => { onWall(w, { x: 0, y, z: 0 }, { x: 0, y: 1, z: 0 }); w.player.vel = v(vel.x, vel.y, vel.z); };

test('holding jump alone never lifts her: she jumps, falls and lands', () => {
  const w = fresh();
  let top = 0;
  const ev = run(w, 2, (i, world) => { top = Math.max(top, world.player.pos.y); return { pressed: { jump: i === 0 }, held: { jump: true } }; });
  ok(top < 1.8, `a normal jump (top ${top.toFixed(2)})`);
  ok(find(ev, 'land') && !find(ev, 'drift'), 'landed, no drift');
});

test('a double tap out of a standing jump carries her straight up, wherever the stick points meanwhile', () => {
  const w = fresh();
  const ev = run(w, 0.5, (i) => ({ move: { x: 0, y: i > 1 ? 1 : 0 }, pressed: { jump: i === 0 || i === 8 }, held: { jump: i < 3 || i >= 8 } }));
  const p = w.player;
  ok(p.drifting && find(ev, 'drift').on, 'drifting');
  near(p.vel.y, 9, 1e-9, 'the speed of the jump'); near(speedXZ(p), 0, 1e-9, 'nothing sideways');
  run(w, 2.5, { held: { jump: true } });
  eq(p.up.y, -1, 'and she lands on the ceiling, upside down');
});

test('a double tap out of a running jump: she keeps the run and the jump, and gains no speed', () => {
  const w = fresh();
  run(w, 1, { move: { x: 0, y: 1 } });
  const ev = tapTap(w, 0.5, { move: { x: 0, y: 1 } });
  const p = w.player;
  ok(p.drifting && find(ev, 'drift').on && !find(ev, 'drift').stop, 'drifting');
  const y = p.pos.y, z = p.pos.z, vz = p.vel.z;
  near(vz, -7.5, 0.05, 'kept the run'); near(p.vel.y, 9, 1e-9, 'and the jump');
  run(w, 1, { held: { jump: true } });
  near(p.pos.y, y + 9, 1e-6, 'one second further up');
  near(p.pos.z, z + vz, 1e-6, 'one second further along the same line');
});

test('the stick does not steer or push a drift', () => {
  const w = fresh();
  airborne(w, 6, { x: 5, y: 0, z: 0 });
  tapTap(w, 0.3);
  const before = { ...w.player.vel };
  run(w, 1, { move: { x: 0, y: 1 }, held: { jump: true } });
  near(w.player.vel.x, before.x, 1e-9, 'vx'); near(w.player.vel.z, before.z, 1e-9, 'vz');
});

test('a fall turned into a drift keeps falling at the same speed, no faster', () => {
  const w = fresh();
  airborne(w, 20, { x: 3, y: -9, z: 0 });
  tapTap(w, 0.2);
  const vy = w.player.vel.y;
  near(vy, -9, 0.5, 'the speed at the first tap');
  run(w, 0.4, { held: { jump: true } });
  near(w.player.vel.y, vy, 1e-9, 'constant');
});

test('letting go brings gravity back, and a second double tap stops her dead in the air', () => {
  const w = fresh();
  airborne(w, 10, { x: 8, y: 0, z: 0 });
  tapTap(w, 0.4);
  const off = run(w, 0.05, {});
  eq(find(off, 'drift').on, false, 'drift off');
  ok(w.player.vel.y < 0, 'gravity is back');
  const ev = tapTap(w, 0.3);
  ok(find(ev, 'drift').stop, 'the stop');
  const at = { ...w.player.pos };
  run(w, 1, { held: { jump: true }, move: { x: 1, y: 1 } });
  near(w.player.pos.x, at.x, 1e-9, 'x'); near(w.player.pos.y, at.y, 1e-9, 'y'); near(w.player.pos.z, at.z, 1e-9, 'z');
});

test('a double tap long after a drift keeps the direction again instead of stopping', () => {
  const w = fresh();
  airborne(w, 22, { x: 6, y: 0, z: 0 });
  tapTap(w, 0.3);
  run(w, 0.7, { move: { x: 1, y: 0 } });
  const ev = tapTap(w, 0.3);
  eq(find(ev, 'drift').stop, false, 'not a stop');
  ok(w.player.vel.x > 3 && w.player.vel.y < -5, 'keeps going');
});

test('a fall that has only just begun drifts level', () => {
  const w = fresh();
  airborne(w, 3, { x: 4, y: -2, z: 0 });
  tapTap(w, 0.4);
  near(w.player.vel.y, 0, 1e-9, 'level');
});

test('attacks do not brake a drift, and a rocket pushes her the other way', () => {
  const w = fresh();
  airborne(w, 12, { x: 5, y: 0, z: 0 });
  tapTap(w, 0.3);
  run(w, 0.9, (i) => ({ pressed: { light: i === 0 }, held: { jump: true } }));
  near(w.player.vel.x, 5, 0.01, 'speed kept through a lash');
});

test('a rocket in zero gravity throws her back as fast as a sprint, for no Rage; the next one adds to it, up to the limit', () => {
  const w = fresh(), p = w.player;
  Object.assign(p, { weapon: 'rpg', rage: 40 });
  airborne(w, 12, { x: 0, y: 0, z: -6 });
  tapTap(w, 0.3);
  const shoot = () => run(w, 1, (i) => ({ held: { jump: true, light: i < 45 }, pressed: { light: i === 0 } }));
  shoot();
  near(speed(p), sprintSpeed(), 0.05, 'a sprint, although she was drifting the other way');
  ok(p.vel.z > 0.98 * sprintSpeed(), 'backwards');
  ok(rushes(p) && !p.ninja, 'it looks like a sprint, and is none');
  eq(p.rage, 40, 'no Rage spent');
  run(w, 0.6, { held: { jump: true } });
  p.pos.z = -20;
  shoot();
  ok(speed(p) > sprintSpeed() + 5 && speed(p) <= TUNING.drift.maxSpeed + 1e-6, `faster still (${speed(p).toFixed(1)})`);
});

test('on her feet or in a jump a rocket only nudges her', () => {
  const w = fresh();
  w.player.weapon = 'rpg';
  let top = 0;
  run(w, 1, (i) => { top = Math.max(top, speed(w.player)); return { held: { light: i < 50 }, pressed: { light: i === 0 } }; });
  ok(top < sprintSpeed() * 0.8, `${top.toFixed(1)} m/s`);
});

test('in zero gravity no attack but the ball moves her: she turns to her target and keeps her drift', () => {
  for (const [id, weapon] of Object.entries(WEAPONS)) {
    if (weapon.haul) { eq(id, 'ballAndChain', 'the only weapon that takes her along'); continue; }
    for (const [key, def] of Object.entries(weapon.moves)) {
      if (!(def.reach > 0) || def.hop || def.shot || def.hook || def.sling || def.tow || def.lift < 0 || def.drive || def.cling || def.climb) continue;   // these move her on purpose
      const w = fresh(), p = w.player;
      Object.assign(p, { weapon: id, grounded: false, drifting: true, jumpWas: true, vel: v(1, 0, 0), pos: v(0, 6, 0) });
      const e = spawnEnemy(w, 'pawn', v(0, 7, -4));
      Object.assign(e, { hp: 1e5, maxHp: 1e5, grounded: false, drifting: true });
      w.debug.freezeAI = true;
      startMove(w, key, id, { target: e });
      const total = p.attack.startup + p.attack.active;
      let t = 0;
      while (t < total) { t += w.hitstop > 0 ? 0 : 1 / 60; run(w, 1 / 60, { held: { jump: true } }); }
      near(p.pos.z, 0, 0.01, `${id} ${key}: forward`);
      near(p.pos.y, 6, 0.01, `${id} ${key}: up`);
      ok(p.facing.z < -0.5, `${id} ${key}: turned to it`);
    }
  }
});

// Throws the ball from a drift, charged for `seconds`, and returns the world 0.3 s after the release.
function throwBall(seconds, foe, vel = v()) {
  const w = createWorld({ seed: 1, scenario: 'empty' }), p = w.player;
  w.debug.freezeAI = true;
  Object.assign(p, { weapon: 'ballAndChain', grounded: false, drifting: true, jumpWas: true, vel, pos: v(0, 8, 0), facing: v(0, 0, -1) });
  if (foe) Object.assign(spawnEnemy(w, foe.type || 'pawn', foe.at), { hp: 1e5, maxHp: 1e5, grounded: false, drifting: true });
  run(w, seconds, (i) => ({ pressed: { light: i === 0 }, held: { jump: true, light: true } }));
  run(w, 0.3, { held: { jump: true } });
  return w;
}

test('in zero gravity the ball takes her along: forward and down with nobody there, faster after a full charge', () => {
  const { quick, full, down } = WEAPONS.ballAndChain.haul, D = down * Math.PI / 180;
  const goes = (p, speed, msg) => {
    near(len(p.vel), speed, 0.01, `${msg}: speed`);
    near(p.vel.z, -speed * Math.cos(D), 0.01, `${msg}: forward`);
    near(p.vel.y, -speed * Math.sin(D), 0.01, `${msg}: down`);
  };
  const a = throwBall(0.65).player;
  ok(len(a.vel) > quick && len(a.vel) < quick + 1.5, `a quick throw (${len(a.vel).toFixed(1)} m/s)`);
  ok(a.vel.y < -3 && a.vel.z < -6, 'forward and down');
  goes(throwBall(2).player, full, 'a full charge');
  goes(throwBall(2, null, v(0, 0, 5)).player, full, 'out of a drift the other way');
  goes(throwBall(1.7, null, v(0, 3, 0)).player, full, 'out of a climb');
  near(len(throwBall(0.2).player.vel), 0, 0.01, 'not after a charge too short to throw');
});

test('a throw of the ball never keeps her up: throw after throw she comes down to the floor', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' }), p = w.player;
  Object.assign(p, { weapon: 'ballAndChain', grounded: false, drifting: true, jumpWas: true, pos: v(0, 12, 20), facing: v(0, 0, -1) });
  let top = p.pos.y, t = 0;
  for (; t < 8 && !p.grounded; t += 1 / 60) {
    const i = Math.round(t * 60) % 48;   // hold 0.65 s, let go, again and again
    run(w, 1 / 60, { pressed: { light: i === 0 }, held: { jump: true, light: i < 39 } });
    ok(p.pos.y <= top + 1e-6, `never higher (${p.pos.y.toFixed(2)} after ${top.toFixed(2)})`);
    top = p.pos.y;
  }
  ok(p.grounded && p.up.y > 0.99, `on the floor after ${t.toFixed(1)} s`);
});

test('the ball dives straight at an enemy below, passes under one above, and stops in front of one that stays put', () => {
  const below = throwBall(2, { at: v(0, 0, -5) }).player;
  ok(below.vel.y < -10 && below.vel.z < -4, `a dive (${below.vel.y.toFixed(1)}, ${below.vel.z.toFixed(1)})`);
  const above = throwBall(2, { at: v(0, 10, -5) }).player;
  ok(above.vel.y < -5 && above.vel.z < -8, `down all the same (${above.vel.y.toFixed(1)}, ${above.vel.z.toFixed(1)})`);
  const w = throwBall(2, { type: 'rook', at: v(0, 3, -5) }), rook = w.enemies[0];
  rook.vel = v();
  run(w, 0.8, { held: { jump: true } });
  ok(w.player.pos.z > rook.pos.z + rook.radius * 0.5, `short of the rook (${w.player.pos.z.toFixed(1)}, rook at ${rook.pos.z.toFixed(1)})`);
});

test('on the ground a throw of the ball does not take her along', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.weapon = 'ballAndChain';
  run(w, 2, (i) => ({ pressed: { light: i === 0 }, held: { light: true } }));
  const z = w.player.pos.z;
  run(w, 0.6, {});
  ok(Math.abs(w.player.pos.z - z) < 0.5, `${(z - w.player.pos.z).toFixed(2)} m`);
});

test('she lands on the wall she drifts into, and a jump off it drifts to the wall opposite', () => {
  const w = fresh();
  airborne(w, 8, { x: -12, y: 0, z: 0 });
  w.player.pos.x = -(HALF - 6);
  const ev = tapTap(w, 1.2);
  ok(find(ev, 'surface'), 'caught the wall');
  near(w.player.up.x, 1, 1e-9, 'stands on it');
  run(w, 0.1, {});
  tapTap(w, 0.4);
  ok(w.player.drifting && w.player.vel.x > 5, `drifting away from it (${w.player.vel.x.toFixed(1)})`);
  // The drift crosses the whole arena: run until she reaches the far wall, with a cap.
  for (let t = 0; t < 40 && w.player.up.x > -0.999; t += 0.5) run(w, 0.5, { held: { jump: true } });
  near(w.player.up.x, -1, 1e-9, 'on the wall opposite');
});

test('a tap next to a wall with no movement does not attach her', () => {
  const w = fresh();
  onWall(w, { x: -(HALF - 0.5), y: 5, z: 0 }, { x: 0, y: 1, z: 0 });
  run(w, 0.05, { pressed: { jump: true }, held: { jump: true } });
  eq(w.player.up.x, 0, 'still upright');
});

test('holding jump while walking at a wall attaches her to it, and she walks along it', () => {
  const w = fresh();
  const ev = stick(w, { x: -(HALF - 2), y: 5, z: 0 }, { x: -1, y: 0, z: 0 }, 1);
  ok(find(ev, 'surface'), 'surface event');
  near(w.player.up.x, 1, 1e-9, 'up.x');
  run(w, 1, { move: { x: 0, y: 1 }, look: v(0, 0, -1), held: { jump: true } });
  const p = w.player;
  near(p.pos.x, -HALF, 0.05, 'on the wall');
  near(p.up.x, 1, 1e-9, 'up kept');
  ok(p.grounded, 'grounded on the wall');
  ok(p.pos.z < -5, `walked along the wall (z=${p.pos.z.toFixed(2)})`);
});

test('she sticks to and walks along each of the four walls', () => {
  const walls = [
    // Each start is already within touch range, so she sticks on the first step, before any drift.
    { pos: { x: -(HALF - 0.7), y: 5, z: 0 }, look: { x: -1, y: 0, z: 0 }, up: { x: 1, y: 0, z: 0 }, tangent: { x: 0, y: 0, z: -1 }, axis: 'z' },
    { pos: { x: HALF - 0.7, y: 5, z: 0 }, look: { x: 1, y: 0, z: 0 }, up: { x: -1, y: 0, z: 0 }, tangent: { x: 0, y: 0, z: 1 }, axis: 'z' },
    { pos: { x: 0, y: 5, z: -(HALF - 0.7) }, look: { x: 0, y: 0, z: -1 }, up: { x: 0, y: 0, z: 1 }, tangent: { x: 1, y: 0, z: 0 }, axis: 'x' },
    { pos: { x: 0, y: 5, z: HALF - 0.7 }, look: { x: 0, y: 0, z: 1 }, up: { x: 0, y: 0, z: -1 }, tangent: { x: -1, y: 0, z: 0 }, axis: 'x' }
  ];
  for (const wall of walls) {
    const w = fresh();
    stick(w, wall.pos, wall.look, 0.05);
    const p = w.player;
    near(p.up.x, wall.up.x, 1e-9, 'up.x');
    near(p.up.z, wall.up.z, 1e-9, 'up.z');
    run(w, 1, { move: { x: 0, y: 1 }, look: v(wall.tangent.x, wall.tangent.y, wall.tangent.z), held: { jump: true } });
    near(p.pos.x * p.up.x + p.pos.y * p.up.y + p.pos.z * p.up.z, -HALF, 0.05, 'stays on its wall');
    ok(p.grounded, 'grounded');
    ok(Math.abs(p.pos[wall.axis]) > 5 && p.pos[wall.axis] * wall.tangent[wall.axis] > 0, `walked along it (${p.pos[wall.axis].toFixed(2)})`);
  }
});

test('a tap of jump on a wall jumps off along its normal and she falls back to it', () => {
  const w = fresh();
  stick(w, { x: -(HALF - 2), y: 5, z: 0 }, { x: -1, y: 0, z: 0 }, 1);
  const p = w.player;
  run(w, 0.05, { pressed: { jump: true }, held: { jump: true } });
  const ev = run(w, 0.05, {});   // released before wallPushTime: a tap
  const jump = find(ev, 'jump');
  ok(jump && jump.air === false, 'jump event on release');
  eq(p.up.x, 1, 'still on the wall right after the tap');
  let leftWall = false, back = false;
  run(w, 1.2, (i, world) => {
    if (world.player.pos.x > -(HALF - 1)) leftWall = true;
    if (leftWall && world.player.grounded && world.player.up.x > 0.99) back = true;
    return {};
  });
  ok(leftWall, 'jumped off the wall');
  ok(back, 'fell back onto the wall');
});

test('holding jump 0.25 s on a wall pushes her off with normal gravity, and she does not re-attach while held', () => {
  const w = fresh();
  stick(w, { x: -(HALF - 2), y: 5, z: 0 }, { x: -1, y: 0, z: 0 }, 1);
  const ev = run(w, 0.4, (i) => (i === 0 ? { pressed: { jump: true }, held: { jump: true } } : { held: { jump: true } }));
  const surf = ev.filter((e) => e.type === 'surface');
  eq(surf.length, 1, 'one surface event (the push)');
  eq(surf[0].up.y, 1, 'normal gravity up');
  eq(w.player.up.y, 1, 'up is upright');
  // Still holding jump, walking at the wall: no re-attach.
  run(w, 0.6, { held: { jump: true }, move: { x: 0, y: 1 }, look: v(-1, 0, 0) });
  eq(w.player.up.y, 1, 'not re-attached while held');
  // Released and held again in the air: attaches once more.
  run(w, 0.1, {});
  const again = stick(w, { x: -(HALF - 2), y: 5, z: 0 }, { x: -1, y: 0, z: 0 }, 1);
  ok(find(again, 'surface'), 'attaches after a release');
});

test('the ceiling needs no movement: holding jump under it attaches her', () => {
  const w = fresh();
  onWall(w, { x: 0, y: H - 2, z: 0 }, { x: 0, y: 1, z: 0 });
  run(w, 0.05, { held: { jump: true } });
  near(w.player.up.y, -1, 1e-9, 'up.y');
});

test('a fall without a Shift does damage from 20 m/s', () => {
  const w = fresh();
  onWall(w, { x: 0, y: 18, z: 0 }, { x: 0, y: 1, z: 0 });
  const events = run(w, 2, {});
  const land = find(events, 'land');
  ok(land && land.speed > 20 && !land.soft, 'hard landing');
  near(w.player.hp, w.player.maxHp - (land.speed - 20) * 2.5, 0.01, 'hp after the fall');
});

test('holding Shift in the air glides: the fall eases to glideSpeed at once, fallCancel, and she lands with no damage', () => {
  const w = fresh();
  onWall(w, { x: 0, y: 20, z: 0 }, { x: 0, y: 1, z: 0 });
  w.player.vel.y = -15;
  let speedAfterFirst = null;
  const events = run(w, 12, (i, world) => {
    if (i === 0) return { held: { avenge: true }, pressed: { avenge: true } };
    if (i === 1) speedAfterFirst = world.player.vel.y;
    return { held: { avenge: true } };
  });
  ok(find(events, 'fallCancel'), 'fallCancel event');
  eq(events.filter((e) => e.type === 'fallCancel').length, 1, 'one fallCancel for one glide');
  ok(speedAfterFirst > -2.5 && speedAfterFirst < -1.5, `fall eased at once (${speedAfterFirst})`);
  const land = find(events, 'land');
  ok(land && land.soft, 'landing is soft');
  eq(w.player.hp, w.player.maxHp, 'no damage from 20 m');
});

test('a Shift press just before landing also saves her', () => {
  const w = fresh();
  onWall(w, { x: 0, y: 18, z: 0 }, { x: 0, y: 1, z: 0 });
  let pressed = false;
  const events = run(w, 2, (i, world) => {
    if (!pressed && world.player.pos.y < 0.5 && !world.player.grounded) { pressed = true; return { pressed: { avenge: true }, held: { avenge: true } }; }
    return {};
  });
  const land = find(events, 'land');
  ok(land && land.soft, 'landing is soft');
  eq(w.player.hp, w.player.maxHp, 'no damage');
});

test('in flight, jump rises and Shift descends, and Shift does not guard', () => {
  const w = fresh();
  w.player.canFly = true;
  onWall(w, { x: 0, y: 10, z: 0 }, { x: 0, y: 1, z: 0 });
  run(w, 0.05, { pressed: { jump: true } });
  ok(w.player.flying, 'flying');
  run(w, 0.4, { held: { avenge: true } });
  ok(w.player.vel.y < -3, `descends (vy ${w.player.vel.y.toFixed(2)})`);
  eq(w.player.state, 'free', 'no guard in flight');
  run(w, 0.6, { held: { jump: true } });
  ok(w.player.vel.y > 3, 'rises with jump');
});

test('the C key and LB do nothing: a gravity press has no effect', () => {
  const w = fresh();
  onWall(w, { x: -(HALF - 2), y: 5, z: 0 }, { x: 0, y: 1, z: 0 });
  const ev = run(w, 0.3, { pressed: { gravity: true } });
  ok(!find(ev, 'surface') && !find(ev, 'fallCancel'), 'no surface or fall cancel');
  eq(w.player.up.y, 1, 'upright');
});

test('never tunnels through the floor at max fall', () => {
  const w = fresh();
  onWall(w, { x: 0, y: 20, z: 0 }, { x: 0, y: 1, z: 0 });
  w.player.vel.y = -40;
  let minY = Infinity;
  run(w, 2, (i, world) => { minY = Math.min(minY, world.player.pos.y); return {}; });
  ok(minY >= -1e-9, `min y ${minY}`);
  eq(w.player.grounded, true, 'landed');
});

test('never tunnels through a wall at high speed', () => {
  const w = fresh();
  onWall(w, { x: HALF - 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
  w.player.vel.x = 40;
  let maxX = -Infinity;
  run(w, 0.5, (i, world) => { maxX = Math.max(maxX, world.player.pos.x); return {}; });
  ok(maxX <= HALF + 1e-9, `max x ${maxX}`);
});

test('an attached walker never passes through her wall at max fall', () => {
  const w = fresh();
  onWall(w, { x: -HALF + 2, y: 10, z: 0 }, { x: 1, y: 0, z: 0 });
  w.player.vel.x = -40;
  let minX = Infinity;
  run(w, 0.3, (i, world) => { minX = Math.min(minX, world.player.pos.x); return {}; });
  ok(minX >= -HALF - 1e-9, `min x ${minX}`);
});

test('facing stays valid through 2000 random steps', () => {
  const rnd = (() => { let s = 12345; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; })();
  const w = fresh();
  const keys = ['light', 'heavy', 'abuse', 'antagonize'];
  for (let i = 0; i < 2000; i++) {
    const input = emptyInput();
    input.move = { x: rnd() * 2 - 1, y: rnd() * 2 - 1 };
    input.look = rnd() < 0.1 ? v(0, w.player.up.y, 0) : v(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5);
    if (rnd() < 0.1) input.pressed.jump = true;
    for (const k of keys) if (rnd() < 0.03) input.pressed[k] = true;
    input.held.jump = rnd() < 0.3;
    input.held.avenge = rnd() < 0.2;
    step(w, input);
    const p = w.player, f = p.facing;
    ok(Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.z), `facing finite at ${i}`);
    const fl = Math.hypot(f.x, f.y, f.z);
    ok(fl > 0.99 && fl < 1.01, `facing length ${fl} at ${i}`);
    ok(Math.abs(f.x * p.up.x + f.y * p.up.y + f.z * p.up.z) < 1e-6, `facing in plane at ${i}`);
    ok(Number.isFinite(p.pos.x) && Number.isFinite(p.pos.y) && Number.isFinite(p.pos.z), `pos finite at ${i}`);
  }
});

test('moveBasis falls back when the look is parallel to up', () => {
  const w = fresh();
  const p = w.player;
  const { forward, right } = moveBasis(p, v(0, 1, 0));
  ok(Number.isFinite(forward.x) && Math.hypot(forward.x, forward.y, forward.z) > 0.99, 'forward is unit');
  near(forward.x * p.up.x + forward.y * p.up.y + forward.z * p.up.z, 0, 1e-9, 'forward in plane');
  near(Math.hypot(right.x, right.y, right.z), 1, 1e-9, 'right is unit');
});

// Runs forward from `pos` (upright) with the view turning over with her, as the camera does.
const SPRINT = { move: { x: 0, y: 1 }, held: { ninja: true } };
const ahead = (more) => (i, world) => ({ ...more, moveLook: { ...world.player.facing } });

test('a sprint into a wall runs up it, over the ceiling, down the far wall and back onto the floor', () => {
  const w = fresh();
  w.player.rage = 100;
  w.player.pos = v(0, 0, -30);
  const seen = [];
  run(w, 22, (i, world) => {
    const u = world.player.up, name = `${Math.round(u.x)},${Math.round(u.y)},${Math.round(u.z)}`;
    if (seen[seen.length - 1] !== name) seen.push(name);
    // The last steps of the far wall: homeGravity turns her upright low down, so she drops the last metre onto the floor.
    ok(world.player.grounded || world.player.pos.y <= TUNING.player.homeReach, `on a surface at step ${i}`);
    return ahead(SPRINT)(i, world);
  });
  eq(seen.slice(0, 5).join(' '), '0,1,0 0,0,1 0,-1,0 0,0,-1 0,1,0', 'floor, wall, ceiling, wall, floor');
});

test('a walk into a wall stops there; a press of jump against it steps up onto it', () => {
  const w = fresh();
  w.player.pos = v(0, 0, -(HALF - 2));
  run(w, 1, ahead({ move: { x: 0, y: 1 } }));
  eq(w.player.up.y, 1, 'still on the floor');
  const ev = run(w, 0.6, (i, world) => ({ ...ahead({ move: { x: 0, y: 1 } })(i, world), pressed: { jump: i === 0 } }));
  ok(find(ev, 'surface').corner && !find(ev, 'jump'), 'stepped up, no jump');
  eq(w.player.up.z, 1, 'on the wall');
  ok(w.player.pos.y > 2, `walks on up it (${w.player.pos.y.toFixed(1)})`);
  // And back down again onto the floor.
  run(w, 1.5, (i, world) => ({ move: { x: 0, y: 1 }, moveLook: v(0, -1, 0) }));
  eq(w.player.up.y, 1, 'on the floor again');
});

test('landing on a wall in a run turns the speed up along it', () => {
  const w = fresh();
  onWall(w, { x: 0, y: 5, z: -(HALF - 1) }, { x: 0, y: 1, z: 0 });
  w.player.vel = v(0, 0, -7); w.player.facing = v(0, 0, -1);
  run(w, 0.1, ahead({ move: { x: 0, y: 1 }, held: { jump: true } }));
  eq(w.player.up.z, 1, 'attached');
  ok(w.player.vel.y > 4 && w.player.facing.y > 0.9, 'running up, facing up');
});

test('facing is re-projected into the new plane when she attaches', () => {
  const w = fresh();
  w.player.facing = v(-1, 0, 0);
  onWall(w, { x: -(HALF - 0.5), y: 5, z: 0 }, { x: 0, y: 1, z: 0 });
  run(w, 0.02, { held: { jump: true }, move: { x: 0, y: 1 }, look: v(-1, 0, 0) });
  eq(w.player.up.x, 1, 'attached');
  const f = w.player.facing;
  near(f.x, 0, 1e-6, 'facing out of the wall normal');
  near(Math.hypot(f.x, f.y, f.z), 1, 1e-6, 'facing unit');
});

test('a dead player does not move', () => {
  const w = fresh();
  setState(w.player, 'dead');
  w.player.vel = v(5, 0, 0);
  run(w, 0.5, { move: { x: 1, y: 1 } });
  near(w.player.pos.x, 0, 1e-9, 'x');
  near(w.player.pos.z, 0, 1e-9, 'z');
});

test('an edge fall returns to the last safe ground for 10 damage', () => {
  const w = fresh();
  run(w, 0.5, { move: { x: 1, y: 0 } });
  const safe = { ...w.player.safePos };
  ok(Math.abs(safe.x) > 0.5, 'safePos moved with her walk');
  onWall(w, { x: 0, y: -20, z: 0 }, { x: 0, y: 1, z: 0 });
  run(w, 0.05, {});
  const p = w.player;
  near(p.pos.x, safe.x, 1e-9, 'back at safePos x');
  near(p.pos.y, safe.y, 1e-9, 'back at safePos y');
  eq(p.up.y, 1, 'upright');
  near(p.hp, p.maxHp - 10, 1e-9, 'hp');
});

test('walking off a ceiling edge releases her to normal gravity', () => {
  const w = fresh();
  onWall(w, { x: HALF - 0.2, y: H - 1, z: 0 }, { x: 0, y: -1, z: 0 });
  w.player.grounded = true;
  run(w, 0.05, {});
  eq(w.player.up.y, -1, 'on the ceiling');
  w.player.vel = v(10, 0, 0);
  run(w, 0.3, {});
  eq(w.player.up.y, 1, 'released to normal gravity');
  ok(w.player.pos.y < H - 1, 'falling');
});

test('she turns fully around when the stick goes straight back', () => {
  const w = createWorld({ scenario: 'empty' });
  w.player.facing = { x: 0, y: 0, z: -1 };
  run(w, 0.6, { move: { x: 0, y: -1 } });
  ok(w.player.facing.z > 0.95, `facing z is ${w.player.facing.z}`);
});

test('walking into a wall in the air while holding jump sticks without a jump in position', () => {
  const w = createWorld({ scenario: 'empty' });
  const p = w.player;
  p.pos = v(HALF - 4, 12, 0); p.grounded = false;
  let last = p.pos.x, biggest = 0;
  run(w, 1.5, (i, world) => {
    biggest = Math.max(biggest, Math.abs(world.player.pos.x - last));
    last = world.player.pos.x;
    return { held: { jump: true }, move: { x: 0, y: 1 }, look: v(1, 0, 0) };
  });
  ok(biggest < 0.5, `moved ${biggest} m in one step`);
  ok(p.grounded && p.up.x < -0.9, 'stuck to the wall');
});

// Normal gravity comes back near the floor (gravity.js homeGravity): on a wall, low and slow, she is turned down.
const ALONG = { move: { x: 0, y: 1 }, look: v(0, 0, -1) };   // along the wall at x = +HALF (its normal is -x)
test('low on the wall at 0.5 m, walking along it, she comes back to the floor within 0.6 s', () => {
  const w = fresh();
  onWall(w, { x: HALF - 0.4, y: 0.5, z: 0 }, { x: -1, y: 0, z: 0 });
  run(w, 0.6, ALONG);
  eq(w.player.up.y, 1, 'up is the floor');
  ok(w.player.grounded && w.player.pos.y < 0.05, `on the floor: y ${w.player.pos.y}`);
});

test('low on the wall at 0.5 m and standing still, she comes back to the floor within 0.6 s', () => {
  const w = fresh();
  onWall(w, { x: HALF - 0.4, y: 0.5, z: 0 }, { x: -1, y: 0, z: 0 });
  run(w, 0.6, {});
  eq(w.player.up.y, 1, 'up is the floor');
  ok(w.player.grounded && w.player.pos.y < 0.05, `on the floor: y ${w.player.pos.y}`);
});

test('sprinting up from the floor still gets above 5 m on the wall', () => {
  const w = fresh();
  w.player.rage = 100;
  w.player.pos = v(HALF - 3, 0, 0); w.player.facing = v(1, 0, 0);
  let top = 0;
  run(w, 2, (i, world) => { top = Math.max(top, world.player.pos.y); return ahead(SPRINT)(i, world); });
  ok(top > 5, `got to ${top.toFixed(2)} m`);
});

test('walking along the wall at 2 m stays on the wall', () => {
  const w = fresh();
  onWall(w, { x: HALF - 0.4, y: 2, z: 0 }, { x: -1, y: 0, z: 0 });
  run(w, 1, ALONG);
  eq(w.player.up.x, -1, 'still on the wall');
});

test('walking down the wall still ends on the floor', () => {
  const w = fresh();
  onWall(w, { x: HALF - 0.4, y: 10, z: 0 }, { x: -1, y: 0, z: 0 });
  run(w, 4, { move: { x: 0, y: 1 }, look: v(0, -1, 0) });
  eq(w.player.up.y, 1, 'on the floor');
  ok(w.player.pos.y < 0.05, `at the bottom: y ${w.player.pos.y}`);
});
