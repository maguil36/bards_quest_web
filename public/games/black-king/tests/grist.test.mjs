// grist.test.mjs: the grist a broken statue bursts into and she takes (sim/grist.js, data/grist.js, ui/gristHud.js). Enemies
// never drop grist. The amounts, the flight to her, the room she has, the dead, the arena and the hills, the board that is
// full, the waves, and that the grist changes nothing about the fight.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, step, emptyInput, DT } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { hurtStatue } from '../sim/field.js';
import { dropGrist, createGrist, updateGrist } from '../sim/grist.js';
import { groundAt } from '../sim/ground.js';
import { GRIST } from '../data/grist.js';
import { STATUES } from '../data/field.js';
import { gristLimit, GRIST_IDS } from '../../switch/map/mapGrist.js';
import { v } from '../sim/vec.js';
import { gristLines, createGristHud, LINGER, FADE } from '../ui/gristHud.js';

const LIMIT = gristLimit('alexis', 'build');
const sum = (list) => list.reduce((n, x) => n + x, 0);
const mid = (w) => v(w.player.pos.x + w.player.up.x, w.player.pos.y + w.player.up.y, w.player.pos.z + w.player.up.z);
const distToMid = (w, piece) => Math.hypot(piece.pos.x - mid(w).x, piece.pos.y - mid(w).y, piece.pos.z - mid(w).z);
const takenOf = (events, grist) => sum(events.filter((e) => e.type === 'gristTaken' && e.grist === grist).map((e) => e.amount));
// Breaks a statue between steps (as sylladex.test does): its event is read by the grist at once, and the old events are cleared
// first, as a step would clear them.
const breakStatue = (w, s) => { w.events.length = 0; hurtStatue(w, s, 1e6); updateGrist(w, DT); };

test('every kind of statue has drops, and its pieces add up to the table', () => {
  eq(Object.keys(GRIST.drops).sort().join(','), Object.keys(STATUES.kinds).sort().join(','), 'a table for every kind');
  for (const [kind, lines] of Object.entries(GRIST.drops)) {
    const w = createWorld({ scenario: 'empty' });
    dropGrist(w, kind, v(0, 0, 0));
    eq(w.grist.pieces.length, lines.reduce((n, [, , pieces]) => n + pieces, 0), `${kind} pieces`);
    for (const [grist, amount] of lines) {
      eq(sum(w.grist.pieces.filter((p) => p.grist === grist).map((p) => p.amount)), amount, `${kind} ${grist}`);
    }
  }
  const none = createWorld({ scenario: 'empty' });
  dropGrist(none, 'dragon', v());
  eq(none.grist.pieces.length, 0, 'an unknown kind drops nothing');
});

test('breaking a statue bursts into its grist, and walking up to it takes it: held and the events agree', () => {
  const w = createWorld({ scenario: 'empty', seed: 2 });
  const s = w.field.statues[0];   // a rook
  run(w, 0.1);
  breakStatue(w, s);
  const events = w.events.slice();
  ok(events.some((x) => x.type === 'gristDrop' && x.count === GRIST.drops.rook.reduce((n, [, , p]) => n + p, 0)), 'the drop of every piece');
  const at0 = w.grist.pieces[0].pos;
  ok(Math.abs(at0.x - s.x) < 0.2 && Math.abs(at0.z - s.z) < 0.2, 'it bursts out of the statue');
  for (let i = 0; i < 4 && w.grist.pieces.length; i++) {
    const at = w.grist.pieces[0].pos;   // walk up to a piece that is still lying there
    w.player.pos = v(at.x, 0, at.z);
    events.push(...run(w, 3));
  }
  eq(w.grist.pieces.length, 0, 'every piece is taken');
  eq(w.grist.held.build, GRIST.drops.rook[0][1], 'held has the whole build');
  eq(sum(events.filter((x) => x.type === 'gristTaken').map((x) => x.amount)), sum(GRIST.drops.rook.map(([, a]) => a)), 'the events add up to the same');
  eq(takenOf(events, 'build'), w.grist.held.build, 'build: the events and held agree');
});

test('a killed pawn, rook or bishop drops no grist at all', () => {
  for (const type of ['pawn', 'rook', 'bishop']) {
    const w = createWorld({ scenario: 'empty', seed: 3 });
    const e = spawnEnemy(w, type, v(0, 0, -3));
    run(w, 0.1);
    e.hp = 0;
    const events = run(w, 0.3);
    ok(events.some((x) => x.type === 'enemyDied'), `${type} died`);
    ok(!events.some((x) => x.type === 'gristDrop' || x.type === 'gristTaken'), `${type}: no grist`);
    eq(w.grist.pieces.length, 0, `${type}: no pieces`);
  }
});

