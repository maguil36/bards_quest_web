// rook.js: the rook brain. Large and slow: slams, sweeps and a charge when she stays far away.
// Heavy hits build stagger (100 = kneels for 2 s). A parry staggers it at once. It never flinches from a hit:
// absorbFlinch undoes the flinch that combat.damageEnemy sets, and keeps the action going.
// Enraged (antagonized): runs, turns quickly, and chains slam and sweep. Shows: a scratch while it walks far from her,
// and a stuck act after a slam that hit nothing (enemies/acts.js).
import { ROOK_AI } from '../../data/enemies-heavy.js';
import { ACTS } from '../../data/quirks.js';
import { TUNING } from '../../data/tuning.js';
import { callHurt } from '../projectiles.js';
import { statusFactor } from '../statusEffects.js';
import { tellWhenDue } from './pawnMoves.js';
import { startAct, endAct, updateAct, farAct } from './acts.js';

const clampTo = (x, lim) => Math.max(-lim, Math.min(lim, x));
const planar = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });
const copy = (a) => ({ x: a.x, y: a.y, z: a.z });

export const rookBrain = { init, update, absorbFlinch, interrupt };

const isSlam = (attack) => attack === 'slam' || attack === 'stomp';

function init(world, e) {
  const ai = e.ai;
  ai.attack = null; ai.windupLen = 0; ai.hitDone = false; ai.shock = null; ai.shockDef = null; ai.chargeDir = null;
  ai.onlyMove = null;
  ai.saved = { state: 'idle', time: 0 };
  ai.stagger = 0; ai.quiet = ROOK_AI.staggerQuiet;
  ai.actT = world.rng.range(ACTS.rook.every[0], ACTS.rook.every[1]); ai.landed = false;
  ai.chargeCd = world.rng.range(ROOK_AI.chargeCooldown[0], ROOK_AI.chargeCooldown[1]);
  e.state = 'idle';
}

// Runs after the stun rules. Saves the state so a flinch can be undone next step.
function update(world, e, dt) {
  const ai = e.ai;
  ai.saved = { state: e.state, time: e.stateTime };
  ai.chargeCd = Math.max(0, ai.chargeCd - dt);
  ai.quiet += dt;
  if (ai.quiet >= ROOK_AI.staggerQuiet && ai.stagger > 0 && e.state !== 'stagger') {
    ai.stagger = Math.max(0, ai.stagger - ROOK_AI.staggerDecay * dt);
  }
  updateShock(world, e, dt);
  switch (e.state) {
    case 'windup': windup(world, e, dt); break;
    case 'strike': halt(world, e, dt); if (e.stateTime >= (ROOK_AI[ai.attack] || ROOK_AI.slam).strike) strikeEnd(world, e); break;
    case 'recover': recover(world, e, dt); break;
    case 'charge': charge(world, e); break;
    case 'stagger': halt(world, e, dt); if (e.stateTime >= ROOK_AI.kneel) { ai.stagger = 0; e.state = 'walk'; } break;
    case 'act': updateAct(world, e, dt); break;
    default: walk(world, e, dt); break;
  }
}

// A flinch set by combat.damageEnemy (or by an avenge parry) is undone: the rook never flinches. Heavy hits
// add stagger, and at full stagger it kneels. Called before the stun rules, so the brain still runs this step.
function absorbFlinch(world, e) {
  const ai = e.ai;
  // A hit ends a show at once, as it ends a walk.
  if (ai.saved && ai.saved.state === 'act') { endAct(e, 'walk'); return; }
  let heavy = 0;
  for (const ev of world.events) if (ev.type === 'hit' && ev.enemyId === e.id && ev.heavy && ev.amount > 0) heavy++;
  if (heavy) { ai.stagger += heavy * ROOK_AI.staggerPerHeavy; ai.quiet = 0; }
  if (ai.stagger >= ROOK_AI.staggerMax && e.state !== 'stagger') { kneel(e); return; }
  const s = ai.saved || { state: 'idle', time: 0 };
  e.state = s.state;
  e.stateTime = s.time;
}

function kneel(e) {
  const ai = e.ai;
  ai.attack = null; ai.hitDone = false; ai.chargeDir = null;
  e.state = 'stagger';
  e.stateTime = 0;
}

// Heads-on walk toward her; she starts a charge when far, or an attack when close.
function walk(world, e, dt) {
  const p = world.player.pos, ai = e.ai;
  if (e.state === 'idle') e.state = 'walk';
  if (farAct(world, e, dt, ACTS.rook, 'rookScratch')) return;
  const dist = planar(e.pos, p);
  if (dist >= ROOK_AI.chargeMin && ai.chargeCd <= 0) { startRookAttack(world, e, 'charge'); return; }
  if (dist <= ROOK_AI.attackRange) {
    startRookAttack(world, e, ai.onlyMove || pickAttack(world, e));
    return;
  }
  const run = !!e.antagonized;
  steer(world, e, p.x, p.z, run ? ROOK_AI.runSpeed : ROOK_AI.walkSpeed, run ? ROOK_AI.runAccel : ROOK_AI.accel,
    run ? ROOK_AI.runTurnRate : ROOK_AI.turnRate, dt);
}

