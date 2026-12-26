// ranged.test.mjs: the bow and the RPG. Shots, weak spots, aim mode, recoil, walls and ceilings, and the data links.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, emptyInput, step, DT } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { spawnProjectile } from '../sim/projectiles.js';
import { startMove, damageEnemy } from '../sim/combat.js';
import { v, len, norm, dot } from '../sim/vec.js';
import { ENEMIES } from '../data/enemies.js';
import { ABUSES } from '../data/abuses.js';
import { WEAPONS } from '../data/weapons.js';
import { CLIPS } from '../anims/index.js';
import { BOW_CLIPS } from '../anims/weapons/bow.js';
import { RPG_CLIPS } from '../anims/weapons/rpg.js';
import { ABUSES_BOW } from '../anims/abuses/bow.js';
import { ABUSES_RPG } from '../anims/abuses/rpg.js';

const fresh = (weapon = 'bow', seed = 7) => {
  const w = createWorld({ seed, scenario: 'empty' });
  w.debug.freezeAI = true;
  w.player.weapon = weapon;
  return w;
};
const foe = (w, pos) => { const e = spawnEnemy(w, 'pawn', pos); e.up = v(0, 1, 0); return e; };
const press = (button, extra = {}) => ({ pressed: { [button]: true }, held: { [button]: true }, ...extra });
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

test('a rocket blast hits every pawn in its group', () => {
  const w = fresh('rpg');
  const a = foe(w, v(0, 0, -10));
  const b = foe(w, v(2, 0, -10));
  const c = foe(w, v(-2, 0, -11));
  spawnProjectile(w, { owner: 'player', pos: v(0, 0.9, -10), vel: v(0, 0, 0), damage: 0, life: 0.02, blast: { radius: 4.5, damage: 35 } });
  run(w, 0.1);
  ok(a.hp < 100 && b.hp < 100 && c.hp < 100, `group hp ${a.hp} ${b.hp} ${c.hp}`);
});

test('rocket blast damage falls off with distance', () => {
  const w = fresh('rpg');
  const near = foe(w, v(0, 0, -9.5));
  const far = foe(w, v(0, 0, -6.5));
  spawnProjectile(w, { owner: 'player', pos: v(0, 0.8, -10), vel: v(0, 0, 0), damage: 0, life: 0.02, blast: { radius: 4.5, damage: 35 } });
  run(w, 0.1);
  ok(near.hp < far.hp, `near ${near.hp} should be below far ${far.hp}`);
  ok(far.hp < 100, 'far pawn still hurt inside the radius');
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
  eq(w.player.hp, 100, 'her hp');
});

test('a rocket is less accurate than an arrow on a small target at 25 m (200 seeded shots)', () => {
  const hits = { arrow: 0, rocket: 0 };
  // Direct hits: a 'hit' event of kind 'shot' on the target.
  for (const [kind, weapon, move] of [['arrow', 'bow', 'H1'], ['rocket', 'rpg', 'H1']]) {
    for (let seed = 1; seed <= 200; seed++) {
      const w = fresh(weapon, seed);
      const e = foe(w, v(0, 0, -25));
      w.player.look = v(0, 0, -1);
      startMove(w, move, weapon, { heavy: true });
      const events = run(w, 1.6);
      if (events.some((x) => x.type === 'hit' && x.enemyId === e.id && x.kind === 'shot')) hits[kind]++;
    }
  }
  eq(hits.arrow, 200, 'arrow direct hits');
  ok(hits.rocket < hits.arrow / 2, `rocket direct hits ${hits.rocket} of 200`);
});

test('aim mode starts after a hold, and a short tap fires a normal H1', () => {
  const tap = fresh('bow');
  foe(tap, v(0, 0, -10));
  const evTap = run(tap, 0.6, (i) => (i === 0 ? { pressed: { heavy: true }, held: { heavy: true } } : i < 4 ? { held: { heavy: true } } : { held: {} }));
  ok(swings(evTap).includes('H1'), 'tap swings H1');
  ok(!tap.player.attack || !tap.player.attack.aiming, 'no aim after a tap');

  const hold = fresh('bow');
  run(hold, 0.4, (i) => (i === 0 ? { pressed: { heavy: true }, held: { heavy: true } } : { held: { heavy: true } }));
  ok(hold.player.attack && hold.player.attack.aiming, 'aiming after a hold');
});

test('aiming: walking runs at 40% speed', () => {
  const w = fresh('bow');
  run(w, 0.4, (i) => (i === 0 ? { pressed: { heavy: true }, held: { heavy: true } } : { held: { heavy: true } }));
  const z0 = w.player.pos.z;
  run(w, 1, { held: { heavy: true }, move: { x: 0, y: 1 }, look: v(0, 0, -1) });
  const dz = z0 - w.player.pos.z;
  ok(dz > 2.4 && dz < 3.2, `walked ${dz.toFixed(2)} m in 1 s (40% of 7.5 is 3)`);
});

test('aiming: she turns to face the camera look', () => {
  const w = fresh('bow');
  run(w, 0.4, (i) => (i === 0 ? { pressed: { heavy: true }, held: { heavy: true } } : { held: { heavy: true } }));
  run(w, 0.5, { held: { heavy: true }, look: v(1, 0, 0) });
  ok(w.player.facing.x > 0.95, `facing ${JSON.stringify(w.player.facing)}`);
});

