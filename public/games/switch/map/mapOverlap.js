// mapOverlap.js: nothing may trap the player inside another box.
//   playerCollisionMethods: the player's collision (isBlocked, solidAt), mixed into MapInteractions.prototype by
//     map/mapInteractions.js. A box the player already overlaps only blocks moves that make the overlap bigger, so
//     walking out of a character, guard or object they stand in is always allowed.
//   separateAfterSwitch: after a switch, the character you left is moved off the new player when they overlap.
// Docs: docs/game-switch-map-characters.md ("Overlaps after a switch").

import { TILE } from './mapData.js';
import { centreTile } from './mapSignals.js';
import { blockedTiles, canStand, newWalk, passesThrough } from './mapFollow.js';

// Overlap area of two boxes, 0 when they don't overlap.
export function overlapArea(ax, ay, aw, ah, bx, by, bw, bh) {
    const w = Math.min(ax + aw, bx + bw) - Math.max(ax, bx);
    const h = Math.min(ay + ah, by + bh) - Math.max(ay, by);
    return w > 0 && h > 0 ? w * h : 0;
}

export const playerCollisionMethods = {
    // True when `test(o)` is true for any solid object on the map (each one tile): boulders, solid obstacles (closed
    // gates, rubble, levers, seals), unfilled gaps and holes, unopened chests and signs.
    // Walkable on purpose: stairs and plates.
    someSolid(test) {
        const { boulders, obstacles, fillableChasms, holes, chests, signs } = this.game;
        return boulders.some(test) ||
            obstacles.some(o => this.isSolidObstacle(o) && test(o)) ||
            fillableChasms.some(c => !c.filled && test(c)) ||
            (holes || []).some(h => !h.filled && test(h)) ||
            chests.some(c => !c.opened && test(c)) ||
            signs.some(test);
    },

    // Anything on the map that stops the player (or a guard) in the box x,y,w,h, `margin` px wider on every side.
    solidAt(x, y, w, h, margin = 0) {
        const t = this.game.tileSize;
        return this.someSolid(o => x < o.x + t + margin && x + w > o.x - margin && y < o.y + t + margin && y + h > o.y - margin);
    },

    // Can the player not move to x,y? Walls and void, solid objects, characters who don't pass through (followers
    // and the pet do, map/mapFollow.js passesThrough), undefeated guards, and the stair of a spire sentry still walking
    // in (map/mapSentries.js reservedStairs). Each is a tile-sized box. A box the player already overlaps blocks only a
    // move that makes that overlap bigger: walking out of it (or along it) is always allowed, so being switched in on
    // top of a character, or a boulder pushed onto a character you later play, can never trap anyone.
    isBlocked(x, y) {
        const { player, tileSize: t, mapTiles, mapRows, mapCols, gameState, npcs, agents } = this.game;
        const w = player.width;
        const h = player.height;
        if (x < 0 || y < 0 || x + w > this.game.mapWidth || y + h > this.game.mapHeight) return true;

        const worse = (bx, by) => {
            const after = overlapArea(x, y, w, h, bx, by, t, t);
            return after > 0 && after > overlapArea(player.x, player.y, w, h, bx, by, t, t);
        };

        for (let ty = Math.floor(y / t); ty <= Math.floor((y + h - 1) / t); ty++) {
            for (let tx = Math.floor(x / t); tx <= Math.floor((x + w - 1) / t); tx++) {
                if (ty < mapRows && tx < mapCols && mapTiles[ty][tx] !== TILE.FLOOR && worse(tx * t, ty * t)) return true;
            }
        }
        if (this.someSolid(o => worse(o.x, o.y))) return true;
        if (npcs.some(n => n.position && !passesThrough(gameState, n) && worse(n.position.x, n.position.y))) return true;
        // A guard with onlyFor is not in the way of anyone else: they walk past it (and it does not spot them).
        if (agents.some(a => !a.defeated && !(a.onlyFor && !a.onlyFor.includes(gameState.currentCharacter)) && worse(a.x, a.y))) return true;
        const reserved = this.game.mapSentries?.reservedStairs?.() || [];
        return reserved.some(([sx, sy]) => worse(sx, sy));
    },
};

const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const BEHIND = { up: 'down', down: 'up', left: 'right', right: 'left' };
const SIDES = { up: ['left', 'right'], down: ['left', 'right'], left: ['up', 'down'], right: ['up', 'down'] };
const MAX_SEARCH = 4000;   // tiles; a floor is at most 66 x 32
const MAX_CANDIDATES = 24; // free tiles tried, nearest first

