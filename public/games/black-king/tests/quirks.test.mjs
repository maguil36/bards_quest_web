// quirks.test.mjs: fear by leaders only, quirks and their acts, watching an Abuse, gloat, trip, bow, the rook's stuck,
// lead pawn orders, and the acts' rules (no token, no NaN in a long fight). Spec: fear and quirks.
import { test, eq, ok, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { damageEnemy } from '../sim/combat.js';
import { setState } from '../sim/player.js';
import { antagonize } from '../sim/rage.js';
import { startAbuse } from '../sim/abuse.js';
import { v } from '../sim/vec.js';
import { QUIRKS } from '../data/quirks.js';

const fresh = (seed = 7, god = false) => {
  const w = createWorld({ seed, scenario: 'empty' });
  w.debug.god = god;
  return w;
};
const FEAR = ['scared', 'flee', 'cower', 'regroup', 'rally'];
const ATTACK = ['windup', 'strike', 'recover'];
const scaredOf = (events, e) => events.some((x) => x.type === 'scared' && x.enemyId === e.id);
const countOf = (events, type) => events.filter((x) => x.type === type).length;

// Kills an enemy with a blow (combat.damageEnemy, so noteDeath runs as in play).
function kill(w, e) {
  damageEnemy(w, e, { amount: 1e4, kind: 'light', canKill: true });
}
// A leader of `type` at (x, z), killed at once. Returns it.
function leaderDies(w, type, x, z) {
  const L = spawnEnemy(w, type, v(x, 0, z));
  kill(w, L);
  return L;
}

test('a normal pawn dying, an Abuse and heavy damage never scare anyone', () => {
  // A pawn dies next to two others.
  let w = fresh();
  const dead = spawnEnemy(w, 'pawn', v(0, 0, -6));
  const a = spawnEnemy(w, 'pawn', v(2, 0, -6));
  const b = spawnEnemy(w, 'pawn', v(-2, 0, -6));
  kill(w, dead);
  let ev = run(w, 3);
  ok(!scaredOf(ev, a) && !scaredOf(ev, b), 'a normal death: nobody scared');

  // An Abuse on a broken pawn in reach, with two pawns close by.
  w = fresh();
  const victim = spawnEnemy(w, 'pawn', v(0, 0, -2));
  victim.hp = victim.maxHp * 0.1; victim.broken = true;
  const c = spawnEnemy(w, 'pawn', v(3, 0, -3));
  const d = spawnEnemy(w, 'pawn', v(-3, 0, -3));
  ok(startAbuse(w, victim, { forced: true }), 'the Abuse starts');
  ev = run(w, 4);
  ok(!scaredOf(ev, c) && !scaredOf(ev, d), 'an Abuse: nobody scared');

  // Heavy damage to a pawn with two pawns close by.
  w = fresh();
  const hit = spawnEnemy(w, 'pawn', v(0, 0, -6));
  const e1 = spawnEnemy(w, 'pawn', v(2, 0, -6));
  const e2 = spawnEnemy(w, 'pawn', v(-2, 0, -6));
  damageEnemy(w, hit, { amount: 90, kind: 'heavy', heavy: true, canKill: false });
  ev = run(w, 3);
  ok(!scaredOf(ev, e1) && !scaredOf(ev, e2), 'heavy damage: nobody scared');
});

for (const type of ['rook', 'bishop', 'leadPawn']) {
  test(`the death of a ${type} scares every pawn near it, and they come back and fight`, () => {
    const w = fresh(9, true);
    const pawns = [spawnEnemy(w, 'pawn', v(-2.5, 0, -7)), spawnEnemy(w, 'pawn', v(2.5, 0, -7)), spawnEnemy(w, 'pawn', v(0, 0, -9.5))];
    run(w, 0.3);
    const L = leaderDies(w, type, 0, -7);
    ok(L.state === 'dead', 'the leader is dead');
    const ev = run(w, 0.6);
    for (const p of pawns) ok(scaredOf(ev, p), `pawn ${p.id} scared`);
    const long = run(w, 40);
    const rally = long.find((x) => x.type === 'rally');
    ok(rally, 'the squad rallied');
    ok(long.some((x) => x.type === 'windup' && x.time > rally.time), 'they came back and attacked');
    for (const p of pawns) ok(!FEAR.includes(p.state) || p.state === 'rally', `pawn ${p.id} state ${p.state}`);
  });
}

test('antagonized pawns and leaders are not scared by a leader death', () => {
  const w = fresh();
  const angry = spawnEnemy(w, 'pawn', v(-2.5, 0, -7));
  antagonize(w, angry);
  const lead = spawnEnemy(w, 'leadPawn', v(2.5, 0, -7));
  const seen = new Set();
  leaderDies(w, 'rook', 0, -7.5);
  const ev = run(w, 3, (i) => { seen.add(angry.state); seen.add(lead.state); return {}; });
  ok(!scaredOf(ev, angry), 'the antagonized pawn is not scared');
  ok(!scaredOf(ev, lead), 'the lead pawn is not scared');
  ok(![...seen].some((s) => FEAR.includes(s)), `states seen: ${[...seen].join(',')}`);
});

test('a wave of six pawns has six different quirks; leaders and rooks get their own', () => {
  const w = fresh();
  const pawns = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    pawns.push(spawnEnemy(w, 'pawn', v(Math.cos(a) * 8, 0, Math.sin(a) * 8)));
  }
  const names = new Set(pawns.map((p) => p.quirk));
  eq(names.size, 6, 'six different quirks');
  ok(pawns.every((p) => QUIRKS[p.quirk]), 'each is a known quirk');
  eq(spawnEnemy(w, 'leadPawn', v(0, 0, -20)).quirk, 'royal', 'lead pawn quirk');
  eq(spawnEnemy(w, 'rook', v(0, 0, 20)).quirk, null, 'rook has no quirk');
});

