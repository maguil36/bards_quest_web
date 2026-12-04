// The party: teammates who follow the player (see docs/game-switch-map-towers.md, "The party").
//   F beside a teammate you may switch to: they join the party and follow you.
//   F beside a party member: toggles follow / wait here.
//   TAB: control passes to the next party member (fading if they are on another floor). The character
//        you leave joins the party and waits where they stand.
// Party state lives on GameState (`party: { [id]: 'follow' | 'wait' }`, join order = TAB order).
// Party members are the NPC objects in game.npcs. The story switch (talking to a character) is separate:
// see game.switchToCharacter, which takes the new character out of the party.

import { CHARACTERS, NPCS } from './mapCharacters.js';
import { SPAWN_FACING } from './mapData.js';
import { GAME_CONSTANTS } from '../constants.js';
import { followStep, persistFollower, playerBox, placeNearLanding, closeEnoughToWarp, newWalk } from './mapFollow.js';

const REACH = 50; // same reach as talking (mapInteractions.tryInteract)

// The closest character NPC within reach that could be a teammate (not the player, not the pet).
export function teammateInReach(game) {
    const { player, npcs, gameState } = game;
    const cx = player.x + player.width / 2;
    const cy = player.y + player.height / 2;
    let best = null;
    let bestDistance = REACH;
    for (const npc of npcs) {
        if (!npc.position || npc.id === gameState.currentCharacter || !CHARACTERS[npc.id]) continue;
        const distance = Math.hypot(cx - (npc.position.x + 16), cy - (npc.position.y + 16));
        if (distance < bestDistance) {
            best = npc;
            bestDistance = distance;
        }
    }
    return best;
}

// The F prompt for a teammate beside the player, or null when F does nothing there.
export function partyPromptLabel(game, npc) {
    if (!npc || !CHARACTERS[npc.id]) return null;
    const { gameState } = game;
    const name = CHARACTERS[npc.id].name;
    const mode = gameState.partyMode(npc.id);
    if (mode === 'follow') return `F: Tell ${name} to wait`;
    if (mode === 'wait') return `F: Tell ${name} to follow`;
    if (gameState.canJoinParty(npc.id)) return `F: Bring ${name} along`;
    return null;
}

// F key. Returns true when something happened.
export function toggleTeammate(game) {
    const npc = teammateInReach(game);
    if (!npc) return false;
    const { gameState, player } = game;
    const id = npc.id;
    const name = CHARACTERS[id].name;

    let text;
    if (gameState.isInParty(id)) {
        text = gameState.togglePartyMode(id) === 'follow' ? `${name} follows you` : `${name} waits here`;
    } else if (gameState.canJoinParty(id)) {
        gameState.joinParty(id, 'follow');
        text = `${name} follows you`;
    } else {
        // Not switchable yet (or Victor): say so instead of silently ignoring F.
        game.showFloatingText(player.x, player.y - 40, `${name} won't come along yet`, '#c8a070');
        return true;
    }

    gameState.save();
    game.showFloatingText(player.x, player.y - 40, text, CHARACTERS[id].color || '#ffffff');
    return true;
}

// TAB key: hands control to the next party member. Returns true when a switch started.
export function tabSwitch(game) {
    const { gameState: gs, player, tileSize: t } = game;
    const next = gs.partyIds().find(id => {
        if (id === 'victor' || !gs.canSwitchToCharacter(id)) return false;
        return game.npcs.some(n => n.id === id && n.position);
    });
    if (!next) {
        game.showFloatingText(player.x, player.y - 40, 'No one is with you yet', '#c8a070');
        return false;
    }

    const member = game.npcs.find(n => n.id === next);
    const floor = game.getFloorAt(member.position.x + t / 2, member.position.y + t / 2);
    if (floor && floor !== game.currentFloor) {
        // The fade runs first; updateFloorTransition calls swapControlTo at the black point.
        game.transition = { phase: 'out', t: 0, duration: GAME_CONSTANTS.FLOOR_FADE_MS, from: null, to: null, party: next };
        return true;
    }
    return swapControlTo(game, next);
}

