// dialogueSwitch.js: the switch flow: startSwitchDialogue picks the lines and the unlock rule, performSwitch moves the
// player, handleMiniGameComplete shows the switch result after a mini-game. A classic script loaded after dialogueLogic.js;
// it adds its methods to DialogueManager.prototype.
'use strict';

const dialogueSwitchMethods = {
    startSwitchDialogue(targetNpcId) {
        const currentCharacter = this.gameState.getCurrentCharacter();

        if (!currentCharacter) {
            console.warn('startSwitchDialogue: currentCharacter is null or undefined');
            return false;
        }

        // Opal waits for Alexis after her part (opal_5): the option is offered, but she refuses in a line of her own, like any
        // character who is not ready to switch. Alexis's own talk has set the flag before this runs, so hers goes through.
        if (targetNpcId === 'opal' && currentCharacter.id !== 'alexis' && this.gameState.opalWaitsForAlexis()) {
            this.showingMenu = false;
            this.currentDialogue = normalizeDialogue([
                { speaker: 'npc', text: "Not right now. I need to talk to Alexis first. Have them come find me." }
            ]);
            this.currentLineIndex = 0;
            this.isActive = true;
            this.startTextCrawl();
            return true;
        }

        const switchKey = `${currentCharacter.id}->${targetNpcId}`;
        // Kept in GameState so the first-time line is not replayed after a reload.
        const hasShownFirst = this.gameState.switchDialogueShown?.[switchKey];

        const switchData = SWITCH_DIALOGUES[currentCharacter.id]?.[targetNpcId];

        if (!switchData) {
            const canSwitch = this.gameState.canSwitchToCharacter(targetNpcId);
            if (canSwitch) {
                this.performSwitch(targetNpcId);
                return false;
            } else {
                const targetChar = CHARACTERS[targetNpcId];
                const unlockCriteria = targetChar?.quest?.unlockCriteria;
                let failureMessage = "You can't switch to this character yet.";

                switch(unlockCriteria) {
                    case 'defeat1Boss':
                        failureMessage = "I need you to prove yourself in combat first. Defeat one of the named bosses: DD, SS, HB, or CD.";
                        break;
                    case 'defeat3Agents':
                        failureMessage = "I need you to prove yourself in combat first. Defeat at least 3 agents.";
                        break;
                    case 'findPuzzlePiece':
                        failureMessage = "Find the puzzle piece first, then we can switch.";
                        break;
                    case 'bringLostAnimal':
                        failureMessage = "Bring me the lost animal, and then we can switch.";
                        break;
                    case 'talkToAll':
                        failureMessage = "Talk to everyone first, then come back to me.";
                        break;
                    case 'beatMiniGame':
                        failureMessage = "Let me test your aim first.";
                        if (targetNpcId === 'nicholas') {
                            this.showingMenu = false;
                            this.currentDialogue = normalizeDialogue([
                                { speaker: 'npc', text: "Hold on. Before we switch, I need to know you can handle my abilities. Let me test your aim." }
                            ]);
                            this.currentLineIndex = 0;
                            this.isActive = true;
                            this.pendingMiniGame = targetNpcId;
                            this.startTextCrawl();
                            return true;
                        }
                        break;
                    case 'beOpalCompleted':
                        failureMessage = "Complete Opal's quest first.";
                        break;
                    case 'playedAllCharacters':
                        failureMessage = "Experience all perspectives first, then come back.";
                        break;
                }

                this.showingMenu = false;
                this.currentDialogue = normalizeDialogue([
                    { speaker: 'npc', text: failureMessage }
                ]);
                this.currentLineIndex = 0;
                this.isActive = true;
                this.startTextCrawl();
                return true;
            }
        }

        let dialogueToShow;

        if (!hasShownFirst) {
            dialogueToShow = switchData.firstTime;
            this.gameState.switchDialogueShown = { ...this.gameState.switchDialogueShown, [switchKey]: true };
        } else {
            const criteriaMetNow = this.gameState.canSwitchToCharacter(targetNpcId);

            const targetChar = typeof CHARACTERS !== 'undefined' ? CHARACTERS[targetNpcId] : null;
            const unlockCriteria = targetChar?.quest?.unlockCriteria;
            if (!criteriaMetNow && unlockCriteria === 'beatMiniGame' && switchData.preMinigame) {
                dialogueToShow = switchData.preMinigame;
                this.pendingMiniGame = targetNpcId;
            }

            if (!dialogueToShow) {
                if (criteriaMetNow) {
                    dialogueToShow = switchData.success;
                    this.pendingSwitch = targetNpcId;
                } else {
                    dialogueToShow = switchData.failure;
                }
            }
        }

        if (!dialogueToShow || dialogueToShow.length === 0) {
            const canSwitch = this.gameState.canSwitchToCharacter(targetNpcId);
            if (canSwitch) {
                this.performSwitch(targetNpcId);
            }
            return false;
        }

        this.currentDialogue = normalizeDialogue(dialogueToShow);
        this.currentLineIndex = 0;
        this.isActive = true;
        this.isSwitchDialogue = true;
        this.switchTargetNpc = targetNpcId;
        this.startTextCrawl();

        return true;
    },

    performSwitch(targetNpcId) {
        this.switchToCharacter(targetNpcId);
    },

    handleMiniGameComplete(success, targetNpcId) {
        this.requiresMiniGame = false;
        const currentCharacter = this.gameState.getCurrentCharacter();

        if (!currentCharacter) {
            console.warn('handleMiniGameComplete: currentCharacter is null or undefined');
            return false;
        }

        const switchData = SWITCH_DIALOGUES[currentCharacter.id]?.[targetNpcId];

        if (!switchData) {
            if (success) {
                this.performSwitch(targetNpcId);
            }
            return false;
        }

        const dialogueToShow = success ? switchData.success : switchData.failure;

        if (!dialogueToShow || dialogueToShow.length === 0) {
            if (success) {
                this.performSwitch(targetNpcId);
            }
            return false;
        }

        this.currentDialogue = normalizeDialogue(dialogueToShow);
        this.currentLineIndex = 0;
        this.isActive = true;
        this.isSwitchDialogue = true;
        this.switchTargetNpc = targetNpcId;
        this.pendingSwitch = success ? targetNpcId : null;
        this.startTextCrawl();

        return true;
    },
};

Object.assign(DialogueManager.prototype, dialogueSwitchMethods);
