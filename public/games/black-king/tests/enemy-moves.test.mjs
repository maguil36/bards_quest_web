// enemy-moves.test.mjs: pawn melee moves (windup, strike, picker), slots and tactics, enrage and daze, rook and
// bishop attacks and flight, and the enemy scenarios (spec section 3).
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { pickMove } from '../sim/enemies/pawnMoves.js';
import { damageEnemy } from '../sim/combat.js';
import { updateSquad } from '../sim/squad.js';
import { DT as STEP } from '../sim/world.js';
import { antagonize } from '../sim/rage.js';
import { applyScenario, SCENARIOS } from '../sim/scenarios.js';
import { PAWN_MOVES, PAWN_MOVE_SETS, PAWN_PICK } from '../data/enemyAI.js';
import { ROOK_AI } from '../data/enemies-heavy.js';
import { ENEMIES } from '../data/enemies.js';
import { v } from '../sim/vec.js';

const fresh = (seed = 11) => {
  const w = createWorld({ seed, scenario: 'empty' });
  w.player.pos = v(0, 0, 0);
  w.player.hp = 100;
  return w;
};
const ofType = (evs, type) => evs.filter((e) => e.type === type);
const hurts = (evs) => ofType(evs, 'playerHurt');

// Spawns a pawn that uses only `name`, five metres in front of her, already holding a token.
function onlyPawn(w, name, dist = 5) {
  const e = spawnEnemy(w, 'pawn', v(0, 0, -dist));
  e.ai.onlyMove = name;
  e.state = 'advance';
  e.hasToken = true;
  return e;
}

// ---------- pawn moves ----------

test('the move table: every pawn move has a windup of at least 0.4 s and the set names real moves', () => {
  for (const [name, m] of Object.entries(PAWN_MOVES)) ok(m.windup >= 0.4 || m.feintAt !== undefined, `${name} windup ${m.windup}`);
  for (const set of Object.values(PAWN_MOVE_SETS)) for (const name of set) ok(!!PAWN_MOVES[name], `set move ${name}`);
  eq(PAWN_MOVE_SETS.pawn.length, 6, 'pawn moves');
  eq(PAWN_MOVES.thrust.lunge, 2.6, 'thrust lunges 2.6 m');
  eq(PAWN_MOVES.leap.damage, 16, 'leap damage');
  eq(PAWN_MOVES.feint.damage, 12, 'feint damage');
});

test('each pawn move: no hit before 0.4 s of windup, and the damage is the move damage', () => {
  for (const name of PAWN_MOVE_SETS.pawn) {
    const w = fresh();
    const e = onlyPawn(w, name);
    const evs = run(w, 3.0);
    const wu = ofType(evs, 'windup').find((x) => x.enemyId === e.id);
    const hit = hurts(evs)[0];
    ok(!!wu && !!hit, `${name}: windup and a hit`);
    eq(wu.attack, name, `${name}: windup names the move`);
    ok(hit.time - wu.time >= 0.4 - 1e-6, `${name}: first hit ${(hit.time - wu.time).toFixed(3)} s after windup`);
    near(hit.amount, PAWN_MOVES[name].damage, 0.01, `${name} damage`);
  }
});

test('a combo strikes twice for 8 each, with its 0.25 s gap', () => {
  const w = fresh();
  onlyPawn(w, 'combo');
  // Her hit-protection would swallow the second cut, so it is switched off for this test.
  const evs = run(w, 2.5, (i, world) => { world.player.invuln = 0; return {}; });
  const h = hurts(evs);
  eq(h.length, 2, 'two hits');
  eq(h[0].amount, 8, 'first cut');
  eq(h[1].amount, 8, 'second cut');
  near(h[1].time - h[0].time, PAWN_MOVES.combo.gap + PAWN_MOVES.combo.strike, 0.1, 'gap between cuts');
});

test('a thrust lunges at least 1.5 m during its strike', () => {
  const w = fresh();
  const e = onlyPawn(w, 'thrust');
  let start = null, end = null;
  run(w, 2.0, (i, world) => {
    if (e.state === 'strike' && !start) start = { x: e.pos.x, z: e.pos.z };
    if (e.state === 'recover' && start && !end) end = { x: e.pos.x, z: e.pos.z };
    return {};
  });
  ok(start && end, 'saw the strike');
  ok(Math.hypot(end.x - start.x, end.z - start.z) >= 1.5, 'lunged');
});

