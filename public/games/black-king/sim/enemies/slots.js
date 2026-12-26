// slots.js: where attackers stand around her, who flanks, staggered strikes, backing off from a charge, and the
// rush after her finisher whiffs. Called from pawn.js (per pawn) and squad.js (once per step).
import { ENEMIES } from '../../data/enemies.js';
import { PAWN_PICK, PAWN_AI } from '../../data/enemyAI.js';
import { TUNING } from '../../data/tuning.js';

const TAU = Math.PI * 2;
const clamp = (x, lim) => Math.max(-lim, Math.min(lim, x));

// Strikes from different pawns are at least strikeGap apart. Returns true (and books the gap) when this one may strike now.
export function takeStrikeSlot(world) {
  const sq = world.squad || (world.squad = { unreachTime: 0, unreachable: false });
  if (world.time < (sq.strikeLock ?? -Infinity)) return false;
  const [a, b] = PAWN_PICK.strikeGap;
  sq.strikeLock = world.time + a + world.rng.next() * (b - a);
  return true;
}

// Smallest angle between two bearings, in [0, PI].
function angleGap(a, b) {
  let d = Math.abs(a - b) % TAU;
  return d > Math.PI ? TAU - d : d;
}

// Bearing (radians, in the floor plane, from her) of her back.
function behindBearing(world) {
  const f = world.player.facing || { x: 0, z: 1 };
  return Math.atan2(-f.z, -f.x);
}

// Gives a token holder its slot: the bearing from her it will attack from. Slots spread out, so they come from
// different sides. One holder may be the flanker, which aims for her back.
export function assignSlot(world, e) {
  const ai = e.ai, p = world.player.pos, r = world.rng;
  const taken = [];
  for (const o of world.enemies) if (o !== e && o.hasToken && o.ai && o.ai.slot != null) taken.push(o.ai.slot);
  const flanker = world.enemies.some((o) => o !== e && o.hasToken && o.ai && o.ai.flank);
  if (!flanker && r.next() < PAWN_PICK.flankChance) {
    ai.flank = true;
    ai.slot = behindBearing(world);
    return;
  }
  ai.flank = false;
  const base = Math.atan2(e.pos.z - p.z, e.pos.x - p.x);
  let best = base, bestScore = -Infinity;
  for (let k = 0; k < 8; k++) {
    const a = base + (k * TAU) / 8 + (r.next() - 0.5) * 0.3;
    let gap = Math.PI;
    for (const t of taken) gap = Math.min(gap, angleGap(a, t));
    const score = gap + (k === 0 ? 0.3 : 0) - angleGap(a, base) * 0.1;
    if (score > bestScore) { bestScore = score; best = a; }
  }
  ai.slot = best;
}

// The floor point an advancing pawn steers for: on its slot, a little inside its reach.
export function slotPoint(world, e) {
  const ai = e.ai, p = world.player.pos;
  if (ai.slot == null) assignSlot(world, e);
  const R = ENEMIES[e.type].range * 0.85 + 0.5;
  return { x: p.x + Math.cos(ai.slot) * R, z: p.z + Math.sin(ai.slot) * R };
}

// Backing off for a charged ball or RPG. True while the pawn is doing it, so the caller skips its own steering.
export function backoffStep(world, e, dt) {
  const ai = e.ai;
  if (!(ai.backoff > 0)) return false;
  ai.backoff -= dt;
  const p = world.player.pos;
  let dx = e.pos.x - p.x, dz = e.pos.z - p.z;
  const d = Math.hypot(dx, dz) || 1;
  dx /= d; dz /= d;
  const lim = TUNING.arena.half - 2;
  const tx = clamp(e.pos.x + dx * 6, lim), tz = clamp(e.pos.z + dz * 6, lim);
  const sx = tx - e.pos.x, sz = tz - e.pos.z, sd = Math.hypot(sx, sz) || 1;
  const want = PAWN_PICK.backoffSpeed * ai.trait;
  const max = PAWN_AI.accel * dt;
  e.vel.x += clamp((sx / sd) * want - e.vel.x, max);
  e.vel.z += clamp((sz / sd) * want - e.vel.z, max);
  return true;
}

// Once per step, before the pawns think. Two things: her finisher whiffed, so the nearest pawn rushes in; and a charged
// ball or RPG makes nearby pawns back off (70% each, once per charge).
export function tactics(world, list) {
  const sq = world.squad;
  const p = world.player, a = p.attack;
  if (!a) return;
  if (a.phase === 'recovery' && a.def && a.def.recovery > PAWN_PICK.whiffRecovery && a.hitIds.length === 0 && sq.whiffFor !== a) {
    sq.whiffFor = a;
    let best = null, bestD = Infinity;
    const pp = p.pos;
    for (const e of list) {
      if (e.hasToken || (e.state !== 'circle' && e.state !== 'idle')) continue;
      const d = (e.pos.x - pp.x) ** 2 + (e.pos.z - pp.z) ** 2;
      if (d < bestD) { bestD = d; best = e; }
    }
    if (best) { best.ai.rush = true; best.cooldown = 0; best.wantsToken = true; }
  }
  const charged = a.charging && (a.weapon === 'ballAndChain' || a.weapon === 'rpg');
  if (charged && sq.chargeFor !== a) {
    sq.chargeFor = a;
    for (const e of list) {
      if (e.state !== 'circle' && e.state !== 'advance' && e.state !== 'idle') continue;
      const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
      if (d <= PAWN_PICK.backoffRange && world.rng.next() < PAWN_PICK.backoffChance) e.ai.backoff = PAWN_PICK.backoffTime;
    }
  }
}
