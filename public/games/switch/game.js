// game.js: SwitchGame core (constructor, init, main loop, update and render). Input, world and floor loading, stairs,
// agents, character switching, UI panels, dialogue and mini-game glue live in game*.js helper modules that are mixed
// into SwitchGame.prototype below, so every method keeps its original name and `this` binding.
import { SPAWNS, SPAWN_FACING } from './map/mapData.js';
import { PokemonCombatSystem } from './battle/battleCombat.js';
import { EndingManager } from './map/mapEnding.js';
import { BattleController } from './battle/battleController.js';
import { BattleUI } from './battle/battleUI.js';
import { BattleAudio } from './battle/BattleAudio.js';
import { MapInteractions } from './map/mapInteractions.js';
import { MapSignals } from './map/mapSignals.js';
import { resetPuzzlesOutOfView } from './map/mapPuzzleReset.js';
import { MapAI } from './map/mapAI.js';
import { MapSentries } from './map/mapSentries.js';
import { MapQuests } from './map/mapQuests.js';
import { MapCharacterStatsUI } from './map/mapCharacterStatsUI.js';
import { MapQuestLogUI } from './map/mapQuestLogUI.js';
import { MapQuestLogic } from './map/mapQuestLogic.js';
import { MapAlchemizerUI } from './map/mapAlchemizerUI.js';
import { StrifeBridge } from './map/mapStrifeBridge.js';
import { GAME_CONSTANTS } from './constants.js';
import { CHARACTERS, GameState } from './map/mapCharacters.js';
import { GameOrchestrator } from './orchestration/GameOrchestrator.js';
import { gameInputMethods } from './gameInput.js';
import { gameWorldMethods } from './gameWorld.js';
import { gameStairsMethods } from './gameStairs.js';
import { gameAgentsMethods } from './gameAgents.js';
import { gameCharactersMethods } from './gameCharacters.js';
import { gameUIMethods } from './gameUI.js';
import { gameDialogueMethods } from './gameDialogue.js';
import { gameMiniGamesMethods } from './gameMiniGames.js';
import { clearTrail } from './map/mapLine.js';
import { ensureOpalReachable } from './map/mapOpalLock.js';
import { refreshGristTorrents } from './map/mapGristTorrent.js';
import { setupFloorItems } from './map/mapFloorItems.js';

class SwitchGame {
    constructor() {
        try {
            this.canvas = document.getElementById('gameCanvas');
            if (!this.canvas) {
                throw new Error('❌ Canvas element not found! Check HTML for id="gameCanvas"');
            }

            this.ctx = this.canvas.getContext('2d');
            if (!this.ctx) {
                throw new Error('❌ Could not get 2D context from canvas');
            }

            this.ctx.imageSmoothingEnabled = false;

            this.gameState = new GameState();

            this.npcs = []; // will be built dynamically in init()
            this.characters = CHARACTERS;

            this.dialogueManager = new DialogueManager(this.gameState, this.npcs, this);

            this.audioManager = new AudioManager();

            this.miniGame = new NicholasMiniGame(
                this.canvas,
                this.ctx,
                this.gameState,
                (success) => this.onMiniGameComplete(success)
            );

            this.logicPuzzle = new LogicPuzzleMiniGame(
                this.canvas,
                this.ctx,
                this.gameState,
                (success) => this.onLogicPuzzleComplete(success)
            );

            this.combatSystem = new PokemonCombatSystem(this.gameState);
            this.gameState.combatSystem = this.combatSystem;

            this.battleUI = new BattleUI(this.gameState);

            this.battleAudio = new BattleAudio();
            // One volume for all music: the settings slider and mute drive the battle music and jingle too.
            this.audioManager.onVolumeChange((v, muted) => {
                this.battleAudio.syncVolume(v, muted);
                const tb = this.endingManager && this.endingManager.timeBreak;
                if (tb && tb.sfx) tb.sfx.volume = muted ? 0 : v;
            });

            this.renderer = new GameRenderer();

            this.endingManager = new EndingManager(this);

            this.battleController = new BattleController({ game: this });
            this.gameState.battleController = this.battleController;

            this.characterStatsUI = new MapCharacterStatsUI(this.gameState);
            this.questLogUI = new MapQuestLogUI(this.gameState);
            this.questLogic = new MapQuestLogic(this.gameState);
            this.alchemizerUI = new MapAlchemizerUI(this);
            this.strifeBridge = new StrifeBridge(this);

            // World size in pixels is set by initializeMap() from the built world.
            this.mapWidth = 0;
            this.mapHeight = 0;
            this.tileSize = GAME_CONSTANTS.TILE_SIZE;

            this.camera = {
                x: 0,
                y: 0,
                width: this.canvas.width,
                height: this.canvas.height
            };

            this.player = {
                x: SPAWNS.opal.x,
                y: SPAWNS.opal.y,
                width: GAME_CONSTANTS.PLAYER_WIDTH,
                height: GAME_CONSTANTS.PLAYER_HEIGHT,
                speed: GAME_CONSTANTS.PLAYER_SPEED,
                direction: 'down',
                isMoving: false,
                animationFrame: 0,
                animationTimer: 0
            };

            this.keys = {};
            this.dirOrder = []; // movement directions in press order (gameInput.js)
            this.lastInteractionTime = 0;
            this.lastFrameTime = 0;

            this.sprites = {};
            this.spritesLoaded = false;

            this.dialogueBox = document.getElementById('dialogueBox');
            this.glitchOverlay = document.getElementById('glitchOverlay');
            this.errorMessage = document.getElementById('errorMessage');
            this.characterName = document.getElementById('characterName');
            this.inventoryUI = document.getElementById('inventoryUI');
            this.questUIElement = document.getElementById('questUI');
            this.abilitiesUI = document.getElementById('abilitiesUI');
            this.combatUI = document.getElementById('combatUI');

            if (this.glitchOverlay) {
                this.glitchOverlay.style.display = 'none';
            }
            if (this.dialogueBox) {
                this.dialogueBox.style.display = 'none';
            }
            if (this.combatUI) {
                this.combatUI.style.display = 'none';
            }

            this.isGameRunning = true;
            this.showingDialogue = false;
            this.inMiniGame = false;
            this.miniGameForSwitch = false;
            this.inCombat = false;
            this.playerFrozen = false;
            this.boulderPushing = false;
            this.currentPuzzleChest = null;
            this.endingPending = false;

            this.floatingTexts = [];

            // Floor changes: fade state while stairs warp the player, and the banner shown after.
            this.transition = null;
            this.floorBanner = null;
            this.currentFloor = null;

            this.mapTiles = [];
            this.mapCols = 0;
            this.mapRows = 0;

            this.chests = [];
            this.boulders = [];
            this.obstacles = [];
            this.fillableChasms = [];
            this.walls = [];
            this.agents = [];

            this.gameState.load();

            this.initializeMap();
            setupFloorItems(this);
            this.signals = new MapSignals(this);
            this.signals.sync({ announce: false });

            this.mapInteractions = new MapInteractions(this);

            this.mapAI = new MapAI({ game: this });

            this.mapSentries = new MapSentries(this);

            this.mapQuests = new MapQuests({ game: this });

            this.gameOrchestrator = new GameOrchestrator(this);

            this.init();

        } catch (error) {
            throw error;
        }
    }

