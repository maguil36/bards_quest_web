// movement.test.mjs: player movement, jumps, gravity button, walls, fall damage and respawn.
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

test('walking on the floor reaches runSpeed', () => {
  const w = fresh();
  run(w, 1.5, { move: { x: 0, y: 1 } });
  near(speedXZ(w.player), 7.5, 0.05, 'speed');
  ok(w.player.pos.z < -5, 'moved forward');
});

test('block walks at 35 percent speed', () => {
  const w = fresh();
  setState(w.player, 'block');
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
  eq(w.player.hp, 100, 'hp');
});

test('twenty air jumps keep her rising', () => {
  const w = fresh();
  let grounded = false;
  const events = run(w, 2.4, (i, world) => {
    if (i > 0 && i < 120 && world.player.grounded) grounded = true;
    return { pressed: i % 6 === 0 && i < 120 ? { jump: true } : {} };
  });
  ok(!grounded, 'never touched the floor during the air jumps');
  eq(events.filter((e) => e.type === 'jump' && e.air).length, 19, 'air jumps');
  ok(w.player.pos.y > 5, `rose (y=${w.player.pos.y.toFixed(2)})`);
});

test('the gravity button attaches her to a wall and she walks on it', () => {
  const w = fresh();
  onWall(w, { x: -38, y: 5, z: 0 }, { x: 0, y: 1, z: 0 });
  const ev = run(w, 0.05, { pressed: { gravity: true } });
  ok(find(ev, 'surface'), 'surface event');
  near(w.player.up.x, 1, 1e-9, 'up.x');
  run(w, 1, { move: { x: 0, y: 1 }, look: v(0, 0, -1) });
  const p = w.player;
  near(p.pos.x, -HALF, 1e-9, 'stays on the wall');
  near(p.up.x, 1, 1e-9, 'up kept');
  ok(p.grounded, 'grounded on the wall');
  ok(p.pos.z < -5, `walked along the wall (z=${p.pos.z.toFixed(2)})`);
});

test('she sticks to and walks along each of the four walls', () => {
  const walls = [
    { pos: { x: -38, y: 5, z: 0 }, up: { x: 1, y: 0, z: 0 }, tangent: { x: 0, y: 0, z: -1 }, axis: 'z' },
    { pos: { x: 38, y: 5, z: 0 }, up: { x: -1, y: 0, z: 0 }, tangent: { x: 0, y: 0, z: 1 }, axis: 'z' },
    { pos: { x: 0, y: 5, z: -38 }, up: { x: 0, y: 0, z: 1 }, tangent: { x: 1, y: 0, z: 0 }, axis: 'x' },
    { pos: { x: 0, y: 5, z: 38 }, up: { x: 0, y: 0, z: -1 }, tangent: { x: -1, y: 0, z: 0 }, axis: 'x' }
  ];
  for (const wall of walls) {
    const w = fresh();
    onWall(w, wall.pos, { x: 0, y: 1, z: 0 });
    run(w, 0.05, { pressed: { gravity: true } });
    const p = w.player;
    near(p.up.x, wall.up.x, 1e-9, 'up.x');
    near(p.up.z, wall.up.z, 1e-9, 'up.z');
    run(w, 1, { move: { x: 0, y: 1 }, look: v(wall.tangent.x, wall.tangent.y, wall.tangent.z) });
    near(p.pos.x * p.up.x + p.pos.y * p.up.y + p.pos.z * p.up.z, -HALF, 1e-9, 'stays on its wall');
    ok(p.grounded, 'grounded');
    ok(Math.abs(p.pos[wall.axis]) > 5 && p.pos[wall.axis] * wall.tangent[wall.axis] > 0, `walked along it (${p.pos[wall.axis].toFixed(2)})`);
  }
});

