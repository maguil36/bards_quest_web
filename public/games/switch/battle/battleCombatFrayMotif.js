// battleCombatFrayMotif.js: Fraymotif execution: damage, status and stat effects for each Fraymotif.
import { WEAPON_DATABASE } from './battleCombatData.js';
import { getFraymotifAbilities, pooledCharge, spendPooledCharge } from './battleFraymotifData.js';
import { addTimedStage, refreshTimedStage, statLabel } from './battleCombatShared.js';
import { battlerName, characterDisplayName } from './battleNames.js';

export class FraymotifExecutor {
  constructor(combatSystem) {
    this.combat = combatSystem;
  }

  // `allies`: the battlers in the strife (the combat system's allies). A joint fraymotif's living partners among them
  // lend their charge: the cost comes out of the caster's charge first, then theirs.
  executeFraymotif(fraymotifId, attacker, defender, allies = []) {
    const abilities = getFraymotifAbilities(attacker.id);
    const fraymotif = abilities.find(f => f.id === fraymotifId);

    if (!fraymotif) {
      console.error(`Fraymotif ${fraymotifId} not found for ${battlerName(attacker)}`);
      return { success: false };
    }

    // The later casts of a locked-in Discordant Crescendo are free.
    const lockedIn = !!attacker.statusEffects?.crescendoLocked && fraymotif.effect?.type === 'crescendo';
    if (!lockedIn && pooledCharge(fraymotif, attacker.fraymotifCharge, allies) < fraymotif.cost) {
      return { success: false, message: 'Not enough charge!' };
    }

    const paid = lockedIn ? [] : spendPooledCharge(fraymotif, attacker, allies);

    this.combat.addLog(`${battlerName(attacker)} used ${fraymotif.name}!`);
    for (const { id, paid: amount } of paid) {
      if (id !== attacker.id) this.combat.addLog(`${characterDisplayName(id)} added ${amount} charge!`);
    }

    const result = this.executeEffect(fraymotif, attacker, defender);

    return { success: true, result };
  }

  executeEffect(fraymotif, attacker, defender) {
    const { category, power, effect } = fraymotif;

    switch (category) {
      case 'physical':
      case 'special':
        return this.executeDamageMove(fraymotif, attacker, defender);
      case 'status':
        return this.executeStatusMove(fraymotif, attacker, defender);
      default:
        return {};
    }
  }

  executeDamageMove(fraymotif, attacker, defender) {
    const { power, effect, category } = fraymotif;
    let totalDamage = 0;
    let hits = 1;
    const hitResults = [];

    const basePower = this.calculatePower(power, attacker, defender);
    
    if (effect.type === 'multiHit' || effect.type === 'multiHitDefensive') {
      hits = this.calculateHits(effect, attacker, defender);
    }

    // alwaysHits is a flag (Resonant Rise) or the whole effect (Solar Sforzando).
    const alwaysHits = !!effect.alwaysHits || effect.type === 'alwaysHits';

    const move = {
      power: basePower,
      type: category === 'physical' ? 'physical' : 'special',
      accuracy: 100,
      priority: effect.priority || 0
    };

    if (effect.type === 'priorityBoost') {
      move.priority += effect.bonus;
    }

    for (let i = 0; i < hits; i++) {
      let hitPower = basePower;

      if (effect.type === 'crescendo' && effect.powerMultipliers) {
        const turnIndex = attacker.crescendoTurn || 0;
        hitPower = basePower * effect.powerMultipliers[turnIndex];
      }

      const moveForHit = { ...move, power: hitPower };
      
      // Fraymotifs are not weapon strikes, so Light Destroyer's halved accuracy does not apply to them.
      const landed = alwaysHits || this.combat.checkAccuracy(attacker, defender, 100, { ignoreAbility: true });

      let hitDamage = 0;
      let hitCrit = false;
      if (landed) {
        const isCrit = effect.guaranteedCrit || this.combat.checkCritical(attacker, defender);
        let damage = this.calculateDamageWithModifiers(attacker, defender, moveForHit, isCrit, effect);
        damage = this.combat.bossCap(defender, damage);

        hitDamage = damage;
        hitCrit = !!isCrit;
        totalDamage += damage;
        defender.hp = Math.max(0, defender.hp - damage);

        if (effect.type === 'lifeSteal') {
          const healAmount = Math.floor(damage * effect.percent);
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + healAmount);
          this.combat.addLog(`${battlerName(attacker)} recovered ${healAmount} HP!`);
        }
      }
      // One entry per strike, so the battle animation can land (or whiff) each hit on its own.
      hitResults.push({ hit: landed, damage: hitDamage, crit: hitCrit });
    }