test('an idle act starts, lasts its time, and a hit ends it', () => {
  const w = fresh(3, true);
  const e = spawnEnemy(w, 'pawn', v(0, 0, -8));
  e.quirk = 'showoff'; e.ai.actT = 0; e.cooldown = 5;
  let held = false;
  let ev = run(w, 0.05, () => { if (e.state === 'act' && e.hasToken) held = true; return {}; });
  eq(e.state, 'act', 'acting');
  eq(e.ai.act.name, 'idle', 'an idle act');
  eq(e.ai.act.clip, 'quirk_showoff', 'its clip');
  eq(countOf(ev, 'act'), 1, 'one act event');
  ev = run(w, 1.9);
  ok(e.state !== 'act', `act ended (state ${e.state})`);
  ok(!held, 'an acting pawn never held a token');

  e.ai.actT = 0; e.cooldown = 5;
  run(w, 0.05);
  eq(e.state, 'act', 'acting again');
  damageEnemy(w, e, { amount: 5, kind: 'light', canKill: true });
  eq(e.state, 'flinch', 'a hit flinches it');
  run(w, 0.02);
  eq(e.ai.act, null, 'the act is gone');
});

test('a watching pawn shows its watch while she is in an Abuse, and goes back after it', () => {
  const w = fresh(4, true);
  const a = spawnEnemy(w, 'pawn', v(0, 0, -6));
  const b = spawnEnemy(w, 'pawn', v(2, 0, -6));
  for (const p of [a, b]) { p.quirk = 'showoff'; p.ai.actT = 999; p.cooldown = 9; }
  const victim = spawnEnemy(w, 'pawn', v(0, 0, -2));
  victim.hp = victim.maxHp * 0.1; victim.broken = true;
  ok(startAbuse(w, victim, { forced: true }), 'the Abuse starts');
  const during = [];
  run(w, 8, (i, world) => {
    if (i === 20) during.push(a.state, b.state, a.ai.act && a.ai.act.name, world.player.state);
    return {};
  });
  eq(during[0], 'act', 'a watches');
  eq(during[1], 'act', 'b watches');
  eq(during[2], 'watch', 'the watch act');
  eq(during[3], 'abuse', 'she is in the Abuse');
  ok(a.state !== 'act' && b.state !== 'act', `back to their business after the Abuse: ${a.state}, ${b.state}`);
});

