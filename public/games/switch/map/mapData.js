// The Derse towers map. Each floor is an ASCII grid plus lists of data for the markers in it
// (chests, guards, stairs, signals...). buildMap() turns the floors into one world of tiles and
// objects. Format and output shape: docs/game-switch-map-towers.md.
// After editing a floor, run `node map/checkMap.mjs` from public/games/switch.
// Row numbers in error messages are 0-based.
import { FLOORS as BASE_FLOORS } from './floors/base.js';
import { FLOORS as WEST_FLOORS } from './floors/west.js';
import { FLOORS as EAST_FLOORS } from './floors/east.js';

export const TILE = { FLOOR: 0, WALL: 1, VOID: 2 };
export const MAP_VERSION = 6;
export const FLOOR_ORDER = ['base1', 'base2', 'west3', 'west4', 'west5', 'east3', 'east4', 'skia'];

const SLOT = 100;   // columns given to each floor
const MARGIN = 8;   // space around the world and each floor
const PX = 32;     // pixels per tile

const SPAWN_NAMES = { 1: 'opal', 2: 'austine', 3: 'alexis', 4: 'tyson', 5: 'chloe', 6: 'isabela', 7: 'nicholas', 8: 'victor' };
// The list on a floor that supplies each marker's data, in reading order.
const LIST_FOR = { S: 'signs', C: 'chests', E: 'guards', '^': 'stairs', v: 'stairs', P: 'plates', L: 'levers', T: 'targets', K: 'seals', G: 'gates', Z: 'resets' };
const KNOWN = new Set('.#~*=oBRVXKTLPGCES^vpHZ12345678');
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
        floors: [], rooms: null, stairs: [], chests: [], agents: [], obstacles: [], plates: [],
        boulders: [], holes: [], chasms: [], miasma: [], signs: [], decor: [], pads: [], spawns: {},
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

// Hands out list entries in reading order, one per marker.
function listReader(spec) {
    const used = {};
    return (list) => {
        const i = used[list] ?? 0;
        used[list] = i + 1;
        return spec[list][i];
    };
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
}

function tileFor(mark) {
    if (mark === '#' || mark === '*') return TILE.WALL;
    if (mark === '~') return TILE.VOID;
    return TILE.FLOOR;
}

function placeMark(world, mark, p, where, next) {
    if (/^[1-8]$/.test(mark)) return placeSpawn(world, SPAWN_NAMES[mark], p, where, 'down');
    switch (mark) {
        case '*': return world.decor.push({ ...p, type: 'lamp' });
        case '=': return world.decor.push({ ...p, type: 'carpet' });
        case 'p': return placeSpawn(world, 'pet', p, where);
        case 'o': return world.chasms.push({ ...p, filled: false });
        case 'B': return world.boulders.push({ ...p, home: { x: p.x, y: p.y } });
        case 'H': return world.holes.push({ ...p, filled: false });
        case 'Z': return obstacle(world, p, 'reset', { area: resetArea(world, p, next('resets'), where) });
        case 'X': return world.miasma.push(p);
        case 'R': return obstacle(world, p, 'rubble', {});
        case 'V': return obstacle(world, p, 'growth', {});
        case 'K': return obstacle(world, p, 'seal', { signal: next('seals').signal });
        case 'T': return obstacle(world, p, 'target', { signal: next('targets').signal });
        case 'L': return obstacle(world, p, 'lever', { signal: next('levers').signal });
        case 'G': return obstacle(world, p, 'gate', { opens: next('gates').opens });
        case 'P': {
            const plate = next('plates');
            return world.plates.push({ ...p, signal: plate.signal, boulder: !!plate.boulder });
        }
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

// A reset stone restores the boulders and holes inside its rectangle. The rectangle is floor-local and
// inclusive in the spec; it is stored in world tiles and must contain the stone.
function resetArea(world, p, rect, where) {
    if (!rect) throw new Error(`Floor ${where}: reset stone has no matching resets entry`);
    const f = world.floors.find(floor => floor.id === p.floor);
    const area = { x0: f.x + rect.x0, y0: f.y + rect.y0, x1: f.x + rect.x1, y1: f.y + rect.y1 };
    if (rect.x0 > rect.x1 || rect.y0 > rect.y1) throw new Error(`Floor ${where}: resets rectangle is empty`);
    if (p.x < area.x0 || p.x > area.x1 || p.y < area.y0 || p.y > area.y1) throw new Error(`Floor ${where}: reset stone is outside its resets rectangle`);
    return area;
}

function obstacle(world, p, type, fields) {
    return world.obstacles.push({ ...p, type, broken: false, ...fields });
}

function agentAt(p, guard) {
    const patrolPath = [[p.x, p.y], ...(guard.patrol ?? []).map(([dx, dy]) => [p.x + dx, p.y + dy])];
    return {
        ...p, type: guard.type, direction: guard.dir, detectionRange: guard.range, patrolPath,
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
        ...world.chasms, ...world.miasma, ...world.stairs];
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
