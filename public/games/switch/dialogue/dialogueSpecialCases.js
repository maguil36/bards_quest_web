// dialogueSpecialCases.js: the special conversations that are not talk or switch: Chloe's healing (showHealingDialogue),
// the mini-game challenge (showMiniGameChallengeDialogue) and the mini-game result (showMinigameResultDialogue). The
// authored lines of dialogueSpecial.js are used here. A classic script loaded after dialogueLogic.js; it adds its methods
// to DialogueManager.prototype.
'use strict';

const dialogueSpecialCasesMethods = {
    showHealingDialogue() {
        // Chloe needs something to focus her healing: without the Ability Amulet she explains and does not heal.
        if (!this.gameState.canUseItem('chloe', 'ability_amulet')) {
            this.currentDialogue = [
                { speaker: 'player', text: "Chloe, I need healing..." },
                { speaker: 'npc', text: "I want to help, but I can't channel healing without something to focus it." },
                { speaker: 'npc', text: "The Ability Amulet would do it, but it only works from my hand. Ask Austine to lend it to me." },
                { speaker: 'player', text: "Understood. I'll talk to Austine." }
            ];
            this.currentLineIndex = 0;
            this.isActive = true;
            this.isSwitchDialogue = false;
            this.startTextCrawl();
            return;
        }

        const currentChar = this.gameState.getCurrentCharacter();
        const currentHp = this.gameState.characters[currentChar.id]?.currentHp;
        // Full HP comes from the character's combat stats (this used to be a hard-coded 100, so healing never ran)
        const maxHp = window.CHARACTER_STATS?.[currentChar.id]?.maxHp ?? 100;

        if (currentHp >= maxHp) {
            this.currentDialogue = [
                { speaker: 'player', text: "Chloe, could you heal me?" },
                { speaker: 'npc', text: "You're already at full health! You don't need healing right now." },
                { speaker: 'player', text: "Thanks for checking though." }
            ];
        } else {
            this.currentDialogue = [
                { speaker: 'player', text: "Chloe, I need healing..." },
                { speaker: 'npc', text: "Of course. Let me help you." },
                { speaker: 'npc', text: "*Chloe's gentle energy washes over you*" },
                { speaker: 'npc', text: "There. You should feel better now." },
                { speaker: 'player', text: "Thanks, Chloe. That really helped." }
            ];

            this.healCharacter(currentChar.id);
        }

        this.currentLineIndex = 0;
        this.isActive = true;
        this.isSwitchDialogue = false;
        this.startTextCrawl();
    },

    showMiniGameChallengeDialogue() {
        this.currentDialogue = [
            { speaker: 'player', text: "Hey Nicholas, I've been watching you with that bow. Think you can beat me?" },
            { speaker: 'npc', text: "A shooting contest? Oh, you're on. I've been practicing my whole life for this." },
            { speaker: 'player', text: "Let's see what you've got then." },
            { speaker: 'npc', text: "*Nicholas grins and nocks an arrow*" },
            { speaker: 'npc', text: "May the best shot win." }
        ];
        this.currentLineIndex = 0;
        this.isActive = true;
        this.pendingMiniGame = 'nicholas';
        this.startTextCrawl();
    },
    // Show minigame result dialogue for Nicholas
    showMinigameResultDialogue(npcId, success) {
        let npc = this.npcs.find(n => n.id === npcId);
        if (!npc && typeof CHARACTERS !== 'undefined' && CHARACTERS[npcId]) {
            const c = CHARACTERS[npcId];
            npc = {
                id: c.id,
                name: c.name,
                color: c.color,
                position: c.position || { x: 0, y: 0 }
            };
        }

        if (!npc) {
            console.error(`No NPC found with id: ${npcId}`);
            return false;
        }

        const resultType = success ? 'success' : 'failure';
        const dialogue = SPECIAL_DIALOGUES?.nicholasMinigame?.[resultType];

        if (!dialogue) {
            console.error(`No minigame dialogue found for ${npcId} - ${resultType}`);
            return false;
        }

        this.currentNPC = npc;
        this.currentDialogue = normalizeDialogue(dialogue);
        this.currentLineIndex = 0;
        this.isActive = true;
        this.isSwitchDialogue = false;
        this.startTextCrawl();

        if (success) {
            this.pendingSwitch = npcId;
        }

        setTimeout(() => {
            if (this.isActive && this.currentDialogue) {
                this.completeDialogue();
                this.hideDialogue();
            }
        }, 3000);

        return true;
    },
};

Object.assign(DialogueManager.prototype, dialogueSpecialCasesMethods);
