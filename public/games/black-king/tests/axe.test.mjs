// axe.test.mjs: the axe's four new moves (X1 Clear Cut, X2 Home Run, X3 Hatchet Job, X4 Undercut), the clean cut (feller.js),
// and the axe's shield rule (every blow splits a shield). Sim only: no clips are drawn here.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMove } from '../sim/combat.js';
import { shieldRule } from '../sim/shield.js';
import { WEAPONS } from '../data/weapons.js';
import { COMBOS } from '../data/combos.js';
import { TUNING } from '../data/tuning.js';
import { v } from '../sim/vec.js';
import { lungeOf } from '../sim/attackMotion.js';

// The axe in hand, frozen enemies (only her moves act), no rope and no ammo to think about.
const fresh = () => { const w = createWorld({ seed: 4, scenario: 'empty' }); w.player.weapon = 'axe'; w.debug.freezeAI = true; return w; };
const hits = (ev, id, kind = null) => ev.filter((x) => x.type === 'hit' && x.enemyId === id && x.amount > 0 && (kind == null || x.kind === kind));
const types = (ev, type) => ev.filter((x) => x.type === type);
const chest = (w) => v(w.player.pos.x, w.player.pos.y + 1.1, w.player.pos.z);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

test('createWorld({ weapon }) holds that weapon from the start; an unknown id gives the whip', () => {
  eq(createWorld({ seed: 4, scenario: 'empty', weapon: 'bow' }).player.weapon, 'bow', 'bow');
  eq(createWorld({ seed: 4, scenario: 'empty' }).player.weapon, 'whip', 'default is the whip');
  eq(createWorld({ seed: 4, scenario: 'empty', weapon: 'nope' }).player.weapon, 'whip', 'unknown is the whip');
});

test('the four new moves exist, their combos play them, and each one is the axe\'s', () => {
  const m = WEAPONS.axe.moves;
  for (const k of ['X1', 'X2', 'X3', 'X4']) ok(m[k], `${k} is in the table`);
  eq(m.X1.notch, 1, 'Clear Cut notches'); eq(m.X1.quake, 3.4, 'Clear Cut quake radius');
  eq(m.X2.grab, 'throw', 'Home Run throws'); eq(m.X2.bowl, 24, 'Home Run bowl');
  eq(m.X3.targets, 3, 'Hatchet Job up to three'); eq(m.X3.toss.back, 22, 'Hatchet Job damage on the way back');
  eq(m.X4.opens, 'launched', 'Undercut launches');
  eq(WEAPONS.axe.start.sprintHeavy, 'X4', 'a heavy out of a sprint is Undercut');
  eq(m.L3.next.heavy, 'X1', 'L3 leads to Clear Cut');
  eq(m.H2.next.light, 'X2', 'H2 leads to Home Run');
  eq(m.B1.next.heavy, 'X3', 'B1 leads to Hatchet Job');
  const names = COMBOS.filter((c) => c.weapon === 'axe' && /^X/.test(c.move)).map((c) => c.move).sort();
  eq(names.join(' '), 'X1 X2 X3 X4', 'each has its combo');
});

test('Clean Cut: a kill, a felling and a split each carry the swing on; a plain hit does not; only the axe', () => {
  // A kill.
  let w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -1.6)); e.hp = 1;
  startMove(w, 'L3', 'axe');
  let ev = run(w, 1.0);
  ok(types(ev, 'cleanCut').some((x) => x.enemyId === e.id), 'a kill is a clean cut');
  ok(w.player.cleanUntil > w.time, 'the carry is on');
  // A plain hit.
  w = fresh();
  spawnEnemy(w, 'pawn', v(0, 0, -1.6));
  startMove(w, 'L3', 'axe');
  ev = run(w, 1.0);
  eq(types(ev, 'cleanCut').length, 0, 'a plain hit is no clean cut');
  eq(w.player.cleanUntil || 0, 0, 'and no carry');
  // A felling: the third notch on a rook.
  w = fresh();
  const r = spawnEnemy(w, 'rook', v(0, 0, -1.6)); r.notches = 2;
  startMove(w, 'L3', 'axe');
  ev = run(w, 1.0);
  ok(types(ev, 'felled').length === 1, 'the rook is felled');
  ok(types(ev, 'cleanCut').some((x) => x.enemyId === r.id), 'a felling is a clean cut');
  // A split shield.
  w = fresh();
  const s = spawnEnemy(w, 'shieldPawn', v(0, 0, -1.6));
  s.facing = v(0, 0, 1);
  startMove(w, 'L1', 'axe');
  ev = run(w, 0.8);
  ok(types(ev, 'cleanCut').some((x) => x.enemyId === s.id), 'a split shield is a clean cut');
  // Only the axe: a polearm kill is no clean cut.
  w = createWorld({ seed: 4, scenario: 'empty' }); w.player.weapon = 'polearm'; w.debug.freezeAI = true;
  const e2 = spawnEnemy(w, 'pawn', v(0, 0, -1.6)); e2.hp = 1;
  startMove(w, 'L1', 'polearm');
  ev = run(w, 1.0);
  ok(types(ev, 'enemyDied').length === 1, 'the polearm kills it');
  eq(types(ev, 'cleanCut').length, 0, 'and it is no clean cut');
});