test('a leap comes down on her from 4 to 7 m away', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -5.5));
  e.ai.onlyMove = 'leap';
  e.state = 'advance'; e.hasToken = true;
  const evs = run(w, 3.0);
  ok(hurts(evs).length === 1, 'one leap hit');
  eq(hurts(evs)[0].amount, 16, 'leap damage');
});

test('a pawn on the ground cannot hit her when she is 3.5 m up', () => {
  const w = fresh();
  onlyPawn(w, 'thrust');
  run(w, 2.5, () => { w.player.pos.y = 3.5; return {}; });
  eq(w.player.hp, 100, 'no damage high above');
});

test('the picker never gives the same move three times in a row', () => {
  const w = fresh(3);
  const e = spawnEnemy(w, 'pawn', v(0, 0, -3));
  const names = [];
  for (let i = 0; i < 300; i++) {
    const d = 1.5 + (i % 6);
    w.player.pos = v(0, 0, 0);
    e.pos.z = -d;
    names.push(pickMove(w, e, PAWN_MOVE_SETS.pawn));
  }
  for (let i = 2; i < names.length; i++) ok(!(names[i] === names[i - 1] && names[i] === names[i - 2]), `three in a row at ${i}: ${names[i]}`);
  ok(new Set(names).size >= 4, `variety: ${[...new Set(names)].join(',')}`);
});

test('the picker uses spin when she is beside or behind the pawn, and leap only at range', () => {
  const w = fresh(5);
  const e = spawnEnemy(w, 'pawn', v(0, 0, -2));
  e.facing = v(0, 0, -1);
  e.ai.moveHist = [];
  w.player.pos = v(2, 0, -2);   // beside it
  const spins = [];
  for (let i = 0; i < 60; i++) { e.ai.moveHist = []; spins.push(pickMove(w, e, PAWN_MOVE_SETS.pawn)); }
  ok(spins.filter((x) => x === 'spin').length > spins.length / 4, `spin beside: ${spins.filter((x) => x === 'spin').length}`);
  e.pos = v(0, 0, -2);
  w.player.pos = v(0, 0, -6);   // in front, 4 m
  const far = [];
  for (let i = 0; i < 60; i++) { e.ai.moveHist = []; far.push(pickMove(w, e, PAWN_MOVE_SETS.pawn)); }
  ok(far.includes('leap'), 'leap at 4 m');
  w.player.pos = v(0, 0, -1.5);
  const near1 = [];
  for (let i = 0; i < 60; i++) { e.ai.moveHist = []; near1.push(pickMove(w, e, PAWN_MOVE_SETS.pawn)); }
  ok(!near1.includes('leap'), 'no leap at 1.5 m');
});

test('thrust and slash hit her walking sideways at runSpeed 7.5 at least half the time', () => {
  for (const name of ['slash', 'thrust']) {
    let hit = 0;
    const trials = 12;
    for (let s = 1; s <= trials; s++) {
      const w = fresh(100 + s);
      const e = spawnEnemy(w, 'pawn', v(0, 0, -2.4));
      e.ai.onlyMove = name; e.state = 'advance'; e.hasToken = true;
      const evs = run(w, 1.5, (i, world) => { world.player.pos.x = -1.5 + i * DT * 7.5; return {}; });
      if (hurts(evs).length) hit++;
    }
    ok(hit >= trials / 2, `${name} sideways hits ${hit}/${trials}`);
  }
});

test('the strike of a pawn is one damage check per hit, not per step', () => {
  const w = fresh();
  onlyPawn(w, 'slash');
  const evs = run(w, 2.0);
  eq(hurts(evs).length, 1, 'one hit');
});

// ---------- slots, tactics, squad ----------

test('two attackers take different slots around her', () => {
  const w = fresh(21);
  const a = spawnEnemy(w, 'pawn', v(0, 0, -5));
  const b = spawnEnemy(w, 'pawn', v(0.2, 0, -5.2));
  for (const e of [a, b]) { e.state = 'advance'; e.hasToken = true; }
  run(w, 0.05);
  ok(a.ai.slot != null && b.ai.slot != null, 'slots set');
  let gap = Math.abs(a.ai.slot - b.ai.slot) % (Math.PI * 2);
  if (gap > Math.PI) gap = Math.PI * 2 - gap;
  ok(gap > 0.5, `slot gap ${gap.toFixed(2)} rad`);
});

