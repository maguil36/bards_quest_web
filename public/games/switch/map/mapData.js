// The Derse towers map. Each floor is an ASCII grid plus lists of data for the markers in it
// (chests, guards, stairs, signals...). buildMap() turns the floors into one world of tiles and
// objects. Format and output shape: docs/game-switch-map-towers.md.
// After editing a floor, run `node map/checkMap.mjs` from public/games/switch.
// Row numbers in error messages are 0-based.
import { FLOORS as BASE_FLOORS } from './floors/base.js';
import { FLOORS as WEST_FLOORS } from './floors/west.js';
import { FLOORS as EAST_FLOORS } from './floors/east.js';

export const TILE = { FLOOR: 0, WALL: 1, VOID: 2 };
export const MAP_VERSION = 8; // 8: the round-3 1F and 2F (64 x 32). Older saves start the party on the new spawn points.
export const FLOOR_ORDER = ['base1', 'base2', 'west3', 'west4', 'west5', 'east3', 'east4', 'skia'];

const SLOT = 100;   // columns given to each floor
const MARGIN = 8;   // space around the world and each floor
const PX = 32;     // pixels per tile

const SPAWN_NAMES = { 1: 'opal', 2: 'austine', 3: 'alexis', 4: 'tyson', 5: 'chloe', 6: 'isabela', 7: 'nicholas', 8: 'victor' };
// The list on a floor that supplies each marker's data, in reading order.
const LIST_FOR = {
    S: 'signs', C: 'chests', E: 'guards', '^': 'stairs', v: 'stairs', P: 'plates', L: 'levers', K: 'seals', G: 'gates',
    r: 'rockPlates', x: 'fragileGaps', y: 'frames',
};
const KNOWN = new Set('.#~*=oBRKLPGCES^vpHZ12345678|rxyOfD');
// Plan-only keys (the plan page's labels and colours) are dropped from every entry; the game never reads them.
const PLAN_KEY = /^plan[A-Z]/;
const RESET_KINDS = ['boulders', 'rocks', 'levers', 'gaps', 'pet'];
const BESIDE = [[0, 1], [0, -1], [1, 0], [-1, 0]]; // down, up, right, left

const ALL_FLOORS = [...BASE_FLOORS, ...WEST_FLOORS, ...EAST_FLOORS];

function orderFloors(floors) {
    const byId = new Map();
    for (const floor of floors) {
        if (!FLOOR_ORDER.includes(floor.id)) throw new Error(`Unknown floor id '${floor.id}' (expected one of ${FLOOR_ORDER.join(', ')})`);
        if (byId.has(floor.id)) throw new Error(`Floor ${floor.id} is defined twice`);
        byId.set(floor.id, floor);
    }
    return FLOOR_ORDER.filter(id => byId.has(id)).map(id => byId.get(id));
}

export const FLOORS = orderFloors(ALL_FLOORS);

export function buildMap(floors = ALL_FLOORS) {
    const ordered = orderFloors(floors);
    for (const floor of ordered) if (!floor.rows?.length) throw new Error(`Floor ${floor.id} has no rows`);
    const world = emptyWorld(Math.max(0, ...ordered.map(f => f.rows.length)));
    for (const spec of ordered) placeFloor(world, spec, FLOOR_ORDER.indexOf(spec.id));
    world.rooms = world.floors;
    linkStairs(world);
    for (const name of [...Object.values(SPAWN_NAMES), 'pet']) {
        if (!world.spawns[name]) throw new Error(`Missing spawn: ${name} (${name === 'pet' ? "the lost pet 'p' on base2" : 'its spawnPoints entry on base1'})`);
    }
    return world;
}

function emptyWorld(maxHeight) {
    const cols = MARGIN + FLOOR_ORDER.length * SLOT;
    const rows = MARGIN + maxHeight + MARGIN;
    return {
        cols, rows,
        tiles: Array.from({ length: rows }, () => new Array(cols).fill(TILE.VOID)),
        floors: [], rooms: null, stairs: [], chests: [], agents: [], obstacles: [], plates: [], puzzleAreas: [],
        dreamerRooms: [], flaps: [],
        boulders: [], holes: [], chasms: [], signs: [], decor: [], pads: [], spawns: {}, floorItems: [],
    };
}

