// gameInput.js: input methods of SwitchGame. Mixed into SwitchGame.prototype by game.js; `this` is the game.
import { deliverPetToChloe } from './map/mapPet.js';
import { tabSwitch } from './map/mapParty.js';
import { DIR_KEYS } from './map/mapGridMove.js';

// Direction of each movement key (WASD and arrows), for the press order in game.dirOrder.
const DIR_OF_KEY = {};
for (const [dir, codes] of Object.entries(DIR_KEYS)) for (const code of codes) DIR_OF_KEY[code] = dir;

// Keys that scroll a page. The game is often an iframe in a comic page with nothing to scroll, so these are
// swallowed here (the browser would otherwise scroll the host page) unless a text field has the focus.
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'PageUp', 'PageDown']);
function isTypingTarget() {
    const el = document.activeElement;
    return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
}

export const gameInputMethods = {
    setupEventListeners() {
        // Keyboard input
        document.addEventListener('keydown', (e) => {
            if (SCROLL_KEYS.has(e.code) && !isTypingTarget()) e.preventDefault();
            this.keys[e.code] = true;
            // Most recently pressed direction wins (map/mapGridMove.js wantedDirection). Auto-repeat doesn't reorder.
            const dir = DIR_OF_KEY[e.code];
            if (dir && !e.repeat) {
                this.dirOrder = (this.dirOrder || []).filter(d => d !== dir);
                this.dirOrder.push(dir);
            }
            if (this.isMapMovementShortcut(e)) e.preventDefault();
            this.handleKeyPress(e);
        });

        // A key released while the window is unfocused (or the tab hidden) never sends its keyup: forget held keys.
        window.addEventListener('blur', () => this.clearHeldKeys());
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) this.clearHeldKeys();
        });

        document.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
            const dir = DIR_OF_KEY[e.code];
            if (dir && !DIR_KEYS[dir].some(code => this.keys[code])) {
                this.dirOrder = (this.dirOrder || []).filter(d => d !== dir);
            }
        });

        // A missing portrait image is hidden instead of showing a broken-image icon.
        const statsPortrait = document.getElementById('statsPortraitImage');
        if (statsPortrait) {
            statsPortrait.addEventListener('error', () => statsPortrait.classList.add('is-missing'));
            statsPortrait.addEventListener('load', () => statsPortrait.classList.remove('is-missing'));
        }

        // Settings, Controls, Stats and Quests: gameMenus.js.
        this.setupMenus();

        // Global Escape behavior (an open menu takes Escape first, see gameMenus.js):
        // - If any in-game window is open (dialogue or switch prompt), close it
        // - Otherwise, open the settings window
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            if (this.menuView) return;

            // If a minigame is active, close it
            if (this.inMiniGame && this.miniGame && this.miniGame.active) {
                e.preventDefault();
                this.miniGame.stop();
                if (this.miniGame.onComplete) {
                    this.miniGame.onComplete(false);
                }
                return;
            }

            // If logic puzzle is active, close it
            if (this.logicPuzzle && this.logicPuzzle.active) {
                e.preventDefault();
                this.logicPuzzle.stop();
                if (this.logicPuzzle.onComplete) {
                    this.logicPuzzle.onComplete(false);
                }
                return;
            }

            // If dialogue is currently open, close it without marking completion
            if (this.showingDialogue && this.dialogueManager && typeof this.dialogueManager.cancelDialogue === 'function') {
                e.preventDefault();
                // Same path as finishing with Space: ends the dialogue through the
                // orchestrator, which emits dialogueEnd and returns mode to 'map'.
                this.gameOrchestrator.dialogueOrchestrator.endDialogue();
                this.showDialogueUI();
                return;
            }

            // Otherwise, open settings/options
            e.preventDefault();
            this.openSettings();
        });

        // G opens the Alchemizer (Isabela only). While it is open, its own key listener takes the keys first.
        const alchemizerBtn = document.getElementById('alchemizerButton');
        if (alchemizerBtn) alchemizerBtn.addEventListener('click', () => this.tryOpenAlchemizer());
        document.addEventListener('keydown', (e) => {
            if (e.code === 'KeyG' && !e.repeat) {
                e.preventDefault();
                this.tryOpenAlchemizer();
            }
        });

        if (this.canvas) {
            this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

            this.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));
        }
    },

    // The first key or click starts the music (browsers let audio play only after one).
    unlockAudio() {
        if (this._audioUnlocked) return;
        const currentChar = this.gameState.getCurrentCharacter();

        // Refresh CSS variable-driven character colors in case styles are applied after load
        if (typeof refreshCharacterColors === 'function') {
            refreshCharacterColors();
        }

        if (this.audioManager && typeof this.audioManager.playCharacterMusic === 'function') {
            this.audioManager.playCharacterMusic(currentChar.id);
        }
        this._audioUnlocked = true;
        // Apply theme in case styles loaded later
        this.applyCharacterTheme(currentChar);
    },

    // Forgets the held keys (a key released while the window is unfocused never sends its keyup).
    clearHeldKeys() {
        this.keys = {};
        this.dirOrder = [];
    },

    // G or the HUD button. Opens the Alchemizer while Isabela is playing and nothing else is on screen.
    tryOpenAlchemizer() {
        if (!this.isGameRunning || this.awaitingEnding || this.transition || this.playerFrozen) return;
        if (!this.alchemizerUI || this.alchemizerUI.isOpen() || this.chromeHidden()) return;
        if (this.gameOrchestrator?.currentMode !== 'map') return;
        if (this.gameState.getCurrentCharacter().id !== 'isabela') {
            this.showFloatingText(this.player.x, this.player.y, 'Only Isabela can alchemize', '#f2ecff', 120);
            return;
        }
        this.alchemizerUI.open();
    },

    handleCanvasClick(e) {
        if (!this.isGameRunning || this.awaitingEnding) return;
        this.mapInteractions.handleCanvasClick(e);
    },

    checkAbilityUsage(x, y) {
        const currentChar = this.gameState.getCurrentCharacter();
        if (!currentChar || !currentChar.abilities) return;

        this.mapInteractions.handleClickAbility(x, y);
    },

    // Ctrl+W/A/S/D and Ctrl+arrow while walking the map are movement keys here, so the browser must not act on them
    // (Ctrl+S save page, Ctrl+D bookmark, Ctrl+A select all). Plain Ctrl, Shift or any other combination is left alone,
    // and so is typing in a text field.
    isMapMovementShortcut(e) {
        if (!e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return false;
        if (!['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) return false;
        if (this.gameOrchestrator?.currentMode !== 'map') return false;
        const el = document.activeElement;
        const typing = !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
        return !typing;
    },

    handleKeyPress(e) {
        const now = Date.now();
        // The map loop has stopped for an ending or a defeat: no map input either.
        if (!this.isGameRunning || this.awaitingEnding) return;

        // If settings modal is open, ignore gameplay keys (ESC is handled by a separate listener)
        const settingsModal = document.getElementById('settingsModal');
        if (settingsModal && settingsModal.style.display === 'block') return;

        // Input is frozen while the stairs fade.
        if (this.transition) return;

        switch(e.code) {
            case 'Space':
                e.preventDefault();
                if (this.showingDialogue) {
                    if (this.dialogueManager.showingMenu) {
                        this.confirmInteractionMenu();
                    } else {
                        this.gameOrchestrator.dialogueOrchestrator.advanceDialogue();
                        this.showDialogueUI();
                    }
                } else if (!this.inCombat && this.gameOrchestrator.currentMode === 'map' && now - this.lastInteractionTime > 500) {
                    // Objects first: a lever, rubble or chest next to an NPC is what SPACE acts on. Talk only otherwise.
                    if (!this.tryInteractWithObjects()) {
                        this.tryInteract();
                    }
                    this.lastInteractionTime = now;
                }
                break;

            case 'ArrowUp':
            case 'ArrowDown':
            case 'KeyW':
            case 'KeyS':
                if (this.dialogueManager.showingMenu) {
                    e.preventDefault();
                    const direction = (e.code === 'ArrowUp' || e.code === 'KeyW') ? 'up' : 'down';
                    this.dialogueManager.navigateMenu(direction);
                    this.renderMenu();
                }
                break;

            case 'Tab':
                // Party key (map/mapParty.js): TAB passes control to the next party member.
                e.preventDefault();
                if (e.repeat || !this.canUsePartyKeys()) break;
                tabSwitch(this);
                break;

            case 'Escape':
                // Escape handling is centralized in setupEventListeners global listener
                // to manage closing/opening UI overlays. No action here to avoid duplication.
                break;
        }
    },

    tryInteractWithObjects() {
        return this.mapInteractions.handleSpaceKeyInteractions();
    },

    // TAB only works when nothing else has the controls: walking the map, not in a dialogue,
    // battle, mini-game, puzzle, prompt or stair fade.
    canUsePartyKeys() {
        return !this.transition && !this.showingDialogue && !this.inCombat &&
            !this.inMiniGame && !this.playerFrozen && !this.logicPuzzle?.active &&
            this.gameOrchestrator.currentMode === 'map';
    },

    // Called by the dialogue when the player talks to Chloe (see map/mapPet.js).
    deliverPetToChloe() {
        return deliverPetToChloe(this);
    },

    checkForInteractions() {
        this.mapInteractions.checkForInteractions();
    },

    tryInteract() {
        return this.mapInteractions.tryInteract();
    }
};
