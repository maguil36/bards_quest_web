// The lost pet: an NPC with id 'pet' that is freed by talking to it, then follows the player.
// Once Chloe takes it (talk to her while it follows you), it follows Chloe for good.
// Movement is tile based: each time the pet sits on a tile centre it plans a 4-way BFS path to a
// tile next to its target and steps one tile in a straight line. Characters do not block it and it
// does not block them. Docs: docs/game-switch-map-characters.md ("The lost pet").

import { TILE } from './mapData.js';
import { centreTile } from './mapSignals.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const RUN_BEYOND_TILES = 2;   // farther than this, the pet runs
const RUN_FACTOR = 1.5;
const SAVE_EVERY_MS = 1000;   // position is saved at most this often while it walks

const key = (col, row) => `${col},${row}`;

// Is the pet following anyone right now?
export function petIsFollowing(gameState) {
    return !!(gameState.petFollowing || gameState.petGivenToChloe);
}

// The pixel box the pet walks to: the player, or Chloe once the pet belongs to her and the
// player is someone else. Null when there is nothing to follow.
function petTarget(game) {
    const { gameState, player, tileSize: t } = game;
    if (gameState.petGivenToChloe && gameState.getCurrentCharacter()?.id !== 'chloe') {
        const chloe = game.npcs.find(n => n.id === 'chloe');
        return chloe?.position ? { x: chloe.position.x, y: chloe.position.y, w: t, h: t } : null;
    }
    return { x: player.x, y: player.y, w: player.width, h: player.height };
}

// Tiles the pet cannot enter: boulders, unfilled gaps and holes, miasma, closed gates and other
// solid obstacles, unopened chests, signs, stairs and undefeated agents.
function blockedTiles(game) {
    const { tileSize: t, boulders, fillableChasms, miasma, obstacles, chests, signs, stairs, agents } = game;
    const blocked = new Set();
    const add = (o) => blocked.add(key(Math.round(o.x / t), Math.round(o.y / t)));
    boulders.forEach(add);
    fillableChasms.forEach(c => { if (!c.filled) add(c); });
    (game.holes || []).forEach(h => { if (!h.filled) add(h); });
    miasma.forEach(add);
    obstacles.forEach(o => { if (game.mapInteractions.isSolidObstacle(o)) add(o); });
    chests.forEach(c => { if (!c.opened) add(c); });
    signs.forEach(add);
    stairs.forEach(add);
    agents.forEach(a => { if (!a.defeated) add(a); });
    return blocked;
}

// Can a character-sized pet stand on this tile of this floor?
function canStand(game, floor, blocked, col, row) {
    if (col < floor.x || row < floor.y || col >= floor.x + floor.width || row >= floor.y + floor.height) return false;
    if (game.mapTiles[row]?.[col] !== TILE.FLOOR) return false;
    return !blocked.has(key(col, row));
}

// BFS from one tile to a tile next to `goal`. Returns the tiles to walk (empty when already next to
// it), or null when there is no way (behind a gap, a closed gate, another floor...).
function findPath(game, floor, blocked, from, goal) {
    const near = (c) => Math.abs(c.col - goal.col) + Math.abs(c.row - goal.row) === 1;
    if (near(from)) return [];
    const prev = new Map([[key(from.col, from.row), null]]);
    const queue = [from];
    for (let i = 0; i < queue.length; i++) {
        const cur = queue[i];
        for (const [dc, dr] of DIRS) {
            const col = cur.col + dc;
            const row = cur.row + dr;
            const k = key(col, row);
            if (prev.has(k) || !canStand(game, floor, blocked, col, row)) continue;
            prev.set(k, cur);
            const next = { col, row };
            if (near(next)) {
                const path = [];
                for (let step = next; step && !(step.col === from.col && step.row === from.row); step = prev.get(key(step.col, step.row))) {
                    path.unshift(step);
                }
                return path;
            }
            queue.push(next);
        }
    }
    return null;
}

function idle(pet) {
    pet.isMoving = false;
}