test('Clean Cut: the next swing starts in half the start-up and reaches further, once', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'pawn', v(0, 0, -1.6)); e.hp = 1;
  startMove(w, 'L3', 'axe');
  run(w, 1.0);
  ok(w.player.cleanUntil > w.time, 'carry on');
  const L1 = WEAPONS.axe.moves.L1;
  startMove(w, 'L1', 'axe');
  near(w.player.attack.startup, L1.startup * TUNING.cleanCut.startup, 1e-9, 'half the start-up');
  eq(w.player.cleanUntil, 0, 'used up');
  // Just past the normal reach, inside the clean cut's extra 3 m.
  const far = L1.reach + TUNING.aim.extra + 1.0;
  const w2 = fresh();
  spawnEnemy(w2, 'pawn', v(0, 0, -far));
  startMove(w2, 'L1', 'axe');
  eq(w2.player.attack.target, null, 'no clean cut: out of reach');
  const w3 = fresh();
  const g = spawnEnemy(w3, 'pawn', v(0, 0, -far));
  w3.player.cleanUntil = w3.time + 1;
  startMove(w3, 'L1', 'axe');
  eq(w3.player.attack.target, g.id, 'with the carry it picks the enemy out there');
});

test('Clean Cut: a press waiting at the kill goes off at once; with nothing pressed the swing plays out', () => {
  // L3 is 0.3 + 0.12 + 0.5 s. Light leads nowhere from it, so without the clean cut a press waits for the end.
  const next = (hp, press) => {
    const w = fresh();
    const e = spawnEnemy(w, 'pawn', v(0, 0, -1.6)); e.hp = hp;
    startMove(w, 'L3', 'axe');
    const ev = run(w, 0.8, (i) => (press && i === 24 ? { pressed: { light: true } } : {}));
    return { w, swings: types(ev, 'swing').length };
  };
  eq(next(1, true).swings, 1, 'the next swing has started');
  eq(next(1e6, true).swings, 0, 'not after a plain hit');
  const idle = next(1, false);
  eq(idle.w.player.attack?.key, 'L3', 'nothing pressed: she is still in the follow-through');
});

test('quake: X1 shoves the two small enemies beside its target, and not the rook', () => {
  const w = fresh();
  const t = spawnEnemy(w, 'pawn', v(0, 0, -1.6));
  const left = spawnEnemy(w, 'pawn', v(1.6, 0, -1.6));
  const right = spawnEnemy(w, 'pawn', v(-1.6, 0, -1.6));
  const rook = spawnEnemy(w, 'rook', v(0, 0, -3.4));
  startMove(w, 'X1', 'axe');
  const ev = run(w, 1.4);
  ok(types(ev, 'quake').length === 1, 'one quake');
  const thrown = (e) => ev.some((x) => x.type === 'hit' && x.enemyId === e.id && x.kind === 'throw');
  ok(thrown(left) && thrown(right), 'both pawns beside the target are shoved');
  eq(rook.hp, rook.maxHp, 'the rook is not shoved');
  ok(!thrown(rook), 'no throw hit on the rook');
  ok(t.hp < t.maxHp, 'the target takes the blow');
});

test('Home Run: X2 throws a pawn through another, which loses health; on a rook it only hurts it', () => {
  const w = fresh();
  const t = spawnEnemy(w, 'pawn', v(0, 0, -1.6));
  const friend = spawnEnemy(w, 'pawn', v(0, 0, -4));
  startMove(w, 'X2', 'axe');
  const ev = run(w, 1.4);
  ok(hits(ev, friend.id, 'throw').length >= 1, 'the friend is hit by the thrown one');
  ok(friend.hp < friend.maxHp, 'and loses health');
  ok(t.hp < t.maxHp, 'the target too');
  // A rook is not thrown: it takes the bowl and stays.
  const w2 = fresh();
  spawnEnemy(w2, 'pawn', v(0, 0, -1.6));
  const rook = spawnEnemy(w2, 'rook', v(0, 0, -4));
  startMove(w2, 'X2', 'axe');
  const ev2 = run(w2, 1.4);
  ok(rook.hp < rook.maxHp, 'the rook is hurt');
  ok(!ev2.some((e) => e.type === 'hit' && e.enemyId === rook.id && e.kind === 'light' && e.amount > 0), 'by the throw only');
  ok(rook.state !== 'launched', 'it is not launched by the bowl');
  ok(dist(rook.pos, v(0, 0, -4)) < 0.6, `and the pawn does not carry it along (moved ${dist(rook.pos, v(0, 0, -4)).toFixed(2)} m)`);
});