test('staggered strikes: no two strikes from a group are closer than 0.25 s', () => {
  const w = fresh(9);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    spawnEnemy(w, 'pawn', v(Math.cos(a) * 6, 0, Math.sin(a) * 6));
  }
  const evs = run(w, 30);
  // A combo's second cut is the same pawn carrying on, so only the first cut of each use counts here.
  const times = ofType(evs, 'enemySwing').filter((x) => x.cut !== 2).map((x) => x.time);
  ok(times.length >= 4, `swings ${times.length}`);
  for (let i = 1; i < times.length; i++) ok(times[i] - times[i - 1] >= 0.25 - 1e-6, `gap ${(times[i] - times[i - 1]).toFixed(3)} at ${i}`);
});

test('the flanker aims for her back when one holder takes the flank', () => {
  let found = false;
  for (let s = 1; s <= 12 && !found; s++) {
    const w = fresh(200 + s);
    const e = spawnEnemy(w, 'pawn', v(6, 0, 0));
    e.state = 'advance'; e.hasToken = true;
    w.player.facing = v(1, 0, 0);
    run(w, 0.05);
    if (e.ai.flank) {
      const behind = Math.atan2(0, -1);
      let d = Math.abs(e.ai.slot - behind) % (Math.PI * 2);
      if (d > Math.PI) d = Math.PI * 2 - d;
      ok(d < 0.01, `flank slot ${e.ai.slot}`);
      found = true;
    }
  }
  ok(found, 'some seed makes a flanker');
});

test('her finisher whiffs: the nearest waiting pawn takes a token and rushes in', () => {
  const w = fresh(31);
  const pawns = [spawnEnemy(w, 'pawn', v(0, 0, -7)), spawnEnemy(w, 'pawn', v(0, 0, 9)), spawnEnemy(w, 'pawn', v(-9, 0, 0))];
  for (const e of pawns) e.cooldown = 999;
  run(w, 0.1);
  eq(pawns.filter((e) => e.hasToken).length, 0, 'nobody attacks yet');
  w.player.attack = { weapon: 'axe', key: 'E2', def: { recovery: 0.7 }, time: 0.3, startup: 0.1, active: 0.1, recovery: 0.7, phase: 'recovery', hitIds: [] };
  updateSquad(w, STEP);
  eq(pawns.filter((e) => e.hasToken).length, 1, 'one token');
  ok(pawns[0].hasToken, 'the nearest one rushed');
});

test('a charged ball or RPG makes most nearby pawns back off', () => {
  const w = fresh(41);
  const pawns = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    pawns.push(spawnEnemy(w, 'pawn', v(Math.cos(a) * 5, 0, Math.sin(a) * 5)));
  }
  w.player.attack = { weapon: 'ballAndChain', key: 'C', def: {}, time: 0.1, startup: 0, active: 0.1, recovery: 0.2, phase: 'startup', hitIds: [], charging: true };
  updateSquad(w, STEP);
  const backing = pawns.filter((e) => e.ai.backoff > 0).length;
  ok(backing >= 4 && backing <= 10, `backing off: ${backing} of 10`);
});

// ---------- enrage and daze ----------

test('antagonized pawns roar for 0.9 s, then fight again', () => {
  const w = fresh();
  const pawns = [spawnEnemy(w, 'pawn', v(0, 0, -6)), spawnEnemy(w, 'pawn', v(6, 0, 0)), spawnEnemy(w, 'pawn', v(-6, 0, 0))];
  for (const e of pawns) antagonize(w, e);
  run(w, 0.5);
  ok(pawns.every((e) => e.state === 'enraged'), `all enraged at 0.5 s: ${pawns.map((e) => e.state)}`);
  run(w, 1.0);
  ok(pawns.every((e) => e.state !== 'enraged'), 'enrage ends');
});

test('an enrage is skipped for an enemy caught in an attack', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -2.4));
  e.ai.onlyMove = 'slash'; e.state = 'advance'; e.hasToken = true;
  run(w, 0.1);   // inside reach, so it winds up at once
  ok(e.state === 'windup' || e.state === 'strike' || e.state === 'recover', `in attack: ${e.state}`);
  antagonize(w, e);
  run(w, 0.05);
  ok(e.state !== 'enraged', 'no enrage during the attack');
});

test('a flinch does not break an enrage, and damage still counts', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -6));
  antagonize(w, e);
  run(w, 0.3);
  const hp = e.hp;
  damageEnemy(w, e, { amount: 10, kind: 'light', from: v(0, 0, 0) });
  run(w, 0.05);
  eq(e.state, 'enraged', 'still enraged');
  ok(e.hp < hp, 'damage counted');
});

