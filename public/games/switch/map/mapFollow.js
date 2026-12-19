// Shared follower movement. The lost pet and the party members (teammates who trail the player, see
// map/mapParty.js) both walk the same way: tile by tile, along a 4-way BFS over tiles they can cross,
// stepping in straight lines. They never cross gaps, holes, boulders, closed gates, chests,
// signs, stairs or undefeated agents. Characters don't block them and they don't block characters.
// Docs: docs/game-switch-map-towers.md ("The party", "The lost pet").

import { TILE } from './mapData.js';
import { centreTile } from './mapSignals.js';
import { GAME_CONSTANTS } from '../constants.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const RUN_BEYOND_TILES = 2;   // farther than this, a follower runs
const RUN_FACTOR = 1.5;
const SAVE_EVERY_MS = 1000;   // position is saved at most this often while it walks
export const STAIR_FOLLOW_TILES = 6; // a follower this close to the leader on a stair comes along (the line is up to 3 behind, and forms slowly after a warp)

const key = (col, row) => `${col},${row}`;

// The pixel box a follower walks to by default: the player.
export function playerBox(game) {
    const { player } = game;
    return { x: player.x, y: player.y, w: player.width, h: player.height };
}

// Tiles a follower cannot enter: boulders, unfilled gaps and holes, closed gates and other
// solid obstacles, unopened chests, signs, stairs and undefeated agents.
export function blockedTiles(game) {
    const { tileSize: t, boulders, fillableChasms, obstacles, chests, signs, stairs, agents } = game;
    const blocked = new Set();
    const add = (o) => blocked.add(key(Math.round(o.x / t), Math.round(o.y / t)));
    boulders.forEach(add);
    fillableChasms.forEach(c => { if (!c.filled) add(c); });
    (game.holes || []).forEach(h => { if (!h.filled) add(h); });
    obstacles.forEach(o => { if (game.mapInteractions.isSolidObstacle(o)) add(o); });
    chests.forEach(c => { if (!c.opened) add(c); });
    signs.forEach(add);
    stairs.forEach(add);
    agents.forEach(a => { if (!a.defeated) add(a); });
    return blocked;
}

// Can a character-sized follower stand on this tile of this floor?
export function canStand(game, floor, blocked, col, row) {
    if (col < floor.x || row < floor.y || col >= floor.x + floor.width || row >= floor.y + floor.height) return false;
    if (game.mapTiles[row]?.[col] !== TILE.FLOOR) return false;
    return !blocked.has(key(col, row));
}

