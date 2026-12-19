// checkMapSoftLock.mjs: the soft-lock search (analyseSoftLocks: every state Opal alone can reach on 1F and 2F) and checkSoftLocks, which reports it.
// Traps (states a player can cause, e.g. boulders pushed into a dead end) are reported as INFO, never failed: player-caused soft locks are allowed
// by design, the player restarts. Only search errors (cap reached, missing stair) and unmodelled objects in a puzzle area are failures.
// Skipped by checkMap.mjs --fast; `--traps` lists every trap instead of one example.
// Part of the checker split: checkMap.mjs (the CLI entry point) imports these and re-exports the public functions.
import { BASE_FLOORS, BLOCK_CELLS, BLOCK_OFFSETS, DIRS, SPIRE_FLOORS, at, between, fail, idx, inRect, reach, sameRect, uniqueRects, xyOf } from './checkMapModel.mjs';
import { TILE } from './mapData.js';
import { gateWanted } from './mapObstacleRules.js';

const SIGHT_STATIC = new Set(['rubble', 'rock', 'seal', 'lever', 'chest', 'sign']);
const WALK_STATIC = new Set(['rubble', 'rock', 'bars', 'seal', 'lever', 'chest', 'sign', 'chasm', 'stair-spire']);
const clampN = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// The soft-lock search for one puzzle area of a floor (area null: no boulder room). Opal alone walks, teleports,
// pushes boulders, pulls levers and opens chests. A config is the state her actions left: the tile of each boulder of
// the area (indexed by home, -1 once it has fallen into a hole), the filled holes, the pulled levers, the opened chests.
// Walking out of view of the room is a move too: from any piece that reaches the hall, every loose boulder (not on a
// plate, not in a hole) goes back home, as the game does in map/mapPuzzleReset.js. The other puzzle areas are `others`.
export function analyseSoftLocks(m, fi, area, { cap = 250000, others = [] } = {}) {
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
    // The other puzzle areas are analysed in their own run: here their tiles are not part of the world she can stand on.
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
    // A spire stair is solid for her: a sentry stands on it until Alexis has talked to her after her quest, and after
    // that it is only one more way out, so treating it as a wall is the stricter search.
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
        // A rubble or seal inside the area is latched (already broken or solved): open floor that sees through, as in analyseBoulderArea.
        const latched = inArea(t) && (k === 'rubble' || k === 'seal');
        if (SIGHT_STATIC.has(k) && !chestInArea(t) && !latched) sightStatic[t] = 1;
        const solid = (WALK_STATIC.has(k) && !latched) || isSpireStair(t) || (k === 'boulder' && !inArea(t)) || (k === 'hole' && !inArea(t));
        standStatic[t] = (solid && !chestInArea(t)) || inOther(t) ? 0 : 1;
    }
    const boulderCapable = new Uint8Array(N); // tiles a boulder of this area can rest on: the area and its one-tile ring
    if (rect) {
        for (let t = 0; t < N; t++) {
            if (!standStatic[t] || kind[t] === 'stair' || kind[t] === 'chasm') continue;
            if (lx(t) >= rect.x0 - 1 && lx(t) <= rect.x1 + 1 && ly(t) >= rect.y0 - 1 && ly(t) <= rect.y1 + 1) boulderCapable[t] = 1;
        }
    }

    // gates, plates, levers, holes and chests of this floor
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
    // startBoulders[i] is the home tile of boulder i of this area. Configs keep the tile of each boulder by that index.
    const startBoulders = [];
    for (let t = 0; t < N; t++) if (boulderInArea(t)) startBoulders.push(t);
    // Everything the dynamic model leaves out must not be in the area.
    if (area) {
        for (let t = 0; t < N; t++) {
            if (!inArea(t)) continue;
            const k = kind[t];
            if (k !== undefined && !['boulder', 'hole', 'chest', 'sign', 'plate', 'gate', 'chasm', 'lever', 'stair', 'rock', 'bars', 'seal', 'rubble'].includes(k)) {
                fail(`soft lock check: ${f.id} ${loc(t)} holds a ${k} inside a puzzle area, which the model does not cover`);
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
            return cfg.boulderAt[t] === 1 || gateWanted(g, (s) => on.has(s));
        });
    };

    // ----- the hall: walk from the stair, plate gates shut, lever gates as pulled, the area excluded -----
    // Signals of this floor's seals are latched (solved) for the whole search: see the latched rubble and seal above.
    const latchedSignals = [];
    for (const o of world.obstacles) {
        if (o.floor !== f.id) continue;
        if (o.type === 'seal') latchedSignals.push(o.signal, o.byHand, o.auto);
    }
    const hallOn = new Set([...levers.map(l => l.signal), ...latchedSignals.filter(Boolean)]);
    const hall = new Uint8Array(N);
    {
        const stack = [homeStair];
        hall[homeStair] = 1;
        const walkable = (t) => {
            if (!standStatic[t] || inArea(t) || chestAt[t] >= 0 || holeAt[t] >= 0) return false;
            if (gateAt[t] >= 0) return gateWanted(gates[gateAt[t]], (s) => hallOn.has(s));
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
    // A config is the world her own actions left: the boulders of this area (tile by index, -1 in a hole), filled
    // holes, pulled levers and opened chests (bit masks). Its tile arrays are rebuilt whenever they are needed.
    const specKey = (bl, hf, lv, co) => `${bl.join(',')}|${hf}|${lv}|${co}`;
    const startBl = [...startBoulders];
    const context = (cfg) => {
        const boulderAt = new Uint8Array(N);
        for (const t of cfg.bl) if (t >= 0) boulderAt[t] = 1;
        const variant = (extra) => {
            const on = new Set(latchedSignals.filter(Boolean));
            levers.forEach((l, i) => { if (cfg.lv & (1 << i)) on.add(l.signal); });
            for (const p of plates) {
                const pt = fromWorld(idx(m, p.x, p.y));
                if (boulderAt[pt] || (kind[pt] === 'boulder' && !inArea(pt))) on.add(p.signal);
            }
            if (extra) on.add(extra);
            const open = gates.map(g => boulderAt[fromWorld(idx(m, g.x, g.y))] === 1 || gateWanted(g, (sig) => on.has(sig)));
            const stand = new Uint8Array(N);
            const block = new Uint8Array(N);
            for (const t of lineTiles) {
                const gateShut = gateAt[t] >= 0 && !open[gateAt[t]];
                const chestShut = chestAt[t] >= 0 && !(cfg.co & (1 << chestAt[t]));
                const shut = gateShut || chestShut;
                // Opal sees through a closed gate's bars (the game's clearLine with throughBars), so only a boulder
                // or an unopened chest blocks her teleport line here.
                block[t] = boulderAt[t] || chestShut ? 1 : 0;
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

    // Walking out of view of the room: a loose boulder (not on a plate, not in a hole) goes back to its home, unless a
    // boulder that stays (on a plate) holds that home. Null when nothing moves.
    const leaveRoom = (d) => {
        const held = new Set(d.bl.filter(t => t >= 0 && plateAt[t] >= 0));
        const bl2 = d.bl.map((t, i) => {
            if (t < 0 || plateAt[t] >= 0) return t;
            return held.has(startBoulders[i]) ? t : startBoulders[i];
        });
        return bl2.some((t, i) => t !== d.bl[i]) ? bl2 : null;
    };

    // Moves that change the world, from every tile of one component: [bl, hf, lv, co, node, label, kind].
    const crossFor = (d, c) => {
        const ctx = context(d);
        const out = [];
        const members = membersOf(d, c);
        const tiles = members.map(n => (n === HALL ? null : nodeTile[n]));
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
                const bl = d.bl.slice();
                const bi = bl.indexOf(j);
                if (bi < 0) continue;
                let hf = d.hf;
                const falls = holeAt[to] >= 0 && !(hf & (1 << holeAt[to]));
                if (falls) { hf |= 1 << holeAt[to]; bl[bi] = -1; }
                else bl[bi] = to;
                out.push([bl, hf, d.lv, d.co, idOf(j), () => `stand ${loc(s)}, push the boulder ${loc(j)} -> ${loc(to)}${falls ? ' (it fills the hole)' : ''}`, 'push']);
            }
            for (const i of leversNear(s)) {
                if (!(d.lv & (1 << i))) out.push([d.bl, d.hf, d.lv | (1 << i), d.co, a, () => `pull the lever at ${loc(leverT[i])} from ${loc(s)}`, 'lever']);
            }
            for (const j of nearChests.get(s)) {
                if (!(d.co & (1 << chestAt[j]))) out.push([d.bl, d.hf, d.lv, d.co | (1 << chestAt[j]), a, () => `open the chest at ${loc(j)} from ${loc(s)}`, 'chest']);
            }
        }
        // Walking out of view of the room, from a piece that reaches the hall: the loose boulders roll back home.
        if (members.includes(HALL) && !isStartCfg(d)) {
            const bl2 = leaveRoom(d);
            if (bl2) out.push([bl2, d.hf, d.lv, d.co, HALL, () => 'walk out of view of the room; the loose stones roll back', 'reset']);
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
    let capped = false;
    for (let g = 0; g < gData.length; g++) {
        // Memory cap: stop expanding. The search is then not exhaustive, so no traps are listed for this area (INFO only).
        if (made > cap) { capped = true; break; }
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

    if (capped) return { ok: true, capped: true, configs: made, reached: gData.length, traps: [] };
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
        const members = membersOf(d, c);
        const tiles = members.filter(n => n !== HALL).map(n => nodeTile[n]);
        const pushes = crossFor(d, c).filter(x => x[6] === 'push').length;
        const why = [`she can only walk or teleport among ${tiles.length} tile(s): ${tiles.slice(0, 14).map(loc).join(' ')}${tiles.length > 14 ? ' ...' : ''}`];
        why.push(members.includes(HALL) ? 'she is in the hall' : 'she cannot get back out to the hall, so the room never leaves view');
        why.push(pushes ? `${pushes} push option(s), none leads out` : 'no push available');
        const loose = d.bl.filter(b => b >= 0).map(loc);
        const fallen = d.bl.length - d.bl.filter(b => b >= 0).length;
        if (fallen) loose.push(`${fallen} in holes`);
        const bits = [`boulders ${loose.join(' ') || 'none'}`];
        if (holes.length) bits.push(`holes filled ${holes.map((h, i) => (d.hf & (1 << i) ? loc(fromWorld(idx(m, h.x, h.y))) : null)).filter(Boolean).join(' ') || 'none'}`);
        traps.push({ tiles, outside: tiles.every(t => !inArea(t)), state: bits.join('; '), path: pathTo(g), why: why.join('; ') });
    }
    return { ok: true, configs: made, reached: G, traps };
}

// Traps are not failures: player-caused soft locks are allowed by design (the player restarts). Per puzzle area this prints
// one INFO line with the counts, and one example trap (or every trap with { all: true }, the `--traps` flag of checkMap.mjs).
// Search errors (res.ok false: cap reached, missing stair) still fail.
export function checkSoftLocks(m, { all = false } = {}) {
    const { world } = m;
    world.floors.forEach((f, fi) => {
        if (!BASE_FLOORS.has(f.id)) return;
        const areas = uniqueRects(world.puzzleAreas.filter(a => a.floor === f.id));
        const seen = new Set();
        for (const area of areas.length ? areas : [null]) {
            const res = analyseSoftLocks(m, fi, area, { others: areas.filter(a => !area || !sameRect(a, area)) });
            if (!res.ok) { fail(`${f.id}: ${res.reason}`); continue; }
            if (res.capped) {
                const cw = `${f.id}${area ? ` area (${area.x0 - f.x},${area.y0 - f.y})-(${area.x1 - f.x},${area.y1 - f.y})` : ""}`;
                console.log(`INFO: ${cw} soft-lock search stopped at the cap (${res.configs} configs): not exhaustive`);
                continue;
            }
            const shown = [];
            for (const t of res.traps) {
                const key = t.outside ? t.tiles.join(',') : `${t.tiles.join(',')}|${t.state}`;
                if (seen.has(key)) continue;
                seen.add(key);
                shown.push(t);
            }
            const where = `${f.id}${area ? ` area (${area.x0 - f.x},${area.y0 - f.y})-(${area.x1 - f.x},${area.y1 - f.y})` : ''}`;
            console.log(`INFO: ${where} soft-lock search: ${res.configs} configs, ${res.reached} reachable regions, ${res.traps.length} trap(s) a player can cause (allowed)`);
            for (const t of (all ? shown : shown.slice(0, 1))) {
                console.log(`INFO:   e.g. State: ${t.state}. How: ${t.path.join(' ; ') || 'from the start'}. Why: ${t.why}`);
            }
        }
    });
}

// ---------- design assertions ----------