test('releasing the aim fires a charged shot along the camera ray', () => {
  const w = fresh('bow');
  const e = foe(w, v(0, 0, -12));
  run(w, 0.4, (i) => (i === 0 ? { pressed: { heavy: true }, held: { heavy: true } } : { held: { heavy: true } }));
  run(w, 0.3, { held: { heavy: true }, look: v(0, 0, -1) });
  let dirOk = false;
  const fired = runUntil(w, 0.6, { held: {} }, isShot('arrow'));
  ok(fired, 'arrow fired on release');
  const pr = w.projectiles[0];
  dirOk = pr && dot(norm(pr.vel), v(0, 0, -1)) > 0.999;
  ok(dirOk, `aimed arrow direction ${pr && JSON.stringify(norm(pr.vel))}`);
  run(w, 0.5, { held: {} });
  ok(e.hp < 100, 'the arrow reached the target');
});

test('a fully charged bow shot deals three times the base damage', () => {
  const w = fresh('bow');
  run(w, 0.4, (i) => (i === 0 ? { pressed: { heavy: true }, held: { heavy: true } } : { held: { heavy: true } }));
  run(w, 1.5, { held: { heavy: true }, look: v(0, 0, -1) });
  ok(runUntil(w, 0.6, { held: {} }, isShot('arrow')), 'a shot was fired');
  near(w.projectiles[0].damage, 36, 0.01, 'charged damage');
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

test('the light string is four quick shots', () => {
  const w = fresh('bow');
  foe(w, v(0, 0, -30));
  const presses = new Set([0, 12, 30, 50]);
  const ev = run(w, 1.5, (i) => (presses.has(i) ? press('light') : {}));
  eq(swings(ev).join(','), 'L1,L2,L3,L4', 'swing order');
  ok(shotsOf(ev, 'arrow').length >= 4, 'four or more arrows');
});

test('heavy in the air fires a downward volley', () => {
  const w = fresh('bow');
  w.player.pos = v(0, 5, 0);
  w.player.grounded = false;
  const ev = run(w, 0.4, press('heavy'));
  ok(swings(ev).includes('AS'), 'air heavy plays AS');
  const shots = shotsOf(ev, 'arrow');
  eq(shots.length, 4, 'volley of four');
  ok(w.projectiles.length === 0 || w.projectiles.every((p) => p.vel.y < 0), 'all shots go down');
});

test('firing the RPG pushes her back opposite the shot', () => {
  const w = fresh('rpg');
  foe(w, v(0, 0, -30));
  w.player.look = v(0, 0, -1);
  startMove(w, 'H1', 'rpg');
  ok(runUntil(w, 0.6, {}, isShot('rocket')), 'rocket fired');
  ok(dot(w.player.vel, v(0, 0, -1)) < -5, `recoil velocity ${JSON.stringify(w.player.vel)}`);
});

test('an RPG rocket fired down in the air kicks her up (rocket jump)', () => {
  const w = fresh('rpg');
  w.player.pos = v(0, 6, 0);
  w.player.grounded = false;
  run(w, 0.02, press('heavy'));
  ok(runUntil(w, 0.6, {}, isShot('rocket')), 'air rocket fired');
  ok(w.player.vel.y > 0, `vertical velocity after the air rocket: ${w.player.vel.y}`);
});

test('a player shot hits an enemy that is not on the +Y axis of the arena (wall)', () => {
  const w = fresh('bow');
  w.player.up = v(-1, 0, 0);
  w.player.pos = v(38.5, 10, 0);
  const e = foe(w, v(38.0, 10, -6));   // centre on her chest line
  e.up = v(-1, 0, 0);
  startMove(w, 'L1', 'bow');
  run(w, 0.4);
  ok(e.hp < 100, `wall enemy hp ${e.hp}`);
});

test('shooting from a wall: the arrow flies along the look from the wall', () => {
  const w = fresh('bow');
  w.player.up = v(-1, 0, 0);
  w.player.pos = v(38.5, 10, 0);
  const e = foe(w, v(38.0, 10, -6));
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
  run(w, 0.05, { held: { avenge: true } });
  const pr = spawnProjectile(w, { owner: e.id, pos: v(0, 0.9, -2), vel: v(0, 0, 20), damage: 8 });
  run(w, 1, { held: { avenge: true } });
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
  for (const id of ['bow', 'rpg']) {
    const moves = WEAPONS[id].moves;
    eq(Object.keys(moves).length, 13, `${id} move count`);
    for (const m of Object.values(moves)) ok(CLIPS[m.clip], `${id} missing clip ${m.clip}`);
    const pool = ABUSES[id];
    const clips = id === 'bow' ? ABUSES_BOW : ABUSES_RPG;
    eq(pool.length, 3, `${id} abuses`);
    for (const a of pool) {
      const pair = clips[a.clip];
      ok(pair, `${id} missing pair ${a.clip}`);
      eq(pair.duration, a.duration, `${a.clip} duration`);
      eq(JSON.stringify(pair.hits), JSON.stringify(a.hits), `${a.clip} hits`);
    }
  }
  ok(BOW_CLIPS.bow_H1 && RPG_CLIPS.rpg_H1, 'named clips exist');
});
test('heavy pressed during a shot and kept held goes into aim mode afterwards', () => {
  const w = createWorld({ seed: 3, scenario: 'empty' });
  w.player.weapon = 'bow';
  run(w, 0.02, { pressed: { light: true } });
  ok(!!w.player.attack, 'a light shot is running');
  run(w, 0.02, { pressed: { heavy: true }, held: { heavy: true } });
  run(w, 4, { held: { heavy: true } });
  ok(!!w.player.attack && w.player.attack.aiming, `not aiming, state ${w.player.state}`);
});
