// battleCombatMoves.js: regular move execution (status moves and damaging moves) for player and enemy.
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

export const movesMethods = {
  executeMove(attacker, defender, moveIndex) {
    if (moveIndex < 0 || moveIndex >= attacker.moves.length) {
      return { success: false, message: 'Invalid move!' };
    }

    if (attacker.flinched) {
      attacker.flinched = false;
      return { success: true, messages: [`${attacker.isPlayer ? attacker.id : attacker.name} flinched and couldn't move!`], damage: 0, critical: false, flinched: true };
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

    if (move.type === 'status') {
      this.handleStatusMove(attacker, defender, move, results);
    } else {
      this.handleDamageMove(attacker, defender, move, results);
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
    if (defender.statusEffects.abjure) {
      results.messages.push(`${defender.isPlayer ? defender.id : defender.name} blocked the attack with ABJURE!`);
      delete defender.statusEffects.abjure;
      return;
    }

    if (defender.statusEffects.apparate) {
      results.messages.push(`${defender.isPlayer ? defender.id : defender.name} evaded the attack with APPARATE!`);
      return;
    }

    const checkCrit = move.effect?.type === 'alwaysCrit' || this.checkCritical(attacker, defender);

    if (move.effect?.type === 'multihit') {
      const { min, max } = move.effect;
      const hits = Math.floor(Math.random() * (max - min + 1)) + min;
      let totalDamage = 0;
      results.multiHitData = [];

      for (let i = 0; i < hits; i++) {
        const damage = this.calculateDamage(attacker, defender, move, false);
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
      const damage = this.calculateDamage(attacker, defender, move, checkCrit);
      defender.hp = Math.max(0, defender.hp - damage);
      results.damage = damage;

      if (checkCrit) {
        results.critical = true;
        results.messages.push(`A critical hit!`);
        attacker.critStage = 0;
      }

      results.messages.push(`Dealt ${damage} damage!`);
    }

    if (defender.ability && defender.ability.effect === 'defenseOnHit' && results.damage > 0) {
      const isPhysical = move.type === 'physical';
      const statToRaise = isPhysical ? 'defense' : 'specialDefense';
      const statMessages = this.changeStats(defender, { [statToRaise]: 1 });
      results.messages.push(...statMessages);
    }

    if (move.effect?.type === 'statChange') {
      const target = move.effect.target === 'self' ? attacker : defender;
      const sourceAbility = attacker.ability.name === 'Tactician' ? 'Tactician' : null;
      const statMessages = this.changeStats(target, move.effect.stats, sourceAbility);
      results.statChanges = move.effect.stats;
      results.statTarget = move.effect.target;
      results.messages.push(...statMessages);
    }
  }
};
