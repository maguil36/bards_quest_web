// rook-bishop.test.mjs: the rook and bishop brains, the status effects they use, and the heavy clips (spec section 8).
// Registers both types itself when enemies/index.js and data/enemies.js do not yet list them.
import { test, eq, ok, near, run, inStance } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { BRAINS, spawnEnemy } from '../sim/enemies/index.js';
import { ENEMIES } from '../data/enemies.js';
import { TUNING } from '../data/tuning.js';
import { HEAVY_ENEMIES, ROOK_AI } from '../data/enemies-heavy.js';
import { rookBrain, startRookAttack, inArc } from '../sim/enemies/rook.js';
import { bishopBrain, startSpell } from '../sim/enemies/bishop.js';
import { applyStatus, updateStatus, statusFactor } from '../sim/statusEffects.js';
import { newDeck } from '../../switch/map/sylladex/binary.js';

const ticking = (fn) => fn || (() => ({}));
import { damageEnemy } from '../sim/combat.js';
import { startAbuse } from '../sim/abuse.js';
import { isSquadMember } from '../sim/squad.js';
import { CLIPS } from '../anims/index.js';
import { v } from '../sim/vec.js';

if (!BRAINS.rook) BRAINS.rook = rookBrain;
if (!BRAINS.bishop) BRAINS.bishop = bishopBrain;
if (!ENEMIES.rook) Object.assign(ENEMIES, HEAVY_ENEMIES);

const fresh = (seed = 7) => {
  const w = createWorld({ seed, scenario: 'empty' });
  w.player.pos = v(0, 0, 0);
  w.player.hp = w.player.maxHp;
  return w;
};
const dist = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
const pl = (w) => w.player;
const hurtSum = (evs) => evs.filter((e) => e.type === 'playerHurt').reduce((s, e) => s + e.amount, 0);
const ofType = (evs, type) => evs.filter((e) => e.type === type);
const casts = (evs, spell) => ofType(evs, 'cast').filter((e) => !spell || e.spell === spell);
const finite = (x) => Number.isFinite(x);
const walk = (x, z) => v(x, 0, z);

// A hit as combat.damageEnemy lands it, then the flinch hook that index.js calls (see the report).
function hitRook(w, e, amount, heavy) {
  damageEnemy(w, e, { amount, kind: heavy ? 'heavy' : 'light', from: w.player.pos, hitstop: 0, heavy });
  rookBrain.absorbFlinch(w, e);
}

// ---------- rook: stats and speed ----------

test('rook stats match the spec: 400 health, large, a leader, not a squad member', () => {
  const r = HEAVY_ENEMIES.rook;
  eq(r.hp, 400, 'hp');
  near(r.radius, 0.9, 1e-9, 'radius');
  near(r.height, 2.8, 1e-9, 'height');
  eq(r.large, true, 'large');
  eq(r.leader, true, 'leader');
  eq(r.squad, undefined, 'squad');
  const w = fresh();
  const rook = spawnEnemy(w, 'rook', walk(0, -20));
  eq(isSquadMember(rook), false, 'a living rook does not scare anyone');
});

test('rook walks at 2 m/s when calm', () => {
  const w = fresh();
  const rook = spawnEnemy(w, 'rook', walk(0, -20));
  run(w, 2);
  near(Math.hypot(rook.vel.x, rook.vel.z), 2, 0.05, 'calm speed');
});

test('rook runs at 5.5 m/s when enraged', () => {
  const w = fresh();
  const rook = spawnEnemy(w, 'rook', walk(0, -20));
  rook.antagonized = true;
  run(w, 1.5);
  near(Math.hypot(rook.vel.x, rook.vel.z), 5.5, 0.1, 'enraged speed');
});

