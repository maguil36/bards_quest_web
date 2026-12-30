// field.test.mjs: the battlefield's floor and what stands on it (data/field.js, sim/ground.js, sim/field.js): the hills and
// the walk over them, the things that land on a hill, launch pads, statues, and the board that changes from wave to wave.
// Sim only.
import { TUNING } from '../data/tuning.js';
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, step, emptyInput, DT } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMove } from '../sim/combat.js';
import { disarm } from '../sim/enemies/disarmed.js';
import { throwAxe } from '../sim/throwAxe.js';
import { spawnProjectile, explodeAt } from '../sim/projectiles.js';
import { spendAmmo } from '../sim/ammo.js';
import { groundAt, STEEPEST } from '../sim/ground.js';
import { layoutFor, hurtStatue } from '../sim/field.js';
import { startWave } from '../sim/waves.js';
import { HILLS, HILL_TIME, PADS, STATUES, OPEN } from '../data/field.js';
import { v } from '../sim/vec.js';

const H = TUNING.arena.half, WALL = TUNING.arena.wallHeight;
const fresh = () => createWorld({ seed: 5, scenario: 'empty' });
const seconds = (s) => Math.round(s / DT);
// The hills by place, so the tests do not depend on the order of data/field.js.
const hillIndex = (x, z) => HILLS.findIndex((h) => h.x === x && h.z === z);
const stands = (hill, n) => hill.up.some(([a, b]) => n >= a && n <= b);
// The hill the walks use: it stands in wave 1, with its foot 21+ m from the middle and well clear of the walls.
const HILL = hillIndex(31, -27);
// The first statue in data/field.js: a rook at (25, -9), clear of every hill and pad.
const statueOf = (w) => w.field.statues[0];
// The first launch pad, at (24, 6).
const PAD = PADS.at[0];
const walk = (look) => ({ move: { x: 0, y: 1 }, look: v(look.x, look.y, look.z) });
const plain = (o) => ({ ...emptyInput(), ...o });
// Plays `secs` s with the input from `make(i, world)`; `check(world)` looks at the world after each step.
function drive(w, secs, make, check = () => {}) {
  for (let i = 0; i < seconds(secs); i++) {
    step(w, plain(make(i, w)));
    check(w);
  }
  return w;
}
// Her walking over the hill: how far above the floor under her she is at every step, and whether she is grounded.
function overHill(w, secs, input) {
  const p = w.player, s = { sunk: 0, worstSink: 0, over: 0, worstOver: 0, air: 0, maxGround: 0 };
  drive(w, secs, () => input, () => {
    const dy = p.pos.y - groundAt(w, p.pos.x, p.pos.z);
    if (dy < -1e-6) s.sunk++;
    s.worstSink = Math.min(s.worstSink, dy);
    if (dy > 0.05) s.over++;
    s.worstOver = Math.max(s.worstOver, dy);
    if (!p.grounded) s.air++;
    s.maxGround = Math.max(s.maxGround, groundAt(w, p.pos.x, p.pos.z));
  });
  return s;
}

test('the floor is 0 in the middle, out to OPEN m from the centre', () => {
  const w = fresh();
  for (let x = -OPEN; x <= OPEN; x += 1) {
    for (let z = -OPEN; z <= OPEN; z += 1) {
      if (Math.hypot(x, z) <= OPEN) eq(groundAt(w, x, z), 0, `at ${x}, ${z}`);
    }
  }
});

test('the strip along each wall is flat: 0 from half - 2 to half, with the hills as they are in wave 1', () => {
  const w = fresh();
  for (let s = H - 2; s <= H; s += 0.5) {
    for (let t = -H; t <= H; t += 1) {
      eq(groundAt(w, s, t), 0, `at x ${s}, z ${t}`);
      eq(groundAt(w, -s, t), 0, `at x ${-s}, z ${t}`);
      eq(groundAt(w, t, s), 0, `at x ${t}, z ${s}`);
      eq(groundAt(w, t, -s), 0, `at x ${t}, z ${-s}`);
    }
  }
});

test('with every hill standing, the strip along each wall is flat too', () => {
  // Hill 7 (at 52.5, 0) has its foot reaching 61 m out, just short of the 2 m strip that starts at 62 m.
  const w = fresh();
  w.field.hills.forEach((h) => { h.now = 1; });
  for (let s = H - 2; s <= H; s += 0.5) {
    for (let t = -H; t <= H; t += 1) {
      eq(groundAt(w, s, t), 0, `at x ${s}, z ${t}`);
      eq(groundAt(w, t, s), 0, `at x ${t}, z ${s}`);
    }
  }
});

