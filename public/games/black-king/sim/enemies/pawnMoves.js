// pawnMoves.js: the melee moves of pawn-type enemies (PAWN_MOVES in data/enemyAI.js). The picker chooses a move
// from distance and angle, with a little randomness. A move winds up (turning toward her, closing in), strikes
// (lunge, one hit check per strike) and recovers. Shared helpers for pawn.js and slots.js live here too.
import { ENEMIES } from '../../data/enemies.js';
import { PAWN_AI, PAWN_MOVES, PAWN_PICK } from '../../data/enemyAI.js';
import { TUNING } from '../../data/tuning.js';
import { statusFactor } from '../statusEffects.js';
import { callHurt } from '../projectiles.js';
import { takeStrikeSlot } from './slots.js';

const clamp = (x, lim) => Math.max(-lim, Math.min(lim, x));
const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });

// Cosine of her bearing from the pawn's facing: 1 in front, 0 beside, -1 behind. 1 when she stands on it.
export function bearingCos(e, p) {
  const dx = p.x - e.pos.x, dz = p.z - e.pos.z, d = Math.hypot(dx, dz);
  if (d < 1e-6) return 1;
  const fl = Math.hypot(e.facing.x, e.facing.z) || 1;
  return (e.facing.x * dx + e.facing.z * dz) / (fl * d);
}

// Weight of one move for this distance and bearing. Zero means the move is never picked here.
function weightOf(name, d, cos) {
  const P = PAWN_PICK, hi = P.weightHigh, lo = P.weightLow;
  const aside = cos < P.asideCos, behind = cos < P.behindCos;
  switch (name) {
    case 'slash': return (d <= P.slashClose ? hi : lo) * (aside ? 0.7 : 1);
    case 'thrust': return d >= P.thrustMin && d <= P.thrustMax ? hi : lo * 0.5;
    case 'combo': return d <= P.comboMax ? hi : lo;
    case 'spin': return behind ? P.spinBehind : aside ? P.spinAside : P.spinFront;
    case 'leap': return d >= P.leapMin && d <= P.leapMax && !aside ? hi : 0;
    case 'feint': return d <= P.feintMax ? hi : lo;
    case 'bash': return d <= P.slashClose ? hi : lo;
    default: return 1;
  }
}

// Picks the next move from the set. Never the same move three times in a row (ai.moveHist keeps the last two).
export function pickMove(world, e, set) {
  const ai = e.ai;
  if (ai.onlyMove) return ai.onlyMove;
  const p = world.player.pos, r = world.rng;
  const d = Math.hypot(p.x - e.pos.x, p.z - e.pos.z);
  const cos = bearingCos(e, p);
  const hist = ai.moveHist || [];
  let total = 0;
  const weights = set.map((name) => {
    let w = weightOf(name, d, cos);
    if (w > 0 && hist.length === 2 && hist[0] === name && hist[1] === name) w = 0;
    w *= 1 - PAWN_PICK.jitter / 2 + r.next() * PAWN_PICK.jitter;
    total += w;
    return w;
  });
  let pick = set[0];
  if (total > 0) {
    let x = r.next() * total;
    for (let i = 0; i < set.length; i++) {
      x -= weights[i];
      if (x <= 0 && weights[i] > 0) { pick = set[i]; break; }
    }
  }
  ai.moveHist = [...hist.slice(-1), pick];
  return pick;
}

// Starts the windup of the picked move. Called from pawn.js enter().
export function beginWindup(world, e, set) {
  const ai = e.ai;
  ai.move = pickMove(world, e, set);
  ai.step = 0;
  ai.hitDone = false;
  ai.told = ai.booked = false;
  return PAWN_MOVES[ai.move];
}

// Length of the current windup: the move's, or the gap before a combo's second cut.
function windupLen(e, m) {
  return e.ai.step > 0 ? m.gap : m.windup;
}

// Turns the facing toward (dx, dz) by at most rate * dt. Keeps the facing in the floor plane.
export function turnToward(e, dx, dz, rate, dt) {
  const l = Math.hypot(dx, dz);
  if (l < 1e-6) return;
  const want = Math.atan2(dx / l, dz / l);
  const cur = Math.atan2(e.facing.x, e.facing.z);
  let diff = want - cur;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const a = cur + clamp(diff, rate * dt);
  e.facing.x = Math.sin(a); e.facing.y = 0; e.facing.z = Math.cos(a);
}

// Accelerates toward (tx, tz) at up to `speed` without touching the facing. Slows down near the point.
export function approach(e, tx, tz, speed, dt, accel = PAWN_AI.accel) {
  const dx = tx - e.pos.x, dz = tz - e.pos.z;
  const d = Math.hypot(dx, dz);
  let wx = 0, wz = 0;
  if (d > 0.01 && speed > 0) {
    const s = speed * Math.min(1, d);
    wx = (dx / d) * s; wz = (dz / d) * s;
  }
  const max = accel * dt;
  e.vel.x += clamp(wx - e.vel.x, max);
  e.vel.z += clamp(wz - e.vel.z, max);
}

