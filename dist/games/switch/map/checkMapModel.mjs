// checkMapModel.mjs: shared model for the map checker: constants, failure reporting, grid helpers, the world index (indexWorld) and the reachability model (walking, teleporting, abilities, pushing).
// Part of the checker split: checkMap.mjs (the CLI entry point) imports these and re-exports the public functions.
import { TILE } from './mapData.js';
import { GRIST_IDS } from './mapGrist.js';
import { gateWanted } from './mapObstacleRules.js';


export const CHARACTERS = ['opal', 'austine', 'alexis', 'tyson', 'chloe', 'isabela', 'nicholas', 'victor'];
// Quest items: each appears in exactly one chest. Every other chest item is grist.
export const REQUIRED_ITEMS = ['necessary_item', 'guidebook', 'queen_map', 'ability_amulet'];
export const GRIST_TYPES = GRIST_IDS; // every grist type (mapGrist.js); a chest's gristType must be one of them
export const BOSSES = ['hb', 'cd', 'ss', 'dd'];
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// Opal's click reach: the 20x15 screen centred on her, in tiles (approximate: the camera clamps at floor edges).
export const TELE_DX = 10;
export const TELE_DY = 7;
export const BLOCK_OFFSETS = [[-1, -1], [0, -1], [-1, 0], [0, 0]]; // 2x2 blocks that hold a clicked tile
export const BLOCK_CELLS = [[0, 0], [1, 0], [0, 1], [1, 1]];
const BREAKER = { rubble: 'alexis' }; // these stop blocking sight once broken
// The spire floors. Their stairs open in three stages (mapSentries.js spireState): closed to everyone until Opal's quest
// is complete, then to everyone but Opal, then (once Alexis has talked to her) to Opal too. The reach model is the
// last stage unless asked for { spires: 'closed' }; checkMapProgress.mjs walks the stages in order.
export const SPIRE_FLOORS = new Set(['west3', 'west4', 'west5', 'east3', 'east4', 'skia']);
export const BASE_FLOORS = new Set(['base1', 'base2']); // Opal's teleport only starts here
export const SEARCH_CAP = 300000;
const NEEDS = { chasm: 'isabela', rubble: 'alexis', boulder: 'opal' };
export const SIGHT_BLOCKERS = new Set(['rubble', 'seal', 'lever', 'target', 'chest', 'sign', 'boulder']);
const PUSH_BLOCKERS = new Set(['rubble', 'seal', 'lever', 'target', 'chest', 'sign', 'gate', 'chasm']);
const SOURCE_KINDS = new Set(['plate', 'lever', 'target', 'seal']);
export const SOLID_KINDS = new Set(['chest', 'sign', 'lever', 'target']);
export const ADJACENT_KINDS = new Set(['chest', 'sign', 'lever']); // reached by standing beside them
export const NO_BASE1 = new Set(['chest', 'plate', 'lever', 'target', 'seal', 'gate', 'rubble', 'chasm']);

let failures = 0;
export const resetFailures = () => { failures = 0; };
export const failureCount = () => failures;
export const fail = (message) => { failures++; console.log(`FAIL: ${message}`); };
export const warn = (message) => console.log(`WARN: ${message}`);

// ---------- indexing ----------

export const idx = (m, x, y) => (x >= 0 && y >= 0 && x < m.cols && y < m.rows ? y * m.cols + x : -1);
export const xyOf = (m, i) => [i % m.cols, Math.floor(i / m.cols)];
export const near = (m, i, dx, dy) => { const [x, y] = xyOf(m, i); return idx(m, x + dx, y + dy); };
export const neighbours = (m, i) => DIRS.map(([dx, dy]) => near(m, i, dx, dy)).filter(j => j >= 0);
export const kindAt = (m, i) => m.at.get(i)?.kind;
export const gateOpen = (gate, on) => gateWanted(gate, (s) => on.has(s));

export function placeOf(m, i) {
    const [x, y] = xyOf(m, i);
    const fi = m.floorOf[i];
    if (fi < 0) return `void (${x},${y})`;
    const f = m.world.floors[fi];
    return `${f.id} (${x - f.x},${y - f.y})`;
}

export function allObjects(world) {
    const list = [];
    const add = (kind, objs) => objs.forEach(obj => list.push({ kind, obj }));
    add('chest', world.chests);
    add('sign', world.signs);
    add('boulder', world.boulders);
    add('hole', world.holes);
    add('plate', world.plates);
    add('chasm', world.chasms);
    add('stair', world.stairs);
    world.obstacles.forEach(obj => list.push({ kind: obj.type, obj }));
    return list;
}