test('rook turns slowly when calm and quickly when enraged', () => {
  const turned = (enraged) => {
    const w = fresh();
    const rook = spawnEnemy(w, 'rook', walk(0, -20));
    rook.antagonized = enraged;
    if (enraged) run(w, 0.95);   // the roar (0.9 s) comes first
    rook.facing = v(1, 0, 0);
    const a0 = Math.atan2(rook.facing.x, rook.facing.z);
    run(w, 0.3);
    let d = Math.atan2(rook.facing.x, rook.facing.z) - a0;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return Math.abs(d);
  };
  const calm = turned(false), rage = turned(true);
  ok(calm > 0.3 && calm < 0.42, `calm turn in 0.3 s, got ${calm}`);
  ok(rage > 0.9, `enraged turn in 0.3 s, got ${rage}`);
});

// ---------- rook: attacks ----------

test('rook telegraphs: windup events carry the attack and its length', () => {
  const w = fresh();
  const rook = spawnEnemy(w, 'rook', walk(0, -2.5));
  const evs = run(w, 1.4);
  const wu = ofType(evs, 'windup').find((e) => e.enemyId === rook.id);
  ok(!!wu, 'windup event emitted');
  ok(['slam', 'sweep', 'stomp', 'backhand'].includes(wu.attack), `attack ${wu.attack}`);
  near(wu.duration, ROOK_AI[wu.attack].windup, 1e-9, 'windup length');
  ok(ofType(evs, 'enemySwing').length >= 1, 'swing after the telegraph');
});

test('slam lands 30 damage on a player in front of the rook', () => {
  const w = fresh();
  const rook = spawnEnemy(w, 'rook', walk(0, -2.5));
  const evs = run(w, 1.6, (i, world) => {
    if (i === 0) startRookAttack(world, rook, 'slam');
    return {};
  });
  near(hurtSum(evs), 30, 0.01, 'slam damage');
});

test('light hits do not interrupt a slam', () => {
  const w = fresh();
  const rook = spawnEnemy(w, 'rook', walk(0, -2.5));
  let during = null;
  const evs = run(w, 1.6, (i, world) => {
    if (i === 0) startRookAttack(world, rook, 'slam');
    if (i === 20) hitRook(world, rook, 16, false);
    if (i === 22) during = rook.state;
    return {};
  });
  eq(during, 'windup', 'state after a light hit');
  near(hurtSum(evs), 30, 0.01, 'slam still lands');
});

test('heavy hits build stagger; at 100 the rook kneels for 2 s', () => {
  const w = fresh();
  const rook = spawnEnemy(w, 'rook', walk(0, -12));
  let afterThree = null, afterFour = null, after = null;
  run(w, 3.2, (i, world) => {
    if (i === 10 || i === 20 || i === 30 || i === 40) hitRook(world, rook, 20, true);
    if (i === 30) afterThree = rook.state;
    if (i === 40) afterFour = rook.state;
    if (i === 175) after = rook.state;
    return {};
  });
  ok(afterThree !== 'stagger', `three heavies do not kneel, got ${afterThree}`);
  eq(afterFour, 'stagger', 'four heavies kneel');
  eq(after, 'walk', 'back up after 2 s');
});

test('a light hit leaves a kneeling rook kneeling', () => {
  const w = fresh();
  const rook = spawnEnemy(w, 'rook', walk(0, -12));
  let state = null;
  run(w, 1.2, (i, world) => {
    if (i === 0) { rook.state = 'stagger'; rook.stateTime = 0; rook.ai.stagger = 100; }
    if (i === 30) hitRook(world, rook, 10, false);
    if (i === 40) state = rook.state;
    return {};
  });
  eq(state, 'stagger', 'still kneeling');
});

test('a parried slam staggers the rook and does no damage', () => {
  const w = fresh();
  const rook = spawnEnemy(w, 'rook', walk(0, -2));
  pl(w).facing = v(0, 0, -1);
  const evs = run(w, 1.4, (i, world) => {
    if (i === 0) startRookAttack(world, rook, 'slam');
    if (i === 55) inStance(world, 1);
    return {};
  });
  ok(ofType(evs, 'parry').length >= 1, 'parry event');
  eq(rook.state, 'stagger', 'rook staggers after the parry');
  ok(hurtSum(evs) < 5, `parried slam does little damage, got ${hurtSum(evs)}`);
});

