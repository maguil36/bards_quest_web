// hands.test.mjs: her bare hands (sim/hands.js): when they come, what is locked meanwhile, and when they go; and the thrown axe
// (sim/throwAxe.js): it flies, sticks, falls, is nailed in, and comes back with a blow.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMove, swapWeapon, hurtPlayer } from '../sim/combat.js';
import { canHold, cycle, ready } from '../sim/hands.js';
import { hasStatus } from '../sim/statusEffects.js';
import { ammoOf } from '../sim/ammo.js';
import { WEAPONS, WEAPON_ORDER, HAND } from '../data/weapons.js';
import { TUNING } from '../data/tuning.js';
import { v } from '../sim/vec.js';
import { axeView } from '../ui/hud.js';

const world = (weapon) => { const w = createWorld({ seed: 4, scenario: 'empty', weapon }); w.debug.freezeAI = true; return w; };
const at = (w, z, type = 'pawn') => spawnEnemy(w, type, v(0, 0, z));
const types = (ev, type) => ev.filter((x) => x.type === type);
// Heavy held for `steps`, then let go: the throw.
const throwIt = (w, seconds = 1.6, steps = 45) => run(w, seconds, (i) => (i < steps ? { held: { heavy: true }, pressed: i ? {} : { heavy: true } } : {}));

test('with nothing missing her hands cannot be picked: not with 8, not with the wheel', () => {
  const w = world('axe');
  ok(!canHold(w, HAND));
  const ev = run(w, 0.3, { pressed: { weapon8: true } });
  eq(w.player.weapon, 'axe'); eq(types(ev, 'locked').length, 1, 'it says so');
  eq(cycle(w, 'axe', 1), 'whip'); eq(cycle(w, 'whip', -1), 'axe');
});

test('the last arrow or rocket puts her on her hands, and the empty weapon stays locked until it has ammo', () => {
  for (const id of ['bow', 'rpg']) {
    const w = world(id);
    at(w, -10);
    run(w, 0.05);
    ammoOf(w.player, id); w.player.ammo[id] = 1;
    run(w, 1.6, (i) => (i < 60 ? { held: { light: true }, pressed: i ? {} : { light: true } } : {}));
    eq(ammoOf(w.player, id), 0, `${id} is empty`);
    eq(w.player.weapon, HAND, `${id}: on her hands`);
    ok(!swapWeapon(w, id), 'locked'); eq(w.player.weapon, HAND);
    ok(!WEAPON_ORDER.includes(HAND) && cycle(w, 'axe', 1) === HAND, 'the wheel reaches her hands now');
    w.player.ammo[id] = 2;
    run(w, 1);
    eq(w.player.weapon, id, 'and back by itself');
  }
});

test('another weapon can still be picked meanwhile, and then nothing changes under her', () => {
  const w = world('axe');
  at(w, -6);
  throwIt(w);
  eq(w.player.weapon, HAND);
  ok(swapWeapon(w, 'whip')); run(w, 0.5);
  eq(w.player.weapon, 'whip');
  w.axe = null; run(w, 0.5);
  eq(w.player.weapon, 'whip', 'the axe is back, and she keeps the whip');
});

test('a tap of heavy is the chop; held, the axe flies, sticks in the first one it meets and wounds its legs', () => {
  const tap = world('axe'); at(tap, -1.6);
  eq(types(run(tap, 1.2, { pressed: { heavy: true } }), 'axeThrow').length, 0, 'a tap does not throw');
  const w = world('axe'), e = at(w, -8), behind = at(w, -11), hp = e.hp;
  const ev = throwIt(w, 1.8);
  eq(types(ev, 'axeThrow').length, 1); eq(types(ev, 'axeStuck').length, 1);
  eq(w.axe.state, 'stuck'); eq(w.axe.enemyId, e.id);
  ok(e.hp < hp && hasStatus(e, 'legs'), 'hurt and lame'); eq(behind.hp, behind.maxHp, 'it goes no further');
  ok(ev.some((x) => x.type === 'combo' && x.id === 'axe-me-anything'), 'named');
  ok(!ready(w, 'axe'), 'and the axe is gone from the deck');
});

test('a longer wind-up throws harder', () => {
  const lost = (steps) => { const w = world('axe'), e = at(w, -8, 'rook'); throwIt(w, 2.2, steps); return e.maxHp - e.hp; };
  ok(lost(90) > lost(40) * 1.2, `${lost(90)} against ${lost(40)}`);
});