test('a piece does not fly before its wait, nor from beyond its pull', () => {
  const w = createWorld({ scenario: 'empty' });
  dropGrist(w, 'pawn', v(w.player.pos.x + 1, 0, w.player.pos.z));
  const piece = w.grist.pieces[0];   // followed step by step: it is taken soon after the wait, not before
  for (let i = 0; i < Math.round(GRIST.wait / DT) - 2; i++) {
    run(w, DT);
    ok(piece.speed === null, 'not before the wait');
  }
  run(w, 1.5);
  eq(w.grist.held.build, GRIST.drops.pawn[0][1], 'taken once the wait is over');

  const far = createWorld({ scenario: 'empty' });
  dropGrist(far, 'bishop', v(far.player.pos.x + 12, 0, far.player.pos.z));
  run(far, 3);
  ok(far.grist.pieces.length > 0, 'the pieces stay where they fell');
  ok(far.grist.pieces.every((p) => p.speed === null && distToMid(far, p) > GRIST.pull), 'none has come near enough to fly');
  eq(sum(GRIST.drops.bishop.map(([, a]) => a)), sum(far.grist.pieces.map((p) => p.amount)) + far.grist.held.build + far.grist.held.marble + far.grist.held.amethyst, 'nothing lost');
});

test('at the limit she takes nothing, and nothing is lost: the pieces stay on the board', () => {
  const w = createWorld({ scenario: 'empty', grist: { build: LIMIT } });
  eq(w.grist.held.build, LIMIT, 'the start grist stops at her limit');
  dropGrist(w, 'pawn', v(w.player.pos.x + 0.5, 0, w.player.pos.z));
  const builds = () => w.grist.pieces.filter((p) => p.grist === 'build').length;
  const before = builds();
  const events = run(w, 3);
  eq(w.grist.held.build, LIMIT, 'held stays at the limit');
  eq(takenOf(events, 'build'), 0, 'no build taken');
  eq(builds(), before, 'the build pieces are still there');
  ok(w.grist.pieces.filter((p) => p.grist === 'build').every((p) => p.speed === null), 'none flies to her when there is no room');
});

test('just under the limit only the room is added, and the rest stays on the board', () => {
  const w = createWorld({ scenario: 'empty', grist: { build: LIMIT - 7 } });
  dropGrist(w, 'pawn', v(w.player.pos.x + 0.5, 0, w.player.pos.z));
  const events = run(w, 4);
  eq(w.grist.held.build, LIMIT, 'held reaches the limit');
  eq(takenOf(events, 'build'), 7, 'only the room is taken');
  const left = sum(w.grist.pieces.filter((p) => p.grist === 'build').map((p) => p.amount));
  eq(left + 7, GRIST.drops.pawn[0][1], 'the rest of the 60 is still on the board');
});

test('nothing is taken while she is dead', () => {
  const w = createWorld({ scenario: 'empty' });
  w.player.state = 'dead';
  dropGrist(w, 'pawn', v(w.player.pos.x + 0.5, 0, w.player.pos.z));
  const events = run(w, 3);
  eq(takenOf(events, 'build'), 0, 'nothing taken');
  eq(w.grist.held.build, 0, 'held is still 0');
  ok(w.grist.pieces.length > 0, 'the pieces are still on the board');
});

test('the pieces stay inside the arena and end on the ground, also on a hill', () => {
  const w = createWorld({ scenario: 'wave-1' });
  w.debug.freezeAI = true;
  w.enemies.length = 0;
  const lim = 64 - 0.6;
  dropGrist(w, 'rook', v(lim + 2, 0, -lim));   // out at the corner, where the walls are
  dropGrist(w, 'pawn', v(31, 0, -27));         // on the hill of wave 1
  ok(groundAt(w, 31, -27) > 1, 'the hill stands');
  run(w, 4);
  ok(w.grist.pieces.length > 0, 'the pieces are on the board');
  for (const p of w.grist.pieces) {
    ok(Math.abs(p.pos.x) <= lim + 1e-9 && Math.abs(p.pos.z) <= lim + 1e-9, 'inside the arena');
    ok(p.landed, 'it has landed');
    near(p.pos.y, groundAt(w, p.pos.x, p.pos.z) + GRIST.lies, 1e-6, 'on the ground');
  }
});

test('over GRIST.most there is one piece of each kind a statue drops, not the whole table', () => {
  const w = createWorld({ scenario: 'empty' });
  w.grist.pieces.length = 0;
  for (let i = 0; i < GRIST.most; i++) w.grist.pieces.push({ grist: 'gold', amount: 1, landed: true, pos: v(), vel: v() });
  dropGrist(w, 'rook', v());
  eq(w.grist.pieces.length - GRIST.most, 3, 'one of each of the three kinds');
  eq(w.grist.pieces.slice(GRIST.most).map((p) => p.amount).join(','), '120,40,15', 'the whole amounts');
});