// Stomp or sweep in front; backhand when she is behind it.
function pickAttack(world, e) {
  const p = world.player.pos;
  const dx = p.x - e.pos.x, dz = p.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
  const fl = Math.hypot(e.facing.x, e.facing.z) || 1;
  const cos = (e.facing.x * dx + e.facing.z * dz) / (fl * d);
  if (cos < ROOK_AI.behindCos && world.rng.next() < 0.6) return 'backhand';
  return world.rng.next() < 0.5 ? 'stomp' : 'sweep';
}

// Starts a slam, sweep or charge: the telegraph comes first. Exported for the tests and the debug panel.
export function startRookAttack(world, e, attack, chained = false) {
  const ai = e.ai;
  const def = ROOK_AI[attack];
  if (!def) return false;
  ai.attack = attack;
  ai.hitDone = ai.told = false;
  ai.landed = false;
  ai.windupLen = chained ? ROOK_AI.chainWindup : def.windup;
  if (attack === 'charge') ai.chargeCd = world.rng.range(ROOK_AI.chargeCooldown[0], ROOK_AI.chargeCooldown[1]);
  e.state = 'windup';
  emit(world, 'windup', { enemyId: e.id, duration: ai.windupLen, attack });
  return true;
}

function windup(world, e, dt) {
  const ai = e.ai;
  halt(world, e, dt);
  faceTarget(world, e, ROOK_AI.windupTurnRate, dt);
  if (ai.attack !== 'charge') tellWhenDue(world, e, ai.windupLen - e.stateTime);
  if (e.stateTime < ai.windupLen) return;
  if (ai.attack === 'charge') {
    ai.chargeDir = { x: e.facing.x, y: 0, z: e.facing.z };
    e.state = 'charge';
    return;
  }
  e.state = 'strike';
  ai.hitDone = true;   // these blows land in this very step
  emit(world, 'enemySwing', { enemyId: e.id, attack: ai.attack });
  if (isSlam(ai.attack)) slamHit(world, e);
  else if (ai.attack === 'backhand') backhandHit(world, e);
  else sweepHit(world, e);
}

function slamHit(world, e) {
  const def = ROOK_AI[e.ai.attack];
  const p = world.player;
  if (inHeight(e, p.pos) && inArc(e, p.pos, def.reach + e.radius + TUNING.player.radius, def.arc)) {
    if (hurt(world, e, def.damage, e.pos) === 'parried') return;   // a parried slam sends out no ring
  }
  startShock(world, e, def.shock);
}

function sweepHit(world, e) {
  const def = ROOK_AI.sweep;
  if (inHeight(e, world.player.pos) && inArc(e, world.player.pos, def.reach + e.radius + TUNING.player.radius, def.arc)) hurt(world, e, def.damage, e.pos);
}

// The backhand reaches what is behind the rook: the arc is measured from its back.
function backhandHit(world, e) {
  const def = ROOK_AI.backhand, p = world.player;
  const back = { pos: e.pos, facing: { x: -e.facing.x, y: 0, z: -e.facing.z } };
  if (inHeight(e, p.pos) && inArc(back, p.pos, def.reach + e.radius + TUNING.player.radius, def.arc)) hurt(world, e, def.damage, e.pos);
}

// The club reaches a little above its head. Higher up a wall she is out of reach.
function inHeight(e, pos) { return Math.abs(pos.y - e.pos.y) <= ROOK_AI.strikeHeight; }

// True when pos is within `reach` of the rook and inside an arc of `arcDeg` (full angle) centred on her facing.
// Height is ignored here; the attacks check it separately.
export function inArc(e, pos, reach, arcDeg) {
  const dx = pos.x - e.pos.x, dz = pos.z - e.pos.z;
  const d = Math.hypot(dx, dz);
  if (d > reach) return false;
  if (d < 1e-6) return true;
  const fl = Math.hypot(e.facing.x, e.facing.z) || 1;
  const cos = (e.facing.x * dx + e.facing.z * dz) / (fl * d);
  return cos >= Math.cos((arcDeg / 2) * Math.PI / 180);
}

function recover(world, e, dt) {
  const ai = e.ai;
  halt(world, e, dt);
  const def = ROOK_AI[ai.attack] || ROOK_AI.slam;
  if (e.stateTime < def.recover) return;
  // Enraged: a slam and a sweep chain while she stays in reach.
  const p = world.player.pos;
  if (e.antagonized && ai.attack !== 'charge' && planar(e.pos, p) <= ROOK_AI.attackRange) {
    startRookAttack(world, e, isSlam(ai.attack) ? 'sweep' : 'stomp', true);
    return;
  }
  ai.attack = null;
  e.state = 'walk';
}

// The strike is over. A slam or stomp that hit nobody may leave the rook stuck for a moment (an act) instead of recovering.
function strikeEnd(world, e) {
  const ai = e.ai, R = ACTS.rook;
  if (isSlam(ai.attack) && !ai.landed && world.rng.next() < R.stuckChance
    && startAct(world, e, 'stuck', R.stuck[0], R.stuck[1], 'none')) return;
  e.state = 'recover';
}

