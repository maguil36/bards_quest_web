// Verifies the Derse towers map is completable. Run from public/games/switch: node map/checkMap.mjs
// Flood-fills the world with signals and boulder pushing, then checks the design assertions.
// Floors with holes are solved by a boulder search (analyseHoleFloor), also used by the design scratch tools.
import { pathToFileURL } from 'node:url';
import { buildMap, FLOOR_ORDER, SPAWNS, TILE } from './mapData.js';
import { WALKER_FLOOR, WALKER_ROUTES } from './mapWalkers.js';
import { CHARACTER_QUESTS } from './mapQuestData.js';

const CHARACTERS = ['opal', 'austine', 'alexis', 'tyson', 'chloe', 'isabela', 'nicholas', 'victor'];
// Quest items: each appears in exactly one chest. Every other chest item is grist.
const REQUIRED_ITEMS = ['necessary_item', 'zillian_zillium', 'guidebook', 'queen_map', 'finalWeapon', 'ability_amulet'];
const BOSSES = ['hb', 'cd', 'ss', 'dd'];
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// Opal's click reach: the 20x15 screen centred on her, in tiles (approximate: the camera clamps at floor edges).
const TELE_DX = 10;
const TELE_DY = 7;
const BLOCK_OFFSETS = [[-1, -1], [0, -1], [-1, 0], [0, 0]]; // 2x2 blocks that hold a clicked tile
const BLOCK_CELLS = [[0, 0], [1, 0], [0, 1], [1, 1]];
const BREAKER = { rubble: 'alexis', growth: 'chloe', seal: 'austine' }; // these stop blocking sight once broken
// Opal never takes a stair to or from these floors (game.js stairRefusedFor).
const SPIRE_FLOORS = new Set(['west3', 'west4', 'west5', 'east3', 'east4', 'skia']);
const BASE_FLOORS = new Set(['base1', 'base2']); // Opal's teleport only starts here
const SEARCH_CAP = 300000;
const NEEDS = { chasm: 'isabela', miasma: 'tyson', rubble: 'alexis', growth: 'chloe', seal: 'austine', boulder: 'opal' };
const SIGHT_BLOCKERS = new Set(['rubble', 'growth', 'seal', 'lever', 'target', 'chest', 'sign', 'boulder', 'reset']);
const PUSH_BLOCKERS = new Set(['rubble', 'growth', 'seal', 'lever', 'target', 'chest', 'sign', 'gate', 'chasm', 'miasma', 'reset']);
const SOURCE_KINDS = new Set(['plate', 'lever', 'target', 'seal']);
const SOLID_KINDS = new Set(['chest', 'sign', 'lever', 'target', 'reset']);
const ADJACENT_KINDS = new Set(['chest', 'sign', 'lever', 'reset']); // reached by standing beside them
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
    add('hole', world.holes);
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
        pushMemo: new Map(),
        holeResults: new Map(), // floor index -> analyseHoleFloor result (floors with holes)
        boulderRooms: [],       // analyseBoulderArea results (resets areas with boulders and no holes)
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
    if (kind === 'hole') return chars.has('opal') && !!m.holeResults.get(m.floorOf[i])?.solvable;
    if (NEEDS[kind]) return chars.has(NEEDS[kind]);
    return false; // levers, targets, chests, signs and reset stones are solid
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

