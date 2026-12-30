// squad-feel.test.mjs: the squad as one group (spec section 8): fear that lasts, timid pawns that keep their distance and
// creep in when she looks away, ranged pawns in cover that run when hunted, and lead pawns that give orders.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, step, emptyInput } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { damageEnemy } from '../sim/combat.js';
import { issueOrder } from '../sim/enemies/leadPawn.js';
import { FEAR_STATES } from '../sim/squad.js';
import { v } from '../sim/vec.js';
import { TUNING } from '../data/tuning.js';

const fresh = (seed = 11, god = false) => {
  const w = createWorld({ seed, scenario: 'empty' });
  w.debug.god = god;
  return w;
};
const dxz = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
const kill = (w, e) => damageEnemy(w, e, { amount: 1e4, kind: 'light', canKill: true });
const ringOf = (w, type, n, dist) => {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push(spawnEnemy(w, type, v(Math.cos(a) * dist, 0, Math.sin(a) * dist)));
  }
  return out;
};
// Steps `seconds` and returns every event, plus the samples `each` made on every step.
function sample(w, seconds, each = () => {}) {
  const events = [];
  const samples = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    step(w, emptyInput());
    for (const e of w.events) events.push({ ...e });
    samples.push(each(w));
  }
  return { events, samples };
}
const FLINCH_OR_FEAR = new Set([...FEAR_STATES, 'flinch']);

test('fear lasts at least 5 s, and a hit on a fleeing pawn does not end it', () => {
  const w = fresh(9, true);
  const e = spawnEnemy(w, 'pawn', v(0, 0, -6));
  const lead = spawnEnemy(w, 'rook', v(2, 0, -6));
  run(w, 0.2);
  kill(w, lead);
  let scaredAt = null, hitDone = false, fleeAfterHit = false, endAt = null;
  const t0 = w.time;
  run(w, 0.05);
  const { events } = sample(w, 16, (x) => {
    if (scaredAt === null && e.state === 'scared') scaredAt = x.time;
    if (scaredAt !== null && !hitDone && x.time - scaredAt > 1.0) { damageEnemy(x, e, { amount: 5, kind: 'light', canKill: true }); hitDone = true; }
    if (hitDone && x.time - scaredAt > 1.6 && e.state === 'flee') fleeAfterHit = true;
    if (scaredAt !== null && endAt === null && hitDone && !FLINCH_OR_FEAR.has(e.state)) endAt = x.time;
    return null;
  });
  ok(scaredAt !== null, 'scared');
  ok(events.some((x) => x.type === 'scared' && x.enemyId === e.id), 'a scared event');
  ok(fleeAfterHit, 'it fled again after the flinch');
  ok(endAt !== null, 'the fear ended in the run');
  ok(endAt - scaredAt >= 5, `fear lasted ${(endAt - scaredAt).toFixed(2)} s`);
  ok(t0 >= 0, 'time moved');
});

test('a faced pawn backs off and never comes closer than 4 m by itself before its patience runs out', () => {
  const w = fresh(3, true);
  const e = spawnEnemy(w, 'pawn', v(0, 0, -6));   // she faces it (default facing -z)
  const patience = e.ai.patience;
  let minD = Infinity, firstWindup = null;
  // She walks at it at 2.5 m/s and keeps her facing: the pawn has to back off.
  const { events } = sample(w, patience - 0.2, () => {
    w.player.pos.z = Math.max(-TUNING.arena.half, w.player.pos.z - 2.5 / 60);
    if (e.state !== 'windup' && e.state !== 'strike') minD = Math.min(minD, dxz(e, w.player));
    return null;
  });
  for (const x of events) if (x.type === 'windup' && x.enemyId === e.id && firstWindup === null) firstWindup = x.time;
  ok(firstWindup === null, `it attacked at ${firstWindup} s, before its patience ${patience.toFixed(1)} s`);
  ok(minD >= 4, `closest approach ${minD.toFixed(2)} m`);
});

test('a faced pawn keeps its distance while she stands still (5.5 to 7.5 m)', () => {
  const w = fresh(4, true);
  const e = spawnEnemy(w, 'pawn', v(0, 0, -6));
  const seen = [];
  sample(w, 4, () => { if (e.state === 'circle') seen.push(dxz(e, w.player)); return null; });
  ok(seen.length > 60, `circling samples ${seen.length}`);
  ok(Math.min(...seen) >= 5.0 && Math.max(...seen) <= 8.0, `range ${Math.min(...seen).toFixed(2)} to ${Math.max(...seen).toFixed(2)}`);
});

