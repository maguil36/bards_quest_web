// gameAgents.js: agents methods of SwitchGame. Mixed into SwitchGame.prototype by game.js; `this` is the game.

export const gameAgentsMethods = {
    updateAgents() {
        this.mapAI.updateAgents();
    },

    updateAgentPatrol(agent) {
        return this.mapAI.updateAgentPatrol(agent);
    },

    checkAgentDetection(agent) {
        this.mapAI.checkAgentDetection(agent);
    },

    startEncounterDialogue(agent) {
        this.gameOrchestrator.switchToEncounterDialogueMode(agent);
    },

    startAgentCombat(agent) {
        if (this.audioManager && typeof this.audioManager.stopEncounterMusic === 'function') {
            this.audioManager.stopEncounterMusic();
        }
        this.gameOrchestrator.onCombatTriggered(agent);
    },

    checkCollision(x, y, width, height, excludeAgent = null) {
        return this.mapInteractions.checkCollision(x, y, width, height, excludeAgent);
    },

    useCombatMove(moveIndex) {
        this.battleController.useCombatMove(moveIndex);
    },

    executeEnemyTurn() {
        this.battleController.executeEnemyTurn();
    },

    endCombat(playerWon) {
        this.battleController.endCombat(playerWon);
    }
};
