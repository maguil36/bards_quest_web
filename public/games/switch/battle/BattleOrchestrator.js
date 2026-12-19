// BattleOrchestrator.js: battle mode for the game orchestrator. Starts a battle from a combat config (music, events,
// controller hand-off) and ends it (fraymotif charge saved, callbacks and events fired).
import { BaseOrchestrator } from '../orchestration/BaseOrchestrator.js';
import { BattleState } from './BattleState.js';
import { getCombatantData } from './battleCombatData.js';

export class BattleOrchestrator extends BaseOrchestrator {
    constructor(config) {
        super();

        if (config.game) {
            this.game = config.game;
            this.battleState = new BattleState({
                spawnPosition: { x: config.game.playerStartX, y: config.game.playerStartY }
            });
            this.gameState = config.game.gameState;
            this.combatSystem = config.game.combatSystem;
            this.battleUI = config.game.battleUI;
            this.battleController = config.game.battleController;
        } else {
            this.battleState = config.battleState || new BattleState({
                spawnPosition: config.spawnPosition || { x: 0, y: 0 },
                canEscape: config.canEscape
            });

            this.gameState = config.gameState;
            this.combatSystem = config.combatSystem;
            this.battleUI = config.battleUI;

            this.callbacks = {
                onVictory: config.onVictory || (() => {}),
                onDefeat: config.onDefeat || (() => {}),
                onEscape: config.onEscape || (() => {})
            };

            if (config.battleController) {
                this.battleController = config.battleController;
            }
        }
    }

    initialize() {
        super.initialize();
    }

    startBattle(combatConfig) {
        let playerData, enemyData;

        if (typeof combatConfig === 'string') {
            playerData = getCombatantData(combatConfig);
            enemyData = getCombatantData('derseAgent');
        } else if (combatConfig.playerName && combatConfig.enemyName) {
            playerData = getCombatantData(combatConfig.playerName);
            if (combatConfig.playerLevel !== undefined) {
                playerData.level = combatConfig.playerLevel;
            }
            enemyData = combatConfig.enemy && typeof combatConfig.enemy === 'object'
                ? combatConfig.enemy
                : getCombatantData(combatConfig.enemyName);
        } else if (combatConfig.player) {
            if (typeof combatConfig.player === 'string') {
                playerData = getCombatantData(combatConfig.player);
            } else {
                playerData = {
                    id: combatConfig.player.id,
                    name: combatConfig.player.name,
                    health: combatConfig.player.currentHp || combatConfig.player.health,
                    maxHealth: combatConfig.player.maxHp || combatConfig.player.maxHealth || 100,
                    attack: combatConfig.player.attack || 70,
                    defense: combatConfig.player.defense || 60,
                    moves: combatConfig.player.moves
                };
            }

            if (combatConfig.enemy) {
                if (typeof combatConfig.enemy === 'string') {
                    enemyData = getCombatantData(combatConfig.enemy);
                } else {
                    enemyData = combatConfig.enemy;
                }
            } else {
                enemyData = getCombatantData('derseAgent');
            }
        } else {
            console.error('Invalid combat config:', combatConfig);
            return;
        }

        if (!playerData || !enemyData) {
            console.error('Failed to resolve combatant data');
            return;
        }

        this.battleState.startBattle(playerData, enemyData, combatConfig.agent || null, combatConfig.squad || null);
        this.isActive = true;

        if (this.game?.battleAudio) {
            this.game.battleAudio.playEnemyMusic(enemyData.id);
        } else {
            console.warn('[BattleOrchestrator] battleAudio NOT found!', {
                hasGame: !!this.game,
                hasBattleAudio: !!this.game?.battleAudio
            });
        }

        this.emit('battleStart', { player: playerData, enemy: enemyData });

        if (this.battleController) {
            this.battleController.startAgentCombat(combatConfig.agent || null, playerData, enemyData, combatConfig.squad || null);
        }
    }

    update(deltaTime) {
        if (!this.isActive || !this.battleState.isInCombat()) return;
    }

    render(ctx) {
        if (!this.isActive || !this.battleState.isInCombat()) return;
    }

    executeEnemyTurn() {
        if (this.battleController) {
            this.battleController.executeEnemyTurn();
        }
    }

    endBattle(playerWon, resetOnly = false) {
        if (this.combatSystem && this.combatSystem.player && this.gameState) {
            // Every ally of a squad battle keeps their own charge (the acting pair is only whoever played last).
            const fighters = this.combatSystem.isSquad ? this.combatSystem.allies : [this.combatSystem.player];
            for (const fighter of fighters) {
                if (this.gameState.characters[fighter.id]) {
                    this.gameState.characters[fighter.id].fraymotifCharge = Math.min(1000, fighter.fraymotifCharge || 0);
                }
            }
        }

        const summary = this.battleState.endBattle({ won: playerWon, escaped: resetOnly });

        this.emit('battleEnd', { won: playerWon, resetOnly, summary });
        this.isActive = false;

        if (this.callbacks) {
            if (playerWon) {
                this.callbacks.onVictory(summary);
            } else if (!resetOnly) {
                this.callbacks.onDefeat(summary);
            } else {
                this.callbacks.onEscape();
            }
        }
    }

    isInCombat() {
        return this.battleState.isInCombat();
    }

    getBattleSnapshot() {
        return this.battleState.getBattleSnapshot();
    }

    pause() {
        super.pause();
    }

    resume() {
        super.resume();
    }
}
