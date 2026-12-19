// The lost pet: an NPC with id 'pet' that is freed by talking to it, then follows the player.
// Once Chloe takes it (talk to her while it follows you), it follows Chloe for good.
// The walking itself is shared with the party (map/mapFollow.js). Characters do not block the pet and
// it does not block them. Docs: docs/game-switch-map-characters.md ("The lost pet").

import { followStep, newWalk, persistFollower, placeNearLanding, closeEnoughToWarp, playerBox } from './mapFollow.js';
import { computeLineSlots } from './mapLine.js';
import { petPocketSpot, stepPetErrand } from './mapPetFlaps.js';

// Is the pet following anyone right now?
export function petIsFollowing(gameState) {
    return !!(gameState.petFollowing || gameState.petGivenToChloe);
}

// Does the pet walk with the player? False once it belongs to Chloe and the player is someone else (it walks with her).
export function petFollowsPlayer(gameState) {
    return petIsFollowing(gameState) && !(gameState.petGivenToChloe && gameState.getCurrentCharacter()?.id !== 'chloe');
}

// The pixel box the pet walks to: the player, or Chloe once the pet belongs to her and the
// player is someone else. Null when there is nothing to follow.
export function petTarget(game) {
    const { gameState, tileSize: t } = game;
    if (gameState.petGivenToChloe && gameState.getCurrentCharacter()?.id !== 'chloe') {
        const chloe = game.npcs.find(n => n.id === 'chloe');
        return chloe?.position ? { x: chloe.position.x, y: chloe.position.y, w: t, h: t } : null;
    }
    return playerBox(game);
}

// Runs once per frame from MapOrchestrator.update. `slots` is the frame's computeLineSlots result. A pet
// following the player walks to its place in the line; a pet following Chloe walks next to her as before.
export function updatePet(game, slots = computeLineSlots(game)) {
    const pet = game.npcs.find(n => n.id === 'pet');
    if (!pet || !pet.position) return;
    if (!pet.walk) pet.walk = newWalk();

    // Sent through a pet flap (map/mapPetFlaps.js): it walks to its pocket's plate, then holds it.
    if (pet.errand) {
        stepPetErrand(game, pet);
        pet.walk.stepTo = null;
        return;
    }
    if (game.gameState.petPocket) {
        const spot = petPocketSpot(game);
        if (spot) pet.position = spot;
        else game.gameState.petPocket = null; // the pocket is gone (the floors changed)
        pet.walk.stepTo = null;
        pet.isMoving = false;
        return;
    }

    if (!petIsFollowing(game.gameState)) {
        pet.walk.stepTo = null;
        pet.isMoving = false;
        return;
    }

    const exactTile = petFollowsPlayer(game.gameState) ? (slots.get('pet') || null) : null;
    followStep(game, pet, petTarget(game), (moved) => persistFollower(game, pet, moved), { exactTile });
}

// SPACE beside a pet that is not following yet.
export function freePet(game) {
    const { gameState, player } = game;
    gameState.petFollowing = true;
    gameState.save();
    game.showFloatingText(player.x, player.y - 40, 'The pet perks up and follows you', '#c8a070');
}

// Talking to Chloe while the pet follows: the pet is hers from now on.
export function deliverPetToChloe(game) {
    const { gameState, player } = game;
    if (!gameState.petFollowing || gameState.petGivenToChloe) return false;
    gameState.petGivenToChloe = true;
    game.showFloatingText(player.x, player.y - 40, 'The pet runs to Chloe!', '#c8a070');
    gameState.save();
    if (game.questLogic?.syncAll()) gameState.save();
    game.updateQuestUI?.();
    return true;
}

// Stairs: a following pet that is on the same floor and within 4 tiles of the player comes along,
// onto a walkable tile next to the landing. `from` is the stair the player used, `oldPlayer` where
// the player stood before the warp. Otherwise it stays where it is.
export function carryPetThroughStair(game, from, oldPlayer, arrive, placed) {
    const { gameState } = game;
    if (gameState.petPocket) return; // in a pocket it stays where it is
    const current = gameState.getCurrentCharacter();
    const follows = gameState.petGivenToChloe ? current?.id === 'chloe' : !!gameState.petFollowing;
    const pet = game.npcs.find(n => n.id === 'pet');
    if (!follows || !pet?.position) return;
    if (!closeEnoughToWarp(game, pet, from, oldPlayer)) return;
    placeNearLanding(game, pet, from, arrive, placed);
}
