// The party line: where each follower (party members in 'follow' mode, and the pet while it follows the player)
// stands. The player leaves a trail of the tiles they walked off (most recent first). Followers take those tiles
// in order, so they line up behind the player and never pile onto one tile. When the trail runs out they take the
// nearest free tiles. Followers can still be walked through (map/mapFollow.js passesThrough).
// Docs: docs/game-switch-map-towers.md ("The party").

import { blockedTiles, canStand } from './mapFollow.js';
import { petFollowsPlayer } from './mapPet.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const TRAIL_LENGTH = 12;  // tiles remembered
const SEARCH_TILES = 40;         // the fallback search stops after this many tiles

const key = (col, row) => `${col},${row}`;

// The tile the player stands on (rounded, so a tile mid-step counts as the nearer one).
export function playerTile(game) {
    const { player, tileSize: t } = game;
    return { col: Math.round(player.x / t), row: Math.round(player.y / t) };
}

// Called when the player STARTS a grid step (map/mapGridMove.js tryStep): the tile they leave joins the trail.
export function recordTrail(game, col, row) {
    game.partyTrail = game.partyTrail || [];
    game.partyTrail.unshift({ col, row });
    if (game.partyTrail.length > TRAIL_LENGTH) game.partyTrail.length = TRAIL_LENGTH;
}

// The player was moved by something other than a step (stairs, a party switch, a teleport, a load).
export function clearTrail(game) {
    game.partyTrail = [];
}

// The followers in line order: party members in 'follow' mode (join order) on the player's floor, then the pet when it
// follows the player. A pet given to Chloe follows Chloe, so it is not in the line.
export function followerList(game) {
    const { gameState: gs, tileSize: t } = game;
    const floor = game.currentFloor;
    const onFloor = (npc) => npc.position &&
        game.getFloorAt(npc.position.x + t / 2, npc.position.y + t / 2) === floor;
    const list = [];
    for (const id of gs.partyIds()) {
        if (gs.partyMode(id) !== 'follow' || id === gs.currentCharacter) continue;
        const npc = game.npcs.find(n => n.id === id);
        if (npc && onFloor(npc)) list.push(npc);
    }
    const pet = game.npcs.find(n => n.id === 'pet');
    if (petFollowsPlayer(gs) && pet && onFloor(pet)) list.push(pet);
    return list;
}

// One goal tile per follower (Map id -> {col,row}, or null when nothing is free). Goals are distinct and never the
// player's tile (or the tile the player is stepping into). Walks the trail first, then searches outward from the
// last goal with a 4-way BFS on the player's floor.
export function lineSlots(game, followers) {
    const slots = new Map();
    const floor = game.currentFloor;
    if (!floor || !followers.length) {
        for (const f of followers) slots.set(f.id, null);
        return slots;
    }
    const blocked = blockedTiles(game);
    const player = playerTile(game);
    const taken = new Set([key(player.col, player.row)]);
    const step = game.player.step;
    if (step) {
        const t = game.tileSize;
        taken.add(key(Math.round(step.toX / t), Math.round(step.toY / t)));
    }
    // Nobody else's tile either: a waiting member (or any other character) standing on the way would otherwise share a
    // tile with a follower for good, and only one of the two could be talked to from the front.
    const lining = new Set(followers.map(f => f.id));
    for (const n of game.npcs) {
        if (!n.position || lining.has(n.id) || n.id === game.gameState.currentCharacter) continue;
        taken.add(key(Math.round(n.position.x / game.tileSize), Math.round(n.position.y / game.tileSize)));
    }
    const standable = (c) => canStand(game, floor, blocked, c.col, c.row) && !taken.has(key(c.col, c.row));

    const trail = game.partyTrail || [];
    let ti = 0;
    let last = null;
    const pending = [];
    for (const f of followers) {
        let slot = null;
        while (ti < trail.length) {
            const c = trail[ti++];
            if (!standable(c)) continue;
            slot = { col: c.col, row: c.row };
            break;
        }
        if (slot) {
            taken.add(key(slot.col, slot.row));
            slots.set(f.id, slot);
            last = slot;
        } else {
            pending.push(f);
        }
    }

    if (pending.length) {
        // Nearest free tiles, breadth-first from the last goal (or the player's tile when there is none yet).
        const start = last || player;
        const seen = new Set([key(start.col, start.row)]);
        const queue = [start];
        const found = [];
        for (let i = 0; i < queue.length && i < SEARCH_TILES && found.length < pending.length; i++) {
            const cur = queue[i];
            for (const [dc, dr] of DIRS) {
                const next = { col: cur.col + dc, row: cur.row + dr };
                const k = key(next.col, next.row);
                if (seen.has(k) || !canStand(game, floor, blocked, next.col, next.row)) continue;
                seen.add(k);
                queue.push(next);
                if (standable(next)) {
                    taken.add(k);
                    found.push(next);
                }
            }
        }
        pending.forEach((f, i) => slots.set(f.id, found[i] || null));
    }
    return slots;
}

// The line for this frame: the followers and their goal tiles. Called once per frame before the pet and the party move
// (map/MapOrchestrator.js). Drops the trail when its newest tile is not next to the player (the player was moved).
export function computeLineSlots(game) {
    const trail = game.partyTrail;
    if (trail?.length) {
        const player = playerTile(game);
        const head = trail[0];
        const near = Math.abs(head.col - player.col) + Math.abs(head.row - player.row) <= 1;
        if (!near) clearTrail(game);
    }
    return lineSlots(game, followerList(game));
}
