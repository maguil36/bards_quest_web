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

// Move keys as data/weapons/ballAndChain.js has them now. Every move is a charge; there is no swap move.
const KEYS = Object.keys(ballAndChain.moves);
const swings = (ev) => ev.filter((e) => e.type === 'swing');
const total = (m) => m.startup + m.active + m.recovery;

test('the move table has every key, each with its own ballAndChain_<key> clip', () => {
  for (const k of KEYS) {
    const m = ballAndChain.moves[k];
    eq(m.clip, `ballAndChain_${k}`, `${k} clip name`);
    ok(CLIPS[m.clip] && !isPair(CLIPS[m.clip]), `${k} clip exists`);
  }
});
test('every start and next key exists in the table, two blows break a shield, and every move is a charge but the counter, the rise, the dash in the air and the two out of a sprint', () => {
  const { start, moves } = ballAndChain;
  for (const [role, key] of Object.entries(start)) if (key) ok(moves[key], `start.${role} -> ${key}`);
  eq(start.swap, null, 'no swap move');
  eq(ballAndChain.shield, 3, 'three of a shield\'s six points a blow');
  for (const [k, m] of Object.entries(moves)) {
    for (const [btn, to] of Object.entries(m.next || {})) ok(moves[to], `${k}.next.${btn} -> ${to}`);
    eq(m.breaksBlock || m.shield, undefined, `${k}: the weapon's own rule`);
    ok(['CO', 'RS', 'FL', 'AD', 'X1'].includes(k) || m.charge && m.charge.min < m.charge.full && m.charge.mult >= 1.8, `${k} is a charge`);
  }
});
test('the ball and chain abuses are paired clips with the same name, duration and hit times as data/abuses.js', () => {
  for (const a of ABUSES.ballAndChain) {
    const c = CLIPS[a.clip];
    ok(c && isPair(c), `${a.clip} is a pair`);
    eq(c.duration, a.duration, `${a.clip} duration`);
    eq(JSON.stringify(c.hits), JSON.stringify(a.hits.map((t) => t / a.duration)), `${a.clip} hits`);
    ok(c.attacker.keys.length > 2 && c.victim.keys.length > 2, `${a.clip} has keys`);
  }
});

test('a ball and chain swing hits every pawn only through its charge: each move is a single-target charge', () => {
  for (const k of KEYS) ok(ballAndChain.moves[k].targets === 1 || ballAndChain.moves[k].targets === undefined, `${k} targets`);
});
test('one swing of the ball hits one pawn of a ring of six, not the ring', () => {
  const w = createWorld({ seed: 3, scenario: 'empty' });
  w.debug.freezeAI = true;
  const ids = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ids.push(spawnEnemy(w, 'pawn', v(2.5 * Math.sin(a), 0, 2.5 * Math.cos(a))).id);
  }
  ok(startMove(w, 'L3', 'ballAndChain'), 'L3 starts');
  const hits = run(w, 1.2).filter((e) => e.type === 'hit' && e.amount > 0);
  eq(new Set(hits.map((e) => e.enemyId)).size, 1, 'distinct enemies damaged');
  ok(ids.includes(hits[0].enemyId), 'one of the ring');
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

test('each combo link plays: a press during the move, held, charges the next move, which then swings', () => {
  for (const [from, m] of Object.entries(ballAndChain.moves)) {
    for (const [btn, to] of Object.entries(m.next || {})) {
      const w = createWorld({ seed: 7, scenario: 'empty' });
      w.debug.freezeAI = true;
      spawnEnemy(w, 'pawn', v(0, 0, -2));
      ok(startMove(w, from, 'ballAndChain'), `${from} starts`);
      // Press at 2 steps, hold 2 s (the next move charges once its chain opens), then let go.
      const ev = run(w, 3.0, (i) => (i === 2 ? { pressed: { [btn]: true }, held: { [btn]: true } } : i < 122 ? { held: { [btn]: true } } : { held: {} }));
      ok(swings(ev).some((e) => e.move === to), `${from} ${btn} -> ${to}`);
    }
  }
});
test('the ball track puts the ball at the move\'s reach on contact', () => {
  const out = { x: 0, y: 0, z: 0 };
  for (const m of Object.values(WEAPONS.ballAndChain.moves)) {
    if (/_(AS|CO)$/.test(m.clip)) continue;   // she lands on top of it; the counter keeps it in her hands
    ok(readBallTrack(CLIPS[m.clip], 0.5, out), `${m.clip}: a track on contact`);
    near(Math.hypot(out.x, out.z), m.reach, 0.1, `${m.clip}: ball distance`);
  }
});
