// ammo.test.mjs: shots and ammo, bow arrows that stay where they hit, the harder blast, and the confused state.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { spawnProjectile } from '../sim/projectiles.js';
import { ammoOf, hasAmmo, spendAmmo, addAmmo, refillAmmo } from '../sim/ammo.js';
import { stickArrow, takeArrows, arrowsNear } from '../sim/arrows.js';
import { startWave } from '../sim/waves.js';
import { fireOnActive } from '../sim/ranged.js';
import { AMMO, BLAST, PICKUP } from '../data/ranged.js';
import { v } from '../sim/vec.js';
import { TUNING } from '../data/tuning.js';

const fresh = () => createWorld({ seed: 21, scenario: 'empty' });
// The +x wall. The arrows fly along the row z = ROW, 10 m out from it: flat floor there, clear of the hill at (54, 0) and the statues.
const W = TUNING.arena.half, ROW = 15;
const SHOT_X = W - 10;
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
  for (let i = 0; i < 12; i++) fire(w, v(SHOT_X, 1.2, ROW + (i - 6) * 0.1), v(60, 0, 0));
  run(w, 0.5);
  addAmmo(w, 'bow', 5);
  eq(ammoOf(w.player, 'bow'), 0, 'no room for ammo while arrows lie about');
  const oldest = w.stuck[0].id;
  // An arrow lands after a refill (ammo full, one in flight): one arrow goes.
  refillAmmo(w);
  for (let i = 0; i < 12; i++) w.stuck.push({ id: 900 + i, pos: v(0, 0, 0), dir: v(0, 0, 1), enemyId: null, local: null, floor: true, stuckAt: 0 });
  stickArrow(w, { vel: v(60, 0, 0) }, v(W - 1, 1, ROW), 'hit', undefined);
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
  ok(b.hp < b.maxHp, `neighbour hit, hp ${b.hp}`);
  ok(evs.some((e) => e.type === 'confusedSwing' && e.enemyId === a.id && e.targetId === b.id), 'swing event');
  eq(w.player.hp, w.player.maxHp, 'she is never hurt');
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

// Arrows are taken back by the Abuse button (F) in reach, not by walking over them. She stands 1.5 m off the wall, on the row.
const PRESS_F = (i) => (i === 0 ? { pressed: { abuse: true } } : {});
const stand = (w, x = W - 1.5) => { w.player.pos = v(x, 0, ROW); };
const shootWall = (w, n) => { for (let i = 0; i < n; i++) fire(w, v(SHOT_X, 1.2, ROW + (i - (n - 1) / 2) * 0.1), v(60, 0, 0)); };
// An enemy she can break and Abuse: standing, frozen, in front of her.
function foe(w, o = {}) {
  w.debug.freezeAI = true;
  const e = {
    kind: 'enemy', id: w.nextId++, type: 'pawn', pos: v(0, 0, -1), vel: v(), up: v(0, 1, 0), facing: v(0, 0, 1),
    hp: 10, maxHp: 100, state: 'flinch', stateTime: 0, grounded: true, morale: 70, antagonized: false, broken: true,
    cooldown: 0, hasToken: false, shield: 0, targetId: 0, radius: 0.4, height: 1.6, speed: 4.5, prevState: 'idle', wantsToken: false,
    deathNoted: false, wobble: 0, ai: { lastHp: 10 }, ...o
  };
  w.enemies.push(e);
  return e;
}

test('walking over an arrow does nothing: it stays stuck and no ammo comes back', () => {
  const w = fresh();
  fire(w, v(SHOT_X, 1.2, ROW), v(60, 0, 0));
  run(w, 0.8);
  const a = w.stuck[0];
  w.player.pos = v(a.pos.x, a.pos.y, a.pos.z);
  run(w, 1);
  eq(w.stuck.length, 1, 'still stuck');
  eq(ammoOf(w.player, 'bow'), AMMO.bow - 1, 'no ammo back');
});

test('the Abuse button takes back every arrow in reach, one ammo each', () => {
  const w = fresh();
  shootWall(w, 3);
  run(w, 0.8);
  stand(w);
  eq(arrowsNear(w), 3, 'three in reach');
  const ev = run(w, 0.1, PRESS_F);
  eq(w.stuck.length, 0, 'all taken');
  eq(ammoOf(w.player, 'bow'), AMMO.bow, 'three back');
  eq(ev.filter((x) => x.type === 'arrowPickup').length, 3, 'a pickup event each');
});

test('the Abuse button takes nothing from out of reach', () => {
  const w = fresh();
  fire(w, v(SHOT_X, 1.2, ROW), v(60, 0, 0));
  run(w, 0.8);
  stand(w, SHOT_X);
  run(w, 0.1, PRESS_F);
  eq(w.stuck.length, 1, 'still stuck');
});