    async init() {
        try {
            // No save yet (a brand-new game, or after "Start again"): the settings panel opens at the end of init.
            const newGame = !localStorage.getItem('switchGameState');

            if (typeof refreshCharacterColors === 'function') {
                refreshCharacterColors();
            }

            this.restoreChestStates();

            const currentChar = this.gameState.getCurrentCharacter();
            const savedPos = this.gameState.characterPositions[currentChar.id];
            if (savedPos) {
                this.player.x = savedPos.x;
                this.player.y = savedPos.y;
            }
            clearTrail(this);
            // Direction isn't saved; a fresh load faces the way the character starts.
            this.player.direction = SPAWN_FACING[currentChar.id] || 'down';

            this.npcs = NPCS.filter(npc => npc.id !== currentChar.id).map(npc => ({
                ...npc,
                animationFrame: 0,
                animationTimer: 0,
                direction: SPAWN_FACING[npc.id] || 'down'
            }));
            if (this.dialogueManager) {
                this.dialogueManager.npcs = this.npcs;
            }

            for (const npc of this.npcs) {
                const saved = this.gameState.characterPositions[npc.id];
                if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
                    npc.position = { x: saved.x, y: saved.y };
                }
            }

            if (this.questLogic.syncAll()) {
                this.gameState.save();
            }

            // An old save may have settled Opal as left (syncAll above): keep her reachable for Alexis (map/mapOpalLock.js).
            if (ensureOpalReachable(this)) this.gameState.save();

            this.updateCharacterUI();

            this.setupEventListeners();

            if (this.glitchOverlay) this.glitchOverlay.style.display = 'none';
            if (this.dialogueBox) this.dialogueBox.style.display = 'none';
            if (this.combatUI) this.combatUI.style.display = 'none';

            this.isGameRunning = true;
            this.showingDialogue = false;
            this.inMiniGame = false;
            this.miniGameForSwitch = false;
            this.inCombat = false;
            this.abilityMode = null;

            await this.loadSprites();

            if (this.audioManager && typeof this.audioManager.playCharacterMusic === 'function') {
                this.audioManager.playCharacterMusic(currentChar.id);
            }

            this.applyCharacterTheme(currentChar);

            this.gameOrchestrator.initialize();
            this.gameOrchestrator.start();

            this.setCurrentFloor(this.getFloorAt(this.player.x + this.player.width / 2, this.player.y + this.player.height / 2));
            this.gameLoop();

            // A new game opens on the controls list; Esc (or the X) closes it and play starts.
            if (newGame) {
                const settingsModal = document.getElementById('settingsModal');
                if (settingsModal) settingsModal.style.display = 'block';
            }

            const pc = this.gameState.pendingCombat;
            if (pc) {
                const agent = this.agents.find(a => `${a.spawnX}_${a.spawnY}` === pc.agentKey && !a.defeated);
                if (agent) {
                    agent.chasing = true;
                    agent.alerted = false;
                    this.gameOrchestrator.switchToBattleMode(agent);
                } else {
                    this.gameState.pendingCombat = null;
                    this.gameState.save();
                }
            }
        } catch (error) {
            throw error;
        }
    }

    update(deltaTime) {
        if (!this.isGameRunning) return;
        // After a defeat the map holds still until the failure ending starts, so no guard can start another fight.
        if (this.awaitingEnding) return;
        this.updateFloorBanner(deltaTime);
        if (this.transition) {
            this.updateFloorTransition(deltaTime);
            return;
        }
        this.gameOrchestrator.update(deltaTime);
        this.signals.sync({ announce: true });
        resetPuzzlesOutOfView(this);
        this.trackCurrentFloor();
        this.checkStairs();
    }

    updatePlayerMovement() {
        this.mapInteractions.updatePlayerMovement();
    }

    updateCamera() {
        this.mapInteractions.updateCamera();
    }

    updateAnimations() {
        if (this.player.isMoving) {
            this.player.animationTimer++;
            if (this.player.animationTimer > 10) {
                this.player.animationFrame = (this.player.animationFrame + 1) % 4;
                this.player.animationTimer = 0;
            }
        } else {
            this.player.animationFrame = 0;
        }
    }

    render() {
        this.renderer.render(this.ctx, {
            canvas: this.canvas,
            camera: this.camera,
            sprites: this.sprites,
            mapTiles: this.mapTiles,
            mapCols: this.mapCols,
            mapRows: this.mapRows,
            fillableChasms: this.fillableChasms,
            holes: this.holes,
            boulders: this.boulders,
            obstacles: this.obstacles,
            chests: this.chests,
            npcs: this.npcs,
            agents: this.agents,
            player: this.player,
            floatingTexts: this.floatingTexts,
            inMiniGame: this.inMiniGame,
            miniGame: this.miniGame,
            logicPuzzle: this.logicPuzzle,
            interactionTarget: this.showingDialogue ? null : this.interactionTarget,
            rooms: this.rooms,
            floor: this.currentFloor,
            stairs: this.stairs,
            plates: this.plates,
            decor: this.decor,
            pads: this.pads,
            transition: this.transition,
            floorBanner: this.floorBanner,
            signs: this.signs,
            playerBusy: this.syncChrome() || this.showingDialogue,
            gameState: this.gameState
        });
    }

    gameLoop(currentTime = 0) {
        if (!this.lastFrameTime) {
            this.lastFrameTime = currentTime;
        }

        // Movement, patrols and timers are tuned per tick, so run them at a fixed 60Hz.
        const step = 1000 / 60;
        const elapsed = currentTime - this.lastFrameTime;
        this.accumulator = Math.min((this.accumulator || 0) + currentTime - this.lastFrameTime, step * 5);
        this.lastFrameTime = currentTime;

        while (this.accumulator >= step - 1) {
            this.update(step);
            this.accumulator -= step;
        }
        // Grist downloads run in real time, also while the windows are closed (map/mapGristTorrent.js shows them).
        if (this.gameState?.tickGristTransfers?.(elapsed)) refreshGristTorrents();
        this.render();
        this.strifeBridge?.tick(currentTime);

        if (this.isGameRunning) {
            requestAnimationFrame((time) => this.gameLoop(time));
        }
    }
}

Object.assign(SwitchGame.prototype, gameInputMethods, gameWorldMethods, gameStairsMethods, gameAgentsMethods, gameCharactersMethods, gameUIMethods, gameDialogueMethods, gameMiniGamesMethods);


// Initialize game when page loads
document.addEventListener('DOMContentLoaded', () => {
    try {
        const game = new SwitchGame();
        // Debug mode (docs/game-switch-debug.md): loaded only on request, so normal play fetches nothing extra.
        if (/[?&]debug=1\b/.test(location.search) || localStorage.getItem('switchDebug') === '1') {
            import('./debug/index.js').then((m) => m.installDebug(game));
        }
    } catch (error) {
        console.error('❌ Game initialization failed:', error);
        const errorBox = document.getElementById('errorMessage');
        if (errorBox) {
            errorBox.style.display = 'block';
            errorBox.textContent = 'Game initialization failed:\n' + (error.stack || error.message || error);
        }
    }
});
