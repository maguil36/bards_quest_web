// rage.js: Rage (0 to 100). What it scales, how it drains, invincibility, enraged enemies and the heal.
import { TUNING } from '../data/tuning.js';
import { KIT } from '../data/kit.js';
import { WEAPONS } from '../data/weapons.js';
import { FRAYMOTIFS } from '../data/fraymotifs.js';
import { emit, clamp } from './common.js';

const HEAL_TICK = 10;
const RAGE_MODE = FRAYMOTIFS['discordant-crescendo'];

// Linear scale from 1 (no Rage) to `max` (full Rage).
export function rageFactor(p, max) {
  return 1 + (max - 1) * clamp(p.rage / TUNING.rage.max, 0, 1);
}

// The same for the weapon in her hand: one with `rage: false` (the RPG) gets nothing from it.
export const rageFor = (p, max, weapon = p.weapon) => ((WEAPONS[weapon] || {}).rage === false ? 1 : rageFactor(p, max));

// How much faster Rage makes her, for a weapon or (none given) for whatever is in her hand. In Rage Mode it adds twice as much;
// the damage's share of that is p.motifDamage.
export const rageSpeed = (p, max, weapon = null) => 1 + ((weapon ? rageFor(p, max, weapon) : rageFactor(p, max)) - 1) * (p.rageMode ? RAGE_MODE.rageSpeed : 1);

// `enemy`: where the Rage comes from. A calm one (not enraged by her) gives only TUNING.rage.calm of it; an enraged
// one, all of it.
export function addRage(world, n, enemy = null) {
  const p = world.player;
  const before = p.rage;
  const gain = enemy && !enemy.antagonized ? n * TUNING.rage.calm : n;
  p.rage = clamp(p.rage + gain, 0, TUNING.rage.max);
  if (before < TUNING.rage.max && p.rage >= TUNING.rage.max) emit(world, 'rageFull', {});
}

export function spendRage(world, n) {
  const p = world.player;
  if (p.rageMode) return true;   // nothing takes any
  if (p.rage < n) return false;
  p.rage -= n;
  return true;
}

// Any living enemy, or an active wave, means a fight is on.
export function inEncounter(world) {
  return world.enemies.some((e) => e.state !== 'dead') || !!(world.wave && world.wave.active);
}

// An enemy loses its temper. Her button for it plays a taunt first (taunt.js).
export function antagonize(world, e) {
  if (!e || e.state === 'dead' || e.state === 'abused' || e.antagonized) return false;
  e.antagonized = true;
  emit(world, 'antagonized', { enemyId: e.id });
  return true;
}

function setInvincible(world, on) {
  const p = world.player;
  if (p.invincible === on) return;
  p.invincible = on;
  emit(world, 'invincible', { on });
}

export function updateRage(world, input, dt) {
  const p = world.player;
  const rage = TUNING.rage;
  if (p.rageMode) { p.rage = rage.max; p.idleTime = 0; }   // full for as long as it lasts

  // Idle drain: once she has gone idleBefore s without hitting an enemy, the bar slowly empties. The HUD shows it
  // (rageFading).
  p.idleTime += dt;
  p.rageFading = p.idleTime >= rage.idleBefore && p.rage > 0;
  if (p.rageFading) p.rage = Math.max(0, p.rage - rage.idleDrain * dt);

  // Invincibility: a toggle that drains Rage while on. It turns off itself at 0. Its button counts only with KIT.invincible.
  if (KIT.invincible && input.pressed.invincible) {
    if (p.invincible) setInvincible(world, false);
    else if (p.rage > 0) setInvincible(world, true);
  }
  if (p.invincible) {
    if (!p.rageMode) p.rage = Math.max(0, p.rage - rage.invincibleDrain * dt);
    if (p.rage <= 0) setInvincible(world, false);
  }

  // Heal: only with no fight on. Rage becomes health until the bar or her health runs out.
  if (input.held.heal && p.state !== 'dead' && p.hp < p.maxHp && p.rage > 0 && !p.rageMode && !inEncounter(world)) {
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
