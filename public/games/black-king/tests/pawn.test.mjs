// pawn.test.mjs: the pawn brain, fear (only a leader's death scares), tokens, stun states and separation (spec section 8).
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { updateSquad, noteDeath } from '../sim/squad.js';
import { v } from '../sim/vec.js';
import { damageEnemy } from '../sim/combat.js';
import { startAbuse } from '../sim/abuse.js';
import { TUNING } from '../data/tuning.js';
import { ENEMIES } from '../data/enemies.js';
import { PAWN_MOVES } from '../data/enemyAI.js';
import { QUIRKS } from '../data/quirks.js';

const D = ENEMIES.pawn;
const fresh = () => createWorld({ seed: 11, scenario: 'empty' });
const ringOf = (w, n, dist) => {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push(spawnEnemy(w, 'pawn', v(Math.cos(a) * dist, 0, Math.sin(a) * dist)));
  }
  return out;
};
const dxz = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
// A rook dies at (x, z): the pawns near it get the fright (squad.js noteDeath).
const leaderDies = (w, x, z) => {
  const r = spawnEnemy(w, 'rook', v(x, 0, z));
  r.hp = 0; r.state = 'dead';
  noteDeath(w, r);
  return r;
};
const isAttack = (s) => s === 'windup' || s === 'strike' || s === 'recover';

test('spawnEnemy fills the whole enemy shape', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(5, 0, 0));
  eq(e.kind, 'enemy'); eq(e.type, 'pawn'); eq(e.hp, D.hp); eq(e.maxHp, D.hp);
  eq(e.state, 'idle'); eq(e.antagonized, false); eq(e.broken, false);
  eq(e.hasToken, false); eq(e.wantsToken, false); eq(e.radius, D.radius); eq(e.height, D.height);
  ok(e.pos !== w.player.pos && e.pos.x === 5, 'pos is copied');
  near(e.up.y, 1, 1e-9); near(Math.hypot(e.facing.x, e.facing.z), 1, 1e-6, 'facing is a unit vector');
  // The trait is the spread times the quirk's speed factor (the quirk is 'pawn-core' random at spawn).
  const qs = e.quirk ? QUIRKS[e.quirk].speed : 1;
  ok(e.ai.trait >= 0.9 * qs - 1e-9 && e.ai.trait <= 1.1 * qs + 1e-9, `trait in range: ${e.ai.trait}`);
  eq(w.enemies.length, 1);
});

test('spawning an unknown type throws and lists the types', () => {
  let msg = '';
  try { spawnEnemy(fresh(), 'dragon', v()); } catch (err) { msg = err.message; }
  ok(msg.includes('dragon') && msg.includes('pawn'), msg);
});

test('a group attacks and at most 2 hold a token or strike at once', () => {
  const w = fresh();
  ringOf(w, 8, 9);
  let maxTokens = 0, maxAttacking = 0, swings = 0;
  run(w, 30, (i, world) => {
    let t = 0, a = 0;
    for (const e of world.enemies) { if (e.hasToken) t++; if (e.state === 'windup' || e.state === 'strike') a++; }
    maxTokens = Math.max(maxTokens, t); maxAttacking = Math.max(maxAttacking, a);
    return {};
  });
  ok(maxTokens <= 2, `tokens held at once: ${maxTokens}`);
  ok(maxAttacking <= 2, `attacking at once: ${maxAttacking}`);
  ok(maxAttacking >= 1, 'someone attacked');
});

test('every swing is preceded by its move windup telegraph (at least 0.4 s)', () => {
  const w = fresh();
  ringOf(w, 4, 8);
  const events = run(w, 20);
  const lastWindup = {};
  let checked = 0;
  for (const ev of events) {
    if (ev.type === 'windup') {
      lastWindup[ev.enemyId] = { time: ev.time, duration: ev.duration };
      ok(PAWN_MOVES[ev.attack] !== undefined, `windup names a move: ${ev.attack}`);
      // A combo's second cut is wound up for its gap (0.25 s) on purpose; every other windup is at least 0.4 s.
      if (ev.duration !== PAWN_MOVES.combo.gap) ok(ev.duration >= 0.4, `windup ${ev.attack} is ${ev.duration}`);
    }
    if (ev.type === 'enemySwing') {
      const last = lastWindup[ev.enemyId];
      ok(last !== undefined, 'swing without windup');
      const gap = ev.time - last.time;
      ok(gap >= last.duration - 1e-6, `telegraph length ${gap.toFixed(3)} for ${ev.attack}`);
      checked++;
    }
  }
  ok(checked >= 2, `swings checked: ${checked}`);
});

