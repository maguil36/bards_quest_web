// battleCombatEndTurn.js: end-of-turn effects (status ticks, stat stage decay, the ball and chain's wind-up, blood alchemy healing).
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

import { ENDTURN_HEAL_DIVISOR, decrementStageModifiers } from './battleCombatShared.js';
import { battlerName } from './battleNames.js';
import { playDetonation, fxElsOf } from './battleEnemyFx.js';

export const endTurnMethods = {
  // opts.part: 'ally' runs only the effects on this.player, 'enemy' only the ones on this.enemy (and the delayed moves);
  // the default runs both, which is the whole 1 vs 1 battle. A squad battle (battleCombatSquad.js) calls it once per combatant.
  handleEndOfTurn(opts = {}) {
    const doAlly = opts.part !== 'enemy';
    const doEnemy = opts.part !== 'ally';
    const messages = [];

    if (doAlly) {

    // A block (ABJURE, AVENGE) only covers the turn it was used in.
    delete this.player.statusEffects.abjure;
    delete this.player.statusEffects.avenge;

    // ANALYZE: the crit stage it gave lasts 4 turns.
    if (this.player.statusEffects.analyze) {
      const analyze = this.player.statusEffects.analyze;
      analyze.turnsLeft--;
      if (analyze.turnsLeft <= 0) {
        this.player.critStage = Math.max(0, this.player.critStage - analyze.stages);
        delete this.player.statusEffects.analyze;
        messages.push(`${battlerName(this.player)}'s critical hit ratio returned to normal!`);
      }
    }

    // Resonant Rise and Pulse Pizzicato leave timed drawbacks (companion exhausted, weapon abilities disabled).
    for (const key of ['animalCompanionDisabled', 'weaponAbilitiesDisabled']) {
      const status = this.player.statusEffects[key];
      if (!status) continue;
      status.turnsRemaining--;
      if (status.turnsRemaining <= 0) {
        delete this.player.statusEffects[key];
        messages.push(key === 'animalCompanionDisabled' ? `${battlerName(this.player)}'s animal companion has recovered!` : `${battlerName(this.player)}'s weapon abilities are back!`);
      }
    }

    if (this.player.statusEffects.apparate) {
      this.player.critStage = Math.min(3, this.player.critStage + 1);
      messages.push(`${battlerName(this.player)}'s critical hit ratio rose from APPARATE!`);
      delete this.player.statusEffects.apparate;
    }

    // The ball and chain's wind-up: wound this turn -> ready next turn -> gone (battleCombatWindUp.js).
    this.tickWindUp(this.player);

    if (this.player.statusEffects.defenseBoost) {
      this.player.statusEffects.defenseBoost.turnsLeft--;
      if (this.player.statusEffects.defenseBoost.turnsLeft <= 0) {
        delete this.player.statusEffects.defenseBoost;
        messages.push(`${battlerName(this.player)}'s defense boost wore off!`);
      }
    }

    if (this.player.statusEffects.defenseDouble) {
      this.player.statusEffects.defenseDouble.turnsRemaining--;
      if (this.player.statusEffects.defenseDouble.turnsRemaining <= 0) {
        delete this.player.statusEffects.defenseDouble;
        messages.push(`${battlerName(this.player)}'s defense boost wore off!`);
      }
    }

    if (this.player.statusEffects.regeneration) {
      const regen = this.player.statusEffects.regeneration;
      const healAmount = Math.floor(this.player.maxHp * regen.healPerTurn);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmount);
      messages.push(`${battlerName(this.player)} regenerated ${healAmount} HP!`);
      regen.turnsRemaining--;
      if (regen.turnsRemaining <= 0) {
        delete this.player.statusEffects.regeneration;
        messages.push(`${battlerName(this.player)}'s regeneration wore off!`);
      }
    }

    }

    // Damage over time (residual damage, bleed, poison) and the item statuses (Shield, smoke) of each side
    // (battleCombatEnemyItems.js).
    if (doAlly) {
      this.tickDamageOverTime(this.player, messages);
      this.tickItemStatuses(this.player, messages);
    }
    if (doEnemy && this.enemy) {
      this.tickDamageOverTime(this.enemy, messages);
      this.tickItemStatuses(this.enemy, messages);
      // A boss's block line and regeneration (battleCombatBoss.js).
      this.bossEndOfRound(this.enemy, messages);
    }

    if (doAlly && this.player.ability.effect === 'endTurnHeal') {
      const healAmount = Math.floor(this.player.maxHp / ENDTURN_HEAL_DIVISOR);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmount);
      messages.push(`${battlerName(this.player)} restored ${healAmount} HP from blood alchemy!`);
    }

    if (doEnemy) this.delayedMoves = this.delayedMoves.filter(dm => {
      dm.turnsLeft--;
      if (dm.turnsLeft <= 0) {
        if (dm.bomb) {
          try { playDetonation(fxElsOf(this, dm.defender)); } catch (err) { /* an effect never breaks the battle */ }
          messages.push(...this.detonateBomb(dm));
          return false;
        }
        messages.push(dm.move.effect.failMessage || 'Delayed attack activated!');
        return false;
      }
      this.tickTimeBomb(dm);
      return true;
    });

    if (doAlly && this.player.stageModifiers && this.player.stageModifiers.length > 0) {
      decrementStageModifiers(this.player, messages);
    }
    if (doEnemy && this.enemy && this.enemy.stageModifiers && this.enemy.stageModifiers.length > 0) {
      decrementStageModifiers(this.enemy, messages);
    }

    return messages;
  }
};
