// battleCombatMoves.js: regular move execution (status moves and damaging moves) for player and enemy.
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

export const movesMethods = {
  // One move by `attacker`. A flinched battler loses it; a confused one may hurt itself instead (battleCombatConfusion.js:
  // result.selfHit). Confusion lines that come before the move are in result.confusionMessages, the snap-out line after
  // it in result.confusionAfter.
  executeMove(attacker, defender, moveIndex) {
    if (moveIndex < 0 || moveIndex >= attacker.moves.length) {
      return { success: false, message: 'Invalid move!' };
    }

    if (attacker.flinched) {
      attacker.flinched = false;
      return { success: true, messages: [`${attacker.isPlayer ? attacker.id : attacker.name} flinched and couldn't move!`], damage: 0, critical: false, flinched: true };
    }

    const confusion = this.rollConfusion(attacker);
    if (confusion && confusion.selfHit) {
      return { success: true, messages: confusion.messages, confusionMessages: confusion.messages, damage: 0, critical: false, selfHit: true, selfDamage: confusion.damage };
    }

    const results = this.executeMoveCore(attacker, defender, moveIndex);
    if (confusion) {
      results.confusionMessages = confusion.messages;
      results.confusionAfter = confusion.after;
    }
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

    results.messages.push(`${attacker.isPlayer ? attacker.id : attacker.name} used ${move.name}!`);

    // accuracy null means the move cannot miss (typical for self-buffs). Missing accuracy means 100.
    const accuracy = move.accuracy === null ? null : (Number.isFinite(move.accuracy) ? move.accuracy : 100);
    if (accuracy !== null && !this.checkAccuracy(attacker, defender, accuracy)) {
      results.messages.push(`The attack missed!`);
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
        const statMessages = this.changeStats(target, move.effect.stats, sourceAbility);
        results.statChanges = move.effect.stats;
        results.statTarget = move.effect.target;
        results.messages.push(...statMessages);
        break;

      case 'heal':
        const healAmount = Math.floor(attacker.maxHp * (move.effect.percent / 100));
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + healAmount);
        results.healAmount = healAmount;
        results.messages.push(`${attacker.isPlayer ? attacker.id : attacker.name} restored ${healAmount} HP!`);
        break;

      case 'defenseBoost':
        attacker.statusEffects.defenseBoost = {
          turnsLeft: move.effect.turns,
          multiplier: move.effect.multiplier
        };
        results.messages.push(`${attacker.isPlayer ? attacker.id : attacker.name}'s defense doubled!`);
        break;

      case 'delayed':
        this.delayedMoves.push({
          move: move,
          turnsLeft: move.effect.turns,
          attacker: attacker,
          defender: defender
        });
        results.messages.push(`${attacker.isPlayer ? attacker.id : attacker.name} is preparing Doom Attack!`);
        break;

      case 'selfKO':
        attacker.hp = 0;
        results.messages.push(`${attacker.isPlayer ? attacker.id : attacker.name} sacrificed itself!`);
        break;
    }
  },

  handleDamageMove(attacker, defender, move, results) {
    const defenderName = defender.isPlayer ? defender.id : defender.name;
    if (defender.statusEffects.abjure) {
      // The block stays up for the whole turn (handleEndOfTurn takes it down), so every attack this turn is blocked,
      // in a squad battle each enemy's.
      results.messages.push(`${defenderName} blocked the attack with ABJURE!`);
      results.blockedByAbjure = true;
      return;
    }

    if (defender.statusEffects.apparate) {
      results.messages.push(`${defenderName} evaded the attack with APPARATE!`);
      return;
    }

    const checkCrit = move.effect?.type === 'alwaysCrit' || this.checkCritical(attacker, defender);

    if (move.effect?.type === 'multihit') {
      const { min, max } = move.effect;
      const hits = Math.floor(Math.random() * (max - min + 1)) + min;
      let totalDamage = 0;
      results.multiHitData = [];

      for (let i = 0; i < hits; i++) {
        const damage = this.absorbWithAvenge(defender, this.calculateDamage(attacker, defender, move, false), results);
        defender.hp = Math.max(0, defender.hp - damage);
        totalDamage += damage;
        results.multiHitData.push({
          hitNumber: i + 1,
          damage: damage,
          defenderHp: defender.hp
        });
      }

      results.damage = totalDamage;
      results.hits = hits;
      results.messages.push(`Hit ${hits} time(s)!`);
    } else {
      const damage = this.absorbWithAvenge(defender, this.calculateDamage(attacker, defender, move, checkCrit), results);
      defender.hp = Math.max(0, defender.hp - damage);
      results.damage = damage;

      if (checkCrit) {
        results.critical = true;
        results.messages.push(`A critical hit!`);
        attacker.critStage = 0;
      }

      results.messages.push(`Dealt ${damage} damage!`);
    }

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
