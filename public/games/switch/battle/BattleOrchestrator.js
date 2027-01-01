// BattleOrchestrator.js: battle mode for the game orchestrator. Starts a battle from a combat config (music, controller
// hand-off) and ends it (fraymotif charge saved, 'battleEnd' fired).
import { BaseOrchestrator } from '../orchestration/BaseOrchestrator.js';
import { BattleState } from './BattleState.js';
import { getCombatantData } from './battleCombatData.js';

export class BattleOrchestrator extends BaseOrchestrator {
    constructor(game) {
        super();
        this.game = game;
        this.battleState = new BattleState();
        this.gameState = game.gameState;
        this.combatSystem = game.combatSystem;
        this.battleController = game.battleController;
    }

    startBattle(combatConfig) {
        if (!combatConfig.playerName || !combatConfig.enemyName) {
            console.error('Invalid combat config:', combatConfig);
            return;
        }

        const playerData = getCombatantData(combatConfig.playerName);
        if (combatConfig.playerLevel !== undefined) {
            playerData.level = combatConfig.playerLevel;
        }
        const enemyData = combatConfig.enemy && typeof combatConfig.enemy === 'object'
            ? combatConfig.enemy
            : getCombatantData(combatConfig.enemyName);

        if (!playerData || !enemyData) {
            console.error('Failed to resolve combatant data');
            return;
        }

        this.battleState.startBattle(playerData, enemyData, combatConfig.squad || null);
        this.isActive = true;

        if (this.game?.battleAudio) {
            this.game.battleAudio.playEnemyMusic(enemyData.id);
        } else {
            console.warn('[BattleOrchestrator] battleAudio NOT found!', {
                hasGame: !!this.game,
                hasBattleAudio: !!this.game?.battleAudio
            });
        }

        if (this.battleController) {
            this.battleController.startAgentCombat(combatConfig.agent || null, playerData, enemyData, combatConfig.squad || null);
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

        const summary = this.battleState.endBattle();

        this.emit('battleEnd', { won: playerWon, resetOnly, summary });
        this.isActive = false;
    }
}
