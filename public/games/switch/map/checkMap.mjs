// Verifies the Derse towers map is completable. Run from public/games/switch: node map/checkMap.mjs
// Flood-fills the world with signals and boulder pushing, then checks the design assertions.
import { buildMap, FLOOR_ORDER, SPAWNS, TILE } from './mapData.js';

const CHARACTERS = ['opal', 'austine', 'alexis', 'tyson', 'chloe', 'isabela', 'nicholas', 'victor'];
const REQUIRED_ITEMS = ['puzzlePiece', 'lost_pet', 'shieldOfValor', 'heroicSword', 'necessary_item', 'healingTool',
    'zillian_zillium', 'guidebook', 'opalMap', 'austineMap', 'queen_map', 'finalWeapon'];
const BOSSES = ['hb', 'cd', 'ss', 'dd'];
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const TELEPORT_RANGE_SQ = 25; // 5 tiles
const SEARCH_CAP = 300000;
const NEEDS = { chasm: 'isabela', miasma: 'tyson', rubble: 'alexis', growth: 'chloe', seal: 'austine', boulder: 'opal' };
const SIGHT_BLOCKERS = new Set(['rubble', 'growth', 'seal', 'lever', 'target', 'chest', 'sign', 'boulder']);
const PUSH_BLOCKERS = new Set(['rubble', 'growth', 'seal', 'lever', 'target', 'chest', 'sign', 'gate', 'chasm', 'miasma']);
const SOURCE_KINDS = new Set(['plate', 'lever', 'target', 'seal']);
const SOLID_KINDS = new Set(['chest', 'sign', 'lever', 'target']);
const ADJACENT_KINDS = new Set(['chest', 'sign', 'lever']); // reached by standing beside them
const NO_BASE1 = new Set(['chest', 'plate', 'lever', 'target', 'seal', 'gate', 'rubble', 'growth', 'chasm', 'miasma']);

let failures = 0;
const fail = (message) => { failures++; console.log(`FAIL: ${message}`); };
const warn = (message) => console.log(`WARN: ${message}`);

// ---------- indexing ----------

const idx = (m, x, y) => (x >= 0 && y >= 0 && x < m.cols && y < m.rows ? y * m.cols + x : -1);
const xyOf = (m, i) => [i % m.cols, Math.floor(i / m.cols)];
const near = (m, i, dx, dy) => { const [x, y] = xyOf(m, i); return idx(m, x + dx, y + dy); };
const neighbours = (m, i) => DIRS.map(([dx, dy]) => near(m, i, dx, dy)).filter(j => j >= 0);
const kindAt = (m, i) => m.at.get(i)?.kind;
const gateOpen = (gate, on) => gate.opens.every(s => on.has(s));

function placeOf(m, i) {
    const [x, y] = xyOf(m, i);
    const fi = m.floorOf[i];
    if (fi < 0) return `void (${x},${y})`;
    const f = m.world.floors[fi];
    return `${f.id} (${x - f.x},${y - f.y})`;
}

function allObjects(world) {
    const list = [];
    const add = (kind, objs) => objs.forEach(obj => list.push({ kind, obj }));
    add('chest', world.chests);
    add('sign', world.signs);
    add('boulder', world.boulders);
    add('plate', world.plates);
    add('chasm', world.chasms);
    add('miasma', world.miasma);
    add('stair', world.stairs);
    world.obstacles.forEach(obj => list.push({ kind: obj.type, obj }));
    return list;
}

