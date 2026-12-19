// battleEnemyAI.js: the item choice of the regular enemies (Derse Guard, Derse Agent, Derse High Agent). Rules from
// docs/game-switch-battle-enemies.md ("Regular enemies"). A rule returns an item id; when a kit has no rule for the
// situation, or the id is not in the move list, pickKitMoveIndex falls back to a weighted random pick by aiWeight.
// `group` is { allies, enemies }: the party the enemy fights (allies) and its own side (enemies), as the combat system
// keeps them (battleCombat.js attachEnemyGroup). Without a group it acts as a 1 vs 1 against `player`.

import { isBoss } from './battleBossData.js';
import { pickBossMoveIndex } from './battleBossAI.js';

const frac = (b) => (b && b.maxHp ? b.hp / b.maxHp : 1);

// Whether a boss is in the fight with this enemy (its group).
function bossFight(group) {
  return !!group && group.enemies.some(e => isBoss(e.id) && e.hp > 0);
}

// Boss fights: the Derse Guards take turns shielding the boss, one guard a round (the rotation counts squad rounds, group.round).
// A lone guard alternates: Shield on odd rounds, Baton on even ones. The Shield lasts that round (battleCombatEnemyItems.js).
function guardTakesShield(enemy, group) {
  const guards = group.enemies.filter(e => e.id === 'derseGuard' && e.hp > 0);
  const round = group.round || 0;
  if (guards.length <= 1) return round % 2 === 1;
  return guards[round % guards.length] === enemy;
}

// Derse Guard: Shield for an ally that is hurt (below 60%), or 30% on the first round; alone, Shield below 40% HP.
// Never two Shields in a row (lastItem). Otherwise Baton. In a boss fight the rotation rules instead (guardTakesShield).
function guardRule(enemy, target, party, mates, group) {
  if (bossFight(group)) return guardTakesShield(enemy, group) ? 'shield' : 'baton';
  if (enemy.statusEffects.shield || enemy.lastItem === 'shield') return 'baton';
  if (mates.length > 0) {
    if (mates.some(m => frac(m) < 0.6)) return 'shield';
    if (!enemy.itemTotal && Math.random() < 0.3) return 'shield';
    return 'baton';
  }
  return frac(enemy) < 0.4 ? 'shield' : 'baton';
}

// Derse Agent: Flashlight on the first action if the target's accuracy is not lowered; a Scope is always followed by the
// Pistol; Knife when the target is below 35% HP; otherwise Pistol, with a Scope now and then.
function agentRule(enemy, target) {
  if (!enemy.itemTotal && (target.stages.accuracy || 0) >= 0) return 'flashlight';
  if (enemy.statusEffects.aim) return 'pistol';
  if (frac(target) < 0.35) return 'knife';
  return Math.random() * 3.6 < 3 ? 'pistol' : 'scope';
}

// Derse High Agent: Poison Gas once early, while nobody is poisoned; Smoke Grenade below 50% HP while no smoke is up;
// Bastard Sword against a healthy target (above 60%); otherwise the Tommy Gun.
function archagentRule(enemy, target, party) {
  const used = (enemy.itemUses || {});
  if (!used.poisonGas && (enemy.itemTotal || 0) < 3 && !party.some(p => p.statusEffects.poison)) return 'poisonGas';
  if (frac(enemy) < 0.5 && !party.some(p => p.statusEffects.smoke)) return 'smokeGrenade';
  if (frac(target) > 0.6) return 'bastardSword';
  return 'tommyGun';
}

const RULES = { derseGuard: guardRule, derseAgent: agentRule, derseArchagent: archagentRule };

// Weighted random over the kit by aiWeight. A treat with no uses left weighs 0.
function weightedKitIndex(enemy) {
  const used = enemy.itemUses || {};
  const weights = enemy.moves.map(m => (m.uses != null && (used[m.itemId] || 0) >= m.uses ? 0 : (m.aiWeight ?? 1)));
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (total <= 0) return 0;
  let roll = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i];
    if (roll < 0) return i;
  }
  return weights.length - 1;
}

// The index of the item an item-kit enemy uses this turn. `target` is the party member it attacks (or affects).
export function pickKitMoveIndex(enemy, target, group = null) {
  if (isBoss(enemy.id)) return pickBossMoveIndex(enemy, target);
  const party = group ? group.allies.filter(a => a.hp > 0) : (target && target.hp > 0 ? [target] : []);
  const mates = group ? group.enemies.filter(e => e !== enemy && e.hp > 0) : [];
  // The Gray Ladies' round (battleControllerBoss.js): every minion uses its first physical damage item if it has one.
  if (group && group.ladyRound) {
    const physical = enemy.moves.findIndex(m => m.itemId && m.type === 'physical' && m.power > 0);
    if (physical >= 0) return physical;
  }
  const rule = RULES[enemy.id];
  const id = rule && target ? rule(enemy, target, party, mates, group) : null;
  const index = id ? enemy.moves.findIndex(m => m.itemId === id) : -1;
  return index >= 0 ? index : weightedKitIndex(enemy);
}