    if (totalDamage > 0) {
      this.combat.addLog(`Dealt ${totalDamage} damage!`);
    }

    // crescendoStage: which stage of the lock-in this cast was (read before applySecondaryEffects resets it); the animation plays that stage.
    const stage = effect.type === 'crescendo' ? Math.min(2, attacker.crescendoTurn || 0) : undefined;
    this.applySecondaryEffects(effect, attacker, defender);

    return { damage: totalDamage, hits, hitResults, crescendoStage: stage };
  }

  executeStatusMove(fraymotif, attacker, defender) {
    const { effect } = fraymotif;

    switch (effect.type) {
      case 'statBoost':
        this.applyStatChanges(effect.target === 'self' ? attacker : defender, effect.stats, effect.duration);
        break;
      
      case 'statLower':
        this.applyStatChanges(effect.target === 'enemy' ? defender : attacker, effect.stats, effect.duration);
        break;

      case 'dualStatChange':
        this.applyStatChanges(defender, effect.enemyStats, effect.duration);
        this.applyStatChanges(attacker, effect.selfStats, effect.duration);
        break;

      case 'hpEqualize':
        const totalHP = attacker.hp + defender.hp;
        const equalizedHP = Math.floor(totalHP / 2);
        attacker.hp = Math.min(attacker.maxHp, equalizedHP);
        defender.hp = Math.min(defender.maxHp, equalizedHP);
        this.combat.addLog(`HP was equalized! Both now at ${equalizedHP} HP.`);
        break;

      case 'heal':
        const healAmount = Math.floor(attacker.maxHp * effect.percent);
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + healAmount);
        this.combat.addLog(`${battlerName(attacker)} recovered ${healAmount} HP!`);
        break;

      case 'defenseDouble':
        attacker.statusEffects.defenseDouble = {
          multiplier: 2,
          turnsRemaining: effect.duration
        };
        this.combat.addLog(`${battlerName(attacker)}'s defenses doubled!`);
        break;

      case 'regeneration':
        attacker.statusEffects.regeneration = {
          healPerTurn: effect.healPerTurn,
          turnsRemaining: effect.duration,
          statProtection: effect.statProtection
        };
        this.combat.addLog(`${battlerName(attacker)} will regenerate HP each turn!`);
        break;

      case 'statSwap':
        if (effect.swapDefenseStats) {
          [attacker.defense, attacker.specialDefense, defender.defense, defender.specialDefense] = 
          [defender.defense, defender.specialDefense, attacker.defense, attacker.specialDefense];
          this.combat.addLog('Defense stats were swapped!');
        } else if (effect.swapAttackStats) {
          [attacker.attack, attacker.specialAttack, defender.attack, defender.specialAttack] = 
          [defender.attack, defender.specialAttack, attacker.attack, attacker.specialAttack];
          this.combat.addLog('Attack stats were swapped!');
        }
        break;

      case 'complexStatChange':
        if (effect.targetSelection) {
          this.applyStatChanges(attacker, effect.positiveStats, effect.duration);
          this.applyStatChanges(defender, effect.negativeStats, effect.duration);
        }
        break;

      case 'residualDamage':
        defender.statusEffects.residualDamage = {
          damagePerTurn: effect.damagePerTurn,
          turnsRemaining: effect.duration
        };
        this.combat.addLog(`${battlerName(defender)} will take residual damage each turn!`);
        break;

      case 'accuracyLowerAndFlinch':
        this.applyStatChanges(defender, { accuracy: effect.accuracy }, effect.duration);
        defender.flinched = true;
        this.combat.addLog(`${battlerName(defender)} flinched!`);
        break;

      case 'temporaryAccuracyCrit':
        attacker.stages.accuracy += effect.accuracyBoost;
        attacker.nextAttackCrit = true;
        this.combat.addLog(`${battlerName(attacker)}'s accuracy rose sharply!`);
        break;

      default:
        console.warn(`Unknown status effect type: ${effect.type}`);
    }

    return { statusApplied: true };
  }

  calculatePower(powerDef, attacker, defender) {
    if (!powerDef) return 0;

    switch (powerDef.type) {
      case 'weapon':
        const weapon = WEAPON_DATABASE[attacker.weapon];
        return Math.floor((weapon?.power || 50) * powerDef.multiplier);

      case 'fixed':
        return powerDef.amount;

      case 'animalCompanion':
        // The companion's own power (animalCompanion in WEAPON_DATABASE), not the wielded weapon's.
        return Math.floor(WEAPON_DATABASE.animalCompanion.power * powerDef.multiplier);

      case 'damageScaling':
        const missingHP = attacker.maxHp - attacker.hp;
        return Math.floor(missingHP * powerDef.multiplier);

      default:
        return 100;
    }
  }

  calculateHits(effect, attacker, defender) {
    if (effect.hits) {
      return effect.hits;
    }

    if (effect.hitsBasedOnHP) {
      const hpPercent = attacker.hp / attacker.maxHp;
      for (const threshold of effect.hpThresholds) {
        if (hpPercent <= threshold.maxHP) {
          let hits = threshold.hits;
          const weapon = WEAPON_DATABASE[attacker.weapon];
          if (weapon?.ability === 'doubleHit' && effect.doubleHitBonus) {
            hits += effect.doubleHitBonus;
          }
          return hits;
        }
      }
      return 2;
    }

    if (effect.hitsBasedOnEnemyDebuffs) {
      let debuffCount = 0;
      for (const stat in defender.stages) {
        if (defender.stages[stat] < 0) {
          debuffCount += Math.abs(defender.stages[stat]);
        }
      }
      return Math.min(5, effect.baseHits + debuffCount);
    }

    return 1;
  }

  calculateDamageWithModifiers(attacker, defender, move, isCritical, effect) {
    let damage = this.combat.calculateDamage(attacker, defender, move, isCritical);

    if (effect.type === 'damageBasedOnMissingHP') {
      const missingHP = attacker.maxHp - attacker.hp;
      damage = Math.max(1, Math.floor(missingHP * 1.25));
    }

    if (effect.type === 'damageScaledByMissingHP') {
      // More missing HP, more damage: the share of damage is the share of HP Chloe has lost (10% at least).
      const missingPercent = 1 - attacker.hp / attacker.maxHp;
      const damageMultiplier = Math.max(effect.minPercent || 0.1, missingPercent);
      damage = Math.floor(damage * damageMultiplier);
    }

    if (effect.type === 'doubleStages') {
      const originalAttackStage = attacker.stages.attack || 0;
      const originalSpAttackStage = attacker.stages.specialAttack || 0;
      const originalDefenseStage = defender.stages.defense || 0;
      const originalSpDefenseStage = defender.stages.specialDefense || 0;

      attacker.stages.attack *= 2;
      attacker.stages.specialAttack *= 2;
      defender.stages.defense *= 2;
      defender.stages.specialDefense *= 2;

      damage = this.combat.calculateDamage(attacker, defender, move, isCritical);

      attacker.stages.attack = originalAttackStage;
      attacker.stages.specialAttack = originalSpAttackStage;
      defender.stages.defense = originalDefenseStage;
      defender.stages.specialDefense = originalSpDefenseStage;
    }

    if (effect.type === 'alternateStatCalculation' && effect.useDefenseForAttack) {
      const level = attacker.level || 50;
      const attack = effect.special ? attacker.specialDefense : attacker.defense;
      const defense = effect.special ? defender.specialDefense : defender.defense;
      damage = Math.floor(((level * 2 / 5) + 2) * move.power * (attack / defense) / 50);
      damage = Math.floor(damage * 1.5) + 2;
    }

    if (effect.type === 'multiHitDefensive' && effect.useDefenseForAttack) {
      const level = attacker.level || 50;
      const attack = attacker.defense;
      const defense = defender.defense;
      damage = Math.floor(((level * 2 / 5) + 2) * move.power * (attack / defense) / 50);
      damage = Math.floor(damage * 1.5) + 2;
    }

    return damage;
  }

  applySecondaryEffects(effect, attacker, defender) {
    if (effect.type === 'disableAnimalCompanion') {
      attacker.statusEffects.animalCompanionDisabled = {
        turnsRemaining: effect.duration
      };
      this.combat.addLog(`${battlerName(attacker)}'s animal companion is exhausted!`);
    }

    // Discordant Crescendo: casts 1x, then locks the user into repeating it (free) at 2x and 4x on the next two turns.
    if (effect.type === 'crescendo') {
      const last = effect.powerMultipliers.length - 1;
      const turn = attacker.crescendoTurn || 0;
      if (turn >= last) {
        delete attacker.statusEffects.crescendoLocked;
        attacker.crescendoTurn = 0;
      } else if (effect.locked) {
        attacker.crescendoTurn = turn + 1;
        attacker.statusEffects.crescendoLocked = { turnsRemaining: last - turn };
        this.combat.addLog(`${battlerName(attacker)} is locked into the crescendo!`);
      }
    }

    // Nicholas's damaging Fraymotifs carry a rider that only the status path used to apply (Blinding Bolero, Lucid Lament).
    if (effect.type === 'accuracyLowerAndFlinch') {
      this.applyStatChanges(defender, { accuracy: effect.accuracy }, effect.duration);
      defender.flinched = true;
      this.combat.addLog(`${battlerName(defender)} flinched!`);
    }
    if (effect.type === 'temporaryAccuracyCrit') {
      this.applyStatChanges(attacker, { accuracy: effect.accuracyBoost }, 4);
    }

    // Damage moves can leave a residual (Opal's Vortex Valse): the end-of-turn tick reads this status.
    if (effect.type === 'residualDamage') {
      defender.statusEffects.residualDamage = {
        damagePerTurn: effect.damagePerTurn,
        turnsRemaining: effect.duration
      };
      this.combat.addLog(`${battlerName(defender)} will take residual damage each turn!`);
    }

    if (effect.disableWeaponAbilities) {
      attacker.statusEffects.weaponAbilitiesDisabled = {
        turnsRemaining: 3
      };
      this.combat.addLog('Weapon abilities disabled!');
    }

    if (effect.type && effect.stats) {
      this.applyStatChanges(effect.target === 'enemy' ? defender : attacker, effect.stats, effect.duration);
    }
  }

  applyStatChanges(target, stats, duration) {
    let changedEnemy = false;
    for (const stat in stats) {
      const change = stats[stat];
      const before = target.stages[stat] || 0;
      target.stages[stat] = Math.max(-6, Math.min(6, before + change));
      // Only the stages that really changed are given back when the timer runs out.
      const net = target.stages[stat] - before;
      if (net === 0) {
        // Already at +6 / -6: no change, but its timer starts over.
        if (change) {
          refreshTimedStage(target, stat, change, duration);
          this.combat.addLog(`${battlerName(target)}'s ${statLabel(stat)} won't go any ${change > 0 ? 'higher' : 'lower'}!`);
        }
        continue;
      }

      addTimedStage(target, stat, net, duration);

      const direction = net > 0 ? 'rose' : 'fell';
      this.combat.addLog(`${battlerName(target)}'s ${statLabel(stat)} ${direction} by ${Math.abs(net)}!`);
      if (target === this.combat.enemy) changedEnemy = true;
    }

    // Alexis's Opportunist also reacts to Fraymotifs that raise or lower the enemy's stats.
    if (changedEnemy) this.combat.opportunistGain().forEach(msg => this.combat.addLog(msg));
  }
}

export function createFraymotifExecutor(combatSystem) {
  return new FraymotifExecutor(combatSystem);
}
