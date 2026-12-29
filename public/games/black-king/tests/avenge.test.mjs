// Avenge: block, parry, counters, reflected shots and the Tempest Tonic dodge.
import { test, heldTest, eq, ok, near, run } from './kit.mjs';
import { createWorld, step, emptyInput } from '../sim/world.js';
import { WEAPONS } from '../data/weapons.js';
import { TUNING } from '../data/tuning.js';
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
const once = (w, o) => run(w, 1 / 60, o);   // one step
const hold = (w, s) => run(w, s, { held: { avenge: true } });
const release = (w, s) => run(w, s, { held: {} });

heldTest('holding avenge on her feet enters the block state, and letting go leaves it', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  hold(w, 0.3);
  eq(w.player.state, 'block');
  release(w, 0.02);
  eq(w.player.state, 'free');
});

heldTest('after a short tap the guard stays up for the parry window, then drops', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  hold(w, 0.02);
  release(w, TUNING.avenge.parryWindow - 0.05);
  eq(w.player.state, 'block');
  release(w, 0.08);
  eq(w.player.state, 'free');
});

heldTest('a hit on the guard does no damage at all', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  hold(w, 0.3);
  eq(hurtPlayer(w, { amount: 50, from: v(0, 0, -3) }), 'blocked');
  eq(w.player.hp, w.player.maxHp);
});

heldTest('a hit from behind is blocked too, and she turns to it', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  hold(w, 0.3);
  eq(hurtPlayer(w, { amount: 50, from: v(0, 0, 3) }), 'blocked');
  eq(w.player.hp, w.player.maxHp);
  near(w.player.facing.z, 1, 1e-6, 'turned round');
});

const PARRY = TUNING.avenge.parryTime + TUNING.avenge.parryStop + 0.05;
heldTest('a pawn parried inside the window: the parry move plays, nothing reaches her, then its Abuse starts', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -1) }), other = foe(w, { pos: v(1, 0, -1) });
  hold(w, 0.05);
  eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'parried');
  ok(w.events.some((x) => x.type === 'parry' && x.enemyId === e.id), 'parry event');
  eq(w.player.state, 'block');
  release(w, 0.15);   // the key may be let go
  eq(hurtPlayer(w, { amount: 12, from: other.pos, sourceId: other.id }), 'immune', 'another blow in the middle of it');
  eq(w.player.guard, 1, 'and it wears nothing');
  release(w, PARRY - 0.15);
  eq(w.player.state, 'abuse');
  eq(e.state, 'abused');
  eq(w.player.hp, w.player.maxHp);
});

heldTest('a parried pawn that dies before its Abuse starts leaves her free', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -1) });
  hold(w, 0.05);
  hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id });
  e.hp = 0; e.state = 'dead';
  release(w, PARRY);
  eq(w.player.state, 'free'); eq(w.player.parrying, null);
});

heldTest('the parry window closes after 0.25 s of holding', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -1) });
  hold(w, 0.3);
  eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'blocked');
  eq(e.state, 'idle', 'not parried');
});

heldTest('re-pressing within 0.15 s after the guard went down gets no parry window (mashing)', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -1) });
  hold(w, 0.05);
  release(w, 0.3);
  hold(w, 0.02);
  eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'blocked', 'mashing does not parry');
  eq(e.state, 'idle');
});

heldTest('a press that parried nothing shuts the parry window for a moment; after that a press opens it again', () => {
  const T = TUNING.guard.whiffLock + TUNING.avenge.parryWindow;
  for (const [wait, verdict] of [[0.4, 'blocked'], [T + 0.1, 'parried']]) {
    const w = createWorld({ seed: 1, scenario: 'empty' }), e = foe(w, { pos: v(0, 0, -1) });
    hold(w, 0.05);
    release(w, wait);
    hold(w, 0.02);
    eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), verdict, `pressed again after ${wait} s`);
  }
});

heldTest('two presses for one blow are no parry: tapping away does not work', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' }), e = foe(w, { pos: v(0, 0, -1) });
  once(w, { pressed: { avenge: true }, held: { avenge: true } });
  release(w, 0.08);
  once(w, { pressed: { avenge: true }, held: { avenge: true } });
  eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'blocked');
});

