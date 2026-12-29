// shield.test.mjs: a raised shield (sim/shield.js shieldRule, combat.js damageEnemy): which weapons and moves wear it, take it,
// break it, or split it; the rope that fetches a broken pawn behind one; the blast that splits its points.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, step, emptyInput } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMove } from '../sim/combat.js';
import { explodeAt } from '../sim/projectiles.js';
import { shieldRule } from '../sim/shield.js';
import { WEAPONS } from '../data/weapons.js';
import { v } from '../sim/vec.js';

// A shieldPawn 1.8 m in front of her (she stands at the origin facing -z), its shield up, frozen so only her moves act.
function raised(w, pos = v(0, 0, -1.8)) {
  w.debug.freezeAI = true;
  const e = spawnEnemy(w, 'shieldPawn', pos);
  e.facing = v(0, 0, 1);
  return e;
}
const world = (weapon) => { const w = createWorld({ seed: 1, scenario: 'empty' }); w.player.weapon = weapon; return w; };
// Plays one move by key, with the enemy put back in front of her each time (a knock does not take it out of reach).
function play(w, e, key, weapon, opts = {}) {
  e.pos = v(0, 0, -1.8); e.vel = v(); e.facing = v(0, 0, 1);
  startMove(w, key, weapon, opts);
  return run(w, 1.4);
}
const shielded = (ev, id) => ev.filter((x) => x.type === 'hit' && x.enemyId === id && x.shielded);

test('the shield rule: a move value first, then the weapon\'s (a number or [light, heavy]), else 1 (2 for a heavy)', () => {
  eq(shieldRule('whip', false, 'take'), 'take', 'a move value wins');
  eq(shieldRule('whip', false, null), 0, 'whip: nothing without a move value');
  eq(shieldRule('dualKnife', true, null), 0, 'knives: nothing');
  eq(shieldRule('polearm', false, null), 0.5, 'polearm light');
  eq(shieldRule('polearm', true, null), 1, 'polearm heavy');
  eq(shieldRule('bow', false, null), 0.5, 'bow');
  eq(shieldRule('rpg', false, null), 1, 'rpg');
  eq(shieldRule(null, false, null), 1, 'no weapon, light');
  eq(shieldRule(null, true, null), 2, 'no weapon, heavy');
  eq(shieldRule('ballAndChain', false, 'break'), 'break', 'ball: a move value');
  eq(shieldRule('polearm', false, 'break'), 'break', 'a move value beats the weapon');
});

test('whip L1 to L4 wear nothing: each blow shows as dull and the shield keeps its 6 points', () => {
  for (const k of ['L1', 'L2', 'L3', 'L4']) {
    const w = world('whip');
    const e = raised(w);
    const hits = shielded(play(w, e, k, 'whip'), e.id);
    ok(hits.length > 0, `${k} reached the shield`);
    ok(hits.every((h) => h.shield === 'dull'), `${k} is dull`);
    eq(e.shield, 6, `${k} leaves 6`);
  }
});

test('whip H1 alone does nothing to a shield; Come Here (L H) takes it, with no grab, and the next pull brings the enemy in', () => {
  const w = world('whip');
  const e = raised(w, v(0, 0, -5));
  play(w, e, 'H1', 'whip', { heavy: true });
  eq(e.shield, 6, 'H1 is dull');
  const ev = play(w, e, 'P1', 'whip', { heavy: true });
  const taken = ev.find((x) => x.type === 'shieldTaken' && x.enemyId === e.id);
  ok(taken, 'shieldTaken');
  near(taken.dir.z, 1, 1e-6, 'dir points from it to her');
  near(taken.dir.y, 0, 1e-6, 'dir is planar');
  eq(e.shield, 0, 'no shield left');
  ok(shielded(ev, e.id).some((h) => h.shield === 'take'), 'the hit says take');
  ok(!ev.some((x) => x.type === 'shieldBroken'), 'no shieldBroken: a take is not a break');
  e.pos = v(0, 0, -5); e.vel = v(); e.facing = v(0, 0, 1);
  startMove(w, 'H1', 'whip', { heavy: true });
  run(w, 1.2);
  const after = Math.hypot(e.pos.x - w.player.pos.x, e.pos.z - w.player.pos.z);
  ok(after < 2, `with no shield H1 pulls it in (now ${after.toFixed(1)} m)`);
});

test('the ball breaks a shield with its second blow', () => {
  const w = world('ballAndChain'), e = raised(w);
  play(w, e, 'L1', 'ballAndChain'); eq(e.shield, 3, 'half after one');
  play(w, e, 'L1', 'ballAndChain'); eq(e.shield, 0, 'gone after two');
});

test('her hands do nothing to a shield, except Give Me That (G3), which takes it', () => {
  for (const [k, left] of [['L1', 6], ['H1', 6], ['K1', 6], ['G3', 0]]) {
    const w = world('hand'), e = raised(w);
    const ev = play(w, e, k, 'hand');
    eq(e.shield, left, k);
    eq(ev.some((x) => x.type === 'shieldTaken'), left === 0, `${k} takes it`);
  }
});

