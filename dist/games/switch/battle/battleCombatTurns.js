// battleCombatTurns.js: Fraymotif execution for the player. (Who acts first, and the sequencing of a turn, is
// battleTurnOrder.js and the BattleController; there is no queued-action path any more.)
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

import { getFraymotifAbilities, missingPartners, partnerNames, pooledCharge } from './battleFraymotifData.js';

export const turnMethods = {
  // Uses the fraymotif. Does NOT run the enemy's turn: the controller does that, so the
  // enemy's attack is shown on screen like any other turn.
  executeFraymotif(abilityIndex) {
    if (!this.inCombat || !this.player) {
      return { success: false, message: 'Not in combat!' };
    }

    const abilities = getFraymotifAbilities(this.player.id);
    const ability = abilities[abilityIndex];

    if (!ability) {
      return { success: false, message: 'Fraymotif not found!' };
    }

    // A joint fraymotif needs its partners in the strife and alive; the turn is not spent (same as the charge check).
    const missing = missingPartners(ability, this.allies);
    if (missing.length) {
      return { success: false, message: `Needs ${partnerNames(missing)} in the strife!` };
    }
    // Later casts of a locked-in Discordant Crescendo are free (see the executor). A joint one pools its partners' charge.
    const lockedIn = !!this.player.statusEffects.crescendoLocked && ability.effect?.type === 'crescendo';
    if (!lockedIn && pooledCharge(ability, this.player.fraymotifCharge, this.allies) < ability.cost) {
      return { success: false, message: 'Not enough charge!' };
    }

    this.opportunistUsed = false;
    this.resetBlockStreak();
    const logStart = this.battleLog.length;
    const result = this.fraymotifExecutor.executeFraymotif(ability.id, this.player, this.enemy, this.allies);

    if (!result.success) {
      return result;
    }

    // Stat effects (statBoost / statLower) show as a stat change line, like strife status moves.
    const effect = ability.effect || {};
    const fraymotifStats = {};
    if (effect.stats) {
      Object.assign(fraymotifStats, effect.stats);
    }

    return {
      success: true,
      ...result.result,
      messages: this.battleLog.slice(logStart),
      statChanges: Object.keys(fraymotifStats).length ? fraymotifStats : undefined,
      statTarget: effect.target === 'enemy' ? 'enemy' : 'self',
      playerHp: this.player.hp,
      enemyHp: this.enemy.hp
    };
  }
};
