// ranged.test.mjs: the bow and the RPG. Shots, weak spots, aim mode, recoil, walls and ceilings, and the data links.
import { test, eq, ok, near, run, inStance } from './kit.mjs';
import { createWorld, emptyInput, step, DT } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { spawnProjectile } from '../sim/projectiles.js';
import { startMove, damageEnemy } from '../sim/combat.js';
import { v, len, norm, dot } from '../sim/vec.js';
import { aimedDir } from '../sim/ranged.js';
import { ENEMIES } from '../data/enemies.js';
import { ABUSES } from '../data/abuses.js';
import { WEAPONS } from '../data/weapons.js';
import { TUNING } from '../data/tuning.js';
import { CLIPS } from '../anims/index.js';
import { BOW_CLIPS } from '../anims/weapons/bow.js';
import { RPG_CLIPS } from '../anims/weapons/rpg.js';

const fresh = (weapon = 'bow', seed = 7) => {
  const w = createWorld({ seed, scenario: 'empty' });
  w.debug.freezeAI = true;
  w.player.weapon = weapon;
  return w;
};
const foe = (w, pos) => { const e = spawnEnemy(w, 'pawn', pos); e.up = v(0, 1, 0); return e; };
// Steps until a step's events match `stop`. Returns true if it did. Lets a test read her state on that step.
function runUntil(w, seconds, input, stop) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    const part = typeof input === 'function' ? input(i, w) || {} : i === 0 ? input : { ...input, pressed: {} };
    step(w, { ...emptyInput(), ...part });
    if (w.events.some(stop)) return true;
  }
  return false;
}
// Presses a button, holds it until the charge is ready (plus `extra` steps), and lets go. Returns the events.
// Hit-stop eats input, so the release is repeated until the charge has ended.
function holdUntilReady(w, button, events = [], extra = 6) {
  const tick = (input) => { step(w, { ...emptyInput(), ...input }); for (const e of w.events) events.push({ ...e }); };
  const charging = () => w.player.attack && w.player.attack.charging;
  const ready = () => !!(w.player.attack && w.player.attack.ready);
  tick({ pressed: { [button]: true }, held: { [button]: true } });
  // Wait for the charge to be ready. A press queued in a chain starts its charge later, so wait for that too.
  for (let i = 0; i < 600 && !ready() && (charging() || w.player.attack || i < 60); i++) tick({ held: { [button]: true } });
  for (let i = 0; i < extra; i++) tick({ held: { [button]: true } });
  for (let i = 0; i < 30 && charging(); i++) tick({});
  return events;
}
// One charged shot, then two seconds of nothing so it has finished.
function chargeShot(w, button, extra = 6) {
  const events = holdUntilReady(w, button, [], extra);
  for (let i = 0; i < 120; i++) { step(w, emptyInput()); for (const e of w.events) events.push({ ...e }); }
  return events;
}
// Charged presses one after another: each press lands during the move before it (a chain).
function drawSeq(w, buttons) {
  const events = [];
  for (const b of buttons) holdUntilReady(w, b, events);
  for (let i = 0; i < 120; i++) { step(w, emptyInput()); for (const e of w.events) events.push({ ...e }); }
  return events;
}
const isShot = (type) => (e) => e.type === 'shot' && e.shotType === type;
const swings = (ev) => ev.filter((e) => e.type === 'swing').map((e) => e.move);
const shotsOf = (ev, type = null) => ev.filter((e) => e.type === 'shot' && (!type || e.shotType === type));

test('an arrow to the head deals three times the damage and reports a weak spot', () => {
  const w = fresh();
  const e = foe(w, v(0, 0, -6));
  const head = v(0, 0.89 * e.height, -6);
  spawnProjectile(w, { owner: 'player', pos: v(0, 1.4, -2), vel: v(0, -0.0, -60), damage: 12, headMult: 3, life: 3 });
  // Put the arrow on the head line: start above the head and drop onto it.
  w.projectiles[0].pos = v(0, head.y, -2); w.projectiles[0].prev = v(0, head.y, -2);
  const ev = run(w, 0.2);
  eq(e.hp, 100 - 36, 'headshot damage');
  ok(ev.some((x) => x.type === 'weakspot' && x.enemyId === e.id), 'weakspot event');
});

