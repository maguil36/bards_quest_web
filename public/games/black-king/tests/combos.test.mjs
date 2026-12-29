// combos.test.mjs: every named combo in data/combos.js is played through step(), plus the rules of the rework that
// the combo list cannot show (polearm crowds, charges, the bow tap, light swing rhythm).
import { test, eq, ok, run, inStance } from './kit.mjs';
import { createWorld, step, emptyInput, DT } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMove, hurtPlayer } from '../sim/combat.js';
import { axeNear } from '../sim/throwAxe.js';
import { v } from '../sim/vec.js';
import { COMBOS } from '../data/combos.js';
import { WEAPONS } from '../data/weapons.js';

const swings = (ev) => ev.filter((e) => e.type === 'swing');
const sec = (s) => Math.round(s / DT);

// A tough dummy 1.8 m in front of her, frozen. Re-placed at the start of every token so knock-backs do not lose it.
function dummy(w) {
  w.debug.freezeAI = true;
  const e = spawnEnemy(w, 'pawn', v(0, 0, -1.8));
  e.hp = e.maxHp = 1e6;
  return e;
}
function placeDummy(w, e) {
  const p = w.player;
  const f = p.facing;
  if (e.state === 'towed' || e.state === 'launched') return;   // on the whip, or thrown by it
  e.pos = v(p.pos.x + f.x * 1.8, 0, p.pos.z + f.z * 1.8);
  e.vel = v();
  e.grounded = true;
  if (e.state === 'dead') e.state = 'idle';
}

// A rook's blow parried on the stance: the parry opens her counter (p.riposte), which the next press plays.
function parryRook(w) {
  const p = w.player, f = p.facing;
  const rook = spawnEnemy(w, 'rook', v(p.pos.x + f.x * 1.8, 0, p.pos.z + f.z * 1.8));
  inStance(w, 1);
  eq(hurtPlayer(w, { amount: 10, from: rook.pos, sourceId: rook.id }), 'parried', 'parried');
}

// Plays combo inputs (data/combos.js) through step(). Returns every event.
// L/H: press, then wait for its swing (a chained press swings when its chain opens). ~: wait for the 'beat' event.
// (L)/(H): hold until the charge is ready, then let go; (L)!: until it is full; (L)+: until it glints a second time.
// vH, v(L): with back. ^: in the air, 0: in zero gravity (set before the first token). F: the Abuse button, once the axe can be taken.
// ^^ (^J: jump): heavy held until she goes up with the one she launched. >>: sprinting. >L: with the stick pushed.
function play(w, e, tokens) {
  const events = [];
  const tick = (input = {}) => {
    placeDummy(w, e);
    step(w, { ...emptyInput(), ...input, pressed: input.pressed || {}, held: { ...input.held, jump: !!w.player.drifting || !!input.held?.jump } });
    for (const ev of w.events) events.push({ ...ev });
  };
  const swingCount = () => events.filter((x) => x.type === 'swing').length;
  const until = (pred, max) => { for (let i = 0; i < max && !pred(); i++) tick(); return pred(); };
  for (const tok of tokens) {
    if (tok === '^') { w.player.grounded = false; w.player.pos.y = 2; continue; }
    if (tok === '0') { Object.assign(w.player, { grounded: false, drifting: true, jumpWas: true }); w.player.pos.y = 2; continue; }
    if (tok === 'B') { parryRook(w); continue; }
    if (tok === '~') {
      const mark = events.length;
      ok(until(() => events.slice(mark).some((x) => x.type === 'beat'), sec(3)), 'a beat came');
      continue;
    }
    if (tok === '>>') { w.player.rage = 100; for (let i = 0; i < 20; i++) tick({ held: { ninja: true }, move: { x: 0, y: 1 } }); continue; }
    if (tok === '^^' || tok === '^J') {
      const before = swingCount();
      for (let i = 0; i < sec(1) && swingCount() === before; i++) tick({ held: { heavy: tok === '^^', jump: tok === '^J' } });
      eq(w.player.attack && w.player.attack.key, 'RS', 'she goes up with it');
      continue;
    }
    if (['L', 'H', 'vH', '>L'].includes(tok)) {
      const b = tok.endsWith('H') ? 'heavy' : 'light';
      const before = swingCount();
      tick({ pressed: { [b]: true }, move: { x: 0, y: tok === 'vH' ? -1 : tok[0] === '>' ? 1 : 0 } });
      until(() => swingCount() > before, sec(2));
      tick();
      continue;
    }
    if (tok === 'F') {
      ok(until(() => axeNear(w), sec(3)), 'the axe is in reach');
      const before = swingCount();
      tick({ pressed: { abuse: true } });
      until(() => swingCount() > before, sec(1));
      continue;
    }
    // (L) or (H): hold. A press queued in a chain starts its charge later, so wait for the ready event too.
    const back = { x: 0, y: tok[0] === 'v' ? -1 : 0 }, b = tok.includes('L') ? 'light' : 'heavy', glints = { '!': 1, '+': 2 }[tok.at(-1)] || 0;
    const mark = events.length;
    tick({ pressed: { [b]: true }, held: { [b]: true }, move: back });
    const ready = () => (glints ? events.slice(mark).filter((x) => x.type === 'chargeFull').length >= glints : events.slice(mark).some((x) => x.type === 'chargeReady'));
    const cancelled = () => events.slice(mark).some((x) => x.type === 'chargeCancel');
    for (let i = 0; i < sec(4) && !ready() && !cancelled(); i++) tick({ held: { [b]: true } });
    for (let i = 0; i < 6 && ready() && !glints; i++) tick({ held: { [b]: true } });
    tick();
  }
  for (let i = 0; i < sec(6) && (w.player.attack || w.player.state !== 'free'); i++) tick();
  return events;
}