export function indexWorld(world) {
    const { cols, rows } = world;
    const m = {
        world, cols, rows, n: cols * rows,
        tile: new Uint8Array(cols * rows),
        floorOf: new Int16Array(cols * rows).fill(-1),
        at: new Map(), // tile index -> { kind, obj } for everything standing on a tile
        sources: [],   // plates, levers, targets and seals: each sets a signal
        pushMemo: new Map(),
        holeResults: new Map(), // floor index -> analyseHoleFloor result (floors with holes)
        boulderRooms: [],       // analyseBoulderArea results (puzzle areas with boulders and no holes)
        start: 0,
    };
    world.tiles.forEach((row, y) => row.forEach((t, x) => { m.tile[y * cols + x] = t; }));
    world.floors.forEach((f, fi) => {
        for (let y = f.y; y < f.y + f.height; y++) {
            for (let x = f.x; x < f.x + f.width; x++) m.floorOf[y * cols + x] = fi;
        }
    });
    for (const { kind, obj } of allObjects(world)) {
        const i = idx(m, obj.x, obj.y);
        if (m.at.has(i)) fail(`two objects on ${placeOf(m, i)}`);
        m.at.set(i, { kind, obj });
        if (SOURCE_KINDS.has(kind)) m.sources.push({ kind, i, signal: obj.signal, obj });
    }
    const opal = world.spawns.opal;
    m.start = idx(m, opal.x, opal.y);
    return m;
}

// ---------- reachability ----------

function canEnter(m, i, chars, on) {
    if (m.tile[i] !== TILE.FLOOR) return false;
    const entry = m.at.get(i);
    if (!entry) return true;
    const { kind, obj } = entry;
    if (kind === 'gate') return gateOpen(obj, on);
    if (kind === 'plate' || kind === 'stair' || kind === 'seal') return true; // a seal is broken from beside it, by anyone
    if (kind === 'hole') return chars.has('opal') && !!m.holeResults.get(m.floorOf[i])?.solvable;
    if (NEEDS[kind]) return chars.has(NEEDS[kind]);
    return false; // levers, targets, chests and signs are solid
}

function blocksSight(m, k, on) {
    if (m.tile[k] === TILE.WALL) return true;
    const entry = m.at.get(k);
    if (!entry) return false;
    if (entry.kind === 'gate') return !gateOpen(entry.obj, on);
    return SIGHT_BLOCKERS.has(entry.kind);
}

// Intermediate tiles strictly between two points, Bresenham order.
export function between(x0, y0, x1, y1) {
    const points = [];
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let x = x0;
    let y = y0;
    for (;;) {
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x += sx; }
        if (e2 <= dx) { err += dx; y += sy; }
        if (x === x1 && y === y1) return points;
        points.push([x, y]);
    }
}

// Teleport sight, as the game's clearLine with throughBars: Bresenham from her tile toward the click, intermediate
// tiles only. A rubble the party can break is gone (not blocking) once that character is in the set, and a closed
// gate never blocks: she sees through its bars.
function teleBlocks(m, k, chars, on) {
    const kind = kindAt(m, k);
    if (m.tile[k] !== TILE.WALL && kind === 'gate') return false;
    if (m.tile[k] !== TILE.WALL && BREAKER[kind] && chars.has(BREAKER[kind])) return false;
    return blocksSight(m, k, on);
}

function teleLine(m, x0, y0, x1, y1, chars, on) {
    for (const [x, y] of between(x0, y0, x1, y1)) {
        const k = idx(m, x, y);
        if (k < 0 || teleBlocks(m, k, chars, on)) return false;
    }
    return true;
}

// Can Opal land on this tile? The tile part of isValidTeleportLocation: floor and nothing solid on it.
// A gap or hole is solid until filled, boulders are never landable for Opal.
function landable(m, i, chars, on) {
    if (m.tile[i] !== TILE.FLOOR) return false;
    const entry = m.at.get(i);
    if (!entry) return true;
    const { kind, obj } = entry;
    if (kind === 'gate') return gateOpen(obj, on);
    if (kind === 'plate' || kind === 'stair') return true;
    if (kind === 'hole') return !!m.holeResults.get(m.floorOf[i])?.solvable;
    if (kind === 'boulder') return false;
    if (NEEDS[kind]) return chars.has(NEEDS[kind]);
    return false;
}