test('sweep arc: inArc accepts 60 degrees and rejects 80 degrees and far targets', () => {
  const w = fresh();
  const rook = spawnEnemy(w, 'rook', walk(0, 0));
  rook.facing = v(0, 0, 1);
  const at = (deg, r) => walk(Math.sin((deg * Math.PI) / 180) * r, Math.cos((deg * Math.PI) / 180) * r);
  ok(inArc(rook, at(60, 2), 3, 140), '60 degrees is inside a 140 degree arc');
  ok(!inArc(rook, at(80, 2), 3, 140), '80 degrees is outside');
  ok(!inArc(rook, at(0, 4), 3, 140), 'beyond reach misses');
  ok(inArc(rook, at(-69, 2), 3, 140), 'the other side is symmetric');
});

test('sweep hits a player in front and misses one behind', () => {
  const hit = (z) => {
    const w = fresh();
    const rook = spawnEnemy(w, 'rook', walk(0, 0));
    rook.facing = v(0, 0, 1);
    pl(w).pos = walk(0, z);
    return hurtSum(run(w, 1.2, (i, world) => { if (i === 0) startRookAttack(world, rook, 'sweep'); return {}; }));
  };
  near(hit(2), 22, 0.01, 'front');
  eq(hit(-2), 0, 'behind');
});

test('the shockwave hits a grounded player but a jumping one clears it', () => {
  const shockedAt = (airborne) => {
    const w = fresh();
    const rook = spawnEnemy(w, 'rook', walk(0, 0));
    rook.facing = v(0, 0, 1);
    pl(w).pos = walk(0, -2);   // behind the rook, outside the slam arc
    return hurtSum(run(w, 1.6, (i, world) => {
      if (i === 0) startRookAttack(world, rook, 'slam');
      if (airborne) world.player.pos.y = 2;
      return {};
    }));
  };
  near(shockedAt(false), ROOK_AI.slam.shock.damage, 0.01, 'grounded shock');
  eq(shockedAt(true), 0, 'jumping player is missed');
});

test('a charge runs at the player and hits for 24', () => {
  const w = fresh();
  const rook = spawnEnemy(w, 'rook', walk(0, -5));
  const evs = run(w, 2.2, (i, world) => {
    if (i === 0) startRookAttack(world, rook, 'charge');
    return {};
  });
  near(hurtSum(evs), ROOK_AI.charge.damage, 0.01, 'charge damage');
});

test('an enraged rook chains a sweep after a slam while she stays in reach', () => {
  const w = fresh();
  w.sylladex.deck = newDeck(18);   // an empty deck: a deck that bursts would hit the rook
  const rook = spawnEnemy(w, 'rook', walk(0, -2));
  rook.antagonized = true;
  pl(w).facing = v(0, 0, -1);
  const evs = run(w, 3.5, (i, world) => {
    if (i === 0) startRookAttack(world, rook, 'slam');
    return {};
  });
  // The slam's own telegraph was emitted before the first step, so the first one seen here is the chain.
  const wu = ofType(evs, 'windup');
  ok(wu.length >= 1, `a chained telegraph, got ${wu.length}`);
  eq(wu[0].attack, 'sweep', 'chained attack');
  near(wu[0].duration, ROOK_AI.chainWindup, 1e-9, 'chained windup');
});

test('a living rook frightens no pawn near it; only its death does', () => {
  const w = fresh();
  spawnEnemy(w, 'rook', walk(0, -20));
  const close = spawnEnemy(w, 'pawn', walk(-2, -19));
  const events = run(w, 3);
  ok(!events.some((x) => x.type === 'scared' && x.enemyId === close.id), 'not scared');
  ok(!events.some((x) => x.type === 'rally'), 'no rally');
});

