// Discordant Crescendo: instant swaps, flight, the seven-weapon condition, the armed expiry and Rage Mode.
// Also the rig's rage form and the flight clips. Spec: docs/game-black-king.md sections 3, 4 and 7.
import { spawnProjectile } from '../sim/projectiles.js';
import { test, eq, ok, near, run, withKit } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { WEAPON_ORDER, WEAPONS } from '../data/weapons.js';
import { FRAYMOTIFS, FINALE, UNLOCK } from '../data/fraymotifs.js';
import { TUNING } from '../data/tuning.js';
import { hurtPlayer, damageEnemy, startMove, swapWeapon, playerDamageFactor } from '../sim/combat.js';
import { startAbuse } from '../sim/abuse.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMotif, updateMotifs, abortMotif, endMotif } from '../sim/motifs/index.js';
import { lastSwapDone } from '../sim/motifs/discordant-crescendo.js';
import { WAVES } from '../data/waves.js';
import { CLIPS } from '../anims/index.js';
import { FLIGHT_CLIPS } from '../anims/flight.js';
import { createStickFigure, setForm } from '../render/rig.js';
import { bodyGeometry, rageBody } from '../render/rigBody.js';

const T = FRAYMOTIFS['discordant-crescendo'];
const count = (events, type) => events.filter((e) => e.type === type).length;
const SWAP = (id) => ({ pressed: { [`weapon${WEAPON_ORDER.indexOf(id) + 1}`]: true } });

function foe(world, o = {}) {
  world.debug.freezeAI = true;
  const e = {
    kind: 'enemy', id: world.nextId++, type: 'pawn', pos: v(0, 0, -3), vel: v(), up: v(0, 1, 0), facing: v(0, 0, 1),
    hp: 1000, maxHp: 1000, state: 'idle', stateTime: 0, grounded: true, morale: 70, antagonized: false, broken: false,
    cooldown: 0, hasToken: false, shield: 0, targetId: 0, radius: 0.4, height: 1.6, speed: 4.5, prevState: 'idle', wantsToken: false, deathNoted: false, wobble: 0, ai: { lastHp: 1000 }, ...o
  };
  world.enemies.push(e);
  return e;
}

// A world with Discordant Crescendo running from a full Anthem, on an empty arena.
function crescendo(seed = 1, scenario = 'empty') {
  const w = createWorld({ seed, scenario });
  w.player.anthem = 100;
  ok(startMotif(w, 'discordant-crescendo'), 'crescendo starts');
  return w;
}

// Puts her in the air, not moving, at height y.
function airborne(w, y = 6) {
  const p = w.player;
  p.pos = v(0, y, 0);
  p.vel = v();
  p.grounded = false;
  p.up = v(0, 1, 0);
}

// Starts flight: airborne, then a jump press.
function fly(w, y = 6) {
  airborne(w, y);
  run(w, DT, { pressed: { jump: true } });
  ok(w.player.flying, 'flying');
}

// Adds damage with a weapon, in one hit on a tough enemy.
function hit(w, weapon, amount) {
  const e = foe(w, { pos: v(0, 0, -2) });
  damageEnemy(w, e, { amount, from: w.player.pos, weapon });
  return e;
}

// Every weapon done, as if played. Used where the flow is not what is under test.
function doneAll(w) {
  for (const id of WEAPON_ORDER) hit(w, id, T.perWeapon);
}

// ---------- the finale, the film and Rage Mode ----------

const FILM = UNLOCK.gather + UNLOCK.hang + UNLOCK.land + UNLOCK.after;

// Steps until the motif ends, up to `cap` s. Returns the events.
function untilEnd(w, cap = 40) {
  const out = [];
  for (let i = 0; i < cap / DT && w.motif; i++) out.push(...run(w, DT, {}));
  return out;
}

// Steps until the film is over, up to `cap` s. Returns the events.
function untilFilmEnds(w, cap = 10) {
  const out = [];
  for (let i = 0; i < cap / DT && w.motif && w.motif.film; i++) out.push(...run(w, DT, {}));
  return out;
}

// Armed the way the finale arms it: the seven weapons done, and the countdown in its last FINALE seconds. Two steps: the
// arming, then the step that holds the weapon she is in.
function armedWorld(seed = 1) {
  const w = crescendo(seed);
  doneAll(w);
  w.motif.time = w.motif.duration - FINALE;
  run(w, 2 * DT, {});
  ok(w.motif.armed, 'armed');
  return w;
}

// The last deed: she swaps to another weapon and lands a blow with it.
function lastBlow(w, weapon = 'axe') {
  w.player.weapon = weapon;
  return hit(w, weapon, 1);
}

// Armed, and the last deed done: the film begins.
function filmWorld(seed = 1) {
  const w = armedWorld(seed);
  lastBlow(w);
  ok(w.motif.film, 'the film begins');
  return w;
}

// Rage Mode: the film has been played out.
function rageWorld(seed = 1) {
  const w = filmWorld(seed);
  untilFilmEnds(w);
  ok(w.player.rageMode, 'Rage Mode');
  return w;
}

// ---------- flight: when it is allowed ----------

test('she cannot fly outside the motif: a jump press in the air does nothing', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  airborne(w);
  const events = run(w, DT, { pressed: { jump: true } });
  eq(w.player.flying, false, 'not flying');
  ok(!w.player.canFly, 'cannot fly');
  eq(count(events, 'jump'), 0, 'no second jump');
});

test('a jump press in the air during the motif starts flight', () => {
  const w = crescendo();
  airborne(w);
  run(w, DT, { pressed: { jump: true } });
  eq(w.player.flying, true, 'flying');
  eq(w.player.canFly, true, 'may fly');
});

