// battleCombatEndTurn.js: end-of-turn effects (status ticks, stat stage decay, bombs, blood alchemy healing).
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

import { ENDTURN_HEAL_DIVISOR, BOMB_POWER_PER_TURN, BOMB_CHARGED_POWER, decrementStageModifiers } from './battleCombatShared.js';

export const endTurnMethods = {
  handleEndOfTurn() {
    const messages = [];

    if (this.player.statusEffects.ameliorate) {
      const healAmount = Math.floor(this.player.maxHp / 16);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmount);
      messages.push(`${this.player.id} restored ${healAmount} HP from AMELIORATE!`);

      this.player.statusEffects.ameliorate.turnsLeft--;
      if (this.player.statusEffects.ameliorate.turnsLeft <= 0) {
        delete this.player.statusEffects.ameliorate;
        messages.push(`AMELIORATE effect ended!`);
      }
    }

    if (this.player.statusEffects.apparate) {
      this.player.critStage = Math.min(3, this.player.critStage + 1);
      messages.push(`${this.player.id}'s critical hit ratio rose from APPARATE!`);
      delete this.player.statusEffects.apparate;
    }

    if (this.player.statusEffects.thrownBombs) {
      for (const bomb of this.player.statusEffects.thrownBombs) {
        bomb.turnsActive++;
        if (bomb.turnsActive >= 3 && !bomb.autoDetonated) {
          const power = bomb.charged ? BOMB_CHARGED_POWER : BOMB_POWER_PER_TURN * bomb.turnsActive;
          const damage = this.calculateWeaponDamage(this.player, this.enemy, power, 1, false);
          this.enemy.hp = Math.max(0, this.enemy.hp - damage);
          messages.push(`Bomb auto-detonated for ${damage} damage!`);
          bomb.autoDetonated = true;
        }
      }
      this.player.statusEffects.thrownBombs = this.player.statusEffects.thrownBombs.filter(b => !b.autoDetonated);
    }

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

    if (this.enemy && this.enemy.statusEffects.residualDamage) {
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

    if (this.player.ability.effect === 'endTurnHeal') {
      const healAmount = Math.floor(this.player.maxHp / ENDTURN_HEAL_DIVISOR);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmount);
      messages.push(`${this.player.id} restored ${healAmount} HP from Life Player!`);
    }

    this.delayedMoves = this.delayedMoves.filter(dm => {
      dm.turnsLeft--;
      if (dm.turnsLeft <= 0) {
        messages.push(dm.move.effect.failMessage || 'Delayed attack activated!');
        return false;
      }
      return true;
    });

    if (this.player.stageModifiers && this.player.stageModifiers.length > 0) {
      decrementStageModifiers(this.player, messages);
    }
    if (this.enemy && this.enemy.stageModifiers && this.enemy.stageModifiers.length > 0) {
      decrementStageModifiers(this.enemy, messages);
    }

    return messages;
  }
};
