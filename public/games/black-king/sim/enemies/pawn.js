// pawn.js: the sword pawn brain. A Halo grunt: brave in a group, a coward alone (spec section 8).
// Morale, tokens and the squad rules live in squad.js. This file only decides what one pawn does.
import { ENEMIES } from '../../data/enemies.js';
import { TUNING } from '../../data/tuning.js';
import { PAWN_AI } from '../../data/enemyAI.js';
import { livingAllies } from '../squad.js';
import { callHurt } from '../projectiles.js';

const D = ENEMIES.pawn;
// States where a sudden drop in morale makes the pawn panic.
const PANIC_FROM = new Set(['idle', 'circle', 'advance', 'windup', 'recover']);
// States that only exist because of morale. Antagonized pawns leave them at once.
const MORALE_STATES = new Set(['scared', 'flee', 'regroup', 'rally']);

export const pawnBrain = { init, update };

function init(world, e) {
  const r = world.rng, ai = e.ai;
  ai.trait = r.range(PAWN_AI.trait[0], PAWN_AI.trait[1]);
  ai.circleR = r.range(D.circleRadius[0], D.circleRadius[1]);
  ai.orbit = r.next() < 0.5 ? -1 : 1;
  ai.angle = r.range(0, Math.PI * 2);
  ai.loneTime = 0; ai.fleeTime = 0; ai.landTimer = 0; ai.airborne = false;
  ai.scatterTo = null; ai.scatterWait = 0; ai.desperate = false; ai.abuseNoted = false;
  e.cooldown = r.range(D.cooldown[0], D.cooldown[1]);
}

function update(world, e, dt) {
  const ai = e.ai;
  const sq = world.squad;
  const unreach = !!(sq && sq.unreachable);
  const allies = livingAllies(world, e);
  ai.loneTime = allies.length ? 0 : ai.loneTime + dt;
  if (!ai.desperate && ai.loneTime >= PAWN_AI.loneDesperate) goDesperate(world, e);
  if (e.antagonized && MORALE_STATES.has(e.state)) enter(world, e, 'circle');
  if (!e.antagonized && !ai.desperate && e.morale < D.morale.scaredBelow && PANIC_FROM.has(e.state)) {
    enter(world, e, 'scared');
    return;
  }
  if (unreach && (e.state === 'circle' || e.state === 'advance' || e.state === 'idle')) {
    chooseScatter(world, e);
    enter(world, e, 'regroup');
    return;
  }
  switch (e.state) {
    case 'idle': enter(world, e, 'circle'); break;
    case 'circle': circle(world, e, dt); break;
    case 'advance': advance(world, e, dt); break;
    case 'windup':
      faceTarget(world, e); halt(e, dt);
      if (e.stateTime >= D.windup) enter(world, e, 'strike');
      break;
    case 'strike':
      halt(e, dt);
      if (e.stateTime >= D.strike) enter(world, e, 'recover');
      break;
    case 'recover':
      halt(e, dt);
      if (e.stateTime >= D.recover) finishAttack(world, e);
      break;
    case 'scared':
      halt(e, dt);
      if (e.stateTime >= PAWN_AI.scaredTime) enter(world, e, 'flee');
      break;
    case 'flee': flee(world, e, dt, allies); break;
    case 'regroup': regroup(world, e, dt, allies); break;
    case 'rally':
      halt(e, dt);
      if (e.stateTime >= PAWN_AI.rallyTime) enter(world, e, 'circle');
      break;
    default: break;
  }
}

// Changes state and does the entry effects. Emits the events the render and audio listen for.
function enter(world, e, state) {
  e.state = state;
  if (state === 'windup') {
    faceTarget(world, e);
    world.events.push({ type: 'windup', time: world.time, enemyId: e.id, duration: D.windup });
  } else if (state === 'strike') {
    world.events.push({ type: 'enemySwing', time: world.time, enemyId: e.id });
    strikeHit(world, e);
  } else if (state === 'scared') {
    world.events.push({ type: 'scared', time: world.time, enemyId: e.id });
    if (e.grounded) e.vel.y = PAWN_AI.hopSpeed;
  } else if (state === 'flee') {
    e.ai.fleeTime = 0;
  }
}