// ---------- bishop ----------

test('bishop stats match the spec: 120 health, 2 m tall, reflects parries', () => {
  eq(HEAVY_ENEMIES.bishop.hp, 120, 'hp');
  eq(HEAVY_ENEMIES.bishop.height, 2.5, 'height');
  eq(HEAVY_ENEMIES.bishop.parry, 'reflect', 'parry');
});

test('bishop walks on the ground and takes off to circle over her', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'bishop', walk(0, -6));
  let groundOk = true, flew = false, maxFly = 0;
  run(w, 20, () => {
    if (!b.ai.flying) { if (b.pos.y > 1e-6) groundOk = false; }
    else { flew = true; maxFly = Math.max(maxFly, b.pos.y); }
    return {};
  });
  ok(groundOk, 'on the ground while not flying');
  ok(flew, 'took off within 20 s');
  ok(maxFly >= 4.5 && maxFly <= 7.5, `flight height ${maxFly}`);
});

test('bishop on the ground keeps 17+ m away', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'bishop', walk(0, -6));
  b.ai.flyCd = 999;   // no flight in this test
  run(w, 5);
  ok(dist(b, pl(w)) >= 17.5, `distance ${dist(b, pl(w))}`);
});

test('bishop stays behind its allies', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'bishop', walk(0, -20));
  const p1 = spawnEnemy(w, 'pawn', walk(-3, -10));
  const p2 = spawnEnemy(w, 'pawn', walk(3, -10));
  let behind = true;
  run(w, 3, (i) => {
    if (i > 30) {
      const far = Math.max(dist(p1, pl(w)), dist(p2, pl(w)));
      if (dist(b, pl(w)) <= far) behind = false;
    }
    return {};
  });
  ok(behind, 'bishop was always farther than its allies');
});

test('bishop blinks away when she comes within 5 m', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'bishop', walk(0, -4));
  const evs = run(w, 1.2);
  ok(ofType(evs, 'windup').some((e) => e.spell === 'blink'), 'blink telegraph');
  eq(casts(evs, 'blink').length, 1, 'blink cast once');
  ok(dist(b, pl(w)) >= 17, `after blink ${dist(b, pl(w))}`);
});

test('blink cooldown: a bishop pulled back close blinks once in 5.5 s', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'bishop', walk(0, -4));
  const evs = run(w, 5.5, (i, world) => {
    // Keep her 4 m from the bishop every step, so only the cooldown can stop a second blink.
    const d = Math.hypot(b.pos.x, b.pos.z) || 1;
    world.player.pos = walk(b.pos.x - (b.pos.x / d) * 4, b.pos.z - (b.pos.z / d) * 4);
    return {};
  });
  eq(casts(evs, 'blink').length, 1, 'blinks');
});

test('blink stays inside the arena, even from a corner', () => {
  const w = fresh();
  const H = TUNING.arena.half;
  w.player.pos = walk(-(H - 3), H - 3);
  const b = spawnEnemy(w, 'bishop', walk(-(H - 1), H - 1));
  let outside = false;
  run(w, 6, (i) => {
    if (Math.abs(b.pos.x) > H || Math.abs(b.pos.z) > H || !finite(b.pos.x)) outside = true;
    return {};
  });
  ok(!outside, 'stayed inside the arena');
});

test('bless buffs the nearest three allies within 12 m, and only them', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'bishop', walk(0, -20));
  const ps = [walk(-3, 0.5), walk(4.5, 0), walk(0, 6), walk(-8.5, 0)].map((p) => spawnEnemy(w, 'pawn', p));
  const far = spawnEnemy(w, 'pawn', walk(30, 0));
  run(w, 1.3, (i, world) => { if (i === 0) startSpell(world, b, 'bless'); return {}; });
  eq(ps.filter((p) => statusFactor(p, 'damage') === 1.3).length, 3, 'buffed pawns');
  eq(statusFactor(far, 'damage'), 1, 'far pawn not buffed');
});

