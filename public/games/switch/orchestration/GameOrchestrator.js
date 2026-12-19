// GameOrchestrator.js: switches between map, battle, dialogue and minigame modes, wires their events, handles XP, save, load and reset.
import { BaseOrchestrator } from './BaseOrchestrator.js';
import { MapOrchestrator } from '../map/MapOrchestrator.js';
import { BattleOrchestrator } from '../battle/BattleOrchestrator.js';
import { DialogueOrchestrator } from '../dialogue/DialogueOrchestrator.js';
import { CHARACTER_STATS, getCombatantData } from '../battle/battleCombatData.js';
import { pickBattleAllies, squadFightData } from '../battle/battleSquad.js';
import { isBoss, bossPartyScale, BOSS_DEFS } from '../battle/battleBossData.js';
import { SYLLADEX_ITEMS } from '../map/sylladex/items.js';
import { debugLog } from '../constants.js';

const BOSS_TYPES = ['dd', 'ss', 'hb', 'cd'];

export class GameOrchestrator extends BaseOrchestrator {
    constructor(game) {
        super();
        this.game = game;
        this.on('modeChanged', (mode) => debugLog('mode', mode));
        this.currentMode = 'map';
        
        this.mapOrchestrator = new MapOrchestrator(game);
        this.battleOrchestrator = new BattleOrchestrator({ game: game });
        this.dialogueOrchestrator = new DialogueOrchestrator(game);
        
        this.setupEventListeners();
    }

    setupEventListeners() {
        this.mapOrchestrator.on('combatTriggered', (agent) => {
            this.onCombatTriggered(agent);
        });
        
        this.mapOrchestrator.on('dialogueRequested', (npcId) => {
            this.switchToDialogueMode(npcId);
        });
        
        this.mapOrchestrator.on('questCompleted', (questId) => {
            this.onQuestCompleted(questId);
        });
        
        this.battleOrchestrator.on('battleEnd', (result) => {
            this.onCombatEnded(result);
        });
        
        this.dialogueOrchestrator.on('dialogueEnd', (npcId) => {
            this.onDialogueEnded();
        });
        
        this.dialogueOrchestrator.on('minigameRequested', (targetChar) => {
            this.onMinigameRequested(targetChar);
        });
    }

    initialize() {
        super.initialize();
        this.mapOrchestrator.initialize();
        this.battleOrchestrator.initialize();
        this.dialogueOrchestrator.initialize();
        this.currentMode = 'map';
    }

    start() {
        this.isActive = true;
        this.currentMode = 'map';
        this.mapOrchestrator.resume();
    }

    pause() {
        super.pause();
        this.mapOrchestrator.pause();
        this.battleOrchestrator.pause();
        this.dialogueOrchestrator.pause();
    }

    resume() {
        super.resume();
        if (this.currentMode === 'map') {
            this.mapOrchestrator.resume();
        } else if (this.currentMode === 'battle') {
            this.battleOrchestrator.resume();
        } else if (this.currentMode === 'dialogue') {
            this.dialogueOrchestrator.resume();
        }
    }

    update(deltaTime) {
        if (!this.isActive) return;

        if (this.game.logicPuzzle && this.game.logicPuzzle.active) {
            this.game.logicPuzzle.update();
            return;
        }

        if (this.game.inMiniGame && this.game.miniGame) {
            this.game.miniGame.update();
            return;
        }

        // The Alchemizer window and the "Which axe?" list pause the map (guards included), so nothing can spot the player while one is open.
        if (this.currentMode === 'map' && (this.game.alchemizerUI?.isOpen() || this.dialogueOrchestrator.axePickUI?.isOpen())) return;

        if (this.currentMode === 'map' && !this.game.inCombat && (!this.game.showingDialogue || this.game.isEncounterDialogue)) {
            this.mapOrchestrator.update(deltaTime);
        } else if (this.currentMode === 'battle' && this.game.inCombat) {
            this.battleOrchestrator.update(deltaTime);
        } else if (this.currentMode === 'dialogue' && this.game.showingDialogue) {
            this.dialogueOrchestrator.update(deltaTime);
            this.mapOrchestrator.updateNPCAnimations();
        }
    }

