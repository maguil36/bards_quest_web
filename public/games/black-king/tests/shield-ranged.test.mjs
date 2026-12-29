// shield-ranged.test.mjs: shield pawn (frontal shield, breaks, lowered windup, charge) and ranged pawn (spacing,
// burst, token pool, walls, reflect, enraged). Also the mixed scenarios and the long soak.
import { test, heldTest, eq, ok, near, run } from './kit.mjs';
import { createWorld, step, emptyInput } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { damageEnemy, hurtPlayer } from '../sim/combat.js';
import { startAbuse } from '../sim/abuse.js';
import { spawnProjectile } from '../sim/projectiles.js';
import { updateSquad, noteDeath } from '../sim/squad.js';
import { SCENARIOS } from '../sim/scenarios.js';
import { v } from '../sim/vec.js';
import { ENEMIES } from '../data/enemies.js';
import { TUNING } from '../data/tuning.js';

const fresh = (god = false) => {
  const w = createWorld({ seed: 21, scenario: 'empty' });
  w.debug.god = god;
  return w;
};
const dxz = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
const hit = (w, e, amount, extra = {}) => damageEnemy(w, e, { amount, kind: 'light', from: w.player.pos, canKill: true, ...extra });
const ATTACK = new Set(['windup', 'strike', 'recover', 'act']);   // the shield is down in an attack or an act

// Steps until pred(world) is true or the time runs out. Returns every event seen.
function until(w, pred, seconds, each = () => ({})) {
  const events = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    step(w, { ...emptyInput(), ...each(w) });
    for (const e of w.events) events.push({ ...e });
    if (pred(w)) break;
  }
  return events;
}

// ---------- shield pawn ----------

test('a light hit from the front only costs the shield', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -4));
  hit(w, e, 10);
  eq(e.shield, 5, 'shield');
  eq(e.hp, ENEMIES.shieldPawn.hp, 'health');
  ok(e.state !== 'flinch', `no flinch behind the shield, got ${e.state}`);
});

test('a hit from behind goes through the shield', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -4));
  hit(w, e, 10, { from: v(0, 0, -7) });
  eq(e.shield, 6, 'shield untouched');
  eq(e.hp, ENEMIES.shieldPawn.hp - 10, 'health');
});

test('a flank hit goes through the shield', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -4));
  hit(w, e, 10, { from: v(3, 0, -4) });
  eq(e.shield, 6, 'shield untouched');
  eq(e.hp, ENEMIES.shieldPawn.hp - 10, 'health');
});

test('six lights break the shield, once, with a shieldBroken event', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -4));
  for (let i = 0; i < 6; i++) hit(w, e, 5);
  eq(e.shield, 0, 'shield at zero');
  const events = run(w, 0.1);
  eq(events.filter((x) => x.type === 'shieldBroken').length, 1, 'shieldBroken events');
  eq(e.hp, ENEMIES.shieldPawn.hp, 'the blocked hits did no damage');
  run(w, 2);
  eq(w.events.filter((x) => x.type === 'shieldBroken').length, 0, 'no second break');
});

test('three heavies break the shield (a heavy costs 2)', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -4));
  hit(w, e, 20, { heavy: true });
  hit(w, e, 20, { heavy: true });
  eq(e.shield, 2, 'shield after two heavies');
  hit(w, e, 20, { heavy: true });
  eq(e.shield, 0, 'shield after three heavies');
});

test('a counter ignores the shield', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -4));
  damageEnemy(w, e, { amount: 15, kind: 'counter', from: w.player.pos, canKill: true });
  eq(e.shield, 6, 'shield untouched');
  eq(e.hp, ENEMIES.shieldPawn.hp - 15, 'health');
});

test('an Abuse ignores the shield and kills it', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -2));
  ok(startAbuse(w, e, { forced: true }), 'abuse started');
  const events = run(w, 6);
  ok(events.some((x) => x.type === 'enemyDied' && x.abused), 'killed by an Abuse');
  eq(e.shield, 6, 'shield untouched by the Abuse');
});

