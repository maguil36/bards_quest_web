import { battlerName } from './battleNames.js';
// battleCombatConfusion.js: confusion and Alexis's ANTAGONIZE, in the style of the modern Pokemon games.
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.
//
// A confused battler is confused for CONFUSION_TURNS of its own turns. Each turn it acts while confused, there is a
// CONFUSION_SELF_HIT_CHANCE chance that it hurts itself instead of acting: a typeless 40-power physical hit using its own
// ATK against its own DEF (stages count, no critical hit, no accuracy roll). After the last confused turn it snaps out.
// The status is statusEffects.confusion = { turnsLeft }, which the battle badges show with its turns left.

export const CONFUSION_TURNS = 3;
export const CONFUSION_SELF_HIT_CHANCE = 0.25;
export const CONFUSION_SELF_HIT_POWER = 40;

const nameOf = (battler) => battlerName(battler);

export const confusionMethods = {
  // ANTAGONIZE: the enemy becomes confused and gains +1 ATK (4 turns, like any stat move). Alexis's Opportunist then gives
  // her +1 ATK too, because the enemy's stat changed (changeStats -> opportunistGain).
  strifeAntagonize() {
    const results = { success: true, messages: [], damage: 0 };
    results.messages.push(`${battlerName(this.player)} used ANTAGONIZE!`);

    results.messages.push(...this.applyConfusion(this.enemy));
    results.messages.push(...this.changeStats(this.enemy, { attack: 1 }));

    results.statChanges = { attack: 1 };
    results.statTarget = 'enemy';
    results.confusion = true;
    return results;
  },

  // Makes `target` confused. Returns log lines. A target that is already confused keeps its remaining turns.
  applyConfusion(target, turns = CONFUSION_TURNS) {
    if (target.statusEffects.confusion) return [`${nameOf(target)} is already confused!`];
    target.statusEffects.confusion = { turnsLeft: turns };
    return [`${nameOf(target)} became confused!`];
  },

  // Called when a confused battler is about to act. Returns null when it is not confused, else
  // { messages, selfHit, damage, after } where `after` is the snap-out line (shown after the action, or already in
  // `messages` when the battler hurt itself).
  rollConfusion(battler) {
    const status = battler.statusEffects && battler.statusEffects.confusion;
    if (!status) return null;

    const name = nameOf(battler);
    const out = { messages: [`${name} is confused!`], selfHit: false, damage: 0, after: [] };
    status.turnsLeft--;

    if (Math.random() < CONFUSION_SELF_HIT_CHANCE) {
      out.selfHit = true;
      out.damage = this.calculateDamage(battler, battler, { power: CONFUSION_SELF_HIT_POWER, type: 'physical' }, false);
      battler.hp = Math.max(0, battler.hp - this.bossCap(battler, out.damage));
      out.messages.push(`${name} hurt itself in its confusion!`);
    }

    if (status.turnsLeft <= 0) {
      delete battler.statusEffects.confusion;
      const line = `${name} snapped out of confusion!`;
      (out.selfHit ? out.messages : out.after).push(line);
    }
    return out;
  }
};
