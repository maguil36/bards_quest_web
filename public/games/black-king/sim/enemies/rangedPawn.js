// rangedPawn.js: a blaster pawn. Calm, it takes cover: a spot 2.2 m behind an ally as seen from her (with no ally, a
// spot far off on her far side) and shoots from there. Hunted (she turns on it, closes in, or aims at it), it runs
// for the next cover and cannot shoot for a second. Attacks: a 0.6 s windup, then a 3-shot burst through
// spawnProjectile. Shots lead her a little. Shooters have their own token pool (squad.js). Enraged: the old ring,
// closes to 6 m and fires faster.
import { ENEMIES } from '../../data/enemies.js';
import { PROJECTILE, RANGED_AI } from '../../data/enemyAI.js';
import { TUNING } from '../../data/tuning.js';
import { statusFactor } from '../statusEffects.js';
import { spawnProjectile } from '../projectiles.js';
import { makePawnBrain, enter, steer, halt, faceTarget, planar, speedFor } from './pawn.js';
import { idleActStep, bowFirst } from './acts.js';
import { approach } from './pawnMoves.js';

// Who it can hide behind, best first. Anything else is no cover.
const COVER_RANK = { rook: 0, shieldPawn: 1, bishop: 2, pawn: 3, leadPawn: 3 };
// The arena edge it keeps 2 m from.
const EDGE = TUNING.arena.half - 2;

const kit = {
  noScatter: true,   // shoots her on walls and ceilings instead of scattering
  init(world, e) {
    const D = ENEMIES.rangedPawn, ai = e.ai;
    ai.standoff = world.rng.range(D.standoff[0], D.standoff[1]);   // the enraged ring's spacing
    ai.shotsLeft = 0;
    ai.nextShot = 0;
    ai.cover = null; ai.coverAlly = null;
    ai.coverT = world.rng.range(0, RANGED_AI.coverEvery);          // staggered: not all pick at once
    ai.hunted = false; ai.noShotUntil = -Infinity;
    ai.side = null; ai.sideEnd = 0; ai.sideAt = -Infinity;
  },
  pre: hunter,
  strikeEnter(world, e) {
    e.ai.shotsLeft = ENEMIES.rangedPawn.shots;
    e.ai.nextShot = 0;
  },
  strikeTime: (e) => burstTime(e),
  states: { circle, strike }
};

export const rangedBrain = makePawnBrain('rangedPawn', kit);

function shotGap(e) {
  const D = ENEMIES.rangedPawn;
  return D.shotGap * (e.antagonized ? D.enragedGapFactor : 1);
}

// Time from the first shot to the end of the burst.
function burstTime(e) {
  return (ENEMIES.rangedPawn.shots - 1) * shotGap(e) + 0.05;
}

// Hunted: it breaks off a windup that has not fired yet, and picks a new cover at once. Shooting waits a second.
function hunter(world, e) {
  if (e.antagonized) return undefined;
  const ai = e.ai;
  const h = hunted(world, e);
  if (h) ai.noShotUntil = world.time + RANGED_AI.noShot;
  if (h && !ai.hunted) ai.coverT = 0;
  ai.hunted = h;
  if (h && e.state === 'windup') {
    e.hasToken = false;
    enter(world, e, 'circle');
    return true;
  }
  return undefined;
}

// She faces it within huntFace and closes in faster than huntClose, or she is within huntNear, or she aims at it.
function hunted(world, e) {
  const p = world.player, R = RANGED_AI;
  const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz);
  if (d < 1e-6) return true;
  const fl = Math.hypot(p.facing.x, p.facing.z) || 1;
  const face = (p.facing.x * dx + p.facing.z * dz) / (fl * d);
  const closing = (p.vel.x * dx + p.vel.z * dz) / d;
  if (face > Math.cos((R.huntFace * Math.PI) / 180) && closing > R.huntClose) return true;
  if (d <= R.huntNear) return true;
  const a = p.attack;
  return !!(a && a.aiming && face > Math.cos((R.aimFace * Math.PI) / 180));
}

