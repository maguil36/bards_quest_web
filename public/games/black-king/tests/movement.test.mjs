// movement.test.mjs: player movement, jumps, rise, wall and ceiling attach, glide, flight, fall damage and respawn.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, step, emptyInput } from '../sim/world.js';
import { setState, moveBasis } from '../sim/player.js';
import { v } from '../sim/vec.js';

const fresh = () => createWorld({ seed: 1 });
const H = 24, HALF = 40;
const speedXZ = (p) => Math.hypot(p.vel.x, p.vel.z);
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
  run(w, 1.5, { move: { x: 0, y: 1 }, held: { avenge: true } });
  near(speedXZ(w.player), 7.5 * 0.35, 0.05, 'block speed');
});

test('a ground jump rises, lands, and does no damage at a normal landing', () => {
  const w = fresh();
  const events = run(w, 1.5, (i) => ({ pressed: i === 0 ? { jump: true } : {} }));
  const jump = find(events, 'jump');
  ok(jump && jump.air === false, 'ground jump event');
  const land = find(events, 'land');
  ok(land && land.speed > 8 && land.speed < 10, 'landing speed near jumpSpeed');
  eq(w.player.hp, 100, 'hp');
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
  eq(events.filter((e) => e.type === 'rise').length, 0, 'no rise');
  ok(top <= y0 + 1e-6, `never above the start (top ${top.toFixed(3)})`);
});

test('a jump press in the air is dropped and does not jump on landing', () => {
  const w = fresh();
  onWall(w, { x: 0, y: 3, z: 0 }, { x: 0, y: 1, z: 0 });
  const events = run(w, 1.5, (i) => (i === 0 ? { pressed: { jump: true } } : {}));
  eq(events.filter((e) => e.type === 'jump').length, 0, 'no jump');
  ok(w.player.grounded, 'landed');
});

test('holding jump in the air rises at riseSpeed after riseDelay, and releasing ends the rise', () => {
  const w = fresh();
  onWall(w, { x: 0, y: 5, z: 0 }, { x: 0, y: 1, z: 0 });
  let rose = null;
  const events = run(w, 1.2, (i, world) => {
    if (i === 60) rose = world.player.vel.y;
    return i < 60 ? { held: { jump: true } } : {};
  });
  const rise = events.filter((e) => e.type === 'rise');
  eq(rise.length, 2, 'rise on, then off');
  eq(rise[0].on, true, 'on');
  eq(rise[1].on, false, 'off');
  near(rose, 6.5, 0.5, 'rising speed');
});

test('holding jump reaches the ceiling and lands on it', () => {
  const w = fresh();
  onWall(w, { x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 0 });
  w.player.grounded = true;
  run(w, 0.05, (i) => (i === 0 ? { pressed: { jump: true }, held: { jump: true } } : { held: { jump: true } }));
  const ev = run(w, 5, { held: { jump: true } });
  const p = w.player;
  eq(p.up.y, -1, 'on the ceiling');
  ok(p.grounded, 'grounded on the ceiling');
  near(p.pos.y, H, 0.05, 'feet on the ceiling');
  ok(find(ev, 'surface'), 'surface event');
});

test('releasing jump in the air stops the rise and she falls', () => {
  const w = fresh();
  onWall(w, { x: 0, y: 5, z: 0 }, { x: 0, y: 1, z: 0 });
  run(w, 0.8, { held: { jump: true } });
  const top = w.player.pos.y;
  run(w, 0.5, {});
  ok(w.player.pos.y < top, 'falling after release');
});

test('a tap next to a wall with no movement does not attach her', () => {
  const w = fresh();
  onWall(w, { x: -39.5, y: 5, z: 0 }, { x: 0, y: 1, z: 0 });
  run(w, 0.05, { pressed: { jump: true }, held: { jump: true } });
  eq(w.player.up.x, 0, 'still upright');
});

test('holding jump while walking at a wall attaches her to it, and she walks along it', () => {
  const w = fresh();
  const ev = stick(w, { x: -38, y: 5, z: 0 }, { x: -1, y: 0, z: 0 }, 1);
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
    { pos: { x: -39.3, y: 5, z: 0 }, look: { x: -1, y: 0, z: 0 }, up: { x: 1, y: 0, z: 0 }, tangent: { x: 0, y: 0, z: -1 }, axis: 'z' },
    { pos: { x: 39.3, y: 5, z: 0 }, look: { x: 1, y: 0, z: 0 }, up: { x: -1, y: 0, z: 0 }, tangent: { x: 0, y: 0, z: 1 }, axis: 'z' },
    { pos: { x: 0, y: 5, z: -39.3 }, look: { x: 0, y: 0, z: -1 }, up: { x: 0, y: 0, z: 1 }, tangent: { x: 1, y: 0, z: 0 }, axis: 'x' },
    { pos: { x: 0, y: 5, z: 39.3 }, look: { x: 0, y: 0, z: 1 }, up: { x: 0, y: 0, z: -1 }, tangent: { x: -1, y: 0, z: 0 }, axis: 'x' }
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
  stick(w, { x: -38, y: 5, z: 0 }, { x: -1, y: 0, z: 0 }, 1);
  const p = w.player;
  run(w, 0.05, { pressed: { jump: true }, held: { jump: true } });
  const ev = run(w, 0.05, {});   // released before wallPushTime: a tap
  const jump = find(ev, 'jump');
  ok(jump && jump.air === false, 'jump event on release');
  eq(p.up.x, 1, 'still on the wall right after the tap');
  let leftWall = false, back = false;
  run(w, 1.2, (i, world) => {
    if (world.player.pos.x > -39) leftWall = true;
    if (leftWall && world.player.grounded && world.player.up.x > 0.99) back = true;
    return {};
  });
  ok(leftWall, 'jumped off the wall');
  ok(back, 'fell back onto the wall');
});

test('holding jump 0.25 s on a wall pushes her off with normal gravity, and she does not re-attach while held', () => {
  const w = fresh();
  stick(w, { x: -38, y: 5, z: 0 }, { x: -1, y: 0, z: 0 }, 1);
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
  const again = stick(w, { x: -38, y: 5, z: 0 }, { x: -1, y: 0, z: 0 }, 1);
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
  near(w.player.hp, 100 - (land.speed - 20) * 2.5, 0.01, 'hp after the fall');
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
  eq(w.player.hp, 100, 'no damage from 20 m');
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
  eq(w.player.hp, 100, 'no damage');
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
  onWall(w, { x: -38, y: 5, z: 0 }, { x: 0, y: 1, z: 0 });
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

test('facing is re-projected into the new plane when she attaches', () => {
  const w = fresh();
  w.player.facing = v(-1, 0, 0);
  onWall(w, { x: -39.5, y: 5, z: 0 }, { x: 0, y: 1, z: 0 });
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
  near(p.hp, 90, 1e-9, 'hp');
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
  p.pos = v(36, 5, 0); p.grounded = false;
  let last = p.pos.x, biggest = 0;
  run(w, 1.5, (i, world) => {
    biggest = Math.max(biggest, Math.abs(world.player.pos.x - last));
    last = world.player.pos.x;
    return { held: { jump: true }, move: { x: 0, y: 1 }, look: v(1, 0, 0) };
  });
  ok(biggest < 0.5, `moved ${biggest} m in one step`);
  ok(p.grounded && p.up.x < -0.9, 'stuck to the wall');
});