test('Hatchet Job: X3 hits a pawn 8 m away going out and coming back, at most three, and the axe is back in her hand', () => {
  const w = fresh();
  const far = spawnEnemy(w, 'pawn', v(0, 0, -8));
  startMove(w, 'X3', 'axe');
  const ev = run(w, 1.6);
  const outs = hits(ev, far.id);
  ok(outs.length === 2, `hit twice, out and back (${outs.length})`);
  eq(types(ev, 'toss').length, 1, 'one toss');
  const c = types(ev, 'tossCatch');
  eq(c.length, 1, 'caught once');
  ok(dist(c[0].pos, chest(w)) <= 0.3, `the point is back within 0.3 m (${dist(c[0].pos, chest(w)).toFixed(2)})`);
  // Three pawns in a row: at most three, so nothing past the third.
  const w2 = fresh();
  const ids = [-2, -3.5, -5, -6.5].map((z) => spawnEnemy(w2, 'pawn', v(0, 0, z)).id);
  startMove(w2, 'X3', 'axe');
  const ev2 = run(w2, 1.6);
  const hitIds = new Set(ev2.filter((x) => x.type === 'hit' && x.amount > 0 && ids.includes(x.enemyId)).map((x) => x.enemyId));
  ok(hitIds.size <= 3, `at most three (${hitIds.size})`);
});

test('Undercut: a heavy out of a sprint is X4; a light out of a sprint is still FL', () => {
  for (const [btn, key] of [['heavy', 'X4'], ['light', 'FL']]) {
    const w = createWorld({ seed: 4, scenario: 'empty' });
    w.player.weapon = 'axe';
    w.player.rage = 100;
    const look = { ...w.player.facing };
    run(w, 0.8, { move: { x: 0, y: 1 }, held: { ninja: true }, moveLook: look });
    run(w, 0.02, { pressed: { [btn]: true }, move: { x: 0, y: 1 }, held: { ninja: true }, moveLook: look });
    eq(w.player.attack && w.player.attack.key, key, `${btn} out of a sprint`);
  }
});

test('the axe is heavier on the move: its lunges cover 0.85 of the usual, and the whip keeps its full one', () => {
  for (const key of ['X1', 'FL']) {
    const w = fresh();
    startMove(w, key, 'axe');
    run(w, 1);
    near(Math.hypot(w.player.pos.x, w.player.pos.z), WEAPONS.axe.moves[key].lunge * TUNING.aim.lunge * 0.85, 0.02, key);
  }
  const far = { pos: v(0, 0, -20), type: 'pawn' };
  const m = WEAPONS.axe.moves.X1, w = fresh();
  ok(lungeOf(w.player, m, far, 0, 0.85) < lungeOf(w.player, m, far, 0, 1), 'toward one out of reach she covers less');
  eq(WEAPONS.whip.lunge, undefined, 'no weight on the whip');
  near(lungeOf(w.player, WEAPONS.whip.moves.L1, null), WEAPONS.whip.moves.L1.lunge * TUNING.aim.lunge, 0.001, 'the whip L1');
});

test('the axe\'s shield rule: every blow splits a raised shield (the axe\'s value is split, not a number)', () => {
  eq(shieldRule('axe', false, null), 'split', 'light');
  eq(shieldRule('axe', true, null), 'split', 'heavy');
  for (const k of Object.keys(WEAPONS.axe.moves)) {
    const w = fresh();
    const s = spawnEnemy(w, 'shieldPawn', v(0, 0, -1.6));
    s.facing = v(0, 0, 1);
    startMove(w, k, 'axe', { heavy: k === 'H1' || k === 'E1' });
    const ev = run(w, 1.4);
    const splits = ev.filter((x) => x.type === 'hit' && x.enemyId === s.id && x.shield === 'split');
    ok(splits.length >= 1, `${k} splits the shield`);
    eq(s.shield, 0, `${k} leaves no shield`);
    ok(s.hp < s.maxHp, `${k} costs health`);
  }
});

test('axe L H L H: the first contact splits the shield, the rest of the string hits the body', () => {
  const w = fresh();
  const s = spawnEnemy(w, 'shieldPawn', v(0, 0, -1.6));
  s.facing = v(0, 0, 1);
  const presses = { 0: 'light', 40: 'heavy', 80: 'light', 120: 'heavy' };
  const ev = run(w, 2.6, (i) => (presses[i] ? { pressed: { [presses[i]]: true } } : {}));
  eq(s.shield, 0, 'the shield is gone');
  eq(ev.filter((x) => x.type === 'shieldBroken').length, 1, 'broken once');
  ok(s.hp < s.maxHp, 'the body takes damage');
});