    render(ctx) {
        if (!this.isActive) return;
    }

    switchToMapMode() {
        this.currentMode = 'map';
        this.game.inCombat = false;
        this.game.showingDialogue = false;
        this.game.inMiniGame = false;

        this.battleOrchestrator.pause();
        this.dialogueOrchestrator.pause();
        this.mapOrchestrator.resume();

        if (this.game.battleAudio) {
            this.game.battleAudio.stopMusic();
        }

        if (this.game.audioManager) {
            const currentChar = this.game.gameState.getCurrentCharacter();
            this.game.audioManager.playCharacterMusic(currentChar.id);
        }

        this.emit('modeChanged', 'map');
    }

    switchToBattleMode(agent) {
        this.currentMode = 'battle';

        this.mapOrchestrator.pause();
        this.dialogueOrchestrator.pause();

        if (this.game.audioManager) {
            this.game.audioManager.stopMusic();
            this.game.audioManager.stopEncounterMusic();
        }

        const currentChar = this.game.gameState.getCurrentCharacter();
        const enemyName = agent.type || 'derseAgent';
        const pc = this.game.gameState.pendingCombat;
        const isRestore = pc && pc.agentKey === `${agent.spawnX}_${agent.spawnY}`;

        // A boss counts as entered as soon as its battle starts (tyson_5), win or lose.
        if (BOSS_TYPES.includes(enemyName)) {
            if (!this.game.gameState.bossesEntered) {
                this.game.gameState.bossesEntered = {};
            }
            this.game.gameState.bossesEntered[enemyName] = true;
        }

        // Followers on this floor within 6 tiles join (battle/battleSquad.js); the guard's `squad` fights beside it.
        // A restored fight keeps the allies and squad it was saved with.
        // A solo guard (Jack Noir) fights alone: no followers join, and nothing is restored from a save.
        const allyIds = agent.solo ? [] : (isRestore && Array.isArray(pc.allyIds) ? pc.allyIds : pickBattleAllies(this.game));
        const fight = squadFightData([enemyName, ...(agent.squad || [])], getCombatantData, agent.squadHp, agent.leaderHp);
        // A boss's HP follows the party's size (battleBossData.js BOSS_PARTY_HP); a restored fight keeps the saved HP.
        const partyScale = !isRestore && isBoss(enemyName) ? bossPartyScale(enemyName, allyIds.length + 1) : 1;
        if (fight[0] && partyScale !== 1) { fight[0].health = Math.round(fight[0].health * partyScale); fight[0].maxHealth = Math.round(fight[0].maxHealth * partyScale); }
        const squadEnemies = fight.slice(1);
        if (isRestore && Array.isArray(pc.squadEnemies)) {
            squadEnemies.forEach((data, i) => {
                const saved = pc.squadEnemies[i];
                if (saved && saved.id === data.id) { data.health = saved.hp; data.maxHealth = saved.maxHp; }
            });
        }
        // The map guard's own HP is scaled with its squad (a restored fight keeps the saved HP).
        const guardScaled = !isRestore && (squadEnemies.length || agent.leaderHp !== 1 || partyScale !== 1) && fight[0]
            ? { id: enemyName, name: fight[0].name, health: fight[0].health, maxHealth: fight[0].maxHealth } : null;

        this.battleOrchestrator.startBattle({
            squad: allyIds.length || squadEnemies.length ? { allyIds, enemies: squadEnemies } : null,
            playerName: currentChar.id,
            playerLevel: this.game.gameState.levels[currentChar.id] || 100,
            enemyName: enemyName,
            agent: agent,
            ...(guardScaled ? { enemy: guardScaled } : {}),
            ...(isRestore && pc.enemyHp != null ? {
                enemy: {
                    id: enemyName,
                    name: enemyName,
                    health: pc.enemyHp,
                    maxHealth: pc.enemyMaxHp
                }
            } : {})
        });

        // A spire sentry fight is never saved (the sentry is not saved either), so a reload mid-fight just reposts it.
        this.game.battleVsSentry = !!agent.sentry;
        if (!isRestore && !agent.sentry) {
            this.game.gameState.pendingCombat = {
                agentKey: `${agent.spawnX}_${agent.spawnY}`,
                enemyId: enemyName,
                playerCharacterId: currentChar.id
            };
            this.game.gameState.save();
        }

        this.emit('modeChanged', 'battle');
    }