test('a hill that stands is high on its top; a hill that has sunk is 0 on its middle; half risen is half high', () => {
  const w = fresh();
  const up = HILL, down = hillIndex(52.5, 0);
  ok(w.field.hills[down].now === 0, 'the hill at 54, 0 has sunk in wave 1');
  near(groundAt(w, HILLS[up].x, HILLS[up].z), HILLS[up].high, 1e-9, 'top of a standing hill');
  eq(groundAt(w, HILLS[down].x, HILLS[down].z), 0, 'middle of a sunk hill');
  w.field.hills[up].now = 0.5;
  near(groundAt(w, HILLS[up].x, HILLS[up].z), HILLS[up].high / 2, 1e-9, 'half risen: half high');
});

test('no two hills overlap: the distance between their middles is at least the two feet', () => {
  for (let i = 0; i < HILLS.length; i++) {
    for (let j = i + 1; j < HILLS.length; j++) {
      const a = HILLS[i], b = HILLS[j], d = Math.hypot(a.x - b.x, a.z - b.z);
      ok(d >= a.foot + b.foot, `hills ${i} and ${j}: ${d.toFixed(2)} m apart, feet ${a.foot} + ${b.foot}`);
    }
  }
});

test('no hill foot comes nearer than OPEN m to the centre, and none passes 1.5 m inside a wall', () => {
  for (const [i, h] of HILLS.entries()) {
    const reach = Math.hypot(h.x, h.z) - h.foot;
    ok(reach >= OPEN, `hill ${i}: foot reaches ${reach.toFixed(2)} m from the centre, least is ${OPEN}`);
    ok(Math.abs(h.x) + h.foot <= H - 1.5 && Math.abs(h.z) + h.foot <= H - 1.5, `hill ${i} passes the wall line`);
  }
});

test('the steepest slope is under 0.65 m per m', () => {
  ok(STEEPEST < 0.65, `STEEPEST ${STEEPEST.toFixed(3)}`);
});

test('she walks over a hill at normal speed: from the foot, over the top and down the far side, always on the ground', () => {
  const w = fresh(), h = HILLS[HILL], p = w.player;
  p.pos = v(h.x, 0, h.z - h.foot - 3);
  const s = overHill(w, 9, walk(v(0, 0, 1)));
  eq(s.sunk, 0, `steps under the floor (worst ${s.worstSink.toFixed(4)} m)`);
  eq(s.over, 0, `steps over the floor by more than 0.05 m (worst ${s.worstOver.toFixed(4)} m)`);
  eq(s.air, 0, 'steps not grounded');
  ok(s.maxGround > h.high - 0.01, `reached the top (${s.maxGround.toFixed(2)} m)`);
  ok(p.pos.z > h.z + h.foot, `past the far foot (z ${p.pos.z.toFixed(1)})`);
});

test('she sprints over the same hill and stays on the ground too', () => {
  const w = fresh(), h = HILLS[HILL], p = w.player;
  p.rage = 100;   // the sprint needs Rage, as in movement.test.mjs
  p.pos = v(h.x, 0, h.z - h.foot - 3);
  const s = overHill(w, 6, { move: { x: 0, y: 1 }, look: v(0, 0, 1), held: { ninja: true } });
  eq(s.sunk, 0, `steps under the floor (worst ${s.worstSink.toFixed(4)} m)`);
  eq(s.over, 0, `steps over the floor by more than 0.05 m (worst ${s.worstOver.toFixed(4)} m)`);
  eq(s.air, 0, 'steps not grounded');
  ok(p.pos.z > h.z + h.foot, `past the far foot (z ${p.pos.z.toFixed(1)})`);
});

test('a pawn that walks over a hill stays on the ground', () => {
  const w = fresh(), h = HILLS[HILL];
  w.debug.god = true;   // she stands still on the far side, and the pawn walks up to her
  w.player.pos = v(h.x, 0, h.z + h.foot + 4);
  const pawn = spawnEnemy(w, 'pawn', v(h.x, 0, h.z - h.foot - 4));
  let sunk = 0, over = 0, air = 0, worstSink = 0, worstOver = 0, maxGround = 0;
  drive(w, 10, () => ({}), () => {
    const g = groundAt(w, pawn.pos.x, pawn.pos.z), dy = pawn.pos.y - g;
    if (dy < -1e-6) sunk++;
    if (dy > 0.05) over++;
    worstSink = Math.min(worstSink, dy); worstOver = Math.max(worstOver, dy);
    if (!pawn.grounded) air++;
    maxGround = Math.max(maxGround, g);
  });
  ok(maxGround > h.high - 0.01, `walked up the hill (${maxGround.toFixed(2)} m)`);
  eq(sunk, 0, `steps under the floor (worst ${worstSink.toFixed(4)} m)`);
  eq(over, 0, `steps over the floor by more than 0.05 m (worst ${worstOver.toFixed(4)} m)`);
  eq(air, 0, 'steps not grounded');
});

