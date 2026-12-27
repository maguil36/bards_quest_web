// ammo.test.mjs: shots and ammo, bow arrows that stay where they hit, the harder blast, and the confused state.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { spawnProjectile } from '../sim/projectiles.js';
import { ammoOf, hasAmmo, spendAmmo, addAmmo, refillAmmo } from '../sim/ammo.js';
import { stickArrow, clearArrows } from '../sim/arrows.js';
import { startWave } from '../sim/waves.js';
import { fireOnActive } from '../sim/ranged.js';
import { AMMO, BLAST, PICKUP } from '../data/ranged.js';
import { v } from '../sim/vec.js';

const fresh = () => createWorld({ seed: 21, scenario: 'empty' });
const arrowShot = (w, pos, vel) => spawnProjectile(w, { owner: 'player', weapon: 'bow', type: 'arrow', pos, vel, damage: 10, life: 3, headMult: 3 });
// What fireShots does for one bow shot: one shot of ammo spent per shot spawned.
const fire = (w, pos, vel) => { spendAmmo(w, 'bow', 1); return arrowShot(w, pos, vel); };
const events = (w, type) => w.events.filter((e) => e.type === type);

test('ammo starts full and a shot takes one off, never below zero', () => {
  const w = fresh();
  eq(ammoOf(w.player, 'bow'), AMMO.bow, 'bow full');
  eq(ammoOf(w.player, 'rpg'), AMMO.rpg, 'rpg full');
  eq(ammoOf(w.player, 'whip'), Infinity, 'whip has no ammo');
  spendAmmo(w, 'rpg', 1);
  eq(ammoOf(w.player, 'rpg'), AMMO.rpg - 1, 'one rocket less');
  eq(events(w, 'ammo').length, 1, 'ammo event');
  eq(events(w, 'ammo')[0].left, AMMO.rpg - 1, 'event carries the count left');
  spendAmmo(w, 'rpg', 99);
  eq(ammoOf(w.player, 'rpg'), 0, 'never below zero');
});

test('hasAmmo: empty weapons cannot fire, a fraymotif or a weapon with no ammo can', () => {
  const w = fresh();
  spendAmmo(w, 'rpg', AMMO.rpg);
  eq(hasAmmo(w, 'rpg'), false, 'empty rpg');
  eq(hasAmmo(w, 'whip'), true, 'whip has no ammo');
  w.motif = { id: 'test' };
  eq(hasAmmo(w, 'rpg'), true, 'a fraymotif running');
  w.motif = null;
});

test('nothing is spent during a fraymotif', () => {
  const w = fresh();
  w.motif = { id: 'test' };
  spendAmmo(w, 'bow', 5);
  eq(ammoOf(w.player, 'bow'), AMMO.bow, 'bow unchanged');
  w.motif = null;
});

test('addAmmo adds up to the maximum and announces it', () => {
  const w = fresh();
  spendAmmo(w, 'bow', 3);
  w.events.length = 0;
  addAmmo(w, 'bow', 10);
  eq(ammoOf(w.player, 'bow'), AMMO.bow, 'capped at the maximum');
  eq(events(w, 'ammo').length, 1, 'one ammo event');
});

test('refillAmmo fills everything, clears the arrows and announces only what changed', () => {
  const w = fresh();
  spendAmmo(w, 'bow', 4);
  w.stuck = [{ id: 99, pos: v(0, 1, 0), dir: v(0, 0, 1), enemyId: null, local: null, floor: false, stuckAt: 0 }];
  w.events.length = 0;
  refillAmmo(w);
  eq(ammoOf(w.player, 'bow'), AMMO.bow, 'bow full');
  eq(ammoOf(w.player, 'rpg'), AMMO.rpg, 'rpg full');
  eq(w.stuck.length, 0, 'arrows removed');
  const changed = events(w, 'ammo').map((e) => e.weapon);
  eq(changed.join(','), 'bow', 'only bow changed');
});

test('each shot a move spawns takes one off the ammo', () => {
  const w = fresh();
  const a = { def: { shot: { type: 'arrow', speed: 60, damage: 10, count: 3, life: 3, headMult: 1 } }, weapon: 'bow', chargeMult: 1, aimed: false };
  fireOnActive(w, a);
  eq(w.projectiles.length, 3, 'three arrows fired');
  eq(ammoOf(w.player, 'bow'), AMMO.bow - 3, 'three shots of ammo spent');
});

test('a new wave refills the ammo', () => {
  const w = fresh();
  spendAmmo(w, 'rpg', AMMO.rpg);
  startWave(w, 1);
  eq(ammoOf(w.player, 'rpg'), AMMO.rpg, 'rpg full after startWave');
});