test('flight does not start on the ground', () => {
  const w = crescendo();
  run(w, DT, { pressed: { jump: true } });
  eq(w.player.flying, false, 'an ordinary jump from the floor');
});

test('flight does not start on a wall: only upright', () => {
  const w = crescendo();
  airborne(w);
  w.player.up = v(-1, 0, 0);
  run(w, DT, { pressed: { jump: true } });
  eq(w.player.flying, false, 'no flight on a wall');
});

test('a jump held while flying rises, Avenge held descends, nothing held hovers', () => {
  const w = crescendo();
  fly(w, 6);
  run(w, 0.5, { held: { jump: true } });
  ok(w.player.pos.y > 9, `rose (${w.player.pos.y.toFixed(2)})`);
  run(w, 1);
  near(w.player.vel.y, 0, 0.05, 'hovers');
  const before = w.player.pos.y;
  run(w, 0.5, { held: { avenge: true } });
  ok(w.player.pos.y < before - 2, 'descended');
  eq(w.player.flying, true, 'still flying while descending');
});

test('flight follows the camera: move forward goes where she looks', () => {
  const w = crescendo();
  fly(w, 10);
  const look = v(1, 0, 0);
  run(w, 1, { move: { x: 0, y: 1 }, look });
  ok(w.player.pos.x > 5, `moved along the look (${w.player.pos.x.toFixed(2)})`);
  near(w.player.pos.z, 0, 0.2, 'no drift sideways');
});

test('no fall while flying: gravity does not pull her down', () => {
  const w = crescendo();
  fly(w, 12);
  run(w, 2);
  near(w.player.pos.y, 12, 0.3, 'held height');
});

test('while flying, Avenge means descend: no guard and no new surface', () => {
  const w = crescendo();
  fly(w, 10);
  const events = run(w, DT, { pressed: { avenge: true }, held: { avenge: true } });
  eq(count(events, 'surface'), 0, 'no surface change');
  near(w.player.up.y, 1, 1e-9, 'still upright');
});

// ---------- flight: landing and every way of ending ----------

test('touching the floor while descending ends flight, with no fall damage', () => {
  const w = crescendo();
  fly(w, 4);
  const events = run(w, 3, { held: { avenge: true } });
  eq(w.player.flying, false, 'flight ended on landing');
  eq(w.player.grounded, true, 'on the floor');
  eq(w.player.hp, w.player.maxHp, 'no damage');
  ok(count(events, 'land') >= 1, 'a landing');
});

test('the motif ending high in the air: she falls with no fall damage, then the next landing is normal', () => {
  const w = crescendo();
  fly(w, 20);
  run(w, 0.2, { held: {} });
  abortMotif(w);
  eq(w.player.flying, false, 'flight ended');
  eq(w.player.canFly, false, 'no flight after the motif');
  eq(w.player.safeFall, true, 'the fall is safe');
  const events = run(w, 4);
  eq(w.player.grounded, true, 'landed');
  eq(w.player.hp, w.player.maxHp, 'no fall damage from 20 m');
  eq(events.find((e) => e.type === 'land').soft, true, 'the landing was soft');
  eq(w.player.safeFall, false, 'the safe fall is over');
  airborne(w, 30);
  run(w, 3);
  ok(w.player.hp < w.player.maxHp, 'a fall after that does hurt');
});

test('the motif expiring in flight ends flight safely (unarmed countdown)', () => {
  const w = crescendo();
  fly(w, 25);
  const events = run(w, 31);
  eq(w.motif, null, 'expired');
  eq(events.find((e) => e.type === 'motifEnd').success, false, 'failed');
  eq(w.player.flying, false, 'no flight');
  eq(w.player.hp, w.player.maxHp, 'no damage');
});

test('a death in flight ends flight and the dead body falls without damage', () => {
  const w = crescendo();
  fly(w, 15);
  w.player.invincible = false;
  w.player.hp = 1;
  hurtPlayer(w, { amount: 50, from: v(0, 0, -3), sourceId: 99 });
  eq(w.player.state, 'dead', 'dead');
  eq(w.motif, null, 'motif gone');
  eq(w.player.flying, false, 'flight ended');
  const y0 = w.player.pos.y;
  run(w, 1);
  ok(w.player.pos.y < y0 - 1, 'the body falls');
  eq(w.player.hp, 0, 'no damage after death');
});

test('a restart in flight ends flight', () => {
  const w = crescendo();
  fly(w, 15);
  abortMotif(w);
  eq(w.player.flying, false);
  eq(w.player.canFly, false);
});

test('a win in flight ends flight', () => {
  const w = crescendo();
  fly(w, 15);
  w.enemies.length = 0;
  w.wave = { n: WAVES.length, active: true, queue: [], breakTime: 0, restartIn: 0, spawnTimer: 0, won: false };
  run(w, 0.1);
  ok(w.wave.won, 'won');
  eq(w.motif, null, 'motif gone');
  eq(w.player.flying, false, 'flight ended');
  eq(w.player.canFly, false, 'no flight after the win');
});

test('an Abuse stops her in flight: she holds still', () => {
  const w = crescendo();
  fly(w, 10);
  const e = foe(w, { pos: v(0, 0, -2), broken: true, hp: 20, maxHp: 1000 });
  ok(startAbuse(w, e, { forced: true }), 'abuse started');
  eq(w.player.state, 'abuse', 'in the abuse');
  run(w, 0.2, { held: { jump: true }, move: { x: 1, y: 1 } });
  eq(w.player.state, 'abuse', 'still in the abuse');
  near(w.player.vel.y, 0, 0.05, 'no rise');
  ok(Math.hypot(w.player.vel.x, w.player.vel.z) < 0.05, 'no drift');
});

