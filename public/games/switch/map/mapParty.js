// The party: teammates who follow the player (see docs/game-switch-map-towers.md, "The party").
//   Joining, waiting, following and leaving happen in the conversation menu (dialogue/dialogueParty.js);
//   the team rule is in map/mapTeams.js. There is no key for it.
//   TAB: control passes to the next party member (fading if they are on another floor). The character
//        you leave joins the party and waits where they stand.
// Party state lives on GameState (`party: { [id]: 'follow' | 'wait' }`, join order = TAB order).
// Party members are the NPC objects in game.npcs. The story switch (talking to a character) is separate:
// see game.switchToCharacter, which takes the new character out of the party.

import { NPCS } from './mapCharacters.js';
import { SPAWN_FACING } from './mapData.js';
import { GAME_CONSTANTS } from '../constants.js';
import { followStep, persistFollower, playerBox, placeNearLanding, closeEnoughToWarp, newWalk } from './mapFollow.js';
import { separateAfterSwitch } from './mapOverlap.js';
import { computeLineSlots, clearTrail } from './mapLine.js';
import { ensureOpalReachable } from './mapOpalLock.js';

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
    gs.noteCharacterLeft(leaving.id);
    clearTrail(game);
    gs.playedCharacters?.add(id);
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
    // The member you left waits where you stood; off the new player if they overlap (map/mapOverlap.js).
    separateAfterSwitch(game, leaving.id);
    game.mapInteractions.snapCamera();
    if (game.currentFloor && game.currentFloor !== oldFloor) {
        const floor = game.currentFloor;
        game.floorBanner = { name: floor.name, t: 0, duration: GAME_CONSTANTS.FLOOR_BANNER_MS };
    }

    // Opal may have just been locked (left after her part): keep her reachable for Alexis (map/mapOpalLock.js).
    ensureOpalReachable(game);

    game.updateCharacterUI?.();
    const active = gs.getCurrentCharacter();
    game.applyCharacterTheme?.(active);
    game.audioManager?.playCharacterMusic?.(active.id);
    gs.save();
    if (game.questLogic?.syncAll()) gs.save();
    return true;
}

// Once per frame (map mode, after the player moved). Followers walk to their place in the line (map/mapLine.js);
// waiting members stand still (finishing a step they started). `slots` is the frame's computeLineSlots result
// (MapOrchestrator computes it once for the pet and the party).
export function updateParty(game, slots = computeLineSlots(game)) {
    const { gameState: gs } = game;
    for (const npc of game.npcs) {
        const mode = gs.partyMode(npc.id);
        if (!mode || !npc.position || npc.id === gs.currentCharacter) continue;
        const target = mode === 'follow' ? playerBox(game) : null;
        followStep(game, npc, target, (moved) => persistFollower(game, npc, moved), { exactTile: slots.get(npc.id) || null });
    }
}

// Map abilities. A teammate in 'follow' mode on the current floor lends their ability to whoever is playing
// (a waiting member, or one on another floor, lends nothing). True when the current character is `id`, or `id` is lent.
// Inside a dreamer room only its owner's verb works: the owner is played, or follows and lends it. Nobody else's does.
export function hasAbilityOf(game, id) {
    const { gameState: gs } = game;
    if (gs.getCurrentCharacter()?.id === id) return true;
    const room = dreamerRoomHere(game);
    if (room && room.who !== id) return false;
    if (gs.partyMode(id) !== 'follow') return false;
    const npc = (game.npcs || []).find(n => n.id === id);
    if (!npc?.position) return false;
    const t = game.tileSize;
    return game.getFloorAt(npc.position.x + t / 2, npc.position.y + t / 2) === game.currentFloor;
}

// Is the player standing inside a dreamer room (world.dreamerRooms, map/mapData.js) on the current floor? In one,
// only the room's owner's verb works (played, or lent while they follow); every other dreamer's verb does nothing.
export function inDreamerRoom(game) {
    return !!dreamerRoomHere(game);
}

// The dreamer room the player stands in on the current floor, or null. Each room belongs to one dreamer (`who`).
export function dreamerRoomHere(game) {
    const rooms = game.dreamerRooms;
    if (!rooms?.length || !game.currentFloor) return null;
    const { player, tileSize: t } = game;
    const col = Math.floor((player.x + player.width / 2) / t);
    const row = Math.floor((player.y + player.height / 2) / t);
    return rooms.find(r => r.floor === game.currentFloor.id && col >= r.x0 && col <= r.x1 && row >= r.y0 && row <= r.y1) || null;
}

// True when `id`'s ability is lent to the current character (for messages such as 'Alexis smashes it!').
export function lentBy(game, id) {
    return hasAbilityOf(game, id) && game.gameState.getCurrentCharacter()?.id !== id;
}

// Stairs: followers on the same floor within reach come along, except one the stair refuses (game.stairRefusedFor):
// Opal stays behind at a spire stair until Alexis has talked to her after her quest. `from`, `oldPlayer` and `arrive`
// as for the pet.
export function carryPartyThroughStair(game, from, oldPlayer, arrive, placed) {
    const { gameState: gs } = game;
    for (const npc of game.npcs) {
        if (gs.partyMode(npc.id) !== 'follow' || !npc.position || npc.id === gs.currentCharacter) continue;
        if (game.stairRefusedFor(from, npc.id)) continue;
        if (!closeEnoughToWarp(game, npc, from, oldPlayer)) continue;
        placeNearLanding(game, npc, from, arrive, placed);
    }
}
