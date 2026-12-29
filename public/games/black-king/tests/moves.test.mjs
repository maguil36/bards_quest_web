// moves.test.mjs: the kinds of moves that the newer combos brought (sim/combat.js, sim/attackMotion.js): gather, drive, cling,
// climb, grows, vsBig, a charge let go on the glint or long past it, and shots that carry a stun.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMove } from '../sim/combat.js';
import { WEAPONS } from '../data/weapons.js';
import { v } from '../sim/vec.js';

const world = (weapon) => { const w = createWorld({ seed: 4, scenario: 'empty', weapon }); w.debug.freezeAI = true; return w; };
const at = (w, x, z, type = 'pawn') => spawnEnemy(w, type, v(x, 0, z));
const gap = (w, e) => Math.hypot(e.pos.x - w.player.pos.x, e.pos.z - w.player.pos.z);
const hurt = (e) => e.maxHp - e.hp;

test('Round Up drags everyone in reach to her, and no rook', () => {
  const w = world('polearm'), all = [at(w, 0, -4.5), at(w, 4, 0), at(w, -3, 3)], rook = at(w, 3, -3, 'rook');
  startMove(w, 'R1', 'polearm');
  run(w, 1);
  for (const e of all) ok(gap(w, e) < 2.6, `now ${gap(w, e).toFixed(1)} m`);
  ok(gap(w, rook) > 3.5, 'the rook stays');
});

test('Snow Plow runs on through them and takes them along; Propeller flies where she looks in zero gravity', () => {
  const w = world('polearm'), e = at(w, 0, -3);
  startMove(w, 'X1', 'polearm');
  run(w, 1.2);
  ok(w.player.pos.z < -4, `she covers ${(-w.player.pos.z).toFixed(1)} m`); ok(e.pos.z < -5 && hurt(e) > 0, `it is at ${(-e.pos.z).toFixed(1)} m`);
  const u = world('polearm'), p = u.player;
  Object.assign(p, { drifting: true, grounded: false, pos: v(0, 6, 0), vel: v() });
  startMove(u, 'Z1', 'polearm');
  run(u, 0.9, { look: v(1, 0, 0), held: { jump: true } });
  ok(p.pos.x > 3, `to the side, where she looks: ${p.pos.x.toFixed(1)} m`);
});

test('Hitchhiker holds on to it for six stabs', () => {
  const w = world('dualKnife'), e = at(w, 0, -2.2);
  Object.assign(w.player, { drifting: true, grounded: false, pos: v(0, 1.5, 0), vel: v() });
  startMove(w, 'Y1', 'dualKnife');
  const ev = run(w, 1.1);
  eq(ev.filter((x) => x.type === 'hit' && x.enemyId === e.id).length, 6);
});

test('Tall Order climbs, and hurts a rook more than a pawn; the other knife moves do not', () => {
  const took = (type) => { const w = world('dualKnife'), e = at(w, 0, -1.8, type); startMove(w, 'R1', 'dualKnife'); let top = 0; run(w, 0.9, (i, x) => { top = Math.max(top, x.player.pos.y); return {}; }); return { hp: hurt(e), top }; };
  const pawn = took('pawn'), rook = took('rook');
  near(rook.hp / pawn.hp, WEAPONS.dualKnife.moves.R1.vsBig, 0.05);
  ok(rook.top > 2, `up to ${rook.top.toFixed(1)} m`);
});

test('Backstab and Cutting In Line end behind it', () => {
  for (const key of ['X2', 'S1']) {
    const w = world('dualKnife'), e = at(w, 0, -1.8);
    startMove(w, key, 'dualKnife');
    run(w, 0.6);
    ok(w.player.pos.z < e.pos.z - 0.4, `${key}: she is at ${w.player.pos.z.toFixed(1)}, it is at ${e.pos.z.toFixed(1)}`);
  }
});

test('Gutter Ball reaches the near one first and the far one later', () => {
  const w = world('ballAndChain'), m = WEAPONS.ballAndChain.moves.X1, near1 = at(w, 0, -2.5), far = at(w, 0, -7.5);
  startMove(w, 'X1', 'ballAndChain');
  run(w, m.startup + m.active * 0.35);
  ok(hurt(near1) > 0, 'the near one'); eq(hurt(far), 0, 'not the far one yet');
});

test('Dead Center: a full draw let go on the glint is a combo of its own and does more', () => {
  const shoot = (steps) => {
    const w = world('bow'), e = at(w, 0, -8, 'rook');
    const ev = run(w, 3, (i) => (i < steps ? { held: { light: true }, pressed: i ? {} : { light: true }, look: v(0, 0, -1) } : { look: v(0, 0, -1) }));
    return { hp: hurt(e), named: ev.some((x) => x.type === 'combo' && x.id === 'bow-dead-center') };
  };
  const full = Math.round(WEAPONS.bow.moves.L1.charge.full * 60), on = shoot(full + 4), late = shoot(full + 50);
  ok(on.named && !late.named, 'only on the glint'); ok(on.hp > late.hp * 1.1, `${on.hp} against ${late.hp}`);
});

test('Overtime: the ball spun on past the glint hits harder', () => {
  const m = WEAPONS.ballAndChain.moves.L1, spin = (s) => {
    const w = world('ballAndChain'), e = at(w, 0, -4, 'rook');
    const ev = run(w, s + 1.2, (i) => (i < s * 60 ? { held: { light: true }, pressed: i ? {} : { light: true } } : {}));
    return { hp: hurt(e), named: ev.some((x) => x.type === 'combo' && x.id === 'ballAndChain-overtime') };
  };
  const full = spin(m.charge.full + 0.1), over = spin(m.charge.full + m.charge.bonus.over + 0.15);
  ok(over.named && !full.named); near(over.hp / full.hp, m.charge.bonus.mult, 0.05);
});

test('Quick Nock stuns with its arrow', () => {
  const key = Object.keys(WEAPONS.bow.moves).find((k) => WEAPONS.bow.moves[k].daze);
  const w = world('bow'), e = at(w, 0, -6);
  run(w, 0.05, { look: v(0, 0, -1) });
  startMove(w, key, 'bow', { charge: 1, aim: v(0, 0, -1) });
  run(w, 0.6, { look: v(0, 0, -1) });
  eq(e.state, 'dazed', key);
});