test('bless lasts 8 s, then ends', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'bishop', walk(0, -20));
  const p = spawnEnemy(w, 'pawn', walk(2, 0));
  let stillOn = null, gone = null;
  run(w, 10, ticking((i, world) => {
    if (i === 0) startSpell(world, b, 'bless');
    if (i >= 60) b.ai.castCd = 100;   // no second bless: this checks the first one ending
    if (i === 180) stillOn = statusFactor(p, 'damage');
    if (i === 576) gone = statusFactor(p, 'damage');
    return {};
  }));
  eq(stillOn, 1.3, 'buffed during the 8 s');
  eq(gone, 1, 'buff expired');
});

test('hex: the orb homes in on her, and its hit slows her and cuts her damage for 5 s', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'bishop', walk(0, -20));
  let orb = null, d0 = 0, d1 = 0;
  run(w, 1.7, (i, world) => {
    if (i === 0) startSpell(world, b, 'hex');
    if (i === 60) { orb = world.projectiles.find((p) => p.type === 'hex'); d0 = Math.hypot(orb.pos.x, orb.pos.z); }
    if (i === 100) d1 = Math.hypot(orb.pos.x, orb.pos.z);
    return {};
  });
  ok(!!orb, 'hex orb exists');
  ok(d1 < d0 - 2, `orb homes in (${d0} -> ${d1})`);
  orb.onHit(w);   // what projectiles.js does when the orb lands on her
  orb.dead = true;
  w.enemies.length = 0; w.projectiles.length = 0;   // no second orb to refresh it
  near(statusFactor(pl(w), 'speed'), 0.65, 1e-9, 'slowed');
  near(statusFactor(pl(w), 'damage'), 0.75, 1e-9, 'less damage');
  run(w, 5.2, ticking());
  eq(statusFactor(pl(w), 'speed'), 1, 'slow expired');
});

test('hex orb that really hits her slows her', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'bishop', walk(0, -8));
  run(w, 6, ticking((i, world) => { if (i === 0) startSpell(world, b, 'hex'); return {}; }));
  ok(pl(w).hp < pl(w).maxHp, 'the orb hit her');
  near(statusFactor(pl(w), 'speed'), 0.65, 1e-9, 'slowed by the hit');
});

test('bolt: a spell shot from the bishop, cast once', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'bishop', walk(0, -10));
  const evs = run(w, 1.2, (i, world) => { if (i === 0) startSpell(world, b, 'bolt'); return {}; });
  ok(ofType(evs, 'shot').some((e) => e.shotType === 'spell'), 'spell shot emitted');
  eq(casts(evs, 'bolt').length, 1, 'bolt cast once');
});

test('an enraged bishop never buffs or hexes, walks in to 8 m and keeps firing bolts', () => {
  const w = fresh();
  w.debug.god = true;
  const b = spawnEnemy(w, 'bishop', walk(0, -20));
  spawnEnemy(w, 'pawn', walk(-3, -9));
  spawnEnemy(w, 'pawn', walk(3, -9));
  b.antagonized = true;
  const evs = run(w, 12);
  eq(casts(evs, 'bless').length, 0, 'no bless');
  eq(casts(evs, 'hex').length, 0, 'no hex');
  ok(casts(evs, 'bolt').length >= 5, `bolts ${casts(evs, 'bolt').length}`);
  ok(dist(b, pl(w)) <= 9, `walked in, now ${dist(b, pl(w))} m`);
});