test('a parry on a shield pawn starts an Abuse as soon as the parry move has played', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -2));
  const p = w.player;
  p.state = 'block'; p.blockTime = 0; p.blocking = true;
  const verdict = hurtPlayer(w, { amount: 12, from: { x: e.pos.x, y: e.pos.y, z: e.pos.z }, sourceId: e.id });
  eq(verdict, 'parried', 'verdict');
  eq(p.state, 'block', 'the parry move first');
  run(w, TUNING.avenge.parryTime + TUNING.avenge.parryStop + 0.05);
  eq(p.state, 'abuse', 'she is now in an Abuse');
});

test('the shield is down during its windup, so it can be hit then', () => {
  const w = fresh(true);
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -2.4));
  e.state = 'advance'; e.hasToken = true;
  run(w, 0.05);
  eq(e.state, 'windup', 'in windup');
  eq(e.shield, 0, 'shield down');
  hit(w, e, 12);
  eq(e.hp, ENEMIES.shieldPawn.hp - 12, 'the hit went through');
});

test('the shield comes back up after an attack that did not break it', () => {
  const w = fresh(true);
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -2.4));
  e.state = 'advance'; e.hasToken = true;
  let bad = null;
  run(w, 4, () => {
    if (!ATTACK.has(e.state) && e.state !== 'stagger' && e.shield !== 6 && bad === null) bad = e.state;
    return {};
  });
  eq(bad, null, 'a state with the shield down');
  ok(ATTACK.has(e.state) || e.shield === 6, `shield ${e.shield} in ${e.state}`);
});

test('the shield pawn faces her while it advances and circles', () => {
  const w = fresh(true);
  const e = spawnEnemy(w, 'shieldPawn', v(6, 0, 6));
  let worst = 1;
  run(w, 6, () => {
    if (e.state === 'advance' || e.state === 'circle') {
      const rx = w.player.pos.x - e.pos.x, rz = w.player.pos.z - e.pos.z;
      const l = Math.hypot(rx, rz) || 1;
      worst = Math.min(worst, (e.facing.x * rx + e.facing.z * rz) / l);
    }
    return {};
  });
  ok(worst > 0.95, `worst facing dot ${worst.toFixed(3)}`);
});

test('a broken shield staggers for 1 s, then the pawn carries on', () => {
  const w = fresh(true);
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -4));
  for (let i = 0; i < 6; i++) hit(w, e, 1);
  run(w, 1 / 60);
  eq(e.state, 'stagger', 'staggering');
  run(w, 0.9);
  eq(e.state, 'stagger', 'still staggering at 0.9 s');
  run(w, 0.25);
  ok(e.state !== 'stagger', `still staggering at 1.15 s: ${e.state}`);
});

test('breaking the shield staggers the pawn and does not scare its neighbours', () => {
  const w = fresh(true);
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -4));
  const near1 = spawnEnemy(w, 'pawn', v(2, 0, -4));
  for (let i = 0; i < 6; i++) hit(w, e, 1);
  const events = run(w, 0.05);
  eq(e.state, 'stagger', 'staggers');
  ok(!events.some((x) => x.type === 'scared'), 'nobody scared');
  eq(near1.ai.frightAt, null, 'neighbour not frightened');
});

test('an enraged shield pawn charges well faster than a normal one', () => {
  const dist = (antagonized) => {
    const w = fresh(true);
    const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -30));
    e.state = 'advance'; e.hasToken = true; e.antagonized = antagonized;
    const start = dxz(e, w.player);
    run(w, 2.4, () => { e.hasToken = true; return {}; });   // 0.9 s roar first, then the charge
    return start - dxz(e, w.player);
  };
  const normal = dist(false), enraged = dist(true);
  ok(enraged > normal * 1.5, `normal ${normal.toFixed(2)} m, enraged ${enraged.toFixed(2)} m`);
});

test('an enraged shield pawn ends its charge with a bash', () => {
  const w = fresh(true);
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -6));
  e.state = 'advance'; e.hasToken = true; e.antagonized = true;
  const events = run(w, 4);
  ok(events.some((x) => x.type === 'windup' && x.enemyId === e.id), 'windup');
  ok(events.some((x) => x.type === 'enemySwing' && x.enemyId === e.id), 'bash');
});

// ---------- ranged pawn ----------