test('an air attack hovers: she does not fall during it, and it does not drag her sideways', () => {
  const w = crescendo();
  fly(w, 10);
  startMove(w, 'A1', 'whip');
  eq(w.player.state, 'attack', 'attacking');
  run(w, 0.3, {});
  ok(Math.abs(w.player.pos.y - 10) < 0.2, `hovered (${w.player.pos.y.toFixed(2)})`);
  ok(Math.hypot(w.player.vel.x, w.player.vel.z) < 0.05, 'no sideways drift during the attack');
});

test('an air attack with the buttons still lifts her', () => {
  const w = crescendo();
  fly(w, 10);
  startMove(w, 'A1', 'whip');
  run(w, 0.5, { held: { jump: true } });
  ok(w.player.pos.y > 11, 'rose during the attack');
});

// ---------- swaps ----------

test('a swap during start-up cancels the move and plays the new swap move at half its start-up', () => {
  const w = crescendo();
  startMove(w, 'L1', 'whip');
  run(w, 0.04, {});
  eq(w.player.attack.phase, 'startup', 'in start-up');
  const events = run(w, DT, SWAP('rpg'));
  eq(w.player.weapon, 'rpg', 'weapon changed at once');
  eq(w.player.attack.key, 'SW', 'the swap move');
  near(w.player.attack.startup, WEAPONS.rpg.moves.SW.startup * T.swapStartup, 1e-9, 'half the start-up');
  eq(events.find((e) => e.type === 'weaponSwap').to, 'rpg', 'event');
});

test('a swap during active cancels the move', () => {
  const w = crescendo();
  startMove(w, 'L4', 'whip');
  // Step until the active phase (its start-up length is in data/weapons/whip.js).
  for (let i = 0; i < 120 && w.player.attack.phase !== 'active'; i++) run(w, DT, {});
  eq(w.player.attack.phase, 'active', 'in active');
  run(w, DT, SWAP('axe'));
  eq(w.player.weapon, 'axe');
  eq(w.player.attack.key, 'SW');
  eq(w.player.weapon, 'axe', 'the axe is held');
});

test('a swap during recovery cancels the move', () => {
  const w = crescendo();
  startMove(w, 'L1', 'whip');
  run(w, 0.36, {});
  eq(w.player.attack.phase, 'recovery', 'in recovery');
  run(w, DT, SWAP('polearm'));
  eq(w.player.weapon, 'polearm');
  eq(w.player.attack.key, 'SW');
});

test('a swap while free plays the swap move too', () => {
  const w = crescendo();
  run(w, DT, SWAP('dualKnife'));
  eq(w.player.weapon, 'dualKnife');
  eq(w.player.attack.key, 'SW');
});

test('a swap while guarding or dodging is instant too', () => {
  const w = crescendo();
  w.player.state = 'block';
  run(w, DT, SWAP('bow'));
  eq(w.player.weapon, 'bow', 'from block');
  ok(w.player.state !== 'block', 'block released');
  const w2 = crescendo();
  w2.player.state = 'dodge';
  run(w2, DT, SWAP('axe'));
  eq(w2.player.weapon, 'axe', 'from dodge');
  eq(w2.player.state, 'attack', 'into the swap move');
});

test('a bow charge is cancelled by a swap (chargeCancel), and the swap move plays', () => {
  const w = crescendo();
  run(w, DT, SWAP('bow'));
  run(w, 1.0, {});
  eq(w.player.weapon, 'bow', 'holding the bow');
  eq(w.player.state, 'free', 'free');
  const ev = run(w, 0.5, { pressed: { light: true }, held: { light: true } });
  ok(ev.some((e) => e.type === 'chargeStart'), 'charging');
  const sw = run(w, DT, SWAP('rpg'));
  ok(sw.some((e) => e.type === 'chargeCancel'), 'charge cancelled');
  eq(w.player.attack.key, 'SW', 'the swap move');
  eq(w.player.weapon, 'rpg', 'weapon changed');
});

test('a swap does nothing during Abuse, hurt or death', () => {
  for (const state of ['abuse', 'hurt', 'dead']) {
    const w = crescendo();
    w.player.state = state;
    eq(swapWeapon(w, 'axe'), false, `refused in ${state}`);
    eq(w.player.weapon, 'whip', `weapon kept in ${state}`);
    eq(w.player.attack, null, `no swap move in ${state}`);
  }
});

test('all 49 weapon pairs swap without error, and the same weapon is a no-op', () => {
  for (const a of WEAPON_ORDER) {
    for (const b of WEAPON_ORDER) {
      const w = crescendo();
      w.player.weapon = a;
      const ok1 = swapWeapon(w, b);
      eq(ok1, a !== b, `${a} to ${b} result`);
      eq(w.player.weapon, b, `${a} to ${b} weapon`);
      // A weapon with no swap move (the ball and chain) only changes the weapon.
      if (a !== b && WEAPONS[b].start.swap) eq(w.player.attack.key, 'SW', `${a} to ${b} move`);
      // Also from the middle of an attack of the old weapon.
      const x = crescendo();
      x.player.weapon = a;
      startMove(x, 'L1', a);
      run(x, 0.05, {});
      swapWeapon(x, b);
      eq(x.player.weapon, b, `${a} to ${b} mid-attack`);
      run(x, 1, {});
    }
  }
});

