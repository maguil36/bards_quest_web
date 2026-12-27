// feel.test.mjs: the rules of docs/game-black-king-feel.md that belong to no single weapon file: the whip that never
// kills, the axe that fells, the polearm against the big ones, air combos, quick targeting, and an Abuse nobody disturbs.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, step, emptyInput, DT } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { damageEnemy, startMove, hurtPlayer } from '../sim/combat.js';
import { startAbuse } from '../sim/abuse.js';
import { cutNotch } from '../sim/feller.js';
import { TUNING } from '../data/tuning.js';
import { WEAPONS } from '../data/weapons.js';
import { v } from '../sim/vec.js';

const world = (weapon, seed = 1) => { const w = createWorld({ seed, scenario: 'empty' }); w.player.weapon = weapon; return w; };
const count = (ev, type) => ev.filter((e) => e.type === type).length;

test('everyone looks on during an Abuse: rook, bishop, shooter, shield and an antagonized pawn. No blow, no shot, no spell', () => {
  const w = world('whip', 4);
  const around = [['rook', 0, -4], ['bishop', 6, -6], ['rangedPawn', -7, -6], ['shieldPawn', 2.5, 1.5], ['pawn', -2.5, 1.5], ['pawn', 0, 2.5]].map(([t, x, z]) => spawnEnemy(w, t, v(x, 0, z)));
  around[4].antagonized = true;
  run(w, 3, () => { w.player.hp = w.player.maxHp; return {}; });   // they are in the middle of it: some wind up, some shoot
  const victim = spawnEnemy(w, 'pawn', v(w.player.pos.x, 0, w.player.pos.z - 1));
  w.projectiles.length = 0;
  ok(startAbuse(w, victim, { forced: true }));
  step(w, emptyInput());
  const hp = w.player.hp, ev = [];
  while (w.player.state === 'abuse') { step(w, emptyInput()); ev.push(...w.events.map((e) => ({ ...e }))); }
  for (const t of ['windup', 'enemySwing', 'shot', 'cast', 'spell', 'playerHurt']) eq(count(ev, t), 0, t);
  ok(w.player.hp >= hp, 'unhurt');
  // And when it is over nobody is stuck with a strike it had booked before.
  run(w, 8, () => { w.player.hp = w.player.maxHp; return {}; });
  ok(around.some((e) => e.state !== 'act'), 'and the fight goes on');
});

test('the whip leaves everyone alive and ready for an Abuse', () => {
  for (const type of ['pawn', 'shieldPawn', 'rangedPawn', 'bishop', 'rook']) {
    const w = world('whip');
    w.debug.freezeAI = true;
    const e = spawnEnemy(w, type, v(0, 0, -1.8));
    e.shield = 0;
    for (let i = 0; i < 200 && !e.broken; i++) damageEnemy(w, e, { amount: 40, kind: 'light', weapon: 'whip', from: w.player.pos, canKill: true });
    ok(e.hp > 0 && e.state !== 'dead', `${type} lives`);
    ok(e.broken, `${type} is broken`);
  }
});

test('three notches fell: a pawn is thrown, a rook lies open and takes more', () => {
  const w = world('axe');
  w.debug.freezeAI = true;
  const p = spawnEnemy(w, 'pawn', v(0, 0, -1.8)), r = spawnEnemy(w, 'rook', v(4, 0, -1.8));
  for (const e of [p, r]) { cutNotch(w, e, 1, w.player.pos); eq(e.notches, 1); cutNotch(w, e, 1, w.player.pos); eq(e.notches, 2); cutNotch(w, e, 1, w.player.pos); eq(e.notches, 0, 'used up'); }
  eq(p.state, 'launched');
  eq(r.state, 'dazed');
  const hp = r.hp;
  damageEnemy(w, r, { amount: 10, kind: 'throw', from: w.player.pos });
  near(hp - r.hp, 10 * TUNING.feller.open, 0.01, 'damage while it lies');
});