function indexWorld(world) {
    const { cols, rows } = world;
    const m = {
        world, cols, rows, n: cols * rows,
        tile: new Uint8Array(cols * rows),
        floorOf: new Int16Array(cols * rows).fill(-1),
        at: new Map(), // tile index -> { kind, obj } for everything standing on a tile
        sources: [],   // plates, levers, targets and seals: each sets a signal
        teleMemo: new Map(),
        pushMemo: new Map(),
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
    if (kind === 'plate' || kind === 'stair') return true;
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
function between(x0, y0, x1, y1) {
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

// Gates on a sight line, or null when something static blocks the line.
function lineGates(m, x0, y0, x1, y1) {
    const gates = [];
    for (const [x, y] of between(x0, y0, x1, y1)) {
        const k = idx(m, x, y);
        if (m.tile[k] === TILE.WALL) return null;
        const kind = kindAt(m, k);
        if (kind === 'gate') gates.push(k);
        else if (SIGHT_BLOCKERS.has(kind)) return null;
    }
    return gates;
}

function computeTeleportLinks(m, i) {
    const [x0, y0] = xyOf(m, i);
    const links = [];
    for (let dy = -5; dy <= 5; dy++) {
        for (let dx = -5; dx <= 5; dx++) {
            const j = idx(m, x0 + dx, y0 + dy);
            if (j < 0 || (dx === 0 && dy === 0) || dx * dx + dy * dy > TELEPORT_RANGE_SQ) continue;
            if (m.floorOf[j] !== m.floorOf[i] || m.tile[j] !== TILE.FLOOR) continue;
            const gates = lineGates(m, x0, y0, x0 + dx, y0 + dy);
            if (gates) links.push({ j, gates });
        }
    }
    return links;
}

function teleportLinks(m, i) {
    if (!m.teleMemo.has(i)) m.teleMemo.set(i, computeTeleportLinks(m, i));
    return m.teleMemo.get(i);
}

// Tiles that are walkable: a sight-blocked tile can't be entered, but a stair is walkable and warps.
function fill(m, chars, on) {
    const seen = new Uint8Array(m.n);
    const queue = [];
    const mark = (i) => {
        if (seen[i]) return;
        seen[i] = 1;
        queue.push(i);
        const entry = m.at.get(i);
        if (entry?.kind === 'stair') {
            const partner = m.world.stairs[entry.obj.link];
            mark(idx(m, partner.x, partner.y));
            mark(idx(m, partner.arrive.x, partner.arrive.y));
        }
    };
    const enter = (i) => { if (i >= 0 && !seen[i] && canEnter(m, i, chars, on)) mark(i); };
    mark(m.start);
    while (queue.length) {
        const i = queue.pop();
        neighbours(m, i).forEach(enter);
        if (chars.has('opal') && !m.world.floors[m.floorOf[i]].warded) {
            for (const { j, gates } of teleportLinks(m, i)) {
                if (gates.every(g => gateOpen(m.at.get(g).obj, on))) enter(j);
            }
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
            return chars.has('austine') && [s.i, ...neighbours(m, s.i)].some(j => seen[j]);
        default:
            return false;
    }
}

// Flood fill, re-run whenever a new signal turns on (signals only ever turn on, so this ends).
function reach(m, chars, party) {
    const on = new Set();
    for (;;) {
        const seen = fill(m, chars, on);
        const fresh = m.sources.filter(s => !on.has(s.signal) && sourceOn(m, s, seen, chars, party, on));
        if (fresh.length === 0) return seen;
        for (const s of fresh) on.add(s.signal);
    }
}

// ---------- boulder pushing ----------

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

function pushable(m, i) {
    if (!m.pushMemo.has(i)) m.pushMemo.set(i, boulderCanReach(m, i));
    return m.pushMemo.get(i);
}

// ---------- design assertions ----------

const isReached = (m, seen, kind, i) => !!seen[i] || (ADJACENT_KINDS.has(kind) && neighbours(m, i).some(j => seen[j]));
const at = (m, obj) => idx(m, obj.x, obj.y);

function describe(m, kind, obj) {
    const where = placeOf(m, at(m, obj));
    switch (kind) {
        case 'chest': return `chest ${obj.item} on ${where}`;
        case 'stair': return `stairs to ${obj.to} on ${where}`;
        case 'plate': return `plate ${obj.signal} on ${where}`;
        default: return `${kind} on ${where}`;
    }
}

function checkCompletable(m) {
    const { world } = m;
    const all = reach(m, new Set(CHARACTERS), true);
    for (const { kind, obj } of allObjects(world)) {
        if (['chest', 'sign', 'lever', 'stair', 'plate'].includes(kind) && !isReached(m, all, kind, at(m, obj))) {
            fail(`${describe(m, kind, obj)} is unreachable`);
        }
    }
    for (const a of world.agents) {
        if (!all[at(m, a)]) fail(`guard ${a.type} on ${placeOf(m, at(m, a))} is unreachable`);
    }
    for (let i = 0; i < m.n; i++) {
        if (m.tile[i] === TILE.FLOOR && !all[i] && !SOLID_KINDS.has(kindAt(m, i))) {
            fail(`floor ${placeOf(m, i)} is cut off`);
        }
    }
}

function checkRequirements(m) {
    for (const { kind, obj } of allObjects(m.world)) {
        if (kind !== 'chest' && kind !== 'stair') continue;
        const i = at(m, obj);
        const label = describe(m, kind, obj);
        const reachedBy = (seen) => isReached(m, seen, kind, i);
        for (const who of obj.needs ?? []) {
            if (reachedBy(reach(m, new Set(CHARACTERS.filter(c => c !== who)), true))) {
                fail(`${label} is reachable without ${who}`);
            }
        }
        if (obj.party && reachedBy(reach(m, new Set(CHARACTERS), false))) {
            fail(`${label} is reachable without a party`);
        }
    }
}

function checkOpalAlone(m) {
    const { world } = m;
    const seen = reach(m, new Set(['opal']), false);
    const pet = world.chests.find(c => c.item === 'lost_pet');
    const hb = world.agents.find(a => a.type === 'hb');
    if (!pet || !isReached(m, seen, 'chest', at(m, pet))) fail('lost_pet is not reachable by Opal alone');
    if (!hb || !seen[at(m, hb)]) fail('hb is not reachable by Opal alone');
    for (const to of ['west3', 'east3']) {
        const stair = world.stairs.find(s => s.floor === 'base2' && s.to === to);
        if (!stair || !seen[at(m, stair)]) fail(`base2 stairs to ${to} are not reachable by Opal alone`);
    }
}

function legTiles(ax, ay, bx, by) {
    const dx = Math.sign(bx - ax);
    const dy = Math.sign(by - ay);
    const tiles = [];
    for (let x = ax, y = ay; ; x += dx, y += dy) {
        tiles.push([x, y]);
        if (x === bx && y === by) return tiles;
    }
}

function checkPatrols(m) {
    for (const a of m.world.agents) {
        const fi = m.floorOf[at(m, a)];
        const place = placeOf(m, at(m, a));
        for (let k = 0; k + 1 < a.patrolPath.length; k++) {
            const [ax, ay] = a.patrolPath[k];
            const [bx, by] = a.patrolPath[k + 1];
            if (ax !== bx && ay !== by) {
                fail(`patrol of ${a.type} on ${place} is not a straight line`);
                continue;
            }
            const bad = legTiles(ax, ay, bx, by).find(([x, y]) => {
                const i = idx(m, x, y);
                const kind = kindAt(m, i);
                return m.tile[i] !== TILE.FLOOR || m.floorOf[i] !== fi || (kind !== undefined && kind !== 'plate');
            });
            if (bad) fail(`patrol of ${a.type} on ${place} leaves open floor at ${placeOf(m, idx(m, ...bad))}`);
        }
    }
}

function checkSignals(m) {
    const { world } = m;
    const sourced = new Set(m.sources.map(s => s.signal));
    const opened = new Set();
    for (const gate of world.obstacles.filter(o => o.type === 'gate')) {
        for (const signal of gate.opens) {
            opened.add(signal);
            if (!sourced.has(signal)) fail(`gate on ${placeOf(m, at(m, gate))} waits for '${signal}', which nothing sets`);
        }
    }
    for (const s of m.sources) {
        if (!opened.has(s.signal)) warn(`${s.kind} on ${placeOf(m, s.i)} sets '${s.signal}', which opens no gate`);
    }
    for (const plate of m.sources.filter(s => s.kind === 'plate' && s.obj.boulder)) {
        if (!pushable(m, plate.i)) {
            fail(`plate ${plate.signal} on ${placeOf(m, plate.i)} needs a boulder push, but no boulder on that floor can reach it`);
        }
    }
}

function checkSpawns(m) {
    const { world } = m;
    for (const [name, p] of Object.entries(world.spawns)) {
        const i = at(m, p);
        if (m.tile[i] !== TILE.FLOOR || m.at.has(i)) fail(`spawn ${name} is not on an empty floor tile`);
        const px = SPAWNS[name];
        if (!px || px.x !== p.x * 32 || px.y !== p.y * 32) fail(`SPAWNS.${name} does not match the map`);
    }
    for (const { kind, obj } of allObjects(world)) {
        if (obj.floor === 'base1' && NO_BASE1.has(kind)) fail(`base1 has a ${kind} on ${placeOf(m, at(m, obj))}`);
    }
    for (const a of world.agents) {
        if (a.floor === 'base1') fail(`base1 has a guard (${a.type}) on ${placeOf(m, at(m, a))}`);
    }
}

function checkItems(world) {
    const exactlyOne = (n, what) => { if (n !== 1) fail(`${what} appears ${n} times (expected exactly 1)`); };
    for (const item of REQUIRED_ITEMS) exactlyOne(world.chests.filter(c => c.item === item).length, `item ${item}`);
    for (const boss of BOSSES) exactlyOne(world.agents.filter(a => a.type === boss).length, `boss ${boss}`);
}

// ---------- main ----------

function main() {
    let world;
    try {
        world = buildMap();
    } catch (err) {
        fail(err.message);
        return;
    }
    for (const id of FLOOR_ORDER) {
        if (!world.floors.some(f => f.id === id)) fail(`floor ${id} is missing`);
    }
    const m = indexWorld(world);
    checkCompletable(m);
    checkRequirements(m);
    checkOpalAlone(m);
    checkPatrols(m);
    checkSignals(m);
    checkSpawns(m);
    checkItems(world);
    if (failures === 0) {
        console.log(`OK: ${world.floors.length} floors, ${world.chests.length} chests, ${world.agents.length} guards, ${world.stairs.length / 2} stair pairs`);
    }
}

main();
if (failures > 0) {
    console.log(`${failures} problem(s)`);
    process.exitCode = 1;
}