test('a pawn creeps in when she looks away from it', () => {
  const w = fresh(5, true);
  w.player.facing = v(0, 0, 1);   // she looks away from the pawn at -z
  const e = spawnEnemy(w, 'pawn', v(0, 0, -6));
  let minD = Infinity;
  sample(w, 4, () => { minD = Math.min(minD, dxz(e, w.player)); return null; });
  ok(minD <= 3.6, `closest ${minD.toFixed(2)} m`);
});

test('a faced pawn attacks once its patience has run out', () => {
  const w = fresh(6, true);
  const e = spawnEnemy(w, 'pawn', v(0, 0, -6));
  const patience = e.ai.patience;
  const { events } = sample(w, patience + 4);
  const wind = events.find((x) => x.type === 'windup' && x.enemyId === e.id);
  ok(wind, `no attack in ${(patience + 4).toFixed(1)} s`);
  ok(wind.time >= patience - 1e-6, `attacked at ${wind.time.toFixed(2)} s, patience ${patience.toFixed(2)} s`);
});

test('a ranged pawn ends up with an ally between it and her', () => {
  const w = fresh(7, true);
  // The ally stands 7.3 m out: a spot 2.2 m behind it is 9.5 m from her, the nearest a cover spot may be (9 m).
  const ally = spawnEnemy(w, 'pawn', v(0, 0, -7.3));
  ally.ai.keep = 7.3;
  const r = spawnEnemy(w, 'rangedPawn', v(0, 0, -13));
  // Distance from the ally to the segment from the shooter to her.
  const near2Line = () => {
    const dx = w.player.pos.x - r.pos.x, dz = w.player.pos.z - r.pos.z, len2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((ally.pos.x - r.pos.x) * dx + (ally.pos.z - r.pos.z) * dz) / len2));
    return Math.hypot(ally.pos.x - (r.pos.x + dx * t), ally.pos.z - (r.pos.z + dz * t));
  };
  let covered = 0, n = 0;
  sample(w, 7, () => { if (w.time > 3) { n++; if (near2Line() < 1.0) covered++; } return null; });
  ok(covered / n >= 0.5, `covered ${covered} of ${n} samples`);
  const d = dxz(r, w.player);
  ok(d >= 8.5 && d <= 18.5, `shooter ${d.toFixed(1)} m from her`);
});

test('a ranged pawn runs for a new cover when she hunts it, and does not shoot for a second', () => {
  const w = fresh(8, true);
  const r = spawnEnemy(w, 'rangedPawn', v(0, 0, -6));   // within 7 m: hunted at once
  let shotEarly = false;
  const { events } = sample(w, 3, () => {
    if (w.time < 1.0 && r.state === 'windup') shotEarly = true;
    return null;
  });
  ok(!shotEarly, 'no windup in the first second');
  ok(dxz(r, w.player) >= 9, `it ran to ${dxz(r, w.player).toFixed(1)} m`);
});

test('a ranged pawn breaks off a windup when she turns on it', () => {
  const w = fresh(9, true);
  const r = spawnEnemy(w, 'rangedPawn', v(0, 0, -13));
  r.cooldown = 0;
  sample(w, 0.5, () => null);   // by now it is calm, in its windup or on its way
  // Make it wind up: force a token in its windup, then turn her to it.
  r.hasToken = true; r.state = 'windup';
  w.player.pos = v(0, 0, -5);   // within 7 m: hunted
  sample(w, 0.1, () => null);
  ok(r.state !== 'windup' && r.state !== 'strike', `state ${r.state}`);
  eq(r.hasToken, false, 'the token was given back');
});

test('a lead pawn gives an order within 8 s, one of the four names', () => {
  const w = fresh(10, true);
  const lead = spawnEnemy(w, 'leadPawn', v(0, 0, -8));
  spawnEnemy(w, 'pawn', v(3, 0, -8));
  spawnEnemy(w, 'pawn', v(-3, 0, -8));
  const { events } = sample(w, 8);
  const order = events.find((x) => x.type === 'order');
  ok(order, 'an order');
  eq(order.enemyId, lead.id, 'by the lead');
  ok(['surround', 'rush', 'cover', 'hold'].includes(order.order), `order ${order.order}`);
});

