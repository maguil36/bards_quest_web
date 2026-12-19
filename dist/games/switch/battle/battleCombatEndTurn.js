// battleCombatEndTurn.js: end-of-turn effects (status ticks, stat stage decay, the ball and chain's wind-up, blood alchemy healing).
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

import { ENDTURN_HEAL_DIVISOR, decrementStageModifiers } from './battleCombatShared.js';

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
        messages.push(`${this.player.id}'s critical hit ratio returned to normal!`);
      }
    }

    // Resonant Rise and Pulse Pizzicato leave timed drawbacks (companion exhausted, weapon abilities disabled).
    for (const key of ['animalCompanionDisabled', 'weaponAbilitiesDisabled']) {
      const status = this.player.statusEffects[key];
      if (!status) continue;
      status.turnsRemaining--;
      if (status.turnsRemaining <= 0) {
        delete this.player.statusEffects[key];
        messages.push(key === 'animalCompanionDisabled' ? `${this.player.id}'s animal companion has recovered!` : `${this.player.id}'s weapon abilities are back!`);
      }
    }

    if (this.player.statusEffects.apparate) {
      this.player.critStage = Math.min(3, this.player.critStage + 1);
      messages.push(`${this.player.id}'s critical hit ratio rose from APPARATE!`);
      delete this.player.statusEffects.apparate;
    }

    // The ball and chain's wind-up: wound this turn -> ready next turn -> gone (battleCombatWindUp.js).
    this.tickWindUp(this.player);

    if (this.player.statusEffects.defenseBoost) {
      this.player.statusEffects.defenseBoost.turnsLeft--;
      if (this.player.statusEffects.defenseBoost.turnsLeft <= 0) {
        delete this.player.statusEffects.defenseBoost;
        messages.push(`${this.player.id}'s defense boost wore off!`);
      }
    }

    if (this.player.statusEffects.defenseDouble) {
      this.player.statusEffects.defenseDouble.turnsRemaining--;
      if (this.player.statusEffects.defenseDouble.turnsRemaining <= 0) {
        delete this.player.statusEffects.defenseDouble;
        messages.push(`${this.player.id}'s defense boost wore off!`);
      }
    }

    if (this.player.statusEffects.regeneration) {
      const regen = this.player.statusEffects.regeneration;
      const healAmount = Math.floor(this.player.maxHp * regen.healPerTurn);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmount);
      messages.push(`${this.player.id} regenerated ${healAmount} HP!`);
      regen.turnsRemaining--;
      if (regen.turnsRemaining <= 0) {
        delete this.player.statusEffects.regeneration;
        messages.push(`${this.player.id}'s regeneration wore off!`);
      }
    }

    }

    if (doEnemy && this.enemy && this.enemy.statusEffects.residualDamage) {
      const residual = this.enemy.statusEffects.residualDamage;
      const damageAmount = Math.floor(this.enemy.maxHp * residual.damagePerTurn);
      this.enemy.hp = Math.max(0, this.enemy.hp - damageAmount);
      messages.push(`${this.enemy.name} took ${damageAmount} residual damage!`);
      residual.turnsRemaining--;
      if (residual.turnsRemaining <= 0) {
        delete this.enemy.statusEffects.residualDamage;
        messages.push(`Residual damage wore off!`);
      }
    }

    if (doAlly && this.player.ability.effect === 'endTurnHeal') {
      const healAmount = Math.floor(this.player.maxHp / ENDTURN_HEAL_DIVISOR);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmount);
      messages.push(`${this.player.id} restored ${healAmount} HP from blood alchemy!`);
    }

    if (doEnemy) this.delayedMoves = this.delayedMoves.filter(dm => {
      dm.turnsLeft--;
      if (dm.turnsLeft <= 0) {
        messages.push(dm.move.effect.failMessage || 'Delayed attack activated!');
        return false;
      }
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