test('the weapon cycle keys work under instant swaps', () => {
  const w = crescendo();
  run(w, DT, { pressed: { weaponNext: true } });
  eq(w.player.weapon, WEAPON_ORDER[1], 'next');
  run(w, DT, { pressed: { weaponPrev: true } });
  eq(w.player.weapon, WEAPON_ORDER[0], 'previous');
});

test('outside the motif a swap during start-up waits for recovery (unchanged)', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  startMove(w, 'L1', 'whip');
  run(w, 0.04, {});
  run(w, DT, SWAP('rpg'));
  eq(w.player.weapon, 'whip', 'not instant without the motif');
});

// ---------- the seven weapons ----------

test('damage with a weapon counts toward that weapon; 60 completes it and emits motifWeapon', () => {
  const w = crescendo();
  hit(w, 'whip', 30);
  eq(w.motif.data.byWeapon.whip, 30, 'total');
  eq(w.motif.progress, 0, 'not done at 30');
  const events = [];
  for (const e of [hit(w, 'whip', 29), hit(w, 'whip', 1)]) events.push(e);
  eq(w.motif.data.byWeapon.whip, 60, 'total at 60');
  eq(w.motif.progress, 1, 'one weapon done');
  eq(w.motif.data.done.join(), 'whip', 'done list');
  eq(w.events.filter((e) => e.type === 'motifWeapon').length, 1, 'one motifWeapon event');
});

test('motifWeapon fires once per completed weapon and not again for more damage', () => {
  const w = crescendo();
  eq(w.events.filter((e) => e.type === 'motifWeapon').length, 0, 'none yet');
  for (let i = 0; i < 3; i++) hit(w, 'axe', 25);
  eq(w.motif.progress, 1, 'axe done');
  w.events.length = 0;
  damageEnemy(w, foe(w, { pos: v(0, 0, -2) }), { amount: 40, from: w.player.pos, weapon: 'axe' });
  ok(!w.events.some((e) => e.type === 'motifWeapon'), 'no second event for axe');
  eq(w.motif.progress, 1, 'still one');
});

test('the motifWeapon event names the weapon', () => {
  const w = crescendo();
  let found = null;
  const e = foe(w, { pos: v(0, 0, -2) });
  damageEnemy(w, e, { amount: 70, from: w.player.pos, weapon: 'bow' });
  found = w.events.find((x) => x.type === 'motifWeapon');
  eq(found.weapon, 'bow', 'weapon');
  eq(found.count, 1, 'count');
});

test('damage with no weapon (a shot) is credited to the held weapon', () => {
  const w = crescendo();
  w.player.weapon = 'rpg';
  damageEnemy(w, foe(w, { pos: v(0, 0, -2) }), { amount: 70, from: w.player.pos });
  eq(w.motif.data.byWeapon.rpg, 70, 'rpg credited');
  eq(w.motif.data.done.join(), 'rpg', 'rpg done');
});

test('a hit on a shield does not count (no damage reached health)', () => {
  const w = crescendo();
  const e = foe(w, { pos: v(0, 0, -2), shield: 5 });
  damageEnemy(w, e, { amount: 70, from: w.player.pos, weapon: 'whip' });
  eq(w.motif.data.byWeapon.whip, 0, 'nothing counted');
});

test('damage from another weapon does not finish a different weapon', () => {
  const w = crescendo();
  hit(w, 'axe', 59);
  hit(w, 'whip', 59);
  eq(w.motif.progress, 0, 'no weapon done');
});

test('all seven done in the countdown do not arm it: the finale does, once', () => {
  const w = crescendo();
  for (const id of WEAPON_ORDER) hit(w, id, 60);
  eq(w.motif.progress, 7, 'seven done');
  ok(!w.motif.armed, 'not armed before the finale');
  w.motif.time = w.motif.duration - FINALE;
  eq(count(run(w, DT, {}), 'motifArmed'), 1, 'one armed event in the finale');
  ok(w.motif.armed, 'armed');
  eq(count(run(w, 1, {}), 'motifArmed'), 0, 'no second armed event');
});

test('a seventh weapon done inside the finale arms it on the next step, once', () => {
  const w = crescendo();
  for (const id of WEAPON_ORDER.slice(0, 6)) hit(w, id, 60);
  w.motif.time = w.motif.duration - FINALE;
  run(w, DT, {});
  ok(!w.motif.armed, 'not armed at six');
  hit(w, WEAPON_ORDER[6], 60);
  eq(count(run(w, DT, {}), 'motifArmed'), 1, 'one armed event');
  ok(w.motif.armed, 'armed at seven');
});

// ---------- the expiry: armed or not ----------

test('unarmed expiry fails: motifEnd success false, no Rage Mode', () => {
  const w = crescendo();
  for (const id of WEAPON_ORDER.slice(0, 6)) hit(w, id, 60);
  const events = run(w, w.motif.duration + 0.1);
  eq(w.motif, null, 'motif over');
  eq(events.find((e) => e.type === 'motifEnd').success, false, 'failed');
  eq(count(events, 'motifEnding'), 0, 'no ending');
  eq(w.player.motifDamage, 1, 'no rage damage');
});

test('armed when the time runs out with no last blow is a failure: no ending, no Rage Mode', () => {
  const w = armedWorld();
  const events = run(w, w.motif.duration - w.motif.time + 0.2, {});
  eq(w.motif, null, 'motif over');
  eq(count(events, 'motifEnding'), 0, 'no ending');
  eq(events.find((e) => e.type === 'motifEnd').success, false, 'failed');
  eq(w.player.motifDamage, 1, 'no rage damage');
  eq(w.player.rageMode, false, 'no Rage Mode');
});