test('twelve arrows into a wall, walked over, give twelve back', () => {
  const w = fresh();
  for (let i = 0; i < 12; i++) fire(w, v(30, 1.2, i - 6), v(60, 0, 0));
  run(w, 0.5);
  eq(ammoOf(w.player, 'bow'), 0, 'no ammo while they lie in the wall');
  eq(w.stuck.length, 12, 'twelve arrows stuck');
  for (const a of [...w.stuck]) {
    w.player.pos = v(a.pos.x, a.pos.y, a.pos.z);
    run(w, DT);
  }
  eq(w.stuck.length, 0, 'every arrow taken back');
  eq(ammoOf(w.player, 'bow'), AMMO.bow, 'twelve arrows back');
});

test('an arrow cannot be taken back in the first 0.35 s', () => {
  const w = fresh();
  fire(w, v(30, 1.2, 0), v(60, 0, 0));
  run(w, 0.3);
  eq(w.stuck.length, 1, 'stuck');
  w.player.pos = v(w.stuck[0].pos.x, w.stuck[0].pos.y, w.stuck[0].pos.z);
  run(w, DT);
  eq(w.stuck.length, 1, 'too soon to take it');
  run(w, 0.4);
  eq(w.stuck.length, 0, 'taken after the wait');
});

test('pickup is only within reach of her chest or her feet', () => {
  const w = fresh();
  fire(w, v(30, 1.2, 0), v(60, 0, 0));
  run(w, 0.5);
  const a = w.stuck[0];
  w.player.pos = v(a.pos.x - (PICKUP.reach + 1), 0, a.pos.z);
  run(w, DT);
  eq(w.stuck.length, 1, 'too far away');
  w.player.pos = v(a.pos.x - (PICKUP.reach - 0.3), 0, a.pos.z);
  run(w, DT);
  eq(w.stuck.length, 0, 'in reach');
  eq(events(w, 'arrowPickup').length, 1, 'pickup event');
});

test('an arrow in an enemy moves with it and keeps its distance from the enemy centre', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -8));
  fire(w, v(0, 1.0, -20), v(0, 0, 40));
  run(w, 0.4);
  const a = w.stuck[0];
  ok(a && a.enemyId === e.id, 'stuck in the pawn');
  const before = Math.hypot(a.pos.x - e.pos.x, a.pos.y - e.pos.y, a.pos.z - e.pos.z);
  e.pos.x += 3;
  run(w, DT);
  const after = Math.hypot(a.pos.x - e.pos.x, a.pos.y - e.pos.y, a.pos.z - e.pos.z);
  near(after, before, 0.05, 'distance from the enemy kept');
  ok(a.pos.x > 2.5, `arrow moved with the enemy: x ${a.pos.x.toFixed(2)}`);
});

test('an arrow falls to the floor when its enemy dies', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -8));
  fire(w, v(0, 1.0, -20), v(0, 0, 40));
  run(w, 0.4);
  e.state = 'dead';
  run(w, DT);
  const a = w.stuck[0];
  eq(a.enemyId, null, 'free');
  near(a.pos.y, 0.05, 1e-6, 'on the floor');
  ok(Math.abs(a.dir.y) < 0.1, `flat direction ${a.dir.y}`);
});

test('an arrow whose life runs out in mid-air drops to the floor below its point', () => {
  const w = fresh();
  spendAmmo(w, 'bow', 1);   // the shot was paid for, as fireShots does
  spawnProjectile(w, { owner: 'player', weapon: 'bow', type: 'arrow', pos: v(10, 6, 10), vel: v(0, 0, 0.5), damage: 1, life: 0.05 });
  run(w, 0.1);
  eq(w.stuck.length, 1, 'stuck on the floor');
  near(w.stuck[0].pos.y, 0.05, 1e-6, 'floor height');
  near(w.stuck[0].pos.x, 10, 0.05, 'below where it ended');
});

test('at most twelve arrows and ammo together: the oldest arrow goes first', () => {
  const w = fresh();
  for (let i = 0; i < 12; i++) fire(w, v(30, 1.2, i - 6), v(60, 0, 0));
  run(w, 0.5);
  addAmmo(w, 'bow', 5);
  eq(ammoOf(w.player, 'bow'), 0, 'no room for ammo while arrows lie about');
  const oldest = w.stuck[0].id;
  // An arrow lands after a refill (ammo full, one in flight): one arrow goes.
  refillAmmo(w);
  for (let i = 0; i < 12; i++) w.stuck.push({ id: 900 + i, pos: v(0, 0, 0), dir: v(0, 0, 1), enemyId: null, local: null, floor: true, stuckAt: 0 });
  stickArrow(w, { vel: v(60, 0, 0) }, v(39, 1, 0), 'hit', undefined);
  ok(w.stuck.length + ammoOf(w.player, 'bow') <= AMMO.bow, `total ${w.stuck.length + ammoOf(w.player, 'bow')}`);
  ok(!w.stuck.some((a) => a.id === oldest), 'oldest gone');
});

