// gameCharacters.js: characters methods of SwitchGame. Mixed into SwitchGame.prototype by game.js; `this` is the game.
import { SPAWN_FACING } from './map/mapData.js';
import { CHARACTER_ASPECTS } from './constants.js';
import { CHARACTERS } from './map/mapCharacters.js';

export const gameCharactersMethods = {
    handleCharacterSwitch(confirmed) {
        this.showingSwitchPrompt = false;
        if (this.switchPrompt) this.switchPrompt.style.display = 'none';

        if (confirmed && this.nextCharacterToSwitch) {
            const targetChar = CHARACTERS[this.nextCharacterToSwitch];

            // Special check for Nicholas - require mini-game completion
            if (this.nextCharacterToSwitch === 'nicholas' && this.gameState.miniGameScores.nicholas < 5) {
                this.showingDialogue = true;
                if (this.dialogueBox) {
                    this.dialogueBox.style.display = 'block';
                    this.dialogueBox.textContent = "Hold on there. Before we switch, I need to know you can handle my abilities. Let me test your aim.";
                    this.dialogueBox.style.color = CHARACTERS.nicholas.color;
                }

                setTimeout(() => {
                    this.showingDialogue = false;
                    if (this.dialogueBox) {
                        this.dialogueBox.style.display = 'none';
                    }
                    setTimeout(() => {
                        this.showMiniGamePrompt();
                    }, 300);
                }, 2500);
                return;
            }

            // If target is the final character (Victor), only allow when remaining == 0 and we just interacted with Victor
            const remaining = (this.gameState && typeof this.gameState.getRemainingInteractionsToFinishGame === 'function')
                ? this.gameState.getRemainingInteractionsToFinishGame()
                : 1;
            if (targetChar && targetChar.isFinalCharacter) {
                if (remaining === 0 && this.gameState.canSwitchToCharacter && this.gameState.canSwitchToCharacter('victor')) {
                    if (this.audioManager && typeof this.audioManager.playCharacterMusic === 'function') {
                        this.audioManager.playCharacterMusic('victor');
                    }
                    this.startFinalEnding();
                }
                return;
            }

            // Check if we can actually switch to this character (verify unlock criteria)
            if (!this.gameState.canSwitchToCharacter(this.nextCharacterToSwitch)) {
                // Show a message indicating why the switch is not allowed
                this.showingDialogue = true;
                if (this.dialogueBox) {
                    this.dialogueBox.style.display = 'block';
                    const reqMessage = this.getUnlockRequirementMessage(this.nextCharacterToSwitch);
                    this.dialogueBox.textContent = reqMessage || "You cannot switch to this character yet. Complete their unlock requirements first.";
                    this.dialogueBox.style.color = targetChar.color || '#ffffff';
                }
                setTimeout(() => {
                    this.showingDialogue = false;
                    if (this.dialogueBox) {
                        this.dialogueBox.style.display = 'none';
                    }
                }, 3000);
                return;
            }

            // Track which characters have been played for unlock conditions
            if (this.gameState.playedCharacters) {
                this.gameState.playedCharacters.add(this.nextCharacterToSwitch);
            }

            // Perform normal character switch with NPC swap logic
            const prevChar = this.gameState.getCurrentCharacter();
            const prevPos = { x: this.player.x, y: this.player.y };

            // Switch state
            this.switchToCharacter(this.nextCharacterToSwitch);

            // Track former swap partner mapping so that you don't need to talk to the person you just swapped from
            if (this.gameState && prevChar && targetChar) {
                if (!this.gameState.formerSwapPartnerByCharacter) this.gameState.formerSwapPartnerByCharacter = {};
                this.gameState.formerSwapPartnerByCharacter[targetChar.id] = prevChar.id;
            }

            // Remove any NPC that matches the new current character (since the player is now that character)
            const currentChar = this.gameState.getCurrentCharacter();
            this.npcs = this.npcs.filter(n => n.id !== (currentChar && currentChar.id));

            // Add an NPC where the player used to be (the old character appears at your previous position)
            const ghostNPC = {
                id: prevChar.id,
                name: prevChar.name,
                position: prevPos,
                color: prevChar.color,
            };

            // Replace old ghost if already present
            this.npcs = this.npcs.filter(n => n.id !== ghostNPC.id);
            this.npcs.push(ghostNPC);

            // Ensure sprite exists for ghost — prefer the pre-loaded character sprite
            if (this.sprites) {
                if (!this.sprites.npcs) this.sprites.npcs = {};
                this.sprites.npcs[ghostNPC.id] =
                    (this.sprites.npcs && this.sprites.npcs[ghostNPC.id]) ||
                    (this.sprites.characters && this.sprites.characters[ghostNPC.id]) ||
                    this.createHumanSpriteSheet(ghostNPC.color || '#888');
            }

            // Update DialogueManager NPC list
            if (this.dialogueManager) this.dialogueManager.npcs = this.npcs;

            // Apply new theme and music (keep UI consistent immediately after switching)
            if (this.gameState) {
                const active = this.gameState.getCurrentCharacter();
                if (active) {
                    this.applyCharacterTheme(active);
                    if (this.audioManager && typeof this.audioManager.playCharacterMusic === 'function') {
                        this.audioManager.playCharacterMusic(active.id);
                    }
                }
            }

            // Persist current NPC positions too (so ghost NPCs remain where you left them)
            if (Array.isArray(this.npcs) && this.gameState) {
                if (!this.gameState.characterPositions) this.gameState.characterPositions = {};
                for (const npc of this.npcs) {
                    if (npc && npc.id && npc.position) {
                        this.gameState.characterPositions[npc.id] = { x: npc.position.x, y: npc.position.y };
                    }
                }
                if (typeof this.gameState.save === 'function') this.gameState.save();
            }
        }

        this.nextCharacterToSwitch = null;
    },

    getUnlockRequirementMessage(characterId) {
        return this.mapQuests.getUnlockRequirementMessage(characterId);
    },

    switchToCharacter(characterId) {
        if (!this.gameState.canSwitchToCharacter(characterId)) return false;
        if (!CHARACTERS[characterId]) return false;

        // Victor is the final character. Once every other interaction is done, switching to him is the
        // ending, not a plain switch. Mid-dialogue the ending waits until the dialogue has closed.
        if (CHARACTERS[characterId].isFinalCharacter && this.gameState.getRemainingInteractionsToFinishGame() === 0) {
            if (this.showingDialogue) this.endingPending = true;
            else this.startFinalEnding();
            return false;
        }

        const oldCharId = this.gameState.currentCharacter;

        // Save current player position before switching
        this.gameState.characterPositions[oldCharId] = {
            x: this.player.x,
            y: this.player.y
        };

        // Switch the character in game state
        if (this.gameState.switchCharacter(characterId)) {
            const newChar = this.gameState.getCurrentCharacter();

            // The new player is never also a party member (the others stay in the party).
            this.gameState.leaveParty(characterId);
            this.gameState.sanitizeParty();

            if (!this.gameState.characterSwitches) {
                this.gameState.characterSwitches = {};
            }
            if (!this.gameState.characterSwitches[oldCharId]) {
                this.gameState.characterSwitches[oldCharId] = 0;
            }
            this.gameState.characterSwitches[oldCharId]++;
            this.gameState.characterSwitches[characterId] = true;

            if (!this.gameState.playedCharacters) {
                this.gameState.playedCharacters = new Set();
            }
            this.gameState.playedCharacters.add(characterId);

            // Rebuild NPCs list: remove new character, add old character
            this.npcs = NPCS.filter(npc => npc.id !== characterId).map(npc => ({
                ...npc,
                animationFrame: 0,
                animationTimer: 0,
                direction: SPAWN_FACING[npc.id] || 'down'
            }));

            // Update NPC positions from saved state
            for (const npc of this.npcs) {
                const saved = this.gameState.characterPositions[npc.id];
                if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
                    npc.position = { x: saved.x, y: saved.y };
                }
            }

            // Ensure every NPC has a sprite — copy from sprites.characters if not already in sprites.npcs
            if (this.sprites) {
                if (!this.sprites.npcs) this.sprites.npcs = {};
                for (const npc of this.npcs) {
                    if (!this.sprites.npcs[npc.id] && this.sprites.characters && this.sprites.characters[npc.id]) {
                        this.sprites.npcs[npc.id] = this.sprites.characters[npc.id];
                    }
                }
            }

            // Update dialogue manager NPCs reference
            if (this.dialogueManager) this.dialogueManager.npcs = this.npcs;

            // Update player position to new character's saved position
            const savedPos = this.gameState.characterPositions[characterId] || CHARACTERS[characterId]?.position;
            if (savedPos) {
                this.player.x = savedPos.x;
                this.player.y = savedPos.y;
            }

            // Update UI and theme
            this.updateCharacterUI();
            this.applyCharacterTheme(newChar);

            // Switch music
            this.audioManager.playCharacterMusic(characterId);

            // Unlock the character for future switches
            this.gameState.unlockCharacter(characterId);

            // Check quest progress for all characters after switch completes
            if (this.questLogic) {
                this.questLogic.autoCompleteAllQuests();
            }

            this.gameState.save();

            return true;
        }

        return false;
    },

    // Starts the ending (complete or incomplete, picked by EndingManager). The map loop stops first, so no
    // movement or interaction runs during it.
    startFinalEnding() {
        this.endingPending = false;
        this.isGameRunning = false;
        const interactionMenu = document.getElementById('interactionMenu');
        if (interactionMenu) interactionMenu.style.display = 'none';
        this.triggerGlitchEnding();
    },

    triggerGlitchEnding() {
        this.endingManager.triggerGlitchEnding();
    },

    updateCharacterUI() {
        const currentChar = this.gameState.getCurrentCharacter();
        if (this.characterName) this.characterName.textContent = currentChar.name;

        // Update all UI elements to reflect new character
        this.updateInventoryUI();
        this.updateQuestUI();

        // Also refresh settings panel values if open
        const settingsModal = document.getElementById('settingsModal');
        if (settingsModal && settingsModal.style.display === 'block') {
            this.updateSettingsPanel();
        }
    },

    applyCharacterTheme(character) {
        // Check user's theme preference from localStorage
        const themeKey = 'mspa:theme';
        let userTheme = null;
        try {
            userTheme = localStorage.getItem(themeKey);
        } catch (e) {
            // localStorage not available or access denied; fall back to default behavior
        }

        // Only request a theme change from the parent if user has selected "Default" or has no preference
        // If user selected a specific theme (e.g. 'space', 'breath', etc.), respect that choice
        if (!userTheme || userTheme === 'default') {
            const theme = (character && character.id && CHARACTER_ASPECTS[character.id])
                ? CHARACTER_ASPECTS[character.id]
                : 'space';

            // Instead of changing the embed's own theme, ask the parent page to change its theme via postMessage.
            // Parent pages can listen for message.type === 'GAME_THEME_CHANGE' to apply the theme change.
            try {
                window.parent.postMessage({
                    type: 'GAME_THEME_CHANGE',
                    theme: theme
                }, '*');
            } catch (e) {
                // If we can't communicate with parent, that's okay — just fail silently.
            }
        }
        // If the user has a specific theme preference, do not override it here.

        // Always drive UI accent directly from the current character color inside the iframe/game UI
        if (character && character.color) {
            document.documentElement.style.setProperty('--accent', character.color);
        }
    },

    transitionToTheme(newTheme) {
        const overlay = document.getElementById('themeTransitionOverlay');
        if (!overlay) {
            // Fallback: just change theme instantly if overlay doesn't exist
            document.documentElement.setAttribute('data-theme', newTheme);
            return;
        }

        // Ensure overlay has necessary base styles for transition
        // (expected CSS: overlay positioned over the viewport, transitions opacity over 2s)
        overlay.setAttribute('data-overlay-theme', newTheme);

        // Kick off a crossfade:
        //  - Add 'transitioning' class to fade the overlay in (0 -> 1 opacity) over ~1s
        //  - At the halfway point (1s), swap the document theme so the new theme is revealed
        //  - Then remove 'transitioning' after the full 2s to fade the overlay out
        overlay.classList.add('transitioning');

        // After 1 second (halfway through the 2s transition), change the actual theme
        setTimeout(() => {
            document.documentElement.setAttribute('data-theme', newTheme);
        }, 1000);

        // After 2 seconds (full transition), fade out and clean up
        setTimeout(() => {
            overlay.classList.remove('transitioning');
            // Cleanup attribute to keep DOM tidy (optional)
            overlay.removeAttribute('data-overlay-theme');
        }, 2000);
    }
};