test('an arrow to the body deals normal damage and no weak spot', () => {
  const w = fresh();
  const e = foe(w, v(0, 0, -6));
  spawnProjectile(w, { owner: 'player', pos: v(0, 0.8, -2), vel: v(0, 0, -60), damage: 12, headMult: 3 });
  const ev = run(w, 0.2);
  eq(e.hp, 88, 'body damage');
  ok(!ev.some((x) => x.type === 'weakspot'), 'no weak spot');
});

test('an arrow at 60 m/s does not tunnel through a pawn in one step', () => {
  const w = fresh();
  const e = foe(w, v(0, 0, -2.5));
  spawnProjectile(w, { owner: 'player', pos: v(0, 0.8, -1.8), vel: v(0, 0, -60), damage: 12, headMult: 1 });
  run(w, 0.05);
  ok(e.hp < 100, `pawn hp ${e.hp}`);
});

test('a rocket blast damages only the nearest pawn in its group; the others are knocked down', () => {
  const w = fresh('rpg');
  const a = foe(w, v(0, 0, -10));
  const b = foe(w, v(2, 0, -10));
  const c = foe(w, v(-2, 0, -11));
  spawnProjectile(w, { owner: 'player', pos: v(0, 0.9, -10), vel: v(0, 0, 0), damage: 0, life: 0.02, blast: { radius: 4.5, damage: 35 } });
  run(w, 0.1);
  ok(a.hp < 100, `nearest hp ${a.hp}`);
  eq(b.hp, 100, 'second pawn undamaged');
  eq(c.hp, 100, 'third pawn undamaged');
  ok(b.state !== 'idle' || b.vel.y > 0, `second pawn knocked (${b.state})`);
  ok(c.state !== 'idle' || c.vel.y > 0, `third pawn knocked (${c.state})`);
});
test('rocket blast damage falls off with distance', () => {
  const hurt = (z) => {
    const w = fresh('rpg');
    const e = foe(w, v(0, 0, z));
    spawnProjectile(w, { owner: 'player', pos: v(0, 0.8, -10), vel: v(0, 0, 0), damage: 0, life: 0.02, blast: { radius: 4.5, damage: 35 } });
    run(w, 0.1);
    return 100 - e.hp;
  };
  const near = hurt(-9.5), far = hurt(-6.5);
  ok(near > far && far > 0, `near ${near} should be above far ${far}, which is inside the radius`);
});
test('a rocket blast outside its radius leaves a pawn alone', () => {
  const w = fresh('rpg');
  const e = foe(w, v(0, 0, -15));
  spawnProjectile(w, { owner: 'player', pos: v(0, 0.8, -10), vel: v(0, 0, 0), damage: 0, life: 0.02, blast: { radius: 4.5, damage: 35 } });
  run(w, 0.1);
  eq(e.hp, 100, 'untouched');
});

test('a large enemy takes 1.5x from a blast', () => {
  const w = fresh('rpg');
  const e = foe(w, v(0, 0, -10));
  const saved = ENEMIES.pawn.large;
  try {
    ENEMIES.pawn.large = true;
    spawnProjectile(w, { owner: 'player', pos: v(0, 0.8, -10), vel: v(0, 0, 0), damage: 0, life: 0.02, blast: { radius: 4.5, damage: 35 } });
    run(w, 0.1);
  } finally { ENEMIES.pawn.large = saved; if (saved === undefined) delete ENEMIES.pawn.large; }
  near(e.hp, 100 - 52.5, 0.6, 'large hp');
});

test('a rocket never damages her, even right on top of her', () => {
  const w = fresh('rpg');
  spawnProjectile(w, { owner: 'player', pos: v(0, 0.9, 0), vel: v(0, 0, 0), damage: 0, life: 0.02, blast: { radius: 4.5, damage: 35 } });
  run(w, 0.1);
  eq(w.player.hp, w.player.maxHp, 'her hp');
});