    switchToDialogueMode(npcId) {
        this.currentMode = 'dialogue';
        this.game.showingDialogue = true;

        this.mapOrchestrator.pause();
        this.dialogueOrchestrator.startDialogue(npcId);

        this.emit('modeChanged', 'dialogue');
    }

    showInteractionMenu(npcId) {
        this.currentMode = 'dialogue';
        this.game.showingDialogue = true;

        this.mapOrchestrator.pause();
        this.dialogueOrchestrator.showInteractionMenuMode(npcId);

        this.emit('modeChanged', 'dialogue');
    }

    switchToEncounterDialogueMode(agent) {
        this.currentMode = 'dialogue';
        this.game.showingDialogue = true;

        this.mapOrchestrator.pause();
        this.dialogueOrchestrator.startEncounterDialogue(agent);

        this.emit('modeChanged', 'dialogue');
    }

    switchToMinigameMode(gameType) {
        this.currentMode = 'minigame';
        this.game.inMiniGame = true;
        
        this.mapOrchestrator.pause();
        this.battleOrchestrator.pause();
        this.dialogueOrchestrator.pause();
        
        this.emit('modeChanged', 'minigame');
    }

    switchCharacter(characterId) {
        const success = this.game.switchToCharacter(characterId);
        if (success) {
            this.emit('characterSwitched', characterId);
        }
        return success;
    }

    getCurrentCharacter() {
        return this.game.gameState.getCurrentCharacter();
    }

    unlockCharacter(characterId) {
        this.game.gameState.unlockCharacter(characterId);
        this.emit('characterUnlocked', characterId);
    }

    saveGame() {
        this.game.gameState.save();
        this.emit('gameSaved');
    }

    loadGame() {
        this.game.gameState.load();
        this.emit('gameLoaded');
    }

    resetGame() {
        this.game.gameState.reset();
        this.emit('gameReset');
    }

    getGameState() {
        return this.game.gameState;
    }

    getPlayerPosition() {
        return {
            x: this.game.player.x,
            y: this.game.player.y
        };
    }

    isSystemBusy() {
        return this.game.inCombat || this.game.showingDialogue || this.game.inMiniGame;
    }

    onCombatTriggered(agent) {
        if (this.game.inCombat || this.game.showingDialogue) return;
        
        this.switchToBattleMode(agent);
        this.emit('combatStarted', agent);
    }

