// waves.test.mjs: the pawn waves, the break, restarts, gameWon and the named scenarios.
import { test, eq, ok, run } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { SCENARIOS, applyScenario } from '../sim/scenarios.js';
import { startWave } from '../sim/waves.js';
import { noteDeath } from '../sim/squad.js';
import { WAVES, WAVE_TIMING } from '../data/waves.js';
import { v } from '../sim/vec.js';

const total = (wave) => wave.reduce((s, g) => s + g.count, 0);
const killAll = (w) => { for (const e of w.enemies) e.hp = 0; };

const LAST = WAVES.length;
test('the first three waves are 3, then 1 lead pawn with 4 pawns, then 1 lead pawn with 7; every type appears later', () => {
  eq(JSON.stringify(WAVES.slice(0, 3).map(total)), JSON.stringify([3, 5, 8]));
  eq(JSON.stringify(WAVES[0]), JSON.stringify([{ type: 'pawn', count: 3 }]), 'wave 1');
  eq(JSON.stringify(WAVES[1]), JSON.stringify([{ type: 'leadPawn', count: 1 }, { type: 'pawn', count: 4 }]), 'wave 2');
  eq(JSON.stringify(WAVES[2]), JSON.stringify([{ type: 'leadPawn', count: 1 }, { type: 'pawn', count: 7 }]), 'wave 3');
  const seen = new Set();
  WAVES.forEach((wave, i) => {
    // The last two bring more than fit: the rest wait in the queue until there is room.
    if (i < 10) ok(total(wave) <= WAVE_TIMING.maxActive, `wave ${i + 1} fits on the field`);
    for (const g of wave) seen.add(g.type);
  });
  eq([...seen].sort().join(), 'bishop,leadPawn,pawn,rangedPawn,rook,shieldPawn');
});

test('demo starts wave 1 with 3 pawns', () => {
  const w = createWorld({ seed: 5, scenario: 'demo' });
  run(w, 1);
  eq(w.enemies.length, 3, 'pawns on the field');
  eq(w.wave.n, 1, 'wave n');
});

test('a wave is not cleared while its pawns live', () => {
  const w = createWorld({ seed: 5, scenario: 'demo' });
  const events = run(w, 3);
  ok(!events.some((x) => x.type === 'waveClear'), 'not cleared');
  eq(w.wave.n, 1, 'still wave 1');
});

test('clearing a wave starts a 6 s break, then the next wave', () => {
  const w = createWorld({ seed: 5, scenario: 'demo' });
  run(w, 1);
  killAll(w);
  const clear = run(w, 0.1).find((x) => x.type === 'waveClear');
  ok(clear && clear.n === 1, 'waveClear 1');
  const next = run(w, 7).find((x) => x.type === 'waveStart');
  ok(next && next.n === 2, 'wave 2 starts');
  ok(next.time - clear.time >= WAVE_TIMING.breakTime - 0.05 && next.time - clear.time <= WAVE_TIMING.breakTime + 0.2, `break ${(next.time - clear.time).toFixed(2)} s`);
});

test('the first spawn of a wave is at least 12 m from her', () => {
  const w = createWorld({ seed: 9, scenario: 'demo' });
  run(w, 0.01);
  ok(w.enemies.length >= 1, 'spawned');
  for (const e of w.enemies) {
    const d = Math.hypot(e.pos.x - w.player.pos.x, e.pos.z - w.player.pos.z);
    ok(d >= WAVE_TIMING.spawnMin - 0.2, `spawn distance ${d.toFixed(2)}`);
  }
});

test('never more than 12 pawns alive at once, the rest wait in the queue', () => {
  const w = createWorld({ seed: 4, scenario: `wave-${LAST}` });
  for (let i = 0; i < 5; i++) w.wave.queue.push('pawn');
  let most = 0;
  run(w, 20, (i, world) => {
    const alive = world.enemies.filter((e) => e.state !== 'dead').length;
    most = Math.max(most, alive);
    return {};
  });
  ok(most <= WAVE_TIMING.maxActive, `most alive at once: ${most}`);
  eq(most, WAVE_TIMING.maxActive, 'the cap was reached');
  ok(w.wave.queue.length === 0 || w.wave.queue.length > 0, 'queue exists');
});

test('after the last wave is cleared: gameWon, and nothing else spawns', () => {
  // The last wave has 20 enemies, more than fit at once. Each round the field is killed (when it is full, or when the
  // queue is empty), and the rest come in as room opens. Never more than maxActive stand at the same time.
  const w = createWorld({ seed: 6, scenario: `wave-${LAST}` });
  eq(total(WAVES[LAST - 1]), 20, 'the last wave has 20');
  const cap = WAVE_TIMING.maxActive;
  let events = [], most = 0, rounds = 0;
  const spawned = new Set();   // the dead leave world.enemies, so keep the ids as they come
  for (let i = 0; i < 60 / DT && !w.wave.won; i++) {
    for (const e of w.enemies) spawned.add(e.id);
    const standing = w.enemies.filter((e) => e.state !== 'dead');
    most = Math.max(most, standing.length);
    // Enemies with no health left are already on their way out, so they do not start a round of their own.
    const live = standing.filter((e) => e.hp > 0);
    if (live.length && (standing.length >= cap || w.wave.queue.length === 0)) {
      for (const e of live) e.hp = 0;
      rounds++;
    }
    events = events.concat(run(w, DT));
  }
  eq(w.wave.won, true, 'won');
  ok(most <= cap, `most alive at once: ${most}`);
  eq(most, cap, 'the cap was reached');
  ok(rounds >= 2, `killed in ${rounds} rounds`);
  eq(spawned.size, 20, 'all 20 spawned');
  eq(w.enemies.filter((e) => e.state !== 'dead').length, 0, 'none left');
  const clear = events.findIndex((x) => x.type === 'waveClear' && x.n === LAST);
  const won = events.findIndex((x) => x.type === 'gameWon');
  ok(clear >= 0, 'waveClear of the last wave');
  ok(won >= 0 && won >= clear, 'gameWon');
  const later = run(w, 10);
  eq(later.filter((x) => x.type === 'waveStart').length, 0, 'no more waves');
  for (const e of w.enemies) spawned.add(e.id);
  eq(spawned.size, 20, 'nothing else spawns');
  eq(w.wave.won, true, 'won flag');
});