function checkRows({ id, rows }) {
    const width = rows[0].length;
    rows.forEach((line, row) => {
        if (line.length !== width) throw new Error(`Floor ${id} row ${row}: length ${line.length}, expected ${width}`);
        [...line].forEach((mark, col) => {
            if (!KNOWN.has(mark)) throw new Error(`Floor ${id} row ${row} col ${col}: unknown character '${mark}'`);
        });
    });
}

function checkCounts(spec) {
    const marksFor = {};
    for (const [mark, list] of Object.entries(LIST_FOR)) (marksFor[list] ??= []).push(mark);
    const text = spec.rows.join('');
    for (const [list, marks] of Object.entries(marksFor)) {
        const found = [...text].filter(c => marks.includes(c)).length;
        const wanted = (spec[list] ?? []).length;
        if (found !== wanted) {
            throw new Error(`Floor ${spec.id}: ${found} ${marks.map(m => `'${m}'`).join(' or ')} markers but ${wanted} ${list}`);
        }
    }
}

// Hands out list entries in reading order, one per marker. Plan-only keys are dropped from object entries.
function listReader(spec) {
    const used = {};
    return (list) => {
        const i = used[list] ?? 0;
        used[list] = i + 1;
        return planless(spec[list][i]);
    };
}

function planless(entry) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return entry;
    return Object.fromEntries(Object.entries(entry).filter(([key]) => !PLAN_KEY.test(key)));
}

// A signal name a list entry must give (levers, plates, seals...). `where` names the marker in the error.
function signalName(value, where, field) {
    if (typeof value !== 'string' || !value) throw new Error(`${where}: needs a '${field}' (a signal name)`);
    return value;
}

function nameList(value, where, field) {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.some(n => typeof n !== 'string' || !n)) throw new Error(`${where}: ${field} must be a list of signal names`);
    return [...value];
}

function placeFloor(world, spec, slot) {
    const { id, rows } = spec;
    checkRows(spec);
    checkCounts(spec);
    const width = rows[0].length;
    if (width > SLOT) throw new Error(`Floor ${id} is ${width} columns wide; the limit is ${SLOT}`);
    const ox = MARGIN + slot * SLOT;
    const oy = MARGIN;
    world.floors.push({ id, name: spec.name, label: spec.label, x: ox, y: oy, width, height: rows.length });
    const next = listReader(spec);
    rows.forEach((line, row) => [...line].forEach((mark, col) => {
        const p = { x: ox + col, y: oy + row, floor: id };
        world.tiles[p.y][p.x] = tileFor(mark);
        placeMark(world, mark, p, `${id} (${col},${row})`, next);
    }));
    for (const [name, { x, y, facing }] of Object.entries(spec.spawnPoints ?? {})) {
        const p = { x: ox + x, y: oy + y, floor: id };
        if (x < 0 || y < 0 || x >= width || y >= rows.length) throw new Error(`Floor ${id}: spawn ${name} is off the floor`);
        if (world.tiles[p.y][p.x] !== TILE.FLOOR) throw new Error(`Floor ${id}: spawn ${name} at (${x},${y}) is not floor`);
        placeSpawn(world, name, p, `${id} spawnPoints.${name}`, facing);
    }
    for (const pad of spec.pads ?? []) world.pads.push({ x: ox + pad.x, y: oy + pad.y, floor: id });
    placePuzzleAreas(world, spec, ox, oy);
    for (const [i, entry] of (spec.items ?? []).entries()) placeFloorItem(world, id, entry, ox, oy, `${id} items[${i}]`);
}

