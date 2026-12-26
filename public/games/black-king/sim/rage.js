// rage.js: Rage (0 to 100). What it scales, how it drains, invincibility, antagonize and the heal.
import { TUNING } from '../data/tuning.js';
import { dist } from './vec.js';

const HEAL_TICK = 10;
const TAUNT_TIME = 0.6;   // s of taunt after antagonize, while standing free on the ground

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });

// Linear scale from 1 (no Rage) to `max` (full Rage).
export function rageFactor(p, max) {
  return 1 + (max - 1) * clamp(p.rage / TUNING.rage.max, 0, 1);
}

export function addRage(world, n) {
  const p = world.player;
  const before = p.rage;
  p.rage = clamp(p.rage + n, 0, TUNING.rage.max);
  if (before < TUNING.rage.max && p.rage >= TUNING.rage.max) emit(world, 'rageFull', {});
}

export function spendRage(world, n) {
  const p = world.player;
  if (p.rage < n) return false;
  p.rage -= n;
  return true;
}

// Any living enemy, or an active wave, means a fight is on.
export function inEncounter(world) {
  return world.enemies.some((e) => e.state !== 'dead') || !!(world.wave && world.wave.active);
}

export function antagonize(world, e) {
  if (!e || e.state === 'dead' || e.state === 'abused' || e.antagonized) return false;
  e.antagonized = true;
  emit(world, 'antagonized', { enemyId: e.id });
  // Standing free on the ground, she plays her taunt for a moment (any press or movement cancels it).
  const p = world.player;
  if (p.state === 'free' && p.grounded) p.taunt = TAUNT_TIME;
  return true;
}

function setInvincible(world, on) {
  const p = world.player;
  if (p.invincible === on) return;
  p.invincible = on;
  emit(world, 'invincible', { on });
}

// The target for antagonize: the lock if it is alive, else the nearest living enemy in range.
function antagonizeTarget(world) {
  const p = world.player;
  const range = TUNING.antagonize.range;
  const locked = world.enemies.find((e) => e.id === p.lockId);
  if (locked && locked.state !== 'dead' && dist(locked.pos, p.pos) <= range) return locked;
  let best = null;
  let bestDist = range;
  for (const e of world.enemies) {
    if (e.state === 'dead' || e.state === 'abused') continue;
    const d = dist(e.pos, p.pos);
    if (d <= bestDist) { bestDist = d; best = e; }
  }
  return best;
}

export function updateRage(world, input, dt) {
  const p = world.player;
  const rage = TUNING.rage;

  // Taunt countdown: any press or movement cancels it.
  if (p.taunt > 0) {
    const moving = Math.hypot(input.move.x, input.move.y) > 0.05;
    const pressed = Object.values(input.pressed).some(Boolean);
    p.taunt = moving || pressed ? 0 : Math.max(0, p.taunt - dt);
  }

  // Idle drain: after a quiet spell the bar slowly empties.
  p.idleTime += dt;
  if (p.idleTime >= rage.idleBefore && p.rage > 0) p.rage = Math.max(0, p.rage - rage.idleDrain * dt);

  // Invincibility: a toggle that drains Rage while on. It turns off itself at 0.
  if (input.pressed.invincible) {
    if (p.invincible) setInvincible(world, false);
    else if (p.rage > 0) setInvincible(world, true);
  }
  if (p.invincible) {
    p.rage = Math.max(0, p.rage - rage.invincibleDrain * dt);
    if (p.rage <= 0) setInvincible(world, false);
  }

  if (input.pressed.antagonize) {
    const target = antagonizeTarget(world);
    if (target) antagonize(world, target);
  }

  // Heal: only with no fight on. Rage becomes health until the bar or her health runs out.
  if (input.held.heal && p.state !== 'dead' && p.hp < p.maxHp && p.rage > 0 && !inEncounter(world)) {
    const hpPerRage = (rage.healPerRage / 100) * p.maxHp;
    const spend = Math.min(rage.healPerSecond * dt, p.rage, (p.maxHp - p.hp) / hpPerRage);
    const healed = spend * hpPerRage;
    p.rage -= spend;
    p.hp = Math.min(p.maxHp, p.hp + healed);
    p.healed = (p.healed || 0) + healed;
  }
  // One heal event per HEAL_TICK health, not one per step.
  if (p.healed >= HEAL_TICK || (p.healed > 0 && !input.held.heal)) { emit(world, 'heal', { amount: p.healed }); p.healed = 0; }
}