// Makes `id` the player. The character who was the player joins the party and waits where they are.
// Does not touch the story-switch state (no interaction counts, no switch counts, no former partner).
export function swapControlTo(game, id) {
    const { gameState: gs, player, tileSize: t } = game;
    const incoming = game.npcs.find(n => n.id === id);
    if (!incoming?.position || !gs.canSwitchToCharacter(id)) return false;

    const leaving = gs.getCurrentCharacter();
    const landing = { x: incoming.position.x, y: incoming.position.y };
    const oldFloor = game.currentFloor;

    gs.characterPositions[leaving.id] = { x: player.x, y: player.y };
    gs.switchCharacter(id);
    gs.leaveParty(id);
    if (gs.canJoinParty(leaving.id)) gs.joinParty(leaving.id, 'wait');

    // The NPC list: everyone but the new player, plus the character who was just playing.
    game.npcs = game.npcs.filter(n => n.id !== id);
    const base = NPCS.find(n => n.id === leaving.id) || { id: leaving.id, name: leaving.name, color: leaving.color };
    game.npcs.push({
        ...base,
        position: { x: player.x, y: player.y },
        direction: player.direction || SPAWN_FACING[leaving.id] || 'down',
        animationFrame: 0,
        animationTimer: 0,
        walk: newWalk(),
    });
    if (game.dialogueManager) game.dialogueManager.npcs = game.npcs;
    if (game.sprites) {
        if (!game.sprites.npcs) game.sprites.npcs = {};
        if (!game.sprites.npcs[leaving.id] && game.sprites.characters?.[leaving.id]) {
            game.sprites.npcs[leaving.id] = game.sprites.characters[leaving.id];
        }
    }

    player.x = landing.x;
    player.y = landing.y;
    player.direction = incoming.direction || player.direction;
    player.isMoving = false;
    player.animationFrame = 0;
    game.setCurrentFloor(game.getFloorAt(player.x + player.width / 2, player.y + player.height / 2));
    game.mapInteractions.snapCamera();
    if (game.currentFloor && game.currentFloor !== oldFloor) {
        const floor = game.currentFloor;
        game.floorBanner = { label: floor.label, name: floor.name, t: 0, duration: GAME_CONSTANTS.FLOOR_BANNER_MS };
    }

    game.updateCharacterUI?.();
    const active = gs.getCurrentCharacter();
    game.applyCharacterTheme?.(active);
    game.audioManager?.playCharacterMusic?.(active.id);
    gs.save();
    if (game.questLogic?.syncAll()) gs.save();
    return true;
}

// Once per frame (map mode, after the player moved). Followers trail the player; waiting members
// stand still (finishing a step they started).
export function updateParty(game) {
    const { gameState: gs } = game;
    for (const npc of game.npcs) {
        const mode = gs.partyMode(npc.id);
        if (!mode || !npc.position || npc.id === gs.currentCharacter) continue;
        const target = mode === 'follow' ? playerBox(game) : null;
        followStep(game, npc, target, (moved) => persistFollower(game, npc, moved));
    }
}

// Stairs: followers on the same floor within reach come along, except Opal, who stays behind when the
// leader takes a tower stair (game.stairRefusedFor). `from`, `oldPlayer` and `arrive` as for the pet.
export function carryPartyThroughStair(game, from, oldPlayer, arrive) {
    const { gameState: gs } = game;
    for (const npc of game.npcs) {
        if (gs.partyMode(npc.id) !== 'follow' || !npc.position || npc.id === gs.currentCharacter) continue;
        if (game.stairRefusedFor(from, npc.id)) continue;
        if (!closeEnoughToWarp(game, npc, from, oldPlayer)) continue;
        placeNearLanding(game, npc, from, arrive);
    }
}