// A puzzle area is a floor-local, inclusive rectangle of boulder tiles. Boulders in it roll back home when the
// area is out of view (map/mapPuzzleReset.js). World entries use world tile coords.
function placePuzzleAreas(world, spec, ox, oy) {
    const { id } = spec;
    if (spec.resets !== undefined) throw new Error(`Floor ${id}: rename resets to puzzleAreas`);
    const width = spec.rows[0].length;
    const height = spec.rows.length;
    for (const [i, a] of (spec.puzzleAreas ?? []).entries()) {
        const where = `Floor ${id} puzzleAreas[${i}]`;
        if (![a?.x0, a?.y0, a?.x1, a?.y1].every(Number.isInteger)) throw new Error(`${where}: needs integer x0, y0, x1, y1`);
        if (a.x0 > a.x1 || a.y0 > a.y1) throw new Error(`${where}: the rectangle is empty`);
        if (a.x0 < 0 || a.y0 < 0 || a.x1 >= width || a.y1 >= height) throw new Error(`${where}: the rectangle is not inside the floor`);
        // What it puts back when out of view (default: boulders), and the signal that stops it while on (map/mapPuzzleReset.js).
        const resets = a.resets ?? ['boulders'];
        if (!Array.isArray(resets) || resets.some(r => !RESET_KINDS.includes(r))) throw new Error(`${where}: resets must be a list of ${RESET_KINDS.join(', ')}`);
        const solvedBy = a.solvedBy === undefined ? undefined : signalName(a.solvedBy, where, 'solvedBy');
        world.puzzleAreas.push({ floor: id, x0: ox + a.x0, y0: oy + a.y0, x1: ox + a.x1, y1: oy + a.y1, resets: [...resets], solvedBy });
    }
    // A dreamer room: floor-local rectangle where only `who`'s own verbs work: `who` played, or lent while following
    // (map/mapParty.js hasAbilityOf). Every other dreamer's verb does nothing there.
    for (const [i, room] of (spec.dreamerRooms ?? []).entries()) {
        const where = `Floor ${id} dreamerRooms[${i}]`;
        const [x0, y0, x1, y1] = worldRect(world, id, [room?.x0, room?.y0, room?.x1, room?.y1], where);
        world.dreamerRooms.push({ floor: id, who: signalName(room.who, where, 'who'), x0, y0, x1, y1 });
    }
}

// Floor items are cards lying on open floor (map/mapFloorItems.js). They don't block movement. `items` is in
// floor-local tile coords; the world gets world tile coords and an id `place:<floor>:<x>:<y>`.
function placeFloorItem(world, floor, entry, ox, oy, where) {
    const { x, y, item, restrictedTo } = entry;
    const width = world.floors.find(f => f.id === floor).width;
    const height = world.floors.find(f => f.id === floor).height;
    if (typeof item !== 'string' || !item) throw new Error(`Floor ${where}: no item id`);
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= width || y >= height) {
        throw new Error(`Floor ${where}: (${x},${y}) is off the floor`);
    }
    const wx = ox + x;
    const wy = oy + y;
    if (world.tiles[wy][wx] !== TILE.FLOOR) throw new Error(`Floor ${where}: (${x},${y}) is not floor`);
    if (restrictedTo !== undefined && (!Array.isArray(restrictedTo) || !restrictedTo.length)) {
        throw new Error(`Floor ${where}: restrictedTo must be a non-empty list`);
    }
    world.floorItems.push({
        id: `place:${floor}:${wx}:${wy}`, floor, x: wx, y: wy, item, ...(restrictedTo ? { restrictedTo: [...restrictedTo] } : {}),
    });
}

function tileFor(mark) {
    if (mark === '#' || mark === '*' || mark === 'D' || mark === 'f') return TILE.WALL;
    if (mark === '~' || mark === 'y') return TILE.VOID; // a frame is open sky until its lever raises it
    return TILE.FLOOR;
}

function placeMark(world, mark, p, where, next) {
    if (/^[1-8]$/.test(mark)) return placeSpawn(world, SPAWN_NAMES[mark], p, where, 'down');
    switch (mark) {
        case '*': return world.decor.push({ ...p, type: 'lamp' });
        case '=': return world.decor.push({ ...p, type: 'carpet' });
        case 'p': return placeSpawn(world, 'pet', p, where);
        case 'o': return world.chasms.push({ ...p, filled: false, kind: 'gap' });
        case 'O': return world.chasms.push({ ...p, filled: false, kind: 'deep' });
        case 'x': return world.chasms.push({ ...p, filled: false, kind: 'fragile', brokenBy: signalName(next('fragileGaps').brokenBy, `${where} fragileGaps`, 'brokenBy') });
        case 'y': return world.chasms.push({ ...p, filled: false, kind: 'frame', raisedBy: signalName(next('frames').raisedBy, `${where} frames`, 'raisedBy') });
        case 'B': return world.boulders.push({ ...p, home: { x: p.x, y: p.y } });
        case 'H': return world.holes.push({ ...p, filled: false });
        case 'Z': throw new Error(`Floor ${where}: the Z reset stone is retired; use puzzleAreas`);
        case 'R': return obstacle(world, p, 'rubble', {});
        case '|': return obstacle(world, p, 'bars', {});
        case 'r': return obstacle(world, p, 'rock', { signal: signalName(next('rockPlates').signal, `${where} rockPlates`, 'signal') });
        case 'f': return world.flaps.push({ ...p });
        case 'D': return undefined; // a solid wall drawn as a door (tileFor); the doors list is not used
        case 'K': return obstacle(world, p, 'seal', sealData(next('seals'), where));
        case 'L': return obstacle(world, p, 'lever', leverData(next('levers'), p, world, where));
        case 'G': return obstacle(world, p, 'gate', gateData(next('gates'), where));
        case 'P': return world.plates.push({ ...p, ...plateData(next('plates'), where) });
        case 'C': return world.chests.push({ ...next('chests'), ...p, opened: false });
        case 'E': return world.agents.push(agentAt(p, next('guards')));
        case 'S': return world.signs.push({ ...p, text: next('signs') });
        case '^':
        case 'v': return world.stairs.push({
            ...next('stairs'), ...p, dir: mark === '^' ? 'up' : 'down', link: -1, arrive: null,
        });
        default: return undefined; // floor, wall and void have no object
    }
}

