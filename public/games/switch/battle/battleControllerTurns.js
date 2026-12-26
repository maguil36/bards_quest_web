// battleControllerTurns.js: BattleController turn sequencing. A turn is: the player picks an action, the combatants act in
// the order priority, then effective speed (battleTurnOrder.js; ties random), then the end-of-turn effects run and the
// player picks again. The player's action methods (battleController.js) call _commitTurn with their action and a function
// that plays it; each phase ends by calling _nextInTurn, which plays the next phase or ends the turn.
// Methods are mixed into BattleController.prototype by battleController.js; `this` is the controller.

// Lines of an enemy result shown after its summary line (blocks, absorbed damage, the counter attack).
import { battlerName, logColor } from './battleNames.js';

// The pause after a line has typed out before the next phase starts on its own.
const BEAT_MS = 700;

const DEFENSE_LINE = /blocked the attack|evaded the attack|AVENGE absorbed|struck back/;

export const turnFlowMethods = {
  // Starts the turn: the enemy picks its move now (it is planned before the player's choice resolves), the order is worked
  // out from both actions, and the first phase begins. `runPlayer` plays the player's action (and ends by _nextInTurn).
  _commitTurn(playerAction, runPlayer) {
    // A squad battle only stores the choice; the round starts when every ally has chosen (battleControllerParty.js).
    if (this.combatSystem.isSquad) { this._squadCommit(playerAction, runPlayer); return; }
    const enemy = this.combatSystem.enemy;
    const player = this.combatSystem.player;
    // Jack Noir's stance and his read are per round: the last round's stance ends here (battleControllerBoss.js _jackWrap).
    if (enemy.id === 'ss') { enemy.stance = null; enemy.openForCrit = false; }
    // A flinched player loses this action (an enemy's Beat Stick or Letter of the Law); the enemy still acts.
    if (player.flinched) {
      playerAction = { type: 'flinch' };
      runPlayer = () => this._playerFlinched(player);
    } else {
      runPlayer = this._jackWrap(playerAction, runPlayer);
    }
    const enemyMoveIndex = this.battleAI.selectEnemyMove(enemy, player);
    const enemyMove = enemy.moves[enemyMoveIndex];
    const order = this.combatSystem.planTurnOrder(playerAction, { type: 'move', move: enemyMove });
    this.turn = { order, enemyMoveIndex, runPlayer, playerDone: false, enemyDone: false };
    this.lastTurnOrder = order;
    this._nextInTurn();
  },

  // Runs fn once the log lines on screen have finished typing, after a short beat. A player's action ends this way, so the
  // enemy's action follows on its own: one SPACE press per round, after the enemy's action (or the end of the round).
  _beatThen(fn) {
    const started = Date.now();
    const check = () => {
      if (!this.battleUI.isVisible) return;
      if (this.battleUI.textRenderer.isTyping() && Date.now() - started < 10000) {
        setTimeout(check, 50);
        return;
      }
      setTimeout(fn, BEAT_MS);
    };
    check();
  },

  // Plays the next phase of the turn that has not happened yet, or ends the turn.
  _nextInTurn() {
    const turn = this.turn;
    if (!turn) return;
    // A boss that reached its threshold changes phase before the next action (battleControllerBoss.js).
    if (this._bossGate(() => this._nextInTurn())) return;
    if (turn.squad) { this._squadNext(); return; }
    const next = turn.order.find(side => (side === 'player' ? !turn.playerDone : !turn.enemyDone));
    if (!next) {
      this._finishTurn();
      return;
    }
    // The round's log stays up until the round ends (_finishTurn), so the player's line is still there when the enemy acts.
    if (!turn.playerDone && !turn.enemyDone) this.battleUI.clearMessages();
    if (next === 'player') {
      turn.playerDone = true;
      turn.runPlayer();
    } else {
      turn.enemyDone = true;
      this._enemyPhase();
    }
  },

  // Old entry point kept for gameAgents.js / BattleOrchestrator: the enemy acts, then the turn ends.
  executeEnemyTurn() {
    const enemy = this.combatSystem.enemy;
    const player = this.combatSystem.player;
    if (!enemy || !player) return;
    this.turn = { order: ['enemy'], enemyMoveIndex: this.battleAI.selectEnemyMove(enemy, player), runPlayer: () => {}, playerDone: true, enemyDone: false };
    this._nextInTurn();
  },

  // The player's action could not be carried out after the turn was committed (a check that slipped through). If the enemy
  // has not acted yet the turn is simply cancelled and `reopen` gives the menu back; if it already acted the turn is spent.
  _playerActionFailed(reason, reopen) {
    const turn = this.turn;
    // In a squad round the action is simply lost (the others still act).
    if (turn && turn.squad) {
      this.battleUI.addLogMessage(reason, '#f80');
      this.battleUI.waitForInput(() => this._nextInTurn());
      return;
    }
    if (turn && turn.enemyDone) {
      this.battleUI.addLogMessage(reason, '#f80');
      this.battleUI.waitForInput(() => this._nextInTurn());
      return;
    }
    // Give Austine's preview its planned move back.
    if (turn && this._enemyPreviewActive()) this.combatSystem.enemy.plannedMoveIndex = turn.enemyMoveIndex;
    this.turn = null;
    reopen();
  },

  _enemyWins() {
    this.combatSystem.inCombat = false;
    this.battleUI.updateCombatData({ player: this.combatSystem.player, enemy: this.combatSystem.enemy });
    setTimeout(() => this.showVictory(), 1000);
  },

  _playerLoses() {
    this.combatSystem.inCombat = false;
    setTimeout(() => this.endCombat(false), 1500);
  },

  // The enemy's action. It always ends in _enemyPhaseDone (or a victory or defeat), so the turn carries on whichever side went first.
  _enemyPhase() {
    const enemy = this.combatSystem.enemy;
    const player = this.combatSystem.player;
    const enemyName = enemy.name;
    const ec = logColor(enemy);

    // The enemy fainted before it could act (nothing should get here, but a fainted enemy never acts).
    if (enemy.hp <= 0) {
      this._enemyWins();
      return;
    }

    const enemyMoveIndex = this.turn ? this.turn.enemyMoveIndex : 0;
    const enemyMove = enemy.moves[enemyMoveIndex];

    this.battleUI.commandPrompt = `==> ${enemyName} ${enemyMove.itemId ? 'uses' : 'used'} ${enemyMove.name}!`;
    this.battleUI.render();

    const preAttackPlayerHp = player.hp;
    const enemyResult = this.combatSystem.executeMove(enemy, player, enemyMoveIndex);
    this.battleUI.noteAttackResult(enemyResult);
    this._saveCombatSnapshot();
    const didHit = !(enemyResult.messages && enemyResult.messages.some(msg => msg.includes('missed')));

    // A flinched or self-hitting (confused) enemy does not attack the player, and a boss's charge turn (windup) is no attack yet: no attack animation.
    // A boss's charge turn (windup) plays the item's pose only (battleUIAnimations.js), then the line and the turn go on.
    if (enemyResult.charging && enemyMove.itemId !== undefined && !enemyResult.flinched && !enemyResult.selfHit) {
      this.battleUI.playAttackAnimationWithResult(false, enemyMove, true, () => {
        this._logEnemyResult(enemy, enemyMove, enemyResult);
        this._enemyPhaseDone();
      }, { charging: true });
      return;
    }

    if (enemyResult.flinched || enemyResult.selfHit || enemyResult.charging) {
      this._logEnemyResult(enemy, enemyMove, enemyResult);
      this._enemyPhaseDone();
      return;
    }

    // With a frame animation the HP change lands on its strike; a multi-hit keeps its own steps (battleUIAnimations.js).
    const strikeExtra = {
      crit: !!enemyResult.critical,
      hits: (enemyResult.multiHitData && enemyResult.multiHitData.length) || enemyResult.hits || 1,
      land: enemyResult.multiHitData && enemyResult.multiHitData.length > 0 ? null : () => this.battleUI.updateCombatData({ player: this.combatSystem.player, enemy }),
    };
    this.battleUI.playAttackAnimationWithResult(false, enemyMove, didHit, () => {
      (enemyResult.confusionMessages || []).forEach(msg => this.battleUI.addLogMessage(msg, ec));

      if (enemyResult.success && enemyResult.multiHitData && enemyResult.multiHitData.length > 0) {
        this.battleUI.updateCombatData({ player: { ...player, hp: preAttackPlayerHp }, enemy }, { silent: true });
        this.battleUI.addLogMessage(`${enemyName} ${enemyMove.itemId ? 'uses' : 'used'} ${enemyMove.name}!`, ec);
        // Jack's "strikes N times!" (battleCombatBoss.js bossBeginAction) goes before the hits.
        (enemyResult.messages || []).filter(m => /strikes \d+ times!$/.test(m)).forEach(m => this.battleUI.addLogMessage(m, ec));

        this.battleUI.waitForInput(() => {
          this.battleUI.showMultiHitMessages(enemyName, enemyMove.name, enemyResult.multiHitData, () => {
            this._logEnemyExtras(enemyResult);
            this._enemyPhaseDone({ counter: enemyResult.counter, immediate: true });
          }, false, ec);
        }, 5000);
        return;
      }

      if (enemyResult.success) this._logEnemyResult(enemy, enemyMove, enemyResult, { skipConfusion: true });
      this._enemyPhaseDone({ counter: enemyResult.counter });
    }, strikeExtra);
  },

  // The player's action is lost to a flinch: the line, then the turn goes on.
  _playerFlinched(player) {
    player.flinched = false;
    this.battleUI.addLogMessage(`${battlerName(player)} flinched and couldn't move!`, logColor(player));
    this._beatThen(() => this._nextInTurn());
  },

  // The one-line summary of an enemy move, then block and counter lines, then the snap-out line.
  _logEnemyResult(enemy, enemyMove, enemyResult, { skipConfusion = false } = {}) {
    const enemyName = enemy.name;
    const ec = logColor(enemy);
    const at = this._at(this.combatSystem.player);
    if (enemyResult.flinched || enemyResult.selfHit) {
      (enemyResult.messages || []).forEach(msg => this.battleUI.addLogMessage(msg, ec));
      return;
    }
    // An item (battleEnemyItems.js): "<Enemy> uses <Item>!" and the effect lines the engine wrote.
    if (enemyMove.itemId) {
      (enemyResult.messages || []).forEach(msg => this.battleUI.addLogMessage(msg, ec));
      (enemyResult.confusionAfter || []).forEach(msg => this.battleUI.addLogMessage(msg, ec));
      return;
    }

    let message = '';
    let color = ec;

    if (enemyResult.hits) {
      message = `${enemyName} aggrieved with ${enemyMove.name}${at} and hit ${enemyResult.hits} time(s) for ${enemyResult.damage} damage`;
    } else if (enemyResult.damage > 0) {
      message = `${enemyName} aggrieved with ${enemyMove.name}${at} for ${enemyResult.damage} damage`;
    } else if (enemyResult.statChanges) {
      const statDesc = Object.entries(enemyResult.statChanges).map(([stat, change]) => {
        return `${this.getStatAbbreviation(stat)} ${change > 0 ? '+' : ''}${change}`;
      }).join(', ');
      message = `${enemyName} used ${enemyMove.name}${enemyResult.statTarget === 'self' ? '' : at}! ${statDesc}`;
      color = ec;
    } else if (enemyResult.healAmount) {
      message = `${enemyName} used ${enemyMove.name} and restored ${enemyResult.healAmount} HP`;
      color = ec;
    } else if (enemyMove.effect && enemyMove.effect.type === 'defenseBoost') {
      message = `${enemyName} used ${enemyMove.name}! DEF Boost`;
      color = ec;
    } else if (enemyResult.messages && enemyResult.messages.some(msg => msg.includes('missed'))) {
      message = `${enemyName} aggrieved with ${enemyMove.name}${at} but missed!`;
    } else {
      message = `${enemyName} used ${enemyMove.name}!`;
    }

    this.battleUI.addLogMessage(message, color);
    this._logEnemyExtras(enemyResult);
  },

  // Lines for a block or a counter, and the line when the enemy snaps out of confusion.
  _logEnemyExtras(enemyResult) {
    (enemyResult.messages || []).filter(msg => DEFENSE_LINE.test(msg)).forEach(msg => this.battleUI.addLogMessage(msg, '#fff'));
    (enemyResult.confusionAfter || []).forEach(msg => this.battleUI.addLogMessage(msg, logColor(this.combatSystem.enemy)));
  },

  // After the enemy's action: show the HP (a counter attack lands as its own beat), then win, lose or go on.
  _enemyPhaseDone({ counter = null, immediate = false } = {}) {
    const player = this.combatSystem.player;
    const enemy = this.combatSystem.enemy;

    const settle = () => {
      this.battleUI.updateCombatData({ player: this.combatSystem.player, enemy: this.combatSystem.enemy });
      if (enemy.hp <= 0 && this._enemyDown(enemy)) return;
      if (player.hp <= 0 && this._allyDown(player)) return;
      if (this.combatSystem.isSquad) this._noteFaints();
      if (immediate) this._nextInTurn();
      else this.battleUI.waitForInput(() => this._nextInTurn());
    };

    if (counter && counter.damage > 0) {
      // The player's HP first, then the counter as its own animation and its own HP change.
      this.battleUI.updateCombatData({ player, enemy: { ...enemy, hp: enemy.hp + counter.damage } });
      this.battleUI.playStrifeAnimation('avenge', { counter: true, didHit: true }, settle);
      return;
    }
    settle();
  },

  // Both sides have acted: end-of-turn effects (statuses, stage timers, the wind-up, regeneration), then the next player turn.
  _finishTurn() {
    this.turn = null;
    const enemy = this.combatSystem.enemy;
    const player = this.combatSystem.player;

    this.battleUI.clearMessages();
    // Every battler has acted: the fraymotif round-end hooks run before the end-of-turn effects (battleCombatRoundHooks.js).
    this.combatSystem.fireRoundEnd();
    const endOfTurnMessages = this.combatSystem.isSquad ? this.combatSystem.handleEndOfTurnSquad() : this.combatSystem.handleEndOfTurn();
    endOfTurnMessages.forEach(msg => this.battleUI.addLogMessage(msg, '#fff'));
    // Arrivals (reinforcements, Radio summons, the phase 3 fill) come in after the round's last action and end-of-turn effects.
    if (this.combatSystem.isSquad) {
      this.combatSystem.flushArrivals();
      this._flushRoundNotes('#fff');
    }
    // Residual damage and regen show as their own ticks, at the moment their log lines appear.
    this.battleUI.updateCombatData({ player, enemy }, { tick: true });
    this._saveCombatSnapshot();

    if (this.combatSystem.isSquad) {
      if (this._enemyDown(enemy) || this._allyDown(player)) return;
    } else {
      if (enemy.hp <= 0) {
        this._enemyWins();
        return;
      }
      if (player.hp <= 0) {
        this._playerLoses();
        return;
      }
    }

    // A boss that reached its threshold in this round changes phase before the next player turn.
    const start = () => {
      if (endOfTurnMessages.length > 0) this._beatThen(() => this._beginPlayerTurn());
      else this._beginPlayerTurn();
    };
    if (this._bossGate(start)) return;
    start();
  }
};
