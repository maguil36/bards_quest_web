import { battlerName } from './battleNames.js';
// battleCombatWindUp.js: the ball and chain's wind-up, the ability of every ballandchainkind weapon (ability 'windUp': Tyson's
// Ball and Chain, the Inferior Ball and Chain Alexis can steal). A turn its wielder spends neither attacking nor changing
// stats winds the chain up, and every hit the wielder lands on the NEXT turn deals WIND_UP_MULTIPLIER (x3) damage.
// Of the current move sets that is Tyson's ABSTAIN and Alexis's AVENGE (WIND_UP_OPTION_IDS); the others attack, change
// stats, open a menu or leave the fight. With the ball and chain AVENGE always blocks its 50 damage and does not counter.
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.
//
// statusEffects.windUp = { phase }:
//   'winding'  the turn it was wound (no bonus yet, so AVENGE's block turn is not tripled)
//   'ready'    the next turn: calculateDamage and calculateWeaponDamage multiply this battler's damage by 3
// handleEndOfTurn moves 'winding' to 'ready' and drops a 'ready' one, used or not. Winding again on the ready turn keeps it
// ready for one more turn; it never stacks past x3.

export const WIND_UP_MULTIPLIER = 3;
export const WIND_UP_OPTION_IDS = ['abstain', 'avenge'];

export const windUpMethods = {
  hasWindUpWeapon(battler) {
    return this.getWeapon(battler)?.ability === 'windUp';
  },

  // After a strife option was used (executeStrifeOption): winds the chain if this turn qualifies.
  noteWindUp(optionId, results) {
    if (!results.success || results.blockFailed || !WIND_UP_OPTION_IDS.includes(optionId)) return;
    if (!this.hasWindUpWeapon(this.player)) return;
    this.player.statusEffects.windUp = { phase: 'winding' };
    results.windUp = true;
    const weapon = this.getWeapon(this.player);
    results.messages.push(`${battlerName(this.player)} winds up the ${weapon.name}: next turn's damage is tripled!`);
  },

  // The multiplier on a hit from `attacker` to `defender` (a confused self-hit is never tripled).
  windUpMultiplier(attacker, defender) {
    if (!attacker || attacker === defender) return 1;
    return attacker.statusEffects?.windUp?.phase === 'ready' ? WIND_UP_MULTIPLIER : 1;
  },

  // End of the battler's turn (handleEndOfTurn).
  tickWindUp(battler) {
    const windUp = battler.statusEffects && battler.statusEffects.windUp;
    if (!windUp) return;
    if (windUp.phase === 'winding') windUp.phase = 'ready';
    else delete battler.statusEffects.windUp;
  }
};