// A mind seal is a logic puzzle anyone can solve; `puzzleType` (default 'mixed', the Chaos Lock) sets which.
// `only` names the one character who may open it. `byHand` and `auto` are extra signal names latched when the
// puzzle is solved by hand or by the amulet's auto-solve button (map/mapSeals.js).
function sealData(seal, where) {
    if (seal.only !== undefined && typeof seal.only !== 'string') throw new Error(`${where}: seal only must be a character id`);
    const optional = (value, field) => (value === undefined ? undefined : signalName(value, `${where} seals`, field));
    return {
        signal: seal.signal,
        puzzleType: seal.puzzleType ?? 'mixed',
        only: seal.only,
        byHand: optional(seal.byHand, 'byHand'),
        auto: optional(seal.auto, 'auto'),
    };
}

// A lever: `oneWay` only turns on; `opensFixedBars` (floor-local rectangle) removes the bars in it when it turns on.
function leverData(entry, p, world, where) {
    const data = { signal: signalName(entry.signal, `${where} levers`, 'signal'), oneWay: !!entry.oneWay };
    if (entry.opensFixedBars !== undefined) data.opensFixedBars = worldRect(world, p.floor, entry.opensFixedBars, `${where} opensFixedBars`);
    return data;
}

// A floor-local inclusive rectangle [x0,y0,x1,y1] as world tile coords.
function worldRect(world, floorId, rect, where) {
    const floor = world.floors.find(f => f.id === floorId);
    if (!Array.isArray(rect) || rect.length !== 4 || !rect.every(Number.isInteger)) throw new Error(`${where}: needs [x0,y0,x1,y1]`);
    const [x0, y0, x1, y1] = rect;
    if (x0 > x1 || y0 > y1) throw new Error(`${where}: the rectangle is empty`);
    if (x0 < 0 || y0 < 0 || x1 >= floor.width || y1 >= floor.height) throw new Error(`${where}: the rectangle is not inside the floor`);
    return [floor.x + x0, floor.y + y0, floor.x + x1, floor.y + y1];
}

// A gate waits for `opens` (all on), `closes` (all off), or any `alsoOpens` (map/mapObstacleRules.js). `solid` blocks
// sight while shut; `shutter` is a window (see-through while open, never walkable). Neither: bars.
function gateData(entry, where) {
    if (!Array.isArray(entry?.opens)) throw new Error(`${where}: a gate needs opens (a list of signal names; may be empty)`);
    const opens = nameList(entry.opens, `${where} gates`, 'opens');
    const closes = nameList(entry.closes, `${where} gates`, 'closes');
    const alsoOpens = nameList(entry.alsoOpens, `${where} gates`, 'alsoOpens');
    if (!opens.length && !closes.length && !alsoOpens.length) throw new Error(`${where}: a gate has nothing to wait for`);
    if (entry.solid && entry.shutter) throw new Error(`${where}: a gate is solid or a shutter, not both`);
    return { opens, closes, alsoOpens, solid: !!entry.solid, shutter: !!entry.shutter };
}

// A plate: `timed` is seconds its signal stays on after it is let go; `latch` is a lever signal it turns on while held;
// `only` is the one character who holds it; `boulder` (only a boulder holds it) and `petOnly` say what holds it.
function plateData(plate, where) {
    const data = {
        signal: signalName(plate.signal, `${where} plates`, 'signal'),
        boulder: !!plate.boulder,
        only: plate.only,
        petOnly: !!plate.petOnly,
    };
    if (plate.only !== undefined && typeof plate.only !== 'string') throw new Error(`${where}: plate only must be a character id`);
    if (plate.timed !== undefined) {
        if (typeof plate.timed !== 'number' || !(plate.timed > 0)) throw new Error(`${where}: timed must be a number of seconds above 0`);
        data.timed = plate.timed;
    }
    if (plate.latch !== undefined) data.latch = signalName(plate.latch, `${where} plates`, 'latch');
    return data;
}

