// battleCombatStrife.js: strife option dispatch and the weapon-based strife actions (AGGRIEVE to AFFLICT).
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

import { WEAPON_DATABASE } from './battleCombatData.js';
import { chargeGain } from './battleCombatShared.js';

export const strifeMethods = {
  executeStrifeOption(strifeOptionId) {
    const results = { success: true, messages: [], damage: 0, critical: false };

    switch (strifeOptionId) {
      case 'aggrieve':
        return this.strifeAggrieve();
      case 'assault':
        return this.strifeAssault();
      case 'avenge':
        return this.strifeAvenge();
      case 'assail':
        return this.strifeAssail();
      case 'adjudge':
        return this.strifeAdjudge();
      case 'annihilate':
        return this.strifeAnnihilate();
      case 'abuse':
        return this.strifeAbuse();
      case 'accost':
        return this.strifeAccost();
      case 'antagonize':
        return this.strifeAntagonize();
      case 'afflict':
        return this.strifeAfflict();
      case 'aggress':
        return this.strifeAggress();
      case 'accuse':
        return this.strifeAccuse();
      case 'align':
        return this.strifeAlign();
      case 'avoid':
        return this.strifeAvoid();
      case 'analyze':
        return this.strifeAnalyze();
      case 'apologize':
        return this.strifeApologize();
      case 'abjure':
        return this.strifeAbjure();
      case 'apparate':
        return this.strifeApparate();
      case 'ameliorate':
        return this.strifeAmeliorate();
      case 'abstain':
        return this.strifeAbstain();
      case 'activate':
        return this.strifeActivate();
      case 'alternate':
        return this.strifeAlternate();
      case 'alchemize':
        return this.strifeAlchemize();
      case 'abscond':
        return this.strifeAbscond();
      case 'anthem':
        return this.strifeAnthem();
      default:
        results.success = false;
        results.messages.push(`Strife option ${strifeOptionId} not yet implemented!`);
        return results;
    }
  },

  strifeAggrieve() {
    const results = { success: true, messages: [], damage: 0, critical: false };

    const weapon = WEAPON_DATABASE[this.player.weapon];
    if (!weapon) {
      results.success = false;
      results.messages.push('No weapon equipped!');
      return results;
    }

    results.messages.push(`${this.player.id} used AGGRIEVE!`);

    if (this.player.id === 'tyson') {
      if (!this.player.statusEffects.thrownBombs) {
        this.player.statusEffects.thrownBombs = [];
      }

      if (this.player.statusEffects.bombsRemaining === undefined) {
        this.player.statusEffects.bombsRemaining = 10;
      }

      if (this.player.statusEffects.bombsRemaining > 0) {
        const charged = this.player.statusEffects.abstainCharged || false;
        this.player.statusEffects.thrownBombs.push({
          turnsActive: 0,
          charged: charged,
          autoDetonated: false
        });
        this.player.statusEffects.bombsRemaining--;
        this.player.statusEffects.abstainCharged = false;

        results.messages.push(`Bomb thrown! (${this.player.statusEffects.bombsRemaining} bombs remaining)`);
        return results;
      } else {
        results.success = false;
        results.messages.push(`No bombs remaining!`);
        return results;
      }
    }

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    const isCritical = this.checkCritical(this.player, this.enemy);

    if (weapon.ability === 'doubleHit') {
      let totalDamage = 0;
      for (let i = 0; i < 2; i++) {
        const damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 1, false);
        this.enemy.hp = Math.max(0, this.enemy.hp - damage);
        totalDamage += damage;
      }
      results.damage = totalDamage;
      results.messages.push(`Hit twice for ${totalDamage} damage!`);
    } else if (weapon.ability === 'tripleHit') {
      let totalDamage = 0;
      for (let i = 0; i < 3; i++) {
        const damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 1, false);
        this.enemy.hp = Math.max(0, this.enemy.hp - damage);
        totalDamage += damage;
      }
      results.damage = totalDamage;
      results.messages.push(`Hit three times for ${totalDamage} damage!`);
    } else {
      const damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 1, isCritical);
      this.enemy.hp = Math.max(0, this.enemy.hp - damage);
      results.damage = damage;

      if (isCritical) {
        results.critical = true;
        results.messages.push(`A critical hit!`);
        this.player.critStage = 0;
      }

      results.messages.push(`Dealt ${damage} damage!`);
    }

    this.player.fraymotifCharge = Math.min(1000, this.player.fraymotifCharge + chargeGain(this.player, results.damage));

    if (weapon.ability === 'lowerSpeed') {
      const statMessages = this.changeStats(this.enemy, { speed: -1 });
      results.messages.push(...statMessages);
    }

    if (weapon.ability === 'critBoost') {
      this.player.critStage = Math.min(3, this.player.critStage + 1);
    }

    return results;
  },

  strifeAssault() {
    const results = { success: true, messages: [], damage: 0, critical: false };

    const weapon = WEAPON_DATABASE[this.player.weapon];
    if (!weapon) {
      results.success = false;
      results.messages.push('No weapon equipped!');
      return results;
    }

    results.messages.push(`${this.player.id} used ASSAULT!`);

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    const isCritical = this.checkCritical(this.player, this.enemy);
    const damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 1.5, isCritical);
    this.enemy.hp = Math.max(0, this.enemy.hp - damage);
    results.damage = damage;

    if (isCritical) {
      results.critical = true;
      results.messages.push(`A critical hit!`);
      this.player.critStage = 0;
    }

    results.messages.push(`Dealt ${damage} damage!`);

    const statMessages = this.changeStats(this.player, { speed: -1 });
    results.messages.push(...statMessages);

    return results;
  },

  strifeAvenge() {
    const results = { success: true, messages: [], damage: 0, critical: false };

    const weapon = WEAPON_DATABASE[this.player.weapon];
    if (!weapon) {
      results.success = false;
      results.messages.push('No weapon equipped!');
      return results;
    }

    results.messages.push(`${this.player.id} used AVENGE!`);

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    const hits = Math.floor(Math.random() * 4) + 2;
    let totalDamage = 0;
    results.multiHitData = [];

    for (let i = 0; i < hits; i++) {
      const damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 0.5, false);
      this.enemy.hp = Math.max(0, this.enemy.hp - damage);
      totalDamage += damage;
      results.multiHitData.push({
        hitNumber: i + 1,
        damage: damage,
        defenderHp: this.enemy.hp
      });
    }

    results.damage = totalDamage;
    results.hits = hits;

    const statMessages = this.changeStats(this.enemy, { specialDefense: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { specialDefense: -1 };
    results.statTarget = 'enemy';

    return results;
  },

  strifeAssail() {
    const results = { success: true, messages: [], damage: 0, critical: false };

    const weapon = WEAPON_DATABASE[this.player.weapon];
    if (!weapon) {
      results.success = false;
      results.messages.push('No weapon equipped!');
      return results;
    }

    results.messages.push(`${this.player.id} used ASSAIL!`);

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    const hits = Math.floor(Math.random() * 4) + 2;
    let totalDamage = 0;
    results.multiHitData = [];

    for (let i = 0; i < hits; i++) {
      const damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 0.5, false);
      this.enemy.hp = Math.max(0, this.enemy.hp - damage);
      totalDamage += damage;
      results.multiHitData.push({
        hitNumber: i + 1,
        damage: damage,
        defenderHp: this.enemy.hp
      });
    }

    results.damage = totalDamage;
    results.hits = hits;

    const statMessages = this.changeStats(this.player, { defense: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { defense: -1 };
    results.statTarget = 'self';

    return results;
  },

  strifeAdjudge() {
    const results = { success: true, messages: [], damage: 0, critical: false };

    results.messages.push(`${this.player.id} used ADJUDGE!`);

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    const isCritical = this.checkCritical(this.player, this.enemy);
    // Hits with the Animal Companion's power (was a hard-coded 120)
    const damage = this.calculateWeaponDamage(this.player, this.enemy, WEAPON_DATABASE.animalCompanion.power, 1, isCritical);
    this.enemy.hp = Math.max(0, this.enemy.hp - damage);
    results.damage = damage;

    if (isCritical) {
      results.critical = true;
      results.messages.push(`A critical hit!`);
      this.player.critStage = 0;
    }

    results.messages.push(`Dealt ${damage} damage!`);

    return results;
  },

  strifeAnnihilate() {
    const results = { success: true, messages: [], damage: 0, critical: false };

    const weapon = WEAPON_DATABASE[this.player.weapon];
    if (!weapon) {
      results.success = false;
      results.messages.push('No weapon equipped!');
      return results;
    }

    results.messages.push(`${this.player.id} used ANNIHILATE!`);

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    const isCritical = this.checkCritical(this.player, this.enemy);
    const damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 2, isCritical);
    this.enemy.hp = Math.max(0, this.enemy.hp - damage);
    results.damage = damage;

    if (isCritical) {
      results.critical = true;
      results.messages.push(`A critical hit!`);
      this.player.critStage = 0;
    }

    results.messages.push(`Dealt ${damage} damage!`);

    const statMessages = this.changeStats(this.player, { specialAttack: -1, accuracy: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { specialAttack: -1, accuracy: -1 };
    results.statTarget = 'self';

    return results;
  },

  strifeAbuse() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used ABUSE!`);

    const statMessages = this.changeStats(this.enemy, { defense: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { defense: -1 };
    results.statTarget = 'enemy';

    return results;
  },

  strifeAccost() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used ACCOST!`);

    const statMessages = this.changeStats(this.enemy, { attack: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { attack: -1 };
    results.statTarget = 'enemy';

    return results;
  },

  strifeAntagonize() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used ANTAGONIZE!`);

    const selfMessages = this.changeStats(this.player, { attack: 2 });
    results.messages.push(...selfMessages);

    const enemyMessages = this.changeStats(this.enemy, { attack: 1 });
    results.messages.push(...enemyMessages);

    results.statChanges = { attack: 2 };
    results.statTarget = 'self';
    results.enemyStatChanges = { attack: 1 };

    return results;
  },

  strifeAfflict() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${this.player.id} used AFFLICT!`);

    const statMessages = this.changeStats(this.enemy, { specialDefense: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { specialDefense: -1 };
    results.statTarget = 'enemy';

    return results;
  }
};