test('a miss, or the death of the one it is in, leaves it on the floor; the Abuse button there picks it up', () => {
  const w = world('axe');
  throwIt(w, 3);
  eq(w.axe.state, 'floor', 'missed');
  const w2 = world('axe'), e = at(w2, -5);
  throwIt(w2);
  eq(w2.axe.state, 'stuck');
  e.hp = 0; e.state = 'dead';
  run(w2, 1.2);
  eq(w2.axe.state, 'floor', 'it fell out');
  w2.player.pos = v(w2.axe.pos.x, 0, w2.axe.pos.z + 1);
  const ev = run(w2, 0.4, { pressed: { abuse: true } });
  eq(types(ev, 'axeTaken').length, 1); eq(w2.axe, null); eq(w2.player.weapon, 'axe');
  ok(!types(ev, 'swing').length, 'no blow out of the floor');
});

test('Nail It: beside the one it is in, light drives it deeper; Give It Back: the Abuse button tears it out', () => {
  const w = world('axe'), e = at(w, -5, 'rook');
  throwIt(w);
  w.player.pos = v(0, 0, e.pos.z + 1.8); w.player.facing = v(0, 0, -1);
  let hp = e.hp, ev = run(w, 0.8, { pressed: { light: true } });
  ok(ev.some((x) => x.type === 'combo' && x.id === 'axe-nail-it'), 'Nail It'); ok(e.hp < hp, 'hurts');
  ok(w.axe.nailed, 'nailed'); eq(w.axe.state, 'stuck', 'and it stays in');
  run(w, 0.6);
  hp = e.hp; ev = run(w, 0.9, { pressed: { abuse: true } });
  ok(ev.some((x) => x.type === 'combo' && x.id === 'axe-give-it-back'), 'Give It Back');
  ok(e.hp < hp && hasStatus(e, 'armor'), 'with a blow that opens its armour');
  eq(w.axe, null); eq(w.player.weapon, 'axe');
});

test('a fraymotif brings the axe back to her', () => {
  const w = world('axe'); at(w, -6); throwIt(w);
  w.motif = { id: 'none' };
  try { run(w, 0.02); } catch (e) { /* a made-up fraymotif: only the axe matters */ }
  eq(w.axe, null);
});

test('her hands are the weakest weapon, with the worst guard, no launcher and one move that lifts', () => {
  const h = WEAPONS.hand;
  eq(h.start.launcher, undefined);
  for (const id of WEAPON_ORDER) ok(h.guard.window < WEAPONS[id].guard.window && h.guard.cost > WEAPONS[id].guard.cost, `worse than ${id}`);
  const up = Object.entries(h.moves).filter(([, m]) => m.opens === 'launched').map(([k]) => k);
  eq(up.join(), 'U1', 'only Uppercut lifts');
  // Damage a second of its strings on one enemy, charges at their best.
  const time = (m) => m.startup + m.active + (m.charge ? m.charge.full : 0), dmg = (m) => (m.shot ? m.shot.damage : m.damage * (m.hits || 1)) * (m.charge ? m.charge.mult : 1);
  const rate = (id, button) => {
    const ms = [1, 2, 3, 4].map((n) => WEAPONS[id].moves[button + n]).filter(Boolean);
    return (ms.reduce((a, m) => a + dmg(m), 0) * WEAPONS[id].power) / (ms.reduce((a, m) => a + time(m) + WEAPONS[id].cancel, 0) + ms[ms.length - 1].recovery);
  };
  for (const id of WEAPON_ORDER) for (const b of ['L', 'H']) ok(rate('hand', b) <= rate(id, b), `${b}: ${rate('hand', b).toFixed(1)} against the ${id}'s ${rate(id, b).toFixed(1)}`);
});

test('someone she strikes in the air hangs there half as long under her fists as under the whip', () => {
  const hang = (id) => {
    const w = world(id), e = at(w, -1.2);
    Object.assign(w.player, { grounded: false, pos: v(0, 3, 0) });
    Object.assign(e, { grounded: false, state: 'launched', pos: v(0, 3, -1.2) });
    startMove(w, 'A1', id);
    run(w, WEAPONS[id].moves.A1.startup + 0.05);
    return e.floatUntil - w.time;
  };
  ok(hang('hand') > 0 && hang('hand') < hang('whip') * 0.7, `${hang('hand')} s against ${hang('whip')} s`);
});