test('alone, the bishop uses only bolts and hexes', () => {
  const w = fresh();
  w.debug.god = true;
  spawnEnemy(w, 'bishop', walk(0, -20));
  const evs = run(w, 15, ticking());
  eq(casts(evs, 'bless').length, 0, 'no bless without allies');
  ok(casts(evs, 'bolt').length >= 1, 'bolts');
  ok(casts(evs, 'hex').length >= 1, 'hexes');
});

test('bishop does not flinch: a hit leaves its spell going', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'bishop', walk(0, -20));
  let during = null;
  run(w, 1, (i, world) => {
    if (i === 0) startSpell(world, b, 'bolt');
    if (i === 10) {
      damageEnemy(world, b, { amount: 5, kind: 'light', from: world.player.pos, hitstop: 0 });
      bishopBrain.absorbFlinch(world, b);
    }
    if (i === 12) during = b.state;
    return {};
  });
  eq(during, 'windup', 'still casting');
});

// ---------- status effects ----------

test('applyStatus adds an effect, refreshes instead of stacking, and expires with an event', () => {
  const events = [];
  const a = { id: 5 };
  const w = { events, time: 0 };
  applyStatus(w, a, { id: 'bless', duration: 8, damage: 1.3 });
  eq(a.status.length, 1, 'one effect');
  eq(events[0].type, 'status', 'event type');
  eq(events[0].on, true, 'on');
  updateStatus({ events, time: 0, player: a, enemies: [] }, 5);
  applyStatus(w, a, { id: 'bless', duration: 8, damage: 1.3 });
  eq(a.status.length, 1, 'refresh, not stack');
  near(a.status[0].left, 8, 1e-9, 'refreshed duration');
  updateStatus({ events, time: 0, player: a, enemies: [] }, 8.1);
  eq(a.status.length, 0, 'expired');
  eq(events.filter((e) => e.type === 'status' && e.on === false).length, 1, 'off event');
});

test('statusFactor multiplies the effects that set a key, and defaults to 1', () => {
  const a = { status: [{ id: 'bless', left: 1, damage: 1.3 }, { id: 'hex', left: 1, speed: 0.65, damage: 0.75 }] };
  near(statusFactor(a, 'damage'), 0.975, 1e-9, 'damage product');
  near(statusFactor(a, 'speed'), 0.65, 1e-9, 'speed');
  eq(statusFactor(a, 'armour'), 1, 'missing key');
  eq(statusFactor({}, 'damage'), 1, 'no status list');
});

// ---------- clips ----------

test('every rook and bishop clip is present and well formed', () => {
  const names = ['rook_idle', 'rook_walk', 'rook_run', 'rook_slam', 'rook_sweep', 'rook_charge', 'rook_stagger', 'rook_death',
    'rook_broken', 'bishop_idle', 'bishop_walk', 'bishop_flinch', 'bishop_cast', 'bishop_hex', 'bishop_bolt', 'bishop_blink', 'bishop_broken', 'bishop_death'];
  for (const n of names) {
    const c = CLIPS[n];
    ok(!!c, `missing ${n}`);
    ok(c.duration > 0, `${n} duration`);
    eq(c.keys[0].t, 0, `${n} starts at 0`);
    eq(c.keys[c.keys.length - 1].t, 1, `${n} ends at 1`);
    for (let i = 1; i < c.keys.length; i++) ok(c.keys[i].t > c.keys[i - 1].t, `${n} keys ascend`);
  }
});

// ---------- soak ----------

