// checkMapSolvers.mjs: boulder and hole puzzle solvers (analyseBoulderArea for boulder rooms, analyseHoleFloor and the pet walk for floors with holes, buildPuzzle).
// Part of the checker split: checkMap.mjs (the CLI entry point) imports these and re-exports the public functions.
import { BLOCK_CELLS, BLOCK_OFFSETS, DIRS, ROOM_KINDS, SEARCH_CAP, SIGHT_BLOCKERS, TELE_DX, TELE_DY, allObjects, at, between, gateOpen, idx, inRect, kindAt, near, neighbours, placeOf, reach, xyOf } from './checkMapModel.mjs';
import { TILE } from './mapData.js';
import { gateWanted } from './mapObstacleRules.js';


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
    // Latched, as already done: the signals of this floor's seals are on, and a rubble inside the area is
    // broken (open floor). The reach model (checkMapModel.mjs) does the sealing and smashing; here they are fixed.
    const latched = new Set();
    for (const o of m.world.obstacles) {
        if (o.floor !== f.id) continue;
        if (o.type === 'seal') for (const s of [o.signal, o.byHand, o.auto]) if (s) latched.add(s);
    }
    // Gates inside the area are dynamic: open by gateWanted with the latched signals and the boulder plates a boulder holds.
    const gates = [];
    const gateAt = new Int16Array(n).fill(-1);
    const plateSig = new Map(); // tile -> signal of a boulder plate inside the area
    for (const t of cells) {
        const kind = kindAt(m, t);
        if (kind === 'gate') { gateAt[t] = gates.length; gates.push(m.at.get(t).obj); }
        if (kind === 'plate' && m.at.get(t).obj.boulder) plateSig.set(t, m.at.get(t).obj.signal);
    }
    // openS: Opal can stand here and a boulder can rest here (boulders excluded; they are the search state).
    // sightS: blocks a teleport line whatever the boulders are doing (a gate inside the area is dynamic: see gateStates).
    const openS = new Uint8Array(n);
    const sightS = new Uint8Array(n);
    for (let t = 0; t < n; t++) {
        const kind = kindAt(m, t);
        if (m.tile[t] === TILE.WALL) { sightS[t] = 1; continue; }
        const within = inside(t);
        if (m.tile[t] === TILE.FLOOR && m.floorOf[t] === fi && (kind === undefined || kind === 'plate' || (within && (kind === 'boulder' || kind === 'seal' || kind === 'rubble')))) openS[t] = 1;
        if (kind === 'boulder' || kind === 'gate' || kind === 'rubble' || kind === 'seal') sightS[t] = within ? 0 : 1;
        else if (SIGHT_BLOCKERS.has(kind)) sightS[t] = 1; // walls, chests, signs, levers, rocks: solid to a line
    }
    // The gates' open state for a boulder set B (one entry per gate inside the area).
    const gateStates = (B) => {
        const on = new Set(latched);
        for (const [t, sig] of plateSig) if (B[t]) on.add(sig);
        return gates.map(g => gateWanted(g, (s) => on.has(s)));
    };
    const start = m.world.stairs.find(s => s.floor === f.id && s.to === 'base1');
    if (!start) return { solvable: false, reason: `no stair from base1 onto ${f.id} to start from` };
    const p0 = idx(m, start.arrive.x, start.arrive.y);
    const chestSets = cells.filter(t => kindAt(m, t) === 'chest').map(c => neighbours(m, c).filter(t => openS[t] || gateAt[t] >= 0));
    if (chestSets.length === 0) return { solvable: false, reason: 'the area has no chest to reach' };

    // Teleport lines from each open tile: static sight is checked once; boulder-capable tiles on the line
    // are kept as `mids`, and each 2x2 block that holds the click tile (all four tiles open) as `blocks`.
    const pairs = new Map();
    const openPot = (t) => openS[t] || gateAt[t] >= 0; // open now, or when its gate opens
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
                        if (openPot(k)) mids.push(k);
                    }
                    if (!clear) continue;
                    const blocks = BLOCK_OFFSETS
                        .map(([ox, oy]) => BLOCK_CELLS.map(([cx, cy]) => idx(m, qx + ox + cx, qy + oy + cy)))
                        .filter(tiles => tiles.every(t => t >= 0 && openPot(t)));
                    if (blocks.length) list.push({ mids, blocks });
                }
            }
            pairs.set(s, list);
        }
    }

    // Opal's region from tile p with boulder set B: walking, and teleports from region tiles.
    // gOpen: the gates' open state for this boulder set (gateStates). A closed gate is a wall, and a line through it is blocked.
    const openNow = (t, B, gOpen) => t >= 0 && !B[t] && (openS[t] === 1 || (gateAt[t] >= 0 && gOpen[gateAt[t]]));
    const region = (p, B, gOpen) => {
        const seen = new Uint8Array(n);
        const list = [p];
        seen[p] = 1;
        const open = (t) => openNow(t, B, gOpen);
        for (let h = 0; h < list.length; h++) {
            const i = list[h];
            for (const j of neighbours(m, i)) {
                if (!seen[j] && open(j)) { seen[j] = 1; list.push(j); }
            }
            for (const e of pairs.get(i) ?? []) {
                if (e.mids.some(k => B[k] || (gateAt[k] >= 0 && !gOpen[gateAt[k]]))) continue;
                for (const tiles of e.blocks) {
                    if (tiles.some(t => !open(t))) continue;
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
        const seen = region(stand, B, gateStates(B));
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
// holes, gaps, gates, boulder plates and the pet spawn. Opal's area is a connected region over
// the box's tiles plus one OUT node standing for every floor tile outside the box. Walking and teleports link
// tiles; a teleport needs a clear line both ways (walls, closed gates, boulders, signs, solid objects block;
// holes and gaps do not). A push moves a boulder one tile into a floor, plate or filled hole; into an unfilled
// hole it falls in and the hole fills. Goal: every boulder plate on the floor held at once, and the pet can
// walk out of the box (gaps passable, unfilled holes and boulders blocking).

// The box: the bounding box of the floor's boulders, holes, boulder plates and the pet spawn,
// grown to take in every gap or gate of the puzzle area (the pet wing's door gap, the pet's gate). The old
// reset stones on the area's edge used to pull the door gap in; the area itself now does that.
function puzzleBox(m, fi, area) {
    const onFloor = (o) => m.floorOf[idx(m, o.x, o.y)] === fi && inRect(area, o.x, o.y);
    const core = [];
    for (const { kind, obj } of allObjects(m.world)) {
        if (!onFloor(obj)) continue;
        if (['boulder', 'hole'].includes(kind) || (kind === 'plate' && obj.boulder)) core.push([obj.x, obj.y]);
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
        near.push([obj.x, obj.y]);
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

export function buildPuzzle(m, fi, area) {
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
    const gateOpen = P.gates.map(g => gateWanted(g, (s) => on.has(s)));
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

export function petWalk(m, fi, from, to, cfg) {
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
// own actions left it: boulders and filled holes in one puzzle area (the area under test; every other
// area stays as built), pulled levers and opened chests (latched), and the plates that boulders hold.
// Momentary plates are held only while she stands on one, so a gate is open only while she is on its plate
// (a boulder on a plate holds it for good), and a gate never closes on her while she stands in it.
// Her moves: walk, push a boulder one tile (into a hole it falls in and fills it), teleport (the screen
// window around her, clear line, 2x2 landing, exactly as the checker models it elsewhere), pull a lever,
// open a chest, and walk out of view of the area (the loose boulders roll back home, see map/mapPuzzleReset.js).
// A boulder pushed out of the area stays where it lands (it is put back home once the area is out of view).
// "Home" is the main hall: every tile you can walk to from the base2<->base1 stair with plate gates shut.
// From EVERY state she can reach there must be a way home. Anything else is a trap.