test('the Abuse button with a broken enemy in reach starts the Abuse and leaves the arrows', () => {
  const w = fresh();
  shootWall(w, 3);
  run(w, 0.8);
  stand(w);
  const e = foe(w, { pos: v(W - 1.5, 0, ROW - 1) });
  const ev = run(w, 0.1, PRESS_F);
  ok(ev.some((x) => x.type === 'abuseStart' && x.enemyId === e.id), 'the Abuse starts');
  eq(w.stuck.length, 3, 'arrows left where they are');
  eq(ammoOf(w.player, 'bow'), AMMO.bow - 3, 'no ammo back');
});

test('an arrow in a living enemy cannot be taken back; the arrow of a dead one can', () => {
  const w = fresh();
  const e = foe(w, { pos: v(W - 1.5, 0, ROW - 1), broken: false, hp: 100, ai: { lastHp: 100 }, state: 'idle' });
  spendAmmo(w, 'bow', 1);   // the arrow needs ammo room (arrows.js stickArrow)
  stickArrow(w, { vel: v(60, 0, 0) }, v(W - 1.5, 1, ROW - 1), 'hit', e.id);
  run(w, 0.4);
  stand(w);
  eq(w.stuck.length, 1, 'stuck in the enemy');
  eq(takeArrows(w), 0, 'not from a living enemy');
  e.state = 'dead';
  run(w, DT);
  eq(takeArrows(w), 1, 'from the floor, after its enemy died');
  eq(w.stuck.length, 0, 'taken');
});

test('a break between waves keeps the arrows spent and refills the rockets; a fresh wave takes the arrows back', () => {
  const w = fresh();
  spendAmmo(w, 'rpg', AMMO.rpg);
  fire(w, v(SHOT_X, 1.2, ROW), v(60, 0, 0));
  run(w, 0.8);
  eq(ammoOf(w.player, 'bow'), AMMO.bow - 1, 'one arrow out');
  startWave(w, 1, { fresh: false });
  eq(ammoOf(w.player, 'rpg'), AMMO.rpg, 'rockets refilled');
  eq(ammoOf(w.player, 'bow'), AMMO.bow - 1, 'bow still spent');
  eq(w.stuck.length, 1, 'arrow still in the arena');
  startWave(w, 1);
  eq(ammoOf(w.player, 'bow'), AMMO.bow, 'a fresh wave refills the bow');
  eq(w.stuck.length, 0, 'and clears the arena');
});

test('twelve shot, twelve back', () => {
  const w = fresh();
  shootWall(w, 12);
  run(w, 0.8);
  eq(ammoOf(w.player, 'bow'), 0, 'no ammo while they lie in the wall');
  eq(w.stuck.length, 12, 'twelve arrows stuck');
  stand(w);
  run(w, 0.1, PRESS_F);
  eq(w.stuck.length, 0, 'every arrow taken back');
  eq(ammoOf(w.player, 'bow'), AMMO.bow, 'twelve arrows back');
});

test('an arrow waits 0.35 s before it can be taken back', () => {
  const w = fresh();
  shootWall(w, 1);
  run(w, 0.3);
  stand(w);
  eq(takeArrows(w), 0, 'too soon');
  run(w, 0.4);
  eq(takeArrows(w), 1, 'after the wait');
});

test('an arrow is taken back only within 2.4 m of her chest or her feet', () => {
  const w = fresh();
  fire(w, v(SHOT_X, 1.2, ROW), v(60, 0, 0));
  run(w, 0.8);
  const a = w.stuck[0];
  w.player.pos = v(a.pos.x - (PICKUP.reach + 1), 0, a.pos.z);
  eq(takeArrows(w), 0, 'too far away');
  w.player.pos = v(a.pos.x - (PICKUP.reach - 0.3), 0, a.pos.z);
  eq(takeArrows(w), 1, 'in reach');
  eq(events(w, 'arrowPickup').length, 1, 'pickup event');
});

test('a paid arrow stays behind even when a fraymotif is running when it lands', () => {
  const w = fresh();
  spendAmmo(w, 'bow', 1);   // paid before the fraymotif starts
  w.motif = { id: 'test' };
  stickArrow(w, { vel: v(60, 0, 0), paid: true }, v(W - 1, 1, ROW), 'hit', undefined);
  eq((w.stuck || []).length, 1, 'stuck');
  w.motif = null;
});

test('no shot leaves an arrow during a fraymotif', () => {
  const w = fresh();
  w.motif = { id: 'test' };
  stickArrow(w, { vel: v(60, 0, 0) }, v(W - 1, 1, ROW), 'hit', undefined);
  eq((w.stuck || []).length, 0, 'nothing stuck');
  w.motif = null;
});