test('when Rage Mode is over every factor is back to 1, and flight and swaps are off', () => {
  const w = rageWorld();
  untilEnd(w);
  eq(w.motif, null, 'over');
  eq(w.player.rageMode, false, 'Rage Mode off');
  eq(w.player.motifDamage, 1, 'damage back');
  eq(w.player.motifTaken, 1, 'taken back');
  eq(w.player.canFly, false, 'no flight');
  eq(w.player.instantSwap, null, 'no instant swap');
});

test('Rage Mode takes half damage', () => {
  const w = rageWorld();
  w.player.invincible = false;
  w.player.hp = w.player.maxHp;
  hurtPlayer(w, { amount: 20, from: v(0, 0, -3), sourceId: 99 });
  near(w.player.hp, w.player.maxHp - 20 * T.rageTaken, 1e-9, 'half of 20 taken');
});

test('damage factors are 1 outside Rage Mode', () => {
  const w = crescendo();
  eq(w.player.motifDamage ?? 1, 1, 'damage 1 in the countdown');
  eq(w.player.motifTaken ?? 1, 1, 'taken 1 in the countdown');
  near(playerDamageFactor(w), TUNING.weapon.base * WEAPONS[w.player.weapon].power, 1e-9, 'factor is the weapon base and power alone');
});

test('Rage Mode keeps flight and instant swaps', () => {
  const w = rageWorld();
  eq(w.player.canFly, true, 'may fly');
  eq(w.player.instantSwap, T.swapStartup, 'instant swaps');
  run(w, DT, SWAP('axe'));
  eq(w.player.weapon, 'axe', 'a swap works in Rage Mode');
});

test('Extend does nothing in Rage Mode: no event, no Rage spent, the time is not longer', () => {
  const w = rageWorld();
  const rage = w.player.rage, dur = w.motif.endingDuration;
  const events = run(w, DT, { pressed: { extend: true } });
  eq(count(events, 'motifExtend'), 0, 'no extend event');
  eq(w.player.rage, rage, 'no Rage spent');
  eq(w.motif.endingDuration, dur, 'not longer');
});

test('Extend in the countdown adds 5 s', () => {
  const w = crescendo();
  doneAll(w);
  w.player.rage = 100;
  run(w, DT, { pressed: { extend: true } });
  near(w.motif.duration, 35, 1e-9, 'countdown +5');
});

test('an Extend in the finale closes the arming, and the finale opens it again', () => {
  const w = armedWorld();
  w.player.rage = 100;
  run(w, DT, { pressed: { extend: true } });
  run(w, DT, {});
  ok(!w.motif.armed, 'closed: the end is pushed away from the finale');
  w.motif.time = w.motif.duration - FINALE;
  run(w, DT, {});
  ok(w.motif.armed, 'open again in the finale');
});

test('finish restores everything on every way of ending: death, restart, win, expiry, Rage Mode over', () => {
  const ways = {
    death() { const w = rageWorld(); w.player.invincible = false; w.player.hp = 1; hurtPlayer(w, { amount: 50, from: v(0, 0, -3), sourceId: 9 }); return w; },
    deathInFilm() { const w = filmWorld(); w.player.state = 'dead'; run(w, DT, {}); return w; },
    restart() { const w = rageWorld(); abortMotif(w); return w; },
    win() { const w = rageWorld(); w.enemies.length = 0; w.wave = { n: WAVES.length, active: true, queue: [], breakTime: 0, restartIn: 0, spawnTimer: 0, won: false }; run(w, 0.1); return w; },
    expiry() { const w = armedWorld(); run(w, w.motif.duration - w.motif.time + 0.2, {}); return w; },
    rageModeOver() { const w = rageWorld(); untilEnd(w); return w; },
    unarmed() { const w = crescendo(); run(w, w.motif.duration + 0.1); return w; }
  };
  for (const [name, make] of Object.entries(ways)) {
    const w = make();
    eq(w.motif, null, `${name}: motif gone`);
    eq(w.player.motifDamage, 1, `${name}: damage 1`);
    eq(w.player.motifTaken, 1, `${name}: taken 1`);
    eq(w.player.canFly, false, `${name}: no flight`);
    eq(w.player.instantSwap, null, `${name}: no instant swap`);
    eq(w.player.flying, false, `${name}: not flying`);
    eq(w.enemyTimeScale, 1, `${name}: time`);
    eq(w.timeScale, 1, `${name}: world time`);
    eq(w.player.rageMode, false, `${name}: no Rage Mode`);
  }
});

test('finish runs once: a second end does nothing', () => {
  const w = crescendo();
  endMotif(w, false);
  endMotif(w, false);
  abortMotif(w);
  updateMotifs(w, { pressed: {}, held: {}, move: { x: 0, y: 0 } }, DT);
  eq(w.player.canFly, false);
  eq(w.player.instantSwap, null);
});

test('after a motif, a new one can start and the factors are fresh again', () => {
  const w = crescendo();
  doneAll(w);
  run(w, w.motif.duration + 0.1);
  run(w, T.rageTime + 0.1);
  w.player.anthem = 100;
  ok(startMotif(w, 'discordant-crescendo'), 'a new one starts');
  eq(w.motif.progress, 0, 'no weapons done yet');
  eq(w.player.canFly, true, 'flight again for the new one');
});

// ---------- the motif's registry and the scenarios ----------

