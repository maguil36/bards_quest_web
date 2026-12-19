// dialogueAmulet.js: the Ability Amulet hand-over between Austine and Chloe, both ways and from either side. The one
// holding it can give it (giveAmulet: Austine to Chloe; returnAmulet: Chloe to Austine), and the one without it can ask
// for it (askAmuletChloe: Austine asks Chloe; askAmuletAustine: Chloe asks Austine). A classic script loaded right after dialogueLogic.js; it adds its methods to
// DialogueManager.prototype. Lines use speaker 'player' for the current character and 'npc' for the other one.

const AMULET_ITEM = 'ability_amulet';

// The hand-over option for a giver. It needs the amulet fetchable (map/sylladex): when it is not, the option is shown
// disabled with the reason.
function handOverOption(gs, giverId, id, label) {
    const ok = gs.canFetch(giverId, AMULET_ITEM);
    return { id, label: ok ? label : `${label}: ${gs.fetchBlockReason(giverId, AMULET_ITEM)}`, enabled: ok };
}

const AMULET_LINES = {
    giveAmulet: {
        moved: [
            { speaker: 'player', text: "Chloe, I've been thinking about the Ability Amulet. I'd like you to have it." },
            { speaker: 'npc', text: "Austine, that's yours. You read the mind seals with it." },
            { speaker: 'player', text: "I can read the seals by hand. You can channel healing through it, and the people around us need that more than I need a shortcut." },
            { speaker: 'npc', text: "*Chloe takes the amulet carefully. It warms in her palm.*" },
            { speaker: 'npc', text: "Thank you. I didn't expect you to think of me first." },
            { speaker: 'player', text: "Use it well. I trust you with it." }
        ],
        full: [
            { speaker: 'player', text: "Chloe, I'd like you to have the Ability Amulet." },
            { speaker: 'npc', text: "I'd love to focus my healing with it, but my pack is full. I have no room for it." },
            { speaker: 'player', text: "Then make some room. I'll hold onto it until you do." }
        ]
    },
    askAmuletChloe: {
        moved: [
            { speaker: 'player', text: "Chloe, could I have the Ability Amulet for a while? There are mind seals ahead." },
            { speaker: 'npc', text: "Of course. It's always been more yours than mine." },
            { speaker: 'npc', text: "*Chloe unclasps the amulet and presses it into Austine's hand.*" },
            { speaker: 'player', text: "Thank you. Ask for it back whenever someone needs healing." }
        ],
        full: [
            { speaker: 'player', text: "Chloe, could I have the Ability Amulet for a while?" },
            { speaker: 'npc', text: "You can, but your pack is full. Clear a slot and come back for it." }
        ]
    },
    askAmuletAustine: {
        moved: [
            { speaker: 'player', text: "Austine, may I borrow the Ability Amulet? I can focus my healing through it." },
            { speaker: 'npc', text: "Take it. The seals can wait; people getting hurt can't." },
            { speaker: 'npc', text: "*Austine unclips the amulet from his belt and hands it over.*" },
            { speaker: 'player', text: "I'll give it back when you need it. Just ask." }
        ],
        full: [
            { speaker: 'player', text: "Austine, may I borrow the Ability Amulet?" },
            { speaker: 'npc', text: "Gladly, but your pack is full. Make some room first." }
        ]
    },
    returnAmulet: {
        moved: [
            { speaker: 'player', text: "Austine, I'm giving the Ability Amulet back. The mind seals need it more than my healing does." },
            { speaker: 'npc', text: "You're sure? You were the one who could focus it." },
            { speaker: 'player', text: "I can manage without it for now. You read the seals faster with it than anyone else could." },
            { speaker: 'npc', text: "*Austine takes the amulet and clips it to his belt.*" },
            { speaker: 'npc', text: "Thank you for returning it, Chloe. I'll keep it safe." }
        ],
        full: [
            { speaker: 'player', text: "Austine, I'm giving the Ability Amulet back." },
            { speaker: 'npc', text: "I'd take it, but my pack is full. I have no room for it right now." },
            { speaker: 'player', text: "Then I'll keep hold of it until you clear a slot." }
        ]
    }
};

const amuletMethods = {
    // The menu option for the hand-over between the current character and the NPC, or null when there is none.
    amuletMenuOption(currentId, npcId) {
        const gs = this.gameState;
        if (currentId === 'austine' && npcId === 'chloe' && gs.hasInInventory('austine', AMULET_ITEM)) {
            return handOverOption(gs, 'austine', 'giveAmulet', 'Give the Ability Amulet');
        }
        if (currentId === 'chloe' && npcId === 'austine' && gs.hasInInventory('chloe', AMULET_ITEM)) {
            return handOverOption(gs, 'chloe', 'returnAmulet', 'Return the Ability Amulet');
        }
        // The other one holds it: ask for it (the holder must be able to fetch it).
        if (currentId === 'austine' && npcId === 'chloe' && gs.hasInInventory('chloe', AMULET_ITEM)) {
            return handOverOption(gs, 'chloe', 'askAmuletChloe', 'Ask for the Ability Amulet');
        }
        if (currentId === 'chloe' && npcId === 'austine' && gs.hasInInventory('austine', AMULET_ITEM)) {
            return handOverOption(gs, 'austine', 'askAmuletAustine', 'Ask for the Ability Amulet');
        }
        return null;
    },

    // Shows the notice lines from DialogueManager's talk (QuestLogic.recordItemsGiven) for items that cannot be given yet.
    showGiveNotices(notices) {
        if (!Array.isArray(notices) || !notices.length || !this.game?.player) return;
        notices.forEach((text, i) => {
            this.game.showFloatingText?.(this.game.player.x, this.game.player.y - 40 - i * 18, text, '#ffb0b0');
        });
    },

    // Starts the hand-over dialogue. The item moves when the dialogue starts (and is saved), unless the receiver's
    // inventory is full: then nothing moves and the NPC says so.
    startAmuletDialogue(optionId) {
        // Who hands it to whom: Austine gives / Chloe asks Austine -> to Chloe; Chloe returns / Austine asks Chloe -> to Austine.
        const toChloe = optionId === 'giveAmulet' || optionId === 'askAmuletAustine';
        const fromId = toChloe ? 'austine' : 'chloe';
        const toId = toChloe ? 'chloe' : 'austine';
        const gs = this.gameState;

        // The giver must be able to fetch it (the menu shows why when not). Then the receiver captchalogues it: if the
        // receiver's sylladex is full nothing moves.
        if (!gs.canFetch(fromId, AMULET_ITEM)) return false;
        const moved = gs.captchalogue(toId, AMULET_ITEM, { refuse: true }).ok;
        if (moved) gs.removeFromInventory(fromId, AMULET_ITEM);
        gs.save();

        const lines = AMULET_LINES[optionId][moved ? 'moved' : 'full'];
        this.currentDialogue = lines.map(line => ({ speaker: line.speaker, text: line.text }));
        this.currentLineIndex = 0;
        this.isActive = true;
        this.isSwitchDialogue = false;
        this.startTextCrawl();

        if (moved && this.game?.player) {
            const name = toId.charAt(0).toUpperCase() + toId.slice(1);
            this.game.showFloatingText?.(this.game.player.x, this.game.player.y - 40, `${name} received the Ability Amulet`, '#5db473');
        }
        return true;
    }
};

Object.assign(DialogueManager.prototype, amuletMethods);
