// battleCombatEnemyItems.js: the effects of enemy items (battleEnemyItems.js) and the shared rules they use: the Shield
// (damage and squad redirects), riders (flinch, bleed), party-wide effects (Smoke Grenade, Poison Gas), damage over time
// (residualDamage, bleed, poison) and the item bookkeeping that the AI reads. Methods are mixed into PokemonCombatSystem.prototype
// by battleCombat.js; `this` is the combat system.

import { battlerName } from './battleNames.js';
import { isBoss } from './battleBossData.js';
import { playFlinch, fxElsOf } from './battleEnemyFx.js';

// Damage over time, ticked at the end of each turn for the battler it sits on (both sides). residualDamage is the fraymotif
// status (Opal's Vortex Valse); bleed and poison come from enemy items.
const DAMAGE_OVER_TIME = [
  { key: 'residualDamage', hit: (name, dmg) => `${name} took ${dmg} residual damage!`, end: () => 'Residual damage wore off!' },
  { key: 'bleed', hit: (name, dmg) => `${name} bled for ${dmg} damage!`, end: (name) => `${name} stopped bleeding!` },
  { key: 'poison', hit: (name, dmg) => `${name} took ${dmg} poison damage!`, end: (name) => `${name} is no longer poisoned!` }
];

export const enemyItemMethods = {
  // Gives an enemy battler a `group` function (not enumerable, so it is never copied or saved): the live party and enemy
  // side, which the item AI reads. Called for every enemy the fight starts with and every squad member added to it.
  attachEnemyGroup(enemy) {
    Object.defineProperty(enemy, 'group', {
      value: () => ({ allies: this.allies, enemies: this.enemies, round: this.squadRound || 0, ladyRound: !!this.ladyRound, dutyGuard: this.dutyGuard || null }),
      enumerable: false,
      configurable: true,
      writable: true
    });
    // A boss starts in phase 1 (battleCombatBoss.js); every enemy the fight starts with and every squad member comes through here.
    if (isBoss(enemy.id)) this.initBoss(enemy);
  },

  // The Shield's damage multiplier on a hit landing on `defender` (1 when it has none).
  shieldMultiplier(defender) {
    const shield = defender && defender.statusEffects && defender.statusEffects.shield;
    return shield ? 1 - shield.reduction : 1;
  },

  // The damage multiplier of ABJURE on a hit landing on `defender` (1 when it is not up). ABJURE cuts damage by its reduction.
  abjureMultiplier(defender) {
    const abjure = defender && defender.statusEffects && defender.statusEffects.abjure;
    return abjure ? 1 - abjure.reduction : 1;
  },

  // Everything that scales the damage a defender takes from a hit: its Shield and ABJURE.
  incomingDamageMultiplier(defender) {
    return this.shieldMultiplier(defender) * this.abjureMultiplier(defender);
  },

  // Case Closed (breaksBlock): the target's block is broken before the hit, so it lands in full. Takes down ABJURE, AVENGE and
  // a Shield (its own turn's block is spent). Returns the log lines.
  breakBlocks(defender) {
    const lines = [];
    const broken = [];
    for (const key of ['abjure', 'avenge', 'shield']) {
      if (defender.statusEffects[key]) {
        delete defender.statusEffects[key];
        broken.push(key === 'abjure' ? 'ABJURE' : key === 'avenge' ? 'AVENGE' : 'Shield');
      }
    }
    if (broken.length) lines.push(`${battlerName(defender)}'s ${broken.join(' and ')} was broken!`);
    return lines;
  },

  // Squad only: a hit aimed at another enemy is redirected onto a living enemy that holds a Shield (null when none).
  // In a boss fight only the hits aimed at the boss are redirected (the guards shield him, battleEnemyAI.js guardTakesShield).
  shieldRedirect(target) {
    if (!this.isSquad) return null;
    const bossFight = this.enemies.some(e => this.isBossBattler(e) && e.hp > 0);
    if (bossFight && !this.isBossBattler(target)) return null;
    return this.livingEnemies().find(e => e !== target && e.statusEffects.shield) || null;
  },

  // The party members a party-wide effect reaches: every living ally (in a 1 vs 1 that is the player).
  partyMembers() {
    return this.livingAllies();
  },

  // Riders: extra effects of a damage hit that landed. Each rider rolls its own chance. Lines go into results.messages.
  applyItemRiders(attacker, defender, move, results) {
    if (!move.riders || defender.hp <= 0) return;
    for (const rider of move.riders) {
      if (Math.random() >= rider.chance) continue;
      if (rider.type === 'flinch') {
        defender.flinched = true;
        results.messages.push(`${battlerName(defender)} flinched!`);
        try { playFlinch(fxElsOf(this, defender)[0]); } catch (err) { /* an effect never breaks the battle */ }
      } else if (rider.type === 'resetPositive') {
        this.resetPositiveStages(defender, results);
      } else if (rider.type === 'lower') {
        this.bossLower(attacker, defender, rider, results);
      } else if (rider.type === 'bleed') {
        defender.statusEffects.bleed = { damagePerTurn: rider.percent / 100, turnsRemaining: rider.turns };
        results.messages.push(`${battlerName(defender)} is bleeding!`);
      }
    }
  },

  // The status effects that only items use (called from handleStatusMove for any effect type it does not know). Returns true
  // when the effect was handled.
  handleItemStatus(attacker, defender, move, results) {
    const effect = move.effect;
    switch (effect.type) {
      case 'shield': {
        // A boss fight's Shield lasts one round: the guards take turns (battleEnemyAI.js guardTakesShield).
        const bossFight = this.enemies.some(e => this.isBossBattler(e) && e.hp > 0);
        attacker.statusEffects.shield = { turnsLeft: bossFight ? 1 : effect.turns, reduction: effect.reduction };
        results.messages.push(`${battlerName(attacker)}'s Shield is up!`);
        return true;
      }

      case 'aim':
        // The next damaging move cannot miss (executeMoveCore) and is a critical hit (checkCritical reads nextAttackCrit).
        attacker.nextAttackCrit = true;
        attacker.statusEffects.aim = {};
        results.messages.push(`${battlerName(attacker)} takes aim!`);
        return true;

      case 'partyStatChange':
        results.messages.push('Smoke fills the air!');
        for (const member of this.partyMembers()) {
          results.messages.push(...this.changeStats(member, effect.stats, null, effect.turns));
          member.statusEffects.smoke = { turnsLeft: effect.turns };
        }
        return true;

      // Gaslighter: every party member is confused for effect.turns of its own turns (battleCombatConfusion.js).
      case 'confuseParty':
        results.messages.push('A gaslighting mist settles over the party!');
        for (const member of this.partyMembers()) {
          if (Math.random() >= effect.chance) continue;
          results.messages.push(...this.applyConfusion(member, effect.turns));
        }
        return true;

      case 'poisonParty':
        for (const member of this.partyMembers()) {
          member.statusEffects.poison = { damagePerTurn: effect.percent / 100, turnsRemaining: effect.turns };
          results.messages.push(`${battlerName(member)} was poisoned!`);
        }
        return true;

      default:
        return false;
    }
  },

  // Bookkeeping for the item AI: how often each item was used, how many items in all, and the last one.
  noteItemUse(attacker, move) {
    attacker.itemUses = attacker.itemUses || {};
    attacker.itemUses[move.itemId] = (attacker.itemUses[move.itemId] || 0) + 1;
    attacker.itemTotal = (attacker.itemTotal || 0) + 1;
    attacker.lastItem = move.itemId;
  },

  // End-of-turn tick of the damage-over-time statuses on one battler. Appends its lines to `messages`.
  tickDamageOverTime(battler, messages) {
    if (!battler) return;
    const name = battlerName(battler);
    for (const dot of DAMAGE_OVER_TIME) {
      const status = battler.statusEffects[dot.key];
      if (!status) continue;
      const damage = this.bossCap(battler, Math.floor(battler.maxHp * status.damagePerTurn), true);
      battler.hp = Math.max(0, battler.hp - damage);
      messages.push(dot.hit(name, damage));
      status.turnsRemaining--;
      if (status.turnsRemaining <= 0) {
        delete battler.statusEffects[dot.key];
        messages.push(dot.end(name));
      }
    }
  },

  // End-of-turn tick of the Shield (2 rounds) and the smoke from a Smoke Grenade (3 turns).
  tickItemStatuses(battler, messages) {
    if (!battler || !battler.statusEffects) return;
    const name = battlerName(battler);
    const shield = battler.statusEffects.shield;
    if (shield && --shield.turnsLeft <= 0) {
      delete battler.statusEffects.shield;
      messages.push(`${name}'s Shield wore off!`);
    }
    const smoke = battler.statusEffects.smoke;
    if (smoke && --smoke.turnsLeft <= 0) {
      delete battler.statusEffects.smoke;
      messages.push(`The smoke cleared around ${name}!`);
    }
  }
};