    onCombatEnded(result) {
        const { won, resetOnly, summary } = result;
        const sentryFight = !!this.game.battleVsSentry;
        this.game.battleVsSentry = false;
        let gristText = '';

        if (won && !resetOnly) {
            // A guard's drop (gameState.dropGuardItem, on its first win): the line shows at the guard's tile.
            const drop = this.game.gameState.lastDrop;
            if (drop) {
                this.game.gameState.lastDrop = null;
                const name = BOSS_DEFS[drop.boss]?.name || drop.boss;
                const itemName = SYLLADEX_ITEMS[drop.item]?.name || drop.item;
                this.game.showFloatingText?.(drop.px, drop.py - 20, `${name} dropped the ${itemName}!`, '#e0b060');
            }
            if (this.game.currentAgentInCombat) {
                // Keyed by spawn point, as game.js and gameState.defeatAgent expect. Transient walkers aren't saved.
                const agent = this.game.currentAgentInCombat;
                const agentKey = `${agent.spawnX}_${agent.spawnY}`;
                if (!agent.transient && !this.game.gameState.defeatedAgents.includes(agentKey)) {
                    this.game.gameState.defeatedAgents.push(agentKey);
                }
                this.game.currentAgentInCombat.defeated = true;
                this.game.currentAgentInCombat.chasing = false;
                this.game.currentAgentInCombat.alerted = false;
            }

            // A sentry comes back every time, so beating one pays no XP, counts for no quest and drops nothing.
            if (!sentryFight && summary && summary.enemy && summary.playerCharacter) {
                const enemyId = summary.enemy.id;
                const playerId = summary.playerCharacter.id;
                const enemyStats = CHARACTER_STATS[enemyId];

                // A squad fight pays the XP of every enemy in it, to you and to each ally who fought.
                const xpTotal = this.battleXp(summary);
                if (xpTotal > 0) {
                    this.awardXP(playerId, xpTotal);
                    (summary.squad?.allyIds || []).forEach(id => this.awardXP(id, xpTotal));
                }

                if (this.game.questLogic) {
                    const isBoss = BOSS_TYPES.includes(enemyId);

                    if (!this.game.gameState.enemiesDefeatedBy) {
                        this.game.gameState.enemiesDefeatedBy = {};
                    }
                    if (!this.game.gameState.enemiesDefeatedBy[playerId]) {
                        this.game.gameState.enemiesDefeatedBy[playerId] = 0;
                    }
                    this.game.gameState.enemiesDefeatedBy[playerId]++;

                    if (isBoss) {
                        if (!this.game.gameState.bossesDefeated) {
                            this.game.gameState.bossesDefeated = {};
                        }
                        const bossKey = enemyId.toLowerCase();
                        this.game.gameState.bossesDefeated[bossKey] = true;
                    }

                    this.game.questLogic.autoCompleteAllQuests();

                    if (this.game.updateQuestUI) {
                        this.game.updateQuestUI();
                    }
                }
            }

            gristText = sentryFight ? '' : this.game.gameState.battleGristDrop(BOSS_TYPES.includes(summary?.enemy?.id));
            this.game.gameState.save();
        }

        // A reset end (Tyson's abscond, APPARATE) is not a win, so the fight stays pending
        // unless it's cleared here. Otherwise a reload would restart it.
        if (resetOnly) {
            this.game.gameState.pendingCombat = null;
            this.game.gameState.save();
        }

        this.game.playerFrozen = false;
        this.game.isEncounterDialogue = false;

        this.switchToMapMode();

        if (won && !resetOnly) {
            // A character at the level cap (100) gains no XP, so the popup says "Victory!" like a sentry fight.
            const gs = this.game.gameState;
            const maxed = (gs?.levels?.[gs?.currentCharacter] || 1) >= 100;
            const xp = sentryFight || maxed ? 0 : this.battleXp(summary);
            if (gristText) this.game.showFloatingText(
                this.game.player.x + this.game.player.width / 2,
                this.game.player.y - 44,
                gristText,
                '#d85221'
            );
            this.game.showFloatingText(
                this.game.player.x + this.game.player.width / 2,
                this.game.player.y - 24,
                xp ? `+${xp.toLocaleString()} XP` : 'Victory!',
                '#FFD700'
            );
        }
        this.emit('combatEnded', { won, resetOnly });
    }

    // The XP a won battle pays: the guard's drop plus the drop of every enemy of its squad.
    battleXp(summary) {
        const drop = (e) => CHARACTER_STATS[e?.id]?.xpDrop || 0;
        return drop(summary?.enemy) + (summary?.squad?.enemies || []).reduce((sum, e) => sum + drop(e), 0);
    }

