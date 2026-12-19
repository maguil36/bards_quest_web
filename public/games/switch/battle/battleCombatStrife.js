// battleCombatStrife.js: strife option dispatch and the weapon-based strife actions (AGGRIEVE to AFFLICT).
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

import { WEAPON_DATABASE } from './battleCombatData.js';
import { chargeGain } from './battleCombatShared.js';
import { BLOCK_OPTION_IDS } from './battleTurnOrder.js';
import { battlerName } from './battleNames.js';

export const strifeMethods = {
  // opts.choice: the weapon or bolt type picked in the ALTERNATE menu.
  executeStrifeOption(strifeOptionId, opts = {}) {
    // A new player action: Alexis's Opportunist can fire once more.
    this.opportunistUsed = false;

    const wound = this.windUpMultiplier(this.player, this.enemy) > 1;
    const results = this.dispatchStrifeOption(strifeOptionId, opts);
    if (wound && results.damage > 0) results.messages.push('The wound-up chain triples the damage!');
    // The ball and chain winds up on a turn without an attack or a stat change (battleCombatWindUp.js).
    this.noteWindUp(strifeOptionId, results);
    // Any other action that was really used breaks a run of block moves (battleCombatBlocks.js). Opening a menu does not.
    if (results.success && !BLOCK_OPTION_IDS.includes(strifeOptionId) && !results.openPotions && !results.openFraymotif) {
      this.resetBlockStreak();
    }
    return results;
  },

  dispatchStrifeOption(strifeOptionId, opts = {}) {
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
      case 'alternate':
        return this.strifeAlternate(opts.choice);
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

    const weapon = this.getWeapon(this.player);
    if (!weapon) {
      results.success = false;
      results.messages.push('No weapon equipped!');
      return results;
    }

    results.messages.push(`${battlerName(this.player)} used AGGRIEVE!`);

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    const isCritical = this.checkCritical(this.player, this.enemy);

    if (weapon.ability === 'doubleHit') {
      let totalDamage = 0;
      for (let i = 0; i < 2; i++) {
        let damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 1, false);
        damage = this.bossCap(this.enemy, damage);
        this.enemy.hp = Math.max(0, this.enemy.hp - damage);
        totalDamage += damage;
      }
      results.damage = totalDamage;
      results.messages.push(`Hit twice for ${totalDamage} damage!`);
    } else if (weapon.ability === 'tripleHit') {
      let totalDamage = 0;
      for (let i = 0; i < 3; i++) {
        let damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 1, false);
        damage = this.bossCap(this.enemy, damage);
        this.enemy.hp = Math.max(0, this.enemy.hp - damage);
        totalDamage += damage;
      }
      results.damage = totalDamage;
      results.messages.push(`Hit three times for ${totalDamage} damage!`);
    } else {
      let damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 1, isCritical);
      damage = this.bossCap(this.enemy, damage);
      this.enemy.hp = Math.max(0, this.enemy.hp - damage);
      results.damage = damage;

      if (isCritical) {
        results.critical = true;
        results.messages.push(`A critical hit!`);
        this.player.critStage = 0;
      }

      results.messages.push(`Dealt ${damage} damage!`);
    }

    this.applyWeaponOnHit(this.player, this.enemy, weapon, results);

    this.player.fraymotifCharge = Math.min(1000, this.player.fraymotifCharge + chargeGain(this.player, results.damage));

    return results;
  },

  strifeAssault() {
    const results = { success: true, messages: [], damage: 0, critical: false };

    const weapon = this.getWeapon(this.player);
    if (!weapon) {
      results.success = false;
      results.messages.push('No weapon equipped!');
      return results;
    }

    results.messages.push(`${battlerName(this.player)} used ASSAULT!`);

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    const isCritical = this.checkCritical(this.player, this.enemy);
    let damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 1.5, isCritical);
    damage = this.bossCap(this.enemy, damage);
    this.enemy.hp = Math.max(0, this.enemy.hp - damage);
    results.damage = damage;

    if (isCritical) {
      results.critical = true;
      results.messages.push(`A critical hit!`);
      this.player.critStage = 0;
    }

    results.messages.push(`Dealt ${damage} damage!`);

    this.applyWeaponOnHit(this.player, this.enemy, weapon, results);

    const statMessages = this.changeStats(this.player, { speed: -1 });
    results.messages.push(...statMessages);

    return results;
  },

  strifeAssail() {
    const results = { success: true, messages: [], damage: 0, critical: false };

    const weapon = this.getWeapon(this.player);
    if (!weapon) {
      results.success = false;
      results.messages.push('No weapon equipped!');
      return results;
    }

    results.messages.push(`${battlerName(this.player)} used ASSAIL!`);

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    const hits = Math.floor(Math.random() * 4) + 2;
    let totalDamage = 0;
    results.multiHitData = [];

    for (let i = 0; i < hits; i++) {
      let damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 0.5, false);
      damage = this.bossCap(this.enemy, damage);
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

    this.applyWeaponOnHit(this.player, this.enemy, weapon, results);

    const statMessages = this.changeStats(this.player, { defense: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { defense: -1 };
    results.statTarget = 'self';

    return results;
  },

  strifeAdjudge() {
    const results = { success: true, messages: [], damage: 0, critical: false };

    // Resonant Rise leaves the companion exhausted for a few turns (animalCompanionDisabled, ticked in handleEndOfTurn).
    if (this.player.statusEffects.animalCompanionDisabled) {
      results.success = false;
      results.messages.push('The animal companion is exhausted!');
      return results;
    }

    results.messages.push(`${battlerName(this.player)} used ADJUDGE!`);

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    const isCritical = this.checkCritical(this.player, this.enemy);
    // Hits with the Animal Companion's power (was a hard-coded 120)
    let damage = this.calculateWeaponDamage(this.player, this.enemy, WEAPON_DATABASE.animalCompanion.power, 1, isCritical);
    damage = this.bossCap(this.enemy, damage);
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

    const weapon = this.getWeapon(this.player);
    if (!weapon) {
      results.success = false;
      results.messages.push('No weapon equipped!');
      return results;
    }

    results.messages.push(`${battlerName(this.player)} used ANNIHILATE!`);

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    const isCritical = this.checkCritical(this.player, this.enemy);
    let damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 2, isCritical);
    damage = this.bossCap(this.enemy, damage);
    this.enemy.hp = Math.max(0, this.enemy.hp - damage);
    results.damage = damage;

    if (isCritical) {
      results.critical = true;
      results.messages.push(`A critical hit!`);
      this.player.critStage = 0;
    }

    results.messages.push(`Dealt ${damage} damage!`);

    this.applyWeaponOnHit(this.player, this.enemy, weapon, results);

    const statMessages = this.changeStats(this.player, { specialAttack: -1, accuracy: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { specialAttack: -1, accuracy: -1 };
    results.statTarget = 'self';

    return results;
  },

  strifeAbuse() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${battlerName(this.player)} used ABUSE!`);

    const statMessages = this.changeStats(this.enemy, { defense: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { defense: -1 };
    results.statTarget = 'enemy';

    return results;
  },

  strifeAccost() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${battlerName(this.player)} used ACCOST!`);

    const statMessages = this.changeStats(this.enemy, { attack: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { attack: -1 };
    results.statTarget = 'enemy';

    return results;
  },

  strifeAfflict() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${battlerName(this.player)} used AFFLICT!`);

    const statMessages = this.changeStats(this.enemy, { specialDefense: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { specialDefense: -1 };
    results.statTarget = 'enemy';

    return results;
  },

  // On-hit effects of a player weapon (WEAPON_DATABASE onHit, plus the lowerSpeed ability; critBoost is a constant bonus
  // in checkCritical, not an on-hit effect). Each
  // action calls this once after its hit landed and dealt damage; a multi-hit action passes its total damage.
  // enemyStats: stat changes on the defender. critStage: crit stage gained by the attacker (max 3).
  // maxHpDamage: a share of the defender's max HP, dealt on top of the hit and added to results.damage.
  applyWeaponOnHit(attacker, defender, weapon, results) {
    if (!weapon || !(results.damage > 0)) return;

    const onHit = weapon.onHit || {};
    const enemyStats = { ...(onHit.enemyStats || {}) };
    if (weapon.ability === 'lowerSpeed') {
      enemyStats.speed = (enemyStats.speed || 0) - 1;
    }
    if (Object.keys(enemyStats).length) {
      results.messages.push(...this.changeStats(defender, enemyStats));
    }

    if (onHit.critStage) {
      attacker.critStage = Math.min(3, (attacker.critStage || 0) + onHit.critStage);
    }

    if (onHit.maxHpDamage) {
      const before = defender.hp;
      const extra = Math.max(1, Math.floor(defender.maxHp * onHit.maxHpDamage));
      defender.hp = Math.max(0, defender.hp - this.bossCap(defender, extra));
      const burned = before - defender.hp;
      if (burned > 0) {
        results.damage += burned;
        results.messages.push(`The ${weapon.name} burns for ${burned}!`);
      }
    }
  }
};