heldTest('each blow wears the guard; empty, it breaks: she reels, and it stays down until the meter is back', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' }), e = foe(w, { pos: v(0, 0, -1) }), G = TUNING.guard;
  hold(w, 0.3);
  const blows = Math.ceil((1 - G.press) / G.block);
  let broke = 0;
  for (let i = 0; i < blows; i++) {
    eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'blocked', `blow ${i + 1}`);
    broke += w.events.filter((x) => x.type === 'guardBreak').length;
    if (i < blows - 1) { hold(w, 0.3); eq(w.player.state, 'block', `still up after blow ${i + 1}`); }
  }
  eq(broke, 1, 'broken by the last one'); eq(w.player.hp, w.player.maxHp, 'which did no damage itself');
  eq(w.player.state, 'hurt');
  hold(w, G.reel - 0.1);
  eq(w.player.state, 'hurt', 'reeling');
  hold(w, 0.3);
  ok(w.player.state !== 'block' && w.player.guardDown, 'and it does not come up again yet');
  release(w, 2);
  hold(w, 0.1);
  eq(w.player.state, 'block', 'later it does');
});

heldTest('a parry fills the guard meter, a counter gives some of it back', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' }), e = foe(w, { pos: v(0, 0, -1) });
  w.player.guard = 0.3;
  hold(w, 0.02);
  eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'parried');
  eq(w.player.guard, 1);
});

heldTest('an unknown enemy type parries as a counter: the enemy staggers and she gets a 2x counter window', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { type: 'rook', hp: 400, maxHp: 400, pos: v(0, 0, -2) });
  hold(w, 0.05);
  eq(hurtPlayer(w, { amount: 30, from: e.pos, sourceId: e.id }), 'parried');
  eq(e.state, 'flinch', 'staggered');
  eq(e.hp, 400, 'no damage from the parry');
  near(w.player.counter, 1.2, 0.001, 'counter window');
  near(playerDamageFactor(w), TUNING.avenge.counterFactor * TUNING.weapon.base * WEAPONS[w.player.weapon].power, 1e-9, 'damage doubled in the window');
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
heldTest('a projectile from behind is parried too', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  hold(w, 0.05);
  const shot = { owner: 2, pos: v(0, 0, 3), vel: v(0, 0, -6), radius: 0.3, damage: 8, life: 2 };
  eq(hurtPlayer(w, { amount: 8, from: shot.pos, projectile: shot }), 'parried');
});

heldTest('a hit from out of aim range behind her is stopped too', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, 8) });
  hold(w, 0.05);
  ok(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }) !== 'hit', 'nothing gets through');
  eq(w.player.hp, w.player.maxHp);
});

heldTest('pressing the guard in the recovery cancels the attack', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  ok(startMove(w, 'L1'));
  run(w, 0.3, {});
  eq(w.player.attack.phase, 'recovery');
  once(w, { pressed: { avenge: true }, held: { avenge: true } });
  eq(w.player.state, 'block');
  eq(w.player.attack, null);
});

heldTest('the guard held through an attack lets it play out, then comes up', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const m = WEAPONS[w.player.weapon].moves.L1;
  ok(startMove(w, 'L1'));
  hold(w, m.startup + m.active + m.recovery * 0.6);
  eq(w.player.state, 'attack');
  hold(w, m.recovery * 0.4 + 0.1);
  eq(w.player.state, 'block');
});

heldTest('with the guard held a blow never gets through, in any part of a swing, and it is never a parry', () => {
  for (const late of [true, false]) {
    const w = createWorld({ seed: 1, scenario: 'empty' }), e = foe(w), m = WEAPONS[w.player.weapon].moves.L1;
    ok(startMove(w, 'L1'));
    hold(w, late ? m.startup + m.active + 0.08 : m.startup * 0.5);
    eq(w.player.attack.phase, late ? 'recovery' : 'startup');
    eq(hurtPlayer(w, { amount: 10, from: e.pos, sourceId: e.id }), 'blocked');
    eq(w.player.hp, w.player.maxHp);
    eq(w.player.state, 'block', 'the swing gives way');
  }
});

