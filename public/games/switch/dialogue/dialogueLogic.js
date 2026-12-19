// Dialogue system for the Switch game
// NPCs are the same as the playable characters. Each NPC has different dialogue
// based on which character is talking to them.
// This file holds the DialogueManager class core. The rest of its methods are in the mixin scripts loaded after it
// (dialogueLines, dialogueComplete, dialogueMenu, dialogueSwitch, dialogueSpecialCases, dialogueWeapons, then the
// amulet and party scripts), each added to DialogueManager.prototype.

// Helper function to convert arrays to dialogue objects in back-and-forth format
function normalizeDialogue(dialogue) {
    if (!Array.isArray(dialogue)) return [];
    return dialogue.map((line, idx) => {
        if (typeof line === 'string') {
            return { speaker: idx % 2 === 0 ? 'npc' : 'player', text: line };
        }
        return {
            speaker: line.speaker || (idx % 2 === 0 ? 'npc' : 'player'),
            text: line.text
        };
    });
}
class DialogueManager {
    constructor(gameState, npcs = null, game = null) {
        this.gameState = gameState;
        this.npcs = npcs || (typeof NPCS !== 'undefined' ? NPCS : []);

        if (game) {
            this.game = game;
            this.healCharacter = (charId) => game.combatSystem?.healCharacter(charId);
            this.switchToCharacter = (charId) => game.switchToCharacter?.(charId);
            this.hideDialogue = () => {
                if (game.dialogueBox) game.dialogueBox.style.display = 'none';
                game.showingDialogue = false;
            };
        } else {
            this.healCharacter = () => {};
            this.switchToCharacter = () => {};
            this.hideDialogue = () => {};
        }

        this.currentDialogue = null;
        this.currentLineIndex = 0;
        this.isActive = false;
        this.currentNPC = null;

        this.showingMenu = false;
        this.menuOptions = [];
        this.selectedMenuOption = 0;
        this.isSwitchDialogue = false;
        this.pendingSwitch = null;
        this.pendingMiniGame = null;
        this.pendingAxePick = false;
        this.switchTargetNpc = null;

        this.textCrawlEnabled = true;
        this.charactersPerSecond = 40;
        this.currentTextProgress = 0;
        this.fullText = '';
        this.isTextComplete = false;
        this.delayTextCrawlStart = false;
    }

    // Start a dialogue with an NPC
    startDialogue(npcId) {
        let npc = this.npcs.find(n => n.id === npcId);
        if (!npc) {
            // Allow self or off-list NPCs by falling back to CHARACTERS table
            if (typeof CHARACTERS !== 'undefined' && CHARACTERS[npcId]) {
                const c = CHARACTERS[npcId];
                npc = {
                    id: c.id,
                    name: c.name,
                    color: c.color,
                    position: c.position || { x: 0, y: 0 }
                };
            } else {
                console.error(`No NPC or character found with id: ${npcId}`);
                return false;
            }
        }

        const dialogueEntry = DIALOGUES[npcId];
        const currentCharacter = this.gameState.getCurrentCharacter();

        // Try to fetch authored dialogue first
        let characterDialogue = dialogueEntry && dialogueEntry.dialogues
            ? dialogueEntry.dialogues[currentCharacter.id]
            : null;

        // Fallback: generate a simple generic dialogue so interaction always works
        if (!characterDialogue) {
            const npcName = npc.name || (typeof CHARACTERS !== 'undefined' && CHARACTERS[npcId] && CHARACTERS[npcId].name) || 'Stranger';
            const charName = currentCharacter.name || 'Traveler';
            if (npcId === currentCharacter.id) {
                // Self-reflection fallback
                characterDialogue = [
                    { speaker: 'player', text: `${charName} gathers their thoughts...` },
                    { speaker: 'npc', text: 'The world hums quietly around you.' },
                    { speaker: 'player', text: 'I should speak to everyone before moving on.' },
                ];
            } else {
                characterDialogue = [
                    { speaker: 'npc', text: `Hello, ${charName}.` },
                    { speaker: 'player', text: `Hi, ${npcName}.` },
                    { speaker: 'npc', text: `Safe travels.` },
                ];
            }
        }

        // Normalize all dialogue into back-and-forth objects
        characterDialogue = normalizeDialogue(characterDialogue);

        this.currentNPC = npc;
        this.currentDialogue = characterDialogue;
        this.currentLineIndex = 0;
        this.isActive = true;

        if (!this.delayTextCrawlStart) {
            this.startTextCrawl();
        }

        return true;
    }

    // Start an encounter dialogue with an enemy
    startEncounterDialogue(enemyType) {
        const encounterDialogue = typeof AGENT_ENCOUNTER_DIALOGUES !== 'undefined'
            ? AGENT_ENCOUNTER_DIALOGUES.spotted
            : [
                { speaker: 'npc', text: "A Derse Agent blocks your path!" },
                { speaker: 'npc', text: "Prepare for battle!" }
            ];

        const npc = {
            id: enemyType,
            name: 'Derse Agent',
            color: '#000000',
            position: { x: 0, y: 0 }
        };

        this.currentNPC = npc;
        this.currentDialogue = normalizeDialogue(encounterDialogue);
        this.currentLineIndex = 0;
        this.isActive = true;
        this.isEncounterDialogue = true;
        this.startTextCrawl();

        return true;
    }

    // Cancel dialogue without recording completion (used when user closes the window)
    cancelDialogue() {
        this.currentDialogue = null;
        this.currentLineIndex = 0;
        this.isActive = false;
        this.currentNPC = null;
        this.showingMenu = false;
        this.isSwitchDialogue = false;
        this.isPartyDialogue = false;
        this.pendingSwitch = null;
        this.pendingMiniGame = null;
        this.pendingAxePick = false;
    }

    // Check if dialogue is active
    isDialogueActive() {
        return this.isActive;
    }

    // Get current NPC info
    getCurrentNPC() {
        return this.currentNPC;
    }

    // Get dialogue progress
    getProgress() {
        if (!this.isActive || !this.currentDialogue) return { current: 0, total: 0 };
        return {
            current: this.currentLineIndex + 1,
            total: this.currentDialogue.length
        };
    }
}

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { DIALOGUES, DialogueManager };
}