test('a player blast confuses the enemies in it: 3.5 s, rooks and bishops 1.4 s', () => {
  const w = fresh();
  const pawn = spawnEnemy(w, 'pawn', v(0, 0, -3));
  const rook = spawnEnemy(w, 'rook', v(2.5, 0, -3));
  spawnProjectile(w, { owner: 'player', pos: v(0, 0.9, -3), vel: v(0, 0, 0), damage: 0, life: 0.02, blast: { radius: 4, damage: 35 } });
  const evs = run(w, 0.1);
  const ev = (id) => evs.find((e) => e.type === 'confused' && e.enemyId === id);
  ok(ev(pawn.id), 'pawn confused event');
  ok(ev(rook.id), 'rook confused event');
  near(pawn.confusedUntil, ev(pawn.id).time + BLAST.confuse, 1e-6, 'pawn time');
  near(rook.confusedUntil, ev(rook.id).time + BLAST.confuseBig, 1e-6, 'rook time');
});

test('the blast knocks the one it hurts harder than the ones only knocked', () => {
  const w = fresh();
  const hit = spawnEnemy(w, 'pawn', v(0, 0, -3));
  const near2 = spawnEnemy(w, 'pawn', v(2.5, 0, -3));
  spawnProjectile(w, { owner: 'player', pos: v(0, 0.9, -3), vel: v(0, 0, 0), damage: 0, life: 0.02, blast: { radius: 4, damage: 35 } });
  run(w, DT);   // the blast lands in this step, before gravity takes any lift back
  near(hit.vel.y, BLAST.lift, 0.05, 'lift of the one that takes the damage');
  near(near2.vel.y, BLAST.nearLift, 0.05, 'lift of the one only knocked');
});

test('a confused pawn hits its neighbour and never her', () => {
  const w = fresh();
  const a = spawnEnemy(w, 'pawn', v(-20, 0, -20));
  const b = spawnEnemy(w, 'pawn', v(-19.1, 0, -20));
  a.confusedUntil = w.time + 5;
  const evs = run(w, 2);
  ok(b.hp < 100, `neighbour hit, hp ${b.hp}`);
  ok(evs.some((e) => e.type === 'confusedSwing' && e.enemyId === a.id && e.targetId === b.id), 'swing event');
  eq(w.player.hp, 100, 'she is never hurt');
  ok(a.state === 'confused', `state ${a.state}`);
});

test('a confused enemy goes back to its free state when the time is up', () => {
  const w = fresh();
  const a = spawnEnemy(w, 'pawn', v(-20, 0, -20));
  a.confusedUntil = w.time + 0.5;
  run(w, 0.3);
  eq(a.state, 'confused', 'still confused');
  run(w, 0.5);
  ok(a.state !== 'confused', `state after the time ${a.state}`);
});

test('the same seed gives the same result', () => {
  const play = () => {
    const w = createWorld({ seed: 9, scenario: 'empty' });
    const a = spawnEnemy(w, 'pawn', v(-20, 0, -20));
    spawnEnemy(w, 'pawn', v(-19.1, 0, -20));
    spawnEnemy(w, 'rook', v(-17, 0, -21));
    a.confusedUntil = w.time + 4;
    for (let i = 0; i < 4; i++) fire(w, v(0, 1.2, i - 2), v(60, 0, 0));
    run(w, 3);
    return JSON.stringify({ en: w.enemies.map((e) => [e.pos, e.hp, e.state]), stuck: w.stuck, ammo: w.player.ammo });
  };
  eq(play(), play(), 'two runs');
});

test('no shot leaves an arrow during a fraymotif', () => {
  const w = fresh();
  w.motif = { id: 'test' };
  stickArrow(w, { vel: v(60, 0, 0) }, v(39, 1, 0), 'hit', undefined);
  eq((w.stuck || []).length, 0, 'nothing stuck');
  w.motif = null;
});

test('clearArrows empties the arena', () => {
  const w = fresh();
  fire(w, v(30, 1.2, 0), v(60, 0, 0));
  run(w, 0.5);
  clearArrows(w);
  eq(w.stuck.length, 0, 'cleared');
});