// Opal's teleport from tile i: she can click any tile q within reach with a clear line. The click lands
// her on the 2x2 block that holds q, so all four tiles of a block with every tile landable are reached.
function teleportFrom(m, i, chars, on, mark) {
    const [x0, y0] = xyOf(m, i);
    const fi = m.floorOf[i];
    for (let dy = -TELE_DY; dy <= TELE_DY; dy++) {
        for (let dx = -TELE_DX; dx <= TELE_DX; dx++) {
            if (dx === 0 && dy === 0) continue; // a block holding her own tile always holds a neighbour: reached below
            const qx = x0 + dx;
            const qy = y0 + dy;
            const q = idx(m, qx, qy);
            if (q < 0 || m.floorOf[q] !== fi || !teleLine(m, x0, y0, qx, qy, chars, on)) continue;
            for (const [ox, oy] of BLOCK_OFFSETS) {
                const tiles = BLOCK_CELLS.map(([cx, cy]) => idx(m, qx + ox + cx, qy + oy + cy));
                if (tiles.every(t => t >= 0 && m.floorOf[t] === fi && landable(m, t, chars, on))) {
                    for (const t of tiles) mark(t, true);
                }
            }
        }
    }
}

// A plate is held down while something stands on it, so Opal standing on a plate opens its gate for as long as
// she stays there. That only helps her teleport from that tile: walking off the plate lets the gate shut.
function heldOn(m, i, on) {
    const entry = m.at.get(i);
    if (entry?.kind !== 'plate') return on;
    return new Set([...on, entry.obj.signal]);
}

// Tiles Opal's party can reach: walking, stairs, and (for Opal) teleports from base floors.
// opts.spires 'closed': no stair from a base floor up into a spire is taken (Opal's quest still open).
function fill(m, chars, on, opts = {}) {
    const seen = new Uint8Array(m.n);
    const queue = [];
    const closed = opts.spires === 'closed';
    // A stair warps its partner in; a spire stair is not taken from a teleport landing, nor while the spires are closed.
    const mark = (i, teleported = false) => {
        if (i < 0 || seen[i]) return;
        seen[i] = 1;
        queue.push(i);
        const entry = m.at.get(i);
        if (entry?.kind !== 'stair') return;
        const partner = m.world.stairs[entry.obj.link];
        const spire = SPIRE_FLOORS.has(entry.obj.floor) || SPIRE_FLOORS.has(partner.floor);
        if (spire && (teleported || (closed && !SPIRE_FLOORS.has(entry.obj.floor)))) return;
        mark(idx(m, partner.x, partner.y));
        mark(idx(m, partner.arrive.x, partner.arrive.y));
    };
    mark(m.start);
    // A boulder room Opal can open (analyseBoulderArea) is hers to walk in once her pushes are played.
    if (chars.has('opal')) {
        for (const room of m.boulderRooms) {
            if (!room.solvable) continue;
            for (let i = 0; i < m.n; i++) if (room.goalSeen[i] && !seen[i]) { seen[i] = 1; queue.push(i); }
        }
    }
    while (queue.length) {
        const i = queue.pop();
        for (const j of neighbours(m, i)) {
            if (!seen[j] && canEnter(m, j, chars, on)) mark(j);
        }
        const fi = m.floorOf[i];
        if (chars.has('opal') && fi >= 0 && BASE_FLOORS.has(m.world.floors[fi].id)) {
            teleportFrom(m, i, chars, heldOn(m, i, on), mark);
        }
    }
    return seen;
}

// Nicholas's shot: a reached tile in the same row or column with nothing solid between.
function sees(m, t, seen, on) {
    const [x0, y0] = xyOf(m, t);
    return DIRS.some(([dx, dy]) => {
        for (let x = x0 + dx, y = y0 + dy; ; x += dx, y += dy) {
            const k = idx(m, x, y);
            if (k < 0 || m.floorOf[k] !== m.floorOf[t] || blocksSight(m, k, on)) return false;
            if (seen[k]) return true;
        }
    });
}

function sourceOn(m, s, seen, chars, party, on) {
    switch (s.kind) {
        case 'plate':
            return (party && !!seen[s.i]) || (chars.has('opal') && !!s.obj.boulder && pushable(m, s.i));
        case 'lever':
            return neighbours(m, s.i).some(j => seen[j]);
        case 'target':
            return chars.has('nicholas') && sees(m, s.i, seen, on);
        case 'seal':
            return [s.i, ...neighbours(m, s.i)].some(j => seen[j]); // anyone solves the seal's puzzle
        default:
            return false;
    }
}