// After a switch (the story switch in gameCharacters.js or TAB in map/mapParty.js) the character you left stands
// where you stood. When that overlaps the new player (they were following right beside or on top of you), it is
// moved to the nearest free floor tile on the same floor: a breadth-first search over tiles a character can stand
// on (no walls, void, stairs, gaps, holes, boulders, closed gates, chests, signs or guards), trying the tile behind
// the new player first, then the sides, then the front. The tile it ends on is not a plate or a gate (so it holds
// nothing open), is clear of the player and of every other character, and does not cut the player off from any tile
// they could walk to (in a one-tile corridor it does not end up in the way out). It is snapped to the grid and its
// position is saved like any NPC's. Returns true when it moved. With no free tile it stays, and the player can still
// walk out of it (isBlocked).
export function separateAfterSwitch(game, leavingId) {
    const { player, tileSize: t, gameState: gs } = game;
    const npc = game.npcs.find(n => n.id === leavingId && n.position);
    if (!npc) return false;
    const box = { x: player.x, y: player.y, w: player.width, h: player.height };
    if (!overlapArea(box.x, box.y, box.w, box.h, npc.position.x, npc.position.y, t, t)) return false;
    const floor = game.getFloorAt(box.x + box.w / 2, box.y + box.h / 2);
    if (!floor) return false;

    const blocked = blockedTiles(game);
    const key = (col, row) => `${col},${row}`;
    const tileKey = (x, y) => key(Math.round(x / t), Math.round(y / t));
    const holdsSomething = new Set([
        ...(game.plates || []).map(p => tileKey(p.x, p.y)),
        ...game.obstacles.filter(o => o.type === 'gate').map(o => tileKey(o.x, o.y)),
        ...(game.mapSentries?.reservedStairs?.() || []).map(([x, y]) => tileKey(x, y)),
    ]);
    const free = (col, row) => {
        if (holdsSomething.has(key(col, row))) return false;
        const [x, y] = [col * t, row * t];
        if (overlapArea(box.x, box.y, box.w, box.h, x, y, t, t)) return false;
        return !game.npcs.some(n => n !== npc && n.position && overlapArea(n.position.x, n.position.y, t, t, x, y, t, t));
    };

    // Free tiles, nearest first (behind, sides, front at each step).
    const facing = STEP[player.direction] ? player.direction : 'down';
    const order = [BEHIND[facing], ...SIDES[facing], facing].map(d => STEP[d]);
    const start = centreTile(box, t);
    const candidates = [];
    const seen = new Set([key(start.col, start.row)]);
    const queue = [start];
    for (let i = 0; i < queue.length && seen.size < MAX_SEARCH && candidates.length < MAX_CANDIDATES; i++) {
        const cur = queue[i];
        for (const [dc, dr] of order) {
            const col = cur.col + dc;
            const row = cur.row + dr;
            if (seen.has(key(col, row))) continue;
            seen.add(key(col, row));
            if (!canStand(game, floor, blocked, col, row)) continue;
            if (free(col, row)) candidates.push({ col, row });
            queue.push({ col, row });
        }
    }
    if (!candidates.length) return false;

    // The tiles the player can walk to, with other characters who block in the way (and `extra`, a candidate).
    const others = new Set(game.npcs.filter(n => n !== npc && n.position && !passesThrough(gs, n)).map(n => tileKey(n.position.x, n.position.y)));
    const region = (extra) => {
        const got = new Set([key(start.col, start.row)]);
        const todo = [start];
        for (let i = 0; i < todo.length && got.size < MAX_SEARCH; i++) {
            for (const [dc, dr] of order) {
                const col = todo[i].col + dc;
                const row = todo[i].row + dr;
                const k = key(col, row);
                if (got.has(k) || k === extra || others.has(k) || !canStand(game, floor, blocked, col, row)) continue;
                got.add(k);
                todo.push({ col, row });
            }
        }
        return got;
    };
    const open = region(null);
    const keepsWay = (c) => region(key(c.col, c.row)).size === open.size - (open.has(key(c.col, c.row)) ? 1 : 0);
    const pick = candidates.find(keepsWay) || candidates[0];

    npc.position = { x: pick.col * t, y: pick.row * t };
    npc.walk = newWalk();
    npc.isMoving = false;
    gs.characterPositions = gs.characterPositions || {};
    gs.characterPositions[npc.id] = { x: npc.position.x, y: npc.position.y };
    return true;
}
