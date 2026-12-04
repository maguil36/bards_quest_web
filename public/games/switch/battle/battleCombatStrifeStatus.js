// battleCombatStrifeStatus.js: strife actions that change stats, status effects or battle state (AGGRESS to ANTHEM).
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

import { WEAPON_DATABASE } from './battleCombatData.js';
import { BOMB_POWER_PER_TURN, BOMB_CHARGED_POWER, chargeGain } from './battleCombatShared.js';

export const strifeStatusMethods = {
  strifeAggress() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used AGGRESS!`);

    const statMessages = this.changeStats(this.player, { attack: 1 });
    results.messages.push(...statMessages);

    const gained = chargeGain(this.player, this.player.attack);
    this.player.fraymotifCharge = Math.min(1000, this.player.fraymotifCharge + gained);
    results.messages.push(`Gained ${gained} fraymotif charge!`);

    results.statChanges = { attack: 1 };
    results.statTarget = 'self';

    return results;
  },

  strifeAccuse() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used ACCUSE!`);

    const statMessages = this.changeStats(this.player, { specialAttack: 1 });
    results.messages.push(...statMessages);

    results.statChanges = { specialAttack: 1 };
    results.statTarget = 'self';

    return results;
  },

  strifeAlign() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used ALIGN!`);

    const statMessages = this.changeStats(this.player, { accuracy: 1 });
    results.messages.push(...statMessages);

    results.statChanges = { accuracy: 1 };
    results.statTarget = 'self';

    return results;
  },

  strifeAvoid() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used AVOID!`);

    const statMessages = this.changeStats(this.player, { evasion: 1 });
    results.messages.push(...statMessages);

    results.statChanges = { evasion: 1 };
    results.statTarget = 'self';

    return results;
  },

  strifeAnalyze() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used ANALYZE!`);

    this.player.critStage = Math.min(3, this.player.critStage + 1);
    results.messages.push(`${this.player.id}'s critical hit ratio rose!`);

    results.statChanges = { critical: 1 };
    results.statTarget = 'self';

    return results;
  },

  strifeApologize() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used APOLOGIZE!`);

    const selfMessages = this.changeStats(this.player, { attack: -1 });
    results.messages.push(...selfMessages);

    const enemyMessages = this.changeStats(this.enemy, { attack: -1, specialAttack: -1 });
    results.messages.push(...enemyMessages);

    results.statChanges = { attack: -1 };
    results.statTarget = 'self';
    results.enemyStatChanges = { attack: -1, specialAttack: -1 };

    return results;
  },

  strifeAbjure() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used ABJURE!`);

    this.player.statusEffects.abjure = true;
    results.messages.push(`${this.player.id} is preparing to block the next attack!`);

    return results;
  },

  strifeApparate() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used APPARATE!`);

    this.player.statusEffects.apparate = true;
    results.messages.push(`${this.player.id} is preparing to evade!`);

    return results;
  },

  strifeAmeliorate() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used AMELIORATE!`);

    this.player.statusEffects.ameliorate = {
      turnsLeft: 5
    };
    results.messages.push(`${this.player.id} will regenerate HP for 5 turns!`);

    return results;
  },

  strifeAbstain() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used ABSTAIN!`);

    this.player.statusEffects.abstainCharged = true;
    results.messages.push(`${this.player.id} charged the next bomb!`);

    return results;
  },

  strifeActivate() {
    const results = { success: true, messages: [], damage: 0 };

    if (!this.player.statusEffects.thrownBombs || this.player.statusEffects.thrownBombs.length === 0) {
      results.success = false;
      results.messages.push(`${this.player.id} used ACTIVATE!`);
      results.messages.push(`No bombs to detonate!`);
      return results;
    }

    results.messages.push(`${this.player.id} used ACTIVATE!`);

    let totalDamage = 0;
    const bombs = [...this.player.statusEffects.thrownBombs];

    for (const bomb of bombs) {
      const power = bomb.charged ? BOMB_CHARGED_POWER : BOMB_POWER_PER_TURN * bomb.turnsActive;
      const damage = this.calculateWeaponDamage(this.player, this.enemy, power, 1, false);
      this.enemy.hp = Math.max(0, this.enemy.hp - damage);
      totalDamage += damage;
      results.messages.push(`Bomb detonated for ${damage} damage!`);
    }

    this.player.statusEffects.thrownBombs = [];
    results.damage = totalDamage;
    results.messages.push(`Total damage: ${totalDamage}!`);

    return results;
  },

  strifeAlternate() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used ALTERNATE!`);

    if (this.player.id === 'alexis') {
      if (!this.player.weaponDeck || this.player.weaponDeck.length <= 1) {
        results.success = false;
        results.messages.push(`No other weapons in deck!`);
        return results;
      }

      const currentIndex = this.player.weaponDeck.indexOf(this.player.weapon);
      const nextIndex = (currentIndex + 1) % this.player.weaponDeck.length;
      this.player.weapon = this.player.weaponDeck[nextIndex];

      const weaponInfo = WEAPON_DATABASE[this.player.weapon];
      results.messages.push(`Switched to ${weaponInfo.name}!`);
    } else if (this.player.id === 'austine') {
      results.messages.push(`Switched crossbow bolt type!`);
    } else {
      results.success = false;
      results.messages.push(`This character cannot use ALTERNATE!`);
    }

    return results;
  },

  strifeAlchemize() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used ALCHEMIZE!`);
    results.messages.push(`ALCHEMIZE UI not yet implemented - requires grist system integration.`);

    return results;
  },

  strifeAbscond() {
    const results = { success: true, messages: [], damage: 0, abscond: true };

    results.messages.push(`${this.player.id} used ABSCOND!`);
    results.messages.push(`Fled from battle!`);

    return results;
  },

  strifeAnthem() {
    const results = { success: true, messages: [], openFraymotif: true };

    if (this.player.fraymotifCharge < 1000) {
      results.success = false;
      results.openFraymotif = false;
      results.messages.push(`${this.player.id} used ANTHEM!`);
      results.messages.push(`Not enough charge! (${this.player.fraymotifCharge}/1000)`);
      return results;
    }

    results.messages.push(`${this.player.id} used ANTHEM!`);
    results.messages.push(`Opening fraymotif menu...`);

    return results;
  }
};
