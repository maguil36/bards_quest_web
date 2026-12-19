// checkMapModel.mjs: shared model for the map checker: constants, failure reporting, grid helpers, the world index (indexWorld) and the reachability model (walking, teleporting, abilities, pushing).
// Part of the checker split: checkMap.mjs (the CLI entry point) imports these and re-exports the public functions.
import { TILE } from './mapData.js';
import { GRIST_IDS } from './mapGrist.js';
import { obstacleBlocksSight } from './mapObstacleRules.js';
import { petPockets, pocketAt, tileKey } from './mapPetPockets.js';
import { ROOM_CAP, leverRoomsOf, roomEntries, searchLeverRoom } from './checkMapRooms.mjs';


export const CHARACTERS = ['opal', 'austine', 'alexis', 'tyson', 'chloe', 'isabela', 'nicholas', 'victor'];
// Quest items: each appears in exactly one place: a chest, or a guard's `drops` (Courtyard Droll's amulet). Every other chest item is grist.
export const REQUIRED_ITEMS = ['guidebook', 'queen_map', 'ability_amulet'];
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
const ROCK_STATE_CAP = 512; // smash choices (sets of rocks smashed) explored by reachOn
const NEEDS = { chasm: 'isabela', rubble: 'alexis', boulder: 'opal' };
export const SIGHT_BLOCKERS = new Set(['rubble', 'seal', 'lever', 'chest', 'sign', 'boulder', 'rock']);
const PUSH_BLOCKERS = new Set(['rubble', 'seal', 'lever', 'chest', 'sign', 'gate', 'chasm', 'bars', 'rock']); // bars and rocks are solid for boulders too
const SOURCE_KINDS = new Set(['plate', 'lever', 'seal']);
export const SOLID_KINDS = new Set(['chest', 'sign', 'lever']);
export const ADJACENT_KINDS = new Set(['chest', 'sign', 'lever']); // reached by standing beside them
// Round 3: 1F is the explanation floor, so it holds plates, levers, gates, seals, rubble, chests and gaps. Only guards stay off it
// (checkMapChecks.mjs). Kept as an empty set so the check is still written in one place.
export const NO_BASE1 = new Set();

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
// Lever signals of non-oneWay levers (set by indexWorld). The player can push such a lever back off whenever it is
// reachable, so a `closes` condition on one of them counts as met while it is on (an optimistic simplification).
let TOGGLE = new Set();
export function gateOpen(gate, on) {
    const mainOpen = (gate.opens || []).every(s => on.has(s)) && (gate.closes || []).every(s => !on.has(s) || TOGGLE.has(s));
    return mainOpen || (gate.alsoOpens || []).some(s => on.has(s));
}
// A rock on a plate: its signal is on while it is whole. Smashing it adds this marker to `on` and removes the signal.
export const smashKey = (i) => `smashed:${i}`;
// Dreamer rooms (world.dreamerRooms, indexed by tile as m.dreamer): a verb done inside one (smash, fill) counts only
// when the room's dreamer is in the set (played, or following and lending it, as in hasAbilityOf). Any other
// character's verb does nothing there. Outside the rooms, any character in the set with the ability counts.
export function canVerb(m, i, chars, who) {
    return chars.has(who) && (m.dreamer[i] == null || m.dreamer[i] === who);
}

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

// The signal sources of one marker: a plate (and its latch), a seal (and its byHand and auto signals).
function sourcesOf(kind, i, obj) {
    if (kind === 'seal') {
        const list = [{ kind, i, signal: obj.signal, obj, need: obj.only ?? null }];
        if (obj.byHand) list.push({ kind, i, signal: obj.byHand, obj, need: obj.only ?? null });
        if (obj.auto) list.push({ kind, i, signal: obj.auto, obj, need: 'austine' });
        return list;
    }
    if (kind === 'plate') {
        const list = [{ kind, i, signal: obj.signal, obj, need: obj.only ?? null }];
        if (obj.latch) list.push({ kind: 'latch', i, signal: obj.latch, obj, need: null });
        return list;
    }
    return [{ kind, i, signal: obj.signal, obj, need: null }];
}

