// dialogueParty.js: asking a character to join you, and managing a party member, from the conversation menu.
// A classic script loaded after dialogueLogic.js; it adds its methods to DialogueManager.prototype. The team rule
// lives on GameState (map/mapTeams.js: partyJoinStatus), so nothing here needs the game data globals.
// Lines use speaker 'player' for the current character and 'npc' for the other one.

const PARTY_LINES = {
    join: [
        { speaker: 'player', text: "Will you come with me?" },
        { speaker: 'npc', text: "Lead the way. I'm with you." }
    ],
    follow: [
        { speaker: 'player', text: "Come on, follow me." },
        { speaker: 'npc', text: "On my way." }
    ],
    // "Ask to join you" when they will not come yet (partyJoinStatus codes).
    notReady: [
        { speaker: 'player', text: "Will you come with me?" },
        { speaker: 'npc', text: "Not yet. Do what I asked before we could switch, then ask me again." }
    ],
    team: [
        { speaker: 'player', text: "Will you come with me?" },
        { speaker: 'npc', text: "I'm not on your team. I can't travel with you." }
    ],
    full: [
        { speaker: 'player', text: "Will you come with me?" },
        { speaker: 'npc', text: "Your team is already full." }
    ],
    // Leaving the team is how you ask someone to stay: they stop where they stand.
    leave: [
        { speaker: 'player', text: "Stay here for now. I'll go on without you." },
        { speaker: 'npc', text: "All right. I'll be right here if you need me." }
    ]
};

const partyMethods = {
    // The party options for the menu beside "Switch character", or [] when there are none (Victor, or the character
    // is not playable). A following member gets only "Leave the team": there is no "Wait here", asking someone to stay
    // means they leave the team and stay where they stand. A waiting member (the character you left with TAB) also
    // gets "Follow me". Anyone else gets "Ask to join you" (always that label). Like Switch character it is greyed out until you have finished talking to them; after
    // that it can always be asked, and they say yes only once partyJoinStatus is ok (their switch criteria are met).
    partyMenuOptions(npcId, npcName) {
        const gs = this.gameState;
        const known = window.CHARACTERS?.[npcId];
        if (!known || known.isFinalCharacter || typeof gs.partyJoinStatus !== 'function') return [];
        const mode = gs.partyMode(npcId);
        if (mode) {
            const leave = { id: 'partyLeave', label: 'Leave the team', enabled: true };
            return mode === 'follow' ? [leave] : [{ id: 'partyMode', label: 'Follow me', enabled: true }, leave];
        }
        const talked = !!gs.hasCompletedDialogue?.(gs.currentCharacter, npcId);
        return [{ id: 'partyJoin', label: 'Ask to join you', enabled: talked }];
    },

    // Runs a party option (partyJoin, partyMode, partyLeave) and shows the short answer.
    startPartyDialogue(optionId) {
        const gs = this.gameState;
        const npc = this.currentNPC;
        if (!npc) return false;
        const id = npc.id;
        const name = npc.name || id;
        let key;
        let text;

        if (optionId === 'partyJoin') {
            const status = gs.partyJoinStatus(id, name);
            if (status.ok) {
                gs.joinParty(id, 'follow');
                key = 'join';
                text = `${name} joins you`;
            } else {
                key = PARTY_LINES[status.code] ? status.code : 'notReady';
            }
        } else if (optionId === 'partyMode') {
            // Only offered to a waiting member: they start following.
            if (gs.partyMode(id) !== 'follow') gs.togglePartyMode(id);
            key = 'follow';
            text = `${name} follows you`;
        } else {
            gs.leaveParty(id);
            key = 'leave';
            text = `${name} leaves the team`;
        }
        gs.save();

        this.currentDialogue = PARTY_LINES[key].map(line => ({ speaker: line.speaker, text: line.text }));
        this.currentLineIndex = 0;
        this.isActive = true;
        this.isSwitchDialogue = false;
        this.isPartyDialogue = true; // a party answer is not a conversation: it must not count as talking to them
        this.startTextCrawl();

        const player = this.game?.player;
        if (player && text) this.game.showFloatingText?.(player.x, player.y - 40, text, window.CHARACTERS?.[id]?.color || '#ffffff');
        return true;
    }
};

Object.assign(DialogueManager.prototype, partyMethods);
