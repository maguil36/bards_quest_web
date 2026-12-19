// mapOpalLock.js: keeps Opal reachable for Alexis once she is locked (GameState.opalWaitsForAlexis). Opal can teleport
// into pockets nobody else can walk into, so when the lock starts we check that a walker can reach her. If not, she
// goes back to her base1 spawn. Walking rules are the follower rules (map/mapFollow.js): no teleport, no boulders,
// gaps, holes, closed gates, chests, signs, stairs or undefeated agents. Docs: docs/game-switch-map-towers.md ("Opal's limits").

import { SPAWNS, SPAWN_FACING } from './mapData.js';
import { blockedTiles, canStand } from './mapFollow.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const MOVED_MESSAGE = "Opal heads back to the Dreamer's Ground";
const TEXT_COLOR = '#c8a070';

const key = (col, row) => `${col},${row}`;
const tileOf = (px, t) => ({ col: Math.round(px.x / t), row: Math.round(px.y / t) });

// Breadth-first search over walkable tiles from `start` (the start tile itself is not tested). True when `goal` is reached.
function canWalkTo(game, floor, blocked, start, goal) {
    const goalKey = key(goal.col, goal.row);
    const seen = new Set([key(start.col, start.row)]);
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
        const cur = queue[i];
        if (key(cur.col, cur.row) === goalKey) return true;
        for (const [dc, dr] of DIRS) {
            const col = cur.col + dc;
            const row = cur.row + dr;
            const k = key(col, row);
            if (seen.has(k) || !canStand(game, floor, blocked, col, row)) continue;
            seen.add(k);
            queue.push({ col, row });
        }
    }
    return false;
}

// Nearest tile to `start` (BFS, start first) that a character can stand on and nobody occupies.
function nearestFreeTile(game, floor, blocked, start, occupied) {
    const seen = new Set([key(start.col, start.row)]);
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
        const cur = queue[i];
        if (canStand(game, floor, blocked, cur.col, cur.row) && !occupied.has(key(cur.col, cur.row))) return cur;
        for (const [dc, dr] of DIRS) {
            const col = cur.col + dc;
            const row = cur.row + dr;
            const k = key(col, row);
            if (seen.has(k)) continue;
            seen.add(k);
            queue.push({ col, row });
        }
    }
    return null;
}

// Is Opal reachable by walking? On the player's floor: from the player's tile. On another floor: from the arrival tile of
// any stair on her floor (Alexis can come up or down the stairs and walk from there).
function opalIsReachable(game, opalTile, opalFloor) {
    const { player, tileSize: t } = game;
    const blocked = blockedTiles(game);
    const playerFloor = game.getFloorAt(player.x + player.width / 2, player.y + player.height / 2);
    if (playerFloor && playerFloor.id === opalFloor.id) {
        return canWalkTo(game, opalFloor, blocked, tileOf(player, t), opalTile);
    }
    return (game.stairs || [])
        .filter(s => s.floor === opalFloor.id && s.arrive)
        .some(s => canWalkTo(game, opalFloor, blocked, tileOf(s.arrive, t), opalTile));
}

// Call once the lock has started (Opal left after her part, see GameState.lockOpal) and the player stands where
// they will play. Returns true when Opal was moved (the caller saves).
export function ensureOpalReachable(game) {
    const { gameState: gs, tileSize: t, player } = game;
    if (!gs.opalWaitsForAlexis()) return false;
    const opal = (game.npcs || []).find(n => n.id === 'opal');
    const current = opal?.position || gs.characterPositions?.opal;
    if (!current) return false;

    const opalFloor = game.getFloorAt(current.x + t / 2, current.y + t / 2);
    if (opalFloor && opalIsReachable(game, tileOf(current, t), opalFloor)) return false;

    // Unreachable: back to her base1 spawn, or the nearest free tile there.
    const spawn = SPAWNS.opal;
    const spawnFloor = game.getFloorAt(spawn.x + t / 2, spawn.y + t / 2);
    if (!spawnFloor) return false;
    const occupied = new Set();
    for (const n of game.npcs || []) {
        if (n.id !== 'opal' && n.position) occupied.add(key(Math.round(n.position.x / t), Math.round(n.position.y / t)));
    }
    occupied.add(key(Math.round(player.x / t), Math.round(player.y / t)));
    const spot = nearestFreeTile(game, spawnFloor, blockedTiles(game), tileOf(spawn, t), occupied);
    if (!spot) return false;

    const position = { x: spot.col * t, y: spot.row * t };
    if (opal) {
        opal.position = position;
        opal.direction = SPAWN_FACING.opal || 'down';
        opal.isMoving = false;
        opal.walk = { stepTo: null, from: null, savedAt: 0 };
    }
    gs.characterPositions = gs.characterPositions || {};
    gs.characterPositions.opal = { x: position.x, y: position.y };
    game.showFloatingText?.(player.x, player.y - 40, MOVED_MESSAGE, TEXT_COLOR, 120);
    return true;
}
