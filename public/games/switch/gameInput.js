// gameInput.js: input methods of SwitchGame. Mixed into SwitchGame.prototype by game.js; `this` is the game.
import { deliverPetToChloe } from './map/mapPet.js';
import { toggleTeammate, tabSwitch } from './map/mapParty.js';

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
            this.keys[e.code] = true;
            this.handleKeyPress(e);
        });

        document.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });

        // Switch prompt buttons
        const switchYes = document.getElementById('switchYes');
        const switchNo = document.getElementById('switchNo');
        if (switchYes) {
            switchYes.addEventListener('click', () => {
                this.handleCharacterSwitch(true);
            });
        }
        if (switchNo) {
            switchNo.addEventListener('click', () => {
                this.handleCharacterSwitch(false);
            });
        }

        // Mini-game prompt buttons
        const miniGameYes = document.getElementById('miniGameYes');
        const miniGameNo = document.getElementById('miniGameNo');
        if (miniGameYes) {
            miniGameYes.addEventListener('click', () => {
                this.handleMiniGamePrompt(true);
            });
        }
        if (miniGameNo) {
            miniGameNo.addEventListener('click', () => {
                this.handleMiniGamePrompt(false);
            });
        }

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
            if (this.gameState && typeof this.gameState.reset === 'function') {
                this.gameState.reset();
            }
            localStorage.removeItem('switchAudioSettings');
            localStorage.removeItem('switchGameState');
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

        // Character stats modal
        const statsModal = document.getElementById('characterStatsModal');
        const statsModalClose = document.getElementById('statsModalClose');
        const openStatsModalBtn = document.getElementById('openStatsModalBtn');
        const viewCharacterStatsBtn = document.getElementById('viewCharacterStatsBtn');

        const openStatsModal = () => {
            if (this.characterStatsUI && typeof this.characterStatsUI.updateStatsModal === 'function') {
                this.characterStatsUI.updateStatsModal();
            }
            if (statsModal) {
                statsModal.style.display = 'block';
                statsModal.classList.add('show');
            }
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

        // E key to toggle stats modal
        document.addEventListener('keydown', (e) => {
            if (e.key === 'e' || e.key === 'E') {
                if (this.showingDialogue || this.inBattle) return;
                if (settingsModal && settingsModal.style.display === 'block') return;
                e.preventDefault();
                if (statsModal && statsModal.style.display === 'block') {
                    closeStatsModal();
                } else {
                    openStatsModal();
                }
            }
        });

        // Escape to close stats modal
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && statsModal && statsModal.style.display === 'block') {
                e.preventDefault();
                e.stopImmediatePropagation();
                closeStatsModal();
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

            // If switch prompt is open, close it
            if (this.showingSwitchPrompt) {
                e.preventDefault();
                this.showingSwitchPrompt = false;
                if (this.switchPrompt) this.switchPrompt.style.display = 'none';
                return;
            }

            // Otherwise, open settings/options
            e.preventDefault();
            if (typeof this.updateSettingsPanel === 'function') {
                this.updateSettingsPanel();
            }
            if (settingsModal) settingsModal.style.display = 'block';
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

    handleCanvasClick(e) {
        if (!this.isGameRunning) return;
        this.mapInteractions.handleCanvasClick(e);
    },

    checkAbilityUsage(x, y) {
        const currentChar = this.gameState.getCurrentCharacter();
        if (!currentChar || !currentChar.abilities) return;

        this.mapInteractions.handleClickAbility(x, y);
    },

    handleKeyPress(e) {
        const now = Date.now();
        // The map loop has stopped for an ending or a defeat: no map input either.
        if (!this.isGameRunning) return;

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
                        this.gameOrchestrator.dialogueOrchestrator.confirmMenuSelection();
                        if (!this.dialogueManager.showingMenu && !this.dialogueManager.isActive) {
                            this.gameOrchestrator.dialogueOrchestrator.endDialogue();
                        } else if (this.dialogueManager.isActive && !this.dialogueManager.showingMenu) {
                            this.showDialogueUI();
                        }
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

            case 'KeyF':
            case 'Tab':
                // Party keys (map/mapParty.js): F brings along or toggles a teammate, TAB swaps control.
                if (e.code === 'Tab') e.preventDefault();
                if (e.repeat || !this.canUsePartyKeys()) break;
                if (e.code === 'KeyF') toggleTeammate(this);
                else tabSwitch(this);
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

    // F and TAB only work when nothing else has the controls: walking the map, not in a dialogue,
    // battle, mini-game, puzzle, prompt or stair fade.
    canUsePartyKeys() {
        return !this.transition && !this.showingDialogue && !this.showingSwitchPrompt && !this.inCombat &&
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