export function indexWorld(world) {
    const { cols, rows } = world;
    TOGGLE = new Set(world.obstacles.filter(o => o.type === 'lever' && !o.oneWay).map(o => o.signal));
    const m = {
        world, cols, rows, n: cols * rows,
        pets: petPockets(world), // map/mapPetPockets.js: pet pockets (tile keys in world coords)
        rocks: [],               // { i, signal, mark } for every rock on a plate
        rubbles: [],             // { i, mark } for every rubble: Alexis breaks it, and then it does not block sight
        referenced: new Set(),   // signals some gate opens, closes or alsoOpens on (a rock on one is a smash choice)
        dreamer: new Array(cols * rows).fill(null), // the dreamer whose room a tile is in (world.dreamerRooms)
        roomOf: new Int16Array(cols * rows).fill(-1), // index of the lever room (checkMapRooms.mjs) a tile is in
        leverRooms: [],
        barOpeners: new Map(),   // tile index of a fixed bar -> signals whose lever opens it
        tile: new Uint8Array(cols * rows),
        floorOf: new Int16Array(cols * rows).fill(-1),
        at: new Map(), // tile index -> { kind, obj } for everything standing on a tile
        sources: [],   // plates, levers and seals: each sets a signal
        pushMemo: new Map(),
        reachMemo: new Map(),   // reachOn results by character set (see reachOn)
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
        if (SOURCE_KINDS.has(kind)) m.sources.push(...sourcesOf(kind, i, obj));
    }
    for (const gate of world.obstacles) {
        if (gate.type !== 'gate') continue;
        for (const s of [...gate.opens, ...(gate.alsoOpens || []), ...(gate.closes || [])]) m.referenced.add(s);
    }
    for (const room of world.dreamerRooms) {
        const fi = world.floors.findIndex(f => f.id === room.floor);
        for (let y = room.y0; y <= room.y1; y++) for (let x = room.x0; x <= room.x1; x++) {
            const i = idx(m, x, y);
            if (i >= 0 && m.floorOf[i] === fi) m.dreamer[i] = room.who;
        }
    }
    for (const o of world.obstacles) {
        if (o.type === 'rock') m.rocks.push({ i: idx(m, o.x, o.y), signal: o.signal, mark: smashKey(idx(m, o.x, o.y)) });
        if (o.type === 'rubble') m.rubbles.push({ i: idx(m, o.x, o.y), mark: smashKey(idx(m, o.x, o.y)) });
        if (o.type !== 'lever' || !o.opensFixedBars) continue;
        const [x0, y0, x1, y1] = o.opensFixedBars;
        for (const b of world.obstacles) {
            if (b.type === 'bars' && b.x >= x0 && b.x <= x1 && b.y >= y0 && b.y <= y1) {
                const bi = idx(m, b.x, b.y);
                m.barOpeners.set(bi, [...(m.barOpeners.get(bi) || []), o.signal]);
            }
        }
    }
    const opal = world.spawns.opal;
    m.start = idx(m, opal.x, opal.y);
    const lever = leverRoomsOf(m); // checkMapRooms.mjs: the rooms searched as state machines (see fill)
    m.leverRooms = lever.rooms;
    lever.rooms.forEach((room, k) => { for (let i = 0; i < m.n; i++) if (room.inRoom[i]) m.roomOf[i] = k; });
    lever.problems.forEach(p => fail(p));
    return m;
}

// ---------- reachability ----------

// A gap (`chasm` objects, see map/mapGaps.js) is filled from beside it by Isabela. A broken bridge is void. A frame
// is void until its lever raises it, and then it is a gap.
function chasmFillable(m, i, obj, chars, on) {
    if (obj.kind === 'fragile' && on.has(obj.brokenBy)) return false;
    if (obj.kind === 'frame' && !on.has(obj.raisedBy)) return false;
    return canVerb(m, i, chars, 'isabela');
}

