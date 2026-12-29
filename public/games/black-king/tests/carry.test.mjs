// carry.test.mjs: the moves that take an enemy along on the weapon, and the rocket left in its hands (sim/carry.js).
import { test, ok, eq, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMove, hurtPlayer } from '../sim/combat.js';
import { startAbuse } from '../sim/abuse.js';
import { WEAPONS } from '../data/weapons.js';
import { TUNING } from '../data/tuning.js';
import { v } from '../sim/vec.js';

const CARRIES = Object.entries(WEAPONS).flatMap(([id, w]) => Object.entries(w.moves).filter(([, m]) => m.carry).map(([key, m]) => ({ id, key, m })));
// The rocket in its own hands: the fuse's damage, times the weapon's base and power (no Rage for the RPG).
const fuseOf = () => WEAPONS.rpg.moves.B1.fuse.damage * TUNING.weapon.base * WEAPONS.rpg.power;
const stage = (type = 'pawn') => {
  const w = createWorld({ seed: 2, scenario: 'empty' });
  w.debug.freezeAI = true;
  const e = spawnEnemy(w, type, v(0, 0, -1.8));
  e.hp = e.maxHp = 1e5;
  return { w, e };
};

test('axe, polearm and whip each have a move that carries', () => eq(CARRIES.map((c) => c.id).sort().join(), 'axe,polearm,whip'));

for (const { id, key, m } of CARRIES) {
  test(`${id} ${key}: it follows the path, is thrown at the end, and comes free`, () => {
    const { w, e } = stage();
    ok(startMove(w, key, id), 'starts');
    let far = 0, high = 0, held = 0, turned = 0, last = null;
    const ev = [];
    // The hits freeze the world for a moment each, so wait for the release and not for a time.
    for (let i = 0; i < 180 && !(held && !w.player.carry); i++) {
      ev.push(...run(w, 1 / 60, {}));
      if (!w.player.carry) continue;
      held++;
      const dx = e.pos.x - w.player.pos.x, dz = e.pos.z - w.player.pos.z, a = Math.atan2(dx, dz);
      far = Math.max(far, Math.hypot(dx, dz)); high = Math.max(high, e.pos.y);
      if (last !== null) turned += Math.abs(Math.atan2(Math.sin(a - last), Math.cos(a - last)));
      last = a;
    }
    ok(held > m.active * 60 - 8, `held ${held} steps`);
    const top = Math.max(...m.carry.path.map((p) => p[3])), wide = Math.max(...m.carry.path.map((p) => p[2]));
    ok(high > top - 0.35 && high < top + 0.5, `height ${high.toFixed(2)} of ${top}`);
    ok(far < wide + 0.6, `distance ${far.toFixed(2)} of ${wide}`);
    if (id !== 'polearm') ok(turned > Math.PI * 3, `went round ${(turned / Math.PI / 2).toFixed(1)} times`);
    eq(w.player.carry, null, 'let go');
    eq(ev.filter((x) => x.type === 'hit' && x.enemyId === e.id && x.amount > 0).length, m.hits + 1, 'hits and the throw');
    eq(e.opening && e.opening.kind, m.opens, 'the opening');
    run(w, 6, {});
    ok(e.state !== 'towed' && e.pos.y < 0.1, `free again: ${e.state} at ${e.pos.y.toFixed(2)}`);
  });
}

test('the one on the whip bowls over who it is swung into, without damage', () => {
  const { w, e } = stage();
  const o = spawnEnemy(w, 'pawn', v(-2.8, 0, 0));
  const o2 = spawnEnemy(w, 'pawn', v(0, 1.2, 2.8));
  startMove(w, 'W1', 'whip');
  const ev = run(w, 2, {});
  ok(ev.some((x) => x.type === 'hit' && (x.enemyId === o.id || x.enemyId === o2.id)), 'someone was hit');
  ok(ev.filter((x) => x.type === 'hit' && x.enemyId !== e.id).every((x) => x.amount === 0), 'no damage to them');
});

test('a rook is too big to carry: it takes the hits where it stands', () => {
  const { w, e } = stage('rook');
  const at = { ...e.pos };
  startMove(w, 'E3', 'axe');
  const ev = run(w, 1.2, {});
  ok(ev.filter((x) => x.type === 'hit' && x.enemyId === e.id && x.amount > 0).length >= 3, 'hit');
  ok(Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < 0.8 && e.state !== 'towed', 'still there');
});

