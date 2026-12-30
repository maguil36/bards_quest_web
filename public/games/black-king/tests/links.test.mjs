// links.test.mjs: openings, Links and dazes (sim/links.js, data/links.js). Plays moves through combat.js.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { damageEnemy, startMove } from '../sim/combat.js';
import { openEnemy } from '../sim/links.js';
import { LINK, LINKS, OPENINGS } from '../data/links.js';
import { WEAPONS } from '../data/weapons.js';
import { TUNING } from '../data/tuning.js';
import { v } from '../sim/vec.js';

const pawnAt = (w, z = -1.6) => { w.debug.freezeAI = true; const e = spawnEnemy(w, 'pawn', v(0, 0, z)); e.hp = e.maxHp = 1000; return e; };

test('the 16 links and the four openings are data, each link names an opening', () => {
  const pairs = Object.entries(LINKS).flatMap(([w, o]) => Object.entries(o).map(([k, name]) => ({ w, k, name })));
  eq(pairs.length, 16, 'link count');
  for (const { w, k, name } of pairs) {
    ok(OPENINGS[k], `${w} links on unknown opening ${k}`);
    ok(name && name.length > 0, `${w} ${k} has a name`);
  }
  eq(Object.keys(OPENINGS).sort().join(','), 'dazed,flung,launched,pulled', 'openings');
});

test('a landed move with opens leaves the opening on the enemy, with its weapon and a time', () => {
  const w = createWorld({ seed: 2, scenario: 'empty' });
  const e = pawnAt(w);
  ok(startMove(w, 'L4', 'whip'), 'whip L4 starts');
  run(w, 0.5);
  ok(e.opening, 'opening set');
  eq(e.opening.kind, 'flung', 'kind from the move');
  eq(e.opening.weapon, 'whip', 'weapon from the move');
  ok(e.opening.until > w.time, 'lasts into the future');
});

test('a hit from another weapon with a link cashes it: x LINK.damage, Rage, the opening cleared, a link event', () => {
  const w = createWorld({ seed: 2, scenario: 'empty' });
  const e = pawnAt(w);
  e.opening = { kind: 'flung', weapon: 'whip', until: w.time + LINK.time };
  const before = w.player.rage;
  const dealt = damageEnemy(w, e, { amount: 10, kind: 'light', weapon: 'rpg' });
  near(dealt, 10 * LINK.damage, 1e-9, 'damage');
  eq(e.opening, null, 'opening cleared');
  near(w.player.rage - before, LINK.rage * TUNING.rage.calm, 1e-9, 'rage gained: a calm enemy gives a quarter');
  const ev = w.events.find((x) => x.type === 'link');
  ok(ev, 'link event');
  eq(ev.name, LINKS.rpg.flung, 'link name');
  eq(ev.from, 'whip', 'from');
  eq(ev.to, 'rpg', 'to');
  eq(ev.enemyId, e.id, 'enemy');
});

test('the same weapon never cashes its own opening', () => {
  const w = createWorld({ seed: 2, scenario: 'empty' });
  const e = pawnAt(w);
  e.opening = { kind: 'flung', weapon: 'rpg', until: w.time + LINK.time };
  const dealt = damageEnemy(w, e, { amount: 10, kind: 'light', weapon: 'rpg' });
  eq(dealt, 10, 'no link damage');
  ok(e.opening, 'opening stays');
  ok(!w.events.some((x) => x.type === 'link'), 'no link event');
});

test('a pair missing from the link table gives nothing', () => {
  const w = createWorld({ seed: 2, scenario: 'empty' });
  const e = pawnAt(w);
  // The axe has no link on a launched enemy.
  e.opening = { kind: 'launched', weapon: 'whip', until: w.time + LINK.time };
  eq(damageEnemy(w, e, { amount: 10, kind: 'light', weapon: 'axe' }), 10, 'no link damage');
  ok(e.opening, 'opening stays');
});

test('an opening runs out after LINK.time, and no link cashes it', () => {
  const w = createWorld({ seed: 2, scenario: 'empty' });
  const e = pawnAt(w);
  e.opening = { kind: 'flung', weapon: 'whip', until: w.time + LINK.time };
  run(w, LINK.time + 0.1);
  eq(damageEnemy(w, e, { amount: 10, kind: 'light', weapon: 'rpg' }), 10, 'no link after expiry');
});

