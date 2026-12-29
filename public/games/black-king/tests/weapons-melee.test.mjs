// Polearm and dual knife: move tables, the polearm sweep, knife hit counts, the DPS match, combo strings, abuse pools.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { startMove } from '../sim/combat.js';
import { WEAPONS } from '../data/weapons.js';
import { ABUSES } from '../data/abuses.js';
import { CLIPS, isPair } from '../anims/index.js';
import { polearm } from '../data/weapons/polearm.js';
import { dualKnife } from '../data/weapons/dualKnife.js';

// Move keys as the data has them now (data/weapons/*.js). Polearm and dual knife differ from the axe's table.
const KEYS = {
  polearm: ['L1', 'L2', 'L3', 'L4', 'S1', 'W1', 'F1', 'C1', 'V1', 'H1', 'H2', 'H3', 'LA', 'A1', 'A2', 'A3', 'RS', 'AD', 'FL', 'AS', 'SW', 'CO', 'R1', 'U1', 'X1', 'Z1'],
  dualKnife: ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'X1', 'X2', 'X3', 'Q1', 'X4', 'X5', 'Z1', 'H1', 'H2', 'LA', 'A1', 'A2', 'A3', 'A4', 'RS', 'AD', 'FL', 'AS', 'SW', 'CO', 'E1', 'R1', 'S1', 'Y1']
};

// A pawn with the contract's shape, frozen so only her attacks move things.
function pawn(world, pos) {
  world.debug.freezeAI = true;
  const e = {
    kind: 'enemy', id: world.nextId++, type: 'pawn', pos, vel: v(), up: v(0, 1, 0), facing: v(0, 0, 1),
    hp: 100, maxHp: 100, state: 'idle', stateTime: 0, grounded: true, morale: 70, antagonized: false, broken: false,
    cooldown: 0, hasToken: false, shield: 0, targetId: 0, radius: 0.4, height: 1.6, speed: 4.5, prevState: 'idle',
    wantsToken: false, deathNoted: false, wobble: 0, ai: { lastHp: 100 }
  };
  world.enemies.push(e);
  return e;
}
const hitsOf = (events, id) => events.filter((e) => e.type === 'hit' && e.enemyId === id).length;
const swingKeys = (events) => events.filter((e) => e.type === 'swing').map((e) => e.move);
const totalTime = (def) => def.startup + def.active + def.recovery;

test('every move key, clip, next and start link of the polearm and dual knife resolves', () => {
  for (const w of [polearm, dualKnife]) {
    for (const k of KEYS[w.id]) {
      const d = w.moves[k];
      ok(d, `${w.id} missing ${k}`);
      eq(d.clip, k === 'E1' ? 'dualKnife_LA' : `${w.id}_${k}`, `${w.id} ${k} clip name`);   // Elevator is the launcher's blow
      ok(CLIPS[d.clip], `${d.clip} is not in CLIPS`);
      for (const next of Object.values(d.next)) ok(w.moves[next], `${w.id} ${k} next ${next} missing`);
    }
    for (const s of Object.values(w.start)) ok(w.moves[s], `${w.id} start ${s} missing`);
    eq(Object.keys(w.moves).length, KEYS[w.id].length, `${w.id} move count`);
  }
});

test('both weapons are registered in the weapon table', () => {
  ok(WEAPONS.polearm === polearm, 'polearm registered');
  ok(WEAPONS.dualKnife === dualKnife, 'dualKnife registered');
});

test('each Abuse is a pair whose duration and hit times match data/abuses.js', () => {
  for (const id of ['polearm', 'dualKnife']) {
    for (const a of ABUSES[id]) {
      const clip = CLIPS[a.clip];
      ok(clip && isPair(clip), `${a.clip} is a pair`);
      eq(clip.duration, a.duration, `${a.clip} duration`);
      eq(clip.hits.length, a.hits.length, `${a.clip} hit count`);
      a.hits.forEach((t, i) => near(clip.hits[i], t / a.duration, 1e-9, `${a.clip} hit ${i}`));
      ok(a.hits.every((t, i) => t > 0 && t < a.duration && (i === 0 || t > a.hits[i - 1])), `${a.clip} hits ascending in the clip`);
      ok(clip.attacker && clip.victim && clip.offset.length === 3, `${a.clip} has both rigs and an offset`);
    }
  }
});