test('a rocket is less accurate than an arrow on a small target at 25 m (200 seeded shots)', () => {
  const hits = { arrow: 0, rocket: 0 };
  // Direct hits: a 'hit' event of kind 'shot' on the target. Both fire their first light move (a quick shot).
  for (const [kind, weapon] of [['arrow', 'bow'], ['rocket', 'rpg']]) {
    for (let seed = 1; seed <= 200; seed++) {
      const w = fresh(weapon, seed);
      const e = foe(w, v(0, 0, -25));
      w.player.look = v(0, 0, -1);
      startMove(w, 'L1', weapon);
      const events = run(w, 1.6);
      if (events.some((x) => x.type === 'hit' && x.enemyId === e.id && x.kind === 'shot')) hits[kind]++;
    }
  }
  eq(hits.arrow, 200, 'arrow direct hits');
  ok(hits.rocket < hits.arrow / 2, `rocket direct hits ${hits.rocket} of 200`);
});
test('a tap on light with the bow fires nothing: the charge is cancelled', () => {
  const w = fresh('bow');
  foe(w, v(0, 0, -10));
  const ev = run(w, 1.2, (i) => (i === 0 ? { pressed: { light: true }, held: { light: true } } : i === 1 ? { held: {} } : {}));
  ok(ev.some((e) => e.type === 'chargeCancel'), 'charge cancelled');
  eq(shotsOf(ev).length, 0, 'no shot');
  eq(swings(ev).length, 0, 'no swing');
  ok(w.player.state === 'free', 'she is free');
});

test('a bow charge walks at its chargeWalk speed (half of run speed)', () => {
  const w = fresh('bow');
  run(w, 0.05, { pressed: { light: true }, held: { light: true }, look: v(0, 0, -1) });
  const z0 = w.player.pos.z;
  run(w, 1, { held: { light: true }, move: { x: 0, y: 1 }, look: v(0, 0, -1) });
  const dz = z0 - w.player.pos.z;
  ok(dz > 3.2 && dz < 4.1, `walked ${dz.toFixed(2)} m in 1 s (50% of 7.5 is 3.75)`);
});

test('a bow charge turns her to face the camera look', () => {
  const w = fresh('bow');
  run(w, 0.05, { pressed: { light: true }, held: { light: true } });
  run(w, 0.5, { held: { light: true }, look: v(1, 0, 0) });
  ok(w.player.facing.x > 0.95, `facing ${JSON.stringify(w.player.facing)}`);
});

test('a charge becomes ready at its min and full at its full time, and fires the drawn shot', () => {
  const w = fresh('bow');
  foe(w, v(0, 0, -10));
  const ev = chargeShot(w, 'light', 70);
  const start = ev.findIndex((e) => e.type === 'chargeReady');
  ok(start >= 0, 'chargeReady');
  ok(ev.some((e) => e.type === 'chargeFull'), 'chargeFull');
  eq(shotsOf(ev, 'arrow').length, 1, 'one arrow');
});

test('a fully charged bow shot deals three times the base damage', () => {
  const w = fresh('bow');
  const e = foe(w, v(0, 0, -10));
  const ev = chargeShot(w, 'light', 70);
  const hit = ev.find((x) => x.type === 'hit' && x.enemyId === e.id && x.kind === 'shot');
  ok(hit, 'the arrow hit');
  near(hit.amount, WEAPONS.bow.moves.L1.shot.damage * 3 * TUNING.weapon.base * WEAPONS.bow.power, 0.01, 'charged damage');
});

test('releasing a charged bow shot fires along the camera ray and hits what is under the crosshair', () => {
  const w = fresh('bow');
  const e = foe(w, v(0, 0, -12));
  chargeShot(w, 'light');
  ok(e.hp < 100, `the arrow reached the target (${e.hp})`);
});