test('a pawn gloats after a hit on her, and a polite pawn bows once before its first attack', () => {
  const w = fresh(5);
  const e = spawnEnemy(w, 'pawn', v(0, 0, -2.4));
  e.quirk = 'showoff'; e.ai.actT = 999;
  e.state = 'advance'; e.hasToken = true;
  const ev = run(w, 3);
  ok(countOf(ev, 'playerHurt') >= 1, 'she was hit');
  ok(ev.some((x) => x.type === 'act' && x.name === 'gloat'), 'it gloated');

  // She looks away, so it has an opening and attacks at once (a faced pawn would wait out its patience).
  const w2 = fresh(6, true);
  w2.player.facing = v(0, 0, 1);
  const p = spawnEnemy(w2, 'pawn', v(0, 0, -3));
  p.quirk = 'polite'; p.ai.actT = 999; p.cooldown = 0;
  const ev2 = run(w2, 4);
  const bows = ev2.filter((x) => x.type === 'act' && x.name === 'bow');
  eq(bows.length, 1, 'one bow');
  const firstAttack = ev2.find((x) => x.type === 'windup' && x.enemyId === p.id);
  ok(firstAttack && firstAttack.time > bows[0].time, 'the bow comes before the first attack');
});

test('a clumsy pawn trips after a swing that hit nothing', () => {
  let trips = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const w = fresh(seed, true);   // god: her hits are immune, so no swing lands
    const e = spawnEnemy(w, 'pawn', v(0, 0, -2.4));
    e.quirk = 'clumsy'; e.ai.actT = 999; e.state = 'advance'; e.hasToken = true;
    const ev = run(w, 3);
    trips += ev.filter((x) => x.type === 'act' && x.name === 'trip').length;
    ok(!ev.some((x) => x.type === 'act' && x.name === 'gloat'), 'no gloat for a swing that missed');
  }
  ok(trips >= 1, `trips over 40 fights: ${trips}`);
});

test('a rook that slams and hits nothing may get stuck for a moment', () => {
  let stuck = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const w = fresh(seed, true);
    w.player.pos = v(0, 20, 0);   // high in the air: the slam cannot reach her, and she is still up when it lands
    const r = spawnEnemy(w, 'rook', v(0, 0, -3));
    r.ai.onlyMove = 'stomp';
    const ev = run(w, 3);
    const hit = ev.find((x) => x.type === 'act' && x.name === 'stuck');
    if (hit) {
      stuck++;
      ok(ev.some((x) => x.type === 'enemySwing' && x.enemyId === r.id && x.time <= hit.time), 'after its stomp');
    }
  }
  ok(stuck >= 1, `stuck acts over 30 rooks: ${stuck}`);
});

// A lead pawn with two pawns free gives an order (the act, then the order event with its name). What the order does is
// in squad-feel.test.mjs.
test('a lead pawn gives an order, with its name, to its free pawns', () => {
  const w = fresh(8, true);
  const lead = spawnEnemy(w, 'leadPawn', v(0, 0, -6));
  const a = spawnEnemy(w, 'pawn', v(2, 0, -6));
  const b = spawnEnemy(w, 'pawn', v(-2, 0, -6));
  lead.ai.orderT = 0; lead.cooldown = 9; lead.ai.actT = 999;
  for (const p of [a, b]) { p.cooldown = 9; p.ai.actT = 999; p.quirk = 'lazy'; }
  const ev = run(w, 3);
  const order = ev.find((x) => x.type === 'order');
  ok(order && order.enemyId === lead.id, 'an order was given');
  ok(['surround', 'rush', 'cover', 'hold'].includes(order.order), `order ${order.order}`);
  ok(ev.some((x) => x.type === 'act' && x.name === 'order'), 'the order act');
});

test('12 enemies for 60 s: no NaN, no acting enemy holds a token, nobody leaves the arena', () => {
  const w = fresh(12, true);
  const kinds = ['pawn', 'pawn', 'pawn', 'pawn', 'shieldPawn', 'shieldPawn', 'rangedPawn', 'rangedPawn', 'leadPawn', 'rook', 'bishop', 'pawn'];
  kinds.forEach((type, i) => {
    const a = (i / kinds.length) * Math.PI * 2;
    spawnEnemy(w, type, v(Math.cos(a) * 12, 0, Math.sin(a) * 12));
  });
  let bad = null, acting = 0;
  run(w, 60, (i, world) => {
    for (const e of world.enemies) {
      if (bad) break;
      const finite = [e.pos.x, e.pos.y, e.pos.z, e.vel.x, e.vel.y, e.vel.z, e.hp].every(Number.isFinite);
      if (!finite) bad = `${e.type} ${e.state} numbers`;
      if (Math.abs(e.pos.x) > 40 || Math.abs(e.pos.z) > 40) bad = `${e.type} left the arena`;
      if (e.state === 'act') { acting++; if (e.hasToken) bad = `${e.type} acting with a token`; }
    }
    return {};
  });
  ok(!bad, bad || '');
  ok(acting > 0, 'some enemies acted');
});