test('a bishop spawned on a hill stands on its top, and when it flies it hovers over the hill', () => {
  const w = fresh(), h = HILLS[HILL];
  const e = spawnEnemy(w, 'bishop', v(h.x, 0, h.z));
  near(e.pos.y, h.high, 1e-6, 'stands on the top');
  let t = 0;
  while (e.state !== 'fly' && t < 20) { step(w, plain({})); t += DT; }
  ok(e.state === 'fly', `took off within 20 s (state ${e.state})`);
  let low = Infinity;
  drive(w, 2, () => ({}), () => {
    if (e.state === 'fly' && e.stateTime > 1) low = Math.min(low, e.pos.y - groundAt(w, e.pos.x, e.pos.z));
  });
  ok(low > 2, `hovers at least ${low.toFixed(2)} m over the ground under it`);
});

test('an arrow that flies into a hill slope sticks in the slope, not at y 0', () => {
  const w = fresh(), h = HILLS[HILL];
  spendAmmo(w, 'bow', 1);   // the shot is paid for, as fireShots does
  spawnProjectile(w, { owner: 'player', weapon: 'bow', type: 'arrow', pos: v(h.x, 2.5, h.z - h.foot - 2), vel: v(0, 0, 60), damage: 10, life: 3, headMult: 3 });
  run(w, 0.6);
  eq(w.stuck.length, 1, 'stuck');
  const a = w.stuck[0];
  near(a.pos.y, groundAt(w, a.pos.x, a.pos.z) + 0.05, 0.01, 'lies on the slope');
  ok(a.pos.y > 1, `height ${a.pos.y.toFixed(2)}`);
});

test('the thrown axe that hits a hill slope lies on it, not at y 0', () => {
  const w = fresh(), h = HILLS[HILL];
  Object.assign(w.player, { pos: v(h.x, 0, h.z - h.foot - 2), facing: v(0, 0, 1) });
  throwAxe(w, { target: null, def: {}, blow: null }, 5);
  run(w, 1.5);
  ok(w.axe && w.axe.state === 'floor', `axe state ${w.axe && w.axe.state}`);
  near(w.axe.pos.y, groundAt(w, w.axe.pos.x, w.axe.pos.z) + 0.12, 0.01, 'lies on the surface');
  ok(w.axe.pos.y > 0.5, `height ${w.axe.pos.y.toFixed(2)}`);
});

test('a weapon knocked from a pawn on a hill lands on the hill, not at y 0', () => {
  const w = fresh(), h = HILLS[HILL];
  w.debug.freezeAI = true;   // it stands still; the weapon still flies
  const e = spawnEnemy(w, 'pawn', v(h.x, 0, h.z));
  w.player.pos = v(h.x, 0, h.z + 3);   // the weapon is tossed toward her, so she stands on the top too
  ok(disarm(w, e), 'disarmed');
  run(w, 2.5);
  ok(e.dropped && e.dropped.landed, 'landed');
  const d = e.dropped.pos;
  near(d.y, groundAt(w, d.x, d.z) + 0.05, 0.01, 'lies on the surface');
  ok(groundAt(w, d.x, d.z) > 1, `on the hill (${groundAt(w, d.x, d.z).toFixed(2)} m high)`);
});

test('a launch pad throws her up when she stands free on it: vel.y is PADS.up, event padJump', () => {
  const w = fresh();
  w.player.pos = v(PAD.x, 0, PAD.z);
  w.player.grounded = true;
  const ev = run(w, DT);
  ok(ev.some((e) => e.type === 'padJump'), 'padJump event');
  near(w.player.vel.y, PADS.up - TUNING.player.gravity * DT, 0.02, 'thrown up at PADS.up');
});