// Teleport sight, as the game's clearLine: Bresenham from her tile toward the click, intermediate tiles only.
// A rubble, growth or seal the party can break is gone (not blocking) once that character is in the set.
function teleBlocks(m, k, chars, on) {
    const kind = kindAt(m, k);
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
// A gap or hole is solid until filled, boulders and miasma are never landable for Opal.
function landable(m, i, chars, on) {
    if (m.tile[i] !== TILE.FLOOR) return false;
    const entry = m.at.get(i);
    if (!entry) return true;
    const { kind, obj } = entry;
    if (kind === 'gate') return gateOpen(obj, on);
    if (kind === 'plate' || kind === 'stair') return true;
    if (kind === 'hole') return !!m.holeResults.get(m.floorOf[i])?.solvable;
    if (kind === 'boulder' || kind === 'miasma') return false;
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
function fill(m, chars, on) {
    const seen = new Uint8Array(m.n);
    const queue = [];
    const opalOnly = chars.size === 1 && chars.has('opal');
    // A stair warps its partner in. Opal never takes a spire stair; any other walker (or Opal with a party) can.
    const mark = (i, teleported = false) => {
        if (i < 0 || seen[i]) return;
        seen[i] = 1;
        queue.push(i);
        const entry = m.at.get(i);
        if (entry?.kind !== 'stair') return;
        const partner = m.world.stairs[entry.obj.link];
        const spire = SPIRE_FLOORS.has(entry.obj.floor) || SPIRE_FLOORS.has(partner.floor);
        if (spire && (teleported || opalOnly)) return;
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
            return chars.has('austine') && [s.i, ...neighbours(m, s.i)].some(j => seen[j]);
        default:
            return false;
    }
}

// Flood fill, re-run whenever a new signal turns on (signals only ever turn on, so this ends).
function reachOn(m, chars, party) {
    const on = new Set();
    for (;;) {
        const seen = fill(m, chars, on);
        const fresh = m.sources.filter(s => !on.has(s.signal) && sourceOn(m, s, seen, chars, party, on));
        if (fresh.length === 0) return { seen, on };
        for (const s of fresh) on.add(s.signal);
    }
}

const reach = (m, chars, party) => reachOn(m, chars, party).seen;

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
function pushable(m, i) {
    const fi = m.floorOf[i];
    if (m.holeResults.has(fi)) return m.holeResults.get(fi).solvable;
    if (!m.pushMemo.has(i)) m.pushMemo.set(i, boulderCanReach(m, i));
    return m.pushMemo.get(i);
}

// ---------- boulder rooms (no holes): the pushes that open a resets area ----------
// Ported from the scratch solver (solver2.mjs). Only Opal pushes, one tile per push, and she walks and
// teleports as the rest of the checker models it (TELE range, clear sight line, 2x2 landing blocks). The
// boulders inside the area are the only ones that move. Every other object is fixed, and a closed gate
// counts as a wall. State: the boulder set and Opal's region. Goal: a tile beside each chest of the area
// is in her region. Breadth-first, so the first goal reached is a shortest push sequence.
const ROOM_KINDS = new Set(['boulder', 'chest', 'sign', 'reset']); // what an analysed area may hold
const sameRect = (a, b) => a.x0 === b.x0 && a.y0 === b.y0 && a.x1 === b.x1 && a.y1 === b.y1;
const uniqueRects = (list) => list.filter((a, i) => list.findIndex(b => sameRect(a, b)) === i); // several stones may share one area
const inRect = (rect, x, y) => !rect || (x >= rect.x0 && x <= rect.x1 && y >= rect.y0 && y <= rect.y1);

export function analyseBoulderArea(m, fi, area, { teleport = true, cap = SEARCH_CAP * 2 } = {}) {
    const f = m.world.floors[fi];
    const n = m.n;
    const inside = (t) => inRect(area, t % m.cols, Math.floor(t / m.cols));
    const cells = [];
    for (let y = area.y0; y <= area.y1; y++) for (let x = area.x0; x <= area.x1; x++) cells.push(idx(m, x, y));
    for (const t of cells) {
        const kind = kindAt(m, t);
        if (kind !== undefined && !ROOM_KINDS.has(kind)) {
            return { solvable: false, reason: `area holds a ${kind} at ${placeOf(m, t)}, which the room analysis does not model` };
        }
    }
    // openS: Opal can stand here and a boulder can rest here (boulders excluded; they are the search state).
    // sightS: blocks a teleport line whatever the boulders are doing.
    const openS = new Uint8Array(n);
    const sightS = new Uint8Array(n);
    for (let t = 0; t < n; t++) {
        const kind = kindAt(m, t);
        if (m.tile[t] === TILE.WALL) { sightS[t] = 1; continue; }
        if (m.tile[t] === TILE.FLOOR && m.floorOf[t] === fi && (kind === undefined || kind === 'plate' || (kind === 'boulder' && inside(t)))) openS[t] = 1;
        if (kind === 'boulder') sightS[t] = inside(t) ? 0 : 1;
        else if (kind === 'gate' || SIGHT_BLOCKERS.has(kind)) sightS[t] = 1;
    }
    const start = m.world.stairs.find(s => s.floor === f.id && s.to === 'base1');
    if (!start) return { solvable: false, reason: `no stair from base1 onto ${f.id} to start from` };
    const p0 = idx(m, start.arrive.x, start.arrive.y);
    const chestSets = cells.filter(t => kindAt(m, t) === 'chest').map(c => neighbours(m, c).filter(t => openS[t]));
    if (chestSets.length === 0) return { solvable: false, reason: 'the area has no chest to reach' };

    // Teleport lines from each open tile: static sight is checked once; boulder-capable tiles on the line
    // are kept as `mids`, and each 2x2 block that holds the click tile (all four tiles open) as `blocks`.
    const pairs = new Map();
    if (teleport) {
        for (let s = 0; s < n; s++) {
            if (!openS[s]) continue;
            const [sx, sy] = xyOf(m, s);
            const list = [];
            for (let dy = -TELE_DY; dy <= TELE_DY; dy++) {
                for (let dx = -TELE_DX; dx <= TELE_DX; dx++) {
                    if (dx === 0 && dy === 0) continue;
                    const qx = sx + dx;
                    const qy = sy + dy;
                    const q = idx(m, qx, qy);
                    if (q < 0 || m.floorOf[q] !== fi) continue;
                    const mids = [];
                    let clear = true;
                    for (const [x, y] of between(sx, sy, qx, qy)) {
                        const k = idx(m, x, y);
                        if (k < 0 || sightS[k]) { clear = false; break; }
                        if (openS[k]) mids.push(k);
                    }
                    if (!clear) continue;
                    const blocks = BLOCK_OFFSETS
                        .map(([ox, oy]) => BLOCK_CELLS.map(([cx, cy]) => idx(m, qx + ox + cx, qy + oy + cy)))
                        .filter(tiles => tiles.every(t => t >= 0 && openS[t]));
                    if (blocks.length) list.push({ mids, blocks });
                }
            }
            pairs.set(s, list);
        }
    }

    // Opal's region from tile p with boulder set B: walking, and teleports from region tiles.
    const region = (p, B) => {
        const seen = new Uint8Array(n);
        const list = [p];
        seen[p] = 1;
        const open = (t) => t >= 0 && openS[t] && !B[t];
        for (let h = 0; h < list.length; h++) {
            const i = list[h];
            for (const j of neighbours(m, i)) {
                if (!seen[j] && open(j)) { seen[j] = 1; list.push(j); }
            }
            for (const e of pairs.get(i) ?? []) {
                if (e.mids.some(k => B[k])) continue;
                for (const tiles of e.blocks) {
                    if (tiles.some(t => B[t])) continue;
                    for (const t of tiles) if (!seen[t]) { seen[t] = 1; list.push(t); }
                }
            }
        }
        return seen;
    };
    const goalOf = (seen) => chestSets.every(set => set.some(t => seen[t]));
    const nodes = new Map();
    const queue = [];
    const addNode = (B, stand, parent, move) => {
        const seen = region(stand, B);
        const bs = [];
        for (let t = 0; t < n; t++) if (B[t]) bs.push(t);
        const key = `${bs.join(',')}|${Buffer.from(seen).toString('latin1')}`;
        if (nodes.has(key)) return;
        const depth = parent ? nodes.get(parent).depth + 1 : 0;
        nodes.set(key, { B, seen, depth, parent, move, goal: goalOf(seen) });
        queue.push(key);
    };
    const B0 = new Uint8Array(n);
    for (const t of cells) if (kindAt(m, t) === 'boulder') B0[t] = 1;
    if (!openS[p0]) return { solvable: false, reason: 'Opal\'s landing is not open' };
    addNode(B0, p0, null, null);
    const first = nodes.get(queue[0]);
    const zeroPush = first.goal;
    let goalKey = zeroPush ? queue[0] : null;
    let overflow = false;
    for (let h = 0; goalKey === null && h < queue.length; h++) {
        if (queue.length > cap) { overflow = true; break; }
        const node = nodes.get(queue[h]);
        for (let b = 0; b < n && goalKey === null; b++) {
            if (!node.B[b]) continue;
            const [bx, by] = xyOf(m, b);
            for (const [dx, dy] of DIRS) {
                const stand = idx(m, bx - dx, by - dy);
                const to = idx(m, bx + dx, by + dy);
                if (stand < 0 || to < 0 || !node.seen[stand] || !openS[to] || node.B[to]) continue;
                const B2 = Uint8Array.from(node.B);
                B2[b] = 0;
                B2[to] = 1;
                addNode(B2, stand, queue[h], { stand: local(m, fi, stand), from: local(m, fi, b), to: local(m, fi, to) });
                const last = nodes.get(queue[queue.length - 1]);
                if (last.goal) { goalKey = queue[queue.length - 1]; break; }
            }
        }
        if (goalKey !== null) break;
    }
    if (goalKey === null) {
        return { solvable: false, zeroPush, reason: overflow ? `search cap ${cap} reached` : 'no push sequence opens the chest', states: nodes.size };
    }
    const goalNode = nodes.get(goalKey);
    const moves = [];
    for (let node = goalNode; node.parent !== null; node = nodes.get(node.parent)) moves.unshift(node.move);
    return { solvable: true, zeroPush, shortest: moves.length, moves, states: nodes.size, goalSeen: goalNode.seen };
}

// A tile in floor coordinates (what the map prints), from a world index.
function local(m, fi, t) {
    const f = m.world.floors[fi];
    return [t % m.cols - f.x, Math.floor(t / m.cols) - f.y];
}

// ---------- holes: the boulder puzzle solver ----------
// Model (shared with the design scratch tools). The puzzle box is the bounding box of the floor's boulders,
// holes, gaps, gates, reset stones, boulder plates and the pet spawn. Opal's area is a connected region over
// the box's tiles plus one OUT node standing for every floor tile outside the box. Walking and teleports link
// tiles; a teleport needs a clear line both ways (walls, closed gates, boulders, signs, solid objects block;
// holes and gaps do not). A push moves a boulder one tile into a floor, plate or filled hole; into an unfilled
// hole it falls in and the hole fills. Goal: every boulder plate on the floor held at once, and the pet can
// walk out of the box (gaps passable, unfilled holes and boulders blocking).

// The box: the bounding box of the floor's boulders, holes, boulder plates, reset stones and the pet spawn,
// grown to take in any gap or gate within two tiles of that core (the door gap, the pet's gate).
function puzzleBox(m, fi, area) {
    const onFloor = (o) => m.floorOf[idx(m, o.x, o.y)] === fi && inRect(area, o.x, o.y);
    const core = [];
    for (const { kind, obj } of allObjects(m.world)) {
        if (!onFloor(obj)) continue;
        if (['boulder', 'hole', 'reset'].includes(kind) || (kind === 'plate' && obj.boulder)) core.push([obj.x, obj.y]);
    }
    const pet = m.world.spawns.pet;
    if (m.floorOf[idx(m, pet.x, pet.y)] === fi && inRect(area, pet.x, pet.y)) core.push([pet.x, pet.y]);
    const bounds = (pts) => ({
        x0: Math.min(...pts.map(p => p[0])), x1: Math.max(...pts.map(p => p[0])),
        y0: Math.min(...pts.map(p => p[1])), y1: Math.max(...pts.map(p => p[1])),
    });
    const c = bounds(core);
    const near = [];
    for (const { kind, obj } of allObjects(m.world)) {
        if (!onFloor(obj) || !(kind === 'chasm' || kind === 'gate')) continue;
        if (obj.x >= c.x0 - 2 && obj.x <= c.x1 + 2 && obj.y >= c.y0 - 2 && obj.y <= c.y1 + 2) near.push([obj.x, obj.y]);
    }
    const b = bounds([...core, ...near]);
    return { x0: b.x0, y0: b.y0, bw: b.x1 - b.x0 + 1, bh: b.y1 - b.y0 + 1 };
}

// Bit words (32 per word, up to 128 box tiles) for a list of box tile ids.
function maskWords(ids) {
    const w = [0, 0, 0, 0];
    for (const k of ids) w[k >> 5] |= 1 << (k & 31);
    return w;
}

function buildPuzzle(m, fi, area) {
    const { world } = m;
    const box = puzzleBox(m, fi, area);
    const { bw, bh } = box;
    const n = bw * bh;
    if (n > 128) throw new Error(`puzzle box of ${n} tiles is too large for the solver`);
    const gid = Array.from({ length: n }, (_, k) => idx(m, box.x0 + (k % bw), box.y0 + Math.floor(k / bw)));
    const bidOf = new Map(gid.map((t, k) => [t, k]));
    const onFloor = (t) => t >= 0 && m.floorOf[t] === fi;
    const onThisFloor = (list) => list.filter(o => onFloor(idx(m, o.x, o.y)) && inRect(area, o.x, o.y));
    const walkCode = (t) => {
        if (m.tile[t] !== TILE.FLOOR) return 0;
        switch (kindAt(m, t)) {
            case undefined: case 'plate': case 'boulder': return 1;
            case 'hole': return 2;
            case 'gate': return 3;
            case 'chasm': return 4;
            default: return 0;
        }
    };
    const sightS = (t) => {
        if (m.tile[t] === TILE.WALL) return true;
        const kind = kindAt(m, t);
        if (kind === undefined) return false;
        if (kind === 'gate' || kind === 'boulder') return !bidOf.has(t);
        return SIGHT_BLOCKERS.has(kind);
    };
    const holes = onThisFloor(world.holes);
    const holeOf = new Int16Array(n).fill(-1);
    holes.forEach((h, hid) => { holeOf[bidOf.get(idx(m, h.x, h.y))] = hid; });
    const gates = onThisFloor(world.obstacles.filter(o => o.type === 'gate'));
    const gateOf = new Int16Array(n).fill(-1);
    gates.forEach((g, gi) => { gateOf[bidOf.get(idx(m, g.x, g.y))] = gi; });
    const plates = onThisFloor(world.plates.filter(p => p.boulder))
        .map(p => ({ k: bidOf.get(idx(m, p.x, p.y)), signal: p.signal }));
    const starts = onThisFloor(world.boulders).map(b => bidOf.get(idx(m, b.x, b.y)));
    const agents = new Set(onThisFloor(world.agents).map(a => idx(m, a.x, a.y)));
    const petT = idx(m, world.spawns.pet.x, world.spawns.pet.y);
    const petK = onFloor(petT) ? bidOf.get(petT) : undefined;
    const wc = Uint8Array.from(gid, walkCode);

    const outWalk = new Uint8Array(n); // a landable box tile next to a walkable tile outside the box
    const exitOut = new Uint8Array(n); // any box tile next to a walkable tile outside the box (the pet's exit)
    for (let a = 0; a < n; a++) {
        const [ax, ay] = xyOf(m, gid[a]);
        for (const [dx, dy] of DIRS) {
            const t2 = idx(m, ax + dx, ay + dy);
            if (t2 < 0 || !onFloor(t2) || bidOf.has(t2) || walkCode(t2) !== 1) continue;
            exitOut[a] = 1;
            if (wc[a] === 1 || wc[a] === 2 || wc[a] === 3) outWalk[a] = 1;
        }
    }
    // A tile of a landing block that could be landable (its dynamic state is checked in derive).
    const landingPotential = (t) => (bidOf.has(t)
        ? wc[bidOf.get(t)] === 1 || wc[bidOf.get(t)] === 2 || wc[bidOf.get(t)] === 3
        : walkCode(t) === 1 && onFloor(t));
    // The 2x2 blocks that hold tile (qx, qy), as box ids (-1 = outside the box), when all four could be landed on.
    const blocksAt = (qx, qy) => {
        const found = [];
        for (const [ox, oy] of BLOCK_OFFSETS) {
            const tiles = BLOCK_CELLS.map(([cx, cy]) => idx(m, qx + ox + cx, qy + oy + cy));
            if (tiles.every(t => t >= 0 && onFloor(t) && landingPotential(t))) {
                found.push(tiles.map(t => (bidOf.has(t) ? bidOf.get(t) : -1)));
            }
        }
        return found;
    };
    // Box tiles on the sight line from (ax, ay) to (qx, qy), Bresenham from the origin. null when static
    // sight blockers (walls, chests, signs, levers...) or the map edge stop it.
    const lineMids = (ax, ay, qx, qy) => {
        const mids = [];
        for (const [x, y] of between(ax, ay, qx, qy)) {
            const t = idx(m, x, y);
            if (t < 0 || sightS(t)) return null;
            const k = bidOf.get(t);
            if (k !== undefined) mids.push(k);
        }
        return mids;
    };
    // A line is only needed if no other line to the same block has fewer blockers (its mids a subset).
    const prune = (lines) => {
        lines.sort((p, q) => p.length - q.length);
        const kept = [];
        for (const l of lines) if (!kept.some(k => k.every(x => l.includes(x)))) kept.push(l);
        return kept;
    };
    const groupLines = (groups, tiles, mids) => {
        const key = tiles.join(',');
        if (!groups.has(key)) groups.set(key, { tiles, lines: [] });
        groups.get(key).lines.push(mids);
    };
    const pairs = Array.from({ length: n }, () => []);
    for (let a = 0; a < n; a++) {
        if (wc[a] === 0 || wc[a] === 4) continue; // Opal can only teleport from a walkable tile
        const [ax, ay] = xyOf(m, gid[a]);
        const groups = new Map();
        for (let dy = -TELE_DY; dy <= TELE_DY; dy++) {
            for (let dx = -TELE_DX; dx <= TELE_DX; dx++) {
                if (dx === 0 && dy === 0) continue;
                const qx = ax + dx;
                const qy = ay + dy;
                const q = idx(m, qx, qy);
                if (q < 0 || !onFloor(q)) continue;
                const mids = lineMids(ax, ay, qx, qy);
                if (!mids) continue;
                for (const tiles of blocksAt(qx, qy)) groupLines(groups, tiles, mids);
            }
        }
        for (const { tiles, lines } of groups.values()) {
            for (const mids of prune(lines)) pairs[a].push({ tiles, mids, w: maskWords(mids) });
        }
    }
    // Teleports from outside the box: every walkable tile outside is in the OUT region, so any of them can be the origin.
    const outPairs = [];
    const outGroups = new Map();
    for (let y = box.y0 - 1; y <= box.y0 + bh; y++) {
        for (let x = box.x0 - 1; x <= box.x0 + bw; x++) {
            const q = idx(m, x, y);
            if (q < 0 || !onFloor(q)) continue;
            const blocks = blocksAt(x, y).filter(tiles => tiles.some(t => t >= 0));
            if (!blocks.length) continue;
            for (let dy = -TELE_DY; dy <= TELE_DY; dy++) {
                for (let dx = -TELE_DX; dx <= TELE_DX; dx++) {
                    const ox = x + dx;
                    const oy = y + dy;
                    const o = idx(m, ox, oy);
                    if (o < 0 || !onFloor(o) || bidOf.has(o) || walkCode(o) !== 1) continue;
                    const mids = lineMids(ox, oy, x, y);
                    if (!mids) continue;
                    for (const tiles of blocks) groupLines(outGroups, tiles, mids);
                }
            }
        }
    }
    for (const { tiles, lines } of outGroups.values()) {
        for (const mids of prune(lines)) outPairs.push({ tiles, mids, w: maskWords(mids) });
    }
    return { m, fi, box, bw, bh, n, gid, bidOf, wc, holes, holeOf, gates, gateOf, plates, agents, starts,
        petK, outWalk, exitOut, pairs, outPairs, walkCode };
}

// Dynamic state from the boulder set B and filled holes F (both Uint8Arrays over the box).
function derive(P, B, F) {
    const on = new Set();
    for (const p of P.plates) if (B[p.k]) on.add(p.signal);
    const gateOpen = P.gates.map(g => g.opens.every(s => on.has(s)));
    const land = new Uint8Array(P.n);
    const sightBlock = new Uint8Array(P.n);
    for (let k = 0; k < P.n; k++) {
        const c = P.wc[k];
        const gate = c === 3 && gateOpen[P.gateOf[k]];
        const open = c === 1 || (c === 2 && F[P.holeOf[k]] === 1) || gate;
        land[k] = open && !B[k] ? 1 : 0;
        sightBlock[k] = B[k] || (c === 3 && !gate) ? 1 : 0;
    }
    const sb = [0, 0, 0, 0];
    for (let k = 0; k < P.n; k++) if (sightBlock[k]) sb[k >> 5] |= 1 << (k & 31);
    return { land, sightBlock, sb, gateOpen };
}

// The region Opal can stand in, from a box tile, or from OUT when start < 0. rep is its smallest box tile, or -1 for OUT.
function component(P, D, start) {
    const mask = new Uint8Array(P.n);
    const queue = [];
    let out = false;
    const sb = D.sb;
    const clear = (pr) => (pr.w[0] & sb[0]) === 0 && (pr.w[1] & sb[1]) === 0 && (pr.w[2] & sb[2]) === 0 && (pr.w[3] & sb[3]) === 0;
    const add = (k) => { if (!mask[k] && D.land[k]) { mask[k] = 1; queue.push(k); } };
    // A teleport lands on its whole block: it needs a clear line and every box tile of the block open.
    const usePair = (pr) => {
        if (!clear(pr) || pr.tiles.some(t => t >= 0 && !D.land[t])) return;
        for (const t of pr.tiles) { if (t < 0) goOut(); else add(t); }
    };
    const goOut = () => {
        if (out) return;
        out = true;
        for (let k = 0; k < P.n; k++) if (D.land[k] && P.outWalk[k]) add(k);
        for (const pr of P.outPairs) usePair(pr);
    };
    if (start < 0) goOut(); else add(start);
    for (let h = 0; h < queue.length; h++) {
        const k = queue[h];
        const x = k % P.bw;
        const y = (k - x) / P.bw;
        if (x > 0) add(k - 1);
        if (x < P.bw - 1) add(k + 1);
        if (y > 0) add(k - P.bw);
        if (y < P.bh - 1) add(k + P.bw);
        if (P.outWalk[k]) goOut();
        for (const pr of P.pairs[k]) usePair(pr);
    }
    let rep = -1;
    if (!out) rep = mask.findIndex(v => v === 1);
    return { mask, out, rep };
}

// Pushes Opal can make from the region C: boulder at box tile k, pushed one tile into a legal target.
function pushOptions(P, B, F, C, k) {
    const options = [];
    const bx = k % P.bw;
    const by = Math.floor(k / P.bw);
    for (const [dx, dy] of DIRS) {
        const sx = bx - dx;
        const sy = by - dy;
        const tx = bx + dx;
        const ty = by + dy;
        if (tx < 0 || ty < 0 || tx >= P.bw || ty >= P.bh) continue;
        const inside = sx >= 0 && sy >= 0 && sx < P.bw && sy < P.bh;
        const standG = idx(P.m, P.box.x0 + sx, P.box.y0 + sy);
        const stood = inside ? !!C.mask[sy * P.bw + sx]
            : C.out && P.walkCode(standG) === 1 && P.m.floorOf[standG] === P.fi;
        if (!stood) continue;
        const t = ty * P.bw + tx;
        if (B[t] || P.agents.has(P.gid[t])) continue;
        const w = P.wc[t];
        if (w !== 1 && w !== 2) continue;
        options.push({ k, t, falls: w === 2 && F[P.holeOf[t]] === 0, standG });
    }
    return options;
}

// The pet can walk from its spawn to a tile outside the box (gaps passable, closed gates block).
function petOut(P, B, F) {
    if (P.petK === undefined) return true;
    const D = derive(P, B, F);
    const pass = (k) => {
        const c = P.wc[k];
        if (c === 1) return !B[k];
        if (c === 2) return F[P.holeOf[k]] === 1 && !B[k];
        if (c === 3) return D.gateOpen[P.gateOf[k]] && !B[k];
        return c === 4;
    };
    if (!pass(P.petK)) return false;
    const seen = new Uint8Array(P.n);
    const queue = [P.petK];
    seen[P.petK] = 1;
    for (let h = 0; h < queue.length; h++) {
        const k = queue[h];
        if (P.exitOut[k]) return true;
        const x = k % P.bw;
        const y = (k - x) / P.bw;
        const nbs = [];
        if (x > 0) nbs.push(k - 1);
        if (x < P.bw - 1) nbs.push(k + 1);
        if (y > 0) nbs.push(k - P.bw);
        if (y < P.bh - 1) nbs.push(k + P.bw);
        for (const nb of nbs) if (!seen[nb] && pass(nb)) { seen[nb] = 1; queue.push(nb); }
    }
    return false;
}

function holeGoal(P, B, F) {
    if (P.plates.some(p => !B[p.k])) return false;
    return petOut(P, B, F);
}

// Solves the boulder puzzle on floor fi by breadth-first search over (boulders, filled holes, Opal's region).
export function analyseHoleFloor(m, fi, area = null, cap = SEARCH_CAP * 2) {
    const P = buildPuzzle(m, fi, area);
    const f = m.world.floors[fi];
    const local = (t) => [t % m.cols - f.x, Math.floor(t / m.cols) - f.y];
    const B0 = new Uint8Array(P.n);
    for (const k of P.starts) B0[k] = 1;
    const F0 = new Uint8Array(P.holes.length);
    const holeKey = (B, F, rep) => {
        let s = '';
        for (let k = 0; k < B.length; k++) if (B[k]) s += `${k},`;
        return `${s}|${F.join('')}|${rep}`;
    };
    const C0 = component(P, derive(P, B0, F0), -1);
    const boulderReach = P.starts.filter(k => pushOptions(P, B0, F0, C0, k).length > 0).length;
    const k0 = holeKey(B0, F0, C0.rep);
    const nodes = new Map();
    nodes.set(k0, { B: B0, F: F0, rep: C0.rep, depth: 0, parent: null, move: null, goal: holeGoal(P, B0, F0), out: [] });
    const queue = [k0];
    for (let h = 0; h < queue.length; h++) {
        if (queue.length > cap) return { solvable: false, reason: `search cap ${cap} reached`, states: nodes.size };
        const key = queue[h];
        const node = nodes.get(key);
        if (node.goal) continue;
        const C = component(P, derive(P, node.B, node.F), node.rep);
        for (let k = 0; k < P.n; k++) {
            if (!node.B[k]) continue;
            for (const o of pushOptions(P, node.B, node.F, C, k)) {
                const B2 = Uint8Array.from(node.B);
                const F2 = Uint8Array.from(node.F);
                B2[k] = 0;
                if (o.falls) F2[P.holeOf[o.t]] = 1; else B2[o.t] = 1;
                const C2 = component(P, derive(P, B2, F2), k);
                const ck = holeKey(B2, F2, C2.rep);
                node.out.push(ck);
                if (!nodes.has(ck)) {
                    nodes.set(ck, {
                        B: B2, F: F2, rep: C2.rep, depth: node.depth + 1, parent: key, goal: holeGoal(P, B2, F2), out: [],
                        move: {
                            boulder: local(P.gid[k]), stand: local(o.standG), falls: o.falls,
                            to: o.falls ? null : local(P.gid[o.t]),
                        },
                    });
                    queue.push(ck);
                }
            }
        }
    }
    const goals = [...nodes].filter(([, v]) => v.goal).map(([key]) => key);
    const preds = new Map();
    for (const [key, v] of nodes) for (const c of v.out) { if (!preds.has(c)) preds.set(c, []); preds.get(c).push(key); }
    const live = new Set(goals);
    const stack = [...goals];
    while (stack.length) {
        const x = stack.pop();
        for (const p of preds.get(x) ?? []) if (!live.has(p)) { live.add(p); stack.push(p); }
    }
    let best = null;
    for (const g of goals) if (best === null || nodes.get(g).depth < nodes.get(best).depth) best = g;
    const moves = [];
    if (best !== null) {
        for (let key = best; nodes.get(key).parent !== null; key = nodes.get(key).parent) moves.unshift(nodes.get(key).move);
    }
    const startNode = nodes.get(k0);
    let livePushes = 0;
    let liveToDead = 0;
    for (const [key, v] of nodes) {
        if (!live.has(key) || v.goal) continue;
        for (const c of v.out) { livePushes++; if (!live.has(c)) liveToDead++; }
    }
    const goalNode = best === null ? null : nodes.get(best);
    return {
        solvable: best !== null,
        reason: best === null ? 'no state holds every boulder plate with the pet route open' : '',
        pushes: moves.length,
        moves,
        states: nodes.size,
        goalStates: goals.length,
        deadStates: nodes.size - live.size,
        startPushes: startNode.out.length,
        startDeadPushes: startNode.out.filter(c => !live.has(c)).length,
        livePushes,
        liveToDeadPushes: liveToDead,
        deadShare: livePushes ? liveToDead / livePushes : 0,
        boulderReach,
        boulders: P.starts.length,
        goal: goalNode && {
            boulders: P.gid.filter((_, k) => goalNode.B[k]),
            filled: P.holes.filter((_, hid) => goalNode.F[hid]).map(h => idx(m, h.x, h.y)),
        },
    };
}

// Global walk for the pet: gaps passable only when gapsOK, boulders and unfilled holes block, closed gates block.
function petPasses(m, t, cfg) {
    if (m.tile[t] !== TILE.FLOOR) return false;
    switch (kindAt(m, t)) {
        case undefined: case 'plate': return true;
        case 'boulder': return !cfg.boulders.has(t);
        case 'hole': return cfg.filled.has(t);
        case 'gate': return cfg.gates.has(t);
        case 'chasm': return cfg.gapsOK;
        default: return false;
    }
}

function petWalk(m, fi, from, to, cfg) {
    const seen = new Set([from]);
    const queue = [from];
    for (let h = 0; h < queue.length; h++) {
        const t = queue[h];
        if (t === to) return true;
        for (const nb of neighbours(m, t)) {
            if (seen.has(nb) || m.floorOf[nb] !== fi) continue;
            if (nb !== to && !petPasses(m, nb, cfg)) continue;
            seen.add(nb);
            queue.push(nb);
        }
    }
    return false;
}

// ---------- soft locks: can Opal always get home? ----------
// Opal alone on a base floor (the only floors she teleports on). A state is her tile plus the world as her
// own actions left it: boulders and filled holes in one resets area (the area under test; every other
// area stays as built), pulled levers and opened chests (latched), and the plates that boulders hold.
// Momentary plates are held only while she stands on one, so a gate is open only while she is on its plate
// (a boulder on a plate holds it for good), and a gate never closes on her while she stands in it.
// Her moves: walk, push a boulder one tile (into a hole it falls in and fills it), teleport (the screen
// window around her, clear line, 2x2 landing, exactly as the checker models it elsewhere), pull a lever,
// open a chest, and SPACE at a reset stone (refused while she stands on a boulder home or a hole of that
// stone's area). A boulder pushed out of the area stays where it lands (it is put back by a reset).
// "Home" is the main hall: every tile you can walk to from the base2<->base1 stair with plate gates shut.
// From EVERY state she can reach there must be a way home. Anything else is a trap.

const SIGHT_STATIC = new Set(['rubble', 'growth', 'seal', 'lever', 'target', 'chest', 'sign', 'reset']);
const WALK_STATIC = new Set(['rubble', 'growth', 'seal', 'lever', 'target', 'chest', 'sign', 'reset', 'chasm', 'miasma', 'stair-spire']);
const clampN = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function analyseSoftLocks(m, fi, area, { cap = 400000, others = [] } = {}) {
    const { world } = m;
    const f = world.floors[fi];
    const W = f.width;
    const HT = f.height;
    const N = W * HT;
    const lx = (t) => t % W;
    const ly = (t) => Math.floor(t / W);
    const toWorld = (t) => idx(m, f.x + lx(t), f.y + ly(t));
    const fromWorld = (i) => { const [x, y] = xyOf(m, i); return (y - f.y) * W + (x - f.x); };
    const loc = (t) => `(${lx(t)},${ly(t)})`;
    const inFloor = (x, y) => x >= 0 && y >= 0 && x < W && y < HT;
    const rect = area ? { x0: area.x0 - f.x, y0: area.y0 - f.y, x1: area.x1 - f.x, y1: area.y1 - f.y } : null;
    const inArea = (t) => !!rect && lx(t) >= rect.x0 && lx(t) <= rect.x1 && ly(t) >= rect.y0 && ly(t) <= rect.y1;
    // The other resets areas are analysed in their own run: here their tiles are not part of the world she can stand on.
    const inOther = (t) => others.some(a => lx(t) >= a.x0 - f.x && lx(t) <= a.x1 - f.x && ly(t) >= a.y0 - f.y && ly(t) <= a.y1 - f.y);
    const nbrs = (t) => DIRS.map(([dx, dy]) => [lx(t) + dx, ly(t) + dy, dx, dy]).filter(([x, y]) => inFloor(x, y)).map(([x, y, dx, dy]) => [y * W + x, dx, dy]);

    // ----- static map -----
    const kind = new Array(N).fill(undefined);
    const objAt = new Array(N).fill(null);
    for (let t = 0; t < N; t++) { const e = m.at.get(toWorld(t)); if (e) { kind[t] = e.kind; objAt[t] = e.obj; } }
    const wall = new Uint8Array(N);
    for (let t = 0; t < N; t++) wall[t] = m.tile[toWorld(t)] === TILE.FLOOR ? 0 : 1;
    const stairToBase = world.stairs.find(s => s.floor === f.id && BASE_FLOORS.has(s.to));
    const homeStair = fromWorld(idx(m, stairToBase.arrive.x, stairToBase.arrive.y));
    const isSpireStair = (t) => kind[t] === 'stair' && (SPIRE_FLOORS.has(objAt[t].to) || SPIRE_FLOORS.has(objAt[t].floor));
    const boulderInArea = (t) => kind[t] === 'boulder' && inArea(t);
    const holeInArea = (t) => kind[t] === 'hole' && inArea(t);
    const chestInArea = (t) => kind[t] === 'chest' && inArea(t);

    // sight: static blockers (walls, solid objects, boulders and closed holes' neighbours excluded)
    const sightStatic = new Uint8Array(N);
    const standStatic = new Uint8Array(N); // a tile Opal could ever stand on
    for (let t = 0; t < N; t++) {
        const k = kind[t];
        if (m.tile[toWorld(t)] === TILE.WALL) sightStatic[t] = 1;
        if (wall[t]) continue;
        if (k === 'boulder' && !inArea(t)) { sightStatic[t] = 1; continue; } // a boulder of another area never moves here
        if (SIGHT_STATIC.has(k) && !chestInArea(t)) sightStatic[t] = 1;
        const solid = WALK_STATIC.has(k) || isSpireStair(t) || (k === 'boulder' && !inArea(t)) || (k === 'hole' && !inArea(t));
        standStatic[t] = (solid && !chestInArea(t)) || inOther(t) ? 0 : 1;
    }
    const boulderCapable = new Uint8Array(N); // tiles a boulder of this area can rest on: the area and its one-tile ring
    if (rect) {
        for (let t = 0; t < N; t++) {
            if (!standStatic[t] || kind[t] === 'stair' || kind[t] === 'chasm') continue;
            if (lx(t) >= rect.x0 - 1 && lx(t) <= rect.x1 + 1 && ly(t) >= rect.y0 - 1 && ly(t) <= rect.y1 + 1) boulderCapable[t] = 1;
        }
    }

    // gates, plates, levers, holes, chests, reset stones of this floor
    const gates = world.obstacles.filter(o => o.type === 'gate' && o.floor === f.id);
    const gateAt = new Int16Array(N).fill(-1);
    gates.forEach((g, gi) => { gateAt[fromWorld(idx(m, g.x, g.y))] = gi; });
    const plates = world.plates.filter(p => p.floor === f.id);
    const plateAt = new Int16Array(N).fill(-1);
    plates.forEach((p, pi) => { plateAt[fromWorld(idx(m, p.x, p.y))] = pi; });
    const levers = world.obstacles.filter(o => o.type === 'lever' && o.floor === f.id);
    const leverT = levers.map(l => fromWorld(idx(m, l.x, l.y)));
    const holes = world.holes.filter(h => h.floor === f.id && area && inRect(area, h.x, h.y));
    const holeAt = new Int16Array(N).fill(-1);
    holes.forEach((h, hi) => { holeAt[fromWorld(idx(m, h.x, h.y))] = hi; });
    const chests = world.chests.filter(c => c.floor === f.id && area && inRect(area, c.x, c.y));
    const chestAt = new Int16Array(N).fill(-1);
    chests.forEach((c, ci) => { chestAt[fromWorld(idx(m, c.x, c.y))] = ci; });
    const stones = world.obstacles.filter(o => o.type === 'reset' && o.floor === f.id && area && sameRect(o.area, area));
    const stoneNear = new Uint8Array(N);
    for (const s of stones) for (const [j] of nbrs(fromWorld(idx(m, s.x, s.y)))) stoneNear[j] = 1;
    const startBoulders = [];
    for (let t = 0; t < N; t++) if (boulderInArea(t)) startBoulders.push(t);
    const spot = new Uint8Array(N); // reset is refused while she stands on a boulder home or a hole of this area
    for (const t of startBoulders) spot[t] = 1;
    for (let t = 0; t < N; t++) if (holeAt[t] >= 0) spot[t] = 1;
    // Everything the dynamic model leaves out must not be in the area.
    if (area) {
        for (let t = 0; t < N; t++) {
            if (!inArea(t)) continue;
            const k = kind[t];
            if (k !== undefined && !['boulder', 'hole', 'chest', 'sign', 'reset', 'plate', 'gate', 'chasm', 'lever', 'stair'].includes(k)) {
                fail(`soft lock check: ${f.id} ${loc(t)} holds a ${k} inside a resets area, which the model does not cover`);
            }
        }
    }

    const sigsOf = (cfg, extra) => {
        const on = new Set();
        levers.forEach((l, i) => { if (cfg.lv & (1 << i)) on.add(l.signal); });
        for (const p of plates) {
            const pt = fromWorld(idx(m, p.x, p.y));
            if (cfg.boulderAt[pt] || (kind[pt] === 'boulder' && !inArea(pt))) on.add(p.signal);
        }
        if (extra) on.add(extra);
        return on;
    };
    const gateOpenArr = (cfg, extra) => {
        const on = sigsOf(cfg, extra);
        return gates.map((g, gi) => {
            const t = fromWorld(idx(m, g.x, g.y));
            return cfg.boulderAt[t] === 1 || g.opens.every(s => on.has(s));
        });
    };

    // ----- the hall: walk from the stair, plate gates shut, lever gates as pulled, the area excluded -----
    const hallOn = new Set(levers.map(l => l.signal));
    const hall = new Uint8Array(N);
    {
        const stack = [homeStair];
        hall[homeStair] = 1;
        const walkable = (t) => {
            if (!standStatic[t] || inArea(t) || chestAt[t] >= 0 || holeAt[t] >= 0) return false;
            if (gateAt[t] >= 0) return gates[gateAt[t]].opens.every(s => hallOn.has(s));
            return true;
        };
        while (stack.length) {
            const t = stack.pop();
            for (const [j] of nbrs(t)) if (!hall[j] && walkable(j)) { hall[j] = 1; stack.push(j); }
        }
    }
    // ----- teleport candidates, static part -----
    const cand = new Map(); // source tile -> [{ mids, blocks }]
    const dynTile = (t) => boulderCapable[t] || gateAt[t] >= 0 || chestInArea(t);
    const candidatesFor = (s) => {
        const x0 = lx(s);
        const y0 = ly(s);
        const camL = clampN(x0 * 32 + 16 - 320, 0, W * 32 - 640);
        const camT = clampN(y0 * 32 + 16 - 240, 0, HT * 32 - 480);
        const cl = Math.floor(camL / 32);
        const cr = Math.floor((camL + 639) / 32);
        const ct = Math.floor(camT / 32);
        const cb = Math.floor((camT + 479) / 32);
        const seen = new Set();
        const list = [];
        for (let qy = ct; qy <= cb; qy++) {
            for (let qx = cl; qx <= cr; qx++) {
                if (qx === x0 && qy === y0) continue;
                if (!inFloor(qx, qy)) continue;
                const mids = [];
                let clear = true;
                for (const [x, y] of between(x0, y0, qx, qy)) {
                    if (!inFloor(x, y)) { clear = false; break; }
                    const k = y * W + x;
                    if (sightStatic[k]) { clear = false; break; }
                    if (dynTile(k)) mids.push(k);
                }
                if (!clear) continue;
                for (const [ox, oy] of BLOCK_OFFSETS) {
                    const tiles = BLOCK_CELLS.map(([cx, cy]) => (inFloor(qx + ox + cx, qy + oy + cy) ? (qy + oy + cy) * W + qx + ox + cx : -1));
                    if (!tiles.every(t => t >= 0 && standStatic[t] && kind[t] !== 'stair')) continue;
                    if (hall[s] && tiles.every(t => hall[t])) continue; // hall to hall never matters
                    const key = `${mids.join(',')}/${tiles.join(',')}`;
                    if (seen.has(key)) continue;
                    seen.add(key);
                    list.push({ mids, tiles });
                }
            }
        }
        return list;
    };
    const candOf = (s) => { if (!cand.has(s)) cand.set(s, candidatesFor(s)); return cand.get(s); };
    // The same lists flattened for the hot loop: [mids.length, ...mids, tile0, tile1, tile2, tile3] per candidate.
    const flatCand = new Map();
    const flatOf = (s) => {
        let f2 = flatCand.get(s);
        if (!f2) {
            const out = [];
            for (const c of candOf(s)) out.push(c.mids.length, ...c.mids, ...c.tiles);
            f2 = Int16Array.from(out);
            flatCand.set(s, f2);
        }
        return f2;
    };
    const nbrTiles = Array.from({ length: N }, (_, t) => nbrs(t).map(([j]) => j));

    // Tiles she can ever stand on outside the hall: a flood from the hall over the most generous world (no
    // boulders, every gate open, every hole filled, every chest open). Anything else never takes part.
    const everOn = new Uint8Array(N);
    {
        const stack = [];
        for (let t = 0; t < N; t++) if (hall[t]) { everOn[t] = 1; stack.push(t); }
        while (stack.length) {
            const t = stack.pop();
            const next = nbrs(t).map(([j]) => j);
            for (const cd of candOf(t)) next.push(...cd.tiles);
            for (const j of next) if (!everOn[j] && standStatic[j]) { everOn[j] = 1; stack.push(j); }
        }
    }
    const nodeOf = new Int16Array(N).fill(-1);
    const nodeTile = [];
    for (let t = 0; t < N; t++) if (everOn[t] && !hall[t]) { nodeOf[t] = nodeTile.length; nodeTile.push(t); }
    const nN = nodeTile.length;
    const HALL = nN;
    const idOf = (t) => (hall[t] ? HALL : nodeOf[t]);

    // hall tiles that can start something: a neighbour outside the hall, or a teleport block that holds a non-hall tile
    const hallSources = [];
    for (let t = 0; t < N; t++) {
        if (!hall[t]) continue;
        const edge = nbrs(t).some(([j]) => !hall[j] && standStatic[j]) || nbrs(t).some(([j]) => (leverT.includes(j) || chestAt[j] >= 0)) || candOf(t).some(c => c.tiles.some(k => !hall[k]));
        if (edge) hallSources.push(t);
    }

    // ----- configs -----
    // A config is the world her own actions left: boulders of this area (sorted tiles), filled holes, pulled
    // levers and opened chests (bit masks). Its tile arrays are rebuilt whenever they are needed.
    const specKey = (bl, hf, lv, co) => `${bl.join(',')}|${hf}|${lv}|${co}`;
    const startBl = [...startBoulders].sort((a, b) => a - b);
    const context = (cfg) => {
        const boulderAt = new Uint8Array(N);
        for (const t of cfg.bl) boulderAt[t] = 1;
        const variant = (extra) => {
            const on = new Set();
            levers.forEach((l, i) => { if (cfg.lv & (1 << i)) on.add(l.signal); });
            for (const p of plates) {
                const pt = fromWorld(idx(m, p.x, p.y));
                if (boulderAt[pt] || (kind[pt] === 'boulder' && !inArea(pt))) on.add(p.signal);
            }
            if (extra) on.add(extra);
            const open = gates.map(g => boulderAt[fromWorld(idx(m, g.x, g.y))] === 1 || g.opens.every(sig => on.has(sig)));
            const stand = new Uint8Array(N);
            const block = new Uint8Array(N);
            for (const t of lineTiles) {
                const shut = (gateAt[t] >= 0 && !open[gateAt[t]]) || (chestAt[t] >= 0 && !(cfg.co & (1 << chestAt[t])));
                block[t] = boulderAt[t] || shut ? 1 : 0;
                stand[t] = everOn[t] && !boulderAt[t] && !shut && !(holeAt[t] >= 0 && !(cfg.hf & (1 << holeAt[t]))) ? 1 : 0;
            }
            return { open, stand, block };
        };
        const base = variant(null);
        const plateVar = [];
        const varFor = (t) => {
            const pl = plateAt[t];
            if (pl < 0) return base;
            if (!plateVar[pl]) plateVar[pl] = variant(plates[pl].signal);
            return plateVar[pl];
        };
        return { boulderAt, varFor };
    };

    const nearLevers = new Map();
    const nearChests = new Map();
    const leversNear = (t) => {
        if (!nearLevers.has(t)) {
            nearLevers.set(t, levers.map((l, i) => i).filter(i => nbrs(t).some(([j]) => j === leverT[i])));
            nearChests.set(t, nbrs(t).map(([j]) => j).filter(j => chestAt[j] >= 0));
        }
        return nearLevers.get(t);
    };

    // tiles whose standing or sight status can change with the config (everything else is read from the static arrays)
    const lineTiles = [];
    for (let t = 0; t < N; t++) if (everOn[t] || boulderCapable[t] || gateAt[t] >= 0 || chestAt[t] >= 0) lineTiles.push(t);
    const store = new Map();
    const done = new Int32Array(N);
    let stamp = 0;
    let made = 0;

    // The walking and teleport graph of one config, its strongly connected pieces, and nothing else.
    const makeData = (bl, hf, lv, co, key) => {
        const cfg = { bl, hf, lv, co };
        const ctx = context(cfg);
        const nodesAll = nN + 1;
        const matrix = new Uint8Array(nodesAll * nodesAll); // 0 none, 1 walk, 2 teleport
        const srcOf = new Int16Array(nodesAll * nodesAll);
        const dstOf = new Int16Array(nodesAll * nodesAll);
        const lists = Array.from({ length: nodesAll }, () => []);
        const link = (a, b, k, srcTile, dstTile) => {
            if (a === b) return;
            const e = a * nodesAll + b;
            if (matrix[e]) return;
            matrix[e] = k;
            srcOf[e] = srcTile;
            dstOf[e] = dstTile;
            lists[a].push(b);
        };
        const expand = (s) => {
            const a = idOf(s);
            if (ctx.boulderAt[s]) return;
            const v = ctx.varFor(s);
            const stand = v.stand;
            const block = v.block;
            for (const j of nbrTiles[s]) if (stand[j]) link(a, idOf(j), 1, s, j);
            stamp++;
            const f2 = flatOf(s);
            for (let i = 0; i < f2.length;) {
                const nm = f2[i];
                const ti = i + 1 + nm;
                i = ti + 4;
                if (done[f2[ti]] === stamp && done[f2[ti + 1]] === stamp && done[f2[ti + 2]] === stamp && done[f2[ti + 3]] === stamp) continue;
                if (!stand[f2[ti]] || !stand[f2[ti + 1]] || !stand[f2[ti + 2]] || !stand[f2[ti + 3]]) continue;
                let clear = true;
                for (let k = i - 4 - nm; k < i - 4; k++) if (block[f2[k]]) { clear = false; break; }
                if (!clear) continue;
                for (let k = 0; k < 4; k++) { const t = f2[ti + k]; done[t] = stamp; if (t !== s) link(a, idOf(t), 2, s, t); }
            }
        };
        for (const t of nodeTile) expand(t);
        for (const t of hallSources) expand(t);

        // strongly connected components (iterative Tarjan)
        const index = new Int32Array(nodesAll).fill(-1);
        const low = new Int32Array(nodesAll);
        const onSt = new Uint8Array(nodesAll);
        const comp = new Int16Array(nodesAll).fill(-1);
        const st = [];
        let counter = 0;
        let comps = 0;
        for (let r = 0; r < nodesAll; r++) {
            if (index[r] >= 0) continue;
            const work = [[r, 0]];
            index[r] = low[r] = counter++;
            st.push(r);
            onSt[r] = 1;
            while (work.length) {
                const top = work[work.length - 1];
                const v = top[0];
                if (top[1] < lists[v].length) {
                    const w = lists[v][top[1]++];
                    if (index[w] < 0) {
                        index[w] = low[w] = counter++;
                        st.push(w);
                        onSt[w] = 1;
                        work.push([w, 0]);
                    } else if (onSt[w]) low[v] = Math.min(low[v], index[w]);
                } else {
                    if (low[v] === index[v]) {
                        for (;;) { const w = st.pop(); onSt[w] = 0; comp[w] = comps; if (w === v) break; }
                        comps++;
                    }
                    work.pop();
                    if (work.length) { const u = work[work.length - 1][0]; low[u] = Math.min(low[u], low[v]); }
                }
            }
        }
        const dag = Array.from({ length: comps }, () => []); // [toComp, kind, src, dst]
        const seenEdge = new Set();
        for (let a = 0; a < nodesAll; a++) {
            for (const b of lists[a]) {
                if (comp[a] === comp[b]) continue;
                const k = comp[a] * comps + comp[b];
                if (seenEdge.has(k)) continue;
                seenEdge.add(k);
                const e = a * nodesAll + b;
                dag[comp[a]].push([comp[b], matrix[e], srcOf[e], dstOf[e]]);
            }
        }
        const data = { key, bl, hf, lv, co, comp, comps, dag, gid: new Int32Array(comps).fill(-1), id: made++ };
        return data;
    };
    const getData = (bl, hf, lv, co) => {
        const key = specKey(bl, hf, lv, co);
        let d = store.get(key);
        if (!d) { d = makeData(bl, hf, lv, co, key); store.set(key, d); }
        return d;
    };
    const membersOf = (d, c) => { const out = []; for (let n = 0; n <= nN; n++) if (d.comp[n] === c) out.push(n); return out; };
    const isStartCfg = (d) => d.hf === 0 && specKey(d.bl, 0, 0, 0) === specKey(startBl, 0, 0, 0);

    // Moves that change the world, from every tile of one component: [bl, hf, lv, co, node, label].
    const crossFor = (d, c) => {
        const ctx = context(d);
        const out = [];
        const tiles = membersOf(d, c).map(n => (n === HALL ? null : nodeTile[n]));
        const sources = tiles.map((t, i) => [t, i]).flatMap(([t]) => (t === null ? hallSources : [t]));
        for (const s of sources) {
            if (ctx.boulderAt[s]) continue;
            const a = idOf(s);
            const v = ctx.varFor(s);
            for (const [j, dx, dy] of nbrs(s)) {
                if (!(ctx.boulderAt[j] && inArea(j))) continue;
                const tx = lx(j) + dx;
                const ty = ly(j) + dy;
                if (!inFloor(tx, ty)) continue;
                const to = ty * W + tx;
                if (!boulderCapable[to] || ctx.boulderAt[to] || wall[to] || kind[to] === 'stair') continue;
                if (gateAt[to] >= 0 && !v.open[gateAt[to]]) continue;
                if (chestAt[to] >= 0 && !(d.co & (1 << chestAt[to]))) continue;
                const bl = d.bl.filter(b => b !== j);
                let hf = d.hf;
                const falls = holeAt[to] >= 0 && !(hf & (1 << holeAt[to]));
                if (falls) hf |= 1 << holeAt[to];
                else bl.push(to);
                bl.sort((x, y) => x - y);
                out.push([bl, hf, d.lv, d.co, idOf(j), () => `stand ${loc(s)}, push the boulder ${loc(j)} -> ${loc(to)}${falls ? ' (it fills the hole)' : ''}`, 'push']);
            }
            for (const i of leversNear(s)) {
                if (!(d.lv & (1 << i))) out.push([d.bl, d.hf, d.lv | (1 << i), d.co, a, () => `pull the lever at ${loc(leverT[i])} from ${loc(s)}`, 'lever']);
            }
            for (const j of nearChests.get(s)) {
                if (!(d.co & (1 << chestAt[j]))) out.push([d.bl, d.hf, d.lv, d.co | (1 << chestAt[j]), a, () => `open the chest at ${loc(j)} from ${loc(s)}`, 'chest']);
            }
            if (stoneNear[s] && !spot[s] && !isStartCfg(d)) {
                out.push([startBl, 0, d.lv, d.co, a, () => `press the reset stone from ${loc(s)}`, 'reset']);
            }
        }
        return out;
    };

    // ----- phase 1: every (config, component) she can reach, with the moves between them -----
    const gData = [];
    const gComp = [];
    const gParent = [];
    const gStep = [];
    const edgeFrom = [];
    const edgeTo = [];
    const reach = (d, c, parent, step) => {
        if (d.gid[c] >= 0) return d.gid[c];
        const g = gData.length;
        d.gid[c] = g;
        gData.push(d);
        gComp.push(c);
        gParent.push(parent);
        gStep.push(step);
        return g;
    };
    const d0 = getData(startBl, 0, 0, 0);
    reach(d0, d0.comp[HALL], -1, null);
    for (let g = 0; g < gData.length; g++) {
        if (made > cap) return { ok: false, reason: `soft lock search cap ${cap} configurations reached`, configs: made };
        const d = gData[g];
        const c = gComp[g];
        for (const [c2, kd, src, dst] of d.dag[c]) {
            const before = gData.length;
            const g2 = reach(d, c2, g, { kind: kd === 1 ? 'walk' : 'tele', src, dst });
            edgeFrom.push(g);
            edgeTo.push(g2);
            void before;
        }
        for (const [bl, hf, lv, co, node, label, kd] of crossFor(d, c)) {
            const d2 = getData(bl, hf, lv, co);
            const c2 = d2.comp[node];
            const g2 = d2.gid[c2] >= 0 ? d2.gid[c2] : reach(d2, c2, g, { kind: kd, label });
            edgeFrom.push(g);
            edgeTo.push(g2);
        }
    }

    // ----- phase 2: which of those can still get home -----
    const G = gData.length;
    const deg = new Int32Array(G + 1);
    for (const t of edgeTo) deg[t + 1]++;
    for (let i = 0; i < G; i++) deg[i + 1] += deg[i];
    const fillAt = deg.slice(0, G);
    const revList = new Int32Array(edgeTo.length);
    for (let e = 0; e < edgeTo.length; e++) revList[fillAt[edgeTo[e]]++] = edgeFrom[e];
    const good = new Uint8Array(G);
    const q = [];
    for (let g = 0; g < G; g++) if (gData[g].comp[HALL] === gComp[g]) { good[g] = 1; q.push(g); }
    for (let h = 0; h < q.length; h++) {
        const x = q[h];
        for (let e = deg[x]; e < deg[x + 1]; e++) { const p = revList[e]; if (!good[p]) { good[p] = 1; q.push(p); } }
    }

    const stepText = (st2) => {
        if (st2.kind === 'walk') return `walk ${loc(st2.src)} -> ${loc(st2.dst)}`;
        if (st2.kind === 'tele') return `teleport from ${loc(st2.src)}${plateAt[st2.src] >= 0 ? ' (standing on its plate)' : ''} to ${loc(st2.dst)}`;
        return st2.label();
    };
    const pathTo = (g) => {
        const steps = [];
        for (let cur = g; gParent[cur] >= 0; cur = gParent[cur]) steps.unshift(stepText(gStep[cur]));
        return steps;
    };
    const traps = [];
    for (let g = 0; g < G; g++) {
        if (good[g]) continue;
        const p = gParent[g];
        if (p >= 0 && !good[p]) continue; // only the doorway into a trap
        const d = gData[g];
        const c = gComp[g];
        const tiles = membersOf(d, c).filter(n => n !== HALL).map(n => nodeTile[n]);
        const resetNear = tiles.some(t => stoneNear[t]);
        const resetOK = tiles.some(t => stoneNear[t] && !spot[t]);
        const pushes = crossFor(d, c).filter(x => x[6] === 'push').length;
        const why = [`she can only walk or teleport among ${tiles.length} tile(s): ${tiles.slice(0, 14).map(loc).join(' ')}${tiles.length > 14 ? ' ...' : ''}`];
        why.push(resetNear ? (resetOK ? 'a reset stone is within reach but pressing it does not free her' : 'the only tiles beside a reset stone are boulder homes or holes (reset refused)') : 'no reset stone within reach');
        why.push(pushes ? `${pushes} push option(s), none leads out` : 'no push available');
        const bits = [`boulders ${d.bl.map(loc).join(' ') || 'none'}`];
        if (holes.length) bits.push(`holes filled ${holes.map((h, i) => (d.hf & (1 << i) ? loc(fromWorld(idx(m, h.x, h.y))) : null)).filter(Boolean).join(' ') || 'none'}`);
        traps.push({ tiles, outside: tiles.every(t => !inArea(t)), state: bits.join('; '), path: pathTo(g), why: why.join('; ') });
    }
    return { ok: true, configs: made, reached: G, traps };
}

function checkSoftLocks(m) {
    const { world } = m;
    world.floors.forEach((f, fi) => {
        if (!BASE_FLOORS.has(f.id)) return;
        const areas = uniqueRects(world.obstacles.filter(o => o.type === 'reset' && o.floor === f.id).map(o => o.area));
        const seen = new Set();
        for (const area of areas.length ? areas : [null]) {
            const res = analyseSoftLocks(m, fi, area, { others: areas.filter(a => !area || !sameRect(a, area)) });
            if (!res.ok) { fail(`${f.id}: ${res.reason}`); continue; }
            for (const t of res.traps) {
                const key = t.outside ? t.tiles.join(',') : `${t.tiles.join(',')}|${t.state}`;
                if (seen.has(key)) continue;
                seen.add(key);
                fail(`SOFT LOCK on ${f.id}: Opal alone gets stuck. State: ${t.state}. How: ${t.path.join(' ; ') || 'from the start'}. Why: ${t.why}`);
            }
            console.log(`INFO: ${f.id}${area ? ` area (${area.x0 - f.x},${area.y0 - f.y})-(${area.x1 - f.x},${area.y1 - f.y})` : ''} soft-lock search: ${res.configs} configs, ${res.reached} reachable regions, ${res.traps.length} trap(s)`);
        }
    });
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
        if (['chest', 'sign', 'lever', 'stair', 'plate', 'reset'].includes(kind) && !isReached(m, all, kind, at(m, obj))) {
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

// A character is truly needed for a chest or stair when everyone else (followers holding plates, as in the
// party model) can't reach it. The checker derives that set and compares it with the declared `needs`:
// a declared character that isn't needed fails; a needed one that isn't declared warns.
function checkRequirements(m) {
    const without = new Map(CHARACTERS.map(c => [c, reach(m, new Set(CHARACTERS.filter(x => x !== c)), true)]));
    const everyone = reach(m, new Set(CHARACTERS), true);
    const bySet = new Map(); // needed set -> reach, shared by the chests that need the same people
    const reachWith = (chars) => {
        const key = chars.join(',');
        if (!bySet.has(key)) bySet.set(key, reach(m, new Set(chars), true));
        return bySet.get(key);
    };
    for (const { kind, obj } of allObjects(m.world)) {
        if (kind !== 'chest' && kind !== 'stair') continue;
        const i = at(m, obj);
        const label = describe(m, kind, obj);
        const reachedBy = (seen) => isReached(m, seen, kind, i);
        if (!reachedBy(everyone)) continue; // unreachable: checkCompletable reports it
        const declared = obj.needs ?? [];
        const needed = CHARACTERS.filter(who => !reachedBy(without.get(who)));
        for (const who of declared) {
            if (!needed.includes(who)) fail(`${label} is reachable without ${who}`);
        }
        const missing = needed.filter(who => !declared.includes(who));
        if (missing.length) warn(`${label} needs ${missing.join(', ')} but its needs list omits them (truly needed: ${needed.join(', ') || 'nobody'})`);
        if (!reachedBy(reachWith(needed))) {
            warn(`${label} can't be reached by the truly needed set [${needed.join(', ')}] alone: it has more than one route`);
        }
        if (obj.party && reachedBy(reach(m, new Set(CHARACTERS), false))) {
            fail(`${label} is reachable without a party`);
        }
    }
}

// Opal can't climb the towers (the spire stairs refuse her), so the west3 boss is Alexis's to beat alone.
function checkOpalAlone(m) {
    const { world } = m;
    const seen = reach(m, new Set(['opal']), false);
    const hb = world.agents.find(a => a.type === 'hb');
    if (!hb || !reach(m, new Set(['alexis']), false)[at(m, hb)]) fail('hb is not reachable by Alexis alone');
    for (const to of ['west3', 'east3']) {
        const stair = world.stairs.find(s => s.floor === 'base2' && s.to === to);
        if (!stair || !seen[at(m, stair)]) fail(`base2 stairs to ${to} are not reachable by Opal alone`);
    }
}

// The pet starts in its cell on base2 and must walk out, through the holes, the gate and the door gap.
function checkPet(m) {
    const { world } = m;
    const from = at(m, world.spawns.pet);
    const fi = m.floorOf[from];
    if (world.floors[fi]?.id !== 'base2') { fail('the pet spawn is not on base2'); return; }
    const res = m.holeResults.get(fi);
    if (!res?.solvable) return; // the hole solver already failed
    const stair = world.stairs.find(s => s.floor === 'base2' && s.to === 'base1');
    const to = at(m, stair);
    const { on } = reachOn(m, new Set(CHARACTERS), true);
    const gates = new Set(world.obstacles.filter(o => o.type === 'gate' && m.floorOf[at(m, o)] === fi && gateOpen(o, on))
        .map(o => at(m, o)));
    const cfg = (gapsOK, holesFilled) => ({
        boulders: new Set(res.goal.boulders),
        filled: new Set(holesFilled ? res.goal.filled : []),
        gates,
        gapsOK,
    });
    if (!petWalk(m, fi, from, to, cfg(true, true))) fail('the pet cannot walk to the base2 stair to base1 once the wing is solved');
    if (petWalk(m, fi, from, to, cfg(false, true))) fail('the pet can walk out without Isabela (the gap is not required)');
    if (petWalk(m, fi, from, to, cfg(true, false))) fail('the pet can walk out while the holes are unfilled');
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

// Each leg of a patrol: consecutive points, plus the way back to the first point for loops.
function patrolLegs(path, mode) {
    const legs = [];
    for (let k = 0; k + 1 < path.length; k++) legs.push([path[k], path[k + 1]]);
    if (mode === 'loop' && path.length > 2) legs.push([path[path.length - 1], path[0]]);
    return legs;
}

function checkPatrols(m) {
    for (const a of m.world.agents) {
        const fi = m.floorOf[at(m, a)];
        const place = placeOf(m, at(m, a));
        for (const [[ax, ay], [bx, by]] of patrolLegs(a.patrolPath, a.patrolMode)) {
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

// Stair walkers (map/mapWalkers.js): straight legs over open floor. They may cross gates, which
// close on them at runtime, and they start and end on stairs.
const WALKER_KINDS = new Set([undefined, 'plate', 'gate', 'stair']);
function checkWalkerRoutes(m) {
    const floor = m.world.floors.find(f => f.id === WALKER_FLOOR);
    if (!floor) return fail(`walkers: floor ${WALKER_FLOOR} is missing`);
    WALKER_ROUTES.forEach(({ route }, n) => {
        const pts = route.map(([x, y]) => [floor.x + x, floor.y + y]);
        const [first, last] = [pts[0], pts[pts.length - 1]];
        for (const [end, label] of [[first, 'start'], [last, 'end']]) {
            if (kindAt(m, idx(m, ...end)) !== 'stair') fail(`walker ${n} ${label} is not a stair`);
        }
        for (const [[ax, ay], [bx, by]] of patrolLegs(pts, 'pingpong')) {
            if (ax !== bx && ay !== by) {
                fail(`walker ${n} route is not straight between (${ax - floor.x},${ay - floor.y}) and (${bx - floor.x},${by - floor.y})`);
                continue;
            }
            const bad = legTiles(ax, ay, bx, by).find(([x, y]) => {
                const i = idx(m, x, y);
                return m.tile[i] !== TILE.FLOOR || m.floorOf[i] !== m.world.floors.indexOf(floor) || !WALKER_KINDS.has(kindAt(m, i));
            });
            if (bad) fail(`walker ${n} route leaves open floor at ${placeOf(m, idx(m, ...bad))}`);
        }
    });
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

// Every quest step's item has a chest the step's character can take and reach. Reach is checked
// with the whole party following (party sets are needs-checked separately above).
function checkQuestItems(m) {
    const { world } = m;
    const all = reach(m, new Set(CHARACTERS), true);
    for (const quest of Object.values(CHARACTER_QUESTS)) {
        for (const step of quest.steps) {
            const item = step.checkData?.item;
            if (!item) continue;
            const ok = world.chests.some(c => c.item === item &&
                (!step.characterRequired || !c.restrictedTo || c.restrictedTo.includes(step.characterRequired)) &&
                isReached(m, all, 'chest', at(m, c)));
            if (!ok) fail(`quest step ${step.id} needs ${item}, but no chest ${item} is reachable by ${step.characterRequired ?? 'anyone'}`);
        }
    }
}

function checkItems(world) {
    const exactlyOne = (n, what) => { if (n !== 1) fail(`${what} appears ${n} times (expected exactly 1)`); };
    for (const item of REQUIRED_ITEMS) exactlyOne(world.chests.filter(c => c.item === item).length, `item ${item}`);
    for (const chest of world.chests) {
        if (chest.item !== 'grist' && !REQUIRED_ITEMS.includes(chest.item)) fail(`chest holds unknown item ${chest.item}`);
    }
    for (const boss of BOSSES) exactlyOne(world.agents.filter(a => a.type === boss).length, `boss ${boss}`);
}

// ---------- main ----------

export function main() {
    failures = 0;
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
    // Each resets area is its own puzzle: the holes of a floor are solved inside the one area that holds
    // them all; an area with boulders and no holes is a boulder room (Opal's pushes open its chest).
    world.floors.forEach((f, fi) => {
        const areas = uniqueRects(world.obstacles.filter(o => o.type === 'reset' && o.floor === f.id).map(o => o.area));
        const floorHoles = world.holes.filter(h => h.floor === f.id);
        if (floorHoles.length) {
            const area = areas.length ? areas.find(a => floorHoles.every(h => inRect(a, h.x, h.y))) : null;
            if (areas.length && !area) {
                fail(`${f.id}: the holes lie outside every resets rectangle`);
                return;
            }
            const res = analyseHoleFloor(m, fi, area);
            m.holeResults.set(fi, res);
            if (!res.solvable) fail(`${f.id}: the holes cannot be solved (${res.reason})`);
        }
        for (const area of areas) {
            const inArea = (o) => inRect(area, o.x, o.y);
            if (floorHoles.some(inArea)) continue;
            if (!world.boulders.some(inArea)) continue;
            const res = analyseBoulderArea(m, fi, area);
            res.area = area;
            m.boulderRooms.push(res);
            if (!res.solvable) fail(`${f.id} room (${area.x0},${area.y0})-(${area.x1},${area.y1}): not solvable (${res.reason})`);
            if (res.zeroPush) fail(`${f.id} room (${area.x0},${area.y0}): its chest is reachable without pushing a boulder`);
            if (res.solvable) console.log(`INFO: ${f.id} room (${area.x0},${area.y0})-(${area.x1},${area.y1}): shortest ${res.shortest} pushes, ${res.states} states`);
        }
    });
    checkCompletable(m);
    checkRequirements(m);
    checkQuestItems(m);
    checkOpalAlone(m);
    checkPet(m);
    checkSoftLocks(m);
    checkPatrols(m);
    checkWalkerRoutes(m);
    checkSignals(m);
    checkSpawns(m);
    checkItems(world);
    if (failures === 0) {
        console.log(`OK: ${world.floors.length} floors, ${world.chests.length} chests, ${world.agents.length} guards, ${world.stairs.length / 2} stair pairs`);
    }
    return failures;
}

const isEntry = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntry) {
    main();
    if (failures > 0) {
        console.log(`${failures} problem(s)`);
        process.exitCode = 1;
    }
}

export { indexWorld, buildPuzzle };