// Plays 25 s of a wave standing still, with `policy(world, step, memory)` on the buttons. Returns the count of each event.
function guarded(seed, wave, policy) {
  const w = createWorld({ seed, scenario: `wave-${wave}` }), mem = {}, n = { playerHurt: 0, blocked: 0, counter: 0, parry: 0, guardBreak: 0 };
  w.player.hp = w.player.maxHp = 1e6;
  run(w, 25, (i, world) => { for (const x of world.events) if (x.type in n) n[x.type]++; return policy(world, i, mem); });
  return n;
}
const total = (policy) => [[1, 2], [2, 3], [3, 5], [4, 1]].map(([s, wave]) => guarded(s, wave, policy)).reduce((a, b) => { for (const k in a) a[k] += b[k]; return a; });
const SHIFT = { avenge: true };

heldTest('timing beats mashing: a tap on the glint parries unhurt, Shift tapped away breaks the guard', () => {
  const timed = total((w, i, m) => { if (w.events.some((x) => x.type === 'tell')) m.at = i + 16; return i === m.at ? { held: SHIFT, pressed: SHIFT } : {}; });
  const mashed = total((w, i) => ({ held: i % 9 < 4 ? SHIFT : {}, pressed: i % 9 === 0 ? SHIFT : {} }));
  ok(timed.parry > 5 && timed.playerHurt * 2 < timed.parry, `timed: ${timed.parry} parries, hurt ${timed.playerHurt} times`);
  ok(mashed.playerHurt > timed.playerHurt * 2 && mashed.guardBreak >= 3, `mashed: hurt ${mashed.playerHurt} times, ${mashed.guardBreak} breaks`);
});

heldTest('a click after the block counters nearly every blow; clicking away behind the guard counters few', () => {
  const timed = total((w, i, m) => { if (w.events.some((x) => x.type === 'blocked')) m.at = i + 12; return { held: SHIFT, pressed: i === m.at ? { light: true } : {} }; });
  const mashed = total((w, i) => ({ held: SHIFT, pressed: i % 9 === 0 ? { light: true } : {} }));
  ok(timed.counter > timed.blocked * 0.8 && timed.playerHurt === 0, `timed: ${timed.counter} counters for ${timed.blocked} blows, hurt ${timed.playerHurt}`);
  ok(mashed.counter < mashed.blocked * 0.35, `mashed: ${mashed.counter} counters for ${mashed.blocked} blows`);
});

heldTest('a blow in the very step in which a move ends meets the held guard', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' }), e = foe(w);
  ok(startMove(w, 'L1'));
  for (let i = 0; i < 120 && w.player.state === 'attack'; i++) hold(w, 1 / 60);
  eq(w.player.state, 'free');
  eq(hurtPlayer(w, { amount: 10, from: e.pos, sourceId: e.id }), 'blocked');
  eq(w.player.hp, w.player.maxHp);
});

heldTest('a click while the blow is still on its way is too early: the guard stays up and that blow gives no counter', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' }), e = foe(w, { pos: v(0, 0, -2) });
  hold(w, 0.3);
  e.state = 'windup';
  once(w, { held: { avenge: true }, pressed: { light: true } });
  ok(w.events.some((x) => x.type === 'tooEarly'), 'says so');
  hold(w, 0.3);
  eq(w.player.state, 'block', 'the guard stays up');
  eq(hurtPlayer(w, { amount: 10, from: e.pos, sourceId: e.id }), 'blocked');
  ok(!w.player.riposte, 'no counter');
  // The next blow, with no early click, gives one.
  hold(w, TUNING.avenge.spoil);
  eq(hurtPlayer(w, { amount: 10, from: e.pos, sourceId: e.id }), 'blocked');
  e.state = 'recover';
  hold(w, 0.1);
  once(w, { held: { avenge: true }, pressed: { light: true } });
  eq(w.player.attack && w.player.attack.key, 'CO');
});

heldTest('a long finisher with the guard held takes a blow from a small enemy without damage and goes on', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' }), e = foe(w, { pos: v(0, 0, -2) });
  w.player.weapon = 'axe';
  ok(startMove(w, 'E3', 'axe'));
  hold(w, 0.1);
  eq(hurtPlayer(w, { amount: 10, from: e.pos, sourceId: e.id }), 'blocked');
  eq(w.player.hp, w.player.maxHp);
  eq(w.player.attack && w.player.attack.key, 'E3');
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
  eq(w.player.hp, w.player.maxHp);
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

heldTest('a melee hit from a winding-up enemy behind her is blocked, because the guard turned to it', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, 3), state: 'windup' });
  hold(w, 0.3);   // past the parry window, so it is a plain block
  near(w.player.facing.z, 1, 1e-6, 'turned to the threat');
  eq(hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id }), 'blocked');
  eq(w.player.hp, w.player.maxHp);
});

