// knives.test.mjs: the dual knife lifts nobody and drops nobody (data/weapons/dualKnife.js, `keeps`). Whoever is in the air
// stays where she hit them, the knives let go after a while, and the launchers still take her up.
import { test, eq, ok, run } from './kit.mjs';
import { createWorld, step, emptyInput, DT } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMove, damageEnemy } from '../sim/combat.js';
import { WEAPONS } from '../data/weapons.js';
import { TUNING } from '../data/tuning.js';
import { v } from '../sim/vec.js';

const KNIFE = Object.keys(WEAPONS.dualKnife.moves);
const AIR_KEYS = ['A1', 'A2', 'A3', 'A4', 'AS'];
const world = (weapon = 'dualKnife') => { const w = createWorld({ seed: 4, scenario: 'empty', weapon }); w.debug.freezeAI = true; return w; };
// A pawn that stays up: 1e6 health, and in the air it falls at 4 m/s the way a launched one does.
const foe = (w, pos, grounded) => {
  const e = spawnEnemy(w, 'pawn', pos);
  e.hp = e.maxHp = 1e6; e.grounded = grounded;
  if (!grounded) { e.state = 'launched'; e.vel = v(0, -4, 0); }
  return e;
};
const tick = (w, o = {}) => { step(w, { ...emptyInput(), ...o }); return w.events.map((x) => ({ ...x })); };
const span = (key) => { const d = WEAPONS.dualKnife.moves[key]; return d.startup + d.active + d.recovery; };
const hitSteps = (steps, id) => steps.map((s, i) => (s.some((x) => x.type === 'hit' && x.enemyId === id) ? i : -1)).filter((i) => i >= 0);
const range = (xs) => Math.max(...xs) - Math.min(...xs);

test('no knife move has a lift, and the start table has no rise', () => {
  for (const k of KNIFE) eq(WEAPONS.dualKnife.moves[k].lift, 0, `${k} lift`);
  eq(WEAPONS.dualKnife.start.rise, undefined, 'start.rise');
});

test('every knife move on a pawn on the floor leaves it on the floor', () => {
  for (const k of KNIFE) {
    const w = world();
    const e = foe(w, v(0, 0, -1.8), true);
    ok(startMove(w, k, 'dualKnife', { heavy: false }), `${k} starts`);
    let maxY = 0, launched = false;
    for (let i = 0; i < Math.round((span(k) + 0.5) / DT); i++) {
      tick(w);
      maxY = Math.max(maxY, e.pos.y);
      if (e.state === 'launched') launched = true;
    }
    ok(maxY < 0.05, `${k}: pawn rose to ${maxY.toFixed(2)} m`);
    ok(!launched, `${k}: pawn was launched`);
  }
});

test('a pawn in the air stays at its height through the knife blows, and she does not drop while she attacks', () => {
  for (const k of AIR_KEYS) {
    const w = world();
    w.player.pos = v(0, 3, 0); w.player.grounded = false;
    const e = foe(w, v(0, 3, -1.2), false);
    ok(startMove(w, k, 'dualKnife', { heavy: false }), `${k} starts`);
    const steps = [], ys = [], hy = [];
    for (let i = 0; i < Math.round((span(k) + 0.5) / DT); i++) {
      if (w.player.attack) hy.push(w.player.pos.y);
      steps.push(tick(w));
      ys.push(e.pos.y);
    }
    const hits = hitSteps(steps, e.id);
    ok(hits.length > 0, `${k} hits the pawn`);
    const first = hits[0], last = hits[hits.length - 1];
    ok(range(ys.slice(first, Math.min(ys.length, last + 31))) < 0.05, `${k}: pawn moved ${range(ys.slice(first, last + 31)).toFixed(3)} m`);
    ok(3 - Math.min(...hy) <= 0.05, `${k}: she dropped ${(3 - Math.min(...hy)).toFixed(3)} m`);
  }
});