test('a wave restart keeps her grist and the pieces on the board', () => {
  const w = createWorld({ scenario: 'wave-1', grist: { build: 300 } });
  w.debug.freezeAI = true;
  dropGrist(w, 'pawn', v(40, 0, 40));
  const pieces = w.grist.pieces.length;
  w.player.state = 'dead';
  for (let i = 0; i < 900 && w.player.state === 'dead'; i++) step(w, emptyInput());
  ok(w.player.state !== 'dead', 'the wave restarted her');
  eq(w.grist.held.build, 300, 'held kept');
  eq(w.grist.pieces.length, pieces, 'the pieces are kept');
});

test('the same seed gives the same fight with and without grist drops', () => {
  const fight = (drops) => {
    const saved = GRIST.drops;
    if (!drops) GRIST.drops = {};
    try {
      const w = createWorld({ scenario: 'wave-1', seed: 7 });
      hurtStatue(w, w.field.statues[0], 1e6);   // the same statue breaks in both runs
      run(w, 10);
      return w.enemies.map((e) => `${e.type}:${e.pos.x.toFixed(4)},${e.pos.z.toFixed(4)}:${e.state}`).join('|');
    } finally { GRIST.drops = saved; }
  };
  eq(fight(true), fight(false), 'the enemies end where they were');
});

test('the start grist comes through createWorld, clamped to her limits', () => {
  eq(createWorld({ scenario: 'empty' }).grist.held.build, 0, 'nothing by default');
  const w = createWorld({ scenario: 'empty', grist: { build: 99999, ruby: 12 } });
  eq(w.grist.held.build, LIMIT, 'clamped to the limit');
  eq(w.grist.held.ruby, 12, 'a kind she has');
  eq(Object.keys(w.grist.held).sort().join(','), [...GRIST_IDS].sort().join(','), 'every kind is there');
  const g = createGrist({ build: -5, nope: 3 }, 1);
  eq(g.held.build, 0, 'no negative grist');
});

test('a statue breaks once, in a world with a statue standing', () => {
  const w = createWorld({ scenario: 'empty' });
  const s = w.field.statues[1];
  breakStatue(w, s);
  breakStatue(w, s);
  eq(w.grist.pieces.length, sum(GRIST.drops[s.kind].map(([, , p]) => p)), 'one burst only');
});

test('the lines: one per kind, adding up while it is up, the newest last, a fifth pushes out the oldest', () => {
  let lines = [];
  lines = gristLines(lines, [{ type: 'gristTaken', grist: 'build', amount: 20, held: 20 }], 0);
  eq(lines.length, 1); eq(lines[0].added, 20); eq(lines[0].held, 20);
  lines = gristLines(lines, [{ type: 'gristTaken', grist: 'build', amount: 5, held: 25 }], 1);
  eq(lines.length, 1, 'the same kind adds to its line'); eq(lines[0].added, 25); eq(lines[0].held, 25);
  near(lines[0].left, LINGER - 1, 1e-9, 'it lingers from its last piece');
  for (const g of ['amber', 'gold', 'marble', 'ruby']) lines = gristLines(lines, [{ type: 'gristTaken', grist: g, amount: 1, held: 1 }], 0);
  eq(lines.map((l) => l.grist).join(','), 'amber,gold,marble,ruby', 'a fifth pushes out the oldest');
  lines = gristLines(lines, [], LINGER);
  eq(lines.length, 0, 'every line is gone after its linger');
  ok(FADE < LINGER, 'it fades before it goes');
});

test('the hud draws the line when grist is taken, and takes it away when it has gone', () => {
  const realDoc = globalThis.document;
  class El {
    constructor(tag) { this.tagName = tag; this.children = []; this.textContent = ''; this.className = ''; }
    append(...k) { this.children.push(...k); }
    replaceChildren(...k) { this.children = k; }
  }
  globalThis.document = { createElement: (tag) => new El(tag) };
  try {
    const parent = new El('div');
    const hud = createGristHud(parent);
    const root = parent.children[0];
    eq(root.children.length, 0, 'nothing shows before grist is taken');
    hud.update([{ type: 'gristTaken', grist: 'build', amount: 45, held: 1045 }], 1 / 60);
    eq(root.children.length, 1, 'one line');
    const line = root.children[0];
    eq(line.children[1].textContent, '+45', 'what came in');
    eq(line.children[2].textContent, 'TOTAL 1,045', 'her new total');
    hud.update([], LINGER + 1);
    eq(root.children.length, 0, 'the line is gone after its linger');
    hud.update([{ type: 'gristTaken', grist: 'ruby', amount: 3, held: 3 }], 0);
    hud.reset();
    eq(root.children.length, 0, 'a reset clears it');
  } finally { globalThis.document = realDoc; }
});