test('one swing hits her once for its move damage', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -2.4));
  e.ai.onlyMove = 'slash';   // one swing, whatever the move picker draws
  e.state = 'advance'; e.hasToken = true;
  const events = run(w, 1.0);
  const swings = events.filter((x) => x.type === 'enemySwing');
  eq(swings.length, 1, 'swings');
  eq(w.player.hp, w.player.maxHp - PAWN_MOVES[swings[0].attack].damage * PAWN_MOVES[swings[0].attack].hits, 'hp after one swing');
});

test('a normal pawn dying next to a pawn does not scare it', () => {
  const w = fresh();
  const a = spawnEnemy(w, 'pawn', v(0, 0, -6));
  const b = spawnEnemy(w, 'pawn', v(2, 0, -6));
  a.hp = 0;
  const events = run(w, 3);
  ok(!events.some((x) => x.type === 'scared'), 'nobody scared');
  ok(!['scared', 'flee', 'regroup'].includes(b.state), `state ${b.state}`);
});

test('a dead rook scares the pawn next to it', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'pawn', v(0, 0, -6));
  leaderDies(w, 2, -6);
  const events = run(w, 0.5);
  ok(events.some((x) => x.type === 'scared' && x.enemyId === b.id), 'scared');
});

test('a scared pawn flees away from her', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -4));
  leaderDies(w, 0, -30);
  const before = dxz(e, w.player);
  run(w, 2.0);
  ok(dxz(e, w.player) > before + 2, `distance ${before.toFixed(2)} -> ${dxz(e, w.player).toFixed(2)}`);
});

test('fleeing pawns regroup, rally and return to the fight', () => {
  const w = fresh();
  const [a] = ringOf(w, 2, 4);
  leaderDies(w, 0, -2);
  const events = run(w, 30);
  ok(events.some((x) => x.type === 'rally'), 'a rally happened');
  ok(!['scared', 'flee'].includes(a.state), `a still fleeing: ${a.state}`);
});

test('antagonized pawns never flee or regroup', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -6));
  e.antagonized = true;
  leaderDies(w, 0, -30);
  const seen = new Set();
  run(w, 10, (i, world) => { seen.add(e.state); return {}; });
  ok(!seen.has('scared') && !seen.has('flee') && !seen.has('regroup'), `states seen: ${[...seen].join(',')}`);
});

test('antagonized pawns hit for the antagonize damage factor', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -2.4));
  e.state = 'advance'; e.hasToken = true; e.antagonized = true;
  const events = run(w, 2.0);   // 0.9 s enraged first, then the attack
  const swings = events.filter((x) => x.type === 'enemySwing');
  ok(swings.length >= 1, 'an antagonized pawn swung');
  const want = swings.reduce((sum, sw) => sum + PAWN_MOVES[sw.attack].damage * 1.5 * PAWN_MOVES[sw.attack].hits, 0);
  near(w.player.maxHp - w.player.hp, want, 0.01, 'antagonized damage');
});

test('a lone pawn never flees: it keeps attacking', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -7));
  let fleeRun = 0, longest = 0, swings = 0;
  const events = run(w, 20, () => {
    fleeRun = e.state === 'flee' ? fleeRun + 1 / 60 : 0;
    longest = Math.max(longest, fleeRun);
    return {};
  });
  for (const x of events) if (x.type === 'enemySwing') swings++;
  ok(longest <= 3.2, `longest flee ${longest.toFixed(2)} s`);
  ok(swings >= 1, `swings by a lone pawn: ${swings}`);
});

test('pawns scatter and regroup far away when she stands on a wall', () => {
  const w = fresh();
  const pawns = ringOf(w, 4, 6);
  w.player.pos = v(0, 10, 0);   // high on the wall: low on it, normal gravity brings her down (movement.test.mjs)
  const events = run(w, 7, (i, world) => { world.player.up = v(0, 0, 1); return {}; });
  const late = events.filter((x) => x.type === 'windup' && x.time > 2.5);
  eq(late.length, 0, 'no new windups while she is out of reach');
  const mean = pawns.reduce((s, p) => s + dxz(p, w.player), 0) / pawns.length;
  ok(mean >= 14, `mean distance ${mean.toFixed(1)}`);
});