// BFS from one tile to a tile next to `goal` (or onto `goal` itself when `exact`). Returns the tiles to walk (empty
// when already there), or null when there is no way (behind a gap, a closed gate, another floor...).
function findPath(game, floor, blocked, from, goal, exact = false) {
    const near = exact
        ? (c) => c.col === goal.col && c.row === goal.row
        : (c) => Math.abs(c.col - goal.col) + Math.abs(c.row - goal.row) === 1;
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

export function newWalk() {
    return { stepTo: null, from: null, savedAt: 0 };
}

// Saves a follower's position into the save state. Called after every frame it moved (throttled save)
// and after every frame it stood still.
export function persistFollower(game, npc, moved = false) {
    const { gameState } = game;
    gameState.characterPositions = gameState.characterPositions || {};
    gameState.characterPositions[npc.id] = { x: npc.position.x, y: npc.position.y };
    if (moved && Date.now() - npc.walk.savedAt > SAVE_EVERY_MS) {
        npc.walk.savedAt = Date.now();
        gameState.save();
    }
}

// Moves the follower toward walk.stepTo (a tile) by one frame's worth of speed.
function moveToward(game, npc, walk, persist) {
    const { tileSize: t, player } = game;
    const to = { x: walk.stepTo.col * t, y: walk.stepTo.row * t };
    const dx = to.x - npc.position.x;
    const dy = to.y - npc.position.y;
    const remaining = Math.abs(dx) + Math.abs(dy);
    // The base is the same as moveSpeed (map/mapGridMove.js): doubled while the player runs. mapGridMove imports this
    // module (through mapLine.js), so the expression is repeated here rather than imported.
    const base = player.speed * (player.running ? GAME_CONSTANTS.PLAYER_RUN_MULTIPLIER : 1);
    const speed = base * (walk.run ? RUN_FACTOR : 1);

    if (remaining <= speed) {
        npc.position.x = to.x;
        npc.position.y = to.y;
        walk.stepTo = null;
    } else {
        npc.position.x += Math.sign(dx) * speed;
        npc.position.y += Math.sign(dy) * speed;
    }

    if (dx !== 0) npc.direction = npc.facing = dx > 0 ? 'right' : 'left';
    else if (dy !== 0) npc.direction = dy > 0 ? 'down' : 'up';
    npc.isMoving = true;
    persist(true);
}

// One frame of following. `target` is the pixel box to trail (null stands still). `persist(moved)`
// saves the position. A follower mid-step finishes its step first, even when its target is null.
// `exactTile` ({col,row}, optional) is the tile to stand on (the follower's place in the line, map/mapLine.js).
// Without it, or when that tile cannot be reached, the follower walks to a tile next to the target.
export function followStep(game, npc, target, persist, { exactTile = null } = {}) {
    if (!npc.walk) npc.walk = newWalk();
    const walk = npc.walk;

    if (walk.stepTo) {
        // Mid-step: keep going, unless the next tile was filled in meanwhile; then step back.
        const blocked = blockedTiles(game);
        if (blocked.has(key(walk.stepTo.col, walk.stepTo.row)) && walk.from) {
            walk.stepTo = { col: walk.from.col, row: walk.from.row };
        }
        moveToward(game, npc, walk, persist);
        return;
    }

    // On a tile centre: snap to the grid and plan the next step.
    const t = game.tileSize;
    npc.position.x = Math.round(npc.position.x / t) * t;
    npc.position.y = Math.round(npc.position.y / t) * t;
    const here = { col: npc.position.x / t, row: npc.position.y / t };

    const floor = game.getFloorAt(npc.position.x + t / 2, npc.position.y + t / 2);
    const targetFloor = target && game.getFloorAt(target.x + target.w / 2, target.y + target.h / 2);
    if (!target || !floor || floor !== targetFloor) {
        npc.isMoving = false;
        return persist(false);
    }

    const blocked = blockedTiles(game);
    let goal = exactTile || centreTile(target, t);
    let path = findPath(game, floor, blocked, here, goal, !!exactTile);
    if (!path && exactTile) {
        // The line's tile is unreachable: walk next to the target instead.
        goal = centreTile(target, t);
        path = findPath(game, floor, blocked, here, goal, false);
    }
    if (!path || path.length === 0) {
        npc.isMoving = false;
        return persist(false);
    }

    const next = path[0];
    walk.from = { col: here.col, row: here.row };
    walk.stepTo = { col: next.col, row: next.row };
    walk.run = Math.hypot(here.col - goal.col, here.row - goal.row) > RUN_BEYOND_TILES;
    moveToward(game, npc, walk, persist);
}

// Puts a following NPC on a walkable tile next to the landing `arrive` of a stair the leader took.
// `from` is that stair. Tries the tiles nearest the stair first, up to 3 steps from the landing.
// `placed` (a Set of tile keys, shared by all followers of one warp) holds the tiles already taken: each
// placed follower is added, so no two share a tile.
export function placeNearLanding(game, npc, from, arrive, placed = new Set()) {
    const { tileSize: t } = game;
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
                if (!placed.has(k) && canStand(game, landFloor, blocked, opt.col, opt.row)) {
                    placed.add(k);
                    npc.position = { x: opt.col * t, y: opt.row * t };
                    npc.walk = newWalk();
                    npc.isMoving = false;
                    persistFollower(game, npc);
                    return;
                }
                nextQueue.push(opt);
            }
        }
        queue = nextQueue;
    }
}

// True when `oldPlayer` (where the leader stood before the warp) was on the same floor as `from`
// and within STAIR_FOLLOW_TILES of `npc`.
export function closeEnoughToWarp(game, npc, from, oldPlayer) {
    const { tileSize: t } = game;
    const oldFloor = game.getFloorAt(from.x + t / 2, from.y + t / 2);
    const npcFloor = game.getFloorAt(npc.position.x + t / 2, npc.position.y + t / 2);
    if (!oldFloor || !npcFloor || oldFloor.id !== npcFloor.id) return false;
    const dist = Math.hypot(npc.position.x - oldPlayer.x, npc.position.y - oldPlayer.y) / t;
    return dist <= STAIR_FOLLOW_TILES;
}

// Followers never block characters: the pet and every party member can be walked through. Other NPCs
// (not in the party) block as before.
export function passesThrough(gameState, npc) {
    return npc.id === 'pet' || !!gameState.partyMode(npc.id);
}