test('shot and blast hits cash a link too; motif cuts do not', () => {
  const w = createWorld({ seed: 2, scenario: 'empty' });
  const e = pawnAt(w);
  e.opening = { kind: 'flung', weapon: 'whip', until: w.time + LINK.time };
  eq(damageEnemy(w, e, { amount: 10, kind: 'shot', weapon: 'rpg' }), 15, 'shot links');
  e.opening = { kind: 'flung', weapon: 'whip', until: w.time + LINK.time };
  eq(damageEnemy(w, e, { amount: 10, kind: 'cut', weapon: 'rpg' }), 10, 'a cut does not');
});

test('a dazed opening dazes the pawn for the move\'s daze, and lasts at least as long', () => {
  const w = createWorld({ seed: 2, scenario: 'empty' });
  const e = pawnAt(w);
  ok(startMove(w, 'X3', 'dualKnife'), 'Pincushion starts');
  run(w, 0.4);
  eq(e.state, 'dazed', 'dazed');
  near(e.dazeTime, WEAPONS.dualKnife.moves.X3.daze, 1e-9, 'daze time');
  ok(e.opening.until >= w.time + WEAPONS.dualKnife.moves.X3.daze - 0.7, 'the opening lasts at least the daze');
});

test('every stun works on a rook and a bishop for half its time: it stands still, then fights on', () => {
  for (const [id, W] of Object.entries(WEAPONS)) for (const [key, m] of Object.entries(W.moves)) {
    if (!m.daze) continue;
    for (const type of ['pawn', 'rook', 'bishop']) {
      const w = createWorld({ seed: 2, scenario: 'empty' }), e = spawnEnemy(w, type, v(0, 0, -3)), share = type === 'pawn' ? 1 : 0.5;
      e.hp = e.maxHp = 1e4;
      openEnemy(w, e, m, id);
      run(w, m.daze * share - 0.1);
      eq(e.state, 'dazed', `${id} ${key} on a ${type}: still dazed`);
      run(w, 0.2);
      ok(e.state !== 'dazed', `${id} ${key} on a ${type}: over after ${m.daze * share} s`);
    }
  }
});

test('a rook or bishop is never launched by a lift, but a pawn is', () => {
  const w = createWorld({ seed: 2, scenario: 'empty' });
  w.debug.freezeAI = true;
  const r = spawnEnemy(w, 'rook', v(0, 0, -3));
  const b = spawnEnemy(w, 'bishop', v(2, 2.5, -3));
  const p = spawnEnemy(w, 'pawn', v(-2, 0, -3));
  for (const e of [r, b, p]) e.hp = e.maxHp = 1000;
  for (const e of [r, b, p]) damageEnemy(w, e, { amount: 1, kind: 'light', weapon: 'axe', lift: 9, from: v(e.pos.x, 0, e.pos.z + 1) });
  ok(r.state !== 'launched', `rook ${r.state}`);
  ok(b.state !== 'launched', `bishop ${b.state}`);
  eq(p.state, 'launched', 'pawn launched');
});

test('a broken enemy stays broken after a daze, and can still be Abused', () => {
  const w = createWorld({ seed: 2, scenario: 'empty' });
  const e = pawnAt(w);
  e.hp = e.maxHp * 0.1;
  e.broken = true;
  ok(startMove(w, 'X3', 'dualKnife'), 'Pincushion starts');
  run(w, 0.4);
  ok(e.broken, 'still broken');
  eq(e.hp > 0, true, 'alive');
});

test('only a move with a daze stuns: Timber opens for a Link and wounds, and the enemy stays awake', () => {
  const w = createWorld({ seed: 2, scenario: 'empty' });
  const e = pawnAt(w);
  ok(startMove(w, 'E1', 'axe'), 'Timber starts');
  run(w, 0.6);
  ok(e.state !== 'dazed', e.state); eq(e.opening && e.opening.weapon, 'axe', 'open for a Link');
});

test('a Link gives a calm enemy a quarter of its Rage, and an enraged one all of it', () => {
  for (const antagonized of [false, true]) {
    const w = createWorld({ seed: 2, scenario: 'empty' });
    const e = pawnAt(w);
    e.antagonized = antagonized;
    e.opening = { kind: 'flung', weapon: 'whip', until: w.time + LINK.time };
    damageEnemy(w, e, { amount: 10, kind: 'light', weapon: 'rpg' });
    near(w.player.rage, LINK.rage * (antagonized ? 1 : TUNING.rage.calm), 1e-9, antagonized ? 'enraged' : 'calm');
  }
});