// Calm: cover and shoot from it. Enraged: the old ring. Hunted or not in cover: run to the cover spot.
function circle(world, e, dt) {
  if (e.antagonized) { ringRange(world, e, dt); return; }
  if (e.hasToken) { if (!bowFirst(world, e)) enter(world, e, 'windup'); return; }
  const ai = e.ai, R = RANGED_AI, D = ENEMIES.rangedPawn;
  e.cooldown -= dt;
  ai.coverT -= dt;
  if (ai.coverT <= 0 || !ai.cover) { pickCover(world, e); ai.coverT = R.coverEvery; }
  e.wantsToken = false;
  if (idleActStep(world, e, dt)) return;
  const spot = ai.cover;
  // A sidestep out of the line of fire, then the shot from there.
  if (ai.side) {
    if (planar(e.pos, ai.side) < 0.3 || world.time >= ai.sideEnd) { ai.side = null; ai.sideAt = world.time; }
    else { walkTo(world, e, ai.side.x, ai.side.z, R.coverSpeed, dt); return; }
  }
  const inCover = planar(e.pos, spot) <= R.coverHere;
  e.mood = ai.hunted ? 'scurry' : inCover && ai.coverAlly != null ? 'duck' : null;   // for the picture: data/enemyLook.js
  const hold = !!world.squad && !!world.squad.order && world.squad.order.name === 'hold';
  const canShoot = e.cooldown <= 0 && inCover && !hold && world.time >= ai.noShotUntil;
  if (canShoot && world.time - ai.sideAt > R.sideWait) {
    const blocker = blockerOf(world, e);
    if (blocker) {
      ai.side = sidePoint(world, e, blocker);
      ai.sideEnd = world.time + 1.2;
      walkTo(world, e, ai.side.x, ai.side.z, R.coverSpeed, dt);
      return;
    }
  }
  e.wantsToken = canShoot;
  // Running when hunted, walking otherwise.
  const factor = ai.hunted ? D.fleeSpeed / D.speed : R.coverSpeed;
  walkTo(world, e, spot.x, spot.z, factor, dt);
}

// Walks to (x, z) at `factor` of its walking speed, turned to her.
function walkTo(world, e, x, z, factor, dt) {
  approach(e, x, z, speedFor(e, factor), dt);
  faceTarget(world, e);
}

// The spot it wants: 2.2 m behind the best ally that is 9 to 18 m from her, not one another shooter hides behind.
// With none, the far spot (fallback).
function pickCover(world, e) {
  const spot = behindAlly(world, e) || fallbackSpot(world, e);
  e.ai.cover = { x: spot.x, z: spot.z };
  e.ai.coverAlly = spot.ally;
}

function behindAlly(world, e) {
  const p = world.player.pos, R = RANGED_AI;
  const claimed = new Set();
  for (const o of world.enemies) {
    if (o !== e && o.type === 'rangedPawn' && o.state !== 'dead' && o.ai.coverAlly != null) claimed.add(o.ai.coverAlly);
  }
  const allies = world.enemies
    .filter((o) => o !== e && o.kind === 'enemy' && o.state !== 'dead' && COVER_RANK[o.type] !== undefined && !claimed.has(o.id))
    .sort((a, b) => (COVER_RANK[a.type] - COVER_RANK[b.type]) || (planar(e.pos, a.pos) - planar(e.pos, b.pos)));
  for (const a of allies) {
    const dx = a.pos.x - p.x, dz = a.pos.z - p.z, l = Math.hypot(dx, dz);
    if (l < 1e-6) continue;
    const x = a.pos.x + (dx / l) * R.behind, z = a.pos.z + (dz / l) * R.behind;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < R.coverMin || d > R.coverMax || Math.abs(x) > EDGE || Math.abs(z) > EDGE) continue;
    return { x, z, ally: a.id };
  }
  return null;
}

// No ally to use: the spot R m from her, within fallbackArc of where it stands, that is farthest from her facing. The
// spot it had is kept while it is still behind her (dot 0 or less): a walk of up to fallbackArc stays about 9 m from
// her.
function fallbackSpot(world, e) {
  const p = world.player, R = RANGED_AI;
  const fl = Math.hypot(p.facing.x, p.facing.z) || 1;
  const fx = p.facing.x / fl, fz = p.facing.z / fl;
  const dotOf = (x, z) => ((x - p.pos.x) * fx + (z - p.pos.z) * fz) / R.fallbackR;
  const base = Math.atan2(e.pos.z - p.pos.z, e.pos.x - p.pos.x);
  const arc = (R.fallbackArc * Math.PI) / 180;
  let best = null, bestDot = Infinity;
  for (let k = 0; k <= 20; k++) {
    const a = base + (-1 + (2 * k) / 20) * arc;
    const x = p.pos.x + Math.cos(a) * R.fallbackR, z = p.pos.z + Math.sin(a) * R.fallbackR;
    if (Math.abs(x) > EDGE || Math.abs(z) > EDGE) continue;
    const dot = dotOf(x, z);
    if (dot < bestDot) { bestDot = dot; best = { x, z }; }
  }
  const prev = e.ai.cover;
  if (prev && e.ai.coverAlly == null && Math.abs(prev.x) <= EDGE && Math.abs(prev.z) <= EDGE
    && planarTo(prev, p.pos) >= R.coverMin && dotOf(prev.x, prev.z) <= 0) {
    return { x: prev.x, z: prev.z, ally: null };
  }
  return best ? { ...best, ally: null } : { x: e.pos.x, z: e.pos.z, ally: null };
}

