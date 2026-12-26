// Avenge: block, parry, counters, reflected shots and the Tempest Tonic dodge.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { hurtPlayer, startMove, playerDamageFactor } from '../sim/combat.js';

function foe(world, o = {}) {
  world.debug.freezeAI = true;
  const e = {
    kind: 'enemy', id: world.nextId++, type: 'pawn', pos: v(0, 0, -3), vel: v(), up: v(0, 1, 0), facing: v(0, 0, 1),
    hp: 100, maxHp: 100, state: 'idle', stateTime: 0, grounded: true, morale: 70, antagonized: false, broken: false,
    cooldown: 0, hasToken: false, shield: 0, targetId: 0, radius: 0.4, height: 1.6, speed: 4.5, prevState: 'idle', wantsToken: false, deathNoted: false, wobble: 0, ai: { lastHp: o.hp ?? 100 }, ...o
  };
  world.enemies.push(e);
  return e;
}
const hold = (w, s) => run(w, s, { held: { avenge: true } });
const release = (w, s) => run(w, s, { held: {} });

test('holding avenge on her feet enters the block state, and letting go leaves it', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  run(w, 0.02, { held: { avenge: true } });
  eq(w.player.state, 'block');
  release(w, 0.02);
  eq(w.player.state, 'free');
});

test('a front hit while blocking does 20 percent of its damage', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  hold(w, 0.3);
  eq(hurtPlayer(w, { amount: 50, from: v(0, 0, -3) }), 'blocked');
  eq(w.player.hp, 90);
});

test('a hit from behind is not blocked', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  hold(w, 0.3);
  eq(hurtPlayer(w, { amount: 50, from: v(0, 0, 3) }), 'hit');
  eq(w.player.hp, 50);
});

test('a pawn parried inside the window goes straight into an Abuse, with no damage', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -1) });
  hold(w, 0.05);
  eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'parried');
  eq(w.player.state, 'abuse');
  eq(e.state, 'abused');
  eq(w.player.hp, 100);
  ok(w.events.some((x) => x.type === 'parry' && x.enemyId === e.id), 'parry event');
});

test('the parry window closes after 0.2 s of holding', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -1) });
  hold(w, 0.3);
  eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'blocked');
  eq(e.state, 'idle', 'not parried');
});

test('releasing and re-pressing within 0.3 s gives no fresh parry window', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -1) });
  hold(w, 0.05);
  release(w, 0.1);
  hold(w, 0.02);
  eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'blocked', 'mashing does not parry');
  eq(e.state, 'idle');
});

test('re-pressing after 0.5 s of release gives a fresh parry window', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -1) });
  hold(w, 0.05);
  release(w, 0.5);
  hold(w, 0.02);
  eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'parried');
});

test('an unknown enemy type parries as a counter: the enemy staggers and she gets a 2x counter window', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { type: 'rook', hp: 400, maxHp: 400, pos: v(0, 0, -2) });
  hold(w, 0.05);
  eq(hurtPlayer(w, { amount: 30, from: e.pos, sourceId: e.id }), 'parried');
  eq(e.state, 'flinch', 'staggered');
  eq(e.hp, 400, 'no damage from the parry');
  near(w.player.counter, 1.2, 0.001, 'counter window');
  near(playerDamageFactor(w), 2, 1e-9, 'damage doubled in the window');
});

test('the counter window runs down over time', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.counter = 1.2;
  run(w, 0.5, {});
  near(w.player.counter, 0.7, 0.02);
  run(w, 1.0, {});
  eq(w.player.counter, 0);
});

// The shot's own flight back is covered in integration.test.mjs.
test('a projectile from behind is not parried', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  hold(w, 0.05);
  const shot = { owner: 2, pos: v(0, 0, 3), vel: v(0, 0, -6), radius: 0.3, damage: 8, life: 2 };
  eq(hurtPlayer(w, { amount: 8, from: shot.pos, projectile: shot }), 'hit');
  eq(shot.owner, 2);
});

test('the parry needs the hit to come from the front arc', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, 2) });
  hold(w, 0.05);
  eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'hit', 'behind her, so no block at all');
  eq(e.state, 'idle');
});

test('blocking from attack recovery cancels the attack', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  ok(startMove(w, 'L1'));
  run(w, 0.3, {});
  eq(w.player.attack.phase, 'recovery');
  hold(w, 0.02);
  eq(w.player.state, 'block');
  eq(w.player.attack, null);
});

test('blocking is not possible in the startup of an attack', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  ok(startMove(w, 'L1'));
  hold(w, 0.02);
  eq(w.player.state, 'attack');
});

test('in Tempest Tonic, avenge dodges on press and never blocks', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.motif = { id: 'tempest-tonic' };
  run(w, 0.02, { pressed: { avenge: true }, held: { avenge: true } });
  eq(w.player.state, 'dodge');
  run(w, 0.1, { held: { avenge: true } });
  ok(w.player.state !== 'block', 'holding does not block');
});

test('a hit during the dodge is dodged, and a quick one counts as perfect', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.motif = { id: 'tempest-tonic' };
  run(w, 0.02, { pressed: { avenge: true } });
  eq(hurtPlayer(w, { amount: 50, from: v(0, 0, -3) }), 'dodged');
  eq(w.player.hp, 100);
  const dodge = w.events.find((x) => x.type === 'dodge');
  eq(dodge.perfect, true);
});

test('the dodge ends after its time and the late hit lands', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.motif = { id: 'tempest-tonic' };
  run(w, 0.02, { pressed: { avenge: true } });
  run(w, 0.5, {});
  eq(w.player.state, 'free');
  eq(hurtPlayer(w, { amount: 50, from: v(0, 0, -3) }), 'hit');
});