test('a ground blow on a pawn hanging in the air stops its fall too', () => {
  const w = world();
  const e = foe(w, v(0, 1.5, -1.2), false);
  ok(startMove(w, 'L1', 'dualKnife', { heavy: false }), 'L1 starts');
  const steps = [], ys = [];
  for (let i = 0; i < Math.round((span('L1') + 0.5) / DT); i++) { steps.push(tick(w)); ys.push(e.pos.y); }
  const hits = hitSteps(steps, e.id);
  ok(hits.length > 0, 'L1 hits the pawn');
  const first = hits[0];
  ok(range(ys.slice(first, first + 31)) < 0.05, `pawn moved ${range(ys.slice(first, first + 31)).toFixed(3)} m after the blow`);
});

test('the knives let go: about 2 s after the last blow the pawn has landed', () => {
  const w = world();
  const e = foe(w, v(0, 3, -1.2), false);
  w.player.pos = v(0, 3, 0); w.player.grounded = false;
  ok(startMove(w, 'A1', 'dualKnife', { heavy: false }), 'A1 starts');
  let last = -1, i = 0;
  for (; i < 60 * 3; i++) {
    const ev = tick(w);
    if (ev.some((x) => x.type === 'hit' && x.enemyId === e.id)) last = i;
    if (last >= 0 && i >= last + 120) break;
  }
  ok(last >= 0, 'A1 hits the pawn');
  ok(e.grounded, `pawn still in the air ${(i - last) / 60} s after the last blow`);
});

test('a string of air presses keeps both of them above 2.5 m the whole time', () => {
  const w = world();
  w.player.pos = v(0, 3, 0); w.player.grounded = false;
  const e = foe(w, v(0, 3, -1.2), false);
  let low = Infinity;
  for (let i = 0; i < 3 * 60; i++) {
    tick(w, i % 14 === 0 ? { pressed: { light: true } } : {});
    low = Math.min(low, w.player.pos.y, e.pos.y);
  }
  ok(low > 2.5, `lowest height ${low.toFixed(2)} m`);
});

test('back and heavy starts RS and takes her up; the pawn stays on the floor', () => {
  const w = world();
  const e = foe(w, v(0, 0, -1.8), true);
  tick(w, { pressed: { heavy: true }, held: { heavy: true }, move: { x: 0, y: -1 } });
  for (let i = 0; i < 90 && w.player.attack?.key !== 'RS'; i++) tick(w, { held: { heavy: true } });
  eq(w.player.attack?.key, 'RS', 'RS starts');
  let top = 0, pawnTop = 0;
  for (let i = 0; i < 60; i++) { tick(w, { held: { heavy: true } }); top = Math.max(top, w.player.pos.y); pawnTop = Math.max(pawnTop, e.pos.y); }
  ok(top > 1.5, `she rose to ${top.toFixed(2)} m`);
  ok(pawnTop < 0.05, `pawn rose to ${pawnTop.toFixed(2)} m`);
});

test('H H H is Elevator: it takes her up, and the pawn stays on the floor', () => {
  const w = world();
  const e = foe(w, v(0, 0, -1.8), true);
  const ev = [];
  let top = 0, pawnTop = 0;
  for (let i = 0; i < 2 * 60; i++) {
    const press = [0, 20, 40].includes(i);
    ev.push(...tick(w, press ? { pressed: { heavy: true } } : {}));
    top = Math.max(top, w.player.pos.y); pawnTop = Math.max(pawnTop, e.pos.y);
  }
  ok(ev.some((x) => x.type === 'combo' && x.id === 'dualKnife-elevator'), 'the Elevator combo plays');
  ok(top > 1.5, `she rose to ${top.toFixed(2)} m`);
  ok(pawnTop < 0.05, `pawn rose to ${pawnTop.toFixed(2)} m`);
});

test('another weapon still juggles: a whip lash in the air sets the pawn to the normal share of gravity', () => {
  const w = world('whip');
  w.player.pos = v(0, 3, 0); w.player.grounded = false;
  const e = foe(w, v(0, 3, -1.2), false);
  ok(startMove(w, 'A1', 'whip', { heavy: false }), 'whip A1 starts');
  let hit = false;
  for (let i = 0; i < 60; i++) { if (tick(w).some((x) => x.type === 'hit' && x.enemyId === e.id)) hit = true; }
  ok(hit, 'whip A1 hits the pawn');
  eq(e.floatPull, TUNING.air.floatGravity, 'floatPull');
});

