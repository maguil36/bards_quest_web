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
const TELEPORT_RANGE_SQ = 25; // 5 tiles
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
        teleMemo: new Map(),
        pushMemo: new Map(),
        holeResults: new Map(), // floor index -> analyseHoleFloor result (floors with holes)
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
function puzzleBox(m, fi) {
    const onFloor = (o) => m.floorOf[idx(m, o.x, o.y)] === fi;
    const core = [];
    for (const { kind, obj } of allObjects(m.world)) {
        if (!onFloor(obj)) continue;
        if (['boulder', 'hole', 'reset'].includes(kind) || (kind === 'plate' && obj.boulder)) core.push([obj.x, obj.y]);
    }
    const pet = m.world.spawns.pet;
    if (m.floorOf[idx(m, pet.x, pet.y)] === fi) core.push([pet.x, pet.y]);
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

function buildPuzzle(m, fi) {
    const { world } = m;
    const box = puzzleBox(m, fi);
    const { bw, bh } = box;
    const n = bw * bh;
    if (n > 128) throw new Error(`puzzle box of ${n} tiles is too large for the solver`);
    const gid = Array.from({ length: n }, (_, k) => idx(m, box.x0 + (k % bw), box.y0 + Math.floor(k / bw)));
    const bidOf = new Map(gid.map((t, k) => [t, k]));
    const onFloor = (t) => t >= 0 && m.floorOf[t] === fi;
    const onThisFloor = (list) => list.filter(o => onFloor(idx(m, o.x, o.y)));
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
    const pairs = Array.from({ length: n }, () => []);
    for (let a = 0; a < n; a++) {
        const ta = gid[a];
        const [ax, ay] = xyOf(m, ta);
        for (const [dx, dy] of DIRS) {
            const t2 = idx(m, ax + dx, ay + dy);
            if (t2 < 0 || !onFloor(t2) || bidOf.has(t2) || walkCode(t2) !== 1) continue;
            exitOut[a] = 1;
            if (wc[a] === 1 || wc[a] === 2 || wc[a] === 3) outWalk[a] = 1;
        }
        if (wc[a] === 0 || wc[a] === 4) continue;
        for (let dy = -5; dy <= 5; dy++) {
            for (let dx = -5; dx <= 5; dx++) {
                if ((dx === 0 && dy === 0) || dx * dx + dy * dy > TELEPORT_RANGE_SQ) continue;
                const t2 = idx(m, ax + dx, ay + dy);
                if (t2 < 0 || !onFloor(t2)) continue;
                const k2 = bidOf.get(t2);
                const w2 = k2 === undefined ? walkCode(t2) : wc[k2];
                if (k2 === undefined ? w2 !== 1 : (w2 !== 1 && w2 !== 2 && w2 !== 3)) continue;
                const tiles = new Set();
                for (const [x, y] of between(ax, ay, ax + dx, ay + dy)) tiles.add(idx(m, x, y));
                for (const [x, y] of between(ax + dx, ay + dy, ax, ay)) tiles.add(idx(m, x, y));
                let ok = true;
                const mids = [];
                for (const t of tiles) {
                    if (t < 0 || sightS(t)) { ok = false; break; }
                    const k = bidOf.get(t);
                    if (k !== undefined) mids.push(k);
                }
                if (ok) pairs[a].push({ b: k2 === undefined ? -1 : k2, mids, w: maskWords(mids) });
            }
        }
    }
    return { m, fi, box, bw, bh, n, gid, bidOf, wc, holes, holeOf, gates, gateOf, plates, agents, starts,
        petK, outWalk, exitOut, pairs, walkCode };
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
    const goOut = () => {
        if (out) return;
        out = true;
        for (let k = 0; k < P.n; k++) {
            if (D.land[k] && (P.outWalk[k] || P.pairs[k].some(pr => pr.b < 0 && clear(pr)))) add(k);
        }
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
        for (const pr of P.pairs[k]) {
            if (!clear(pr)) continue;
            if (pr.b < 0) goOut(); else add(pr.b);
        }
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
export function analyseHoleFloor(m, fi, cap = SEARCH_CAP * 2) {
    const P = buildPuzzle(m, fi);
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

function checkOpalAlone(m) {
    const { world } = m;
    const seen = reach(m, new Set(['opal']), false);
    const hb = world.agents.find(a => a.type === 'hb');
    if (!hb || !seen[at(m, hb)]) fail('hb is not reachable by Opal alone');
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
    world.floors.forEach((f, fi) => {
        if (!world.holes.some(h => h.floor === f.id)) return;
        const res = analyseHoleFloor(m, fi);
        m.holeResults.set(fi, res);
        if (!res.solvable) fail(`${f.id}: the holes cannot be solved (${res.reason})`);
    });
    checkCompletable(m);
    checkRequirements(m);
    checkQuestItems(m);
    checkOpalAlone(m);
    checkPet(m);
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
