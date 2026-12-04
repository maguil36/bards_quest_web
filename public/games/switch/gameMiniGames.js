// gameMiniGames.js: miniGames methods of SwitchGame. Mixed into SwitchGame.prototype by game.js; `this` is the game.

export const gameMiniGamesMethods = {
    onMiniGameComplete(success) {
        this.inMiniGame = false;

        const targetNpcId = this.dialogueManager.pendingSwitch;
        const isNicholasUnlock = targetNpcId === 'nicholas' && !this.gameState.unlockedCharacters.has('nicholas');
        const isNicholasChallenge = targetNpcId === 'nicholas' && this.gameState.unlockedCharacters.has('nicholas');


        if (isNicholasUnlock) {
            this.miniGameForSwitch = false;

            if (success) {
                this.gameState.unlockCharacter('nicholas');

                if (!this.gameState.miniGameScores) {
                    this.gameState.miniGameScores = {};
                }
                // Bullseyes (0-5), the same unit as the failed-run write in mapMiniGames.js and the quest threshold.
                this.gameState.miniGameScores.nicholas = this.miniGame.bullseyeHits;

                if (this.questLogic) {
                    this.questLogic.autoCompleteHistoricalActions('nicholas');

                    if (this.updateQuestUI) {
                        this.updateQuestUI();
                    }
                }

                this.gameState.save();
                this.gameOrchestrator.switchToDialogueMode('nicholas');
                this.gameOrchestrator.dialogueOrchestrator.showMinigameResultDialogue('nicholas', true);
            } else {
                this.gameOrchestrator.switchToDialogueMode('nicholas');
                this.gameOrchestrator.dialogueOrchestrator.showMinigameResultDialogue('nicholas', false);
            }
        } else if (isNicholasChallenge) {
            this.miniGameForSwitch = false;
            this.dialogueManager.pendingSwitch = null;

            if (!this.gameState.miniGameScores) {
                this.gameState.miniGameScores = {};
            }
            if (!this.gameState.miniGameScores.nicholasChallenge) {
                this.gameState.miniGameScores.nicholasChallenge = 0;
            }
            if (success) {
                this.gameState.miniGameScores.nicholasChallenge++;
                this.gameState.unlockCharacter('nicholas');

                if (this.questLogic) {
                    this.questLogic.autoCompleteHistoricalActions('nicholas');
                    if (this.updateQuestUI) {
                        this.updateQuestUI();
                    }
                }
            }
            this.gameState.save();

            this.gameState.save();

            if (success) {
                this.dialogueManager.currentDialogue = [
                    { speaker: 'npc', text: "Impressive! You've got real skill with a bow." },
                    { speaker: 'npc', text: "I think you can handle my abilities after all." },
                    { speaker: 'npc', text: "If you want to switch to me, just ask." }
                ];
            } else {
                this.dialogueManager.currentDialogue = [
                    { speaker: 'npc', text: "Not bad, but you'll need more practice." },
                    { speaker: 'npc', text: "Try again when you're ready." }
                ];
            }
            this.dialogueManager.currentLineIndex = 0;
            this.dialogueManager.isActive = true;
            this.dialogueManager.currentNPC = this.npcs.find(n => n.id === 'nicholas') || { id: 'nicholas', name: 'Nicholas' };
            this.showingDialogue = true;
            this.showDialogueUI();
        } else if (this.miniGameForSwitch) {
            this.miniGameForSwitch = false;

            if (this.gameOrchestrator.dialogueOrchestrator.handleMiniGameComplete(success, targetNpcId)) {
                this.gameOrchestrator.currentMode = 'dialogue';
                this.showingDialogue = true;
            }
        }
    },

    startSwitchMiniGame() {
        this.miniGameForSwitch = true;
        this.inMiniGame = true;
        this.miniGame.start();
    },

    onLogicPuzzleComplete(success) {
        this.mapInteractions.onLogicPuzzleComplete(success);
    },

    showMiniGamePrompt() {
        this.showingSwitchPrompt = true;
        if (this.miniGamePrompt) {
            this.miniGamePrompt.style.display = 'block';
        }
    },

    handleMiniGamePrompt(accepted) {
        if (this.miniGamePrompt) {
            this.miniGamePrompt.style.display = 'none';
        }
        this.showingSwitchPrompt = false;

        if (accepted) {
            this.inMiniGame = true;
            this.miniGame.start();
        } else {
            this.nextCharacterToSwitch = null;
        }
    }
};
