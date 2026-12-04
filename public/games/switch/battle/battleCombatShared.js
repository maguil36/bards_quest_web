// battleCombatShared.js: tuning constants and small helpers shared by the battle combat modules
// (battleCombat.js, battleCombatDamage.js, battleCombatMoves.js, battleCombatStrife*.js, battleCombatEndTurn.js, battleCombatTurns.js).

// Tyson's bombs: power grows with each turn a bomb stays out (auto-detonates on its 3rd turn); ABSTAIN-charged bombs hit at the top value
// Isabela's blood alchemy: heals 1/ENDTURN_HEAL_DIVISOR of max HP each turn
export const ENDTURN_HEAL_DIVISOR = 24;

export const BOMB_POWER_PER_TURN = 75;
export const BOMB_CHARGED_POWER = 225;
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

export function decrementStageModifiers(battler, messages) {
  battler.stageModifiers = battler.stageModifiers.filter(mod => {
    mod.turnsRemaining--;
    if (mod.turnsRemaining <= 0) {
      battler.stages[mod.stat] = Math.max(-6, Math.min(6, battler.stages[mod.stat] - mod.stages));
      const name = battler.name || battler.id;
      messages.push(`${name}'s ${statLabel(mod.stat)} returned to normal!`);
      return false;
    }
    return true;
  });
}