test('the gravity button attaches her to the ceiling and she walks under it', () => {
  const w = fresh();
  onWall(w, { x: 0, y: H - 1.5, z: 0 }, { x: 0, y: 1, z: 0 });
  run(w, 0.05, { pressed: { gravity: true } });
  near(w.player.up.y, -1, 1e-9, 'up.y');
  run(w, 1, { move: { x: 0, y: 1 }, look: v(0, 0, -1) });
  const p = w.player;
  near(p.pos.y, H, 1e-9, 'stays on the ceiling');
  ok(p.grounded, 'grounded');
  ok(p.pos.z < -5, 'walked across the ceiling');
});

test('a gravity press on a wall edge next to the ceiling moves her to the ceiling', () => {
  const w = fresh();
  onWall(w, { x: -HALF, y: H - 1.5, z: 0 }, { x: 1, y: 0, z: 0 });
  w.player.grounded = true;
  run(w, 0.05, { pressed: { gravity: true } });
  near(w.player.up.y, -1, 1e-9, 'moved to the ceiling');
});

test('a second gravity press returns her to normal gravity and she falls down the wall', () => {
  const w = fresh();
  onWall(w, { x: -HALF, y: 5, z: 0 }, { x: 1, y: 0, z: 0 });
  w.player.grounded = true;
  const ev = run(w, 0.05, { pressed: { gravity: true } });
  ok(find(ev, 'surface'), 'surface event');
  eq(w.player.up.y, 1, 'normal gravity up');
  run(w, 0.5, {});
  ok(w.player.pos.y < 4, `falling (y=${w.player.pos.y.toFixed(2)})`);
});

test('a fall without a gravity press does damage from 20 m/s', () => {
  const w = fresh();
  onWall(w, { x: 0, y: 18, z: 0 }, { x: 0, y: 1, z: 0 });
  const events = run(w, 2, {});
  const land = find(events, 'land');
  ok(land && land.speed > 20 && !land.soft, 'hard landing');
  near(w.player.hp, 100 - (land.speed - 20) * 2.5, 0.01, 'hp after the fall');
});

test('a gravity press just before landing prevents the fall damage', () => {
  const w = fresh();
  onWall(w, { x: 0, y: 18, z: 0 }, { x: 0, y: 1, z: 0 });
  let pressed = false;
  const events = run(w, 2, (i, world) => {
    if (!pressed && world.player.pos.y < 0.5 && !world.player.grounded) { pressed = true; return { pressed: { gravity: true } }; }
    return {};
  });
  ok(find(events, 'fallCancel'), 'fallCancel event');
  const land = find(events, 'land');
  ok(land && land.soft, 'landing is soft');
  eq(w.player.hp, 100, 'no damage');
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
  const keys = ['light', 'heavy', 'avenge', 'abuse', 'antagonize'];
  for (let i = 0; i < 2000; i++) {
    const input = emptyInput();
    input.move = { x: rnd() * 2 - 1, y: rnd() * 2 - 1 };
    input.look = rnd() < 0.1 ? v(0, w.player.up.y, 0) : v(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5);
    if (rnd() < 0.05) input.pressed.gravity = true;
    if (rnd() < 0.1) input.pressed.jump = true;
    for (const k of keys) if (rnd() < 0.03) input.pressed[k] = true;
    input.held.jump = rnd() < 0.3;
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

test('facing is re-projected into the new plane when up changes', () => {
  const w = fresh();
  w.player.facing = v(-1, 0, 0);
  onWall(w, { x: -38, y: 5, z: 0 }, { x: 0, y: 1, z: 0 });
  run(w, 0.05, { pressed: { gravity: true } });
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

test('a gravity press near a wall falls to it without a jump in position', () => {
  const w = createWorld({ scenario: 'empty' });
  const p = w.player;
  p.pos = { x: 38, y: 0, z: 0 };
  let last = p.pos.x, biggest = 0;
  run(w, 1, (i) => { biggest = Math.max(biggest, Math.abs(p.pos.x - last)); last = p.pos.x; return i === 0 ? { pressed: { gravity: true } } : {}; });
  ok(biggest < 0.5, `moved ${biggest} m in one step`);
  ok(p.grounded && p.up.x < -0.9, 'not standing on the wall');
});
