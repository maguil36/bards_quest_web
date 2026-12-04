// gameDialogue.js: dialogue methods of SwitchGame. Mixed into SwitchGame.prototype by game.js; `this` is the game.
import { CHARACTERS } from './map/mapCharacters.js';

export const gameDialogueMethods = {
    showDialogueUI() {
        const interactionMenu = document.getElementById('interactionMenu');

        if (this.dialogueManager.showingMenu) {
            this.renderMenu();
            return;
        }

        if (interactionMenu) {
            interactionMenu.style.display = 'none';
        }

        const current = this.dialogueManager.getCurrentLine();
        const npc = this.dialogueManager.getCurrentNPC();
        const currentChar = this.gameState.getCurrentCharacter();

        if (current && npc) {
            const visibleText = this.dialogueManager.getVisibleText();

            if (this.dialogueBox) {
                this.dialogueBox.textContent = visibleText;

                const playerColor = currentChar.color;
                const npcColor = npc.color || '#888';

                this.dialogueBox.style.color = current.speaker === 'player' ? playerColor : npcColor;

                this.dialogueBox.classList.toggle('speaker-player', current.speaker === 'player');
                this.dialogueBox.classList.toggle('speaker-npc', current.speaker === 'npc');
                this.dialogueBox.classList.toggle('encounter-mode', this.isEncounterDialogue || false);
                this.dialogueBox.style.display = 'block';
            }
        }
    },

    showInteractionMenu(npcId) {
        if (this.dialogueManager.showInteractionMenu(npcId)) {
            this.showingDialogue = true;
            this.showDialogueUI();
        }
    },

    startDialogue(npcId) {
        if (this.dialogueManager.startDialogue(npcId)) {
            this.showingDialogue = true;
            this.showDialogueUI();
        }
    },

    advanceDialogue() {
        const result = this.dialogueManager.nextLine();

        if (result && typeof result === 'object' && result.action === 'minigame') {
            this.closeDialogue();
            this.dialogueManager.pendingSwitch = result.target;
            this.startSwitchMiniGame();
        } else if (!result) {
            if (this.isEncounterDialogue && this.encounteringAgent) {
                this.closeDialogue();
                this.startAgentCombat(this.encounteringAgent);
                this.encounteringAgent = null;
            } else {
                this.closeDialogue();
            }
        } else {
            this.showDialogueUI();
        }
    },

    closeDialogue() {
        this.showingDialogue = false;
        if (this.dialogueBox) this.dialogueBox.style.display = 'none';

        const interactionMenu = document.getElementById('interactionMenu');
        if (interactionMenu) interactionMenu.style.display = 'none';

        // If there is a last-talked NPC recorded, unlock them as a playable character
        // (but do not unlock if they are marked as the final character).
        const lastId = this.gameState.lastNPCTalkedId;
        if (lastId && CHARACTERS[lastId] && !CHARACTERS[lastId].isFinalCharacter) {
            if (typeof this.gameState.unlockCharacter === 'function') {
                this.gameState.unlockCharacter(lastId);
            }
            if (typeof this.gameState.save === 'function') {
                this.gameState.save();
            }
        }

        // Trigger Nicholas mini-game prompt after talking to him
        if (lastId === 'nicholas' && !this.inMiniGame && this.gameState.miniGameScores.nicholas < 5) {
            setTimeout(() => {
                this.showMiniGamePrompt();
            }, 500);
            return;
        }

        // Check if all interactions are complete (remaining === 0)
        // If so, and we're not Victor, fade out the music
        const remaining = (this.gameState && typeof this.gameState.getRemainingInteractionsToFinishGame === 'function')
            ? this.gameState.getRemainingInteractionsToFinishGame()
            : 1;
        const currentChar = this.gameState.getCurrentCharacter();

        if (remaining === 0 && currentChar && currentChar.id !== 'victor') {
            // All 49 interactions complete and not playing as Victor - fade out music
            if (this.audioManager && typeof this.audioManager.fadeOutAndStop === 'function') {
                this.audioManager.fadeOutAndStop(2500); // 2.5 second fade
            }
        }

        // Refresh settings panel progress if open
        const settingsModal = document.getElementById('settingsModal');
        if (settingsModal && settingsModal.style.display === 'block' && typeof this.updateSettingsPanel === 'function') {
            this.updateSettingsPanel();
        }
    }
};