// Fixed bars are floor once a lever with opensFixedBars covering them has its signal on.
function barsOpen(m, i, on) {
    return (m.barOpeners.get(i) || []).some(s => on.has(s));
}

// Is the tile a walker can stand on? A frame's tile is void until raised, so it is checked first.
function tileIsFloor(m, i, on) {
    const entry = m.at.get(i);
    if (entry?.kind === 'chasm' && entry.obj.kind === 'frame') return on.has(entry.obj.raisedBy);
    return m.tile[i] === TILE.FLOOR;
}

function canEnter(m, i, chars, on) {
    if (!tileIsFloor(m, i, on)) return false;
    if (m.roomOf[i] >= 0) return false; // a lever room is searched on its own (searchRooms, in fill)
    const entry = m.at.get(i);
    if (!entry) return true;
    const { kind, obj } = entry;
    if (kind === 'gate') return !obj.shutter && gateOpen(obj, on); // a shutter is never walkable
    if (kind === 'bars') return barsOpen(m, i, on);
    if (kind === 'rock') return on.has(smashKey(i));
    if (kind === 'chasm') return chasmFillable(m, i, obj, chars, on);
    if (kind === 'plate' || kind === 'stair' || kind === 'seal') return true; // a seal is broken from beside it, by anyone
    if (kind === 'hole') return chars.has('opal') && !!m.holeResults.get(m.floorOf[i])?.solvable;
    if (NEEDS[kind]) return canVerb(m, i, chars, NEEDS[kind]);
    return false; // levers, chests and signs are solid
}

// Does a tile stop a line of sight? throughBars true is Opal's teleport line. Uses the game's rules
// (map/mapObstacleRules.js obstacleBlocksSight). Walls always block.
export function blocksSight(m, k, on, throughBars = false) {
    if (m.tile[k] === TILE.WALL) return true;
    const entry = m.at.get(k);
    if (!entry) return false;
    const { kind, obj } = entry;
    if (kind === 'gate') return obstacleBlocksSight({ ...obj, open: gateOpen(obj, on) }, throughBars);
    if (kind === 'rock') return obstacleBlocksSight({ type: 'rock', broken: on.has(smashKey(k)) }, throughBars);
    if (kind === 'rubble') return !on.has(smashKey(k)); // broken (Alexis reached it: see settle) it no longer blocks sight
    if (kind === 'bars' || kind === 'chasm') return false;
    return SIGHT_BLOCKERS.has(kind);
}

// Intermediate tiles strictly between two points, Bresenham order.
export function between(x0, y0, x1, y1) {
    const points = [];
    // Same tile (a teleport from a tile to itself): no intermediate tiles. The loop below would never reach its end.
    if (x0 === x1 && y0 === y1) return points;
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
    if (m.tile[k] !== TILE.WALL && BREAKER[kind] && chars.has(BREAKER[kind])) return false;
    return blocksSight(m, k, on, true);
}

// A Bresenham line is the same shape wherever it starts, so the offsets from the origin are computed once per (dx, dy)
// of the teleport window (TELE_DX, TELE_DY).
const lineTable = new Array((2 * TELE_DX + 1) * (2 * TELE_DY + 1));
function lineOffsets(dx, dy) {
    const k = (dx + TELE_DX) * (2 * TELE_DY + 1) + (dy + TELE_DY);
    if (!lineTable[k]) lineTable[k] = between(0, 0, dx, dy);
    return lineTable[k];
}

// blockMemo (optional, per fill for one `on`): the teleBlocks answer per tile.
function teleLine(m, x0, y0, x1, y1, chars, on, blockMemo = null) {
    for (const [ox, oy] of lineOffsets(x1 - x0, y1 - y0)) {
        const k = idx(m, x0 + ox, y0 + oy);
        if (k < 0) return false;
        if (blockMemo) {
            if (blockMemo[k] < 0) blockMemo[k] = teleBlocks(m, k, chars, on) ? 1 : 0;
            if (blockMemo[k] === 1) return false;
        } else if (teleBlocks(m, k, chars, on)) return false;
    }
    return true;
}

