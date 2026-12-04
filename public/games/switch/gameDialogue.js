// gameDialogue.js: dialogue methods of SwitchGame. Mixed into SwitchGame.prototype by game.js; `this` is the game.
import { CHARACTERS } from './map/mapCharacters.js';

// Character colours can be very dark (Tyson, Alexis); lift them so the name plate and border read on the dark panel,
// and pick black or white ink for the plate text.
function speakerAccent(hex) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
    if (!m) return { fill: '#b8a9d6', ink: '#12101c' };
    let [r, g, b] = [m[1], m[2], m[3]].map(v => parseInt(v, 16));
    const lum = () => 0.299 * r + 0.587 * g + 0.114 * b;
    while (lum() < 90) { r += (255 - r) * 0.2; g += (255 - g) * 0.2; b += (255 - b) * 0.2; }
    const to = v => Math.round(v).toString(16).padStart(2, '0');
    return { fill: `#${to(r)}${to(g)}${to(b)}`, ink: lum() > 140 ? '#12101c' : '#f2ecff' };
}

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
                const isPlayer = current.speaker === 'player';
                const speaker = isPlayer ? currentChar : npc;
                const accent = speakerAccent(speaker.color || '#b8a9d6');

                const nameEl = this.dialogueBox.querySelector('#dialogueName');
                const textEl = this.dialogueBox.querySelector('#dialogueText');
                if (nameEl) {
                    nameEl.textContent = speaker.name || '';
                    nameEl.style.setProperty('--sw-plate', accent.fill);
                    nameEl.style.setProperty('--sw-plate-ink', accent.ink);
                }
                if (textEl) textEl.textContent = visibleText;
                else this.dialogueBox.textContent = visibleText;
                this.dialogueBox.style.setProperty('--sw-char', accent.fill);
                this.dialogueBox.style.borderColor = accent.fill;

                this.dialogueBox.classList.toggle('speaker-player', isPlayer);
                this.dialogueBox.classList.toggle('speaker-npc', !isPlayer);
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