function planarTo(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }

// The living enemy that stands near the line from it to her (within sideLine), if any.
function blockerOf(world, e) {
  const p = world.player.pos, R = RANGED_AI;
  const dx = p.x - e.pos.x, dz = p.z - e.pos.z, len2 = dx * dx + dz * dz;
  if (len2 < 1e-9) return null;
  for (const o of world.enemies) {
    if (o === e || o.kind !== 'enemy' || o.state === 'dead') continue;
    const t = ((o.pos.x - e.pos.x) * dx + (o.pos.z - e.pos.z) * dz) / len2;
    if (t <= 0 || t >= 1) continue;
    if (Math.hypot(o.pos.x - (e.pos.x + dx * t), o.pos.z - (e.pos.z + dz * t)) < R.sideLine) return o;
  }
  return null;
}

// One step sideways from its spot, away from the blocker.
function sidePoint(world, e, blocker) {
  const p = world.player.pos, R = RANGED_AI;
  const dx = p.x - e.pos.x, dz = p.z - e.pos.z, l = Math.hypot(dx, dz) || 1;
  const px = -dz / l, pz = dx / l;
  const away = (blocker.pos.x - e.pos.x) * px + (blocker.pos.z - e.pos.z) * pz > 0 ? -1 : 1;
  return { x: e.pos.x + px * away * R.sideStep, z: e.pos.z + pz * away * R.sideStep };
}

// The old spacing ring: a point at its standoff from her, offset a little sideways. Too close, it backs off. Enraged
// only: it holds 6 m.
function ringRange(world, e, dt) {
  const D = ENEMIES.rangedPawn, R = RANGED_AI, ai = e.ai;
  const p = world.player.pos;
  const d = planar(e.pos, p);
  e.cooldown -= dt;
  e.wantsToken = e.cooldown <= 0 && d <= D.maxRange;
  if (e.hasToken && d <= D.maxRange) { if (!bowFirst(world, e)) enter(world, e, 'windup'); return; }
  if (idleActStep(world, e, dt)) return;
  const want = e.antagonized ? D.enragedStandoff : ai.standoff;
  let rx = e.pos.x - p.x, rz = e.pos.z - p.z;
  const l = Math.hypot(rx, rz);
  if (l > 1e-6) { rx /= l; rz /= l; } else { rx = 1; rz = 0; }
  const tx = p.x + rx * want - rz * ai.orbit * R.strafeOffset;
  const tz = p.z + rz * want + rx * ai.orbit * R.strafeOffset;
  const close = !e.antagonized && d < D.minRange;
  steer(e, tx, tz, speedFor(e, R.strafeSpeed * (close ? R.retreatSpeed : 1)), dt);
}

// The burst: stands still, faces her, fires on schedule.
function strike(world, e, dt) {
  halt(e, dt);
  faceTarget(world, e);
  const gap = shotGap(e), ai = e.ai;
  while (ai.shotsLeft > 0 && e.stateTime + 1e-9 >= ai.nextShot) {
    fire(world, e);
    ai.shotsLeft--;
    ai.nextShot += gap;
  }
  if (e.stateTime >= burstTime(e)) enter(world, e, 'recover');
}

// One shot from the muzzle at her body, led by her velocity over the flight time.
function fire(world, e) {
  const D = ENEMIES.rangedPawn, p = world.player;
  const from = { x: e.pos.x, y: e.pos.y + D.muzzle, z: e.pos.z };
  const h = PROJECTILE.hitHeight;
  const aim = { x: p.pos.x + p.up.x * h, y: p.pos.y + p.up.y * h, z: p.pos.z + p.up.z * h };
  const flight = Math.hypot(aim.x - from.x, aim.y - from.y, aim.z - from.z) / D.shotSpeed;
  const t = flight * D.lead;
  const tx = aim.x + p.vel.x * t, ty = aim.y + p.vel.y * t, tz = aim.z + p.vel.z * t;
  let dx = tx - from.x, dy = ty - from.y, dz = tz - from.z;
  const l = Math.hypot(dx, dy, dz);
  if (l < 1e-6) {
    dx = 0;
    dy = 0;
    dz = 1;
  } else {
    dx /= l;
    dy /= l;
    dz /= l;
  }
  const s = D.shotSpeed;
  const pr = spawnProjectile(world, {
    owner: e.id, pos: from, vel: { x: dx * s, y: dy * s, z: dz * s },
    radius: PROJECTILE.radius,
    damage: D.shotDamage * (e.antagonized ? TUNING.antagonize.damage : 1) * statusFactor(e, 'damage'),
    type: D.shotType
  });
  pr.onHit = () => { e.ai.hitLanded = true; };   // a shot that hits her counts for a gloat
}