// Her at height y in the air, falling at 2 m/s; the input runs for `seconds`. Her height and speed upward at the end.
function dropWith(weapon, seconds, input, start = () => {}) {
  const w = fresh(weapon);
  Object.assign(w.player, { grounded: false, pos: v(0, 20, 0), vel: v(0, -2, 0) });
  start(w);
  const states = new Set();
  run(w, seconds, (i) => { if (w.player.attack) states.add(w.player.attack.charging ? 'draw' : 'shot'); return input(i, w); });
  return { y: w.player.pos.y, vy: w.player.vel.y, states, w };
}

for (const weapon of ['bow', 'rpg']) {
  test(`the ${weapon} does not hold her up: drawing and shooting in the air she falls as she does with nothing pressed`, () => {
    const free = dropWith(weapon, 1, () => ({}));
    const drawn = dropWith(weapon, 1, (i) => ({ pressed: i === 0 ? { light: true } : {}, held: { light: true } }));
    ok(drawn.states.has('draw'), 'she drew');
    near(drawn.y, free.y, 1e-6, 'drawn: as far');
    near(drawn.vy, free.vy, 1e-6, 'drawn: as fast');
    if (weapon === 'bow') {
      const shot = dropWith('bow', 1, (i) => ({ pressed: i === 0 ? { light: true } : {}, held: { light: i < 30 } }));
      ok(shot.states.has('shot'), 'she shot');
      near(shot.y, free.y, 1e-6, 'shot: as far');
    } else {
      // The rocket pushes her straight back, so only the fall is compared.
      const w = fresh('rpg');
      Object.assign(w.player, { grounded: false, pos: v(0, 20, 0), vel: v(0, -2, 0) });
      const fired = runUntil(w, 1.5, (i) => ({ pressed: i === 0 ? { light: true } : {}, held: { light: i < 30 } }), isShot('rocket'));
      ok(fired, 'the rocket fired');
      const T = w.time;
      run(w, 0.3, {});
      const at = dropWith('rpg', T + 0.3, () => ({}));
      near(w.player.vel.y, at.vy, 0.5, 'shot: as fast as with nothing pressed');
      near(w.player.pos.y, at.y, 0.3, 'shot: as far');
    }
    const knock = dropWith(weapon, 0.4, (i) => ({ pressed: i === 0 ? { heavy: true } : {} }));
    ok(knock.vy < -5, `the knock with the ${weapon} too: ${knock.vy}`);
  });

  test(`the ${weapon} in zero gravity keeps her momentum, and with a drawn ${weapon} she drops as soon as it ends`, () => {
    const r = dropWith(weapon, 0.5, (i) => ({ pressed: i === 0 ? { light: true } : {}, held: { light: true, jump: true } }),
      (w) => { Object.assign(w.player, { drifting: true, jumpWas: true, vel: v(3, 0, 0) }); });
    ok(r.w.player.drifting && r.w.player.attack?.charging, `drifting with the ${weapon} drawn`);
    near(r.y, 20, 1e-6, 'no fall in zero gravity');
    near(r.w.player.vel.x, 3, 1e-6, 'her momentum stays');
    run(r.w, 0.5, { held: { light: true } });   // jump let go, the weapon still drawn
    ok(!r.w.player.drifting && r.w.player.attack?.charging, `out of it, the ${weapon} still drawn`);
    near(r.w.player.vel.y, -TUNING.player.gravity * 0.5, TUNING.player.gravity * 0.05, 'falling at full gravity');
  });
}

test('a press during a bow shot chains into the next drawn shot: L1, L2, L3', () => {
  const w = fresh('bow');
  foe(w, v(0, 0, -30));
  const ev = drawSeq(w, ['light', 'light', 'light']);
  eq(swings(ev).join(','), 'L1,L2,L3', 'swing order');
  eq(shotsOf(ev, 'arrow').length, 3, 'three arrows');
});

test('a quick shot goes to the locked enemy', () => {
  const w = fresh('bow');
  const e = foe(w, v(6, 0, -10));
  w.player.lockId = e.id;
  w.player.look = v(0, 0, -1);
  startMove(w, 'L1', 'bow');
  run(w, 0.3);
  const pr = w.projectiles[0] || null;
  ok(pr || e.hp < 100, 'a shot was fired');
  if (pr) ok(pr.vel.x > 0, `shot heads for the lock: vel ${JSON.stringify(pr.vel)}`);
});