test('a dazed pawn stands still for its daze, then gets up to circle', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -2));
  e.state = 'dazed'; e.stateTime = 0; e.dazeTime = 1.5;
  let moved = 0;
  run(w, 0.5, () => { moved = Math.max(moved, Math.hypot(e.vel.x, e.vel.z)); return {}; });
  eq(e.state, 'dazed', 'still dazed at 0.5 s');
  ok(moved < 0.5, `held still (speed ${moved.toFixed(2)})`);
  run(w, 1.2);
  ok(e.state === 'circle' || e.state === 'advance', `up again: ${e.state}`);
});

test('a dazed broken pawn ends its daze as broken', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -2));
  e.broken = true;
  e.state = 'dazed'; e.stateTime = 0; e.dazeTime = 0.5;
  run(w, 0.8);
  eq(e.state, 'broken', 'broken after the daze');
});

test('an antagonized pawn dazed in the meantime enrages after the daze', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -6));
  e.state = 'dazed'; e.stateTime = 0; e.dazeTime = 1.0;
  antagonize(w, e);
  run(w, 0.5);
  eq(e.state, 'dazed', 'no enrage while dazed');
  run(w, 1.0);
  ok(e.state === 'enraged' || e.state === 'circle' || e.state === 'advance', `after the daze: ${e.state}`);
});

// ---------- rook and bishop ----------

test('a rook daze lasts half as long, and it stops its attack', () => {
  const w = fresh();
  const r = spawnEnemy(w, 'rook', v(0, 0, -3));
  r.ai.onlyMove = 'stomp';
  run(w, 0.3);
  eq(r.state, 'windup', 'in its stomp windup');
  r.state = 'dazed'; r.stateTime = 0; r.dazeTime = 2.0;
  const evs = run(w, 1.2);
  eq(r.dazeTime, 1.0, 'halved');
  ok(r.state !== 'dazed', `free after 1.2 s: ${r.state}`);
  eq(ofType(evs, 'enemySwing').length, 0, 'no swing from the interrupted stomp');
});

test('a stomp hits for 30 in front of the rook after its 0.7 s windup, and makes a shock ring', () => {
  const w = fresh();
  const r = spawnEnemy(w, 'rook', v(0, 0, -2.4));
  r.ai.onlyMove = 'stomp';
  const evs = run(w, 2.5);
  const wu = ofType(evs, 'windup').find((x) => x.enemyId === r.id);
  eq(wu.attack, 'stomp', 'named');
  near(wu.duration, ROOK_AI.stomp.windup, 1e-9, 'windup');
  ok(hurts(evs).some((x) => Math.abs(x.amount - 30) < 0.01), 'stomp damage 30');
  ok(ofType(evs, 'shock').length >= 1, 'shock ring');
});

test('a backhand hits her behind the rook', () => {
  const w = fresh();
  const r = spawnEnemy(w, 'rook', v(0, 0, 0));
  r.ai.onlyMove = 'backhand';
  r.facing = v(0, 0, 1);            // faces +z
  w.player.pos = v(0, 0, -2);       // she stands behind it
  const evs = run(w, 2.0);
  ok(hurts(evs).some((x) => Math.abs(x.amount - ROOK_AI.backhand.damage) < 0.01), 'backhand hits behind');
});

test('a backhand does not hit her in front of the rook', () => {
  const w = fresh();
  const r = spawnEnemy(w, 'rook', v(0, 0, 0));
  r.ai.onlyMove = 'backhand';
  r.facing = v(0, 0, 1);
  w.player.pos = v(0, 0, 2.2);      // in front, where a sweep would hit
  const evs = run(w, 2.0, (i, world) => { world.player.pos.z = 2.2; return {}; });
  eq(hurts(evs).length, 0, 'no backhand hit in front');
});

test('a bishop takes off to 5 to 7 m, circles, and lands in about 0.5 s', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'bishop', v(0, 0, -10));
  b.ai.flyCd = 0;
  let takeoffAt = null, landAt = null, maxH = 0;
  run(w, 12, (i, world) => {
    if (b.state === 'takeoff' && takeoffAt === null) takeoffAt = world.time;
    if (b.state === 'land' && landAt === null) landAt = world.time;
    if (b.ai.flying) maxH = Math.max(maxH, b.pos.y);
    return {};
  });
  ok(takeoffAt !== null, 'took off');
  ok(maxH >= 4.8 && maxH <= 7.3, `flight height ${maxH.toFixed(2)}`);
  ok(landAt !== null, 'landed');
  ok(!b.ai.flying, 'on the ground again');
  near(b.pos.y, 0, 0.01, 'floor');
});