function speedOf(e) {
  return D.speed * e.ai.trait * (e.antagonized ? TUNING.antagonize.speed : 1);
}

function reachOf(world, e) {
  return D.range + TUNING.player.radius + e.radius;
}

function circle(world, e, dt) {
  if (e.hasToken) { enter(world, e, 'advance'); return; }
  const p = world.player.pos, ai = e.ai;
  e.cooldown -= dt;
  e.wantsToken = e.cooldown <= 0;
  ai.angle += ai.orbit * PAWN_AI.orbitSpeed * dt;
  steer(e, p.x + Math.cos(ai.angle) * ai.circleR, p.z + Math.sin(ai.angle) * ai.circleR, speedOf(e) * PAWN_AI.circleSpeedFactor, dt);
}

function advance(world, e, dt) {
  if (!e.hasToken) { enter(world, e, 'circle'); return; }
  e.wantsToken = false;
  const p = world.player.pos;
  if (planar(e.pos, p) <= reachOf(world, e)) { enter(world, e, 'windup'); return; }
  steer(e, p.x, p.z, speedOf(e), dt);
}

function flee(world, e, dt, allies) {
  const ai = e.ai, p = world.player.pos;
  ai.fleeTime += dt;
  let ax = e.pos.x - p.x, az = e.pos.z - p.z;
  unit(ax, az, (x, z) => { ax = x; az = z; });
  if (allies.length) {
    let cx = 0, cz = 0;
    for (const o of allies) { cx += o.pos.x; cz += o.pos.z; }
    cx = cx / allies.length - e.pos.x; cz = cz / allies.length - e.pos.z;
    unit(cx, cz, (x, z) => { ax += x * PAWN_AI.allyPull; az += z * PAWN_AI.allyPull; });
    unit(ax, az, (x, z) => { ax = x; az = z; });
  }
  // Aim a step away, then clamp the aim point into the arena so a flight never leaves it.
  const lim = TUNING.arena.half - 2;
  const tx = clampTo(e.pos.x + ax * PAWN_AI.fleeLead, lim);
  const tz = clampTo(e.pos.z + az * PAWN_AI.fleeLead, lim);
  steer(e, tx, tz, D.fleeSpeed * ai.trait, dt);
  if (ai.fleeTime >= PAWN_AI.fleeTime) enter(world, e, 'regroup');
}

function regroup(world, e, dt, allies) {
  const ai = e.ai;
  if (ai.scatterTo) {
    const s = ai.scatterTo;
    if (planar(e.pos, s) < PAWN_AI.scatterArrive) {
      ai.scatterTo = null;
      ai.scatterWait = PAWN_AI.scatterWait;
      halt(e, dt);
    } else {
      steer(e, s.x, s.z, D.fleeSpeed * ai.trait, dt);
    }
    return;
  }
  if (ai.scatterWait > 0) { ai.scatterWait -= dt; halt(e, dt); return; }
  if (world.squad && world.squad.unreachable) { chooseScatter(world, e); return; }
  let cx = e.pos.x, cz = e.pos.z;
  for (const o of allies) { cx += o.pos.x; cz += o.pos.z; }
  const n = allies.length + 1;
  cx /= n; cz /= n;
  if (Math.hypot(cx - e.pos.x, cz - e.pos.z) > PAWN_AI.regroupStop) steer(e, cx, cz, speedOf(e) * 0.8, dt);
  else halt(e, dt);
  if (n >= D.morale.groupSize || e.morale > D.morale.rallyAt) rallyGroup(world, e);
}