// The charge: a straight run along the direction she locked at the start of it.
function charge(world, e) {
  const ai = e.ai, def = ROOK_AI.charge;
  const dir = ai.chargeDir || { x: 0, y: 0, z: 1 };
  e.vel.x = dir.x * def.speed;
  e.vel.z = dir.z * def.speed;
  e.facing.x = dir.x; e.facing.z = dir.z; e.facing.y = 0;
  const p = world.player;
  if (!ai.hitDone) tellWhenDue(world, e, (planar(e.pos, p.pos) - e.radius - TUNING.player.radius - def.reach) / def.speed);
  if (!ai.hitDone && planar(e.pos, p.pos) <= e.radius + TUNING.player.radius + def.reach && Math.abs(p.pos.y - e.pos.y) <= 2.5) {
    ai.hitDone = true;
    hurt(world, e, def.damage, e.pos);
    if (e.state !== 'charge') return;   // a parry stopped the charge
  }
  if (ai.hitDone || e.stateTime >= def.time) {
    e.vel.x *= 0.3; e.vel.z *= 0.3;
    ai.chargeDir = null;
    e.state = 'recover';
    return;
  }
}

// The shockwave of a slam: a ground ring that grows to its full radius. She is hit when she is on the ground.
function startShock(world, e, def = ROOK_AI.slam.shock) {
  e.ai.shock = { t: 0, hit: false, x: e.pos.x, z: e.pos.z, def };
  emit(world, 'shock', { enemyId: e.id, pos: copy(e.pos), radius: def.radius });
}

function updateShock(world, e, dt) {
  const sh = e.ai.shock;
  if (!sh) return;
  const def = sh.def;
  sh.t += dt;
  const r = def.radius * Math.min(1, sh.t / def.time);
  const p = world.player;
  if (!sh.hit && p.pos.y <= def.height && Math.hypot(p.pos.x - sh.x, p.pos.z - sh.z) <= r + TUNING.player.radius) {
    sh.hit = true;
    hurt(world, e, def.damage, { x: sh.x, y: 0, z: sh.z });
  }
  if (sh.t >= def.time) e.ai.shock = null;
}

// Damage she takes from the rook: the rook's own damage factor (bless, antagonize). A parry staggers the rook.
function hurt(world, e, base, from) {
  const mul = statusFactor(e, 'damage') * (e.antagonized ? TUNING.antagonize.damage : 1);
  const verdict = callHurt(world, { amount: base * mul, from: copy(from), sourceId: e.id });
  e.ai.landed = true;
  if (verdict === 'parried') {
    e.ai.stagger = ROOK_AI.staggerMax;
    kneel(e);
  }
  return verdict;
}

// Called when she dazes the rook, it is antagonized, confused by its break or Abused (enemies/index.js). A daze lasts half as
// long for a rook and stops its attack at once. Enraged, confused or Abused, the attack stops too.
function interrupt(world, e, why) {
  const ai = e.ai;
  ai.attack = null; ai.hitDone = false; ai.chargeDir = null; ai.shock = null;
  if (why === 'daze' && e.dazeTime != null) e.dazeTime *= 0.5;
  // An Abuse ends the blow for good: a flinch after it must not put the saved wind-up back.
  if (why === 'abuse') ai.saved = { state: 'walk', time: 0 };
}

// Moves toward (tx, tz) with an acceleration limit, turning the facing toward the way it moves.
function steer(world, e, tx, tz, speed, accel, turn, dt) {
  const dx = tx - e.pos.x, dz = tz - e.pos.z;
  const d = Math.hypot(dx, dz);
  let wx = 0, wz = 0;
  if (d > 0.01 && speed > 0) {
    const s = speed * Math.min(1, d / 2);
    wx = (dx / d) * s; wz = (dz / d) * s;
  }
  const max = accel * dt;
  e.vel.x += clampTo(wx - e.vel.x, max);
  e.vel.z += clampTo(wz - e.vel.z, max);
  const sp = Math.hypot(e.vel.x, e.vel.z);
  if (sp > 0.2) turnToward(e, e.vel.x, e.vel.z, turn, dt);
  else if (d > 0.01) turnToward(e, dx, dz, turn, dt);
}

function halt(world, e, dt) {
  steer(world, e, e.pos.x, e.pos.z, 0, ROOK_AI.accel, ROOK_AI.turnRate, dt);
}

function faceTarget(world, e, rate, dt) {
  const p = world.player.pos;
  turnToward(e, p.x - e.pos.x, p.z - e.pos.z, rate, dt);
}

// Rotates the facing toward (dx, dz) by at most rate * dt radians.
function turnToward(e, dx, dz, rate, dt) {
  const l = Math.hypot(dx, dz);
  if (l < 1e-6) return;
  const want = Math.atan2(dx / l, dz / l);
  const cur = Math.atan2(e.facing.x, e.facing.z);
  let diff = want - cur;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const step = clampTo(diff, rate * dt);
  const a = cur + step;
  e.facing.x = Math.sin(a); e.facing.y = 0; e.facing.z = Math.cos(a);
}