test('the parry window and the cost of a block are the weapon\'s own', () => {
  near(WEAPONS.axe.guard.window, 0.18); near(WEAPONS.ballAndChain.guard.window, 0.1); near(WEAPONS.hand.guard.window, 0.08);
  for (const id of [...WEAPON_ORDER, HAND]) ok(WEAPONS[id].guard.window <= 0.2 && WEAPONS[id].guard.cost >= 0.3, `${id}: the sword will have more`);
  ok(TUNING.avenge.parryWindow === undefined, 'one number for all is gone');
});

test('Judo takes a pawn over her shoulder and throws it into whoever stands behind her; a rook only takes the blow', () => {
  const w = world('hand'), e = at(w, -1.4), other = at(w, 5);
  startMove(w, 'J1', 'hand', { heavy: true, target: e });
  const ev = run(w, 1.4);
  ok(e.pos.z > w.player.pos.z + 2, `behind her: ${e.pos.z.toFixed(1)}`);
  ok(ev.filter((x) => x.type === 'hit' && x.enemyId === e.id).length >= 2, 'the grab and the throw');
  ok(['launched', 'dead', 'flinch'].includes(other.state) || other.pos.z > 5.2, `bowled over: ${other.state}`);
  const x = world('hand'), r = at(x, -1.8, 'rook'), z = r.pos.z;
  startMove(x, 'J1', 'hand', { heavy: true, target: r });
  ok(run(x, 1.4).some((h) => h.type === 'hit' && h.enemyId === r.id), 'the rook is hit');
  ok(Math.abs(r.pos.z - z) < 1, `the rook stays: ${r.pos.z.toFixed(1)}`);
});

test('the prompt for the thrown axe shows only beside it: pull it out of someone, or pick it up', () => {
  const w = world('axe'), e = at(w, -5);
  e.hp = e.maxHp = 1e5;
  eq(axeView(w, false), '', 'she has it');
  throwIt(w);
  eq(w.axe.state, 'stuck', 'in the pawn');
  w.player.pos = v(0, 0, 6);
  eq(axeView(w, false), '', 'too far');
  w.player.pos = v(0, 0, e.pos.z + 1.2);
  ok(axeView(w, false).endsWith('PULL OUT THE AXE'), axeView(w, false));
  eq(axeView(w, false, true), '', 'the Abuse prompt goes first');
  e.hp = 0; e.state = 'dead';
  run(w, 1.5);
  w.player.pos = v(w.axe.pos.x, 0, w.axe.pos.z + 0.8);
  ok(axeView(w, false).endsWith('PICK UP THE AXE'), `${w.axe.state}: ${axeView(w, false)}`);
});

test('dead with the axe out and nothing left to shoot, she starts the wave again with everything', () => {
  const w = createWorld({ seed: 4, scenario: 'wave-1', weapon: 'axe' });
  w.debug.freezeAI = true;
  throwIt(w);
  ok(w.axe, 'the axe is out');
  eq(w.player.weapon, HAND, 'on her hands');
  w.player.hp = 1;
  hurtPlayer(w, { amount: 50, from: v(0, 0, 1), sourceId: null });
  eq(w.player.state, 'dead', 'dead');
  run(w, 6);
  ok(w.player.state !== 'dead', 'back');
  eq(w.axe, null, 'the axe is hers again'); eq(w.player.weapon, 'axe', 'and in her hand'); eq(w.player.handFor, null, 'nothing missing');
});

test('fists, knees and elbows touch: whatever she starts from 2.5 m away ends at arm\'s length of its body', () => {
  for (const key of ['L1', 'H1', 'H2', 'FL', 'X1', 'AD', 'AS']) {
    const w = world('hand'), e = at(w, -2.5), air = key[0] === 'A';
    e.hp = e.maxHp = 1e5;
    if (air) Object.assign(w.player, { grounded: false, pos: v(0, 2.2, 0) });
    startMove(w, key, 'hand', { target: e });
    let hit = null;
    for (let i = 0; i < 60 && !hit; i++) if (run(w, 1 / 60).some((x) => x.type === 'hit')) hit = Math.hypot(e.pos.x - w.player.pos.x, e.pos.z - w.player.pos.z) - e.radius;
    ok(hit !== null && hit < 1.05, `${key}: ${hit === null ? 'no hit' : hit.toFixed(2)} m from its body`);
  }
});