test('the whip moves that take a shield: P1, T1, G1, D1, D2 and Z1', () => {
  for (const k of ['P1', 'T1', 'G1', 'D1', 'D2', 'Z1']) {
    const w = world('whip');
    const e = raised(w);
    const ev = play(w, e, k, 'whip');
    ok(ev.some((x) => x.type === 'shieldTaken'), `${k} takes it`);
    eq(e.shield, 0, `${k} leaves 0`);
  }
});

test('dual knife: every move but X5 leaves 6 points; X5 (Fan Dance) breaks it; X2 and CO go round it', () => {
  for (const k of Object.keys(WEAPONS.dualKnife.moves)) {
    if (WEAPONS.dualKnife.moves[k].behind) continue;
    const w = world('dualKnife');
    const e = raised(w);
    const hits = shielded(play(w, e, k, 'dualKnife'), e.id);
    if (k === 'X5') { eq(e.shield, 0, 'X5 breaks it'); continue; }
    ok(hits.length > 0, `${k} reached the shield`);
    eq(e.shield, 6, `${k} leaves 6`);
  }
});

test('the knives open a shield by playing Fan Dance (L H L H) from the start, in a live fight', () => {
  const w = world('dualKnife');
  const e = raised(w, v(0, 0, -1.6));
  w.debug.freezeAI = false; w.debug.god = true;
  const ev = [];
  let next = 0;
  for (let i = 0; i < 240; i++) {
    const inp = emptyInput(), a = w.player.attack;
    if (next < 4 && (!a || (a.phase !== 'startup' && !a.queued)) && !(next === 0 && a)) { inp.pressed[next % 2 ? 'heavy' : 'light'] = true; next++; }
    if (e.state === 'windup') e.state = 'circle';   // its own attack lowers the shield: not what this is about
    step(w, inp);
    ev.push(...w.events);
  }
  ok(ev.some((x) => x.type === 'combo' && x.id === 'dualKnife-fan-dance'), 'Fan Dance came out');
  const shield = shielded(ev, e.id).map((h) => h.shield);
  ok(shield.includes('dull') && shield.includes('break'), `dull blows, then the break: ${shield.join()}`);
  ok(ev.some((x) => x.type === 'shieldBroken'), 'shieldBroken');
});

test('dual knife X2 (Backstab) and CO run round a shield pawn that is awake, and hit it in the back', () => {
  for (const k of ['X2', 'CO']) {
    const w = world('dualKnife');
    const e = raised(w);
    run(w, 0.2);
    w.debug.freezeAI = false; w.debug.god = true;
    const ev = play(w, e, k, 'dualKnife');
    ok(ev.some((x) => x.type === 'hit' && x.enemyId === e.id && x.amount > 0), `${k} reaches the body`);
    eq(e.shield, 6, `${k} leaves the shield whole`);
  }
});

test('polearm: twelve light blows wear 6 points off (0.5 each), and a heavy V1 breaks what is left', () => {
  const w = world('polearm');
  const e = raised(w);
  for (let i = 0; i < 11; i++) play(w, e, 'L1', 'polearm');
  near(e.shield, 0.5, 1e-6, 'eleven lights: half a point left');
  play(w, e, 'L1', 'polearm');
  eq(e.shield, 0, 'twelve lights: gone');
  const w2 = world('polearm');
  const e2 = raised(w2);
  const ev = play(w2, e2, 'V1', 'polearm', { heavy: true });
  eq(e2.shield, 0, 'V1 breaks it');
  ok(shielded(ev, e2.id).some((h) => h.shield === 'break'), 'the hit says break');
});

test('the lasso still fetches a broken pawn behind a raised shield', () => {
  const w = world('whip');
  const e = raised(w, v(0, 0, -6));
  e.broken = true; e.hp = 10; e.ai.lastHp = 10;
  e.facing = v(0, 0, 1);
  // The Abuse button: out of arm's reach, the lash fetches it (abuse.js lasso).
  run(w, 0.1, { pressed: { abuse: true } });
  run(w, 1.2);
  ok(Math.hypot(e.pos.x - w.player.pos.x, e.pos.z - w.player.pos.z) < 2.5, `fetched to ${-e.pos.z} m`);
  eq(e.shield, 6, 'the lash does not go through the shield, it passes behind it');
});

test('a rocket blast splits its points: 3 for the one it hurts, 1 for the others it reaches', () => {
  const w = world('rpg');
  const near1 = raised(w, v(0, 0, -2));
  const far1 = raised(w, v(0.3, 0, -2.5));
  explodeAt(w, v(0, 0.8, -1.2), { radius: 4, damage: 60 }, 'rpg', undefined);
  eq(near1.shield, 3, 'the target loses 3');
  eq(far1.shield, 5, 'the other loses 1');
});

test('a torn-off shield does not announce a broken one; the stagger still comes', () => {
  const w = world('whip');
  w.debug.freezeAI = false;
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -5));
  e.facing = v(0, 0, 1);
  e.shield = 0;   // taken: the shield is down, the brain still has it up until its next step
  e.ai.shieldUp = true; e.ai.stash = 6; e.ai.shieldTaken = true;
  const ev = run(w, 0.05);
  ok(!ev.some((x) => x.type === 'shieldBroken'), 'no shieldBroken');
  eq(e.state, 'stagger', 'staggers');
  eq(e.ai.shieldTaken, false, 'the mark is cleared');
});
