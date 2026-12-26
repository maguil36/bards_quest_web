// battleCombat.js: PokemonCombatSystem core (setup, turn order, stat and HP bookkeeping, combat end).
// Strife, move, damage, end-of-turn and turn-resolution methods live in battleCombat*.js helper modules and are
// mixed into the prototype below, so every method keeps its original name and `this` binding.

import { CHARACTER_STATS, DEFAULT_WEAPONS, STRIFE_OPTIONS, ABILITIES } from './battleCombatData.js';
import { createFraymotifExecutor } from './battleCombatFrayMotif.js';
import { pickEnemyMoveIndex, takePlannedMoveIndex } from './battleAI.js';
import { damageMethods } from './battleCombatDamage.js';
import { movesMethods } from './battleCombatMoves.js';
import { strifeMethods } from './battleCombatStrife.js';
import { strifeStatusMethods } from './battleCombatStrifeStatus.js';
import { endTurnMethods } from './battleCombatEndTurn.js';
import { turnMethods } from './battleCombatTurns.js';
import { blockMethods } from './battleCombatBlocks.js';
import { confusionMethods } from './battleCombatConfusion.js';
import { roundHookMethods } from './battleCombatRoundHooks.js';
import { windUpMethods } from './battleCombatWindUp.js';
import { enemyItemMethods } from './battleCombatEnemyItems.js';
import { bossMethods } from './battleCombatBoss.js';
import { ddMethods } from './battleBossDD.js';
import { jackMethods } from './battleBossJack.js';
import { enemyKitMoves } from './battleEnemyItems.js';
import { getActionPriority, resolveTurnOrder } from './battleTurnOrder.js';
import { squadMethods } from './battleCombatSquad.js';
import { battlerName } from './battleNames.js';

