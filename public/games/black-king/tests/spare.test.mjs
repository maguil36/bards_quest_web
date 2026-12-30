// spare.test.mjs: one move of hers never takes an enemy from unbroken to dead, whatever Rage and Timing make of it: it breaks
// it, and the next one knocks it out. Only the ball and chain at full charge crushes it (sim/combat.js damageEnemy, blow.crush).
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, emptyInput, step } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMove, damageEnemy } from '../sim/combat.js';
import { WEAPONS } from '../data/weapons.js';
import { TUNING } from '../data/tuning.js';
import { v } from '../sim/vec.js';

const FOES = ['pawn', 'shieldPawn', 'rangedPawn', 'leadPawn', 'rook', 'bishop'];

// One use of a move at full Rage, full Timing and full charge on a fresh enemy with every wound that makes it softer.
function once(id, key, type, charge = 1) {
  const m = WEAPONS[id].moves[key], w = createWorld({ seed: 4, scenario: 'empty', weapon: id }), p = w.player;
  w.debug.freezeAI = true;
  Object.assign(p, { rage: TUNING.rage.max, flow: TUNING.flow.max });
  const e = spawnEnemy(w, type, v(0, 0, m.shot ? -5 : -Math.min(2, (m.reach || 2) * 0.8)));
  e.shield = 0;
  if (key[0] === 'A') Object.assign(p, { grounded: false, pos: v(0, 1.2, 0) });
  if (key[0] === 'Z') Object.assign(p, { grounded: false, drifting: true, pos: v(0, 0.3, 0) });
  startMove(w, key, id, { target: e, charge });
  let low = e.hp;
  for (let i = 0; i < 240 && e.state !== 'dead'; i++) {
    p.rage = TUNING.rage.max;
    step(w, { ...emptyInput(), look: v(0, -0.05, -1), held: { jump: key[0] === 'Z' } });
    low = Math.min(low, e.hp);
    if (i > 30 && !p.attack && !w.projectiles.length && !e.fuse && !p.carry && !w.axe) break;
  }
  return { e, low, dead: e.state === 'dead' };
}

test('at x4 no single move of any weapon knocks out a fresh enemy, big or small', () => {
  for (const [id, W] of Object.entries(WEAPONS)) {
    if (W.crush) continue;
    for (const key of Object.keys(W.moves)) for (const type of FOES) ok(!once(id, key, type).dead, `${id} ${key} on a ${type}`);
  }
});

test('the ball does it at full charge, and only then', () => {
  eq(Object.keys(WEAPONS).filter((id) => WEAPONS[id].crush).join(), 'ballAndChain', 'the only weapon that may');
  for (const key of ['L1', 'L2', 'L3', 'H1', 'H2', 'H3']) {
    ok(once('ballAndChain', key, 'pawn').dead, `${key}, full`);
    ok(!once('ballAndChain', key, 'pawn', 0.95).dead, `${key}, not quite full`);
  }
});

test('a heavy axe blow at x4 leaves a pawn broken, ready for an Abuse, and its next swing knocks it out; a light tap does not break it', () => {
  for (const key of ['H1', 'E1', 'X2', 'X3']) {
    const { e, low } = once('axe', key, 'pawn');
    ok(e.broken, `${key}: broken`);
    near(low, e.maxHp * TUNING.abuse.spare, 0.1, `${key}: what is left`);
  }
  const tap = once('axe', 'L1', 'pawn').e;
  ok(!tap.broken && tap.state !== 'dead', 'L1: not broken');
  const { e } = once('axe', 'H1', 'pawn'), w = createWorld({ seed: 4, scenario: 'empty', weapon: 'axe' });
  w.debug.freezeAI = true;
  w.enemies.push(Object.assign(e, { pos: v(0, 0, -2), vel: v(), grounded: true, state: 'idle' }));
  startMove(w, 'L1', 'axe', { target: e });
  run(w, 1);
  eq(e.state, 'dead', 'the second blow');
});

test('a hurt one that is not broken yet is broken first, too; blows that are not hers follow no such rule', () => {
  const w = createWorld({ seed: 4, scenario: 'empty', weapon: 'axe' }), e = spawnEnemy(w, 'pawn', v(0, 0, -2));
  w.debug.freezeAI = true;
  e.hp = 40;
  startMove(w, 'H2', 'axe', { target: e });
  run(w, 1);
  ok(e.broken && e.hp > 0, `${e.hp} hp`);
  const o = spawnEnemy(w, 'pawn', v(9, 0, 0));
  damageEnemy(w, o, { amount: 1e4, kind: 'cut' });
  eq(o.state, 'dead', 'a fraymotif cuts right through');
});