// Every named combo, the counters that begin with a parry (B) included.
for (const c of COMBOS) {
  test(`combo ${c.weapon} ${c.name}: ${c.inputs.join(' ')} -> ${c.move}, fires ${c.id}`, () => {
    const w = createWorld({ seed: 11, scenario: 'empty' });
    w.player.weapon = c.weapon;
    const e = dummy(w);
    placeDummy(w, e);
    const ev = play(w, e, c.inputs);
    const last = swings(ev).at(-1);
    ok(last, 'at least one swing');
    eq(last.move, c.move, 'last swing move');
    ok(ev.some((x) => x.type === 'combo' && x.id === c.id), `combo event ${c.id}`);
  });
}

// Only the polearm hits everyone in reach. The axe's own multi-hits are declared in its data: a toss hits up to `targets`,
// and a bowl (Home Run) hurts the one it throws into a second enemy.
test('no move of any weapon but the polearm damages two enemies standing together, except a declared toss or bowl', () => {
  for (const [id, w0] of Object.entries(WEAPONS)) {
    if (id === 'polearm') continue;
    for (const key of Object.keys(w0.moves)) {
      const w = createWorld({ seed: 4, scenario: 'empty' });
      w.debug.freezeAI = true;
      const a = spawnEnemy(w, 'pawn', v(-0.5, 0, -1.6));
      const b = spawnEnemy(w, 'pawn', v(0.5, 0, -1.6));
      for (const e of [a, b]) e.hp = e.maxHp = 1e6;
      if (!startMove(w, key, id)) continue;
      const def = w0.moves[key];
      const hit = new Set(run(w, (def.startup + def.active + def.recovery) * 3 + 0.5).filter((x) => x.type === 'hit' && x.amount > 0).map((x) => x.enemyId));
      const allowed = def.toss ? (def.targets || 1) : def.bowl ? 2 : 1;
      ok(hit.size <= allowed, `${id} ${key} damaged ${hit.size} enemies (allowed ${allowed})`);
    }
  }
});

test('polearm L3 damages two enemies standing together', () => {
  const w = createWorld({ seed: 4, scenario: 'empty' });
  w.debug.freezeAI = true;
  const a = spawnEnemy(w, 'pawn', v(-0.5, 0, -1.6));
  const b = spawnEnemy(w, 'pawn', v(0.5, 0, -1.6));
  for (const e of [a, b]) e.hp = e.maxHp = 1e6;
  ok(startMove(w, 'L3', 'polearm'), 'L3 starts');
  const hit = new Set(run(w, 1).filter((x) => x.type === 'hit' && x.amount > 0).map((x) => x.enemyId));
  eq(hit.size, 2, 'both enemies damaged');
});

test('a ball and chain press without a charge never damages: a tap is cancelled, nothing swings', () => {
  for (const button of ['light', 'heavy']) {
    const w = createWorld({ seed: 5, scenario: 'empty' });
    w.player.weapon = 'ballAndChain';
    const e = dummy(w);
    const ev = run(w, 1.5, (i) => (i === 0 ? { pressed: { [button]: true }, held: { [button]: true } } : i === 1 ? { held: {} } : {}));
    eq(ev.filter((x) => x.type === 'hit' && x.amount > 0).length, 0, `${button} tap damage`);
    eq(swings(ev).length, 0, `${button} tap swings`);
    ok(ev.some((x) => x.type === 'chargeCancel'), `${button} tap cancelled`);
    eq(e.hp, 1e6, 'dummy untouched');
    ok(w.player.state === 'free', 'she is free');
  }
});

test('a bow tap fires nothing: no shot, no arrow, no swing', () => {
  const w = createWorld({ seed: 5, scenario: 'empty' });
  w.player.weapon = 'bow';
  dummy(w);
  const ev = run(w, 1.5, (i) => (i === 0 ? { pressed: { light: true }, held: { light: true } } : i === 1 ? { held: {} } : {}));
  eq(ev.filter((x) => x.type === 'shot').length, 0, 'no shot event');
  eq(w.projectiles.length, 0, 'no projectile');
  eq(swings(ev).length, 0, 'no swing');
});

test('average time between light swings: knife < whip < polearm, and the axe keeps up with the polearm', () => {
  const gap = (id) => {
    const w = createWorld({ seed: 1, scenario: 'empty' });
    w.player.weapon = id;
    w.debug.freezeAI = true;
    spawnEnemy(w, 'pawn', v(0, 0, -1.6)).hp = 1e6;
    const ev = run(w, 12, (i) => (i % 3 === 0 ? { pressed: { light: true } } : {}));
    const times = swings(ev).filter((e) => e.move[0] === 'L').map((e) => e.time).slice(0, 6);
    return (times[times.length - 1] - times[0]) / (times.length - 1);
  };
  const g = { dualKnife: gap('dualKnife'), whip: gap('whip'), polearm: gap('polearm'), axe: gap('axe') };
  const line = Object.entries(g).map(([k, x]) => `${k} ${x.toFixed(3)}`).join(', ');
  ok(g.dualKnife < g.whip && g.whip < g.polearm && Math.abs(g.axe - g.polearm) < 0.08, line);
});