// Can Opal land on this tile? The tile part of isValidTeleportLocation: floor and nothing solid on it.
// A gap or hole is solid until filled, boulders are never landable for Opal.
function landable(m, i, chars, on) {
    if (!tileIsFloor(m, i, on) || m.roomOf[i] >= 0) return false;
    const entry = m.at.get(i);
    if (!entry) return true;
    const { kind, obj } = entry;
    if (kind === 'gate') return !obj.shutter && gateOpen(obj, on);
    if (kind === 'bars') return barsOpen(m, i, on);
    if (kind === 'rock') return on.has(smashKey(i));
    if (kind === 'chasm') return chasmFillable(m, i, obj, chars, on);
    if (kind === 'plate' || kind === 'stair') return true;
    if (kind === 'hole') return !!m.holeResults.get(m.floorOf[i])?.solvable;
    if (kind === 'boulder') return false;
    if (NEEDS[kind]) return chars.has(NEEDS[kind]);
    return false;
}

// Opal's teleport from tile i: she can click any tile q within reach with a clear line. The click lands
// her on the 2x2 block that holds q, so all four tiles of a block with every tile landable are reached.
// memo (optional, per fill for one `on`): land/block Int8Arrays (the landable and teleBlocks answers per tile) and
// blocks, the landing tiles of the blocks holding each anchor tile q. None of them depends on the teleporting tile.
function teleportFrom(m, i, chars, on, mark, memo = null) {
    const [x0, y0] = xyOf(m, i);
    const fi = m.floorOf[i];
    for (let dy = -TELE_DY; dy <= TELE_DY; dy++) {
        for (let dx = -TELE_DX; dx <= TELE_DX; dx++) {
            if (dx === 0 && dy === 0) continue; // a block holding her own tile always holds a neighbour: reached below
            const qx = x0 + dx;
            const qy = y0 + dy;
            const q = idx(m, qx, qy);
            if (q < 0 || m.floorOf[q] !== fi || !teleLine(m, x0, y0, qx, qy, chars, on, memo?.block)) continue;
            for (const t of blockLands(m, q, chars, on, memo)) mark(t, true);
        }
    }
}

// The tiles Opal lands on when she clicks anchor q: every block (2x2, four offsets) that holds q with all four tiles
// on the floor of q and landable. Cached per anchor when a memo is given.
function blockLands(m, q, chars, on, memo) {
    if (memo?.blocks[q]) return memo.blocks[q];
    const fq = m.floorOf[q];
    const [qx, qy] = xyOf(m, q);
    const land = (t) => {
        if (!memo) return landable(m, t, chars, on);
        if (memo.land[t] < 0) memo.land[t] = landable(m, t, chars, on) ? 1 : 0;
        return memo.land[t] === 1;
    };
    const out = [];
    for (const [ox, oy] of BLOCK_OFFSETS) {
        const tiles = BLOCK_CELLS.map(([cx, cy]) => idx(m, qx + ox + cx, qy + oy + cy));
        if (tiles.every(t => t >= 0 && m.floorOf[t] === fq && land(t))) out.push(...tiles);
    }
    if (memo) memo.blocks[q] = out;
    return out;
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
// The outer flood, with the lever rooms' tiles reached by their searches already in `seeds` (they are walked from there).
// The reach is the flood plus the lever room searches, repeated until a pass finds nothing new (a room can open onto the
// outside and back). A lever room that hits its state cap is a failure: its reach would not be exhaustive.
function fill(m, chars, on, opts = {}) {
    // ctx: the tiles Opal's teleport from each tile lands on, and each tile's landable answer, for this `on` (see flood).
    const memo = { land: new Int8Array(m.n).fill(-1), block: new Int8Array(m.n).fill(-1), blocks: new Array(m.n) };
    const ctx = { teleCache: new Map(), memo };
    let seen = flood(m, chars, on, opts, [], ctx);
    if (!m.leverRooms.length) return seen;
    let seeds = [];
    for (let pass = 0; pass < 32; pass++) {
        let grew = false;
        for (const room of m.leverRooms) {
            const res = searchLeverRoom(m, room, roomEntries(m, room, seen), on, (i) => canVerb(m, i, chars, 'isabela'));
            if (res.capped) fail(`${room.where}: the lever room search stopped at ${ROOM_CAP} states: not exhaustive`);
            for (const t of res.reached) if (!seen[t]) { grew = true; seeds.push(t); }
        }
        if (!grew) return seen;
        seen = flood(m, chars, on, opts, seeds, ctx);
    }
    fail('a lever room did not settle within 32 passes');
    return seen;
}

function flood(m, chars, on, opts, seeds, ctx) {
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
    for (const s of seeds) if (!seen[s]) { seen[s] = 1; queue.push(s); } // lever room tiles reached by their search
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
            // The landing tiles depend on the signals only, so one fill computes each tile's once (ctx.teleCache).
            if (!ctx.teleCache.has(i)) {
                const held = heldOn(m, i, on);
                const lands = [];
                teleportFrom(m, i, chars, held, (t) => lands.push(t), held === on ? ctx.memo : null);
                ctx.teleCache.set(i, lands);
            }
            for (const t of ctx.teleCache.get(i)) mark(t, true);
        }
    }
    return seen;
}

