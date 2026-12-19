// dialogueWeapons.js: Alexis's weapons with Isabela and Victor: the steal talk (showStealWeaponDialogue) and the axe gift
// once the pick list is done (startAxeGiftDialogue). A classic script loaded after dialogueLogic.js; it adds its methods
// to DialogueManager.prototype.
'use strict';

const dialogueWeaponsMethods = {
    showStealWeaponDialogue() {
        const npcId = this.currentNPC.id;
        const npcName = this.currentNPC.name || npcId;

        if (!this.gameState.stolenWeapons) {
            this.gameState.stolenWeapons = { stolen: [], available: ['austine', 'chloe', 'nicholas', 'opal', 'tyson', 'isabela'] };
        }

        // The weapon Alexis takes goes into her strife deck (STOLEN_WEAPONS, map/mapAlchemy.js).
        const weaponName = this.gameState.stolenWeaponName?.(npcId) || 'their weapon';

        if (npcId === 'victor') {
            this.currentDialogue = [
                { speaker: 'player', text: `Hey ${npcName}, mind if I borrow that weapon?` },
                { speaker: 'npc', text: 'Oh, you want this old thing?' },
                { speaker: 'npc', text: '*Victor pulls out a ceremonial blade covered in strange stains*' },
                { speaker: 'npc', text: 'I\'ve had it for centuries. It\'s seen... things.' },
                { speaker: 'player', text: '...' },
                { speaker: 'player', text: 'You know what, I\'m good. I think I have enough weapons.' },
                { speaker: 'player', text: '(That thing looks cursed. I\'m not touching it.)' }
            ];
            this.currentLineIndex = 0;
            this.isActive = true;
            this.isSwitchDialogue = false;
            this.startTextCrawl();
            return;
        }

        if (npcId === 'isabela') {
            // Isabela only has axes to give once she has made one (alexisAxeChoices). The pick list opens after these lines.
            if (this.gameState.alexisAxeChoices().length === 0) {
                this.currentDialogue = [
                    { speaker: 'player', text: 'Hey Isabela, got a spare axe?' },
                    { speaker: 'npc', text: 'Not yet. Let me alchemize something better than this old one first.' },
                    { speaker: 'player', text: '(I\'ll come back once she makes a new axe.)' }
                ];
            } else {
                const ownsZillyhoo = this.gameState.alchemy?.isabelaWeapons?.includes('zillyhooAxe');
                this.currentDialogue = [
                    { speaker: 'player', text: 'Hey Isabela, can I have one of your axes?' },
                    { speaker: 'npc', text: ownsZillyhoo ? 'Fine. Pick one. Not the Axe of Zillyhoo, that one stays with me.' : 'Fine. Pick one.' }
                ];
                this.pendingAxePick = true;
            }
            this.currentLineIndex = 0;
            this.isActive = true;
            this.isSwitchDialogue = false;
            this.startTextCrawl();
            return;
        }

        this.gameState.stolenWeapons.stolen.push(npcId);

        if (!this.gameState.weaponsCollected) {
            this.gameState.weaponsCollected = {};
        }
        if (!this.gameState.weaponsCollected['alexis']) {
            this.gameState.weaponsCollected['alexis'] = [];
        }
        this.gameState.weaponsCollected['alexis'].push(npcId);

        this.gameState.save();

        const stolenCount = this.gameState.stolenWeapons.stolen.length;

        this.currentDialogue = [
            { speaker: 'player', text: `Hey ${npcName}, mind if I borrow that weapon?` },
            { speaker: 'npc', text: 'Wait, what are you doing?' },
            { speaker: 'player', text: '*Swiftly takes the weapon*' },
            { speaker: 'player', text: `Got it! ${weaponName} acquired. ALTERNATE swaps it in during a strife.` },
            { speaker: 'npc', text: 'Alexis! Give that back!' },
            { speaker: 'player', text: `Finders keepers. I'll put it to good use. (${stolenCount}/6 weapons collected)` }
        ];

        this.currentLineIndex = 0;
        this.isActive = true;
        this.isSwitchDialogue = false;
        this.startTextCrawl();

        if (this.game && this.game.questLogic) {
            this.game.questLogic.autoCompleteHistoricalActions('alexis');

            if (this.game.updateQuestUI) {
                this.game.updateQuestUI();
            }
        }
    },

    // Isabela hands Alexis the axe picked from the list (map/mapAxePickUI.js). Returns false if she cannot give it.
    // The first axe from Isabela also counts as Alexis's weapon collected, once (the same as the other steals).
    startAxeGiftDialogue(axeId, axeName) {
        if (!this.gameState.giveAxeToAlexis(axeId)) return false;

        if (!this.gameState.stolenWeapons) {
            this.gameState.stolenWeapons = { stolen: [], available: ['austine', 'chloe', 'nicholas', 'opal', 'tyson', 'isabela'] };
        }
        if (!this.gameState.stolenWeapons.stolen.includes('isabela')) {
            this.gameState.stolenWeapons.stolen.push('isabela');
            if (!this.gameState.weaponsCollected) {
                this.gameState.weaponsCollected = {};
            }
            if (!this.gameState.weaponsCollected['alexis']) {
                this.gameState.weaponsCollected['alexis'] = [];
            }
            this.gameState.weaponsCollected['alexis'].push('isabela');
            this.gameState.save();

            if (this.game && this.game.questLogic) {
                this.game.questLogic.autoCompleteHistoricalActions('alexis');
                if (this.game.updateQuestUI) {
                    this.game.updateQuestUI();
                }
            }
        }

        this.currentNPC = this.npcs.find(n => n.id === 'isabela') || { id: 'isabela', name: 'Isabela' };
        this.currentDialogue = [
            { speaker: 'npc', text: 'Here. Try not to lose it.' },
            { speaker: 'player', text: `${axeName} acquired! ALTERNATE swaps it in during a strife.` }
        ];
        this.currentLineIndex = 0;
        this.isActive = true;
        this.isSwitchDialogue = false;
        this.isEncounterDialogue = false;
        this.startTextCrawl();
        return true;
    },
};

Object.assign(DialogueManager.prototype, dialogueWeaponsMethods);
