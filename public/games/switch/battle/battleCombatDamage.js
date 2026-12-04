// battleCombatDamage.js: stat-stage multipliers, accuracy and critical checks, damage formulas, stat-stage changes.
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

import { WEAPON_DATABASE } from './battleCombatData.js';
import { createStageModifier, statLabel } from './battleCombatShared.js';

export const damageMethods = {
  getStatStageMultiplier(stage) {
    const clampedStage = Math.max(-6, Math.min(6, stage));

    if (clampedStage === 0) {
      return 1;
    } else if (clampedStage > 0) {
      return 1 + (clampedStage / 2);
    } else {
      return 1 / (1 + (Math.abs(clampedStage) / 2));
    }
  },

  getAccuracyEvasionMultiplier(accuracyStage, evasionStage) {
    const netStage = accuracyStage - evasionStage;
    return this.getStatStageMultiplier(netStage);
  },

  checkAccuracy(attacker, defender, moveAccuracy) {
    let effectiveMoveAccuracy = Number.isFinite(moveAccuracy) ? moveAccuracy : 100;

    if (attacker.ability && attacker.ability.effect === 'lowAccuracyHighDamage') {
      effectiveMoveAccuracy = Math.floor(moveAccuracy / 2);
    }

    if (effectiveMoveAccuracy === 100 && attacker.stages.accuracy === 0 && defender.stages.evasion === 0) {
      return true;
    }

    const accuracyMult = this.getAccuracyEvasionMultiplier(attacker.stages.accuracy, defender.stages.evasion);
    const finalAccuracy = effectiveMoveAccuracy * accuracyMult;

    return Math.random() * 100 < finalAccuracy;
  },

  checkCritical(attacker, defender) {
    if (defender && defender.ability && defender.ability.effect === 'noCrits') {
      return false;
    }

    if (attacker.nextAttackCrit) {
      attacker.nextAttackCrit = false;
      return true;
    }

    const critStage = attacker.critStage || 0;

    const critChances = {
      0: 1/24,
      1: 1/8,
      2: 1/2,
      3: 1.0
    };

    const clampedStage = Math.max(0, Math.min(3, critStage));
    const critChance = critChances[clampedStage];

    return Math.random() < critChance;
  },

  calculateDamage(attacker, defender, move, isCritical = false) {
    // A move without a numeric power (or a status move) deals no damage. Never return NaN.
    const power = Number.isFinite(move.power) ? move.power : 0;
    if (power <= 0) return 0;

    const level = attacker.level || 50;
    const isPhysical = move.type === 'physical';

    let attack = isPhysical ? attacker.attack : attacker.specialAttack;
    let defense = isPhysical ? defender.defense : defender.specialDefense;
    if (!Number.isFinite(attack)) attack = 1;
    if (!Number.isFinite(defense) || defense < 1) defense = 1;

    const attackStage = isPhysical ? attacker.stages.attack : attacker.stages.specialAttack;
    const defenseStage = isPhysical ? defender.stages.defense : defender.stages.specialDefense;

    // Apply accuracy/evasion modifiers
    const accuracyMultiplier = this.getAccuracyEvasionMultiplier(
      attacker.stages.accuracy || 0,
      defender.stages.evasion || 0
    );

    if (!isCritical || attackStage > 0) {
      attack *= this.getStatStageMultiplier(attackStage);
    }

    if (!isCritical || defenseStage < 0) {
      defense *= this.getStatStageMultiplier(defenseStage);
    }

    if (defender.statusEffects.defenseBoost) {
      defense *= defender.statusEffects.defenseBoost.multiplier;
    }

    if (defender.statusEffects.defenseDouble) {
      defense *= defender.statusEffects.defenseDouble.multiplier;
    }

    let damage = Math.floor(((level * 2 / 5) + 2) * power * (attack / defense) / 50);

    const randomFactor = 0.85 + Math.random() * 0.15;
    damage = Math.floor(damage * randomFactor);

    if (isCritical) {
      damage = Math.floor(damage * 1.5);
    }

    if (attacker.ability.effect === 'lowAccuracyHighDamage' && !isPhysical) {
      damage = Math.floor(damage * 2);
    }

    if (attacker.isPlayer && this.playerLastMove === move.name && attacker.ability.effect === 'repeatMoveHalved') {
      damage = Math.floor(damage / 2);
    }

    if (!Number.isFinite(damage)) return 0;
    return Math.max(1, damage);
  },

  changeStats(target, statChanges, sourceAbility = null) {
    const messages = [];

    for (const [stat, change] of Object.entries(statChanges)) {
      let actualChange = change;

      if (this.player && this.player.ability && this.player.ability.effect === 'doubleStatChanges') {
        actualChange = change * 2;
      }

      const oldStage = target.stages[stat];
      target.stages[stat] = Math.max(-6, Math.min(6, target.stages[stat] + actualChange));
      const netChange = target.stages[stat] - oldStage;

      if (netChange !== 0) {
        if (!target.stageModifiers) target.stageModifiers = [];
        target.stageModifiers.push(createStageModifier(stat, netChange, 4));

        const targetName = target.isPlayer ? this.player.id : this.enemy.name;
        const label = statLabel(stat);
        const statName = label.charAt(0).toUpperCase() + label.slice(1);
        const changeDesc = netChange > 0 ? 'rose' : 'fell';
        const amount = Math.abs(netChange) === 1 ? '' : ` sharply`;
        messages.push(`${targetName}'s ${statName}${amount} ${changeDesc}!`);
      }
    }

    return messages;
  },

  calculateWeaponDamage(attacker, defender, weaponPower, damageMultiplier = 1, isCritical = false) {
    const weapon = WEAPON_DATABASE[attacker.weapon];
    if (!weapon) return 0;

    const level = attacker.level || 50;
    const isPhysical = weapon.type === 'physical';

    let attack = isPhysical ? attacker.attack : attacker.specialAttack;
    let defense = isPhysical ? defender.defense : defender.specialDefense;

    const attackStage = isPhysical ? attacker.stages.attack : attacker.stages.specialAttack;
    const defenseStage = isPhysical ? defender.stages.defense : defender.stages.specialDefense;

    if (!isCritical || attackStage > 0) {
      attack *= this.getStatStageMultiplier(attackStage);
    }

    if (!isCritical || defenseStage < 0) {
      defense *= this.getStatStageMultiplier(defenseStage);
    }

    if (defender.statusEffects.defenseBoost) {
      defense *= defender.statusEffects.defenseBoost.multiplier;
    }

    if (defender.statusEffects.defenseDouble) {
      defense *= defender.statusEffects.defenseDouble.multiplier;
    }

    let damage = Math.floor(((level * 2 / 5) + 2) * weaponPower * (attack / defense) / 50);

    const randomFactor = 0.85 + Math.random() * 0.15;
    damage = Math.floor(damage * randomFactor);

    damage = Math.floor(damage * damageMultiplier);

    // Light Destroyer (Nicholas): double damage with a special weapon, paid for by halved accuracy (checkAccuracy)
    if (attacker.ability && attacker.ability.effect === 'lowAccuracyHighDamage' && !isPhysical) {
      damage = Math.floor(damage * 2);
    }

    if (isCritical) {
      damage = Math.floor(damage * 1.5);
      const weapon = WEAPON_DATABASE[attacker.weapon];
      if (weapon && weapon.ability === 'sniper') {
        damage = Math.floor(damage * 1.5);
      }
    }

    return Math.max(1, damage);
  }
};
