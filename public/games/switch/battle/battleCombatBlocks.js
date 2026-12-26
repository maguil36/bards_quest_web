import { battlerName } from './battleNames.js';
// battleCombatBlocks.js: the block moves, Isabela's ABJURE and Alexis's AVENGE, and the consecutive-use rule they share.
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.
//
// A block is up for the turn it is used (handleEndOfTurn takes it down). Priority 3 (battleTurnOrder.js) puts it before the
// enemy's attack.
//   ABJURE: every attack on the user this turn deals only 1 - ABJURE_REDUCTION (25%) of its damage (in a squad battle, each enemy's). It does
//           not stop an attack; Case Closed breaks it.
//   AVENGE: up to AVENGE_BLOCK_MAX damage of the enemy's attack is absorbed; if the user is faster than the enemy, it
//           then counters with a 0.5x weapon-power attack (AVENGE_COUNTER_MULTIPLIER).
//           With a ball and chain (ability 'windUp') AVENGE is a plain guard: it always blocks its 50 (the consecutive-use
//           rule does not apply), does not counter, and winds the chain up for x3 damage next turn (battleCombatWindUp.js).
// Consecutive use (any block move, tracked in this.blockStreak): the 1st use works, the 2nd fails 75% of the time, the 3rd
// and later always fail. Using any other action resets the count (resetBlockStreak).

export const ABJURE_REDUCTION = 0.75; // the blocker takes only 25% of each hit
export const AVENGE_BLOCK_MAX = 50;
export const AVENGE_COUNTER_MULTIPLIER = 0.5;
export const BLOCK_SECOND_USE_FAIL_CHANCE = 0.75;

export const blockMethods = {
  resetBlockStreak() {
    this.blockStreak = 0;
  },

  // Counts this use as the next block in a row and says whether it works.
  attemptBlock() {
    this.blockStreak = (this.blockStreak || 0) + 1;
    if (this.blockStreak === 1) return true;
    if (this.blockStreak === 2) return Math.random() >= BLOCK_SECOND_USE_FAIL_CHANCE;
    return false;
  },

  strifeAbjure() {
    const results = { success: true, messages: [], damage: 0, block: 'abjure' };
    results.messages.push(`${battlerName(this.player)} used ABJURE!`);

    if (!this.attemptBlock()) {
      results.blockFailed = true;
      results.messages.push('But ABJURE failed!');
      return results;
    }

    this.player.statusEffects.abjure = { reduction: ABJURE_REDUCTION };
    results.messages.push(`${battlerName(this.player)} is preparing to block this turn! Incoming attacks deal only ${Math.round((1 - ABJURE_REDUCTION) * 100)}% damage.`);
    return results;
  },

  strifeAvenge() {
    const results = { success: true, messages: [], damage: 0, block: 'avenge' };

    if (!this.getWeapon(this.player)) {
      results.success = false;
      results.messages.push('No weapon equipped!');
      return results;
    }

    results.messages.push(`${battlerName(this.player)} used AVENGE!`);

    if (this.hasWindUpWeapon(this.player)) {
      this.resetBlockStreak();
      this.player.statusEffects.avenge = { remaining: AVENGE_BLOCK_MAX, countered: false, noCounter: true };
      results.messages.push(`${battlerName(this.player)} braces behind the ${this.getWeapon(this.player).name}!`);
      return results;
    }

    if (!this.attemptBlock()) {
      results.blockFailed = true;
      results.messages.push('But AVENGE failed!');
      return results;
    }

    this.player.statusEffects.avenge = { remaining: AVENGE_BLOCK_MAX, countered: false };
    results.messages.push(`${battlerName(this.player)} braces to take the hit and strike back!`);
    return results;
  },

  // Called by handleDamageMove for each hit on `defender`. Returns the damage that still goes through (AVENGE absorbs up to
  // what is left of its 50); the lines are added to results.messages and results.blocked counts what was absorbed.
  // Bloodborne Ballad's shield (fraymotifs/isabela.js): while the flag is up, an enemy's hit on the battler does 0 damage.
  // Every enemy hit on a party battler goes through this (absorbWithAvenge, the boss sweep / spray / dual wield, bombs, Jack's
  // stance), so a shielded hit logs once and KO checks see 0. The flag is cleared at round end.
  bloodborneBlock(defender, damage, results) {
    if (damage <= 0 || !(defender && defender.statusEffects && defender.statusEffects.bloodborneShield)) return damage;
    if (results && results.messages) results.messages.push(`${battlerName(defender)} is shielded by Isabela's blood!`);
    return 0;
  },

  absorbWithAvenge(defender, damage, results) {
    damage = this.bloodborneBlock(defender, damage, results);
    const block = defender.statusEffects && defender.statusEffects.avenge;
    if (!block || damage <= 0 || block.remaining <= 0) return damage;
    const absorbed = Math.min(block.remaining, damage);
    block.remaining -= absorbed;
    results.blocked = (results.blocked || 0) + absorbed;
    results.messages.push(`${battlerName(defender)}'s AVENGE absorbed ${absorbed} damage!`);
    return damage - absorbed;
  },

  // After an attack on an AVENGE user landed (or was absorbed): if the user is faster than the attacker it hits back once.
  counterAfterAvenge(defender, attacker, results) {
    const block = defender.statusEffects && defender.statusEffects.avenge;
    if (!block || block.countered || block.noCounter || attacker.hp <= 0) return;
    if (this.getEffectiveSpeed(defender) <= this.getEffectiveSpeed(attacker)) return;
    const weapon = this.getWeapon(defender);
    if (!weapon) return;

    block.countered = true;
    const name = battlerName(defender);
    let damage = this.calculateWeaponDamage(defender, attacker, weapon.power, AVENGE_COUNTER_MULTIPLIER, false);
    attacker.hp = Math.max(0, attacker.hp - this.bossCap(attacker, damage));
    const onHit = { messages: [], damage };
    this.applyWeaponOnHit(defender, attacker, weapon, onHit);
    damage = onHit.damage;
    results.counter = { damage };
    results.messages.push(`${name} struck back for ${damage} damage!`, ...onHit.messages);
  }
};