test('a ranged pawn keeps 9 to 18 m away from her (cover spots)', () => {
  const w = fresh(true);
  const e = spawnEnemy(w, 'rangedPawn', v(0, 0, -13));
  const d = [];
  run(w, 10, () => { d.push(dxz(e, w.player)); return {}; });
  const late = d.slice(180);
  const lo = Math.min(...late), hi = Math.max(...late);
  ok(lo >= 8.5 && hi <= 18.5, `distance range ${lo.toFixed(1)} to ${hi.toFixed(1)}`);
});

test('a close ranged pawn backs off', () => {
  const w = fresh(true);
  const e = spawnEnemy(w, 'rangedPawn', v(0, 0, -3));
  run(w, 4);
  ok(dxz(e, w.player) >= 9, `distance ${dxz(e, w.player).toFixed(1)}`);
});

test('a far ranged pawn moves in to its range', () => {
  const w = fresh(true);
  const e = spawnEnemy(w, 'rangedPawn', v(0, 0, -30));
  run(w, 10);
  ok(dxz(e, w.player) <= 18.5, `distance ${dxz(e, w.player).toFixed(1)}`);
});

test('a burst is a 0.6 s windup, then three shots 0.25 s apart at 18 m/s, 8 damage each', () => {
  const w = fresh(true);
  const e = spawnEnemy(w, 'rangedPawn', v(0, 0, -13));
  const events = until(w, () => false, 8);
  const wind = events.find((x) => x.type === 'windup' && x.enemyId === e.id);
  ok(wind, 'a windup happened');
  near(wind.duration, 0.6, 1e-9, 'windup duration');
  const shots = events.filter((x) => x.type === 'shot' && x.shotType === 'blaster' && x.time >= wind.time);
  ok(shots.length >= 3, `shots after the windup: ${shots.length}`);
  for (let i = 1; i < 3; i++) near(shots[i].time - shots[i - 1].time, 0.25, 0.03, `gap ${i}`);
  near(shots[0].time - wind.time, 0.6, 0.05, 'first shot after the windup (within two frames)');
  // The projectile itself: speed and damage.
  const w2 = fresh(true);
  spawnEnemy(w2, 'rangedPawn', v(0, 0, -13));
  until(w2, (x) => x.projectiles.length > 0, 8);
  const pr = w2.projectiles[0];
  ok(!!pr, 'a projectile exists');
  near(Math.hypot(pr.vel.x, pr.vel.y, pr.vel.z), ENEMIES.rangedPawn.shotSpeed, 1e-6, 'speed');
  eq(pr.damage, ENEMIES.rangedPawn.shotDamage, 'damage');
  eq(pr.type, 'blaster', 'type');
});

test('shots do damage in 8-point steps when she stands in their path', () => {
  const w = fresh();
  spawnEnemy(w, 'rangedPawn', v(0, 0, -13));
  run(w, 8);
  const lost = w.player.maxHp - w.player.hp;
  ok(lost >= 8, `lost ${lost}`);
  eq(lost % 8, 0, 'lost in whole shots');
});

test('the shot damage is read live from the data table', () => {
  const w = fresh(true);
  const saved = ENEMIES.rangedPawn.shotDamage;
  try {
    ENEMIES.rangedPawn.shotDamage = 20;
    spawnEnemy(w, 'rangedPawn', v(0, 0, -13));
    until(w, (x) => x.projectiles.length > 0, 8);
    eq(w.projectiles[0].damage, 20, 'damage follows the table');
  } finally {
    ENEMIES.rangedPawn.shotDamage = saved;
  }
});

test('at most 2 ranged pawns fire at once', () => {
  const w = fresh(true);
  const shooters = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    shooters.push(spawnEnemy(w, 'rangedPawn', v(Math.cos(a) * 13, 0, Math.sin(a) * 13)));
  }
  let maxFiring = 0, maxTokens = 0, sawFire = false;
  run(w, 40, () => {
    const n = shooters.filter((e) => e.state === 'strike').length;
    maxFiring = Math.max(maxFiring, n);
    maxTokens = Math.max(maxTokens, shooters.filter((e) => e.hasToken).length);
    if (n) sawFire = true;
    return {};
  });
  ok(maxFiring <= 2, `firing at once: ${maxFiring}`);
  ok(maxTokens <= 2, `shooter tokens at once: ${maxTokens}`);
  ok(sawFire, 'someone fired');
});

