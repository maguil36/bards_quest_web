// mapPetPockets.js: the pet pockets of a floor set. A pocket is a connected area of floor a pet can stand on, cut off
// from the rest by walls, objects and flaps (`f`, see map/mapPetFlaps.js). It is a pocket only when it holds a plate
// with `petOnly` (the pet holds that plate there). Pure functions on the parsed world (tile coords), so the game and
// the checker (map/checkMapMechanics.mjs, map/checkMapChecks.mjs) read the same pockets.
// Docs: docs/game-switch-map-interactions.md ("Chloe's pet and the flaps").
import { TILE } from './mapData.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const tileKey = (col, row) => `${col},${row}`;

// The tiles a pet can stand on: floor with nothing solid on it (no flap, chest, sign, obstacle, gap, hole, stair or boulder).
export function petWalkableKeys(world) {
    const blocked = new Set();
    const add = (o) => blocked.add(tileKey(o.x, o.y));
    [...world.flaps, ...world.chests, ...world.signs, ...world.obstacles, ...world.chasms, ...world.holes,
        ...world.stairs, ...world.boulders].forEach(add);
    const keys = new Set();
    world.tiles.forEach((row, y) => row.forEach((t, x) => {
        if (t === TILE.FLOOR && !blocked.has(tileKey(x, y))) keys.add(tileKey(x, y));
    }));
    return keys;
}

// { comp: Map(tile key -> pocket id), pockets: Map(id -> { id, tiles: Set, plates: [petOnly plates] }) }. Only the
// connected areas holding a petOnly plate are pockets; the id is the area's first tile key (stable for a given world).
export function petPockets(world) {
    const walk = petWalkableKeys(world);
    const comp = new Map();
    const pockets = new Map();
    for (const start of walk) {
        if (comp.has(start)) continue;
        const tiles = new Set([start]);
        const queue = [start];
        comp.set(start, start);
        for (let i = 0; i < queue.length; i++) {
            const [x, y] = queue[i].split(',').map(Number);
            for (const [dx, dy] of DIRS) {
                const k = tileKey(x + dx, y + dy);
                if (!walk.has(k) || comp.has(k)) continue;
                comp.set(k, start);
                tiles.add(k);
                queue.push(k);
            }
        }
        pockets.set(start, { id: start, tiles, plates: [] });
    }
    for (const plate of world.plates) {
        if (!plate.petOnly) continue;
        const id = comp.get(tileKey(plate.x, plate.y));
        if (id !== undefined) pockets.get(id).plates.push(plate);
    }
    for (const id of [...pockets.keys()]) {
        if (!pockets.get(id).plates.length) pockets.delete(id);
    }
    return { comp, pockets };
}

// The pocket a tile belongs to, or null (not a pet pocket).
export function pocketAt(pockets, col, row) {
    const id = pockets.comp.get(tileKey(col, row));
    return id === undefined ? null : (pockets.pockets.get(id) || null);
}

// 4-way path inside one pocket from `from` to `to` (inclusive tile lists [{col,row}...]), or null.
export function pocketPath(pocket, from, to) {
    const start = tileKey(from.col, from.row);
    const goal = tileKey(to.col, to.row);
    if (!pocket.tiles.has(start) || !pocket.tiles.has(goal)) return null;
    const prev = new Map([[start, null]]);
    const queue = [start];
    for (let i = 0; i < queue.length && !prev.has(goal); i++) {
        const [x, y] = queue[i].split(',').map(Number);
        for (const [dx, dy] of DIRS) {
            const k = tileKey(x + dx, y + dy);
            if (!pocket.tiles.has(k) || prev.has(k)) continue;
            prev.set(k, queue[i]);
            queue.push(k);
        }
    }
    if (!prev.has(goal)) return null;
    const out = [];
    for (let k = goal; k !== null; k = prev.get(k)) {
        const [col, row] = k.split(',').map(Number);
        out.unshift({ col, row });
    }
    return out;
}