test('pawns never overlap each other or her', () => {
  const w = fresh();
  const pawns = ringOf(w, 6, 3);
  let worst = Infinity;
  run(w, 10, (i, world) => {
    for (const p of pawns) worst = Math.min(worst, dxz(p, world.player));
    for (let a = 0; a < pawns.length; a++) for (let b = a + 1; b < pawns.length; b++) worst = Math.min(worst, dxz(pawns[a], pawns[b]));
    return {};
  });
  ok(worst >= 0.7, `closest approach ${worst.toFixed(2)} m`);
});

test('12 pawns for 60 s with a randomly moving player: no NaN, nothing leaves the arena', () => {
  const w = fresh();
  ringOf(w, 12, 10);
  let seed = 99;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const half = 40;
  run(w, 60, (i, world) => {
    const p = world.player;
    p.pos.x = Math.max(-30, Math.min(30, p.pos.x + (rnd() - 0.5) * 2));
    p.pos.z = Math.max(-30, Math.min(30, p.pos.z + (rnd() - 0.5) * 2));
    for (const e of world.enemies) {
      ok(Number.isFinite(e.pos.x) && Number.isFinite(e.pos.y) && Number.isFinite(e.pos.z), 'pos is finite');
      ok(Math.abs(e.pos.x) <= half && Math.abs(e.pos.z) <= half, `pawn left the arena at ${e.pos.x}, ${e.pos.z}`);
    }
    return {};
  });
});

test('12 pawns for 60 s simulate in under 1 s', () => {
  const w = fresh();
  ringOf(w, 12, 10);
  const t = performance.now();
  run(w, 60);
  const ms = performance.now() - t;
  ok(ms < 1000, `took ${ms.toFixed(0)} ms`);
});

test('a flinch lasts 0.35 s and then the pawn gets up', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -8));
  e.state = 'flinch';
  run(w, 0.2);
  eq(e.state, 'flinch', 'still flinching at 0.2 s');
  run(w, 0.3);
  ok(e.state !== 'flinch', `still flinching at 0.5 s: ${e.state}`);
});

test('a flinch releases the attack token', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -4));
  e.state = 'advance'; e.hasToken = true;
  updateSquad(w, 1 / 60);
  ok(e.hasToken, 'token held while advancing');
  e.state = 'flinch';
  updateSquad(w, 1 / 60);
  eq(e.hasToken, false, 'token released');
});

test('a launched pawn stays down 0.4 s after landing', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -8));
  e.state = 'launched';
  e.vel.y = 8;
  const log = [];
  run(w, 3, (i, world) => { log.push({ state: e.state, grounded: e.grounded }); return {}; });
  const air = log.findIndex((x) => !x.grounded);
  const land = log.findIndex((x, i) => i > air && x.grounded);
  const up = log.findIndex((x, i) => i > land && x.state !== 'launched');
  ok(air >= 0 && land > air && up > land, 'launched, airborne, landed, got up');
  near(((up - land) / 60), 0.4, 0.03, 'time down after landing');
});

test('a broken pawn reels confused for abuse.reel s, hurts her in no part of it, then attacks again while still broken', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -2));
  e.hp = 20;   // the tick breaks it at once
  const reel = run(w, TUNING.abuse.reel - 0.5);
  eq(e.state, 'confused', 'reels');
  ok(e.broken, 'broken');
  eq(reel.filter((x) => x.type === 'playerHurt' || x.type === 'windup' || x.type === 'enemySwing').length, 0, 'no blow, no attack');
  const after = run(w, 15);   // a pawn with no token waits some seconds before it comes in (as a fresh one does)
  ok(e.state !== 'confused', `free after the reel: ${e.state}`);
  ok(e.broken, 'still broken, so the purple outline and an Abuse stay');
  ok(after.some((x) => x.type === 'windup' || x.type === 'enemySwing'), 'it attacks her again');
});