test('a small enemy hurts her in the middle of a finisher but does not stop it; a rook does; a normal swing stops for both, but the axe is armour', () => {
  for (const [type, id, key, stands, share = 1] of [['pawn', 'axe', 'E3', true], ['pawn', 'dualKnife', 'Q1', true], ['rook', 'axe', 'E3', false], ['pawn', 'whip', 'L1', false], ['pawn', 'axe', 'L1', true, 0.5], ['rook', 'axe', 'L1', false]]) {
    const { w } = stage();
    const o = spawnEnemy(w, type, v(0, 0, 6)), hp = w.player.hp;
    startMove(w, key, id);
    run(w, 0.1, {});
    eq(hurtPlayer(w, { amount: 5, from: o.pos, sourceId: o.id }), 'hit');
    eq(w.player.hp, hp - 5 * share, 'it costs health');
    eq(w.player.state, stands ? 'attack' : 'hurt', `${type} against ${id} ${key}`);
  }
});

test('a blow that breaks off the move lets it go', () => {
  const { w, e } = stage();
  startMove(w, 'E3', 'axe');
  run(w, 0.5, {});
  eq(e.state, 'towed', 'held');
  eq(hurtPlayer(w, { amount: 5, from: v(0, 0, 3) }), 'hit');
  run(w, 0.3, {});
  eq(w.player.carry, null);
  ok(e.state !== 'towed', e.state);
});

test('Hold This: the rocket goes off in its hands after a moment, and she is out of reach', () => {
  const { w, e } = stage();
  startMove(w, 'B1', 'rpg');
  const m = WEAPONS.rpg.moves.B1, hp = w.player.hp;
  let ev = run(w, m.startup + m.active + 0.3, {});
  ok(ev.some((x) => x.type === 'fuse' && x.enemyId === e.id) && e.fuse, 'fuse lit');
  ok(!ev.some((x) => x.type === 'explosion'), 'not yet');
  const before = e.hp;
  ev = run(w, m.fuse.time, {});
  eq(ev.filter((x) => x.type === 'explosion').length, 1);
  ok(before - e.hp > 0.9 * fuseOf(), `blast ${before - e.hp}`);
  ok(!e.fuse, 'gone');
  eq(w.player.hp, hp, 'she is not hurt');
});

test('if the one with the rocket dies first, it still goes off', () => {
  const { w, e } = stage();
  startMove(w, 'B1', 'rpg');
  run(w, 0.6, {});
  e.hp = 0; e.state = 'dead';
  eq(run(w, 0.1, {}).filter((x) => x.type === 'explosion').length, 1);
});

test('dropped or Abused in the middle of a carry, it does not go on bowling others over', () => {
  for (const how of ['hurt', 'abuse']) for (const { id, key } of CARRIES) {
    const { w, e } = stage();
    startMove(w, key, id);
    for (let i = 0; i < 90 && !w.player.carry; i++) run(w, 1 / 60, {});
    run(w, 0.2, {});
    if (how === 'hurt') hurtPlayer(w, { amount: 5, from: v(0, 0, 3) }); else startAbuse(w, e, { forced: true });
    run(w, 1 / 60, {});
    while (w.hitstop > 0) run(w, 1 / 60, {});
    run(w, 1 / 60, {});
    if (how === 'hurt') ok(Math.hypot(e.vel.x, e.vel.y, e.vel.z) < 10, `${id} drops at ${Math.hypot(e.vel.x, e.vel.y, e.vel.z).toFixed(1)} m/s`);
    run(w, how === 'hurt' ? 1.8 : 0.1, {});
    const o = spawnEnemy(w, 'pawn', v(e.pos.x + 1, 0, e.pos.z));
    ok(!run(w, 0.3, {}).some((x) => x.type === 'hit' && x.enemyId === o.id), `${id} ${how}: the new one stays up`);
  }
});

test('a shield does not help against a rocket in its own hands', () => {
  const { w, e } = stage('shieldPawn');
  e.facing = v(0, 0, -1);
  startMove(w, 'B1', 'rpg');
  const hits = run(w, 3, {}).filter((x) => x.type === 'hit' && x.enemyId === e.id);
  ok(e.maxHp - e.hp > 0.9 * fuseOf(), `lost ${e.maxHp - e.hp}`);
  ok(!hits.some((x) => x.shielded), 'not on the shield');
});