test('a pawn does not stop the axe in mid-swing, a rook does', () => {
  for (const [type, stands] of [['pawn', true], ['rook', false]]) {
    const w = world('axe'), e = spawnEnemy(w, type, v(0, 0, -1.6));
    w.debug.freezeAI = true;
    ok(startMove(w, 'L1'));
    step(w, emptyInput());
    const hp = w.player.hp;
    hurtPlayer(w, { amount: 10, from: e.pos, sourceId: e.id });
    eq(w.player.state, stands ? 'attack' : 'hurt', type);
    if (stands) near(hp - w.player.hp, 10 * WEAPONS.axe.armour, 0.01, 'and it costs half');
  }
});

test('the polearm is for pawns: a rook takes about half', () => {
  const took = (type) => { const w = world('polearm'); w.debug.freezeAI = true; const e = spawnEnemy(w, type, v(0, 0, -1.8)), hp = e.hp; damageEnemy(w, e, { amount: 20, kind: 'light', weapon: 'polearm', from: w.player.pos }); return hp - e.hp; };
  near(took('rook') / took('pawn'), WEAPONS.polearm.vsBig, 0.01);
});

test('launch, hold, and she goes up too: every melee weapon but the ball strings blows in the air on the one she launched', () => {
  for (const id of ['whip', 'polearm', 'dualKnife', 'axe']) {
    const w = world(id), e = spawnEnemy(w, 'pawn', v(0, 0, -1.8));
    w.debug.freezeAI = true;
    e.hp = e.maxHp = 1e6;
    const ev = [], tick = (o) => { step(w, { ...emptyInput(), ...o }); ev.push(...w.events.map((x) => ({ ...x }))); };
    tick({ pressed: { heavy: true }, held: { heavy: true }, move: { x: 0, y: -1 } });
    for (let i = 0; i < 90 && w.player.attack?.key !== 'RS'; i++) tick({ held: { heavy: true } });
    eq(w.player.attack?.key, 'RS', `${id} rises`);
    let air = 0;
    for (let i = 0; i < 150; i++) { const before = ev.length; tick(i % 14 === 0 ? { pressed: { light: true } } : {}); air += ev.slice(before).filter((x) => x.type === 'hit' && x.enemyId === e.id && !w.player.grounded && e.pos.y > 0.5).length; }
    ok(air >= 2, `${id}: ${air} blows in the air`);
  }
});

test('the stick picks the next enemy at once, also in the middle of a string', () => {
  const w = world('dualKnife');
  w.debug.freezeAI = true;
  const a = spawnEnemy(w, 'pawn', v(0, 0, -1.6)), b = spawnEnemy(w, 'pawn', v(2.6, 0, 0));
  a.hp = a.maxHp = b.hp = b.maxHp = 1e6;
  const ev = run(w, 0.3, { pressed: { light: true } });
  ok(ev.some((e) => e.type === 'hit' && e.enemyId === a.id), 'the one ahead first');
  const after = run(w, 0.6, (i) => ({ pressed: i === 0 ? { light: true } : {}, move: { x: 1, y: 0 } }));
  ok(after.some((e) => e.type === 'hit' && e.enemyId === b.id), 'then the one at her side');
});

test('the lead pawn shows the order it gives', () => {
  const w = world('whip', 2);
  spawnEnemy(w, 'leadPawn', v(0, 0, -9));
  for (const x of [-3, -1, 1, 3]) spawnEnemy(w, 'pawn', v(x, 0, -6));
  const acts = [];
  let clip = null, seen = 0;
  for (let i = 0; i < 40 / DT; i++) {
    step(w, emptyInput());
    w.player.hp = w.player.maxHp;
    const lead = w.enemies.find((e) => e.type === 'leadPawn');
    if (lead.state === 'act' && lead.ai.act?.name === 'order') clip = lead.ai.act.clip;
    for (const e of w.events) if (e.type === 'order') { seen++; eq(clip.toLowerCase(), `quirk_order${e.order}`); acts.push(e.order); }
  }
  ok(seen >= 3 && new Set(acts).size >= 2, `orders: ${acts.join()}`);
});
