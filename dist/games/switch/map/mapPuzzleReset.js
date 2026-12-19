// mapPuzzleReset.js: puzzle areas reset by themselves. Each area is a rectangle (world.puzzleAreas, set in map/mapData.js).
// When it is entirely out of the camera's view, or the player is on another floor, and its `solvedBy` signal (if any) is
// not on, the things its `resets` list names go back to how they started:
//   boulders  loose boulders whose start is inside go home (unless on a plate; a home that is taken waits for a later tick).
//             Boulders in a hole are already gone, and holes are never reopened. (Also the default when resets is missing.)
//   rocks     every rock in the area is whole again (its signal is back on).
//   levers    every lever in the area that is not oneWay goes back off.
//   gaps      filled gaps open again, broken bridges come back as gaps, raised frames go back to sky (map/mapGaps.js).
//   pet       a pet that sits in a pocket whose plate is in the area comes back to Chloe (map/mapPetFlaps.js).
// After a change the gates are recomputed silently (off screen, no messages) and the state is saved once.
// Called every tick from Switch game.js update(). Docs: docs/game-switch-map-interactions.md ("Puzzle areas").
import { resetGapsIn } from './mapGaps.js';
import { petTarget } from './mapPet.js';
import { findPet } from './mapPetFlaps.js';

// Does the area's rectangle (in pixels) overlap the camera's view? Areas on another floor never count as in view.
function areaInView(area, floorId, camera, t) {
    if (area.floor !== floorId) return false;
    const ax = area.x0 * t;
    const ay = area.y0 * t;
    const aw = (area.x1 + 1) * t - ax;
    const ah = (area.y1 + 1) * t - ay;
    return ax < camera.x + camera.width && ax + aw > camera.x &&
        ay < camera.y + camera.height && ay + ah > camera.y;
}

// Pixel box overlap for tile-sized boxes (a player box is its own size).
function boxOverlapsTile(box, x, y, t) {
    return box.x < x + t && box.x + box.width > x && box.y < y + t && box.y + box.height > y;
}

// Is the boulder's home tile free to go back to? Not another boulder, the player or an NPC.
function homeIsFree(game, boulder, home, t) {
    const { boulders, player, npcs = [] } = game;
    if (boulders.some(b => b !== boulder && b.floor === boulder.floor && b.x === home.x && b.y === home.y)) return false;
    if (boxOverlapsTile(player, home.x, home.y, t)) return false;
    return !npcs.some(n => n.position && boxOverlapsTile({ x: n.position.x, y: n.position.y, width: t, height: t }, home.x, home.y, t));
}

// Is a plate on the boulder's tile? Then it stays where it is.
function onPlate(game, boulder) {
    return (game.plates || []).some(p => p.floor === boulder.floor && p.x === boulder.x && p.y === boulder.y);
}

// Is a pixel position (top-left of a tile-sized object) inside the area's tile rectangle?
const inArea = (area, x, y, t) => {
    const col = Math.round(x / t);
    const row = Math.round(y / t);
    return col >= area.x0 && col <= area.x1 && row >= area.y0 && row <= area.y1;
};

function resetBoulders(game, area, t) {
    let moved = false;
    for (const boulder of game.boulders) {
        if (boulder.floor !== area.floor) continue;
        const home = boulder.home;
        if (!home || (boulder.x === home.x && boulder.y === home.y)) continue;
        if (!inArea(area, home.x, home.y, t)) continue;
        if (onPlate(game, boulder)) continue;
        if (!homeIsFree(game, boulder, home, t)) continue;
        boulder.x = home.x;
        boulder.y = home.y;
        moved = true;
    }
    return moved;
}

function resetRocks(game, area, t) {
    let changed = false;
    for (const o of game.obstacles) {
        if (o.type === 'rock' && o.broken && inArea(area, o.x, o.y, t)) {
            o.broken = false;
            changed = true;
        }
    }
    return changed;
}

function resetLevers(game, area, t) {
    let changed = false;
    for (const o of game.obstacles) {
        if (o.type !== 'lever' || o.oneWay || !inArea(area, o.x, o.y, t)) continue;
        if (game.latchedSignals.has(o.signal)) {
            game.latchedSignals.delete(o.signal);
            o.pulled = false;
            changed = true;
        }
    }
    return changed;
}

// The pet comes back to Chloe when the pocket it is in has its plate inside this area.
function resetPet(game, area, t) {
    const { gameState: gs } = game;
    if (!gs.petPocket) return false;
    const plate = game.petPockets?.pockets.get(gs.petPocket)?.plates[0];
    if (!plate || !inArea(area, plate.x * t, plate.y * t, t)) return false;
    const pet = findPet(game);
    const target = petTarget(game);
    gs.petPocket = null;
    if (pet) {
        pet.errand = null;
        if (target) pet.position = { x: target.x, y: target.y };
    }
    return true;
}

export function resetPuzzlesOutOfView(game) {
    const areas = game.puzzleAreas;
    if (!areas?.length || game.boulderPushing) return;
    const t = game.tileSize;
    const floorId = game.currentFloor?.id;
    let moved = false;

    for (const area of areas) {
        if (areaInView(area, floorId, game.camera, t)) continue;
        if (area.solvedBy && game.isSignalOn(area.solvedBy)) continue;
        const resets = area.resets || ['boulders'];
        const inside = (gap) => inArea(area, gap.x, gap.y, t);
        if (resets.includes('boulders') && game.boulders?.length && resetBoulders(game, area, t)) moved = true;
        if (resets.includes('rocks') && resetRocks(game, area, t)) moved = true;
        if (resets.includes('levers') && resetLevers(game, area, t)) moved = true;
        if (resets.includes('gaps') && resetGapsIn(game, inside)) moved = true;
        if (resets.includes('pet') && resetPet(game, area, t)) moved = true;
    }

    if (moved) {
        // Off screen, so no gate messages: sync only, then save once.
        game.signals.sync({ announce: false });
        game.saveMapState();
    }
}