// The leader shouts once. Every regrouping pawn joins in and attacks, within the token limit.
function rallyGroup(world, leader) {
  world.events.push({ type: 'rally', time: world.time, enemyId: leader.id });
  for (const o of world.enemies) {
    if (o.type !== 'pawn' || o.state !== 'regroup') continue;
    o.ai.scatterTo = null;
    o.morale = Math.max(o.morale, D.morale.rallyAt);
    o.cooldown = 0;
    enter(world, o, 'rally');
  }
}

function goDesperate(world, e) {
  e.ai.desperate = true;
  e.ai.loneTime = 0;
  e.morale = Math.max(e.morale, D.morale.rallyAt);
  e.cooldown = 0;
  if (MORALE_STATES.has(e.state) || e.state === 'idle') enter(world, e, 'circle');
}

function finishAttack(world, e) {
  e.ai.desperate = false;
  e.hasToken = false;
  const r = world.rng;
  e.cooldown = r.range(D.cooldown[0], D.cooldown[1]) * (e.antagonized ? TUNING.antagonize.cooldownFactor : 1);
  enter(world, e, 'circle');
}

// A scatter point far from her, on the floor, inside the arena.
function chooseScatter(world, e) {
  const p = world.player.pos, r = world.rng;
  const lim = TUNING.arena.half - 3;
  const a = r.range(0, Math.PI * 2), d = r.range(PAWN_AI.scatterMin, PAWN_AI.scatterMax);
  e.ai.scatterTo = { x: clampTo(p.x + Math.cos(a) * d, lim), y: 0, z: clampTo(p.z + Math.sin(a) * d, lim) };
}

// The swing: a hit test at the moment of entering strike. One call to hurtPlayer per swing.
function strikeHit(world, e) {
  const p = world.player;
  const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z;
  const d = Math.hypot(dx, dz);
  if (d > reachOf(world, e)) return;
  if (Math.abs(p.pos.y - e.pos.y) > PAWN_AI.strikeHeight) return;
  if (d > 1e-6) {
    const facingDot = (e.facing.x * dx + e.facing.z * dz) / d;
    if (facingDot < Math.cos((PAWN_AI.arc / 2) * Math.PI / 180)) return;
  }
  const amount = D.damage * (e.antagonized ? TUNING.antagonize.damage : 1);
  callHurt(world, { amount, from: { x: e.pos.x, y: e.pos.y, z: e.pos.z }, sourceId: e.id });
}

// Moves toward (tx, tz) on the floor plane, accelerating with a limit. Turns the facing to the way it moves.
function steer(e, tx, tz, speed, dt) {
  const dx = tx - e.pos.x, dz = tz - e.pos.z;
  const d = Math.hypot(dx, dz);
  let wx = 0, wz = 0;
  if (d > 0.01 && speed > 0) {
    const s = speed * Math.min(1, d);
    wx = (dx / d) * s; wz = (dz / d) * s;
  }
  const max = PAWN_AI.accel * dt;
  e.vel.x += clampTo(wx - e.vel.x, max);
  e.vel.z += clampTo(wz - e.vel.z, max);
  const sp = Math.hypot(e.vel.x, e.vel.z);
  if (sp > 0.2) { e.facing.x = e.vel.x / sp; e.facing.z = e.vel.z / sp; }
}

function halt(e, dt) { steer(e, e.pos.x, e.pos.z, 0, dt); }

function faceTarget(world, e) {
  const p = world.player.pos;
  unit(p.x - e.pos.x, p.z - e.pos.z, (x, z) => { e.facing.x = x; e.facing.y = 0; e.facing.z = z; });
}

function planar(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }

// Calls set(x, z) with the unit vector of (x, z), or with (1, 0) when it has no length.
function unit(x, z, set) {
  const l = Math.hypot(x, z);
  if (l > 1e-9) set(x / l, z / l); else set(1, 0);
}

// Clamps x to [-lim, lim].
function clampTo(x, lim) { return Math.max(-lim, Math.min(lim, x)); }