test('a pad does not throw again within PADS.wait, and throws again as soon as it is ready', () => {
  const w = fresh(), p = w.player;
  const times = [];
  // She is put back on the pad every step, so only the wait can hold the next throw back.
  drive(w, 6, () => ({}), (world) => {
    Object.assign(p, { pos: v(PAD.x, groundAt(world, PAD.x, PAD.z), PAD.z), grounded: true, up: v(0, 1, 0), vel: v(0, 0, 0) });
    for (const e of world.events) if (e.type === 'padJump') times.push(e.time);
  });
  ok(times.length >= 3, `thrown ${times.length} times in 6 s`);
  for (let i = 1; i < times.length; i++) {
    const gap = times[i] - times[i - 1];
    ok(gap >= PADS.wait - 1e-9, `gap ${gap.toFixed(3)} s, least is ${PADS.wait}`);
    ok(gap < PADS.wait + 0.1, `gap ${gap.toFixed(3)} s: thrown again as soon as it is ready`);
  }
});

test('a launch costs no fall damage: she lands on the pad below the damage speed', () => {
  const w = fresh(), p = w.player;
  Object.assign(p, { pos: v(PAD.x, 0, PAD.z), grounded: true });
  const hp = p.hp;
  let top = 0;
  drive(w, 2.5, () => ({}), (world) => { top = Math.max(top, world.player.pos.y); });
  ok(top > 5, `went up (${top.toFixed(2)} m)`);
  eq(p.hp, hp, 'hp after the landing');
});

test('while she attacks, a launch pad does nothing', () => {
  const w = fresh(), p = w.player;
  startMove(w, 'D1', 'whip');
  ok(p.attack || p.state !== 'free', 'she is attacking');
  let thrown = 0;
  drive(w, 0.5, () => ({}), (world) => {
    Object.assign(world.player, { pos: v(PAD.x, groundAt(world, PAD.x, PAD.z), PAD.z), grounded: true, up: v(0, 1, 0) });
    thrown += world.events.filter((e) => e.type === 'padJump').length;
  });
  eq(thrown, 0, 'padJump events');
});

test('she cannot walk through a statue: she stays at least r + radius from its middle', () => {
  const w = fresh(), S = statueOf(w), min = S.r + TUNING.player.radius;
  w.player.pos = v(S.x, 0, S.z + 7);
  let closest = Infinity;
  drive(w, 3, () => walk(v(0, 0, -1)), (world) => {
    closest = Math.min(closest, Math.hypot(world.player.pos.x - S.x, world.player.pos.z - S.z));
  });
  ok(closest >= min - 0.01, `closest ${closest.toFixed(3)} m, least ${min.toFixed(3)} m`);
  ok(closest < min + 0.3, `she did reach it (closest ${closest.toFixed(3)} m)`);
});

test('she runs at a statue a little off its middle and slides round it', () => {
  const w = fresh(), S = statueOf(w), min = S.r + TUNING.player.radius, p = w.player;
  p.pos = v(S.x + 0.6, 0, S.z + 7);
  let closest = Infinity, pastX = null;
  drive(w, 3, () => walk(v(0, 0, -1)), (world) => {
    closest = Math.min(closest, Math.hypot(world.player.pos.x - S.x, world.player.pos.z - S.z));
    if (pastX === null && world.player.pos.z < S.z - S.r - 1) pastX = world.player.pos.x;
  });
  ok(closest >= min - 0.01, `closest ${closest.toFixed(3)} m, least ${min.toFixed(3)} m`);
  ok(pastX !== null, 'got past it: she slid round, she was not stopped');
  if (pastX !== null) ok(Math.abs(pastX - S.x) >= min - 0.05, `passed it ${Math.abs(pastX - S.x).toFixed(2)} m to the side`);
});

test('a shot hits the statue standing between her and an enemy behind it', () => {
  const w = fresh(), S = statueOf(w);
  w.debug.freezeAI = true;
  const e = spawnEnemy(w, 'pawn', v(S.x, 0, S.z - 6));
  spendAmmo(w, 'bow', 1);
  spawnProjectile(w, { owner: 'player', weapon: 'bow', type: 'arrow', pos: v(S.x, 1.2, S.z + 7), vel: v(0, 0, -60), damage: 10, life: 3, headMult: 3 });
  const ev = run(w, 0.4);
  ok(ev.some((x) => x.type === 'statueHit' || x.type === 'statueBreak'), 'the statue was hit');
  eq(S.hp, STATUES.hp - 10, 'the statue took the arrow');
  eq(e.hp, e.maxHp, 'the enemy behind it is untouched');
});

test('damage of STATUES.hp breaks a statue: event statueBreak, then she walks through it', () => {
  const w = fresh(), S = statueOf(w);
  ok(hurtStatue(w, S, STATUES.hp), 'broke');
  ok(w.events.some((e) => e.type === 'statueBreak' && e.id === S.id), 'statueBreak event');
  ok(S.brokenAt !== null, 'marked broken');
  w.player.pos = v(S.x, 0, S.z + 7);
  drive(w, 3, () => walk(v(0, 0, -1)));
  ok(w.player.pos.z < S.z - S.r - 1, `walked through it (z ${w.player.pos.z.toFixed(2)})`);
});

