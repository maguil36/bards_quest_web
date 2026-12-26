// battleBossJack.js: Jack Noir's fight (docs/game-switch-battle-enemies.md, "Jack Noir"): the speed bonus of phase 1, the counter
// stances of phase 2 (Occam's Razor and the Double-Edged Sword, against the player's last actions), and the capped stat drops
// of Bait and Switchblade. Also the damage scale every boss hit goes through (the Revolver's mark bonus, DD). Methods are mixed
// into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

import { battlerName } from './battleNames.js';
import { MARKED_SCALE } from './battleBossDD.js';

// Strife options that deal damage (for the counter's read of the player's action; fraymotifs and damaging moves count too).
const DAMAGE_STRIFE = ['aggrieve', 'assault', 'assail', 'ambush', 'annihilate', 'abuse', 'accost', 'antagonize', 'afflict'];
const CUT_BACK = 0.45;       // Occam's Razor: the parry's cut-back, times the damage the hit would have done
const SWORD_POWER = 30;      // Double-Edged Sword: the strike that answers a non-damage action

export const jackMethods = {
  // Scale on a hit's damage: a boss's phase speed bonus (Jack faster than the defender; the line once per fight), a phase's
  // damageBoost (the Dignitary's phase 3), and every enemy's hit on the focused party member (MARKED_SCALE, battleBossDD.js).
  bossDamageScale(attacker, defender, move, results) {
    let scale = 1;
    if (this.isBossBattler(attacker)) {
      const flags = this.bossPhaseDef(attacker).flags;
      if (flags.speedBonus && this.getEffectiveSpeed(attacker) > this.getEffectiveSpeed(defender)) {
        scale *= flags.speedBonus;
        if (!attacker.tooFastSaid && results) {
          attacker.tooFastSaid = true;
          results.messages.push(`${battlerName(attacker)} is too fast!`);
        }
      }
      // A phase's damageBoost (the Dignitary's phase 3: all his attacks x1.5, battleBossDD.js DD_PHASE3_SCALE).
      if (flags.damageBoost) scale *= flags.damageBoost;
    }
    if ((defender.marked || defender === this.focus) && this.enemies.includes(attacker)) scale *= MARKED_SCALE;
    return scale;
  },

  // A stat drop rider of a boss item (Bait and Switchblade, Rapier Wit). `cap` limits the total drop of that stat from the
  // boss's hits to `cap` stages while the timers run (the merged stage modifier; other drops of the stat count too).
  bossLower(attacker, target, rider, results) {
    let stages = rider.stages;
    if (rider.cap) {
      const mods = (target.stageModifiers || []).filter(m => m.stat === rider.stat);
      const dropped = Math.max(0, -mods.reduce((sum, m) => sum + m.stages, 0));
      const room = rider.cap - dropped;
      if (room <= 0) return;
      stages = Math.max(stages, -room);
    }
    results.messages.push(...this.changeStats(target, { [rider.stat]: stages }, null, rider.turns));
  },

  // What kind of player action this is for Jack's read: 'damage' (a move with power, a fraymotif, a damaging strife option) or 'other'.
  actionKind(action) {
    if (!action) return 'other';
    if (action.type === 'fraymotif') return 'damage';
    if (action.type === 'move') return action.move && action.move.power > 0 ? 'damage' : 'other';
    return DAMAGE_STRIFE.includes(action.type) ? 'damage' : 'other';
  },

  // The damage the player's action would have done to Jack (for the parry's cut-back). A strife option uses the weapon's power.
  estimateHit(action, boss) {
    if (action.type === 'move' && action.move) return this.calculateDamage(this.player, boss, action.move, false);
    const weapon = this.getWeapon(this.player);
    return this.calculateDamage(this.player, boss, { type: 'physical', power: (weapon && weapon.power) || 60, accuracy: null }, false);
  },

  // Jack's stance against the player's action (1 vs 1, before the action runs). Right guesses stop the action: Razor parries a
  // damage action and cuts back; the Sword cuts off a non-damage action and strikes. A wrong guess lets the action run, and
  // a damage action then is a guaranteed critical (Jack is open). Returns { stopped, messages } or null (no stance).
  resolveStance(action, boss) {
    const stance = boss.stance;
    if (!stance) return null;
    const kind = this.actionKind(action);
    if (stance === 'razor' && kind === 'damage') {
      const shield = { messages: [] };
      const cut = this.bloodborneBlock(this.player, Math.max(1, Math.round(this.estimateHit(action, boss) * CUT_BACK)), shield);
      this.player.hp = Math.max(0, this.player.hp - cut);
      return { stopped: true, messages: ['Jack Noir parries!', ...shield.messages, `Jack Noir cuts back for ${cut} damage!`] };
    }
    if (stance === 'sword' && kind === 'other') {
      const dmg = Math.max(1, this.calculateDamage(boss, this.player, { type: 'physical', power: SWORD_POWER, accuracy: null }, false));
      const shield = { messages: [] };
      const hit = this.bloodborneBlock(this.player, dmg, shield);
      this.player.hp = Math.max(0, this.player.hp - hit);
      return { stopped: true, messages: [`${battlerName(this.player)}'s move is cut off!`, ...shield.messages, `Jack Noir strikes for ${hit} damage!`] };
    }
    // A wrong guess: the action goes on; against a damage action Jack is open (the next hit is a critical).
    if (kind !== 'damage') return null;
    boss.openForCrit = true;
    return { stopped: false, messages: ['Jack Noir is wide open!'] };
  },

  // Records the kind of a player action in Jack's history (the last three are his read).
  noteStanceRead(action, boss) {
    boss.playerHistory = [...(boss.playerHistory || []), this.actionKind(action)].slice(-3);
  }
};
