// vials: which enemy the enemy vial shows (vialTarget) and where the rod sits for a health fraction (vialGeometry).
import { test, eq, near, ok } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { vialTarget, vialGeometry, vialClear, LINGER } from '../ui/vials.js';

// An enemy standing in front of her (in reach), or far off (out of reach).
function foe(world, o = {}) {
  const e = {
    kind: 'enemy', id: world.nextId++, type: 'pawn', pos: v(0, 0, -1), vel: v(), up: v(0, 1, 0), facing: v(0, 0, 1),
    hp: 50, maxHp: 100, state: 'idle', stateTime: 0, grounded: true, antagonized: false, broken: false,
    cooldown: 0, hasToken: false, shield: 0, targetId: 0, radius: 0.4, height: 1.6, speed: 4.5, prevState: 'idle',
    wantsToken: false, deathNoted: false, wobble: 0, ai: {}, ...o
  };
  world.enemies.push(e);
  return e;
}
const far = { x: 0, y: 0, z: -60 };

test('the vial picks the enemy her next attack would go for, with a fresh 0.6 s hold', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.debug.freezeAI = true;
  const e = foe(w);
  const t = vialTarget(w, null, 0.016);
  eq(t.id, e.id, 'the enemy in reach');
  near(t.time, LINGER, 1e-9, 'a fresh hold');
  eq(t.dead, false);
});

test('no enemies, and nothing held: no vial', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  eq(vialTarget(w, null, 0.016), null);
});

test('the last target stays for 0.6 s once it is out of reach, then goes', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.debug.freezeAI = true;
  const e = foe(w, { pos: v(far.x, far.y, far.z) });
  let held = { id: e.id, time: LINGER };
  held = vialTarget(w, held, 0.3);
  eq(held.id, e.id, 'still shown after 0.3 s');
  near(held.time, 0.3, 1e-9, 'counts down');
  held = vialTarget(w, held, 0.35);
  eq(held, null, 'gone after 0.6 s');
});

test('a new target in reach replaces the held one at once', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.debug.freezeAI = true;
  const old = foe(w, { pos: v(far.x, far.y, far.z) });
  const near1 = foe(w);
  const t = vialTarget(w, { id: old.id, time: LINGER }, 0.016);
  eq(t.id, near1.id, 'switches at once');
  near(t.time, LINGER, 1e-9);
});

test('a dead enemy stays for 0.6 s from its death, even with a new target in reach', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.debug.freezeAI = true;
  const dead = foe(w, { hp: 0, state: 'dead' });
  foe(w, { pos: v(0, 0, -2) });
  let held = vialTarget(w, { id: dead.id, time: LINGER }, 0);
  eq(held.id, dead.id, 'the dead one, not the new target');
  eq(held.dead, true);
  held = vialTarget(w, held, 0.4);
  eq(held.id, dead.id, 'still there at 0.4 s after death');
  held = vialTarget(w, held, 0.3);
  eq(held, null, 'gone 0.6 s after death, so the new target can take over');
});

test('an abused enemy is dropped at once', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.debug.freezeAI = true;
  const e = foe(w, { state: 'abused' });
  eq(vialTarget(w, { id: e.id, time: LINGER }, 0), null, 'held abused');
  eq(vialTarget(w, null, 0), null, 'never picked while abused');
});

test('a held enemy that is gone from the world is dropped at once', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  eq(vialTarget(w, { id: 999, time: LINGER }, 0), null);
});

test('the rod geometry: full, half, just above 0, and 0', () => {
  const full = vialGeometry(1), half = vialGeometry(0.5), above = vialGeometry(0.001), zero = vialGeometry(0);
  near(full.rod, 0, 1e-9, 'full rod at its place'); near(full.gel, 148, 1e-9, 'full gel');
  near(half.rod, -74, 1e-9, 'half rod'); near(half.gel, 74, 1e-9, 'half gel');
  ok(above.rod < -140 && above.rod > -158, 'just above 0 the rod is near its out-of-capsule end');
  ok(above.gel > 0 && above.gel < 1, 'a sliver of gel');
  near(zero.rod, -158, 1e-9, 'empty rod is out past the wall'); near(zero.gel, 0, 1e-9, 'no gel');
  near(vialGeometry(1.5).gel, 148, 1e-9, 'clamped to full');
  near(vialGeometry(-1).gel, 0, 1e-9, 'clamped to empty');
});

test('the two vials: the enemy one moves up when they would touch, and hers knows when it lies over the enemy', () => {
  const W = 67, H = 15, mine = { x: 300, y: 200 };
  const near1 = vialClear(mine, { x: 310, y: 195, foot: 280 }, W, H);
  eq(near1.y, 200 - H - 2, 'moved up, clear of hers');
  ok(near1.over, 'hers is over its body');
  const beside = vialClear(mine, { x: 400, y: 195, foot: 280 }, W, H);
  eq(beside.y, 195, 'beside: left alone'); ok(!beside.over);
  const farOff = vialClear(mine, { x: 300, y: 120, foot: 170 }, W, H);
  eq(farOff.y, 120, 'far off: left alone'); ok(!farOff.over, 'its feet are above hers');
});
