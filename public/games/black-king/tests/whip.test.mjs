// whip.test.mjs: what the whip holds. Disarming, dragging, hooking and slinging in zero gravity (sim/tow.js, sim/enemies/disarmed.js).
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMove, damageEnemy } from '../sim/combat.js';
import { v } from '../sim/vec.js';

const TYPES = ['pawn', 'shieldPawn', 'rangedPawn', 'leadPawn', 'bishop'];
const find = (ev, type) => ev.find((e) => e.type === type);
const speed = (a) => Math.hypot(a.vel.x, a.vel.y, a.vel.z);
function world(type, z = -3, freeze = true) {
  const w = createWorld({ seed: 3, scenario: 'empty' });
  w.debug.freezeAI = freeze;
  const e = spawnEnemy(w, type, v(0, 0, z));
  e.hp = e.maxHp = 1e5;
  return { w, e, p: w.player };
}
// In zero gravity, holding jump, with a speed.
function adrift(p, y, vel = v()) {
  Object.assign(p, { grounded: false, drifting: true, jumpWas: true, vel });
  p.pos.y = y;
}
const HOLD = { held: { jump: true } };

test('Sticky Fingers takes the weapon of every type but the rook; it fetches the weapon and fights on', () => {
  for (const type of TYPES) {
    const { w, e } = world(type, -3, false);
    e.shield = 0;
    startMove(w, 'D1', 'whip');
    const ev = run(w, 0.6);
    ok(find(ev, 'disarm') && e.dropped, `${type} disarmed`);
    const more = run(w, 9, () => { w.player.hp = 100; return {}; });
    ok(find(more, 'rearm') && !e.dropped, `${type} armed again`);
    ok(e.state !== 'disarmed', `${type} back in its own brain`);
  }
});

test('the whip knocks out like any other weapon, and still breaks them earlier than the others do', () => {
  const { w, e } = world('pawn', -2);
  e.hp = e.maxHp = 100;
  damageEnemy(w, e, { amount: 60, weapon: 'whip' });
  ok(e.broken && e.hp === 40, 'broken at 40 percent');
  damageEnemy(w, e, { amount: 60, weapon: 'whip' });
  eq(e.state, 'dead');
  const other = spawnEnemy(w, 'pawn', v(0, 0, -2));
  other.hp = other.maxHp = 100;
  damageEnemy(w, other, { amount: 60, weapon: 'axe' });
  ok(!other.broken, 'the axe has to go lower');
});

test('a disarmed enemy does not attack', () => {
  const { w, e } = world('pawn', -3, false);
  startMove(w, 'D1', 'whip');
  run(w, 0.5);
  let swung = 0;
  run(w, 6, () => { if (e.dropped) swung += w.events.filter((x) => x.type === 'windup' || x.type === 'enemySwing').length; return {}; });
  eq(swung, 0, 'no windup while the hands are empty');
});

test('against a shield Sticky Fingers takes the shield first', () => {
  const { w, e } = world('shieldPawn');
  startMove(w, 'D1', 'whip');
  run(w, 0.6);
  eq(e.shield, 0, 'shield gone');
  ok(!e.dropped, 'the sword stays');
});

test('a rook wins the tug of war: she lands at its feet, for a pull and for a disarm', () => {
  for (const key of ['H1', 'P1', 'D1', 'G1']) {
    const { w, e, p } = world('rook', -5);
    startMove(w, key, 'whip');
    run(w, 0.8);
    near(e.pos.z, -5, 0.1, `${key}: the rook stays`);
    ok(p.pos.z < -2.5, `${key}: she was reeled in (${p.pos.z.toFixed(2)})`);
    ok(!e.dropped && !p.tow, `${key}: nothing held`);
  }
});

test('Road Rash drags it behind her, hurts it, knocks others down, and ends by itself', () => {
  const { w, e, p } = world('pawn');
  const other = spawnEnemy(w, 'pawn', v(0.3, 0, 2));
  other.hp = other.maxHp = 1e5;
  startMove(w, 'G1', 'whip');
  run(w, 0.5);
  eq(e.state, 'towed', 'on the rope');
  const hp = e.hp;
  const ev = run(w, 2, { move: { x: 1, y: -0.4 }, look: v(0, 0, -1) });
  ok(p.pos.x > 5, 'she runs');
  ok(Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 4, 'it comes along');
  ok(e.hp < hp, 'the ground hurts');
  const after = run(w, 1.5);
  ok([...ev, ...after].some((x) => x.type === 'tow' && !x.on), 'let go');
  ok(e.state !== 'towed' && !e.drifting && !p.tow, 'free again');
});

test('Fetch throws the one she drags ahead of her', () => {
  const { w, e, p } = world('pawn');
  startMove(w, 'G1', 'whip');
  run(w, 0.6);
  const ev = run(w, 0.8, (i) => (i === 0 ? { pressed: { light: true } } : {}));
  ok(find(ev, 'sling'), 'slung');
  run(w, 0.6);
  ok(e.pos.z < p.pos.z - 6, `flew forward (${e.pos.z.toFixed(1)})`);
});

test('Grapple on a small one: both fly at each other by weight, and it comes along', () => {
  const { w, e, p } = world('pawn', -10);
  adrift(p, 5);
  startMove(w, 'Z1', 'whip');
  const ev = run(w, 0.3, HOLD);
  ok(find(ev, 'tow'), 'hooked');
  ok(p.vel.z < -2 && e.vel.z > 2, `towards each other (her ${p.vel.z.toFixed(1)}, it ${e.vel.z.toFixed(1)})`);
  run(w, 1.6, HOLD);
  ok(Math.hypot(e.pos.x - p.pos.x, e.pos.y - p.pos.y, e.pos.z - p.pos.z) < 5, 'in tow');
  ok(e.drifting && !e.grounded, 'it has no weight either');
});

