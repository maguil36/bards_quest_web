// dialogueComplete.js: ending a conversation: completeDialogue (the switch, the mini-game and axe-pick hand-offs, the
// record of the talk) and checkAndCompleteQuests. A classic script loaded after dialogueLogic.js; it adds its methods to
// DialogueManager.prototype.
'use strict';

const dialogueCompleteMethods = {
    // Complete the current dialogue
    completeDialogue() {
        // A party answer (ask to join, wait, follow, leave): nothing to record, just close.
        if (this.isPartyDialogue) {
            this.isPartyDialogue = false;
            this.currentDialogue = null;
            this.currentLineIndex = 0;
            this.isActive = false;
            this.currentNPC = null;
            return null;
        }

        if (this.isSwitchDialogue && this.switchTargetNpc && this.game && this.game.questLogic) {
            const progress = this.game.questLogic.getCurrentQuestStep(this.switchTargetNpc);

            if (progress.currentStep === 1) {
                this.game.questLogic.completeQuestStep(this.switchTargetNpc);

                if (this.game.updateQuestUI) {
                    this.game.updateQuestUI();
                }
            }

            if (!this.gameState.dialogues) {
                this.gameState.dialogues = {};
            }
            const dialogueKey = `${this.switchTargetNpc}_ask_switch`;
            this.gameState.dialogues[dialogueKey] = true;
            this.gameState.save();

            const targetNpc = this.switchTargetNpc;
            this.switchTargetNpc = null;

            if (this.pendingSwitch) {
                const isNicholas = this.pendingSwitch === 'nicholas';
                const nicholasUnlocked = this.gameState.unlockedCharacters.has('nicholas');

                if (!isNicholas || nicholasUnlocked) {
                    this.performSwitch(this.pendingSwitch);
                }
                this.pendingSwitch = null;
            }

            this.currentDialogue = null;
            this.currentLineIndex = 0;
            this.isActive = false;
            this.currentNPC = null;
            this.isSwitchDialogue = false;
            this.isEncounterDialogue = false;
            this.pendingSwitch = null;

            return null;
        }

        if (this.currentNPC && !this.isSwitchDialogue && !this.isEncounterDialogue) {
            const currentCharacter = this.gameState.getCurrentCharacter();
            this.gameState.completeDialogue(currentCharacter.id, this.currentNPC.id);

            this.checkAndCompleteQuests(currentCharacter.id, this.currentNPC.id);

            this.gameState.save();
        }

        if (this.pendingMiniGame) {
            const targetNpcId = this.pendingMiniGame;
            this.pendingMiniGame = null;
            this.currentDialogue = null;
            this.currentLineIndex = 0;
            this.isActive = false;
            this.currentNPC = null;
            this.isSwitchDialogue = false;
            this.isEncounterDialogue = false;
            return { action: 'minigame', target: targetNpcId };
        }

        if (this.pendingAxePick) {
            this.pendingAxePick = false;
            this.currentDialogue = null;
            this.currentLineIndex = 0;
            this.isActive = false;
            this.currentNPC = null;
            this.isSwitchDialogue = false;
            this.isEncounterDialogue = false;
            return { action: 'axePick' };
        }

        if (this.pendingSwitch) {
            this.performSwitch(this.pendingSwitch);
            this.pendingSwitch = null;
        }

        this.currentDialogue = null;
        this.currentLineIndex = 0;
        this.isActive = false;
        this.currentNPC = null;
        this.isSwitchDialogue = false;
        this.isEncounterDialogue = false;

        return null;
    },

    // Check and complete relevant quests after dialogue
    checkAndCompleteQuests(characterId, npcId) {
        if (!this.game || !this.game.questLogic) return;

        const npcIdNormalized = npcId === 'isabela' ? 'isabela' : npcId;

        if (!this.gameState.interactions) {
            this.gameState.interactions = {};
        }
        if (!this.gameState.interactions[npcIdNormalized]) {
            this.gameState.interactions[npcIdNormalized] = 0;
        }
        this.gameState.interactions[npcIdNormalized]++;

        if (!this.gameState.dialogues) {
            this.gameState.dialogues = {};
        }

        const dialogueKey = `${npcIdNormalized}_ask_switch`;
        if (this.isSwitchDialogue) {
            this.gameState.dialogues[dialogueKey] = true;
        }

        this.showGiveNotices(this.game.questLogic.recordItemsGiven(characterId, npcIdNormalized));
        this.game.questLogic.autoCompleteAllQuests();

        if (this.game.mapQuests) {
            this.game.mapQuests.updateQuestUI();
        }
    },
};

Object.assign(DialogueManager.prototype, dialogueCompleteMethods);