// Flood fill, re-run whenever a new signal turns on (signals only ever turn on, so this ends).
export function reachOn(m, chars, party, opts = {}) {
    const on = new Set();
    for (;;) {
        const seen = fill(m, chars, on, opts);
        const fresh = m.sources.filter(s => !on.has(s.signal) && sourceOn(m, s, seen, chars, party, on));
        if (fresh.length === 0) return { seen, on };
        for (const s of fresh) on.add(s.signal);
    }
}

export const reach = (m, chars, party, opts = {}) => reachOn(m, chars, party, opts).seen;

// ---------- boulder pushing (floors without holes) ----------

// Where a character enters a floor: the landing of its down stair (any stair on the base floors).
function startTiles(m, fi) {
    const floor = m.world.floors[fi];
    const here = m.world.stairs.filter(s => s.floor === floor.id);
    const downs = here.filter(s => s.dir === 'down');
    const useful = floor.id.startsWith('base') || downs.length === 0 ? here : downs;
    return useful.map(s => idx(m, s.arrive.x, s.arrive.y));
}

// Can the player push one boulder (the others stay put) onto target? Searches (player, boulder) states.
function pushSearch(m, fi, starts, b, boulders, target) {
    const others = new Set(boulders.filter(k => k !== b));
    const free = (k) => k >= 0 && m.floorOf[k] === fi && m.tile[k] === TILE.FLOOR
        && !others.has(k) && !PUSH_BLOCKERS.has(kindAt(m, k));
    const key = (p, q) => p * m.n + q;
    const seen = new Set(starts.map(p => key(p, b)));
    const queue = starts.map(p => [p, b]);
    for (let head = 0; head < queue.length && seen.size < SEARCH_CAP; head++) {
        const [p, q] = queue[head];
        if (q === target) return true;
        for (const [dx, dy] of DIRS) {
            const np = near(m, p, dx, dy);
            let next = null;
            if (np === q) {
                const nq = near(m, q, dx, dy);
                if (free(nq)) next = [q, nq]; // walking into the boulder pushes it on
            } else if (free(np)) {
                next = [np, q];
            }
            if (next && !seen.has(key(...next))) {
                seen.add(key(...next));
                queue.push(next);
            }
        }
    }
    return false;
}

function boulderCanReach(m, plateI) {
    const fi = m.floorOf[plateI];
    const boulders = [...m.at].filter(([k, e]) => e.kind === 'boulder' && m.floorOf[k] === fi).map(([k]) => k);
    const starts = startTiles(m, fi);
    return boulders.some(b => pushSearch(m, fi, starts, b, boulders, plateI));
}

// A plate on a floor with holes is pushable only if the hole solver can hold every boulder plate of that floor.
export function pushable(m, i) {
    const fi = m.floorOf[i];
    if (m.holeResults.has(fi)) return m.holeResults.get(fi).solvable;
    if (!m.pushMemo.has(i)) m.pushMemo.set(i, boulderCanReach(m, i));
    return m.pushMemo.get(i);
}

// ---------- boulder rooms (no holes): the pushes that open a puzzle area ----------
// Ported from the scratch solver (solver2.mjs). Only Opal pushes, one tile per push, and she walks and
// teleports as the rest of the checker models it (TELE range, clear sight line, 2x2 landing blocks). The
// boulders inside the area are the only ones that move. Every other object is fixed, and a closed gate
// counts as a wall. State: the boulder set and Opal's region. Goal: a tile beside each chest of the area
// is in her region. Breadth-first, so the first goal reached is a shortest push sequence.
export const ROOM_KINDS = new Set(['boulder', 'chest', 'sign']); // what an analysed area may hold
export const sameRect = (a, b) => a.x0 === b.x0 && a.y0 === b.y0 && a.x1 === b.x1 && a.y1 === b.y1;
export const uniqueRects = (list) => list.filter((a, i) => list.findIndex(b => sameRect(a, b)) === i); // duplicate rectangles count once
export const inRect = (rect, x, y) => !rect || (x >= rect.x0 && x <= rect.x1 && y >= rect.y0 && y <= rect.y1);
export const at = (m, obj) => idx(m, obj.x, obj.y);