test('a blast hurts the statues it reaches, less further off, and no others', () => {
  const blast = { radius: 4, damage: 40 };
  const left = (gap) => { const w = fresh(), S = statueOf(w); explodeAt(w, v(S.x + S.r + gap, 1, S.z), blast, 'rpg', null); return S.hp; };
  eq(left(0), STATUES.hp - 40, 'at its foot: all of it');
  near(left(2), STATUES.hp - 30, 1e-6, '2 m off: three quarters');
  eq(left(4.5), STATUES.hp, 'out of reach: nothing');
});

test('a rook charging into a statue at speed breaks it', () => {
  const w = fresh(), S = statueOf(w);
  w.player.pos = v(-5, 0, 25);   // far from the charge
  const rook = spawnEnemy(w, 'rook', v(S.x, 0, S.z + 5));
  rook.state = 'charge';
  rook.ai.chargeDir = { x: 0, y: 0, z: -1 };
  rook.facing = v(0, 0, -1);
  const ev = run(w, 1);
  ok(ev.some((x) => x.type === 'statueBreak' && x.id === S.id), 'statueBreak from the charge');
  ok(S.brokenAt !== null, 'marked broken');
});

test('a broken statue stands again STATUES.back waves after it broke', () => {
  const w = fresh(), S = statueOf(w);
  startWave(w, 2);
  hurtStatue(w, S, STATUES.hp);
  eq(S.brokenAt, 2, 'broke in wave 2');
  layoutFor(w, 2 + STATUES.back - 1);
  ok(S.brokenAt !== null, 'still broken one wave before its time');
  w.events.length = 0;
  layoutFor(w, 2 + STATUES.back);
  eq(S.brokenAt, null, 'stands again');
  eq(S.hp, STATUES.hp, 'full health');
  ok(w.events.some((e) => e.type === 'statueBack' && e.id === S.id), 'statueBack event');
});

test('between waves the hills that leave the board sink over HILL_TIME s, and the ones that come up rise', () => {
  const w = fresh();   // wave 1's board: its hills are up already
  const moving = HILLS.map((h) => stands(h, 1) !== stands(h, 4));
  const moves = layoutFor(w, 4);
  eq(moves, moving.filter(Boolean).length, 'hills that move');
  const hm = w.events.filter((e) => e.type === 'hillMove');
  eq(hm.length, moves, 'a hillMove for each');
  for (const e of hm) eq(e.up, stands(HILLS[e.hill], 4), `hill ${e.hill}: up`);
  const sinking = HILLS.findIndex((h, i) => moving[i] && stands(h, 1));
  const rising = HILLS.findIndex((h, i) => moving[i] && !stands(h, 1));
  ok(sinking >= 0 && rising >= 0, 'the board has a hill to sink and one to rise');
  const hills = w.field.hills;
  drive(w, HILL_TIME / 2, () => ({}));
  near(hills[sinking].now, 0.5, 0.02, 'sinking, halfway');
  near(hills[rising].now, 0.5, 0.02, 'rising, halfway');
  drive(w, HILL_TIME / 2 + 0.2, () => ({}));
  eq(hills[sinking].now, 0, 'sunk');
  eq(hills[rising].now, 1, 'risen');
  hills.forEach((h, i) => { if (!moving[i]) eq(h.now, stands(HILLS[i], 4) ? 1 : 0, `hill ${i} stayed`); });
});

test('startWave on a fresh world puts that wave\'s hills in place at once, with no walk', () => {
  const w = fresh();
  startWave(w, 4);
  HILLS.forEach((h, i) => {
    const want = stands(h, 4) ? 1 : 0;
    eq(w.field.hills[i].now, want, `hill ${i} now`);
    eq(w.field.hills[i].to, want, `hill ${i} to`);
  });
  eq(w.events.filter((e) => e.type === 'hillMove').length, 0, 'no hillMove');
});

test('same seed and input give the same world with the field in it', () => {
  const play = () => {
    const w = createWorld({ seed: 9, scenario: 'empty' });
    startWave(w, 2);
    drive(w, 6, (i) => ({ move: { x: 0, y: 1 }, look: v(0, 0, 1), pressed: i % 120 === 0 ? { jump: true } : {} }));
    return JSON.stringify(w);
  };
  const a = play();
  eq(a, play(), 'two runs');
  ok(a.includes('"statues"') && a.includes('"hills"'), 'the field is in the world');
});
