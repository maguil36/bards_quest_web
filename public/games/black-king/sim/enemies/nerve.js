// nerve.js: how timid pawns (pawn and shieldPawn, not antagonized) circle her. Faced, a pawn keeps its distance and
// backs off if she comes close. When she is not minding it (an opening: she looks away, is in an attack on someone
// else, in an Abuse or hurt) it creeps in. It takes an attack token at an opening, under a rush order, or after it
// has waited past its patience. Orders from the lead pawn (leadPawn.js) change where they stand: hold, surround,
// cover.
import { statusFactor } from '../statusEffects.js';
import { ENEMIES } from '../../data/enemies.js';
import { NERVE, PAWN_AI, LEAD_AI } from '../../data/enemyAI.js';
import { approach } from './pawnMoves.js';
import { idleActStep } from './acts.js';

export const TIMID_TYPES = new Set(['pawn', 'shieldPawn']);

// True when she is not minding this pawn: she is looking more than openAngle away from it, or she is in an Abuse,
// hurt, or in an attack on another enemy.
function opening(world, e) {
  const p = world.player;
  if (p.state === 'abuse' || p.state === 'hurt') return true;
  if (p.state === 'attack' && p.attack && p.attack.target != null && p.attack.target !== e.id) return true;
  const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, l = Math.hypot(dx, dz);
  if (l < 1e-6) return false;
  const fl = Math.hypot(p.facing.x, p.facing.z);
  if (fl < 1e-6) return true;   // she looks straight up or down: no way to tell she faces it
  const cos = (p.facing.x * dx + p.facing.z * dz) / (fl * l);
  return cos < Math.cos((NERVE.openAngle * Math.PI) / 180);
}

// One step of a timid pawn's circle (pawn.js calls this for a free pawn in its circle state).
export function timidCircle(world, e, dt) {
  const ai = e.ai, p = world.player.pos, sq = world.squad;
  const ord = sq && sq.order ? sq.order : null;
  const hold = !!ord && ord.name === 'hold';
  e.mood = 'wary';   // for the picture: data/enemyLook.js
  const open = opening(world, e);
  const d = Math.hypot(e.pos.x - p.x, e.pos.z - p.z);
  e.cooldown -= dt;
  ai.waitT = e.cooldown <= 0 ? ai.waitT + dt : 0;
  e.wantsToken = e.cooldown <= 0 && !hold && (open || ai.waitT >= ai.patience);
  if (idleActStep(world, e, dt)) return;
  // The ring is kept on its own bearing from her, so it never walks across her to reach a point on the far side.
  const bearing = Math.atan2(e.pos.z - p.z, e.pos.x - p.x);
  // Hold: everyone backs off to a fixed distance and waits.
  if (hold) { ai.angle = bearing; ring(world, e, dt, LEAD_AI.holdR, 0.8); return; }
  // An opening: it creeps in on its bearing.
  if (open) {
    e.mood = 'sneak';
    ai.angle = bearing;
    ring(world, e, dt, NERVE.creepTo, 0.9);
    return;
  }
  // A cover order: a shield stands in front of the shooters, on the line to her.
  if (ord && ord.name === 'cover' && e.type === 'shieldPawn') {
    const s = shieldSpot(world, e);
    if (s) { moveTo(world, e, s.x, s.z, 0.8, dt); return; }
  }
  // A surround order: a place on the ring, and the pawn whose turn it is creeps in.
  if (ord && ord.angles && ord.angles[e.id] !== undefined) {
    ai.angle = ord.angles[e.id];
    const creep = ord.index[e.id] === ord.turn;
    if (creep) e.mood = 'sneak';
    ring(world, e, dt, creep ? NERVE.surroundCreep : NERVE.surroundR, 0.8);
    return;
  }
  // She faces it: keep the distance. Too close, it backs away facing her, at walking speed.
  if (d < NERVE.backAt) { ai.angle = bearing; ring(world, e, dt, ai.keep, 1); return; }
  if (ai.pauseT > 0) {
    ai.pauseT -= dt;
    approach(e, e.pos.x, e.pos.z, 0, dt);
    faceHer(world, e);
    return;
  }
  ai.nextStop -= dt;
  if (ai.nextStop <= 0) {
    ai.pauseT = world.rng.range(NERVE.stop[0], NERVE.stop[1]);
    ai.nextStop = world.rng.range(NERVE.stopEvery[0], NERVE.stopEvery[1]);
  }
  ai.angle = bearing + ai.orbit * NERVE.strafe * dt;   // drifts round her, slowly
  const far = d > PAWN_AI.runDistance;
  ring(world, e, dt, ai.keep, far ? PAWN_AI.runFactor : PAWN_AI.circleSpeedFactor);
}

// Walks to the point at radius R from her on its angle, at `factor` of its walking speed.
function ring(world, e, dt, R, factor) {
  const p = world.player.pos, a = e.ai.angle;
  moveTo(world, e, p.x + Math.cos(a) * R, p.z + Math.sin(a) * R, factor, dt);
}

// Accelerates toward (tx, tz) at `factor` of its walking speed, always facing her.
function moveTo(world, e, tx, tz, factor, dt) {
  approach(e, tx, tz, ENEMIES[e.type].speed * e.ai.trait * statusFactor(e, 'speed') * factor, dt);
  faceHer(world, e);
}

// Turns the facing to her (in the floor plane).
function faceHer(world, e) {
  const p = world.player.pos;
  const dx = p.x - e.pos.x, dz = p.z - e.pos.z, l = Math.hypot(dx, dz);
  if (l > 1e-6) { e.facing.x = dx / l; e.facing.y = 0; e.facing.z = dz / l; }
}

// The point a shield stands on during a cover order: 3 m in front of the nearest shooter, on the line to her.
function shieldSpot(world, e) {
  const p = world.player.pos;
  let best = null, bestD = Infinity;
  for (const o of world.enemies) {
    if (o.type !== 'rangedPawn' || o.state === 'dead') continue;
    const d = (o.pos.x - e.pos.x) ** 2 + (o.pos.z - e.pos.z) ** 2;
    if (d < bestD) { bestD = d; best = o; }
  }
  if (!best) return null;
  const dx = p.x - best.pos.x, dz = p.z - best.pos.z, l = Math.hypot(dx, dz);
  if (l < 1e-6) return null;
  return { x: best.pos.x + (dx / l) * 3, z: best.pos.z + (dz / l) * 3 };
}