test('the motif is built, with the numbers from data/fraymotifs.js', () => {
  eq(T.goal, 7);
  eq(T.perWeapon, 60);
  eq(T.rageTime, 15);
  eq(T.rageDamage, 2);
  eq(T.rageTaken, 0.5);
});

test('the scenarios: motif-discordant-crescendo starts at once with six pawns', () => {
  const w = createWorld({ seed: 1, scenario: 'motif-discordant-crescendo' });
  eq(w.motif.id, 'discordant-crescendo');
  eq(w.enemies.length, 6, 'six pawns');
  eq(w.motif.progress, 0);
});

test('the scenarios: motif-crescendo-armed has all seven done and three seconds left', () => {
  const w = createWorld({ seed: 1, scenario: 'motif-crescendo-armed' });
  eq(w.motif.id, 'discordant-crescendo');
  eq(w.motif.progress, 7);
  // The scenario sets the finale; the arming comes with the first step of it.
  run(w, DT, {});
  ok(w.motif.armed, 'armed');
  near(w.motif.duration - w.motif.time, FINALE, 0.05, 'the finale: its last five seconds');
});

test('the scenarios: rage-mode starts in its film, and is in Rage Mode after the burst', () => {
  const w = createWorld({ seed: 1, scenario: 'rage-mode' });
  ok(w.motif.ending, 'ending');
  ok(w.motif.film, 'in the film');
  near(w.motif.endingDuration, T.rageTime, 1e-9, 'fifteen seconds');
  run(w, UNLOCK.gather + 0.05, {});
  eq(w.player.motifDamage, T.rageDamage, 'damage 2x after the burst');
});

test('armed: damage with the weapon she came in with begins nothing', () => {
  const w = armedWorld();
  eq(w.motif.data.held, 'whip', 'held the weapon she came in with');
  hit(w, 'whip', 10);
  ok(!w.motif.film, 'no film');
  ok(!w.motif.ending, 'not ending');
});

test('armed: damage with another weapon begins the film, with motifEnding once', () => {
  const w = armedWorld();
  lastBlow(w);
  ok(w.motif.film, 'the film is on');
  ok(w.motif.ending, 'ending');
  eq(count(w.events, 'motifEnding'), 1, 'motifEnding once');
});

test('armed: a hit of another weapon does nothing while she has not swapped (a fuse or an arrow from before)', () => {
  const w = armedWorld();
  hit(w, 'rpg', 10);
  ok(!w.motif.ending, 'nothing begins');
  lastBlow(w, 'bow');
  ok(w.motif.film, 'the swap and a hit do it');
});

test('armed: hands that stand in for a missing weapon, and getting it back, are not her swap', () => {
  const w = armedWorld();
  const p = w.player;
  p.weapon = 'hand';
  p.handFor = 'whip';   // as toHands leaves her (sim/hands.js)
  ok(!lastSwapDone(w), 'the hands are not a swap');
  hit(w, 'hand', 10);
  ok(!w.motif.ending, 'no film with the hands');
  p.weapon = 'whip';
  p.handFor = null;
  hit(w, 'whip', 10);
  ok(!w.motif.ending, 'no film when the whip is back');
});

test('during the film she is immune: a lethal hit does nothing', () => {
  const w = filmWorld();
  eq(hurtPlayer(w, { amount: 999, from: v(0, 0, -3), sourceId: 9 }), 'immune', 'verdict');
  ok(w.player.hp > 0, 'alive');
});

test('during the film the enemies do not move before the burst', () => {
  const w = armedWorld();
  // The seven enemies hit so far stand on one spot: in stopped time they do not even push each other apart.
  foe(w, { pos: v(0, 0, -8) });
  w.debug.freezeAI = false;   // they would walk if their time ran
  lastBlow(w);
  const snap = () => w.enemies.map((e) => `${e.pos.x},${e.pos.y},${e.pos.z}`).join('|');
  const still = snap();
  let moved = 0;
  for (let i = 0; i < Math.floor((UNLOCK.gather - 0.05) / DT); i++) {
    run(w, DT, {});
    if (snap() !== still) moved++;
  }
  eq(moved, 0, 'nobody moved before the burst');
});

test('the burst comes once', () => {
  const w = filmWorld();
  const events = untilFilmEnds(w).concat(run(w, 3, {}));
  eq(count(events, 'rageBurst'), 1, 'one rageBurst');
});

test('at the burst Rage is at full, and it stays full', () => {
  const w = filmWorld();
  w.player.rage = 40;
  run(w, UNLOCK.gather + 0.05, {});
  eq(w.player.rage, TUNING.rage.max, 'full at the burst');
  run(w, 1, {});
  eq(w.player.rage, TUNING.rage.max, 'still full a second later');
});

test('the burst throws back enemies within UNLOCK.push, and not those beyond it', () => {
  const w = armedWorld();
  w.enemies.length = 0;
  lastBlow(w);
  const near1 = foe(w, { pos: v(0, 0, -3) });
  const far = foe(w, { pos: v(0, 0, -UNLOCK.push - 5) });
  const d0 = Math.hypot(near1.pos.x, near1.pos.z);
  const farPos = { ...far.pos };
  // It flies out at about 13 m/s and slows: a second after the burst it has come to rest a couple of metres back.
  run(w, UNLOCK.gather + 1, {});
  ok(Math.hypot(near1.pos.x, near1.pos.z) > d0 + 1, `thrown back (${d0} to ${Math.hypot(near1.pos.x, near1.pos.z).toFixed(2)})`);
  eq(far.hp, far.maxHp, 'the far one is not hurt');
  eq(far.pos.z, farPos.z, 'the far one does not move');
});

