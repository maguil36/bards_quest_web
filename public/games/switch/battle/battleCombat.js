// battleCombat.js: PokemonCombatSystem core (setup, turn order, stat and HP bookkeeping, combat end).
// Strife, move, damage, end-of-turn and turn-resolution methods live in battleCombat*.js helper modules and are
// mixed into the prototype below, so every method keeps its original name and `this` binding.

import { CHARACTER_STATS, WEAPON_DATABASE, DEFAULT_WEAPONS, STRIFE_OPTIONS, ENEMY_MOVES, ABILITIES } from './battleCombatData.js';
import { createFraymotifExecutor } from './battleCombatFrayMotif.js';
import { pickEnemyMoveIndex } from './battleAI.js';
import { damageMethods } from './battleCombatDamage.js';
import { movesMethods } from './battleCombatMoves.js';
import { strifeMethods } from './battleCombatStrife.js';
import { strifeStatusMethods } from './battleCombatStrifeStatus.js';
import { endTurnMethods } from './battleCombatEndTurn.js';
import { turnMethods } from './battleCombatTurns.js';

class PokemonCombatSystem {
  constructor(gameState) {
    this.gameState = gameState;
    this.inCombat = false;
    this.playerTurn = true;

    this.player = null;
    this.enemy = null;

    this.battleLog = [];
    this.turnCount = 0;

    this.playerLastMove = null;
    this.playerMoveUsageCount = {};

    this.delayedMoves = [];

    this.playerWeapon = null;
    this.playerWeaponDeck = [];
    this.playerBombsRemaining = 10;
    this.playerAbstainCharged = false;
    this.playerThrownBombs = [];
    this.playerFragmotifCharge = 0;
    this.playerStageModifiers = [];

    this.enemyStageModifiers = [];

    this.pendingActions = [];
    this.currentTurnData = null;

    this.fraymotifExecutor = createFraymotifExecutor(this);
  }

  initBattler(isPlayer, characterId, customEnemy = null) {
    const defaultStats = {
      hp: 100,
      maxHp: 100,
      attack: 50,
      defense: 50,
      specialAttack: 50,
      specialDefense: 50,
      speed: 50
    };

    const stages = {
      attack: 0,
      defense: 0,
      specialAttack: 0,
      specialDefense: 0,
      speed: 0,
      accuracy: 0,
      evasion: 0
    };

    if (isPlayer) {
      const baseStats = CHARACTER_STATS[characterId] || defaultStats;
      const savedHp = this.gameState.characters[characterId]?.currentHp;
      const currentHp = savedHp !== undefined ? savedHp : baseStats.hp;
      const savedCharge = this.gameState.characters[characterId]?.fraymotifCharge;
      const fraymotifCharge = savedCharge !== undefined ? Math.min(1000, savedCharge) : 0;

      return {
        id: characterId,
        ...baseStats,
        hp: currentHp,
        stages: { ...stages },
        ability: ABILITIES[characterId] || ABILITIES.opal,
        moves: STRIFE_OPTIONS[characterId] || STRIFE_OPTIONS.opal,
        weapon: DEFAULT_WEAPONS[characterId] || 'fist',
        weaponDeck: [DEFAULT_WEAPONS[characterId]],
        stageModifiers: [],
        fraymotifCharge: fraymotifCharge,
        critStage: 0,
        statusEffects: {},
        isPlayer: true
      };
    } else {
      if (customEnemy) {
        const baseStats = CHARACTER_STATS[customEnemy.id] || defaultStats;
        return {
          id: customEnemy.id || 'derseAgent',
          name: customEnemy.name || 'Derse Agent',
          level: baseStats.level ?? 50,
          hp: customEnemy.health ?? baseStats.hp,
          maxHp: customEnemy.maxHealth ?? baseStats.maxHp,
          attack: customEnemy.attack ?? baseStats.attack,
          defense: customEnemy.defense ?? baseStats.defense,
          specialAttack: customEnemy.specialAttack ?? baseStats.specialAttack,
          specialDefense: customEnemy.specialDefense ?? baseStats.specialDefense,
          speed: customEnemy.speed ?? baseStats.speed,
          stages: { ...stages },
          stageModifiers: [],
          critStage: 0,
          weapon: DEFAULT_WEAPONS[customEnemy.id] || null,
          ability: { name: 'None', effect: 'none' },
          moves: ENEMY_MOVES[customEnemy.id] || ENEMY_MOVES.derseAgent,
          statusEffects: {},
          isPlayer: false
        };
      }

      const baseStats = CHARACTER_STATS.derseAgent || defaultStats;
      return {
        id: 'derseAgent',
        name: 'Derse Agent',
        ...baseStats,
        stages: { ...stages },
        weapon: null,
        stageModifiers: [],
        critStage: 0,
        ability: { name: 'None', effect: 'none' },
        moves: ENEMY_MOVES.derseAgent,
        statusEffects: {},
        isPlayer: false
      };
    }
  }