heldTest('the guard turns to a shot coming at her', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  foe(w, { pos: v(0, 0, -20) });   // out of aim range, so only the shot counts
  spawnProjectile(w, { owner: 7, pos: v(0, 0, 6), vel: v(0, 0, -20), radius: 0.3, damage: 8, blast: null, life: 2, type: 'shot' });
  hold(w, 0.02);
  near(w.player.facing.z, 1, 1e-6, 'faces the shot');
});

heldTest('a shot on the guard does no damage and is deflected', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  hold(w, 0.3);
  const shot = { owner: 2, pos: v(0, 0, -6), vel: v(0, 0, 20), radius: 0.3, damage: 8, life: 2, weapon: 'bow' };
  const verdict = hurtPlayer(w, { amount: 8, from: shot.pos, projectile: shot });
  eq(verdict, 'blocked');
  eq(w.player.hp, w.player.maxHp, 'no damage');
  const d = w.events.find((x) => x.type === 'deflect');
  ok(d, 'deflect event');
  eq(d.mode, 'guard');
  eq(d.weapon, 'whip', 'her weapon, for the clip');
});

heldTest('a parried shot is reported as a parry with projectile set, and deals no damage', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  hold(w, 0.05);
  const shot = { owner: 2, pos: v(0, 0, -6), vel: v(0, 0, 20), radius: 0.3, damage: 8, life: 2 };
  eq(hurtPlayer(w, { amount: 8, from: shot.pos, projectile: shot, sourceId: 2 }), 'parried');
  eq(w.player.hp, w.player.maxHp);
  const p = w.events.find((x) => x.type === 'parry');
  ok(p && p.projectile === true, 'parry {projectile: true}');
  eq(p.weapon, 'whip');
});

heldTest('a blocked melee hit pushes her back at 3 m/s and sets guardHit', () => {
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

heldTest('walking backwards while blocking still blocks', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -3) });
  run(w, 0.3, { held: { avenge: true }, move: { x: 0, y: -1 } });
  eq(w.player.state, 'block', 'still guarding');
  eq(hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id }), 'blocked', 'front hit blocked');
});

heldTest('the guard strafes: moving sideways in block does not turn her', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const before = { ...w.player.facing };
  run(w, 0.4, { held: { avenge: true }, move: { x: 1, y: 0 } });
  near(w.player.facing.x, before.x, 1e-9, 'facing x kept');
  near(w.player.facing.z, before.z, 1e-9, 'facing z kept');
});

heldTest('a fresh press breaks off a swing in its start-up', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  ok(startMove(w, 'L1'));
  once(w, { held: { avenge: true }, pressed: { avenge: true } });
  eq(w.player.state, 'block');
  eq(w.player.attack, null);
});

for (const weapon of Object.keys(WEAPONS)) {
  heldTest(`${weapon}: an attack with the guard still held after a block is its counter, at double damage`, () => {
    const w = createWorld({ seed: 1, scenario: 'empty' });
    w.player.weapon = weapon;
    const e = foe(w, { pos: v(0, 0, 2) });   // behind her
    e.hp = e.hpMax = 5000;
    hold(w, 0.3);
    eq(hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id }), 'blocked');
    const ev = run(w, 1.2, { held: { avenge: true }, pressed: { light: true } });
    ok(ev.some((x) => x.type === 'counter' && x.enemyId === e.id), 'counter');
    const m = WEAPONS[weapon].moves.CO;
    near(5000 - e.hp, m.damage * (m.hits || 1) * 2 * TUNING.weapon.base * WEAPONS[weapon].power, 0.5, 'damage');
    eq(w.player.hp, w.player.maxHp);
    eq(w.player.state, 'block', 'and the guard comes back up');
  });
}

test('an attack from behind the guard with nothing blocked is a normal attack', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  hold(w, 0.3);
  once(w, { held: { avenge: true, light: true }, pressed: { light: true } });
  eq(w.player.attack && w.player.attack.key, 'L1');
});

