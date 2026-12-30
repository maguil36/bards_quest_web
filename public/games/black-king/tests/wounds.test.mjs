// wounds.test.mjs: what the axe's combos do (sim/feller.js): legs, arms, armour, and all three at once. Numbers: TUNING.wounds.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMove, damageEnemy } from '../sim/combat.js';
import { wound, deepen, isLame, WOUNDS } from '../sim/feller.js';
import { hasStatus, statusFactor } from '../sim/statusEffects.js';
import { WEAPONS } from '../data/weapons.js';
import { TUNING } from '../data/tuning.js';
import { v } from '../sim/vec.js';

const W = TUNING.wounds;
const world = (weapon = 'axe') => { const w = createWorld({ seed: 4, scenario: 'empty', weapon }); w.debug.freezeAI = true; return w; };
const at = (w, type = 'pawn', z = -1.6) => spawnEnemy(w, type, v(0, 0, z));

test('light strings wound the legs, light into heavy the arms, heavy strings the armour', () => {
  for (const [key, kind] of [['L3', 'legs'], ['E1', 'arms'], ['H2', 'armor']]) {
    const w = world(), e = at(w, 'rook');
    startMove(w, key, 'axe');
    const ev = run(w, 1);
    eq(ev.filter((x) => x.type === 'wound').map((x) => x.kind).join(), kind, key);
    ok(hasStatus(e, kind), `${key} leaves it`);
  }
});

test('a wound lasts its time, starts over when it is made again, and Nail It starts all of them over', () => {
  const w = world(), e = at(w, 'rook');
  wound(w, e, 'legs');
  run(w, W.time - 1); ok(hasStatus(e, 'legs'), 'still there');
  wound(w, e, 'legs');
  run(w, W.time - 1); ok(hasStatus(e, 'legs'), 'started over');
  deepen(w, e);
  run(w, W.time - 1); ok(hasStatus(e, 'legs'), 'and again');
  run(w, 1.1); ok(!hasStatus(e, 'legs'), 'gone');
});

test('legs: half as fast, and no leap or charge', () => {
  const w = world(), e = at(w);
  wound(w, e, 'legs');
  near(statusFactor(e, 'speed'), W.legs.speed, 1e-9); ok(isLame(e));
  const far = (lame) => {
    const u = createWorld({ seed: 6, scenario: 'empty', weapon: 'axe' }), r = spawnEnemy(u, 'pawn', v(0, 0, -14)), z = r.pos.z;
    if (lame) wound(u, r, 'legs');
    run(u, 1.2);
    return Math.abs(r.pos.z - z);
  };
  ok(far(true) < far(false) * 0.75, `it walks less far: ${far(true).toFixed(1)} against ${far(false).toFixed(1)} m`);
});

test('arms: its blows do half to her', () => {
  for (const scenario of ['enemy-slash', 'enemy-rook-stomp']) {
    const lost = (hurt) => {
      const w = createWorld({ seed: 2, scenario, weapon: 'axe' }), hp = w.player.hp;
      if (hurt) wound(w, w.enemies[0], 'arms');
      const ev = run(w, 8, (i, x) => { if (i > 0 && x.player.hp < hp) x.debug.freezeAI = true; return {}; });
      return ev.find((x) => x.type === 'playerHurt').amount;
    };
    near(lost(true) / lost(false), W.arms.damage, 1e-6, scenario);
  }
});

test('armour: every weapon hurts it half as much again, also a rook', () => {
  for (const type of ['pawn', 'rook']) for (const weapon of ['axe', 'whip', 'bow']) {
    const took = (hurt) => {
      const w = world(weapon), e = at(w, type), hp = e.hp;
      if (hurt) wound(w, e, 'armor');
      damageEnemy(w, e, { amount: 10, kind: 'light', weapon, from: w.player.pos });
      return hp - e.hp;
    };
    near(took(true) / took(false), W.armor.taken, 1e-6, `${type}, ${weapon}`);
  }
});

test('all three at once bring anyone down for a while, open to more damage, and the wounds are used up', () => {
  for (const type of ['pawn', 'rook', 'bishop']) {
    const w = world(), e = at(w, type);
    wound(w, e, 'legs'); wound(w, e, 'arms'); eq(e.state === 'dazed', false, `${type}: two are not enough`);
    ok(wound(w, e, 'armor'), type);
    eq(e.state, 'dazed'); ok(WOUNDS.every((k) => !hasStatus(e, k)), 'used up');
    const hp = e.hp;
    damageEnemy(w, e, { amount: 10, kind: 'throw', from: w.player.pos });
    near(hp - e.hp, 10 * W.open, 0.01, 'damage while it lies');
    ok(!wound(w, e, 'legs'), 'no new wound while it lies');
  }
});

test('the axe has four combos that stun, every other weapon has one', () => {
  for (const [id, w] of Object.entries(WEAPONS)) {
    const stuns = Object.values(w.moves).filter((m) => m.daze);
    eq(stuns.length, id === 'axe' ? 4 : 1, id);
    for (const m of stuns) ok(m.combo && m.opens === 'dazed', `${id}: ${m.combo}`);
  }
});