// A pet pocket plate (petOnly) is held once Chloe can stand beside a flap whose far side is that pocket: she sends the
// pet through (map/mapPetFlaps.js). Once sent, the pet stays there.
export function pocketSendable(m, plateI, seen) {
    const [px, py] = xyOf(m, plateI);
    const pocket = pocketAt(m.pets, px, py);
    if (!pocket) return false;
    return m.world.flaps.some(f => DIRS.some(([dx, dy]) => {
        const far = tileKey(f.x + dx, f.y + dy);
        const near = idx(m, f.x - dx, f.y - dy);
        return pocket.tiles.has(far) && near >= 0 && seen[near] === 1;
    }));
}

// A plate's signal: a petOnly plate by the pet (Chloe sends it), a boulder plate only by a boulder Opal can push onto
// it, an `only` plate by that character, any other plate by a party standing still on it (party).
function plateHeld(m, s, seen, chars, party) {
    const p = s.obj;
    if (p.petOnly) return chars.has('chloe') && pocketSendable(m, s.i, seen);
    if (p.boulder) return chars.has('opal') && pushable(m, s.i);
    if (p.only && !chars.has(p.only)) return false;
    return party && !!seen[s.i];
}

function sourceOn(m, s, seen, chars, party) {
    switch (s.kind) {
        case 'plate':
        case 'latch':
            return plateHeld(m, s, seen, chars, party);
        case 'lever':
            return neighbours(m, s.i).some(j => seen[j]);
        case 'seal':
            // Anyone solves the seal's puzzle, unless `only` names the one character who may (s.need).
            return (s.need === null || chars.has(s.need)) && [s.i, ...neighbours(m, s.i)].some(j => seen[j]);
        default:
            return false;
    }
}

// Flood fill, re-run whenever the signals change. Reach is the union over the rounds: a tile a walker reached once
// still counts after a bridge breaks or a gate shuts behind it. Rock signals start on; Alexis (in the set) smashes a
// rock she can reach, which turns its signal off for good. Other signals only turn on (sources).
// One state's fixed point: flood, then the greedy changes (a rubble Alexis reaches is broken; a rock no gate waits on is
// smashed; a source that is held turns its signal on) until nothing changes. Returns the state's flood and the rocks that
// Alexis could smash here (the smash choices, for reachOn). `on` is changed in place.
function settle(m, chars, party, opts, on, reached) {
    const reachable = (i, seen) => [i, ...neighbours(m, i)].some(j => seen[j]);
    for (;;) {
        const seen = fill(m, chars, on, opts);
        for (let i = 0; i < m.n; i++) if (seen[i]) reached[i] = 1;
        let changed = false;
        for (const b of m.rubbles) {
            if (!on.has(b.mark) && canVerb(m, b.i, chars, 'alexis') && reachable(b.i, seen)) {
                on.add(b.mark);
                changed = true;
            }
        }
        for (const r of m.rocks) {
            if (on.has(r.mark) || m.referenced.has(r.signal)) continue;
            if (canVerb(m, r.i, chars, 'alexis') && reachable(r.i, seen)) {
                on.add(r.mark);
                on.delete(r.signal);
                changed = true;
            }
        }
        const fresh = m.sources.filter(s => !on.has(s.signal) && sourceOn(m, s, reached, chars, party));
        for (const s of fresh) on.add(s.signal);
        if (!changed && fresh.length === 0) {
            const choices = m.rocks.filter(r => !on.has(r.mark) && m.referenced.has(r.signal) &&
                canVerb(m, r.i, chars, 'alexis') && reachable(r.i, seen));
            return { seen, choices };
        }
    }
}