  getPriority(battler, actionType, opponentAction = null) {
    let priority = 0;

    if (actionType === 'abjure' || actionType === 'apparate') {
      priority = 4;
    }

    if (battler.weapon) {
      const weapon = WEAPON_DATABASE[battler.weapon];
      if (weapon && weapon.ability === 'priority') {
        if (opponentAction && opponentAction.move) {
          if (opponentAction.move.type === 'physical') {
            priority += 1;
          }
        } else {
          priority += 1;
        }
      }
    }

    return priority;
  }

  determineActionOrder(playerAction, enemyAction) {
    const playerPriority = this.getPriority(this.player, playerAction.type, enemyAction);
    const enemyPriority = this.getPriority(this.enemy, enemyAction.type, playerAction);

    if (playerPriority !== enemyPriority) {
      return playerPriority > enemyPriority ? 'player' : 'enemy';
    }

    const playerSpeed = this.player.speed * this.getStatStageMultiplier(this.player.stages.speed);
    const enemySpeed = this.enemy.speed * this.getStatStageMultiplier(this.enemy.stages.speed);

    if (playerAction.type === 'adjudge') {
      const halvedPlayerSpeed = Math.floor(playerSpeed / 2);
      return halvedPlayerSpeed >= enemySpeed ? 'player' : 'enemy';
    }

    if (playerSpeed !== enemySpeed) {
      return playerSpeed > enemySpeed ? 'player' : 'enemy';
    }

    return Math.random() < 0.5 ? 'player' : 'enemy';
  }

  startCombat(enemy = null, player = null) {
    this.inCombat = true;
    this.playerTurn = true;
    this.turnCount = 0;
    this.battleLog = [];
    this.playerLastMove = null;
    this.playerMoveUsageCount = {};
    this.delayedMoves = [];

    const currentChar = player || this.gameState.getCurrentCharacter();
    this.player = this.initBattler(true, currentChar.id);
    this.enemy = this.initBattler(false, null, enemy);

    this.applyAbilityOnStart();
    this.addLog(`Battle started against ${this.enemy.name}!`);

    return {
      player: this.player,
      enemy: this.enemy
    };
  }

  applyAbilityOnStart() {
    if (this.player.ability.effect === 'enemyAccuracy') {
      this.enemy.stages.accuracy += (this.player.ability.value / 10);
      this.addLog(`${this.player.id}'s ${this.player.ability.name} lowered enemy accuracy!`);
    }

    if (this.player.ability.effect === 'evasionBoost') {
      this.player.stages.evasion += this.player.ability.value;
      this.addLog(`${this.player.id}'s ${this.player.ability.name} raised evasion!`);
    }

    if (this.player.ability.effect === 'startCombatLowerAttack') {
      this.enemy.stages.attack -= 1;
      this.addLog(`${this.player.id}'s ${this.player.ability.name} lowered enemy attack!`);
    }
  }

  getEffectiveSpeed(battler) {
    const speedMultiplier = this.getStatStageMultiplier(battler.stages.speed);
    return battler.speed * speedMultiplier;
  }

  chooseEnemyMoveIndex() {
    return pickEnemyMoveIndex(this.enemy, this.player);
  }

  endCombat(playerWon, finalMessages = []) {
    this.inCombat = false;

    finalMessages.forEach(msg => this.addLog(msg));

    if (playerWon) {
      this.addLog(`Victory! ${this.enemy.name} was defeated!`);
    } else {
      this.addLog(`${this.player.id} fainted!`);
      this.player.hp = 0;
    }

    if (this.gameState.characters[this.player.id]) {
      this.gameState.characters[this.player.id].currentHp = Math.max(0, this.player.hp);
      this.gameState.characters[this.player.id].fraymotifCharge = this.player.fraymotifCharge || 0;
      this.gameState.save();
    }

    return {
      type: 'combatEnd',
      won: playerWon,
      messages: finalMessages,
      log: this.battleLog
    };
  }

  addLog(message) {
    this.battleLog.push(message);
  }

  getMoves(characterId) {
    const moves = STRIFE_OPTIONS[characterId] || STRIFE_OPTIONS.opal;
    return moves.map(m => ({
      name: m.name,
      power: m.power,
      type: m.type
    }));
  }

  getStrifeOptions(characterId) {
    return STRIFE_OPTIONS[characterId] || STRIFE_OPTIONS.opal;
  }

  get playerHP() {
    return this.player ? this.player.hp : 0;
  }

  get playerMaxHP() {
    return this.player ? this.player.maxHp : 100;
  }

  get enemyHP() {
    return this.enemy ? this.enemy.hp : 0;
  }

  get enemyMaxHP() {
    return this.enemy ? this.enemy.maxHp : 100;
  }

  healCharacter(characterId) {
    if (this.gameState.characters[characterId]) {
      const maxHp = CHARACTER_STATS[characterId]?.maxHp || 100;
      this.gameState.characters[characterId].currentHp = maxHp;
      this.gameState.save();
      return true;
    }
    return false;
  }

  getNextAction() {
    if (this.pendingActions.length === 0) {
      return null;
    }
    return this.pendingActions.shift();
  }

  hasMoreActions() {
    return this.pendingActions.length > 0;
  }
}

Object.assign(PokemonCombatSystem.prototype, damageMethods, movesMethods, strifeMethods, strifeStatusMethods, endTurnMethods, turnMethods);

export { PokemonCombatSystem };