test('a broken pawn can be Abused in the middle of its wind-up, and its attack does not come back', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -2));
  e.hp = 20;
  run(w, TUNING.abuse.reel + 0.5);
  for (let i = 0; i < 600 && e.state !== 'windup'; i++) run(w, 1 / 60);
  eq(e.state, 'windup', 'in its wind-up');
  ok(startAbuse(w, e), 'the Abuse starts');
  eq(e.state, 'abused', 'the Abuse owns it');
  eq(e.hasToken, false, 'the token is given up');
  const ev = run(w, 0.5);
  eq(ev.filter((x) => x.type === 'enemySwing').length, 0, 'the swing is not finished');
  // Her Abuse ends early (she is no longer in it): the pawn is freed at once, and its old swing does not come back.
  w.player.state = 'free';
  const back = run(w, 0.2);
  ok(e.state === 'flinch' || e.state === 'idle' || e.state === 'circle', `freed after the abort: ${e.state}`);
  eq(back.filter((x) => x.type === 'enemySwing').length, 0, 'no swing from the old wind-up');
});

test('a dead pawn is removed after 2 s', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -8));
  e.hp = 0;
  run(w, 1.9);
  ok(w.enemies.includes(e), 'still there at 1.9 s');
  run(w, 0.3);
  ok(!w.enemies.includes(e), 'removed after 2 s');
});

test('a dead pawn counts a kill once and fires enemyDied', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -8));
  e.hp = 0;
  const events = run(w, 0.5);
  eq(events.filter((x) => x.type === 'enemyDied').length, 1, 'enemyDied events');
  eq(w.stats.kills, 1, 'kills');
});

test('frozen AI: pawns stand still and never wind up', () => {
  const w = fresh();
  const pawns = ringOf(w, 6, 5);
  w.debug.freezeAI = true;
  const start = pawns.map((p) => ({ x: p.pos.x, z: p.pos.z }));
  const events = run(w, 5);
  eq(events.filter((x) => x.type === 'windup' || x.type === 'enemySwing').length, 0, 'no attacks');
  pawns.forEach((p, i) => ok(Math.hypot(p.pos.x - start[i].x, p.pos.z - start[i].z) < 1e-6, 'did not move'));
});

test('an abused pawn is left alone by the enemy rules', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -6));
  e.state = 'abused';
  e.vel = v(5, 0, 0);
  const start = { x: e.pos.x, z: e.pos.z };
  run(w, 1);
  eq(e.pos.x, start.x, 'x unchanged'); eq(e.pos.z, start.z, 'z unchanged');
  eq(e.state, 'abused', 'state unchanged');
});

test('an antagonized pawn may take a token past the limit by one', () => {
  const w = fresh();
  const [a, b, c, d] = ringOf(w, 4, 6);
  a.state = 'advance'; a.hasToken = true;
  b.state = 'advance'; b.hasToken = true;
  c.state = 'circle'; c.wantsToken = true; c.antagonized = true;
  d.state = 'circle'; d.wantsToken = true;
  updateSquad(w, 1 / 60);
  eq(c.hasToken, true, 'antagonized pawn got the extra token');
  eq(d.hasToken, false, 'normal pawn did not');
});

test('a hurt pawn does not scare the pawns near it', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -9));
  const near1 = spawnEnemy(w, 'pawn', v(2, 0, -9));
  damageEnemy(w, e, { amount: 5, kind: 'light', canKill: true });
  eq(e.state, 'flinch', 'a light hit flinches');
  run(w, 3);
  ok(near1.ai.frightAt == null && !['scared', 'flee'].includes(near1.state), `neighbour ${near1.state}`);
});

test('a leader death frightens pawns within 30 m, not beyond', () => {
  const w = fresh();
  const near1 = spawnEnemy(w, 'pawn', v(0, 0, -9 + 10));
  const far1 = spawnEnemy(w, 'pawn', v(0, 0, -9 - 40));
  leaderDies(w, 0, -9);
  ok(near1.ai.frightAt != null, 'near pawn frightened');
  eq(far1.ai.frightAt, null, 'far pawn not frightened');
});

test('pawns do not move in lockstep', () => {
  const w = fresh();
  const pawns = ringOf(w, 6, 10);
  const radii = new Set(pawns.map((p) => p.ai.circleR.toFixed(3)));
  const traits = new Set(pawns.map((p) => p.ai.trait.toFixed(3)));
  ok(radii.size > 1 && traits.size > 1, 'pawns differ');
});


test('a kill through combat fires enemyDied once, not twice', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -3));
  damageEnemy(w, e, { amount: 500, kind: 'light', canKill: true });
  eq(e.state, 'dead', 'dead');
  const events = run(w, 0.5);
  eq(events.filter((x) => x.type === 'enemyDied').length, 0, 'no second enemyDied after the kill');
  eq(w.stats.kills, 1, 'one kill counted');
});
