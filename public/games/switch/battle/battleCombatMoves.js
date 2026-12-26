import { battlerName } from './battleNames.js';
import { playExecutionKO, fxElsOf } from './battleEnemyFx.js';
// battleCombatMoves.js: regular move execution (status moves and damaging moves) for player and enemy.
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

export const movesMethods = {
  // One move by `attacker`. A flinched battler loses it; a confused one may hurt itself instead (battleCombatConfusion.js:
  // result.selfHit). Confusion lines that come before the move are in result.confusionMessages, the snap-out line after
  // it in result.confusionAfter.
  // One move, plus the round bookkeeping the fraymotif hooks read (battleCombatRoundHooks.js trackAction).
  executeMove(attacker, defender, moveIndex) {
    const hpBefore = defender.hp;
    const results = this.executeMoveUntracked(attacker, defender, moveIndex);
    const move = attacker.moves && attacker.moves[moveIndex];
    this.trackAction(attacker, defender, {
      hpBefore,
      missed: !!results.missed,
      skipped: !results.success || !!results.flinched,
      targetsEnemy: !!move && move.type !== 'status'
    });
    return results;
  },

  executeMoveUntracked(attacker, defender, moveIndex) {
    if (moveIndex < 0 || moveIndex >= attacker.moves.length) {
      return { success: false, message: 'Invalid move!' };
    }

    if (attacker.flinched) {
      attacker.flinched = false;
      return { success: true, messages: [`${battlerName(attacker)} flinched and couldn't move!`], damage: 0, critical: false, flinched: true };
    }

    const confusion = this.rollConfusion(attacker);
    if (confusion && confusion.selfHit) {
      return { success: true, messages: confusion.messages, confusionMessages: confusion.messages, damage: 0, critical: false, selfHit: true, selfDamage: confusion.damage };
    }

    const results = this.executeMoveCore(attacker, defender, moveIndex);
    // Golf Club: the boss spends his next turn catching his breath (battleCombatBoss.js bossBeginAction).
    if (!attacker.isPlayer && attacker.moves[moveIndex].cooldown && this.isBossBattler(attacker)) attacker.cooling = true;
    if (confusion) {
      results.confusionMessages = confusion.messages;
      results.confusionAfter = confusion.after;
    }
    // A boss's item costs it HP in the drain phase (battleCombatBoss.js bossAfterItem).
    if (!attacker.isPlayer && attacker.moves[moveIndex].itemId !== undefined && this.isBossBattler(attacker)) this.bossAfterItem(attacker, results);
    return results;
  },

  executeMoveCore(attacker, defender, moveIndex) {
    // A new player action: Alexis's Opportunist can fire once more, and a run of block moves ends.
    if (attacker.isPlayer) {
      this.opportunistUsed = false;
      this.resetBlockStreak();
    }

    const baseMoveData = attacker.moves[moveIndex];
    const results = { success: true, messages: [], damage: 0, critical: false, moveName: baseMoveData.name };
    let target = defender;

    // An enemy's item (battleEnemyItems.js): counted for the item AI, and it reads "uses" in the log.
    const isItem = !attacker.isPlayer && baseMoveData.itemId !== undefined;
    if (isItem) this.noteItemUse(attacker, baseMoveData);

    if (baseMoveData.requiresQuest && attacker.isPlayer) {
      const hasCompletedQuest = !!this.gameState.petGivenToChloe;
      if (!hasCompletedQuest) {
        results.success = false;
        results.messages.push(`Cannot use ${baseMoveData.name} - quest not completed!`);
        return results;
      }
    }

    let move = baseMoveData;
    if (baseMoveData.upgradedPower && attacker.isPlayer) {
      const hasUpgrade = this.gameState.questProgress['isabela']?.completed === true;
      if (hasUpgrade) {
        move = { ...baseMoveData, power: baseMoveData.upgradedPower };
      }
    }

    // A boss's item (battleCombatBoss.js): a charge turn ends the action here; the amulet, the dice and the charged target apply.
    let bossLines = [];
    if (isItem && this.isBossBattler(attacker)) {
      const act = this.bossBeginAction(attacker, move, target, results);
      if (act.early) return results;
      move = act.move;
      target = act.defender;
      bossLines = act.lines;
      if (act.strikes) {
        results.messages.push(`${battlerName(attacker)} strikes ${act.strikes} times!`);
        this.bossEscalate(attacker, target, act.strikes, results, move);
        return results;
      }
    }
    defender = target;

    // In a squad a single-target item names its target, as the other squad lines do ("... on Opal").
    const singleTarget = isItem && this.isSquad && (move.power > 0 || move.effect?.target === 'enemy');
    results.messages.push(`${battlerName(attacker)} ${isItem ? 'uses' : 'used'} ${move.name}${singleTarget ? ` on ${battlerName(defender)}` : ''}!`);
    results.messages.push(...bossLines);

    // accuracy null means the move cannot miss (typical for self-buffs). Missing accuracy means 100.
    // A Scope's aim (statusEffects.aim) makes the next damaging move unable to miss; it is used up here.
    const aimed = !!attacker.statusEffects.aim && move.type !== 'status';
    const accuracy = move.accuracy === null ? null : (Number.isFinite(move.accuracy) ? move.accuracy : 100);
    if (aimed) delete attacker.statusEffects.aim;
    // Jack's strikes roll their own accuracy (handleDamageMove).
    if (accuracy !== null && !aimed && !move.effect?.perStrikeAccuracy && !this.checkAccuracy(attacker, defender, accuracy, { ignoreEvasion: !!move.ignoresEvasion })) {
      results.messages.push(`The attack missed!`);
      results.missed = true;
      // War Hammer: a miss costs the user a share of its max HP (battleCombatBoss.js bossRecoil).
      if (move.missRecoil && this.isBossBattler(attacker)) this.bossRecoil(attacker, move.missRecoil, results);
      return results;
    }

    // Stat changes made during an enemy's move are not the player's doing (Alexis's Opportunist, changeStats).
    this.enemyActing = !attacker.isPlayer;
    try {
      if (move.type === 'status') {
        this.handleStatusMove(attacker, defender, move, results);
      } else {
        this.handleDamageMove(attacker, defender, move, results);
      }
    } finally {
      this.enemyActing = false;
    }

    return results;
  },

  handleStatusMove(attacker, defender, move, results) {
    if (!move.effect) return;

    switch (move.effect.type) {
      case 'statChange':
        const target = move.effect.target === 'self' ? attacker : defender;
        const sourceAbility = attacker.ability.name === 'Tactician' ? 'Tactician' : null;
        if (move.effect.line) results.messages.push(`${battlerName(attacker)} ${move.effect.line}`);
        const statMessages = this.changeStats(target, move.effect.stats, sourceAbility);
        results.statChanges = move.effect.stats;
        results.statTarget = move.effect.target;
        results.messages.push(...statMessages);
        break;

      case 'heal':
        const healAmount = Math.floor(attacker.maxHp * (move.effect.percent / 100));
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + healAmount);
        results.healAmount = healAmount;
        results.messages.push(`${battlerName(attacker)} restored ${healAmount} HP!`);
        break;

      case 'defenseBoost':
        attacker.statusEffects.defenseBoost = {
          turnsLeft: move.effect.turns,
          multiplier: move.effect.multiplier
        };
        results.messages.push(`${battlerName(attacker)}'s defense doubled!`);
        break;

      case 'delayed':
        this.delayedMoves.push({
          move: move,
          turnsLeft: move.effect.turns,
          attacker: attacker,
          defender: defender
        });
        results.messages.push(`${battlerName(attacker)} is preparing Doom Attack!`);
        break;

      case 'selfKO':
        attacker.hp = 0;
        results.messages.push(`${battlerName(attacker)} sacrificed itself!`);
        break;

      default:
        // Item effects: shield, aim, party-wide stage changes and poison (battleCombatEnemyItems.js), then the boss
        // effects (C-4, Safe Door: battleCombatBoss.js).
        if (!this.handleItemStatus(attacker, defender, move, results)) this.handleBossStatus(attacker, defender, move, results);
        break;
    }
  },

  handleDamageMove(attacker, defender, move, results) {
    const defenderName = battlerName(defender);
    // Case Closed breaks the target's block first (ABJURE, AVENGE, a Shield), so the hit lands in full.
    if (move.breaksBlock) {
      results.messages.push(...this.breakBlocks(defender));
    }
    // ABJURE does not stop the attack: it cuts the damage taken (incomingDamageMultiplier in battleCombatDamage.js).

    if (defender.statusEffects.apparate) {
      results.messages.push(`${defenderName} evaded the attack with APPARATE!`);
      return;
    }

    // The Mounted Machine Gun's strikes (battleBossDD.js bossSpray).
    if (move.effect?.type === 'spray') {
      this.bossSpray(attacker, move, results);
      return;
    }
    // The Dual Wield Assault Rifle (battleBossDD.js bossDualWield): two targets.
    if (move.effect?.type === 'dualWield') {
      this.bossDualWield(attacker, move, results);
      return;
    }

    // A boss's sweep hits every party member (battleBossDD.js bossSweep); Demolition TNT's recoil follows it.
    if (move.sweep) {
      this.bossSweep(attacker, move, results);
      if (move.recoil && this.isBossBattler(attacker)) this.bossRecoil(attacker, move.recoil, results);
      return;
    }

    // move.critBonus raises the critical stage for this hit (Bastard Sword).
    const checkCrit = move.effect?.type === 'alwaysCrit' || this.checkCritical(attacker, defender, move.critBonus || 0);
    // A boss's hit scale: Jack's speed bonus, the Revolver against the marked member (battleBossJack.js).
    const scale = this.bossDamageScale(attacker, defender, move, results);

    if (move.effect?.type === 'multihit') {
      const { min, max } = move.effect;
      const hits = Math.floor(Math.random() * (max - min + 1)) + min;
      let totalDamage = 0;
      let landed = 0;
      results.multiHitData = [];

      for (let i = 0; i < hits; i++) {
        // Jack's strikes roll their own accuracy and crit (battleCombatBoss.js bossBeginAction); other multi-hits do not.
        if (move.effect.perStrikeAccuracy && !this.checkAccuracy(attacker, defender, move.accuracy ?? 100)) continue;
        const crit = !!move.effect.perStrikeCrit && this.checkCritical(attacker, defender);
        const damage = this.bossCap(defender, this.absorbWithAvenge(defender, Math.round(this.calculateDamage(attacker, defender, move, crit) * scale), results));
        defender.hp = Math.max(0, defender.hp - damage);
        totalDamage += damage;
        landed++;
        results.multiHitData.push({
          hitNumber: landed,
          damage: damage,
          defenderHp: defender.hp
        });
      }

      results.damage = totalDamage;
      results.hits = landed;
      if (landed) results.messages.push(`Hit ${landed} time(s)!`);
      else results.messages.push(`The attack missed!`);
    } else if (move.ko && !defender.statusEffects?.bloodborneShield) {
      // Executioner's Axe: a hit KOs the target outright.
      results.damage = defender.hp;
      defender.hp = 0;
      results.messages.push(`${battlerName(defender)} is KO'd outright!`);
      try { playExecutionKO(fxElsOf(this, defender)[0]); } catch (err) { /* an effect never breaks the battle */ }
    } else {
      const damage = this.bossCap(defender, this.absorbWithAvenge(defender, Math.round(this.calculateDamage(attacker, defender, move, checkCrit) * scale), results));
      defender.hp = Math.max(0, defender.hp - damage);
      results.damage = damage;

      if (checkCrit) {
        results.critical = true;
        results.messages.push(`A critical hit!`);
        attacker.critStage = 0;
      }

      results.messages.push(`Dealt ${damage} damage!`);
      // Double Axe: the recoil follows a hit that landed (battleCombatBoss.js bossRecoil).
      if (move.recoil && damage > 0 && this.isBossBattler(attacker)) this.bossRecoil(attacker, move.recoil, results);
    }

    // Riders (flinch, bleed) only after a hit that landed (battleCombatEnemyItems.js).
    this.applyItemRiders(attacker, defender, move, results);

    if (move.effect?.type === 'statChange') {
      const target = move.effect.target === 'self' ? attacker : defender;
      const sourceAbility = attacker.ability.name === 'Tactician' ? 'Tactician' : null;
      const statMessages = this.changeStats(target, move.effect.stats, sourceAbility);
      results.statChanges = move.effect.stats;
      results.statTarget = move.effect.target;
      results.messages.push(...statMessages);
    }

    // AVENGE: the attack has landed (or been absorbed); a faster user strikes back.
    this.counterAfterAvenge(defender, attacker, results);
  }
};
