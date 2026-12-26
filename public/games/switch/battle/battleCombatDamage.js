// battleCombatDamage.js: stat-stage multipliers, accuracy and critical checks, damage formulas, stat-stage changes.
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

import { WEAPON_DATABASE } from './battleCombatData.js';
import { addTimedStage, refreshTimedStage, statLabel } from './battleCombatShared.js';
import { battlerName } from './battleNames.js';

// Short names for the protect message ("keeps ATK from dropping").
const STAT_SHORT = {
  attack: 'ATK',
  defense: 'DEF',
  specialAttack: 'SP. ATK',
  specialDefense: 'SP. DEF',
  speed: 'SPEED',
  accuracy: 'ACC',
  evasion: 'EVA'
};

// Defender stage used by the damage formula. An attacker whose weapon ignores positive modifiers (Axe of Zillyhoo)
// sees the defender's positive defence stage as 0.
function defenseStageFor(weapon, defenseStage) {
  if (weapon?.ability === 'ignorePositiveModifiers' && defenseStage > 0) return 0;
  return defenseStage;
}

export const damageMethods = {
  // The battler's weapon entry. While Pulse Pizzicato has its weapon abilities disabled (statusEffects.weaponAbilitiesDisabled)
  // the weapon is plain: no ability, no on-hit effect, no protected stats. Power, accuracy and type stay.
  getWeapon(battler) {
    const weapon = WEAPON_DATABASE[battler?.weapon];
    if (!weapon) return weapon;
    if (battler.statusEffects?.weaponAbilitiesDisabled) {
      return { ...weapon, ability: null, onHit: undefined, protectStats: undefined };
    }
    return weapon;
  },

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

  // Light Destroyer halves the accuracy of weapon strikes only; Fraymotifs pass { ignoreAbility: true }.
  // ignoreEvasion (Case Closed): the defender's evasion stage does not count.
  checkAccuracy(attacker, defender, moveAccuracy, { ignoreAbility = false, ignoreEvasion = false } = {}) {
    let effectiveMoveAccuracy = Number.isFinite(moveAccuracy) ? moveAccuracy : 100;
    const evasionStage = ignoreEvasion ? 0 : defender.stages.evasion;

    if (!ignoreAbility && attacker.ability && attacker.ability.effect === 'lowAccuracyHighDamage') {
      effectiveMoveAccuracy = Math.floor(effectiveMoveAccuracy / 2);
    }

    if (effectiveMoveAccuracy === 100 && attacker.stages.accuracy === 0 && evasionStage === 0) {
      return true;
    }

    const accuracyMult = this.getAccuracyEvasionMultiplier(attacker.stages.accuracy, evasionStage);
    const finalAccuracy = effectiveMoveAccuracy * accuracyMult;

    return Math.random() * 100 < finalAccuracy;
  },

  // bonusStage adds to the attacker's crit stage for this check only (a move's critBonus, Bastard Sword).
  checkCritical(attacker, defender, bonusStage = 0) {
    // Jack Noir is open after a wrong guess: the next hit on him is a critical (battleBossJack.js resolveStance).
    if (defender && defender.openForCrit) {
      defender.openForCrit = false;
      return true;
    }
    if (defender && defender.ability && defender.ability.effect === 'noCrits') {
      return false;
    }

    if (attacker.nextAttackCrit) {
      attacker.nextAttackCrit = false;
      return true;
    }

    // A critBoost weapon (crossbow) adds one crit stage while it is wielded; it does not build up.
    const critStage = (attacker.critStage || 0) + bonusStage + (this.getWeapon(attacker)?.ability === 'critBoost' ? 1 : 0);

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

  // deterministic (fraymotif expectedDamage): no random spread, the mean factor 0.925 instead.
  calculateDamage(attacker, defender, move, isCritical = false, deterministic = false) {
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
    // Morning Star: the target's positive DEF / SP.DEF stages do not count for this hit (battleCombatBoss.js bossBeginAction).
    const rawDefenseStage = isPhysical ? defender.stages.defense : defender.stages.specialDefense;
    // The Cuestick ignores the target's defensive stages altogether (ignoresDefenseStages).
    const defenseStage = move.ignoresDefenseStages ? 0 : (move.ignoresPositiveDefense && rawDefenseStage > 0 ? 0 : defenseStageFor(this.getWeapon(attacker), rawDefenseStage));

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

    const randomFactor = deterministic ? 0.925 : 0.85 + Math.random() * 0.15;
    damage = Math.floor(damage * randomFactor);

    if (isCritical) {
      damage = Math.floor(damage * 1.5);
    }

    if (attacker.isPlayer && this.playerLastMove === move.name && attacker.ability.effect === 'repeatMoveHalved') {
      damage = Math.floor(damage / 2);
    }

    // The ball and chain's wind-up (battleCombatWindUp.js): x3 on the turn after ABSTAIN / AVENGE.
    damage = Math.floor(damage * this.windUpMultiplier(attacker, defender));
    // A Shield (battleCombatEnemyItems.js) takes a share off the hit.
    damage = Math.floor(damage * this.incomingDamageMultiplier(defender));

    if (!Number.isFinite(damage)) return 0;
    return Math.max(1, damage);
  },

  // `duration` is the turns the change lasts (4 unless an item says otherwise: Smoke Grenade's accuracy is 3).
  changeStats(target, statChanges, sourceAbility = null, duration = 4) {
    const messages = [];
    let changedEnemy = false;
    // A weapon with protectStats (Diamond Axe) stops its wielder's stats from dropping.
    const targetWeapon = this.getWeapon(target);
    const protectedStats = targetWeapon?.protectStats || [];
    // Bloodborne Ballad (regeneration with statProtection) stops every drop for as long as it lasts.
    const shielded = !!target.statusEffects?.regeneration?.statProtection;
    // Tactician (Austine, effect raiseBonus): every stat RAISE she gets is 1 stage bigger. Drops are not changed.
    const raiseBonus = target === this.player && this.player?.ability?.effect === 'raiseBonus' ? 1 : 0;

    for (const [stat, change] of Object.entries(statChanges)) {
      let actualChange = change;

      if (change < 0 && protectedStats.includes(stat)) {
        messages.push(`The ${targetWeapon.name} keeps ${STAT_SHORT[stat] || stat} from dropping!`);
        continue;
      }

      if (change < 0 && shielded) {
        messages.push(`Bloodborne Ballad keeps ${STAT_SHORT[stat] || stat} from dropping!`);
        continue;
      }

      if (raiseBonus && change > 0) {
        actualChange = change + raiseBonus;
      }

      const oldStage = target.stages[stat];
      target.stages[stat] = Math.max(-6, Math.min(6, target.stages[stat] + actualChange));
      const netChange = target.stages[stat] - oldStage;

      const targetName = battlerName(target);
      const label = statLabel(stat);
      const statName = label.charAt(0).toUpperCase() + label.slice(1);

      if (netChange === 0 && actualChange !== 0) {
        // Already at +6 / -6: no change, but its timer starts over at 4 turns.
        refreshTimedStage(target, stat, actualChange, duration);
        messages.push(`${targetName}'s ${statName} won't go any ${actualChange > 0 ? 'higher' : 'lower'}!`);
      }

      if (netChange !== 0) {
        addTimedStage(target, stat, netChange, duration);

        const changeDesc = netChange > 0 ? 'rose' : 'fell';
        const amount = Math.abs(netChange) === 1 ? '' : ` sharply`;
        messages.push(`${targetName}'s ${statName}${amount} ${changeDesc}!`);
        changedEnemy = changedEnemy || target === this.enemy;
      }
    }

    if (changedEnemy) messages.push(...this.opportunistGain());

    return messages;
  },

  // Alexis's Opportunist: raising or lowering the enemy's stats by her own action gives her +1 ATK, once per action
  // (opportunistUsed is cleared at the start of each player action). The enemy's own moves never count.
  // Returns log lines. Called by changeStats and by the Fraymotif executor's applyStatChanges.
  opportunistGain() {
    if (this.enemyActing || this.opportunistUsed) return [];
    if (this.player?.ability?.effect !== 'attackOnEnemyStatChange') return [];
    this.opportunistUsed = true;
    const gain = this.changeStats(this.player, { attack: 1 });
    return gain.length ? [`Opportunist! ${gain.join(' ')}`] : [];
  },

  calculateWeaponDamage(attacker, defender, weaponPower, damageMultiplier = 1, isCritical = false) {
    const weapon = this.getWeapon(attacker);
    if (!weapon) return 0;

    const level = attacker.level || 50;
    const isPhysical = weapon.type === 'physical';
    // Green crossbow bolts (hitsSpecialDef) strike with Attack but are resisted by Sp. Defense. Yellow bolts (hitsDef) are
    // special but are resisted by Defense.
    const againstSpecialDef = weapon.ability === 'hitsDef' ? false : (!isPhysical || weapon.ability === 'hitsSpecialDef');

    let attack = isPhysical ? attacker.attack : attacker.specialAttack;
    let defense = againstSpecialDef ? defender.specialDefense : defender.defense;

    const attackStage = isPhysical ? attacker.stages.attack : attacker.stages.specialAttack;
    const defenseStage = defenseStageFor(weapon, againstSpecialDef ? defender.stages.specialDefense : defender.stages.defense);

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

    // strifePowerMult: Tyson's amulet power (1.3) while his damaging strife option runs (executeStrifeOption).
    const power = weaponPower * (this.strifePowerMult || 1);
    let damage = Math.floor(((level * 2 / 5) + 2) * power * (attack / defense) / 50);

    const randomFactor = 0.85 + Math.random() * 0.15;
    damage = Math.floor(damage * randomFactor);

    damage = Math.floor(damage * damageMultiplier);

    // Light Destroyer (Nicholas): double damage with a special weapon, paid for by halved accuracy (checkAccuracy)
    if (attacker.ability && attacker.ability.effect === 'lowAccuracyHighDamage' && !isPhysical) {
      damage = Math.floor(damage * 2);
    }

    if (isCritical) {
      damage = Math.floor(damage * 1.5);
      if (weapon.ability === 'sniper') {
        damage = Math.floor(damage * 1.5);
      }
    }

    damage = Math.floor(damage * this.windUpMultiplier(attacker, defender));
    damage = Math.floor(damage * this.incomingDamageMultiplier(defender));

    return Math.max(1, damage);
  }
};