    awardXP(characterId, xpAmount) {
        const currentXP = this.game.gameState.xp[characterId] || 0;
        const currentLevel = this.game.gameState.levels[characterId] || 1;

        const newXP = currentXP + xpAmount;
        this.game.gameState.xp[characterId] = newXP;

        // XP is cumulative, so one win can cross several thresholds (e.g. a big drop at level 98).
        let level = currentLevel;
        while (level < 100 && newXP >= this.calculateXpForLevel(level + 1)) {
            this.levelUp(characterId);
            level++;
        }

        if (level > currentLevel) {
            if (!this.game.gameState.characterLevels) {
                this.game.gameState.characterLevels = {};
            }
            this.game.gameState.characterLevels[characterId] = level;

            if (this.game.questLogic) {
                this.game.questLogic.autoCompleteAllQuests();

                if (this.game.updateQuestUI) {
                    this.game.updateQuestUI();
                }
            }
        }

    }

    calculateXpForLevel(level) {
        return Math.floor(Math.pow(level, 3));
    }

    levelUp(characterId) {
        const currentLevel = this.game.gameState.levels[characterId] || 1;
        const newLevel = currentLevel + 1;

        if (newLevel > 100) return;

        this.game.gameState.levels[characterId] = newLevel;

        const charStats = CHARACTER_STATS[characterId];
        if (charStats) {
            const statGrowth = {
                hp: Math.floor(charStats.maxHp / 100),
                attack: Math.floor(charStats.attack / 100),
                defense: Math.floor(charStats.defense / 100),
                specialAttack: Math.floor(charStats.specialAttack / 100),
                specialDefense: Math.floor(charStats.specialDefense / 100),
                speed: Math.floor(charStats.speed / 100)
            };

            if (!this.game.gameState.characters[characterId].statGrowth) {
                this.game.gameState.characters[characterId].statGrowth = {
                    hp: 0,
                    attack: 0,
                    defense: 0,
                    specialAttack: 0,
                    specialDefense: 0,
                    speed: 0
                };
            }

            this.game.gameState.characters[characterId].statGrowth.hp += statGrowth.hp;
            this.game.gameState.characters[characterId].statGrowth.attack += statGrowth.attack;
            this.game.gameState.characters[characterId].statGrowth.defense += statGrowth.defense;
            this.game.gameState.characters[characterId].statGrowth.specialAttack += statGrowth.specialAttack;
            this.game.gameState.characters[characterId].statGrowth.specialDefense += statGrowth.specialDefense;
            this.game.gameState.characters[characterId].statGrowth.speed += statGrowth.speed;
        }

    }

    onDialogueStarted(npcId) {
        this.emit('dialogueStarted', npcId);
    }

    onDialogueEnded() {
        this.game.showingDialogue = false;

        if (this.game.isEncounterDialogue && this.game.encounteringAgent) {
            const agent = this.game.encounteringAgent;
            this.game.encounteringAgent = null;
            this.game.isEncounterDialogue = false;
            this.switchToBattleMode(agent);
        } else {
            this.switchToMapMode();
        }

        // A pending ending (a switch to Victor, see switchToCharacter) starts once the dialogue has closed.
        if (this.game.endingPending) this.game.startFinalEnding();

        this.emit('dialogueEnded');
    }

    onQuestCompleted(questId) {
        this.emit('questCompleted', questId);
    }

    onCharacterSwitched(newChar) {
        this.emit('characterSwitched', newChar);
    }

    onMinigameRequested(targetChar) {
        this.game.dialogueManager.pendingSwitch = targetChar;
        this.game.startSwitchMiniGame();
        this.emit('minigameRequested', targetChar);
    }





    destroy() {
        super.destroy();
        this.mapOrchestrator.destroy();
        this.battleOrchestrator.destroy();
        this.dialogueOrchestrator.destroy();
    }
}
