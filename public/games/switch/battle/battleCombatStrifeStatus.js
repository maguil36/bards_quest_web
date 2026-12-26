// battleCombatStrifeStatus.js: strife actions that change stats, status effects or battle state (AGGRESS to ANTHEM).
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

import { WEAPON_DATABASE } from './battleCombatData.js';
import { POTION_STAGE_MAX, chargeGain } from './battleCombatShared.js';
import { POTIONS } from '../map/mapGrist.js';
import { battlerName } from './battleNames.js';

// Austine's crossbow bolt types (red, blue, green, yellow), in the order the ALTERNATE menu lists them.
const BOLT_TYPES = ['crossbow', 'crossbowBlue', 'crossbowGreen', 'crossbowYellow'];

export const strifeStatusMethods = {
  strifeAggress() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${battlerName(this.player)} used AGGRESS!`);

    const statMessages = this.changeStats(this.player, { attack: 1 });
    results.messages.push(...statMessages);

    const gained = chargeGain(this.player, this.player.attack);
    this.player.fraymotifCharge = Math.min(1000, this.player.fraymotifCharge + gained);
    results.messages.push(`Gained ${gained} fraymotif charge!`);

    results.statChanges = { attack: 1 };
    results.statTarget = 'self';

    return results;
  },

  strifeAccuse() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${battlerName(this.player)} used ACCUSE!`);

    const statMessages = this.changeStats(this.player, { specialAttack: 1 });
    results.messages.push(...statMessages);

    results.statChanges = { specialAttack: 1 };
    results.statTarget = 'self';

    return results;
  },

  strifeAlign() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${battlerName(this.player)} used ALIGN!`);

    const statMessages = this.changeStats(this.player, { accuracy: 1 });
    results.messages.push(...statMessages);

    results.statChanges = { accuracy: 1 };
    results.statTarget = 'self';

    return results;
  },

  strifeAvoid() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${battlerName(this.player)} used AVOID!`);

    const statMessages = this.changeStats(this.player, { evasion: 1 });
    results.messages.push(...statMessages);

    results.statChanges = { evasion: 1 };
    results.statTarget = 'self';

    return results;
  },

  strifeAnalyze() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${battlerName(this.player)} used ANALYZE!`);

    // +2 crit stages for 4 turns (handleEndOfTurn takes them back). Stacks up to the crit stage cap of 3.
    const before = this.player.critStage;
    this.player.critStage = Math.min(3, before + 2);
    const gained = this.player.critStage - before;
    if (gained > 0) {
      const old = this.player.statusEffects.analyze;
      this.player.statusEffects.analyze = { turnsLeft: 4, stages: (old ? old.stages : 0) + gained };
    }
    results.messages.push(`${battlerName(this.player)}'s critical hit ratio rose!`);

    results.statChanges = { critical: 1 };
    results.statTarget = 'self';

    return results;
  },

  strifeApologize() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${battlerName(this.player)} used APOLOGIZE!`);

    const selfMessages = this.changeStats(this.player, { attack: -1 });
    results.messages.push(...selfMessages);

    const enemyMessages = this.changeStats(this.enemy, { attack: -1, specialAttack: -1 });
    results.messages.push(...enemyMessages);

    results.statChanges = { attack: -1 };
    results.statTarget = 'self';
    results.enemyStatChanges = { attack: -1, specialAttack: -1 };

    return results;
  },

  strifeApparate() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${battlerName(this.player)} used APPARATE!`);

    this.player.statusEffects.apparate = true;
    results.messages.push(`${battlerName(this.player)} is preparing to evade!`);

    return results;
  },

  // Chloe's AMELIORATE: every negative stat change on her team is cleared (each living ally in the battle, herself included).
  // A lowered stat goes back up by what its timer took (a potion boost under it stays); nothing else is given. No amulet needed.
  strifeAmeliorate() {
    const results = { success: true, messages: [], damage: 0 };
    results.messages.push(`${battlerName(this.player)} used AMELIORATE!`);

    const team = (this.allies && this.allies.length ? this.allies : [this.player]).filter(a => a.hp > 0);
    const cleared = [];
    for (const ally of team) {
      if (this.clearNegativeStages(ally)) cleared.push(battlerName(ally));
    }
    results.messages.push(cleared.length
      ? `Lowered stats were restored: ${cleared.join(', ')}!`
      : 'No one on the team has a lowered stat.');
    results.cleansed = cleared.length;
    return results;
  },

  // Removes the battler's negative timed stage changes (stageModifiers) and raises each stat back by them; a stage still below
  // 0 after that goes to 0. Returns true when anything changed.
  clearNegativeStages(battler) {
    let changed = false;
    const mods = battler.stageModifiers || [];
    for (const mod of mods) {
      if (mod.stages >= 0) continue;
      battler.stages[mod.stat] = Math.min(6, (battler.stages[mod.stat] || 0) - mod.stages);
      changed = true;
    }
    battler.stageModifiers = mods.filter(mod => mod.stages >= 0);
    for (const stat of Object.keys(battler.stages || {})) {
      if (battler.stages[stat] < 0) { battler.stages[stat] = 0; changed = true; }
    }
    return changed;
  },

  // Tyson skips his turn (priority -1, battleTurnOrder.js). It neither attacks nor changes a stat, so his ball and chain
  // winds up and next turn's damage is tripled (noteWindUp in executeStrifeOption, battleCombatWindUp.js).
  strifeAbstain() {
    const results = { success: true, messages: [], damage: 0 };
    results.messages.push(`${battlerName(this.player)} used ABSTAIN!`);
    results.messages.push(`${battlerName(this.player)} holds back this turn.`);
    return results;
  },

  // The weapons or bolt types ALTERNATE can pick from, for the picker menu: [{ id, name, detail, current }]. Alexis: her strife
  // deck. Austine: red, blue, green and yellow bolts. Anyone else has none.
  getAlternateChoices() {
    const player = this.player;
    if (!player) return [];
    let ids = [];
    if (player.id === 'alexis') ids = [...new Set(player.weaponDeck || [])];
    else if (player.id === 'austine') ids = BOLT_TYPES;
    return ids.filter(id => WEAPON_DATABASE[id]).map(id => {
      const weapon = WEAPON_DATABASE[id];
      return { id, name: weapon.name, detail: `${weapon.type === 'special' ? 'SPECIAL' : 'PHYSICAL'} ${weapon.power}`, current: id === player.weapon };
    });
  },

  // Why a strife option cannot be used right now (nothing happens and the turn is kept), or '' when it can. The controller asks
  // before it commits the turn, because when the enemy is faster it acts first and the player's action must not fail afterwards.
  strifeBlockReason(optionId) {
    const player = this.player;
    if (!player) return 'Not in combat!';
    switch (optionId) {
      case 'aggrieve':
        return this.getWeapon(player) ? '' : 'No weapon equipped!';
      case 'assault': case 'assail': case 'annihilate': case 'avenge':
        return this.getWeapon(player) ? '' : 'No weapon equipped!';
      case 'ambush':
        return ''; // the companion just does not follow when it is exhausted (companionFollowUp)
      case 'anthem':
        return ''; // the menu always opens; each fraymotif checks its own (pooled) charge there
      case 'alternate':
        if (player.id !== 'alexis' && player.id !== 'austine') return 'This character cannot use ALTERNATE!';
        return this.getAlternateChoices().length > 1 ? '' : 'No other weapons in deck!';
      default:
        return '';
    }
  },

  // ALTERNATE with the weapon (Alexis) or bolt type (Austine) picked in the menu. Without a valid choice nothing changes
  // and the turn is kept. Picking what is already wielded is not a change either.
  strifeAlternate(choiceId) {
    const results = { success: true, messages: [], damage: 0 };

    if (this.player.id !== 'alexis' && this.player.id !== 'austine') {
      results.success = false;
      results.messages.push('This character cannot use ALTERNATE!');
      return results;
    }

    const choices = this.getAlternateChoices();
    const choice = choices.find(c => c.id === choiceId);
    if (choices.length <= 1) {
      results.success = false;
      results.messages.push('No other weapons in deck!');
      return results;
    }
    if (!choice || choice.current) {
      results.success = false;
      results.messages.push(choice ? `${choice.name} is already in use!` : 'Pick a weapon first!');
      return results;
    }

    results.messages.push(`${battlerName(this.player)} used ALTERNATE!`);
    this.player.weapon = choice.id;
    results.messages.push(`Switched to ${choice.name}!`);
    return results;
  },

  // ALCHEMIZE opens the potion menu (battleUIPotions.js). Nothing is drunk here: the controller's usePotion does that.
  strifeAlchemize() {
    return { success: true, messages: [], damage: 0, openPotions: true };
  },

  // Isabela drinks a potion. A heal potion (POTIONS[id].heal) restores that share of max HP. A stage potion raises its
  // stage by +1 for 4 turns: it goes through changeStats like the other +1 moves, so it gets a timed stageModifiers
  // record that reverts when the timer runs out (addTimedStage). changeStats also prints the "rose!" line.
  // Returns the usual results object; the caller spends the potion (GameState.usePotion) once this succeeds.
  // The log line of a potion drink: "drank" for Isabela herself, "gave ... to" for an ally.
  potionLine(target, potion) {
    if (target === this.player) return `${battlerName(this.player)} drank a ${potion.name}!`;
    return `${battlerName(this.player)} gave ${battlerName(target)} a ${potion.name}!`;
  },

  // `target` is the battler it is given to: Isabela herself, or a living ally in a squad (ALCHEMIZE targets selfOrAlly).
  drinkPotion(potionId, target = this.player) {
    const results = { success: false, messages: [], damage: 0 };
    const potion = POTIONS[potionId];
    if (!potion) {
      results.messages.push('Unknown potion!');
      return results;
    }

    if (potion.heal) {
      if (target.hp >= target.maxHp) {
        results.messages.push('HP is already full!');
        return results;
      }
      const before = target.hp;
      const amount = Math.floor(target.maxHp * potion.heal);
      target.hp = Math.min(target.maxHp, target.hp + amount);
      const healed = target.hp - before;
      results.success = true;
      this.resetBlockStreak();
      results.messages.push(this.potionLine(target, potion));
      results.messages.push(`Healed ${healed} HP!`);
      results.healAmount = healed;
      results.statChanges = {};
      results.statTarget = 'self';
      return results;
    }

    const stat = potion.stat.split(' ')[1];
    const current = target.stages[potion.stage] || 0;
    if (current >= POTION_STAGE_MAX) {
      results.messages.push(`${stat} cannot rise any higher!`);
      return results;
    }

    results.success = true;
    this.resetBlockStreak();
    results.messages.push(this.potionLine(target, potion));
    results.messages.push(...this.changeStats(target, { [potion.stage]: 1 }));
    results.statChanges = { [potion.stage]: 1 };
    results.statTarget = target === this.player ? 'self' : 'ally';

    return results;
  },

  strifeAbscond() {
    const results = { success: true, messages: [], damage: 0, abscond: true };

    results.messages.push(`${battlerName(this.player)} used ABSCOND!`);
    results.messages.push(`Fled from battle!`);

    return results;
  },

  // ANTHEM opens the fraymotif menu at any charge; the menu shows each fraymotif's own charge bar and refuses one
  // that is short, without using the turn.
  strifeAnthem() {
    const results = { success: true, messages: [], openFraymotif: true };
    results.messages.push(`${battlerName(this.player)} used ANTHEM!`);
    results.messages.push(`Opening fraymotif menu...`);
    return results;
  }

};
