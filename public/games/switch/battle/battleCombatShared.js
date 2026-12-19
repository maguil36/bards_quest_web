import { battlerName } from './battleNames.js';
// battleCombatShared.js: tuning constants and small helpers shared by the battle combat modules
// (battleCombat.js, battleCombatDamage.js, battleCombatMoves.js, battleCombatStrife*.js, battleCombatEndTurn.js, battleCombatTurns.js).

// Isabela's blood alchemy: heals 1/ENDTURN_HEAL_DIVISOR of max HP each turn
export const ENDTURN_HEAL_DIVISOR = 24;

// Alchemizer potions (ALCHEMIZE) raise a stage by +1 each, up to this many stages (see battleCombatStrifeStatus.js).
export const POTION_STAGE_MAX = 6;
// God tiers gain fraymotif charge twice as fast.
export const GOD_TIERS = new Set(['opal', 'victor', 'alexis', 'tyson']);
export const chargeGain = (battler, amount) => (GOD_TIERS.has(battler.id) ? amount * 2 : amount);

export function createStageModifier(stat, stages, duration = 3) {
  return {
    stat: stat,
    stages: Math.max(-6, Math.min(6, stages)),
    turnsRemaining: duration,
    applied: Date.now()
  };
}

// "specialAttack" -> "special attack", for log lines.
export function statLabel(stat) {
  return String(stat).replace(/([A-Z])/g, ' $1').toLowerCase();
}

// Records a timed stage change, Pokemon style: each stat has one timer. A new change to that stat adds its stages to the
// timed total and restarts the timer at `duration`, so +1 then +1 is +2 for a fresh 4 turns, and it then drops straight
// back (only the timed part: potion stages, set directly, stay). If the timed total comes back to 0 the timer is dropped.
export function addTimedStage(battler, stat, stages, duration = 4) {
  if (!stages) return;
  if (!battler.stageModifiers) battler.stageModifiers = [];
  const old = battler.stageModifiers.filter((mod) => mod.stat === stat);
  const total = old.reduce((sum, mod) => sum + mod.stages, 0) + stages;
  battler.stageModifiers = battler.stageModifiers.filter((mod) => mod.stat !== stat);
  if (total !== 0) battler.stageModifiers.push(createStageModifier(stat, total, duration));
}

// A change that the +6 / -6 cap stops (net 0) still restarts the timer, as in Pokemon: lowering an ATK already at -6
// keeps it at -6 for a fresh `duration` turns. Only a timer in the same direction is restarted (a capped potion boost has
// none). Returns true when a timer was restarted.
export function refreshTimedStage(battler, stat, direction, duration = 4) {
  const mod = (battler.stageModifiers || []).find((m) => m.stat === stat && Math.sign(m.stages) === Math.sign(direction));
  if (!mod || !direction) return false;
  mod.turnsRemaining = duration;
  mod.applied = Date.now();
  return true;
}

export function decrementStageModifiers(battler, messages) {
  battler.stageModifiers = battler.stageModifiers.filter(mod => {
    mod.turnsRemaining--;
    if (mod.turnsRemaining <= 0) {
      battler.stages[mod.stat] = Math.max(-6, Math.min(6, battler.stages[mod.stat] - mod.stages));
      const name = battlerName(battler);
      messages.push(`${name}'s ${statLabel(mod.stat)} returned to normal!`);
      return false;
    }
    return true;
  });
}
