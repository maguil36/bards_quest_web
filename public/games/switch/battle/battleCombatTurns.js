// battleCombatTurns.js: turn resolution for the player and enemy (strife actions, attacks, fraymotif execution, queued results).
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

import { getFraymotifAbilities } from './battleFraymotifData.js';

export const turnMethods = {
  playerStrifeAction(strifeOptionId) {
    if (!this.inCombat || !this.playerTurn) return null;

    this.pendingActions = [];

    const playerAction = { type: strifeOptionId };
    const enemyAction = { type: 'move' };

    const actionOrder = this.determineActionOrder(playerAction, enemyAction);

    if (actionOrder === 'player') {
      const oldPlayerHP = this.player.hp;
      const oldEnemyHP = this.enemy.hp;
      const result = this.executeStrifeOption(strifeOptionId);

      if (result.abscond) {
        return this.endCombat(false, result.messages);
      }

      this.queueActionResult('player', result, oldPlayerHP, oldEnemyHP);

      if (this.enemy.hp <= 0) {
        return this.endCombat(true, []);
      }

      const endTurnMessages = this.handleEndOfTurn();
      if (endTurnMessages.length > 0) {
        this.pendingActions.push({
          type: 'endTurn',
          messages: endTurnMessages
        });
      }

      const enemyOldPlayerHP = this.player.hp;
      const enemyOldEnemyHP = this.enemy.hp;
      const enemyResult = this.executeMove(this.enemy, this.player, this.chooseEnemyMoveIndex());
      this.queueActionResult('enemy', enemyResult, enemyOldPlayerHP, enemyOldEnemyHP);

      if (this.player.hp <= 0) {
        return this.endCombat(false, []);
      }
    } else {
      const enemyOldPlayerHP = this.player.hp;
      const enemyOldEnemyHP = this.enemy.hp;
      const enemyResult = this.executeMove(this.enemy, this.player, this.chooseEnemyMoveIndex());
      this.queueActionResult('enemy', enemyResult, enemyOldPlayerHP, enemyOldEnemyHP);

      if (this.player.hp <= 0) {
        return this.endCombat(false, []);
      }

      const oldPlayerHP = this.player.hp;
      const oldEnemyHP = this.enemy.hp;
      const result = this.executeStrifeOption(strifeOptionId);

      if (result.abscond) {
        return this.endCombat(false, result.messages);
      }

      this.queueActionResult('player', result, oldPlayerHP, oldEnemyHP);

      if (this.enemy.hp <= 0) {
        return this.endCombat(true, []);
      }

      const endTurnMessages = this.handleEndOfTurn();
      if (endTurnMessages.length > 0) {
        this.pendingActions.push({
          type: 'endTurn',
          messages: endTurnMessages
        });
      }
    }

    this.playerTurn = true;

    return this.getNextAction();
  },

  queueActionResult(actor, result, oldPlayerHP, oldEnemyHP) {
    if (result.multiHitData && result.multiHitData.length > 0) {
      const attackerName = actor === 'player' ? this.player.id : this.enemy.name;
      const moveName = result.moveName || 'an attack';

      const otherMessages = result.messages.filter(msg => !msg.includes('Hit') && !msg.includes('time(s)') && !msg.includes('used'));
      if (otherMessages.length > 0) {
        this.pendingActions.push({
          type: 'afterEffect',
          actor: actor,
          messages: otherMessages,
          playerHP: this.player.hp,
          enemyHP: this.enemy.hp,
          oldPlayerHP: this.player.hp,
          oldEnemyHP: this.enemy.hp
        });
      }
    } else {
      this.pendingActions.push({
        type: 'singleAttack',
        actor: actor,
        messages: result.messages,
        playerHP: this.player.hp,
        enemyHP: this.enemy.hp,
        oldPlayerHP: oldPlayerHP,
        oldEnemyHP: oldEnemyHP
      });
    }
  },

  playerAttack(moveIndex) {
    if (!this.inCombat || !this.playerTurn) return null;

    const playerSpeed = this.getEffectiveSpeed(this.player);
    const enemySpeed = this.getEffectiveSpeed(this.enemy);
    const playerGoesFirst = playerSpeed >= enemySpeed;

    let allMessages = [];

    if (playerGoesFirst) {
      const result = this.executeMove(this.player, this.enemy, moveIndex);
      allMessages.push(...result.messages);

      if (this.player.moves[moveIndex]) {
        this.playerLastMove = this.player.moves[moveIndex].name;
      }

      if (this.enemy.hp <= 0) {
        const endResult = this.endCombat(true, allMessages);
        return endResult;
      }

      const endTurnMessages = this.handleEndOfTurn();
      allMessages.push(...endTurnMessages);

      const enemyResult = this.executeMove(this.enemy, this.player, this.chooseEnemyMoveIndex());
      allMessages.push(...enemyResult.messages);

      if (this.player.hp <= 0) {
        const endResult = this.endCombat(false, allMessages);
        return endResult;
      }
    } else {
      const enemyResult = this.executeMove(this.enemy, this.player, this.chooseEnemyMoveIndex());
      allMessages.push(...enemyResult.messages);

      if (this.player.hp <= 0) {
        const endResult = this.endCombat(false, allMessages);
        return endResult;
      }

      const result = this.executeMove(this.player, this.enemy, moveIndex);
      allMessages.push(...result.messages);

      if (this.player.moves[moveIndex]) {
        this.playerLastMove = this.player.moves[moveIndex].name;
      }

      if (this.enemy.hp <= 0) {
        const endResult = this.endCombat(true, allMessages);
        return endResult;
      }

      const endTurnMessages = this.handleEndOfTurn();
      allMessages.push(...endTurnMessages);
    }

    this.playerTurn = true;

    allMessages.forEach(msg => this.addLog(msg));

    return {
      type: 'turn',
      messages: allMessages,
      playerHp: this.player.hp,
      enemyHp: this.enemy.hp,
      log: this.battleLog
    };
  },

  enemyAttack() {
    if (!this.inCombat) return null;

    const moveIndex = this.chooseEnemyMoveIndex();
    const result = this.executeMove(this.enemy, this.player, moveIndex);

    this.playerTurn = true;

    if (this.player.hp <= 0) {
      return this.endCombat(false, result.messages);
    }

    return {
      ...result,
      playerHp: this.player.hp,
      enemyHp: this.enemy.hp
    };
  },

  // Uses the fraymotif. Does NOT run the enemy's turn: the controller does that, so the
  // enemy's attack is shown on screen like any other turn.
  executeFraymotif(abilityIndex) {
    if (!this.inCombat || !this.player) {
      return { success: false, message: 'Not in combat!' };
    }

    const abilities = getFraymotifAbilities(this.player.id);
    const ability = abilities[abilityIndex];

    if (!ability) {
      return { success: false, message: 'Fraymotif not found!' };
    }

    if (this.player.fraymotifCharge < ability.cost) {
      return { success: false, message: 'Not enough charge!' };
    }

    const logStart = this.battleLog.length;
    const result = this.fraymotifExecutor.executeFraymotif(ability.id, this.player, this.enemy);

    if (!result.success) {
      return result;
    }

    // Stat effects (statBoost / statLower) show as a stat change line, like strife status moves.
    const effect = ability.effect || {};
    const fraymotifStats = {};
    if (effect.stats) {
      Object.assign(fraymotifStats, effect.stats);
    }

    return {
      success: true,
      ...result.result,
      messages: this.battleLog.slice(logStart),
      statChanges: Object.keys(fraymotifStats).length ? fraymotifStats : undefined,
      statTarget: effect.target === 'enemy' ? 'enemy' : 'self',
      playerHp: this.player.hp,
      enemyHp: this.enemy.hp
    };
  }
};