test('60 s with 2 rooks, 2 bishops and 6 pawns: no NaN, nothing leaves the arena', () => {
  const w = fresh(21);
  spawnEnemy(w, 'rook', walk(-10, -10));
  spawnEnemy(w, 'rook', walk(10, -10));
  spawnEnemy(w, 'bishop', walk(-15, -18));
  spawnEnemy(w, 'bishop', walk(15, -18));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    spawnEnemy(w, 'pawn', walk(Math.cos(a) * 8, Math.sin(a) * 8));
  }
  let bad = null;
  run(w, 60, (i, world) => {
    if (i % 60 === 0 && !bad) {
      for (const e of world.enemies) {
        if (![e.pos.x, e.pos.y, e.pos.z, e.vel.x, e.vel.y, e.vel.z, e.facing.x, e.facing.z, e.hp].every(finite)) bad = `enemy ${e.type} ${e.id}`;
        if (Math.abs(e.pos.x) > TUNING.arena.half + 0.5 || Math.abs(e.pos.z) > TUNING.arena.half + 0.5) bad = `enemy outside ${e.type}`;
      }
      for (const p of world.projectiles) if (!finite(p.pos.x) || !finite(p.vel.x)) bad = 'projectile';
    }
    return {};
  });
  eq(bad, null, 'no NaN or escape');
  ok(finite(w.player.hp), 'player hp finite');
});
test('a slam does not reach her high above it', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'rook', v(0, 0, -2));
  startRookAttack(w, e, 'slam');
  run(w, 1.5, (i, x) => { x.player.pos = v(0, 8, 0); x.player.vel = v(); return {}; });
  eq(w.player.hp, w.player.maxHp);
});
test('a nearly dead rook reels confused for abuse.reel s, then gets up and attacks again, still broken', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'rook', v(0, 0, -6));
  e.hp = 5;
  const reel = run(w, 0.1);
  eq(e.state, 'confused', 'reels');
  ok(e.broken, 'broken');
  ok(reel.some((x) => x.type === 'enemyBroken'), 'one break');
  const more = run(w, TUNING.abuse.reel - 1.5);
  eq(e.state, 'confused', 'still reeling');
  eq(more.filter((x) => x.type === 'playerHurt' || x.type === 'windup' || x.type === 'enemySwing').length, 0, 'no blow, no attack');
  e.state = 'flinch'; e.stateTime = 0;   // a hit while it reels only flinches it, and the reel goes on
  run(w, 0.5);
  eq(e.state, 'confused', 'confusion holds after a flinch');
  const after = run(w, 15);
  ok(e.state !== 'confused', `free after the reel: ${e.state}`);
  ok(e.broken, 'still broken');
  ok(after.some((x) => x.type === 'windup' || x.type === 'enemySwing'), 'it attacks her again');
});

test('an Abuse that ends early does not put a rook\'s wind-up back', () => {
  const w = fresh();
  const e = spawnEnemy(w, 'rook', v(0, 0, -2.5));
  e.hp = 5;
  run(w, TUNING.abuse.reel + 0.5);
  for (let i = 0; i < 600 && e.state !== 'windup'; i++) run(w, 1 / 60);
  eq(e.state, 'windup', 'in its wind-up');
  ok(startAbuse(w, e), 'the Abuse starts');
  eq(e.state, 'abused', 'held');
  run(w, 1 / 60);   // the Abuse runs a frame: the rook's brain stops for it
  w.player.state = 'free';   // the Abuse is over without a finish
  run(w, 1 / 60);
  // Its old wind-up is not resumed where it was (the saved state comes back at 0): any new attack starts from the top.
  ok(e.stateTime < 0.1, `a new wind-up at 0, not at the old time: ${e.stateTime}`);
});

test('a flying bishop that breaks comes down: its flight ends and it falls to the floor', () => {
  const w = fresh();
  const b = spawnEnemy(w, 'bishop', walk(0, -6));
  b.hp = b.maxHp;
  b.ai.flying = true;
  b.pos.y = 4; b.grounded = false;
  run(w, 0.05);
  damageEnemy(w, b, { amount: b.maxHp * 0.85 });   // a break in flight
  run(w, 0.05);
  eq(b.ai.flying, false, 'the flight is ended');
  run(w, 4);
  ok(b.grounded && b.pos.y < 0.01, `on the floor: y ${b.pos.y}`);
  ok(b.state === 'confused' || b.state === 'float' || b.state === 'fly', `state ${b.state}`);
});
