// dialogueMenu.js: the conversation menu: showInteractionMenu builds the options for an NPC, selectMenuOption runs the
// chosen one, navigateMenu and confirmMenuSelection handle the keys. A classic script loaded after dialogueLogic.js; it adds
// its methods to DialogueManager.prototype.
'use strict';

const dialogueMenuMethods = {
    // Show interaction menu for an NPC
    showInteractionMenu(npcId) {
        let npc = this.npcs.find(n => n.id === npcId);
        if (!npc) {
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

        // Talking to Chloe while the pet follows you hands the pet over (see map/mapPet.js).
        if (npcId === 'chloe') this.game?.deliverPetToChloe?.();

        const currentCharacter = this.gameState.getCurrentCharacter();
        const hasTalkedTo = this.gameState.hasCompletedDialogue(currentCharacter.id, npcId);

        this.currentNPC = npc;
        this.showingMenu = true;
        this.isActive = true;
        this.selectedMenuOption = 0;

        // Opal waits for Alexis after her part (opal_5): she can't be switched to by anyone but Alexis, who talks to her first.
        const opalWaits = npcId === 'opal' && currentCharacter.id !== 'alexis' && this.gameState.opalWaitsForAlexis();

        this.menuOptions = [
            { id: 'talk', label: 'Talk to them', enabled: true },
            { id: 'switch', label: 'Switch character', enabled: hasTalkedTo },
            { id: 'cancel', label: 'Stop talking to them', enabled: true }
        ];

        if (npcId === 'chloe') {
            this.menuOptions.splice(2, 0, { id: 'heal', label: 'Ask for healing', enabled: true });
        }

        if (npcId === 'nicholas') {
            const hasAskedSwitch = this.gameState.dialogues && this.gameState.dialogues['nicholas_ask_switch'];
            this.menuOptions.splice(2, 0, {
                id: 'minigame',
                label: hasAskedSwitch ? 'Challenge to mini-game' : '(Challenge to mini-game)',
                enabled: hasAskedSwitch
            });
        }

        // Austine and Chloe can pass the Ability Amulet between them (see dialogueAmulet.js). Added before Cancel, which stays last.
        const amuletOption = this.amuletMenuOption(currentCharacter.id, npcId);
        if (amuletOption) this.menuOptions.splice(this.menuOptions.length - 1, 0, amuletOption);

        if (currentCharacter.id === 'alexis' && npcId !== 'alexis') {
            const stolenWeapons = this.gameState.stolenWeapons || { stolen: [], available: ['austine', 'chloe', 'nicholas', 'opal', 'tyson', 'isabela'] };
            const alreadyStolen = stolenWeapons.stolen.includes(npcId);
            // Isabela can be asked again and again (she swaps axes), so her option never goes away.
            const isIsabela = npcId === 'isabela';
            this.menuOptions.splice(2, 0, {
                id: 'steal',
                label: isIsabela ? 'Ask for one of her axes' : (alreadyStolen ? 'Already stolen weapon' : 'Steal their weapon'),
                enabled: isIsabela || !alreadyStolen
            });
        }

        // Ask to join you / Wait here / Follow me / Leave the team, right after Switch character (dialogueParty.js).
        const partyOptions = this.partyMenuOptions?.(npcId, npc.name) || [];
        if (partyOptions.length) {
            const at = this.menuOptions.findIndex(opt => opt.id === 'switch');
            this.menuOptions.splice(at + 1, 0, ...partyOptions);
        }

        return true;
    },

    // Select a menu option
    selectMenuOption(optionId) {
        if (!this.showingMenu || !this.currentNPC) return false;

        const option = this.menuOptions.find(opt => opt.id === optionId);
        if (!option || !option.enabled) return false;

        this.showingMenu = false;

        // Alexis talking to Opal once her quest is complete sends the spire sentries away (map/mapSentries.js).
        if (optionId !== 'cancel') this.game?.mapSentries?.noteTalk(this.gameState.currentCharacter, this.currentNPC.id);

        if (['giveAmulet', 'returnAmulet', 'askAmuletChloe', 'askAmuletAustine'].includes(optionId)) {
            return this.startAmuletDialogue(optionId);
        }

        if (optionId === 'partyJoin' || optionId === 'partyMode' || optionId === 'partyLeave') {
            return this.startPartyDialogue(optionId);
        }

        if (optionId === 'talk') {
            return this.startDialogue(this.currentNPC.id);
        } else if (optionId === 'switch') {
            // For now, picking Switch on Victor breaks time (game.startFinalEnding: the ending once everything is
            // done, the time break before that). It starts once this dialogue has closed (endingPending).
            if (typeof CHARACTERS !== 'undefined' && CHARACTERS[this.currentNPC.id]?.isFinalCharacter && this.game) {
                this.game.endingPending = true;
                this.isActive = false;
                return false;
            }
            return this.startSwitchDialogue(this.currentNPC.id);
        } else if (optionId === 'heal') {
            this.showHealingDialogue();
            return true;
        } else if (optionId === 'minigame') {
            this.showMiniGameChallengeDialogue();
            return true;
        } else if (optionId === 'steal') {
            this.showStealWeaponDialogue();
            return true;
        } else if (optionId === 'cancel') {
            this.cancelDialogue();
            return false;
        }

        return false;
    },

    // Navigate menu up or down
    navigateMenu(direction) {
        if (!this.showingMenu) return;

        const enabledIndices = this.menuOptions
            .map((opt, idx) => opt.enabled ? idx : -1)
            .filter(idx => idx !== -1);

        if (enabledIndices.length === 0) return;

        const currentIdx = enabledIndices.indexOf(this.selectedMenuOption);
        let nextIdx;

        if (direction === 'up') {
            nextIdx = currentIdx > 0 ? currentIdx - 1 : enabledIndices.length - 1;
        } else {
            nextIdx = currentIdx < enabledIndices.length - 1 ? currentIdx + 1 : 0;
        }

        this.selectedMenuOption = enabledIndices[nextIdx];
    },

    // Confirm the currently selected menu option
    confirmMenuSelection() {
        if (!this.showingMenu) return false;
        const selectedOption = this.menuOptions[this.selectedMenuOption];
        if (!selectedOption) return false;
        return this.selectMenuOption(selectedOption.id);
    },
};

Object.assign(DialogueManager.prototype, dialogueMenuMethods);