function obstacle(world, p, type, fields) {
    return world.obstacles.push({ ...p, type, broken: false, ...fields });
}

function agentAt(p, guard) {
    const patrolPath = [[p.x, p.y], ...(guard.patrol ?? []).map(([dx, dy]) => [p.x + dx, p.y + dy])];
    return {
        ...p, type: guard.type, squad: guard.squad ?? [], squadHp: guard.squadHp ?? 1,
        // A solo guard fights alone: no followers join (Jack Noir; battleSquad.js pickBattleAllies is not asked)
        solo: guard.solo ?? false,
        // onlyFor: the characters this guard spots and fights (others walk past it). drops: the item it drops when beaten.
        ...(guard.onlyFor ? { onlyFor: [...guard.onlyFor] } : {}),
        drops: guard.drops ?? null,
        // The guard's own HP fraction. Defaults to squadHp, which is how guards with a squad always scaled before.
        leaderHp: guard.leaderHp ?? guard.squadHp ?? 1,
        direction: guard.dir, detectionRange: guard.range, patrolPath,
        patrolIndex: 0, patrolReverse: false, patrolMode: guard.mode ?? 'pingpong',
        speed: 1, animationFrame: 0, animationTimer: 0,
    };
}

const FACINGS = ['up', 'down', 'left', 'right'];

// A spawn is a tile plus the way its character faces when a new game starts (NPCs idle that way).
function placeSpawn(world, name, p, where, facing = 'down') {
    const home = name === 'pet' ? 'base2' : 'base1';
    if (p.floor !== home) throw new Error(`Floor ${where}: spawn ${name} must be on ${home}`);
    if (world.spawns[name]) throw new Error(`Floor ${where}: spawn ${name} is placed twice`);
    if (!FACINGS.includes(facing)) throw new Error(`Floor ${where}: spawn ${name} has facing '${facing}' (expected ${FACINGS.join(', ')})`);
    world.spawns[name] = { x: p.x, y: p.y, facing };
}

function solidKeys(world) {
    const solid = [...world.chests, ...world.signs, ...world.boulders, ...world.obstacles,
        ...world.chasms, ...world.stairs];
    return new Set(solid.map(o => `${o.x},${o.y}`));
}

// Pairs every stair with its partner on the floor it leads to, and finds where you land.
function linkStairs(world) {
    const { stairs } = world;
    const floorIds = new Set(world.floors.map(f => f.id));
    const pairs = new Set();
    for (const s of stairs) {
        if (s.to === s.floor) throw new Error(`Floor ${s.floor}: stair leads back to its own floor`);
        if (!floorIds.has(s.to)) throw new Error(`Floor ${s.floor}: stair goes to unknown floor '${s.to}'`);
        const pair = `${s.floor}>${s.to}`;
        if (pairs.has(pair)) throw new Error(`Floor ${s.floor}: more than one stair to ${s.to}`);
        pairs.add(pair);
    }
    const solid = solidKeys(world);
    for (const s of stairs) {
        const link = stairs.findIndex(t => t.floor === s.to && t.to === s.floor);
        if (link < 0) throw new Error(`Floor ${s.floor}: stair to ${s.to} has no partner (${s.to} needs a stair back to ${s.floor})`);
        s.link = link;
        s.arrive = landingFor(world, s, solid);
    }
}

function landingFor(world, s, solid) {
    for (const [dx, dy] of BESIDE) {
        const x = s.x + dx;
        const y = s.y + dy;
        if (world.tiles[y]?.[x] === TILE.FLOOR && !solid.has(`${x},${y}`)) return { x, y };
    }
    throw new Error(`Floor ${s.floor}: stair to ${s.to} has no free floor tile beside it to land on`);
}

// Where each character (and the lost pet) starts, in pixels, from the real floors.
// SPAWN_FACING is the direction each one starts facing (the pet has none, so it uses 'down').
const real = buildMap();
export const SPAWNS = Object.fromEntries(
    Object.entries(real.spawns).map(([name, { x, y }]) => [name, { x: x * PX, y: y * PX }]),
);
export const SPAWN_FACING = Object.fromEntries(
    Object.entries(real.spawns).map(([name, { facing }]) => [name, facing]),
);