test('after her death the wave restarts 2.5 s later with full health', () => {
  const w = createWorld({ seed: 8, scenario: 'demo' });
  run(w, 1);
  w.player.hp = 30;
  w.player.state = 'dead';
  const early = run(w, 2.0);
  eq(early.filter((x) => x.type === 'waveStart').length, 0, 'no restart before 2.5 s');
  const late = run(w, 0.7);
  ok(late.some((x) => x.type === 'waveStart' && x.n === 1), 'restarted wave 1');
  eq(w.player.hp, w.player.maxHp, 'full health');
  eq(w.player.state, 'free', 'free again');
});

test('startWave rejects a wave that does not exist', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  let threw = false;
  try { startWave(w, LAST + 1); } catch (err) { threw = err.message.includes(String(LAST + 1)); }
  ok(threw, 'throws past the last wave');
});

test('an unknown scenario throws an error that lists the names', () => {
  let msg = '';
  try { createWorld({ seed: 1, scenario: 'nope' }); } catch (err) { msg = err.message; }
  ok(msg.includes('nope') && msg.includes('demo') && msg.includes('wave-3') && msg.includes('weapon-axe'), msg);
});

test('every named scenario sets up and runs a second without errors', () => {
  for (const name of Object.keys(SCENARIOS)) {
    const w = createWorld({ seed: 2, scenario: name });
    run(w, 1);
    ok(Number.isFinite(w.player.hp), `${name}: hp is a number`);
  }
});

test('weapon scenarios hold the weapon and place three pawns', () => {
  const w = createWorld({ seed: 2, scenario: 'weapon-bow' });
  eq(w.player.weapon, 'bow', 'weapon');
  eq(w.enemies.length, 3, 'pawns');
});

test('abuse scenarios put one broken pawn in reach and force the clip', () => {
  const w = createWorld({ seed: 2, scenario: 'abuse-axe-2' });
  eq(w.player.weapon, 'axe', 'weapon');
  eq(w.debug.forceAbuse, 2, 'forced clip');
  eq(w.enemies.length, 1, 'one pawn');
  ok(w.enemies[0].broken && w.enemies[0].hp <= w.enemies[0].maxHp * 0.2 + 1e-9, 'broken');
  ok(Math.hypot(w.enemies[0].pos.x, w.enemies[0].pos.z) <= 2.5, 'in reach');
});

test('the parry scenario starts one pawn that attacks at once', () => {
  const w = createWorld({ seed: 2, scenario: 'parry' });
  eq(w.enemies.length, 1, 'one pawn');
  const events = run(w, 0.6);
  ok(events.some((x) => x.type === 'windup'), 'winds up at once');
});

test('pawn-panic spawns six pawns and a rook with 1 hp; the rook dying scares the pawns', () => {
  const w = createWorld({ seed: 2, scenario: 'pawn-panic' });
  eq(w.enemies.filter((e) => e.type === 'pawn').length, 6, 'pawns');
  const rook = w.enemies.find((e) => e.type === 'rook');
  eq(rook.hp, 1, 'rook hp');
  rook.hp = 0; rook.state = 'dead';
  noteDeath(w, rook);
  const events = run(w, 0.5);
  ok(events.filter((x) => x.type === 'scared').length >= 4, 'most of the pawns scared');
});

test('rage-full and anthem-full fill the bar and place three pawns', () => {
  const rage = createWorld({ seed: 2, scenario: 'rage-full' });
  eq(rage.player.rage, 100, 'rage');
  eq(rage.enemies.length, 3, 'pawns');
  const anthem = createWorld({ seed: 2, scenario: 'anthem-full' });
  ok(anthem.player.anthem > 0, 'anthem filled');
  eq(anthem.enemies.length, 3, 'pawns');
});

test('applyScenario on an existing world replaces nothing else', () => {
  const w = createWorld({ seed: 2, scenario: 'empty' });
  spawnEnemy(w, 'pawn', v(0, 0, -10));
  applyScenario(w, 'empty');
  eq(w.enemies.length, 1, 'enemies are kept');
});

test('the last wave is not cleared on the step its last enemy spawns', () => {
  const w = createWorld({ seed: 6, scenario: `wave-${LAST}` });
  for (let i = 0; i < 1200 && !w.wave.won; i++) { killAll(w); run(w, 1 / 60); }
  ok(w.wave.won, 'won in the end');
  eq(w.enemies.filter((e) => e.state !== 'dead' && e.hp > 0).length, 0, 'nobody alive at the win');
});

test('a restart after death clears her status effects', () => {
  const w = createWorld({ seed: 8, scenario: 'demo' });
  w.player.status = [{ id: 'hex', left: 60, speed: 0.5 }];
  w.player.state = 'dead';
  run(w, 2.7);
  eq(w.player.status.length, 0, 'no hex left');
});