class PokemonCombatSystem {
  constructor(gameState) {
    this.gameState = gameState;
    this.inCombat = false;
    this.playerTurn = true;

    // The acting / targeted pair. In a squad battle (battleCombatSquad.js) they are swapped before every action.
    this.player = null;
    this.enemy = null;
    this.allies = [];
    this.enemies = [];

    this.battleLog = [];
    this.turnCount = 0;

    this.playerLastMove = null;
    this.playerMoveUsageCount = {};

    this.delayedMoves = [];
    this.blockStreak = 0;

    this.playerWeapon = null;
    this.playerWeaponDeck = [];
    this.playerFragmotifCharge = 0;
    this.playerStageModifiers = [];

    this.enemyStageModifiers = [];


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

      // The equipped weapon and strife deck come from the GameState (Isabela's axe, Alexis's axe swap). A resumed
      // fight (pendingCombat) rebuilds them the same way, so the weapon is not stored in the snapshot.
      const weapon = this.gameState.getEquippedWeapon?.(characterId) || DEFAULT_WEAPONS[characterId] || 'fist';
      return {
        id: characterId,
        ...baseStats,
        hp: currentHp,
        stages: { ...stages },
        // Victor has no combat ability (no entry in ABILITIES); he must not inherit Opal's Teleport.
        ability: ABILITIES[characterId] || { name: 'None', effect: 'none' },
        moves: STRIFE_OPTIONS[characterId] || STRIFE_OPTIONS.opal,
        weapon: weapon,
        weaponDeck: this.gameState.getWeaponDeck?.(characterId) || [weapon],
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
          moves: enemyKitMoves(customEnemy.id) || enemyKitMoves('derseAgent'),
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
        moves: enemyKitMoves('derseAgent'),
        statusEffects: {},
        isPlayer: false
      };
    }
  }

  // Priority of one action (see battleTurnOrder.js). actionType is a strife id, 'move' or 'fraymotif' (or a full action
  // object); opponentAction is the action it faces (the Polearm's +1 depends on it).
  getPriority(battler, actionType, opponentAction = null) {
    const action = typeof actionType === 'string' ? { type: actionType } : actionType;
    return getActionPriority(battler, action, opponentAction, this.turnOrderContext());
  }

  turnOrderContext() {
    return { getWeapon: (b) => this.getWeapon(b), getSpeed: (b) => this.getEffectiveSpeed(b) };
  }

  // The acting order for the chosen actions: ['player', 'enemy'] or ['enemy', 'player']. Priority first, then effective
  // speed, exact ties random. Actions are { type, move?, priority? } (battleTurnOrder.js).
  planTurnOrder(playerAction, enemyAction, rng = Math.random) {
    return resolveTurnOrder([
      { id: 'player', side: 'player', battler: this.player, action: playerAction },
      { id: 'enemy', side: 'enemy', battler: this.enemy, action: enemyAction }
    ], this.turnOrderContext(), rng).map(e => e.side);
  }

  // Who acts first: 'player' or 'enemy'.
  determineActionOrder(playerAction, enemyAction) {
    return this.planTurnOrder(playerAction, enemyAction)[0];
  }

  // `squad` (optional) makes it a party / squad battle: { allyIds: [extra ally character ids], enemies: [extra enemy data] }.
  startCombat(enemy = null, player = null, squad = null) {
    this.inCombat = true;
    this.playerTurn = true;
    this.turnCount = 0;
    this.battleLog = [];
    this.playerLastMove = null;
    this.playerMoveUsageCount = {};
    this.delayedMoves = [];
    this.blockStreak = 0;
    // Squad rounds (the Dignitary's reinforcements, the guards' shield rotation) and the round's physical and called-shot flags.
    this.squadRound = 0;
    this.ladyRound = false;
    this.calledTarget = null;

    const currentChar = player || this.gameState.getCurrentCharacter();
    this.player = this.initBattler(true, currentChar.id);
    this.enemy = this.initBattler(false, null, enemy);
    this.allies = [this.player];
    this.enemies = [this.enemy];
    this.attachEnemyGroup(this.enemy);
    this.isSquad = false;
    if (squad) this.addSquad(squad);

    this.applyAbilityOnStart();
    this.addLog(`Battle started against ${this.enemy.name}!`);

    return {
      player: this.player,
      enemy: this.enemy
    };
  }

  // Each ally's battle-start ability: the enemy effects reach every enemy, the self effect applies once.
  applyAbilityOnStart() {
    for (const ally of this.allies) {
      if (ally.ability.effect === 'enemyAccuracy') {
        this.enemies.forEach(foe => { foe.stages.accuracy += (ally.ability.value / 10); });
        this.addLog(`${battlerName(ally)}'s ${ally.ability.name} lowered enemy accuracy!`);
      }

      if (ally.ability.effect === 'evasionBoost') {
        ally.stages.evasion += ally.ability.value;
        this.addLog(`${battlerName(ally)}'s ${ally.ability.name} raised evasion!`);
      }

      if (ally.ability.effect === 'startCombatLowerAttack') {
        this.enemies.forEach(foe => { foe.stages.attack -= 1; });
        this.addLog(`${battlerName(ally)}'s ${ally.ability.name} lowered enemy attack!`);
      }
    }
  }

  getEffectiveSpeed(battler) {
    const speedMultiplier = this.getStatStageMultiplier(battler.stages.speed);
    // A boss's phase can slow it (Hegemonic Brute's armor phase: flags.speedMult).
    const phaseMultiplier = this.isBossBattler(battler) ? (this.bossPhaseDef(battler).flags.speedMult || 1) : 1;
    return battler.speed * speedMultiplier * phaseMultiplier;
  }

  // Uses the move planned at the start of the player's turn (see BattleAI.planEnemyMove) when there is one.
  chooseEnemyMoveIndex() {
    const planned = takePlannedMoveIndex(this.enemy);
    return planned !== null ? planned : pickEnemyMoveIndex(this.enemy, this.player);
  }

  endCombat(playerWon, finalMessages = []) {
    this.inCombat = false;

    finalMessages.forEach(msg => this.addLog(msg));

    if (playerWon) {
      this.addLog(`Victory! ${this.enemy.name} was defeated!`);
    } else {
      this.addLog(`${battlerName(this.player)} fainted!`);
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

  healCharacter(characterId) {
    if (this.gameState.characters[characterId]) {
      const maxHp = CHARACTER_STATS[characterId]?.maxHp || 100;
      this.gameState.characters[characterId].currentHp = maxHp;
      this.gameState.save();
      return true;
    }
    return false;
  }

}

Object.assign(PokemonCombatSystem.prototype, bossMethods, ddMethods, jackMethods, damageMethods, movesMethods, strifeMethods, strifeStatusMethods, endTurnMethods, turnMethods, blockMethods, confusionMethods, windUpMethods, enemyItemMethods, squadMethods, roundHookMethods);

export { PokemonCombatSystem };
