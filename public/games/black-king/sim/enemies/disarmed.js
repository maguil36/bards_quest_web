// disarmed.js: enemies on the whip and enemies without their weapon. Both states belong to no brain (enemies/index.js
// runs them), so they work the same for every type that can be towed or disarmed. Numbers: TUNING.disarm.
import { statusFactor } from '../statusEffects.js';
import { TUNING } from '../../data/tuning.js';
import { ENEMIES } from '../../data/enemies.js';
import { v } from '../vec.js';
import { emit, clampTo } from '../common.js';
import { groundAt } from '../ground.js';

// The whip takes its weapon and slings it over her shoulder. Too big a grip (a rook) cannot be broken: returns false.
export function disarm(world, e) {
  if (ENEMIES[e.type].weight === undefined || e.dropped) return false;
  const T = TUNING.disarm, p = world.player.pos;
  const dx = p.x - e.pos.x, dz = p.z - e.pos.z, d = Math.hypot(dx, dz) || 1, side = world.rng.range(-0.5, 0.5);
  const x = dx / d - (dz / d) * side, z = dz / d + (dx / d) * side;
  e.dropped = {
    pos: v(e.pos.x, e.pos.y + e.height * 0.6, e.pos.z),
    vel: v(x * T.toss, T.up, z * T.toss),
    spin: 0, landed: false, phase: 'stare', t: 0,
  };
  e.hasToken = false;
  emit(world, 'disarm', { enemyId: e.id, pos: { ...e.dropped.pos } });
  return true;
}

// The weapon's flight, whatever its owner is doing.
export function flyDropped(world, e, dt) {
  const d = e.dropped, lim = TUNING.arena.half - 2;
  if (!d || d.landed) return;
  d.vel.y -= TUNING.player.gravity * dt;
  d.pos.x = clampTo(d.pos.x + d.vel.x * dt, lim);
  d.pos.y += d.vel.y * dt;
  d.pos.z = clampTo(d.pos.z + d.vel.z * dt, lim);
  d.spin += dt * 16;
  const floor = groundAt(world, d.pos.x, d.pos.z) + 0.05;
  if (d.pos.y <= floor) { d.pos.y = floor; d.landed = true; }
}

// It looks at its empty hand, runs for the weapon, and picks it up. Returns true once it is armed again.
export function updateDisarmed(world, e, dt) {
  const T = TUNING.disarm, d = e.dropped;
  d.t += dt;
  const dx = d.pos.x - e.pos.x, dz = d.pos.z - e.pos.z, dist = Math.hypot(dx, dz);
  if (dist > 0.05 && d.phase !== 'pick') e.facing = v(dx / dist, 0, dz / dist);
  if (d.phase === 'run' && dist > 0.6) {
    const s = e.speed * T.speed * statusFactor(e, 'speed');
    e.vel.x = (dx / dist) * s; e.vel.z = (dz / dist) * s;
  } else {
    e.vel.x = 0; e.vel.z = 0;
    if (d.phase === 'stare' && d.t >= T.stare) { d.phase = 'run'; d.t = 0; }
    else if (d.phase === 'run' && d.landed) { d.phase = 'pick'; d.t = 0; }
    else if (d.phase === 'pick' && d.t >= T.pick) {
      e.dropped = null;
      emit(world, 'rearm', { enemyId: e.id });
      return true;
    }
  }
  return false;
}

// On the rope: it faces her, slides or floats, and the rope (sim/tow.js) does the rest.
export function updateTowed(world, e, dt) {
  const p = world.player;
  e.drifting = !!p.drifting;
  const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, d = Math.hypot(dx, dz);
  if (d > 0.3) e.facing = v(dx / d, 0, dz / d);
  if (e.grounded) { const k = Math.max(0, 1 - 2.5 * dt); e.vel.x *= k; e.vel.z *= k; }
}
