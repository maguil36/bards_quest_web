// ballchain.test.mjs: the ball and chain move table, its clips, its weight against the other weapons, and its swings.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { startMove } from '../sim/combat.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { v } from '../sim/vec.js';
import { ballAndChain } from '../data/weapons/ballAndChain.js';
import { WEAPONS } from '../data/weapons.js';
import { ABUSES } from '../data/abuses.js';
import { CLIPS, isPair } from '../anims/index.js';
import { readBallTrack } from '../render/rig.js';

const KEYS = ['L1', 'L2', 'L3', 'L4', 'H1', 'H2', 'E1', 'E2', 'LA', 'A1', 'A2', 'AS', 'SW'];
const swings = (ev) => ev.filter((e) => e.type === 'swing');
const total = (m) => m.startup + m.active + m.recovery;

test('the move table has the 13 keys, each with its own ballAndChain_<key> clip', () => {
  eq(Object.keys(ballAndChain.moves).sort().join(','), [...KEYS].sort().join(','), 'move keys');
  for (const k of KEYS) {
    const m = ballAndChain.moves[k];
    eq(m.clip, `ballAndChain_${k}`, `${k} clip name`);
    ok(CLIPS[m.clip] && !isPair(CLIPS[m.clip]), `${k} clip exists`);
  }
});

test('every start and next key exists in the table, and every move has a shield cost of 3', () => {
  const { start, moves } = ballAndChain;
  for (const [role, key] of Object.entries(start)) ok(moves[key], `start.${role} -> ${key}`);
  for (const [k, m] of Object.entries(moves)) {
    for (const [btn, to] of Object.entries(m.next || {})) ok(moves[to], `${k}.next.${btn} -> ${to}`);
    eq(m.shieldCost, 3, `${k} shieldCost`);
  }
});

test('the ball and chain abuses are paired clips with the same name, duration and hit times as data/abuses.js', () => {
  for (const a of ABUSES.ballAndChain) {
    const c = CLIPS[a.clip];
    ok(c && isPair(c), `${a.clip} is a pair`);
    eq(c.duration, a.duration, `${a.clip} duration`);
    eq(JSON.stringify(c.hits), JSON.stringify(a.hits), `${a.clip} hits`);
    ok(c.attacker.keys.length > 2 && c.victim.keys.length > 2, `${a.clip} has keys`);
  }
});

test('the ball and chain is the slowest and the hardest-hitting weapon built', () => {
  const others = Object.values(WEAPONS).filter((w) => w.id !== 'ballAndChain');
  ok(others.length > 0, 'other weapons to compare');
  const maxHit = (w) => Math.max(...Object.values(w.moves).map((m) => m.damage));
  const bestHit = Math.max(...others.map(maxHit));
  ok(maxHit(ballAndChain) > bestHit, `max hit ${maxHit(ballAndChain)} vs ${bestHit}`);
  const slow = (w) => Object.values(w.moves).reduce((s, m) => s + m.startup, 0) / Object.keys(w.moves).length;
  for (const w of others) ok(slow(ballAndChain) > slow(w), `average start-up beats ${w.id}`);
  // Heavies are 60 to 90 and every heavy breaks blocks.
  for (const k of ['H1', 'H2', 'E1', 'E2']) {
    const m = ballAndChain.moves[k];
    ok(m.damage >= 60 && m.damage <= 90, `${k} damage ${m.damage}`);
    ok(m.breaksBlock, `${k} breaks blocks`);
    ok(m.hitstop >= 0.2, `${k} hitstop ${m.hitstop}`);
  }
  for (const k of ['L1', 'L2', 'L3', 'L4']) {
    eq(ballAndChain.moves[k].damage, 30, `${k} damage`);
    ok(ballAndChain.moves[k].startup >= 0.45 && ballAndChain.moves[k].startup <= 0.6, `${k} start-up`);
    ok(ballAndChain.moves[k].arc >= 200 && ballAndChain.moves[k].arc <= 360, `${k} arc`);
  }
  eq(ballAndChain.moves.AS.arc, 360, 'meteor is all round');
  eq(ballAndChain.moves.AS.reach, 4, 'meteor radius');
});

test('one swing of a full-circle move hits a ring of 6 pawns, once each', () => {
  const w = createWorld({ seed: 3, scenario: 'empty' });
  w.debug.freezeAI = true;
  const ids = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const e = spawnEnemy(w, 'pawn', v(2.5 * Math.sin(a), 0, 2.5 * Math.cos(a)));
    ids.push(e.id);
  }
  ok(startMove(w, 'L4', 'ballAndChain'), 'L4 starts');
  const hits = run(w, 1.2).filter((e) => e.type === 'hit');
  const hitIds = new Set(hits.map((e) => e.enemyId));
  eq(hits.length, 6, 'hit events');
  eq(hitIds.size, 6, 'distinct enemies hit');
  for (const id of ids) ok(hitIds.has(id), `enemy ${id} hit`);
});

test('every move plays through step as its own swing and returns her to free', () => {
  for (const k of KEYS) {
    const w = createWorld({ seed: 5, scenario: 'empty' });
    ok(startMove(w, k, 'ballAndChain'), `${k} starts`);
    eq(w.player.attack.key, k, `${k} is the attack in progress`);
    eq(w.player.attack.def.clip, `ballAndChain_${k}`, `${k} clip`);
    run(w, total(ballAndChain.moves[k]) + 0.6);
    eq(w.player.state, 'free', `${k} ends free`);
  }
});

test('each combo link plays: a press during the move starts the next move', () => {
  for (const [from, m] of Object.entries(ballAndChain.moves)) {
    for (const [btn, to] of Object.entries(m.next || {})) {
      const w = createWorld({ seed: 7, scenario: 'empty' });
      ok(startMove(w, from, 'ballAndChain'), `${from} starts`);
      const ev = run(w, 3.0, (i) => ({ pressed: i === 2 ? { [btn]: true } : {} }));
      ok(swings(ev).some((e) => e.move === to), `${from} ${btn} -> ${to}`);
    }
  }
});

test('the ball track places the ball at the move reach on contact', () => {
  const clip = CLIPS.ballAndChain_L1;
  const out = { x: 0, y: 0, z: 0 };
  ok(readBallTrack(clip, 0.05, out) === false, 'no track before the windup');
  ok(readBallTrack(clip, 0.45, out), 'track during contact');
  const d = Math.hypot(out.x, out.z);
  near(d, 4.2, 0.2, 'ball radius on contact');
});
