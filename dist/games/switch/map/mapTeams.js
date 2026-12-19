// Teams: who may travel together (see docs/game-switch-map-characters.md, "The party").
// The party (up to PARTY_MAX followers) plus the current character must all fit inside one team.
// Isabela is on both teams; Victor is on none and can never join or be asked.
// `partyTeamMethods` are mixed into GameState.prototype by mapCharacters.js (`this` is the GameState).

export const TEAMS = {
    prospit: ['isabela', 'opal', 'alexis', 'tyson'],
    derse: ['isabela', 'austine', 'chloe', 'nicholas'],
};

export const PARTY_MAX = 3; // the player plus 3 makes a team of 4

// The names of the teams a character is on (empty for Victor and unknown ids).
export function teamsOf(id) {
    return Object.keys(TEAMS).filter(team => TEAMS[team].includes(id));
}

// True when one team holds every id in the list.
export function fitInOneTeam(ids) {
    return Object.values(TEAMS).some(members => ids.every(id => members.includes(id)));
}

export const partyTeamMethods = {

    // Would `id` say yes to "Ask to join you" right now? { ok: true } or { ok: false, code, reason }.
    // Codes, in order: 'member' (already with you), 'team' (not on a team with you and the party), 'full' (PARTY_MAX
    // reached), 'notReady' (you could not switch to them yet: they join only once their switch criteria are met).
    // `name` is only used to word the reason.
    partyJoinStatus(id, name = id) {
        if (this.isInParty(id)) return { ok: false, code: 'member', reason: 'Already with you' };
        if (!teamsOf(id).length || !fitInOneTeam([this.currentCharacter, ...this.partyIds(), id])) {
            return { ok: false, code: 'team', reason: 'Not on your team' };
        }
        if (this.partyIds().length >= PARTY_MAX) return { ok: false, code: 'full', reason: 'Your team is full' };
        if (!this.canSwitchToCharacter(id)) return { ok: false, code: 'notReady', reason: `${name} is not ready yet` };
        return { ok: true };
    },

    canJoinParty(id) {
        return this.partyJoinStatus(id).ok;
    },

    // Drops everything the party must not hold: the current character, anyone outside a team, unknown ids and bad
    // modes, and members who no longer fit one team together with the current character (join order wins) or
    // exceed PARTY_MAX. Returns the ids that were dropped for not fitting (not the invalid ones), so callers can tell the player.
    sanitizeParty() {
        const clean = {};
        const kept = [];
        const dropped = [];
        for (const [id, mode] of Object.entries(this.party || {})) {
            if (id === this.currentCharacter || !teamsOf(id).length) continue;
            if (id === 'opal' && this.opalWaitsForAlexis()) continue; // locked until Alexis talks to her (old saves, debug)
            if (mode !== 'follow' && mode !== 'wait') continue;
            if (kept.length >= PARTY_MAX || !fitInOneTeam([this.currentCharacter, ...kept, id])) {
                dropped.push(id);
                continue;
            }
            clean[id] = mode;
            kept.push(id);
        }
        this.party = clean;
        return dropped;
    },
};
