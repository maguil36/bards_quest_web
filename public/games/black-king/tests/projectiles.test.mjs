// projectiles.test.mjs: shots and blasts. Owner 'player' hits enemies, anyone else hits her.
import { test, eq, ok, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { spawnProjectile } from '../sim/projectiles.js';
import { v } from '../sim/vec.js';

const fresh = () => createWorld({ seed: 21, scenario: 'empty' });

test('a straight enemy shot hits her', () => {
  const w = fresh();
  spawnProjectile(w, { owner: 1, pos: v(0, 1, -5), vel: v(0, 0, 10), damage: 8 });
  run(w, 1);
  eq(w.player.hp, w.player.maxHp - 8, 'hp after the shot');
  eq(w.projectiles.length, 0, 'shot removed');
});

test('a fast shot does not tunnel through her', () => {
  const w = fresh();
  spawnProjectile(w, { owner: 1, pos: v(0, 0.9, -6), vel: v(0, 0, 200), damage: 8 });
  run(w, 0.2);
  eq(w.player.hp, w.player.maxHp - 8, 'hit at 200 m/s');
});

test('a player shot damages the enemy it crosses', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -3));
  spawnProjectile(w, { owner: 'player', pos: v(0, 0.8, -6), vel: v(0, 0, 15), damage: 8 });
  run(w, 0.5);
  ok(e.hp < 100, `enemy hp ${e.hp}`);
  eq(w.projectiles.length, 0, 'shot used up');
});

test('an arcing shot drops under gravity', () => {
  const w = fresh();
  const pr = spawnProjectile(w, { owner: 1, pos: v(8, 5, -10), vel: v(0, 0, 5), damage: 4, gravity: 9.8 });
  run(w, 0.5);
  ok(pr.pos.y < 5 - 1, `height after 0.5 s: ${pr.pos.y.toFixed(2)}`);
});

test('a shot dies on the arena floor and on the walls', () => {
  const w = fresh();
  const floor = spawnProjectile(w, { owner: 1, pos: v(10, 1, -10), vel: v(0, -10, 0), damage: 4 });
  const wall = spawnProjectile(w, { owner: 1, pos: v(0, 1, 0), vel: v(60, 0, 0), damage: 4 });
  run(w, 1);
  ok(floor.dead, 'floor');
  ok(wall.dead, 'wall');
  eq(w.projectiles.length, 0, 'both removed');
});

test('a shot is removed at the end of its life', () => {
  const w = fresh();
  const pr = spawnProjectile(w, { owner: 1, pos: v(20, 2, 20), vel: v(0, 0, 1), damage: 4, life: 0.5 });
  run(w, 0.6);
  ok(pr.dead, 'dead after its life');
  eq(w.projectiles.length, 0, 'removed');
});

test('a blast does less damage farther from its centre (falloff)', () => {
  const w = fresh();
  spawnProjectile(w, { owner: 1, pos: v(0, 0.9, -2), vel: v(0, 0, 0), damage: 0, life: 0.02, blast: { radius: 4, damage: 20 } });
  const events = run(w, 0.1);
  ok(events.some((x) => x.type === 'explosion' && x.radius === 4), 'explosion event');
  near(w.player.hp, w.player.maxHp - 15, 0.6, 'hp after a blast 2 m away');
});

test('a player blast hurts an enemy in its radius and not one outside', () => {
  const w = fresh();
  const near = spawnEnemy(w, 'pawn', v(0, 0, -3));
  const far = spawnEnemy(w, 'pawn', v(0, 0, 9));
  spawnProjectile(w, { owner: 'player', pos: v(0, 0.5, -3), vel: v(0, 0, 0), damage: 0, life: 0.02, blast: { radius: 4, damage: 35 } });
  run(w, 0.1);
  ok(near.hp < 100 - 20, `near enemy hp ${near.hp}`);
  eq(far.hp, 100, 'far enemy untouched');
});

test('a shot with no blast leaves no explosion', () => {
  const w = fresh();
  spawnProjectile(w, { owner: 1, pos: v(20, 2, 20), vel: v(0, 0, 1), damage: 4, life: 0.1 });
  const events = run(w, 0.2);
  eq(events.filter((x) => x.type === 'explosion').length, 0, 'no explosion');
});

// A local helper so the blast test reads cleanly.
function near(a, b, tol, msg) {
  ok(Math.abs(a - b) <= tol, `${msg}: expected ${b} +-${tol}, got ${a}`);
}