test('a quick shot picks the enemy inside the small cone around the look', () => {
  const w = fresh('bow');
  const e = foe(w, v(1.2, 0, -20));   // about 3.4 degrees off the look
  w.player.look = v(0, 0, -1);
  startMove(w, 'L1', 'bow');
  run(w, 0.2);
  const pr = w.projectiles[0];
  ok(pr && pr.vel.x > 0, 'shot turns toward the cone target');
  void e;
});

test('with no target a quick shot goes straight along the look, pitch included', () => {
  const w = fresh('bow');
  const look = norm(v(0, -0.5, -1));
  w.player.look = look;
  startMove(w, 'L1', 'bow');
  let pr = null;
  run(w, 0.2, (i) => { if (i === 0) return {}; return {}; });
  pr = w.projectiles[0];
  ok(pr, 'a shot was fired');
  ok(dot(norm(pr.vel), look) > 0.999, `direction ${JSON.stringify(norm(pr.vel))}`);
});

test('the look direction is stored on her every step', () => {
  const w = fresh('bow');
  run(w, 0.02, { look: v(3, 0, 4) });
  near(len(w.player.look), 1, 1e-6, 'stored look length');
  near(w.player.look.x, 0.6, 1e-6, 'stored look x');
});

test('firing the RPG pushes her back opposite the shot', () => {
  const w = fresh('rpg');
  foe(w, v(0, 0, -30));
  w.player.look = v(0, 0, -1);
  holdUntilReady(w, 'light');
  ok(runUntil(w, 0.6, {}, isShot('rocket')), 'rocket fired');
  ok(dot(w.player.vel, v(0, 0, -1)) < -5, `recoil velocity ${JSON.stringify(w.player.vel)}`);
});
test('the RPG rocket jump (back, and light held) fires its hop: she goes up', () => {
  const w = fresh('rpg');
  foe(w, v(0, 0, -30));
  run(w, 0.6, { pressed: { light: true }, held: { light: true }, move: { x: 0, y: -1 } });
  let up = 0;
  for (let i = 0; i < 90 && up === 0; i++) { step(w, { ...emptyInput(), move: { x: 0, y: 0 } }); if (w.player.vel.y > 5) up = w.player.vel.y; }
  ok(swings(w.events).length === 0, 'no swing left in the last step');
  ok(up > 5, `vertical velocity after the hop: ${up}`);
  ok(!w.player.grounded, 'she left the ground');
});
test('a player shot hits an enemy that is not on the +Y axis of the arena (wall)', () => {
  const w = fresh('bow');
  w.player.up = v(-1, 0, 0);
  w.player.pos = v(TUNING.arena.half - 1.5, 10, 0);
  const e = foe(w, v(TUNING.arena.half - 2, 10, -6));   // centre on her chest line
  e.up = v(-1, 0, 0);
  startMove(w, 'L1', 'bow');
  run(w, 0.4);
  ok(e.hp < 100, `wall enemy hp ${e.hp}`);
});

test('shooting from a wall: the arrow flies along the look from the wall', () => {
  const w = fresh('bow');
  w.player.up = v(-1, 0, 0);
  w.player.pos = v(TUNING.arena.half - 1.5, 10, 0);
  const e = foe(w, v(TUNING.arena.half - 2, 10, -6));
  e.up = v(-1, 0, 0);
  w.player.look = v(0, 0, -1);
  w.player.facing = v(0, 0, -1);
  startMove(w, 'L1', 'bow');
  run(w, 0.4);
  ok(e.hp < 100, `enemy on the wall hp ${e.hp}`);
});

test('shooting from the ceiling: the arrow flies along the look and hits', () => {
  const w = fresh('bow');
  w.player.up = v(0, -1, 0);
  w.player.pos = v(0, 24, 0);
  const e = foe(w, v(0, 23.2, -6));
  e.up = v(0, -1, 0);
  w.player.look = v(0, 0, -1);
  w.player.facing = v(0, 0, -1);
  startMove(w, 'L1', 'bow');
  run(w, 0.4);
  ok(e.hp < 100, `ceiling enemy hp ${e.hp}`);
});

