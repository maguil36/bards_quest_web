// Rage: scaling, idle drain, invincibility, antagonize, heal and the encounter rule.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { rageFactor, addRage, spendRage, inEncounter } from '../sim/rage.js';
import { attackSpeed, swapSpeed } from '../sim/combat.js';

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

test('rage scales damage, attack speed and swap speed linearly', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 50;
  near(rageFactor(w.player, 1.5), 1.25, 1e-9, 'damage at half Rage');
  near(attackSpeed(w), 1.15, 1e-9, 'attack speed at half Rage');
  w.player.rage = 100;
  near(swapSpeed(w), 2, 1e-9, 'swap speed at full Rage');
  w.player.rage = 0;
  near(attackSpeed(w), 1, 1e-9, 'no Rage, no scaling');
});

test('idle drain starts after 6 seconds without fighting, at 1 per second', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 50;
  run(w, 6, {});
  near(w.player.rage, 50, 0.05, 'nothing drained yet');
  run(w, 2, {});
  near(w.player.rage, 48, 0.1, 'two seconds of drain');
});

test('addRage clamps at 100 and emits rageFull once', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 90;
  addRage(w, 20);
  eq(w.player.rage, 100);
  eq(w.events.filter((x) => x.type === 'rageFull').length, 1);
  addRage(w, 12);
  eq(w.player.rage, 100);
  eq(w.events.filter((x) => x.type === 'rageFull').length, 1, 'not again');
});

test('spendRage refuses when there is not enough, and takes it when there is', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 10;
  eq(spendRage(w, 20), false);
  eq(w.player.rage, 10);
  eq(spendRage(w, 5), true);
  eq(w.player.rage, 5);
});

test('invincibility turns on, drains 15 Rage per second, and turns off at zero', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 30;
  const ev = run(w, 3, { pressed: { invincible: true } });
  const on = ev.find((x) => x.type === 'invincible' && x.on === true);
  const off = ev.find((x) => x.type === 'invincible' && x.on === false);
  ok(on, 'turned on');
  ok(off, 'turned off');
  eq(w.player.rage, 0);
  eq(w.player.invincible, false);
});

test('invincibility cannot turn on with no Rage', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  run(w, 0.02, { pressed: { invincible: true } });
  eq(w.player.invincible, false);
});

test('pressing invincibility again turns it off', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 60;
  run(w, 0.02, { pressed: { invincible: true } });
  eq(w.player.invincible, true);
  run(w, 0.02, { pressed: { invincible: true } });
  eq(w.player.invincible, false);
});

test('antagonize targets the locked enemy over the nearest one', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const near1 = foe(w, { pos: v(0, 0, -2) });
  const locked = foe(w, { pos: v(0, 0, -5) });
  w.player.lockId = locked.id;
  run(w, 0.02, { pressed: { antagonize: true } });
  eq(locked.antagonized, true);
  eq(near1.antagonized, false);
});

test('antagonize takes the nearest enemy in range and ignores ones out of range', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const far = foe(w, { pos: v(0, 0, -30) });
  run(w, 0.02, { pressed: { antagonize: true } });
  eq(far.antagonized, false, 'beyond 25 m');
  const close = foe(w, { pos: v(0, 0, -10) });
  run(w, 0.02, { pressed: { antagonize: true } });
  eq(close.antagonized, true);
});

test('heal between waves turns Rage into health: 100 Rage restores half of max over 2 seconds', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.hp = 50;
  w.player.rage = 100;
  run(w, 1, { held: { heal: true } });
  near(w.player.hp, 75, 0.2, 'hp after 1 s');
  near(w.player.rage, 50, 0.2, 'rage after 1 s');
});

test('heal stops at full health and never wastes Rage', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.hp = 99;
  w.player.rage = 100;
  run(w, 2, { held: { heal: true } });
  eq(w.player.hp, 100);
  near(w.player.rage, 98, 0.05, 'only the 2 Rage needed was spent');
});

test('heal does nothing with no Rage, or at full health', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.hp = 50;
  run(w, 1, { held: { heal: true } });
  eq(w.player.hp, 50);
  const full = createWorld({ seed: 1, scenario: 'empty' });
  full.player.rage = 100;
  run(full, 1, { held: { heal: true } });
  eq(full.player.rage, 100);
});

test('heal is blocked while an enemy is alive', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.hp = 50;
  w.player.rage = 100;
  foe(w, { pos: v(0, 0, -20) });
  run(w, 1, { held: { heal: true } });
  eq(w.player.hp, 50);
  eq(w.player.rage, 100);
});

test('heal is blocked while a wave is active', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.hp = 50;
  w.player.rage = 100;
  w.wave = { n: 1, active: true, queue: ['pawn'], breakTime: 0, restartIn: 0, spawnTimer: 99, won: false };
  run(w, 1, { held: { heal: true } });
  eq(w.player.hp, 50);
});

test('an encounter is any living enemy or an active wave', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  eq(inEncounter(w), false, 'empty arena');
  const e = foe(w);
  eq(inEncounter(w), true, 'living enemy');
  e.state = 'dead';
  eq(inEncounter(w), false, 'only the dead');
  w.wave = { n: 1, active: true, queue: [], breakTime: 0, restartIn: 0, spawnTimer: 0, won: false };
  eq(inEncounter(w), true, 'wave on');
});