test("another weapon's push lifts a pawn the knives held as high as one they never touched", () => {
  // The knives hold it for the next blow only. A polearm push ends the hold: the pawn rises as it would on its own.
  const rise = (touched) => {
    const w = world();
    w.player.pos = v(0, 3, 0); w.player.grounded = false;
    const e = foe(w, v(0, 3, -1.2), false);
    if (touched) {
      ok(startMove(w, 'A1', 'dualKnife', { heavy: false }), 'A1 starts');
      let hit = -1;
      for (let i = 0; i < 120 && hit < 0; i++) if (tick(w).some((x) => x.type === 'hit' && x.enemyId === e.id)) hit = i;
      ok(hit >= 0, 'A1 hits the pawn');
      for (let i = 0; i < 6; i++) tick(w);   // 0.1 s after the hit
    } else {
      e.vel.y = 0;
    }
    const h0 = e.pos.y;
    damageEnemy(w, e, { amount: 1, kind: 'heavy', weapon: 'polearm', lift: 10, from: w.player.pos });
    let top = h0;
    for (let i = 0; i < 30; i++) { tick(w); top = Math.max(top, e.pos.y); }
    return top - h0;
  };
  const held = rise(true), free = rise(false);
  ok(free > 1, `the untouched pawn rose ${free.toFixed(2)} m`);
  ok(Math.abs(held - free) < 0.1, `held rose ${held.toFixed(2)} m, free ${free.toFixed(2)} m`);
});

test('a pawn held by the knives falls when a blow knocks it out', () => {
  const w = world();
  w.player.pos = v(0, 3, 0); w.player.grounded = false;
  const e = foe(w, v(0, 3, -1.2), false);
  ok(startMove(w, 'A1', 'dualKnife', { heavy: false }), 'A1 starts');
  let hit = -1;
  for (let i = 0; i < 120 && hit < 0; i++) if (tick(w).some((x) => x.type === 'hit' && x.enemyId === e.id)) hit = i;
  ok(hit >= 0, 'A1 hits the pawn');
  const h0 = e.pos.y;
  damageEnemy(w, e, { amount: 1e7, kind: 'light' });
  for (let i = 0; i < 30; i++) tick(w);   // 0.5 s
  ok(h0 - e.pos.y > 1, `pawn fell ${(h0 - e.pos.y).toFixed(2)} m`);
});

test('a flying bishop stays in flight when a knife cuts it', () => {
  const w = createWorld({ seed: 4, scenario: 'empty', weapon: 'dualKnife' });
  w.debug.god = true;
  const b = spawnEnemy(w, 'bishop', v(0, 0, -10));
  b.hp = b.maxHp = 1e6;
  b.ai.flyCd = 0;
  for (let i = 0; i < 60 * 20 && !(b.ai.flying && b.pos.y >= 1.5); i++) tick(w);
  ok(b.ai.flying && b.pos.y >= 1.5, `bishop flying at ${b.pos.y.toFixed(2)} m`);
  w.player.pos = v(b.pos.x + 1.2, b.pos.y, b.pos.z); w.player.grounded = false; w.player.vel = v();
  ok(startMove(w, 'A1', 'dualKnife', { heavy: false, target: b }), 'A1 starts');
  let hit = -1, launched = false;
  for (let i = 0; i < 120; i++) {
    const hitNow = tick(w).some((x) => x.type === 'hit' && x.enemyId === b.id);
    if (hitNow && hit < 0) { hit = i; ok(b.ai.flying, 'still flying right after the hit'); }
    if (hit >= 0 && b.state === 'launched') launched = true;
  }
  ok(hit >= 0, 'A1 hits the bishop');
  ok(!launched, 'the bishop was never launched after the hit');
});