// Reach with the rock choices. A rock on a plate is whole (its signal on) until Alexis smashes it, and smashing it is for
// good. A rock some gate opens or closes on is a choice: smashing it can open a `closes` gate and shut an `opens` gate
// (Alexis's room), so every set of smashed rocks Alexis can reach is a state (BFS, from none smashed); the reach is the
// union over the states, and each state keeps the signals latched on the way to it. Rocks no gate waits on are smashed
// as soon as she can reach them. Returns the union (`seen`) and the signal set of the state that reached the most
// (`on`, which checkPet reads for the gates).
// The reach is memoised per index: the checks ask for the same sets again and again. The key holds what the reach reads
// from the solvers (the boulder rooms found and whether each floor's holes are solvable), so it is never stale.
export function reachOn(m, chars, party, opts = {}) {
    const solvers = [...m.holeResults].map(([fi, r]) => `${fi}:${r.solvable}`).join(';');
    const key = `${[...chars].sort().join(',')}|${!!party}|${opts.spires ?? ''}|${m.boulderRooms.length}|${solvers}`;
    if (!m.reachMemo.has(key)) m.reachMemo.set(key, reachSearch(m, chars, party, opts));
    return m.reachMemo.get(key);
}

function reachSearch(m, chars, party, opts) {
    const reached = new Uint8Array(m.n);
    const queue = [new Set(m.rocks.map(r => r.signal))];
    const keyOf = (on) => [...on].sort().join(',');
    const known = new Set([keyOf(queue[0])]);
    let best = queue[0];
    let bestCount = -1;
    for (let h = 0; h < queue.length; h++) {
        if (queue.length > ROCK_STATE_CAP) {
            fail(`rock smash search stopped at ${ROCK_STATE_CAP} states: not exhaustive`);
            break;
        }
        const on = queue[h];
        const { seen, choices } = settle(m, chars, party, opts, on, reached);
        const count = seen.reduce((n, v) => n + v, 0);
        if (count > bestCount) { bestCount = count; best = on; }
        for (const r of choices) {
            const child = new Set(on);
            child.delete(r.signal);
            child.add(r.mark);
            const key = keyOf(child);
            if (!known.has(key)) { known.add(key); queue.push(child); }
        }
    }
    return { seen: reached, on: best };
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
// What an analysed area may hold. A gap is a wall to Opal (she cannot fill it); a seal and a rubble are latched
// (solved, see analyseBoulderArea); a gate is dynamic; a plate holds its signal only under a boulder.
export const ROOM_KINDS = new Set(['boulder', 'chest', 'sign', 'plate', 'gate', 'chasm', 'seal', 'rubble']);
export const sameRect = (a, b) => a.x0 === b.x0 && a.y0 === b.y0 && a.x1 === b.x1 && a.y1 === b.y1;
export const uniqueRects = (list) => list.filter((a, i) => list.findIndex(b => sameRect(a, b)) === i); // duplicate rectangles count once
export const inRect = (rect, x, y) => !rect || (x >= rect.x0 && x <= rect.x1 && y >= rect.y0 && y <= rect.y1);
export const at = (m, obj) => idx(m, obj.x, obj.y);