test('the burst hurts the enemies within UNLOCK.push by UNLOCK.damage, and kills none', () => {
  const w = armedWorld();
  w.enemies.length = 0;
  lastBlow(w);
  const full = foe(w, { pos: v(0, 0, -3) });
  const low = foe(w, { pos: v(2, 0, -3), hp: 3 });
  run(w, UNLOCK.gather + 0.3, {});
  near(full.maxHp - full.hp, UNLOCK.damage, 1e-9, 'the full one takes UNLOCK.damage');
  ok(low.state !== 'dead' && low.hp > 0, 'the low one is not killed by the burst');
});

test('Rage Mode lasts rageTime s counted from the end of the film, then ends with success', () => {
  const w = filmWorld();
  untilFilmEnds(w);
  ok(w.player.rageMode, 'Rage Mode on');
  const t0 = w.time;
  const end = untilEnd(w, T.rageTime + 2).find((e) => e.type === 'motifEnd');
  ok(end, 'motifEnd');
  eq(end.success, true, 'success');
  near(end.time - t0, T.rageTime, 2 * DT + 1e-6, 'fifteen seconds after the film');
});

test('in Rage Mode Rage stays at full for 12 s without a hit, with invincibility on', () => withKit('invincible', () => {
  const w = rageWorld();
  run(w, DT, { pressed: { invincible: true } });
  ok(w.player.invincible, 'invincible on');
  let low = 0;
  for (let i = 0; i < 12 / DT; i++) {
    run(w, DT, {});
    if (w.player.rage !== TUNING.rage.max) low++;
  }
  eq(low, 0, 'Rage at full every step');
  ok(w.player.invincible, 'still invincible');
  ok(w.motif && w.motif.ending, 'still in Rage Mode');
}));

test('in Rage Mode a full-health pawn, rook and bishop can each be Abused', () => {
  for (const type of ['pawn', 'rook', 'bishop']) {
    const w = rageWorld();
    const e = spawnEnemy(w, type, v(0, 0, -3));
    e.vel = v();
    eq(e.hp, e.maxHp, `${type} at full health`);
    ok(startAbuse(w, e), `a ${type} can be Abused`);
    eq(e.state, 'abused', `${type} is taken`);
  }
});

test('outside Rage Mode a full-health pawn cannot be Abused', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = spawnEnemy(w, 'pawn', v(0, 0, -3));
  eq(startAbuse(w, e), false, 'refused');
});

test('Rage Mode damage is rageDamage times what the same blow does at full Rage outside it', () => {
  const inMode = rageWorld();
  const outside = createWorld({ seed: 1, scenario: 'empty' });
  outside.player.rage = TUNING.rage.max;
  near(playerDamageFactor(inMode) / playerDamageFactor(outside), T.rageDamage, 1e-9, 'the ratio');
});

test('an abort in the gather, in the hang, or in Rage Mode leaves everything clean', () => {
  const ways = {
    gather: (w) => run(w, UNLOCK.gather * 0.5, {}),
    hang: (w) => run(w, UNLOCK.gather + UNLOCK.hang * 0.5, {}),
    rageMode: (w) => { untilFilmEnds(w); run(w, 2, {}); }
  };
  for (const [name, go] of Object.entries(ways)) {
    const w = filmWorld();
    go(w);
    abortMotif(w);
    eq(w.motif, null, `${name}: motif gone`);
    eq(w.player.rageMode, false, `${name}: no Rage Mode`);
    eq(w.player.motifDamage, 1, `${name}: damage 1`);
    eq(w.player.motifTaken, 1, `${name}: taken 1`);
    eq(w.player.canFly, false, `${name}: no flight`);
    eq(w.player.instantSwap, null, `${name}: no instant swap`);
    eq(w.player.staged, false, `${name}: not staged`);
    eq(w.player.motifHold, null, `${name}: no hold`);
    eq(w.timeScale, 1, `${name}: time scale`);
    eq(w.enemyTimeScale, 1, `${name}: enemy time scale`);
    eq(w.player.flying, false, `${name}: not flying`);
    eq(w.player.state, 'free', `${name}: free`);
  }
});

test('the rage unlock clip exists for each of the seven weapons and the hand', () => {
  for (const id of [...WEAPON_ORDER, 'hand']) ok(CLIPS[`${id}_rageUnlock`], `${id}_rageUnlock`);
});

// ---------- long runs and determinism ----------