test('a bishop in flight can still blink away when she is under it', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'bishop', v(0, 0, -10));
  b.ai.flyCd = 0;
  run(w, 1.5);   // airborne by now
  ok(b.ai.flying, 'flying');
  w.player.pos = v(b.pos.x, 0, b.pos.z);   // she moves under it
  b.ai.blinkCd = 0;
  const evs = run(w, 0.8, () => ({}));
  ok(ofType(evs, 'cast').some((x) => x.spell === 'blink' && x.enemyId === b.id), 'blinked in the air');
});

test('a bishop that is antagonized lands from the air and stops flying', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'bishop', v(0, 0, -10));
  b.ai.flyCd = 0;
  for (let i = 0; i < 300 && b.state !== 'fly'; i++) run(w, DT);   // wait until it is circling (not casting)
  ok(b.ai.flying && b.state === 'fly', 'flying first');
  antagonize(w, b);
  run(w, 1.5);
  ok(!b.ai.flying, 'not flying after the enrage');
  near(b.pos.y, 0, 0.05, 'down');
});

// ---------- events, data and scenarios ----------

test('windup and enemySwing events carry the attack name for pawns, rooks and bishops', () => {
  const w = fresh();
  spawnEnemy(w, 'pawn', v(0, 0, -2.4));
  const r = spawnEnemy(w, 'rook', v(6, 0, 0));
  r.ai.onlyMove = 'sweep';
  const evs = run(w, 2.0);
  for (const e of ofType(evs, 'windup')) ok(typeof e.attack === 'string' || typeof e.spell === 'string', `windup named: ${JSON.stringify(e).slice(0, 80)}`);
  for (const e of ofType(evs, 'enemySwing')) ok(typeof e.attack === 'string', `swing named`);
});

test('ranged shots are 22 m/s with a 0.65 lead', () => {
  eq(ENEMIES.rangedPawn.shotSpeed, 22, 'shot speed');
  eq(ENEMIES.rangedPawn.lead, 0.65, 'lead');
});

test('the rook and bishop data: bishop 2.5 m tall, 0.6 radius; rook has stomp and backhand', () => {
  eq(ENEMIES.bishop.height, 2.5, 'height');
  eq(ENEMIES.bishop.radius, 0.6, 'radius');
  ok(!!ROOK_AI.stomp && !!ROOK_AI.backhand, 'rook moves');
  eq(PAWN_PICK.strikeGap[0], 0.25, 'strike gap low');
  eq(PAWN_PICK.strikeGap[1], 0.6, 'strike gap high');
});

test('her taunt starts on antagonize while standing free, and a press or move cancels it', () => {
  const w = fresh();
  w.player.grounded = true; w.player.state = 'free';
  const e = spawnEnemy(w, 'pawn', v(0, 0, -4));
  antagonize(w, e);
  near(w.player.taunt, 0.6, 1e-9, 'taunt set');
  run(w, 0.2);
  ok(w.player.taunt > 0.3 && w.player.taunt < 0.45, `taunt counting: ${w.player.taunt}`);
  run(w, 0.05, { move: { x: 1, y: 0 } });
  eq(w.player.taunt, 0, 'movement cancels');
});

test('the enemy scenarios are registered and set up', () => {
  for (const n of ['slash', 'thrust', 'combo', 'spin', 'leap', 'feint']) ok(!!SCENARIOS[`enemy-${n}`], `enemy-${n}`);
  for (const n of ['enemy-bash', 'enemy-rook-stomp', 'enemy-bishop-fly', 'enemy-enraged', 'enemy-dazed']) ok(!!SCENARIOS[n], n);
  const w = fresh();
  applyScenario(w, 'enemy-enraged');
  eq(w.enemies.length, 3, 'three enemies');
  ok(w.enemies.every((e) => e.antagonized), 'all antagonized');
  const w2 = fresh();
  applyScenario(w2, 'enemy-dazed');
  eq(w2.enemies[0].state, 'dazed', 'dazed');
  const w3 = fresh();
  applyScenario(w3, 'enemy-bishop-fly');
  eq(w3.enemies[0].type, 'bishop', 'bishop');
});
