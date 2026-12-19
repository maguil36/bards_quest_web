// DialogueOrchestrator.js: drives dialogue lines, the reply menu and the minigame hand-off. Extends BaseOrchestrator.
import { BaseOrchestrator } from '../orchestration/BaseOrchestrator.js';
import { MapAxePickUI } from '../map/mapAxePickUI.js';

export class DialogueOrchestrator extends BaseOrchestrator {
    constructor(game) {
        super();
        this.game = game;
        this.dialogueManager = game.dialogueManager;
        this.dialogueBox = game.dialogueBox;
        this.dialogueText = game.dialogueText;

        if (typeof DialoguePortraitManager !== 'undefined') {
            this.portraitManager = new DialoguePortraitManager(game);
        } else {
            this.portraitManager = null;
        }
    }

    initialize() {
        super.initialize();
    }

    startDialogue(npcId) {
        this.dialogueManager.delayTextCrawlStart = true;

        if (this.dialogueManager.startDialogue(npcId)) {
            this.isActive = true;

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

            this.emit('dialogueStart', npcId);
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

            if (this.dialogueBox) {
                this.dialogueBox.style.display = 'block';
            }
            this.game.showDialogueUI();
            this.emit('encounterDialogueStart', agent);
            return true;
        }
        return false;
    }

    showMinigameResultDialogue(npcId, success) {
        this.dialogueManager.delayTextCrawlStart = true;

        if (this.dialogueManager.showMinigameResultDialogue(npcId, success)) {
            this.isActive = true;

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

            if (this.dialogueBox) {
                this.dialogueBox.style.display = 'block';
            }
            this.game.showDialogueUI();
            return true;
        }
        return false;
    }

    handleMiniGameComplete(success, targetNpcId) {
        this.dialogueManager.delayTextCrawlStart = true;

        if (this.dialogueManager.handleMiniGameComplete(success, targetNpcId)) {
            this.isActive = true;

            if (this.portraitManager) {
                this.portraitManager.setEncounterMode(false);
                const currentLine = this.dialogueManager.getCurrentLine();
                const currentCharacter = this.game.gameState.getCurrentCharacter();
                this.portraitManager.updatePortraitsForLine(currentLine, currentCharacter.id, targetNpcId);
            }

            setTimeout(() => {
                this.dialogueManager.delayTextCrawlStart = false;
                this.dialogueManager.startTextCrawl();
            }, 400);

            if (this.dialogueBox) {
                this.dialogueBox.style.display = 'block';
            }
            this.game.showDialogueUI();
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

    render(ctx) {
        if (!this.isActive) return;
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
        if (this.portraitManager) {
            this.portraitManager.setEncounterMode(false);
            const currentLine = this.dialogueManager.getCurrentLine();
            const currentCharacter = this.game.gameState.getCurrentCharacter();
            this.portraitManager.updatePortraitsForLine(currentLine, currentCharacter.id, 'isabela');
        }

        setTimeout(() => {
            this.dialogueManager.delayTextCrawlStart = false;
            this.dialogueManager.startTextCrawl();
        }, 400);

        if (this.dialogueBox) {
            this.dialogueBox.style.display = 'block';
        }
        this.game.showingDialogue = true;
        this.game.showDialogueUI();
    }

    endDialogue() {
        const npcId = this.currentNPC ? this.currentNPC.id : null;
        this.isActive = false;

        if (this.dialogueBox) {
            this.dialogueBox.style.display = 'none';
        }

        this.dialogueManager.cancelDialogue();

        if (this.portraitManager) {
            this.portraitManager.cleanup();
        }

        this.emit('dialogueEnd', npcId);
    }

    selectMenuOption(optionId) {
        this.dialogueManager.selectMenuOption(optionId);
    }

    navigateMenu(direction) {
        if (direction === 'up') {
            this.dialogueManager.navigateMenuUp();
        } else if (direction === 'down') {
            this.dialogueManager.navigateMenuDown();
        }
    }

    confirmMenuSelection() {
        const wasShowingMenu = this.dialogueManager.showingMenu;
        const npcId = this.dialogueManager.currentNPC?.id;

        this.dialogueManager.confirmMenuSelection();

        if (wasShowingMenu && !this.dialogueManager.showingMenu) {
            if (this.dialogueManager.isActive) {
                this.dialogueManager.delayTextCrawlStart = true;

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
            } else {
                const interactionMenu = document.getElementById('interactionMenu');
                if (interactionMenu) {
                    interactionMenu.style.display = 'none';
                }
                this.game.closeDialogue();
            }
        }
    }

    isDialogueActive() {
        return this.isActive && this.dialogueManager.isActive;
    }

    isShowingMenu() {
        return this.dialogueManager.showingMenu;
    }

    getCurrentNPC() {
        return this.dialogueManager.currentNPC;
    }

    getCurrentLine() {
        return this.dialogueManager.getCurrentLine();
    }

    hasCompletedDialogue(charId, npcId) {
        return this.game.gameState.hasCompletedDialogue(charId, npcId);
    }

    getNearbyNPCs(position) {
        return this.game.npcs.filter(npc => {
            const dx = npc.position.x - position.x;
            const dy = npc.position.y - position.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            return distance < 100;
        });
    }

    canInteractWithNPC(npcId) {
        const npc = this.game.npcs.find(n => n.id === npcId);
        if (!npc) return false;
        
        const player = this.game.player;
        const dx = npc.position.x - player.x;
        const dy = npc.position.y - player.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        return distance < 100;
    }

    showInteractionMenu(npcId) {
        return this.dialogueManager.showInteractionMenu(npcId);
    }

    showInteractionMenuMode(npcId) {
        if (this.dialogueManager.showInteractionMenu(npcId)) {
            this.isActive = true;
            this.game.showingDialogue = true;
            if (this.dialogueBox) {
                this.dialogueBox.style.display = 'block';
            }
            this.game.showDialogueUI();
            return true;
        }
        return false;
    }

    pause() {
        super.pause();
    }

    resume() {
        super.resume();
    }
}