test('the counter closes after riposteTime', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -2) });
  hold(w, 0.3);
  hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
  hold(w, TUNING.avenge.riposteTime + 0.05);
  once(w, { held: { light: true }, pressed: { light: true } });
  eq(w.player.attack && w.player.attack.key, 'L1');
});

heldTest('pressed only after a blow has landed, the guard comes up before the next one', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  startMove(w, 'L1');
  run(w, 0.05, {});
  eq(hurtPlayer(w, { amount: 10, from: v(0, 0, -3) }), 'hit');
  run(w, 0.15, { held: { avenge: true } });
  eq(w.player.state, 'block');
});

heldTest('a small attacker bounces off the guard', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -2) });
  hold(w, 0.3);
  hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
  ok(e.vel.z < -3, `knocked back ${e.vel.z}`);
});

heldTest('holding through a whole swing guards as soon as it ends', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  ok(startMove(w, 'L1'));
  run(w, 1.2, { held: { avenge: true } });
  eq(w.player.state, 'block');
});

heldTest('holding avenge in the air guards too (the guard is up while gliding)', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.pos = v(0, 10, 0); w.player.grounded = false;
  run(w, 0.1, { held: { avenge: true } });
  eq(w.player.state, 'block');
});

const input = (o) => ({ ...emptyInput(), ...o });
// Taps the guard for 0.1 s, `react` seconds after each red glint.
function tapOnTell(w, seconds, react) {
  let at = -1;
  const log = [];
  for (let i = 0; i < seconds * 60; i++) {
    if (w.events.some((e) => e.type === 'tell')) at = i + Math.round(react * 60);
    step(w, input({ held: at >= 0 && i >= at && i < at + 6 ? { avenge: true } : {}, pressed: i === at ? { avenge: true } : {} }));
    log.push(...w.events);
    if (log.some((e) => e.type === 'parry' || e.type === 'playerHurt')) break;
  }
  return log;
}

heldTest('a short tap on the red glint, at human speed, parries every melee attack', () => {
  for (const scene of ['enemy-slash', 'enemy-thrust', 'enemy-combo', 'enemy-spin', 'enemy-leap', 'enemy-feint', 'enemy-bash', 'enemy-rook-stomp']) {
    for (const react of [0.2, 0.26, 0.32, 0.38]) {
      const log = tapOnTell(createWorld({ seed: 2, scenario: scene }), 20, react);
      ok(log.some((e) => e.type === 'parry') && !log.some((e) => e.type === 'playerHurt'), `${scene}, tapped ${react} s after the glint`);
    }
  }
});

heldTest('the glint comes a fixed time before the blow, also from a pawn that waits for its turn', () => {
  let seen = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const w = createWorld({ seed, scenario: 'wave-3' }), told = {};
    w.player.hp = w.player.maxHp = 1e6;
    for (let i = 0; i < 60 * 25; i++) {
      step(w, input({ held: { avenge: true } }));
      for (const e of w.events) {
        if (e.type === 'tell') told[e.enemyId] = w.time;
        const foe = e.type === 'blocked' && w.enemies.find((x) => x.id === e.enemyId);
        if (!foe || !['pawn', 'shieldPawn'].includes(foe.type) || foe.ai.step > 0) continue;
        seen++;
        const lead = w.time - told[foe.id];
        ok(lead > 0.37 && lead < 0.48, `glint ${lead} s before a ${foe.ai.move}`);
      }
    }
  }
  ok(seen > 10, `${seen} blows`);
});

heldTest('a pawn whose blow is blocked is thrown back: its lunge does not carry it into her', () => {
  const w = createWorld({ seed: 1, scenario: 'parry' }), e = w.enemies[0], p = w.player;
  let at = 0, near2 = 9;
  for (let i = 0; i < 90; i++) {
    step(w, { ...emptyInput(), held: { avenge: true } });
    const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
    if (!at && w.events.some((x) => x.type === 'blocked')) at = d;
    if (at) near2 = Math.min(near2, d);
  }
  ok(at > 1.5 && near2 > at - 0.15, `blocked at ${at.toFixed(2)} m, came to ${near2.toFixed(2)} m`);
});
