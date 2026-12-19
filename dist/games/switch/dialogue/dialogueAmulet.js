// dialogueAmulet.js: the Ability Amulet hand-over between Austine and Chloe. Austine offers it (giveAmulet) and Chloe
// can give it back (returnAmulet). A classic script loaded right after dialogueLogic.js; it adds its methods to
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
        const giving = optionId === 'giveAmulet';
        const fromId = giving ? 'austine' : 'chloe';
        const toId = giving ? 'chloe' : 'austine';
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