test('Slingshot: the throw sends her the other way, and she can let herself drift on it', () => {
  const { w, e, p } = world('pawn', -6);
  adrift(p, 6);
  startMove(w, 'Z1', 'whip');
  run(w, 0.5, HOLD);
  p.vel = v();
  const ev = run(w, 0.7, (i) => ({ ...HOLD, look: v(1, 0, 0), pressed: { heavy: i === 0 } }));
  ok(find(ev, 'sling'), 'slung');
  ok(e.vel.x > 15, `it flies where she looks (${e.vel.x.toFixed(1)})`);
  ok(p.vel.x < -6, `she flies the other way (${p.vel.x.toFixed(1)})`);
  const x = p.pos.x, vx = p.vel.x;
  run(w, 0.5, HOLD);
  near(p.pos.x, x + vx * 0.5, 0.01, 'and keeps going');
});

test('hanging on to a rook swings her round it without losing speed, and letting go keeps the new direction', () => {
  const { w, e, p } = world('rook', -9);
  adrift(p, 2, v(6, 0, 0));
  startMove(w, 'Z1', 'whip', { heavy: true });
  const both = { held: { jump: true, heavy: true } };
  run(w, 0.35, both);
  ok(p.tow && p.tow.anchor, 'hanging on');
  const s0 = speed(p);
  ok(s0 > 15, `pulled towards it (${s0.toFixed(1)})`);
  let turned = 0, last = Math.atan2(p.vel.x, p.vel.z), taut = 0;
  run(w, 1.4, () => {
    const a = Math.atan2(p.vel.x, p.vel.z);
    let d = a - last; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
    turned += Math.abs(d); last = a;
    taut = Math.max(taut, Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z));
    return both;
  });
  ok(turned > 0.8, `her path bends round it (${turned.toFixed(2)} rad)`);
  near(speed(p), s0, 1.5, 'no speed lost');
  ok(taut < 10, 'the rope holds');
  const off = run(w, 0.05, HOLD);
  ok(off.some((x) => x.type === 'tow' && !x.on), 'let go');
  const keep = { ...p.vel };
  run(w, 0.3, HOLD);
  near(p.vel.x, keep.x, 1e-6, 'vx kept'); near(p.vel.z, keep.z, 1e-6, 'vz kept');
});

test('a hit on her, a swap or its death lets go, and nothing keeps floating', () => {
  const ends = [(w) => w.player.state = 'hurt', (w) => w.player.weapon = 'axe', (w, e) => { e.hp = 0; }];
  for (const end of ends) {
    const { w, e, p } = world('pawn', -4);
    adrift(p, 4);
    startMove(w, 'Z1', 'whip');
    run(w, 0.3, HOLD);
    ok(p.tow, 'held');
    end(w, e);
    run(w, 0.1, HOLD);
    ok(!p.tow && !e.drifting && e.state !== 'towed', 'free');
    run(w, 2.5);
    ok(e.grounded, 'it fell');
  }
});

test('every type survives being hooked, dragged, slung and robbed in a row with no NaN', () => {
  for (const type of [...TYPES, 'rook']) {
    const { w, e, p } = world(type, -5, false);
    w.debug.god = true;
    run(w, 25, (i) => ({ held: { jump: i % 200 > 20, heavy: i % 90 < 40 }, pressed: { jump: i % 200 === 5 || i % 200 === 20, heavy: i % 45 === 0, light: i % 45 === 20 }, move: { x: Math.sin(i / 50), y: Math.cos(i / 70) } }));
    for (const a of [e, p]) ok([a.pos, a.vel, a.facing].every((q) => Number.isFinite(q.x + q.y + q.z)), `${type} finite`);
    ok(Math.abs(p.pos.x) <= 42 && Math.abs(p.pos.z) <= 42 && p.pos.y < 26, 'inside the arena');
  }
});

test('a raised shield stops the pull of a heavy; light into heavy tears it off, and then the pull brings the enemy in', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.debug.freezeAI = true;
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -6));
  run(w, 1.2, { pressed: { heavy: true } });
  eq(e.shield, 6, 'a heavy alone does nothing to it');
  ok(Math.hypot(e.pos.x - w.player.pos.x, e.pos.z - w.player.pos.z) > 3.5, `and does not pull it (${-e.pos.z} m)`);
  run(w, 1);
  e.pos = v(0, 0, w.player.pos.z - 4); e.vel = v(); e.facing = v(0, 0, 1);
  const ev = run(w, 1.6, (i) => (i === 0 ? { pressed: { light: true } } : i === 20 ? { pressed: { heavy: true } } : {}));
  ok(ev.some((x) => x.type === 'shieldTaken' && x.enemyId === e.id), 'Come Here takes it');
  eq(e.shield, 0, 'no shield left');
  e.pos = v(0, 0, w.player.pos.z - 5); e.vel = v(); e.facing = v(0, 0, 1);
  startMove(w, 'H1', 'whip', { heavy: true });
  run(w, 1.2);
  ok(Math.hypot(e.pos.x - w.player.pos.x, e.pos.z - w.player.pos.z) < 2, `the next H1 pulls it in (${-e.pos.z} m)`);
});