// Runs once per frame from MapOrchestrator.update.
export function updatePet(game) {
    const pet = game.npcs.find(n => n.id === 'pet');
    if (!pet || !pet.position) return;
    const { gameState, tileSize: t } = game;
    if (!pet.walk) pet.walk = { stepTo: null, from: null, savedAt: 0 };
    const walk = pet.walk;

    if (!petIsFollowing(gameState)) {
        walk.stepTo = null;
        idle(pet);
        return;
    }

    if (walk.stepTo) {
        // Mid-step: keep going, unless the next tile was filled in meanwhile; then step back.
        const blocked = blockedTiles(game);
        if (blocked.has(key(walk.stepTo.col, walk.stepTo.row)) && walk.from) {
            walk.stepTo = { col: walk.from.col, row: walk.from.row };
        }
        moveToward(game, pet, walk);
        return;
    }

    // On a tile centre: snap to the grid and plan the next step.
    pet.position.x = Math.round(pet.position.x / t) * t;
    pet.position.y = Math.round(pet.position.y / t) * t;
    const here = { col: pet.position.x / t, row: pet.position.y / t };

    const target = petTarget(game);
    const floor = game.getFloorAt(pet.position.x + t / 2, pet.position.y + t / 2);
    const targetFloor = target && game.getFloorAt(target.x + target.w / 2, target.y + target.h / 2);
    if (!target || !floor || floor !== targetFloor) {
        idle(pet);
        return persistPosition(game, pet);
    }

    const goal = centreTile(target, t);
    const path = findPath(game, floor, blockedTiles(game), here, goal);
    if (!path || path.length === 0) {
        idle(pet);
        return persistPosition(game, pet);
    }

    const next = path[0];
    walk.from = { col: here.col, row: here.row };
    walk.stepTo = { col: next.col, row: next.row };
    walk.run = Math.hypot(here.col - goal.col, here.row - goal.row) > RUN_BEYOND_TILES;
    moveToward(game, pet, walk);
}

// Moves the pet toward walk.stepTo (a tile) by one frame's worth of speed.
function moveToward(game, pet, walk) {
    const { tileSize: t, player } = game;
    const to = { x: walk.stepTo.col * t, y: walk.stepTo.row * t };
    const dx = to.x - pet.position.x;
    const dy = to.y - pet.position.y;
    const remaining = Math.abs(dx) + Math.abs(dy);
    const speed = player.speed * (walk.run ? RUN_FACTOR : 1);

    if (remaining <= speed) {
        pet.position.x = to.x;
        pet.position.y = to.y;
        walk.stepTo = null;
    } else {
        pet.position.x += Math.sign(dx) * speed;
        pet.position.y += Math.sign(dy) * speed;
    }

    if (dx !== 0) pet.direction = pet.facing = dx > 0 ? 'right' : 'left';
    else if (dy !== 0) pet.direction = dy > 0 ? 'down' : 'up';
    pet.isMoving = true;
    persistPosition(game, pet, true);
}

function persistPosition(game, pet, moved = false) {
    const { gameState } = game;
    gameState.characterPositions = gameState.characterPositions || {};
    gameState.characterPositions.pet = { x: pet.position.x, y: pet.position.y };
    if (moved && Date.now() - pet.walk.savedAt > SAVE_EVERY_MS) {
        pet.walk.savedAt = Date.now();
        gameState.save();
    }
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
export function carryPetThroughStair(game, from, oldPlayer, arrive) {
    const { gameState, tileSize: t } = game;
    const current = gameState.getCurrentCharacter();
    const follows = gameState.petGivenToChloe ? current?.id === 'chloe' : !!gameState.petFollowing;
    const pet = game.npcs.find(n => n.id === 'pet');
    if (!follows || !pet?.position) return;

    const oldFloor = game.getFloorAt(from.x + t / 2, from.y + t / 2);
    const petFloor = game.getFloorAt(pet.position.x + t / 2, pet.position.y + t / 2);
    if (!oldFloor || !petFloor || oldFloor.id !== petFloor.id) return;

    const dist = Math.hypot(
        pet.position.x - oldPlayer.x,
        pet.position.y - oldPlayer.y,
    ) / t;
    if (dist > 4) return;

    const landFloor = game.getFloorAt(arrive.x + t / 2, arrive.y + t / 2);
    if (!landFloor) return;
    const blocked = blockedTiles(game);
    const stairCol = Math.round(from.x / t);
    const stairRow = Math.round(from.y / t);
    const start = { col: Math.round(arrive.x / t), row: Math.round(arrive.y / t) };

    // Breadth-first from the landing, trying neighbours nearest the stair first.
    const seen = new Set([key(start.col, start.row)]);
    let queue = [start];
    for (let depth = 0; depth < 3 && queue.length; depth++) {
        const nextQueue = [];
        for (const cur of queue) {
            const options = DIRS
                .map(([dc, dr]) => ({ col: cur.col + dc, row: cur.row + dr }))
                .sort((a, b) => (Math.abs(a.col - stairCol) + Math.abs(a.row - stairRow)) -
                    (Math.abs(b.col - stairCol) + Math.abs(b.row - stairRow)));
            for (const opt of options) {
                const k = key(opt.col, opt.row);
                if (seen.has(k)) continue;
                seen.add(k);
                if (canStand(game, landFloor, blocked, opt.col, opt.row)) {
                    pet.position = { x: opt.col * t, y: opt.row * t };
                    pet.walk = { stepTo: null, from: null, savedAt: 0 };
                    pet.isMoving = false;
                    persistPosition(game, pet);
                    return;
                }
                nextQueue.push(opt);
            }
        }
        queue = nextQueue;
    }
}