test('shooters take their own token pool and never a melee slot', () => {
  const w = fresh();
  const r1 = spawnEnemy(w, 'rangedPawn', v(0, 0, -13));
  const r2 = spawnEnemy(w, 'rangedPawn', v(2, 0, -13));
  const m1 = spawnEnemy(w, 'pawn', v(-6, 0, 0));
  const m2 = spawnEnemy(w, 'pawn', v(-6, 0, 2));
  for (const r of [r1, r2]) { r.state = 'windup'; r.hasToken = true; }
  m1.state = 'circle'; m1.wantsToken = true;
  m2.state = 'circle'; m2.wantsToken = true;
  updateSquad(w, 1 / 60);
  eq(m1.hasToken && m2.hasToken, true, 'both melee pawns got a token');
});

test('a ranged pawn shoots her while she stands on a wall, and does not scatter', () => {
  const w = fresh(true);
  w.player.up = v(0, 0, 1);
  const e = spawnEnemy(w, 'rangedPawn', v(0, 0, -13));
  const events = run(w, 9, () => { w.player.up = v(0, 0, 1); return {}; });
  ok(events.some((x) => x.type === 'shot' && x.shotType === 'blaster'), 'a shot was fired');
  ok(events.some((x) => x.type === 'windup' && x.enemyId === e.id), 'a windup while on the wall');
});

heldTest('a parried shot flies back at the pawn that fired it', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'rangedPawn', v(0, 0, -13));
  e.cooldown = 100;
  const p = w.player;
  p.state = 'block'; p.blockTime = 0; p.blocking = true;
  const pr = spawnProjectile(w, { owner: e.id, pos: v(0, 0.9, -0.7), vel: v(0, 0, 18), damage: 8, type: 'blaster' });
  run(w, 1 / 60, { held: { avenge: true } });
  eq(pr.owner, 'player', 'owner flipped');
  ok(pr.vel.z < -17, `not flying at the shooter, vz ${pr.vel.z}`);
  eq(pr.reflected, true, 'marked reflected');
});

test('a ranged pawn leads her a little', () => {
  const w = fresh(true);
  spawnEnemy(w, 'rangedPawn', v(0, 0, -13));
  // Her position is pinned at the origin; only her velocity is set, so she is in range the whole time.
  const pin = (x) => { x.player.pos = v(0, 0, 0); x.player.vel = v(6, 0, 0); return {}; };
  until(w, (x) => x.projectiles.length > 0, 8, pin);
  const pr = w.projectiles[0];
  ok(!!pr, 'a shot was fired');
  ok(pr.vel.x / ENEMIES.rangedPawn.shotSpeed > 0.05, `vel.x ${pr.vel.x}`);
});

test('an enraged ranged pawn closes to about 6 m', () => {
  const w = fresh(true);
  const e = spawnEnemy(w, 'rangedPawn', v(0, 0, -13));
  e.antagonized = true;
  run(w, 12);
  ok(dxz(e, w.player) <= 7.5, `distance ${dxz(e, w.player).toFixed(1)}`);
});

test('an enraged ranged pawn fires its burst twice as fast', () => {
  const gap = (enraged) => {
    const w = fresh(true);
    const e = spawnEnemy(w, 'rangedPawn', v(0, 0, -13));
    e.antagonized = enraged;
    e.cooldown = 0;
    const events = run(w, 9);   // a calm shooter walks to its cover first
    const times = events.filter((x) => x.type === 'shot').map((x) => x.time);
    let best = Infinity;
    for (let i = 1; i < times.length; i++) if (times[i] - times[i - 1] > 0.01) best = Math.min(best, times[i] - times[i - 1]);
    return best;
  };
  const normal = gap(false), fast = gap(true);   // the cover walk comes first; the shots follow
  near(normal, 0.25, 0.03, 'normal gap');
  near(fast, 0.125, 0.03, 'enraged gap');
});

test('a scared ranged pawn panics like a pawn', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'rangedPawn', v(0, 0, -13));
  const leader = spawnEnemy(w, 'rook', v(0, 0, -12));
  leader.hp = 0; leader.state = 'dead';
  noteDeath(w, leader);
  const events = run(w, 0.5);
  ok(events.some((x) => x.type === 'scared' && x.enemyId === e.id), 'scared');
});