test('the polearm light sweep hits five pawns around her with one swing, each once', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const ids = [];
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    ids.push(pawn(w, v(2.0 * Math.sin(a), 0, 2.0 * Math.cos(a))).id);
  }
  ok(startMove(w, 'L3', 'polearm'), 'L3 starts');
  const ev = run(w, totalTime(polearm.moves.L3) + 0.1);
  for (const id of ids) eq(hitsOf(ev, id), 1, `pawn ${id} hits`);
});

test('the polearm H2 spin reaches a pawn behind her, and L1 does not', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const back = pawn(w, v(0, 0, 2.0));
  ok(startMove(w, 'H2', 'polearm'), 'H2 starts');
  eq(hitsOf(run(w, totalTime(polearm.moves.H2) + 0.1), back.id), polearm.moves.H2.hits, 'H2 hits behind (its hits count)');
  const w2 = createWorld({ seed: 1, scenario: 'empty' });
  pawn(w2, v(0, 0, -1.5));
  const back2 = pawn(w2, v(0, 0, 2.0));
  ok(startMove(w2, 'L1', 'polearm'), 'L1 starts');
  eq(hitsOf(run(w2, totalTime(polearm.moves.L1) + 0.1), back2.id), 0, 'L1 misses behind');
});

test('each dual knife move hits its target as many times as its hits field says', () => {
  for (const k of KEYS.dualKnife) {
    const w = createWorld({ seed: 1, scenario: 'empty' });
    const e = pawn(w, v(0, 0, -1.0));
    ok(startMove(w, k, 'dualKnife'), `${k} starts`);
    const d = dualKnife.moves[k];
    const got = hitsOf(run(w, totalTime(d) + 0.1), e.id);
    eq(got, d.hits || 1, `${k} hits`);
  }
});

test('the polearm and dual knife light strings play through step, each move starting the next', () => {
  // Press light during the recovery of the move just played, so the press queues the next one in the string.
  for (const weapon of ['polearm', 'dualKnife']) {
    const want = ['L1', 'L2', 'L3', 'L4'];
    const w = createWorld({ seed: 1, scenario: "empty" });
    for (let i = 0; i < 4; i++) pawn(w, v(0.8 * i - 1.2, 0, -1.2 - 0.3 * i));
    w.player.weapon = weapon;
    let presses = 0;
    let last = null;
    const ev = run(w, 4, (i, world) => {
      if (i === 0) return { pressed: { light: true } };
      const a = world.player.attack;
      if (presses < want.length - 1 && a && a.phase === 'recovery' && a.key === want[presses] && last !== a) {
        last = a;
        presses++;
        return { pressed: { light: true } };
      }
      return {};
    });
    eq(JSON.stringify(swingKeys(ev)), JSON.stringify(want), `${weapon} string`);
  }
});

test('the polearm heavy string H1 into H2 plays through step', () => {
  const w = createWorld({ seed: 1, scenario: "empty" });
  w.player.weapon = "polearm";
  let pressed = false;
  let last = null;
  const ev = run(w, 2, (i, world) => {
    if (i === 0) return { pressed: { heavy: true } };
    const a = world.player.attack;
    if (!pressed && a && a.phase === 'recovery' && a.key === 'H1' && last !== a) {
      last = a; pressed = true;
      return { pressed: { heavy: true } };
    }
    return {};
  });
  eq(JSON.stringify(swingKeys(ev)), JSON.stringify(['H1', 'H2']), 'heavy string');
});