// A small seeded generator, so the random input is the same every run.
function lcg(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

test('ten seconds of random input in rage-mode run without errors', () => {
  const w = createWorld({ seed: 3, scenario: 'rage-mode' });
  w.debug.god = true;
  const rnd = lcg(77);
  const buttons = ['jump', 'gravity', 'light', 'heavy', 'avenge', 'abuse', 'antagonize', 'extend', 'invincible', 'lock'];
  for (let i = 0; i < 600; i++) {
    const pressed = {}, held = {};
    for (const b of buttons) { if (rnd() < 0.05) pressed[b] = true; if (rnd() < 0.2) held[b] = true; }
    if (rnd() < 0.1) pressed[`weapon${1 + Math.floor(rnd() * 7)}`] = true;
    if (rnd() < 0.03) pressed.weaponNext = true;
    const move = { x: rnd() * 2 - 1, y: rnd() * 2 - 1 };
    const look = v(rnd() - 0.5, -0.2, -1);
    run(w, DT, { pressed, held, move, look });
    ok(Number.isFinite(w.player.pos.x) && Number.isFinite(w.player.pos.y) && Number.isFinite(w.player.pos.z), `finite position at step ${i}`);
  }
  ok(!w.motif || typeof w.motif.ending === 'boolean', 'the motif is either running or over');
});

test('the same seed and the same inputs give the same events (flight, swaps and Rage Mode)', () => {
  const script = (w) => {
    const out = [];
    for (let i = 0; i < 40 * 60; i++) {
      const pressed = {}, held = {};
      if (i === 0) pressed.motif5 = true;
      if (i === 30) { pressed.jump = true; }
      if (i > 60 && i < 400) held.jump = true;
      if (i === 500) pressed.weapon5 = true;
      if (i === 700) pressed.weapon2 = true;
      if (i === 900) pressed.light = true;
      if (i === 1100) pressed.gravity = true;
      if (i === 1400) held.gravity = true;
      for (const id of WEAPON_ORDER) {
        if (i !== 200 + WEAPON_ORDER.indexOf(id) * 40) continue;
        hit(w, id, 61);
        for (const e of w.events) out.push(JSON.stringify(e));
      }
      for (const e of run(w, DT, { pressed, held, move: { x: 0.3, y: 1 }, look: v(0, 0, -1) })) out.push(JSON.stringify(e));
    }
    return out.join('\n');
  };
  const a = createWorld({ seed: 9, scenario: 'empty' });
  a.player.anthem = 100;
  const b = createWorld({ seed: 9, scenario: 'empty' });
  b.player.anthem = 100;
  const ea = script(a);
  eq(ea, script(b), 'events');
  ok(ea.includes('motifStart'), 'it ran a motif');
  ok(ea.includes('weaponSwap'), 'it swapped');
  ok(ea.includes('motifWeapon'), 'a weapon finished');
});

// ---------- the rig's rage form ----------

test('the rage form keeps the pose, the bones and the held weapon', () => {
  const rig = createStickFigure({ color: 0xe9d8c0 });
  rig.setWeapon('whip');
  const bone = rig.bones['upperArm.R'];
  bone.rotation.set(0.7, 0.2, -0.4);
  const q = bone.quaternion.clone();
  const weapon = rig.weaponMeshes.R;
  const boneCount = Object.keys(rig.bones).length;
  rig.setForm('rage');
  eq(rig.form, 'rage', 'form');
  eq(rig.body.geometry === rageBody(1, 'normal'), true, 'rage body');
  ok(bone.quaternion.equals(q), 'pose kept');
  eq(rig.weaponMeshes.R === weapon, true, 'held weapon kept');
  eq(Object.keys(rig.bones).length, boneCount, 'same bones');
});

test('the rage form has no more than 1500 extra triangles, and the same bones as the normal form', () => {
  const rig = createStickFigure({ color: 0xe9d8c0 });
  const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const normal = tris(bodyGeometry(1, 'normal', 0));
  rig.setForm('rage');
  const extra = tris(rageBody(1, 'normal')) - normal;
  ok(extra > 0 && extra <= 1500, `extra triangles ${extra}`);
});

test('switching forms back and forth creates no new geometry', () => {
  const rig = createStickFigure({ color: 0xe9d8c0 });
  rig.setForm('rage');
  const rage = rageBody(1, 'normal');
  for (let i = 0; i < 20; i++) { rig.setForm('normal'); rig.setForm('rage'); }
  eq(rageBody(1, 'normal') === rage, true, 'the same rage geometry');
  eq(rig.body.geometry === rage, true, 'shown');
  rig.setForm('normal');
  eq(rig.body.geometry === bodyGeometry(1, 'normal', 0), true, 'normal shown again');
  eq(rig.body.material.vertexColors, false, 'no vertex colours in normal form');
});

test('setForm is idempotent and treats unknown forms as normal', () => {
  const rig = createStickFigure({ color: 0xe9d8c0 });
  rig.setForm('rage');
  rig.setForm('rage');
  eq(rig.form, 'rage');
  setForm(rig, 'banana');
  eq(rig.form, 'normal', 'unknown is normal');
});

test('a rage body colour is set on the material: restored from setColor on the way back', () => {
  const rig = createStickFigure({ color: 0xe9d8c0 });
  rig.setColor(0x336699);
  rig.setForm('rage');
  eq(rig.body.material.vertexColors, true, 'vertex colours on in the rage form');
  rig.setForm('normal');
  eq(rig.body.material.color.getHex(), 0x336699, 'the set colour comes back');
});

// ---------- flight clips ----------

test('the flight clips exist, loop, and their poses are finite', () => {
  for (const name of ['fly_idle', 'fly_move', 'fly_fast']) {
    const c = FLIGHT_CLIPS[name];
    ok(c, `${name} exists`);
    eq(c.loop, true, `${name} loops`);
    ok(CLIPS[name] === c, `${name} is in CLIPS`);
    for (const k of c.keys) {
      for (const r of Object.values(k.pose)) for (const x of r) ok(Number.isFinite(x), `${name} finite`);
      for (const x of k.hips) ok(Number.isFinite(x), `${name} hips finite`);
    }
  }
});
test('a shot is credited to the weapon that fired it, even after a swap', () => {
  const w = createWorld({ seed: 2, scenario: 'motif-discordant-crescendo' });
  const e = w.enemies[0];
  w.debug.freezeAI = true;
  w.player.weapon = 'whip';
  spawnProjectile(w, { owner: 'player', weapon: 'bow', pos: v(e.pos.x, 0.9, e.pos.z + 1), vel: v(0, 0, -30), damage: 20, type: 'arrow' });
  run(w, 0.2);
  eq(w.motif.data.byWeapon.bow, 20);
  eq(w.motif.data.byWeapon.whip, 0);
});
