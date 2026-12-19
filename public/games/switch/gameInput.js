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
            // Attempt to unlock audio on first interaction (for autoplay policies)
            if (!this._audioUnlocked) {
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
            }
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
        const clearHeldKeys = () => {
            this.keys = {};
            this.dirOrder = [];
        };
        window.addEventListener('blur', clearHeldKeys);
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) clearHeldKeys();
        });

        document.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
            const dir = DIR_OF_KEY[e.code];
            if (dir && !DIR_KEYS[dir].some(code => this.keys[code])) {
                this.dirOrder = (this.dirOrder || []).filter(d => d !== dir);
            }
        });

        // Settings UI
        const settingsBtn = document.getElementById('settingsButton');
        const settingsModal = document.getElementById('settingsModal');
        const settingsClose = document.getElementById('settingsClose');
        const volSlider = document.getElementById('volumeSlider');
        const volValue = document.getElementById('volumeValue');
        const restartBtn = document.getElementById('restartGameBtn');

        const openSettings = () => {
            if (typeof this.updateSettingsPanel === 'function') {
                this.updateSettingsPanel();
            }
            if (settingsModal) settingsModal.style.display = 'block';
        };
        const closeSettings = () => {
            if (settingsModal) settingsModal.style.display = 'none';
        };

        if (settingsBtn) settingsBtn.addEventListener('click', openSettings);
        if (settingsClose) settingsClose.addEventListener('click', closeSettings);

        // Restart game (hard reset), behind the themed in-game confirm (#swConfirm).
        const confirmEl = document.getElementById('swConfirm');
        const confirmYes = document.getElementById('swConfirmYes');
        const confirmNo = document.getElementById('swConfirmNo');
        const closeConfirm = () => {
            if (confirmEl) confirmEl.classList.remove('show');
            if (restartBtn) restartBtn.focus();
        };
        const doRestart = () => {
            this.isGameRunning = false;
            this.gameState?.reset?.();
            this.gameState?.wipeSave?.(); // back to the spawn: nothing saves again before the reload
            localStorage.removeItem('switchAudioSettings');
            window.location.reload();
        };
        if (restartBtn && confirmEl) {
            restartBtn.addEventListener('click', () => {
                confirmEl.classList.add('show');
                if (confirmNo) confirmNo.focus();
            });
            if (confirmYes) confirmYes.addEventListener('click', doRestart);
            if (confirmNo) confirmNo.addEventListener('click', closeConfirm);
            confirmEl.addEventListener('click', (e) => { if (e.target === confirmEl) closeConfirm(); });
            // Capture phase so Escape closes only the confirm, not the settings panel under it.
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && confirmEl.classList.contains('show')) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    closeConfirm();
                }
            }, true);
        }

        // A missing portrait image is hidden instead of showing a broken-image icon.
        const statsPortrait = document.getElementById('statsPortraitImage');
        if (statsPortrait) {
            statsPortrait.addEventListener('error', () => statsPortrait.classList.add('is-missing'));
            statsPortrait.addEventListener('load', () => statsPortrait.classList.remove('is-missing'));
        }

        // Character window (E): one window with six areas (map/mapStatsAreas.js). The Items button in the Esc menu opens it on
        // the Sylladex area. A click passes an event to the open handler, so only a string argument picks an area.
        const statsModal = document.getElementById('characterStatsModal');
        const statsModalClose = document.getElementById('statsModalClose');
        const openStatsModalBtn = document.getElementById('openStatsModalBtn');
        const viewCharacterStatsBtn = document.getElementById('viewCharacterStatsBtn');
        const statsInfo = document.getElementById('statsInfoSection');

        const openStatsModal = (area) => {
            // Each open starts on the character you play now (party browsing resets) and on the area last used (or `area`).
            this.characterStatsUI?.resetStatsView?.(typeof area === 'string' ? area : undefined);
            if (this.characterStatsUI && typeof this.characterStatsUI.updateStatsModal === 'function') {
                this.characterStatsUI.updateStatsModal();
            }
            if (statsModal) {
                statsModal.style.display = 'block';
                statsModal.classList.add('show');
            }
            // After the window is shown, so the right panel starts at the top.
            if (statsInfo) statsInfo.scrollTop = 0;
            if (settingsModal) {
                settingsModal.style.display = 'none';
            }
        };

        const closeStatsModal = () => {
            if (statsModal) {
                statsModal.style.display = 'none';
                statsModal.classList.remove('show');
            }
        };

        if (openStatsModalBtn) openStatsModalBtn.addEventListener('click', openStatsModal);
        if (viewCharacterStatsBtn) viewCharacterStatsBtn.addEventListener('click', openStatsModal);
        if (statsModalClose) statsModalClose.addEventListener('click', closeStatsModal);

        // The one window-level key listener for the character window while it is open. Capture phase on window, so the map
        // never sees these keys (the map also stops moving while the window is open, see chromeHidden). Esc and E close it;
        // the other keys (roster, areas, the strife portfolio's focus and pick) are in map/mapStatsAreas.js handleStatsKey.
        window.addEventListener('keydown', (e) => {
            if (!statsModal || statsModal.style.display !== 'block') return;
            // An open modus guide on the sylladex page takes the Escape: it closes the guide, not the window.
            if (e.key === 'Escape' && window.SylladexGuide?.escape?.()) {
                e.preventDefault();
                e.stopImmediatePropagation();
                return;
            }
            const closeKey = e.key === 'Escape' || ((e.key === 'e' || e.key === 'E') && !e.ctrlKey && !e.altKey && !e.metaKey);
            if (closeKey) {
                e.preventDefault();
                e.stopImmediatePropagation();
                if (!e.repeat) closeStatsModal();
                return;
            }
            this.characterStatsUI?.handleStatsKey?.(e);
        }, true);

        // E opens the window (closing it is the capture listener above).
        document.addEventListener('keydown', (e) => {
            if (e.key === 'e' || e.key === 'E') {
                if (this.showingDialogue || this.inBattle) return;
                if (settingsModal && settingsModal.style.display === 'block') return;
                if (statsModal && statsModal.style.display === 'block') return;
                e.preventDefault();
                openStatsModal();
            }
        });

        // Quest log modal
        const questLogModal = document.getElementById('questLogModal');
        const questModalClose = document.getElementById('questLogModalClose');
        const openQuestLogBtn = document.getElementById('openQuestLogBtn');
        const viewQuestLogBtn = document.getElementById('viewQuestLogBtn');

        const openQuestLogModal = () => {
            if (this.questLogUI && typeof this.questLogUI.updateQuestLog === 'function') {
                this.questLogUI.updateQuestLog();
            }
            if (questLogModal) {
                questLogModal.style.display = 'block';
                questLogModal.classList.add('show');
            }
            if (settingsModal) {
                settingsModal.style.display = 'none';
            }
        };

        const closeQuestLogModal = () => {
            if (questLogModal) {
                questLogModal.style.display = 'none';
                questLogModal.classList.remove('show');
            }
        };

        if (openQuestLogBtn) openQuestLogBtn.addEventListener('click', openQuestLogModal);
        if (viewQuestLogBtn) viewQuestLogBtn.addEventListener('click', openQuestLogModal);
        if (questModalClose) questModalClose.addEventListener('click', closeQuestLogModal);

        // Q key to toggle quest log modal
        document.addEventListener('keydown', (e) => {
            if (e.key === 'q' || e.key === 'Q') {
                if (this.showingDialogue || this.inBattle) return;
                if (settingsModal && settingsModal.style.display === 'block') return;
                e.preventDefault();
                if (questLogModal && questLogModal.style.display === 'block') {
                    closeQuestLogModal();
                } else {
                    openQuestLogModal();
                }
            }
        });

        // Escape to close quest log modal
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && questLogModal && questLogModal.style.display === 'block') {
                e.preventDefault();
                e.stopImmediatePropagation();
                closeQuestLogModal();
            }
        });

        // Close settings with Escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && settingsModal && settingsModal.style.display === 'block') {
                // Prevent other Escape handlers from re-opening settings in the same keypress
                e.preventDefault();
                e.stopImmediatePropagation();
                closeSettings();
            }
        });

        // Global Escape behavior:
        // - If any in-game window is open (dialogue or switch prompt), close it
        // - Otherwise, open the options/settings window
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;

            // If settings already open, the previous listener will close it; don't double-handle
            if (settingsModal && settingsModal.style.display === 'block') return;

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
            if (typeof this.updateSettingsPanel === 'function') {
                this.updateSettingsPanel();
            }
            if (settingsModal) settingsModal.style.display = 'block';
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

        // Initialize slider from audio manager
        if (volSlider && volValue && this.audioManager && typeof this.audioManager.getVolume === 'function') {
            const v = Math.round(this.audioManager.getVolume() * 100);
            volSlider.value = String(v);
            volValue.textContent = `${v}%`;

            volSlider.addEventListener('input', () => {
                const pct = parseInt(volSlider.value, 10) || 0;
                if (this.audioManager && typeof this.audioManager.setVolume === 'function') {
                    this.audioManager.setVolume(pct / 100);
                }
                if (volValue) volValue.textContent = `${pct}%`;
            });
        }

        if (this.canvas) {
            this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

            this.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));
        }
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