test('rally joins shield and ranged pawns, not only sword pawns', () => {
  const w = fresh(true);
  const s = spawnEnemy(w, 'shieldPawn', v(0, 0, -6));
  const r = spawnEnemy(w, 'rangedPawn', v(2, 0, -8));
  const p = spawnEnemy(w, 'pawn', v(-2, 0, -6));
  for (const e of [s, r, p]) e.state = 'regroup';
  const events = run(w, 0.05);
  ok(events.some((x) => x.type === 'rally'), 'a rally was called');
  eq(s.state, 'rally', 'shield pawn rallies');
  eq(r.state, 'rally', 'ranged pawn rallies');
  eq(p.state, 'rally', 'sword pawn rallies');
});

// ---------- scenarios and soak ----------

test('the new spawn scenarios and the mixed scenario are registered', () => {
  for (const name of ['spawn-shieldPawn', 'spawn-rangedPawn', 'spawn-rook', 'spawn-bishop', 'mixed']) {
    ok(SCENARIOS[name], `missing ${name}`);
  }
  const w = createWorld({ seed: 3, scenario: 'spawn-shieldPawn' });
  eq(w.enemies.length, 1, 'one enemy');
  eq(w.enemies[0].type, 'shieldPawn', 'shield pawn');
});

test('the mixed scenario has 3 pawns, 1 shield pawn and 1 ranged pawn', () => {
  const w = createWorld({ seed: 3, scenario: 'mixed' });
  const count = (t) => w.enemies.filter((e) => e.type === t).length;
  eq(count('pawn'), 3, 'pawns'); eq(count('shieldPawn'), 1, 'shield pawns'); eq(count('rangedPawn'), 1, 'ranged pawns');
});

test('60 s with 12 mixed enemies: no NaN, nobody leaves the arena', () => {
  const w = createWorld({ seed: 7, scenario: 'empty' });
  w.debug.god = true;
  const kinds = ['pawn', 'pawn', 'pawn', 'pawn', 'shieldPawn', 'shieldPawn', 'shieldPawn', 'rangedPawn', 'rangedPawn', 'rangedPawn', 'pawn', 'shieldPawn'];
  kinds.forEach((t, i) => {
    const a = (i / kinds.length) * Math.PI * 2;
    spawnEnemy(w, t, v(Math.cos(a) * 10, 0, Math.sin(a) * 10));
  });
  let seed = 77;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  run(w, 60, (i, world) => {
    const p = world.player;
    p.pos.x = Math.max(-30, Math.min(30, p.pos.x + (rnd() - 0.5) * 2));
    p.pos.z = Math.max(-30, Math.min(30, p.pos.z + (rnd() - 0.5) * 2));
    for (const e of world.enemies) {
      ok(Number.isFinite(e.pos.x) && Number.isFinite(e.pos.y) && Number.isFinite(e.pos.z), `pos ${e.type}`);
      ok(Number.isFinite(e.shield), `numbers ${e.type}`);
      ok(Math.abs(e.pos.x) <= 40 && Math.abs(e.pos.z) <= 40, `${e.type} left the arena`);
    }
    for (const pr of world.projectiles) ok(Number.isFinite(pr.pos.x) && Number.isFinite(pr.pos.z), 'shot pos');
    return {};
  });
});

test('12 mixed enemies for 60 s simulate in under 1.5 s', () => {
  const w = createWorld({ seed: 8, scenario: 'empty' });
  w.debug.god = true;
  const kinds = ['pawn', 'shieldPawn', 'rangedPawn', 'pawn', 'shieldPawn', 'rangedPawn', 'pawn', 'shieldPawn', 'rangedPawn', 'pawn', 'pawn', 'shieldPawn'];
  kinds.forEach((t, i) => {
    const a = (i / kinds.length) * Math.PI * 2;
    spawnEnemy(w, t, v(Math.cos(a) * 10, 0, Math.sin(a) * 10));
  });
  const t0 = performance.now();
  run(w, 60);
  const ms = performance.now() - t0;
  ok(ms < 1500, `took ${ms.toFixed(0)} ms`);
});