// Windup: closes in on her, turns toward her until the turn stop, then strikes when the squad allows it.
export function moveWindup(world, e, dt) {
  const ai = e.ai, m = PAWN_MOVES[ai.move];
  const len = windupLen(e, m);
  const p = world.player.pos;
  chase(e, p, m, dt);
  const stop = m.feintAt ?? (len - PAWN_AI.trackStop);
  if (e.stateTime < stop) turnToward(e, p.x - e.pos.x, p.z - e.pos.z, m.track ?? PAWN_AI.track, dt);
  // The first strike of a use waits for the squad's strike gap, still telegraphing. A combo's second cut does not.
  // The wait comes before the glint: once it has glinted, the blow lands on time.
  const book = Math.max(0, len - TUNING.avenge.tell);
  if (ai.step === 0 && !ai.booked && e.stateTime >= book) {
    if (!takeStrikeSlot(world)) { e.stateTime = book; return; }
    ai.booked = true;
  }
  tellWhenDue(world, e, len + (m.hitFrom ?? 0) - e.stateTime);
  if (e.stateTime >= len) beginStrike(world, e, m);
}

// The red glint, once per blow, a fixed time before it lands: the moment to tap the guard for a parry.
// blowAt is the world time the blow is due. The parry reads it, but only once `told` is set.
export function tellWhenDue(world, e, timeLeft) {
  e.ai.blowAt = world.time + Math.max(0, timeLeft);
  if (e.ai.told || timeLeft > TUNING.avenge.tell) return;
  e.ai.told = true;
  emit(world, 'tell', { enemyId: e.id });
}

// Keeps pace with her at chase speed, holding a little inside the move's reach, so she cannot simply walk out of it
// during the windup. The lunge still has room to close.
function chase(e, p, m, dt) {
  const R = (m.reach + TUNING.player.radius + e.radius) * PAWN_AI.chaseHold;
  const dx = e.pos.x - p.x, dz = e.pos.z - p.z, d = Math.hypot(dx, dz);
  if (d < 1e-6) { approach(e, p.x + R, p.z, PAWN_AI.chaseSpeed, dt); return; }
  approach(e, p.x + (dx / d) * R, p.z + (dz / d) * R, PAWN_AI.chaseSpeed, dt);
}

// Enters the strike: the swing event, and for a leap the ballistic flight onto her.
function beginStrike(world, e, m) {
  const ai = e.ai, p = world.player.pos;
  e.state = 'strike';
  ai.hitDone = ai.bounced = false;
  emit(world, 'enemySwing', { enemyId: e.id, attack: ai.move, cut: ai.step + 1 });
  if (m.leap) {
    const T = m.strike, g = TUNING.player.gravity;
    e.vel.x = (p.x - e.pos.x) / T;
    e.vel.z = (p.z - e.pos.z) / T;
    e.vel.y = (p.y - e.pos.y) / T + 0.5 * g * T;
    e.grounded = false;
  }
}

// Strike: a lunge along her facing, one hit check per live hit. A block stops the lunge. After the last one, the recovery.
export function moveStrike(world, e, dt) {
  const ai = e.ai, m = PAWN_MOVES[ai.move];
  if (ai.bounced) approach(e, e.pos.x, e.pos.z, 0, dt);   // blocked: its lunge ends on her guard, and it is thrown back (sim/avenge.js)
  else if (!m.leap && e.stateTime < m.strike) {
    e.vel.x = e.facing.x * (m.lunge / m.strike);
    e.vel.z = e.facing.z * (m.lunge / m.strike);
  }
  const hitFrom = m.hitFrom ?? 0;
  if (!ai.hitDone) tellWhenDue(world, e, hitFrom - e.stateTime);   // a leap glints in the air
  if (!ai.hitDone && e.stateTime >= hitFrom) strikeCheck(world, e, m);
  if (e.stateTime < m.strike) return;
  if (ai.step + 1 < m.hits) {
    ai.step++;
    ai.hitDone = ai.told = false;
    e.state = 'windup';
    emit(world, 'windup', { enemyId: e.id, duration: m.gap, attack: ai.move });
    return;
  }
  e.state = 'recover';
}

// The hit test of one strike: reach, height, the arc (not for a spin), then one call to hurtPlayer.
function strikeCheck(world, e, m) {
  const p = world.player;
  const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z;
  const d = Math.hypot(dx, dz);
  if (d > m.reach + TUNING.player.radius + e.radius) return;
  if (Math.abs(p.pos.y - e.pos.y) > PAWN_AI.strikeHeight) return;
  if (m.arc < 360 && d > 1e-6) {
    const fl = Math.hypot(e.facing.x, e.facing.z) || 1;
    const dot = (e.facing.x * dx + e.facing.z * dz) / (fl * d);
    if (dot < Math.cos((m.arc / 2) * Math.PI / 180)) return;
  }
  applyHit(world, e, m, dx, dz);
}

function applyHit(world, e, m, dx, dz) {
  e.ai.hitDone = true;
  const amount = m.damage * (e.antagonized ? TUNING.antagonize.damage : 1) * statusFactor(e, 'damage');
  const verdict = callHurt(world, { amount, from: { x: e.pos.x, y: e.pos.y, z: e.pos.z }, sourceId: e.id });
  if (verdict === 'hit') e.ai.hitLanded = true;
  if (verdict === 'blocked') e.ai.bounced = true;
  if (verdict === 'hit' && m.knock) {
    const l = Math.hypot(dx, dz) || 1;
    world.player.vel.x += (dx / l) * m.knock;
    world.player.vel.z += (dz / l) * m.knock;
  }
}

// The timing of a strike for the recovery state.
export function recoverTime(e) {
  const m = PAWN_MOVES[e.ai.move];
  return m ? m.recover : ENEMIES[e.type].recover;
}