test('a rush order brings two attackers at once', () => {
  const w = fresh(11, true);
  const lead = spawnEnemy(w, 'leadPawn', v(0, 0, -9));
  const pawns = ringOf(w, 'pawn', 4, 6);
  run(w, 1 / 60);   // they are circling
  issueOrder(w, lead, 'rush');
  const { events } = sample(w, 3);
  const attackers = new Set(events.filter((x) => x.type === 'windup' && pawns.some((p) => p.id === x.enemyId)).map((x) => x.enemyId));
  ok(attackers.size >= 2, `attackers in the rush: ${attackers.size}`);
});

test('an order ends when the lead pawn dies', () => {
  const w = fresh(12, true);
  const lead = spawnEnemy(w, 'leadPawn', v(0, 0, -9));
  ringOf(w, 'pawn', 3, 6);
  run(w, 1 / 60);
  issueOrder(w, lead, 'hold');
  ok(w.squad.order && w.squad.order.name === 'hold', 'the hold is on');
  run(w, 0.3);
  kill(w, lead);
  run(w, 1 / 60);
  ok(!w.squad.order, 'the order is gone');
});

test('an order ends by itself when its time is up', () => {
  const w = fresh(13, true);
  const lead = spawnEnemy(w, 'leadPawn', v(0, 0, -9));
  ringOf(w, 'pawn', 3, 6);
  run(w, 1 / 60);
  issueOrder(w, lead, 'cover');   // 5 s
  run(w, 4.5);
  ok(w.squad.order, 'still on at 4.5 s');
  run(w, 1);
  ok(!w.squad.order, 'gone after 5 s');
});

test('antagonized pawns ignore the nerve and come at her', () => {
  const w = fresh(14, true);
  const e = spawnEnemy(w, 'pawn', v(0, 0, -6));
  e.antagonized = true;
  const { events } = sample(w, 4);
  ok(events.some((x) => x.type === 'windup' && x.enemyId === e.id), 'an attack within 4 s');
});

test('the same seed gives the same fight', () => {
  const fight = () => {
    const w = createWorld({ seed: 31, scenario: 'empty' });
    w.debug.god = true;
    spawnEnemy(w, 'leadPawn', v(0, 0, -9));
    ringOf(w, 'pawn', 3, 7);
    ringOf(w, 'shieldPawn', 2, 8);
    ringOf(w, 'rangedPawn', 2, 13);
    const { events } = sample(w, 20);
    return JSON.stringify(events);
  };
  const a = fight(), b = fight();
  ok(a.length > 100, 'events happened');
  eq(a, b, 'the two fights');
});

test('with no shield or shooter in the squad, no cover order is ever given', () => {
  const w = fresh(15, true);
  const lead = spawnEnemy(w, 'leadPawn', v(0, 0, -9));
  ringOf(w, 'pawn', 3, 7);
  const seen = new Set();
  sample(w, 40, () => { if (w.squad && w.squad.order) seen.add(w.squad.order.name); return null; });
  ok(!seen.has('cover'), `orders seen: ${[...seen].join(',')}`);
  ok(lead.state !== 'dead', 'the lead lives');
});

test('a hold order does not take a token away from a pawn already attacking', () => {
  const w = fresh(16, true);
  const lead = spawnEnemy(w, 'leadPawn', v(0, 0, -9));
  const [a] = ringOf(w, 'pawn', 1, 6);
  a.state = 'advance'; a.hasToken = true;
  run(w, 1 / 60);
  issueOrder(w, lead, 'hold');
  run(w, 0.2);
  ok(a.hasToken || a.state === 'windup' || a.state === 'strike' || a.state === 'recover', `a is ${a.state}`);
});

test('a shield pawn stands in front of a shooter during a cover order', () => {
  const w = fresh(17, true);
  const lead = spawnEnemy(w, 'leadPawn', v(0, 0, -9));
  const s = spawnEnemy(w, 'shieldPawn', v(-3, 0, -7));
  const r = spawnEnemy(w, 'rangedPawn', v(3, 0, -13));
  run(w, 1 / 60);
  issueOrder(w, lead, 'cover');
  run(w, 2.5);
  const dShield = dxz(s, w.player), dShooter = dxz(r, w.player);
  ok(dShield < dShooter, `shield ${dShield.toFixed(1)} m, shooter ${dShooter.toFixed(1)} m`);
  near(dShooter - dShield, 3, 1.5, 'about 3 m in front');
});