test('a parried shot goes back at the shooter chest', () => {
  const w = createWorld({ seed: 3, scenario: 'empty' });
  w.debug.freezeAI = true;
  const e = foe(w, v(0, 0, -8));
  inStance(w, 2);
  const pr = spawnProjectile(w, { owner: e.id, pos: v(0, 0.9, -2), vel: v(0, 0, 20), damage: 8 });
  run(w, 1);
  eq(pr.shooterId, e.id, 'shooter kept');
  ok(e.hp < 100, `shooter hp ${e.hp}`);
});

test('the morale table is optional: hurting an enemy without one does not throw', () => {
  const w = fresh('bow');
  const e = foe(w, v(0, 0, -3));
  const saved = ENEMIES.pawn.morale;
  try {
    delete ENEMIES.pawn.morale;
    damageEnemy(w, e, { amount: 5, kind: 'light', from: v(0, 0, 0) });
  } finally { ENEMIES.pawn.morale = saved; }
  eq(e.hp, 95, 'damage still applied');
});

test('every ranged move has a clip and the abuse pairs match data/abuses.js', () => {
  // Move counts follow data/weapons. All but the two bashes (H1, and the swap's SW) are shots, or a rocket in its hands.
  for (const [id, count] of [['bow', 13], ['rpg', 11]]) {
    const moves = WEAPONS[id].moves;
    eq(Object.keys(moves).length, count, `${id} move count`);
    eq(Object.keys(moves).filter((k) => !moves[k].shot && !moves[k].fuse).sort().join(), 'H1,SW', `${id}: no blows but these`);
    for (const m of Object.values(moves)) ok(CLIPS[m.clip], `${id} missing clip ${m.clip}`);
    const pool = ABUSES[id];
        for (const a of pool) {
      const pair = CLIPS[a.clip];
      ok(pair, `${id} missing pair ${a.clip}`);
      eq(pair.duration, a.duration, `${a.clip} duration`);
      eq(JSON.stringify(pair.hits), JSON.stringify(a.hits.map((t) => t / a.duration)), `${a.clip} hits`);
    }
  }
  ok(BOW_CLIPS.bow_H1 && RPG_CLIPS.rpg_H1, 'named clips exist');
});

test('Clay Pigeon: the follow-up arrow hits the pawn that Upshot sent up while it is still in the air, wherever the view points by then', () => {
  for (const then of [v(0, -0.27, -0.96), v(-0.96, -0.27, 0)]) {
    let look = v(0, -0.27, -0.96);
    const w = fresh('bow');
    w.player.facing = v(0, 0, -1);
    const e = foe(w, v(0, 0, -1.8));
    const events = [];
    const tick = (input) => { step(w, { ...emptyInput(), look, ...input }); for (const x of w.events) events.push({ ...x, air: e.pos.y }); };
    tick({ pressed: { light: true }, held: { light: true }, move: { x: 0, y: -1 } });
    for (let i = 0; i < 90 && !w.player.attack?.ready; i++) tick({ held: { light: true } });
    for (let i = 0; i < 90 && !events.some((x) => x.type === 'hit'); i++) tick({});
    look = then;
    tick({ pressed: { light: true }, held: { light: true } });
    for (let i = 0; i < 90 && !w.player.attack?.ready; i++) tick({ held: { light: true } });
    for (let i = 0; i < 40; i++) tick({});
    const hits = events.filter((x) => x.type === 'hit');
    ok(hits.length >= 2 && hits[1].air > 0.5, `the arrow landed at height ${hits[1]?.air}`);
  }
});

test('an aimed shot can point at a bishop overhead', () => {
  const w = fresh('bow');
  const e = foe(w, v(0, 5, -5));
  e.grounded = false;
  const from = v(0.7, 1.4, 0), look = norm(v(0 - from.x, 5.8 - from.y, -5 - from.z));
  const d = aimedDir(w, w.player, look);
  ok(d.y > 0.5 && dot(d, look) > 0.95, 'up at the target');
});
