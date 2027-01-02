// DialogueOrchestrator.js: drives dialogue lines, the reply menu and the minigame hand-off. Extends BaseOrchestrator.
import { BaseOrchestrator } from '../orchestration/BaseOrchestrator.js';
import { MapAxePickUI } from '../map/mapAxePickUI.js';

export class DialogueOrchestrator extends BaseOrchestrator {
    constructor(game) {
        super();
        this.game = game;
        this.dialogueManager = game.dialogueManager;
        this.dialogueBox = game.dialogueBox;

        if (typeof DialoguePortraitManager !== 'undefined') {
            this.portraitManager = new DialoguePortraitManager(game);
        } else {
            this.portraitManager = null;
        }
    }

    startDialogue(npcId) {
        this.dialogueManager.delayTextCrawlStart = true;

        if (this.dialogueManager.startDialogue(npcId)) {
            this.isActive = true;
            this.beginLine(npcId);
            return true;
        }
        return false;
    }

    startEncounterDialogue(agent) {
        if (this.dialogueManager.startEncounterDialogue(agent.type || 'derseAgent')) {
            this.isActive = true;
            this.game.encounteringAgent = agent;
            this.game.isEncounterDialogue = true;

            if (this.portraitManager) {
                this.portraitManager.setEncounterMode(true);
            }

            this.showBox();
            return true;
        }
        return false;
    }

    showMinigameResultDialogue(npcId, success) {
        this.dialogueManager.delayTextCrawlStart = true;

        if (this.dialogueManager.showMinigameResultDialogue(npcId, success)) {
            this.isActive = true;
            this.beginLine(npcId);
            this.showBox();
            return true;
        }
        return false;
    }

    handleMiniGameComplete(success, targetNpcId) {
        this.dialogueManager.delayTextCrawlStart = true;

        if (this.dialogueManager.handleMiniGameComplete(success, targetNpcId)) {
            this.isActive = true;
            this.beginLine(targetNpcId);
            this.showBox();
            return true;
        }
        return false;
    }

    update(deltaTime = 16) {
        if (!this.isActive) return;

        if (this.dialogueManager && this.dialogueManager.showingMenu) {
            this.game.showDialogueUI();
        } else if (this.dialogueManager && this.dialogueManager.isActive) {
            this.dialogueManager.updateTextCrawl(deltaTime);
            this.game.showDialogueUI();
        }
    }

    advanceDialogue() {
        const result = this.dialogueManager.nextLine();

        if (result && typeof result === 'object' && result.action === 'minigame') {
            this.endDialogue();
            this.emit('minigameRequested', result.target);
            return result;
        } else if (result && typeof result === 'object' && result.action === 'axePick') {
            // The talk is over: close it (the map resumes), then open the list on top of the map.
            this.endDialogue();
            this.openAxePick();
            return null;
        } else if (!result) {
            this.endDialogue();
            return null;
        }

        if (this.portraitManager && this.dialogueManager.isActive) {
            const currentLine = this.dialogueManager.getCurrentLine();
            const currentCharacter = this.game.gameState.getCurrentCharacter();
            const npcId = this.dialogueManager.currentNPC ? this.dialogueManager.currentNPC.id : null;

            this.portraitManager.updatePortraitsForLine(currentLine, currentCharacter.id, npcId);
        }

        return result;
    }

    // Opens the "Which axe?" list (after Alexis asks Isabela, see DialogueManager.showStealWeaponDialogue).
    openAxePick() {
        if (!this.axePickUI) {
            this.axePickUI = new MapAxePickUI(this.game, (id, name) => this.pickAxe(id, name));
        }
        this.axePickUI.open();
    }

    // Alexis picked an axe: Isabela hands it over and the two closing lines play on the map.
    pickAxe(axeId, axeName) {
        this.dialogueManager.delayTextCrawlStart = true;

        if (!this.dialogueManager.startAxeGiftDialogue(axeId, axeName)) return;

        this.isActive = true;
        this.game.gameOrchestrator.enterDialogueMode(() => {
            this.beginLine('isabela');
            this.showBox();
        });
    }

    endDialogue() {
        this.isActive = false;

        if (this.dialogueBox) {
            this.dialogueBox.style.display = 'none';
        }

        this.dialogueManager.cancelDialogue();

        if (this.portraitManager) {
            this.portraitManager.cleanup();
        }

        this.emit('dialogueEnd');
    }

    confirmMenuSelection() {
        const wasShowingMenu = this.dialogueManager.showingMenu;
        const npcId = this.dialogueManager.currentNPC?.id;

        this.dialogueManager.confirmMenuSelection();

        if (wasShowingMenu && !this.dialogueManager.showingMenu) {
            if (this.dialogueManager.isActive) {
                this.dialogueManager.delayTextCrawlStart = true;
                this.beginLine(npcId);
            } else {
                const interactionMenu = document.getElementById('interactionMenu');
                if (interactionMenu) {
                    interactionMenu.style.display = 'none';
                }
                this.game.closeDialogue();
            }
        }
    }

    showInteractionMenuMode(npcId) {
        if (this.dialogueManager.showInteractionMenu(npcId)) {
            this.isActive = true;
            this.game.showingDialogue = true;
            this.showBox();
            return true;
        }
        return false;
    }

    // Puts the current line's portraits up, then starts the text crawl after a short pause.
    beginLine(npcId) {
        if (this.portraitManager) {
            this.portraitManager.setEncounterMode(false);
            const currentLine = this.dialogueManager.getCurrentLine();
            const currentCharacter = this.game.gameState.getCurrentCharacter();
            this.portraitManager.updatePortraitsForLine(currentLine, currentCharacter.id, npcId);
        }

        setTimeout(() => {
            this.dialogueManager.delayTextCrawlStart = false;
            this.dialogueManager.startTextCrawl();
        }, 400);
    }

    // Shows the dialogue box and redraws the dialogue UI.
    showBox() {
        if (this.dialogueBox) {
            this.dialogueBox.style.display = 'block';
        }
        this.game.showDialogueUI();
    }
}
