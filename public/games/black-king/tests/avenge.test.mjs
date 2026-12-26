// Avenge: block, parry, counters, reflected shots and the Tempest Tonic dodge.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { hurtPlayer, startMove, playerDamageFactor } from '../sim/combat.js';
import { spawnProjectile } from '../sim/projectiles.js';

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

test('the parry window closes after 0.25 s of holding', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -1) });
  hold(w, 0.3);
  eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'blocked');
  eq(e.state, 'idle', 'not parried');
});

test('re-pressing within 0.15 s of a release gets no parry window (mashing)', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -1) });
  hold(w, 0.05);
  release(w, 0.05);
  hold(w, 0.02);
  eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'blocked', 'mashing does not parry');
  eq(e.state, 'idle');
});

test('re-pressing after a short release gives a fresh parry window', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -1) });
  hold(w, 0.05);
  release(w, 0.3);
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

test('an idle enemy out of aim range behind her is not blocked', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, 8) });
  hold(w, 0.05);
  eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'hit', 'behind her, nothing to turn to');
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

test('a melee hit from a winding-up enemy behind her is blocked, because the guard turned to it', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, 3), state: 'windup' });
  hold(w, 0.3);   // past the parry window, so it is a plain block
  near(w.player.facing.z, 1, 1e-6, 'turned to the threat');
  eq(hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id }), 'blocked');
  eq(w.player.hp, 90);
});

test('the guard turns to a shot coming at her', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  foe(w, { pos: v(0, 0, -20) });   // out of aim range, so only the shot counts
  spawnProjectile(w, { owner: 7, pos: v(0, 0, 6), vel: v(0, 0, -20), radius: 0.3, damage: 8, blast: null, life: 2, type: 'shot' });
  hold(w, 0.02);
  near(w.player.facing.z, 1, 1e-6, 'faces the shot');
});

test('a shot on the guard does no damage and is deflected', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  hold(w, 0.3);
  const shot = { owner: 2, pos: v(0, 0, -6), vel: v(0, 0, 20), radius: 0.3, damage: 8, life: 2, weapon: 'bow' };
  const verdict = hurtPlayer(w, { amount: 8, from: shot.pos, projectile: shot });
  eq(verdict, 'blocked');
  eq(w.player.hp, 100, 'no damage');
  const d = w.events.find((x) => x.type === 'deflect');
  ok(d, 'deflect event');
  eq(d.mode, 'guard');
  eq(d.weapon, 'whip', 'her weapon, for the clip');
});

test('a parried shot is reported as a parry with projectile set, and deals no damage', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  hold(w, 0.05);
  const shot = { owner: 2, pos: v(0, 0, -6), vel: v(0, 0, 20), radius: 0.3, damage: 8, life: 2 };
  eq(hurtPlayer(w, { amount: 8, from: shot.pos, projectile: shot, sourceId: 2 }), 'parried');
  eq(w.player.hp, 100);
  const p = w.events.find((x) => x.type === 'parry');
  ok(p && p.projectile === true, 'parry {projectile: true}');
  eq(p.weapon, 'whip');
});

test('a blocked melee hit pushes her back at 3 m/s and sets guardHit', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -3) });
  hold(w, 0.3);
  w.player.vel = v(0, 0, 0);
  hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
  near(w.player.vel.z, 3, 1e-6, 'pushed back');
  eq(w.player.guardHit, w.time, 'guardHit');
  const b = w.events.find((x) => x.type === 'blocked');
  ok(b && b.enemyId === e.id && b.weapon === 'whip' && b.pos, 'blocked event fields');
});

test('walking backwards while blocking still blocks', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -3) });
  run(w, 0.3, { held: { avenge: true }, move: { x: 0, y: -1 } });
  eq(w.player.state, 'block', 'still guarding');
  eq(hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id }), 'blocked', 'front hit blocked');
});

test('the guard strafes: moving sideways in block does not turn her', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const before = { ...w.player.facing };
  run(w, 0.4, { held: { avenge: true }, move: { x: 1, y: 0 } });
  near(w.player.facing.x, before.x, 1e-9, 'facing x kept');
  near(w.player.facing.z, before.z, 1e-9, 'facing z kept');
});

test('a press during the attack start-up guards as soon as the attack ends', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  ok(startMove(w, 'L1'));
  run(w, 1.2, { held: { avenge: true } });
  eq(w.player.state, 'block');
});

test('holding avenge in the air guards too (the guard is up while gliding)', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.pos = v(0, 10, 0); w.player.grounded = false;
  run(w, 0.1, { held: { avenge: true } });
  eq(w.player.state, 'block');
});
