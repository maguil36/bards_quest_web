// mapPetFlaps.js: Chloe's pet goes through the pet flaps (`f`, map/mapData.js). Chloe, playing, with her pet following,
// stands beside a flap and faces it: SPACE sends the pet through, and the pet walks (inside its pocket, see
// map/mapPetPockets.js) to the pocket's petOnly plate and holds it. From the other side of the flap, facing it while
// the pet is in that pocket, SPACE calls the pet back to her. A flap of another pocket does nothing for it.
// The state is gameState.petPocket (the pocket id, or null); the walk is pet.errand (not saved: a loaded pet sits on
// its plate). Docs: docs/game-switch-map-interactions.md ("Chloe's pet and the flaps").
import { fill } from '../gameKeys.js';
import { pocketAt, pocketPath, tileKey } from './mapPetPockets.js';

const FACING = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const PET_TILES_PER_SEC = 4;

export function findPet(game) {
    return (game.npcs || []).find(n => n.id === 'pet') || null;
}

// Chloe is playing and her pet follows her (not in a pocket).
export function petFollowsChloe(gs) {
    return !!gs.petGivenToChloe && gs.getCurrentCharacter()?.id === 'chloe' && !gs.petPocket;
}

// The flap in front of the player (the tile the player faces is a flap), with the tile behind it. Null when none.
export function flapInFront(game) {
    const { player, tileSize: t } = game;
    const face = FACING[player.direction];
    if (!face || !game.flapKeys || !game.petPockets) return null;
    const col = Math.round(player.x / t);
    const row = Math.round(player.y / t);
    const fc = col + face[0];
    const fr = row + face[1];
    if (!game.flapKeys.has(tileKey(fc, fr))) return null;
    return { flap: { col: fc, row: fr }, from: { col, row }, far: { col: fc + face[0], row: fr + face[1] } };
}

// The pet action SPACE does at the flap in front of the player: { label, run } or null (the flap does nothing).
export function flapPetAction(game) {
    const front = flapInFront(game);
    if (!front) return null;
    const { gameState: gs } = game;
    const beyond = pocketAt(game.petPockets, front.far.col, front.far.row);
    if (gs.petPocket) {
        if (beyond && beyond.id === gs.petPocket) return { label: fill('{interact}: Call your pet'), run: () => callPetBack(game) };
        return { label: fill('{interact}: Inspect'), run: () => say(game, "Your pet can't hear you from there", '#ff6666') };
    }
    if (beyond && petFollowsChloe(gs)) return { label: fill('{interact}: Send your pet through'), run: () => sendPetThrough(game, front, beyond) };
    return null;
}

function say(game, text, color) {
    const { player } = game;
    game.showFloatingText(player.x, player.y - 40, text, color);
}

// Sends the pet through the flap into `pocket`: it appears behind the flap and walks to the pocket's petOnly plate.
export function sendPetThrough(game, front, pocket) {
    const pet = findPet(game);
    const { gameState: gs, tileSize: t } = game;
    if (!pet || !pet.position) return false;
    const plate = pocket.plates[0];
    const path = pocketPath(pocket, front.far, { col: plate.x, row: plate.y }) || [front.far];
    pet.position = { x: front.far.col * t, y: front.far.row * t };
    pet.errand = { path: path.slice(1).map(c => ({ x: c.col * t, y: c.row * t })), last: performance.now() };
    gs.petPocket = pocket.id;
    gs.save();
    say(game, 'Your pet slips through the flap', '#c8a070');
    return true;
}

// Calls the pet back through the flap in front of Chloe: it comes to her and follows her again.
export function callPetBack(game) {
    const pet = findPet(game);
    const { gameState: gs, player } = game;
    if (!pet) return false;
    pet.errand = null;
    pet.position = { x: player.x, y: player.y };
    gs.petPocket = null;
    gs.save();
    say(game, 'Your pet comes back to you', '#c8a070');
    return true;
}

// Pixel position of the held plate of the pet's pocket (where a pet in a pocket sits), or null.
export function petPocketSpot(game) {
    const pocket = game.petPockets?.pockets.get(game.gameState.petPocket);
    if (!pocket) return null;
    const plate = pocket.plates[0];
    return { x: plate.x * game.tileSize, y: plate.y * game.tileSize };
}

// Moves a pet that is on its way through a pocket (4 tiles a second). Returns true while it walks.
export function stepPetErrand(game, pet) {
    const { tileSize: t } = game;
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0, (now - pet.errand.last) / 1000));
    pet.errand.last = now;
    let budget = dt * PET_TILES_PER_SEC * t;
    const path = pet.errand.path;
    while (budget > 0 && path.length) {
        const next = path[0];
        const dx = next.x - pet.position.x;
        const dy = next.y - pet.position.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= budget) {
            pet.position = { x: next.x, y: next.y };
            budget -= dist;
            path.shift();
        } else {
            pet.position = { x: pet.position.x + (dx / dist) * budget, y: pet.position.y + (dy / dist) * budget };
            budget = 0;
        }
        pet.isMoving = true;
    }
    if (!path.length) {
        pet.errand = null;
        pet.isMoving = false;
        return false;
    }
    return true;
}
