// checkMapRooms.mjs: lever rooms for the reach model. A lever room is a puzzle area that holds fragile bridges or frames
// (Isabela's room on 2F). Its gaps depend on levers that toggle, and a bridge that breaks cannot be walked back over, so
// the outer flood (checkMapModel.mjs fill) cannot model it: a tile reached before a lever breaks a bridge is not
// reached again from the start. searchLeverRoom walks the room as a small state search instead: a state is the levers
// on and the ever-on bits that break and raise the gaps, the filled gaps, and the component the player stands in.
// Rules (map/mapGaps.js, map/mapLevers.js, map/mapInteractions.js):
//   fill:    Isabela fills a gap from beside it (gap, deep, unbroken fragile, raised frame). Filling only helps (a
//            broken gap is void whether filled or not), so the search fills every gap next to the player at once.
//   pull:    anyone pulls a lever from beside it. A non-oneWay lever toggles; a oneWay lever only turns on.
//   break:   a fragile gap falls for good once its brokenBy lever has ever been on (filled or not).
//   raise:   a frame is raised for good once its raisedBy lever has ever been on (toggling the lever off keeps it).
//   gates:   a gate follows gateWanted with the room's levers as they are in the state (outside signals as given).
// Not modelled: the grist cost of a fill, a broken bridge waiting until its tile is clear, the out-of-view reset of the
// area (the player is assumed to stay in view), and the teleport of Opal into the room (the room is walked, not teleported into).
import { TILE } from './mapData.js';
import { gateWanted } from './mapObstacleRules.js';

const GAP_KINDS = new Set(['gap', 'deep', 'fragile', 'frame']);
export const ROOM_CAP = 4000; // states; past this the search is reported as capped (not exhaustive)

// The lever rooms of the world: { floor (index), x0, y0, x1, y1, inRoom, at, levers, leverAt, areaId } per room, plus
// the problems found (a room holding something the search does not model).
export function leverRoomsOf(m) {
    const { world } = m;
    const rooms = [];
    const problems = [];
    const seenAreas = new Set();
    for (const a of world.puzzleAreas) {
        const key = `${a.floor} ${a.x0} ${a.y0} ${a.x1} ${a.y1}`;
        if (seenAreas.has(key)) continue;
        seenAreas.add(key);
        const fi = world.floors.findIndex(f => f.id === a.floor);
        const inside = (o) => o.floor === a.floor && o.x >= a.x0 && o.x <= a.x1 && o.y >= a.y0 && o.y <= a.y1;
        const chasms = world.chasms.filter(inside);
        if (!chasms.some(c => c.kind === 'fragile' || c.kind === 'frame')) continue;
        const where = `lever room (${a.x0 - world.floors[fi].x},${a.y0 - world.floors[fi].y})-(${a.x1 - world.floors[fi].x},${a.y1 - world.floors[fi].y}) on ${a.floor}`;
        const at = new Map();
        const levers = [];
        const leverAt = new Map();
        const add = (i, kind, obj) => { if (at.has(i)) problems.push(`${where}: two objects on one tile`); at.set(i, { kind, obj }); };
        for (const c of chasms) {
            if (!GAP_KINDS.has(c.kind)) problems.push(`${where} holds a ${c.kind}, which the room search does not model`);
            add(m.cols * c.y + c.x, 'chasm', c);
        }
        for (const o of world.obstacles.filter(inside)) {
            if (o.type === 'lever') {
                leverAt.set(m.cols * o.y + o.x, levers.length);
                levers.push({ i: m.cols * o.y + o.x, signal: o.signal, oneWay: !!o.oneWay });
                add(m.cols * o.y + o.x, 'lever', o);
            } else if (o.type === 'gate') {
                add(m.cols * o.y + o.x, 'gate', o);
            } else {
                problems.push(`${where} holds a ${o.type}, which the room search does not model`);
            }
        }
        const unmodelled = [['boulder', world.boulders], ['hole', world.holes], ['plate', world.plates], ['sign', world.signs], ['stair', world.stairs]];
        for (const [name, list] of unmodelled) {
            if (list.some(inside)) problems.push(`${where} holds a ${name}, which the room search does not model`);
        }
        for (const c of world.chests.filter(inside)) add(m.cols * c.y + c.x, 'chest', c);
        if (levers.length > 30) problems.push(`${where}: more than 30 levers`);
        const inRoom = new Uint8Array(m.n);
        for (let y = a.y0; y <= a.y1; y++) for (let x = a.x0; x <= a.x1; x++) {
            if (x >= 0 && y >= 0 && x < m.cols && y < m.rows) inRoom[y * m.cols + x] = 1;
        }
        for (const c of chasms) if (!levers.some(l => l.signal === c.brokenBy) && c.kind === 'fragile') problems.push(`${where}: a fragile gap is broken by a lever outside the room`);
        for (const c of chasms) if (!levers.some(l => l.signal === c.raisedBy) && c.kind === 'frame') problems.push(`${where}: a frame is raised by a lever outside the room`);
        rooms.push({ where, fi, inRoom, at, levers, leverAt, x0: a.x0, y0: a.y0, x1: a.x1, y1: a.y1 });
    }
    return { rooms, problems };
}

// The tiles a room search may use as a start: room tiles next to an outside tile the outer flood reached (`seen`).
export function roomEntries(m, room, seen) {
    const out = [];
    for (let i = 0; i < m.n; i++) {
        if (!room.inRoom[i] || m.tile[i] !== TILE.FLOOR || room.at.has(i)) continue;
        if (neighbourIdx(m, i).some(j => j >= 0 && !room.inRoom[j] && seen[j])) out.push(i);
    }
    return out;
}

function neighbourIdx(m, i) {
    const x = i % m.cols;
    const y = (i - x) / m.cols;
    return [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]
        .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < m.cols && ny < m.rows)
        .map(([nx, ny]) => ny * m.cols + nx);
}

// Searches one room from the entry tiles. `outerOn` is the signal set outside the room; the room's own levers come from
// the state. `canFill(i)` says whether Isabela (or whoever fills) may fill the gap on tile i. Returns the room tiles the
// player can stand on in some reachable state (the union), and whether the search was capped.
export function searchLeverRoom(m, room, entries, outerOn, canFill) {
    const bitOf = (signal) => { const k = room.levers.findIndex(l => l.signal === signal); return k < 0 ? 0 : 1 << k; };
    const reached = new Set();
    const nodes = new Map();
    const queue = [];
    let capped = false;

    // A gap's tile is decided by its own rule (a frame is void in the map until raised, so its tile type does not count).
    const walkable = (i, st) => {
        if (!room.inRoom[i]) return false;
        const e = room.at.get(i);
        if (e?.kind === 'chasm') return gapOpen(e.obj, i, st);
        if (m.tile[i] !== TILE.FLOOR) return false;
        if (!e) return true;
        if (e.kind === 'gate') return !e.obj.shutter && gateWanted(e.obj, (s) => st.on.has(s));
        return false; // levers and chests are solid
    };
    // A gap is open once filled and not broken (fragile) or raised (frame); a broken fragile gap is void for good.
    const gapOpen = (gap, i, st) => {
        if (!st.filled.has(i)) return false;
        if (gap.kind === 'fragile') return !(st.ev & bitOf(gap.brokenBy));
        if (gap.kind === 'frame') return !!(st.ev & bitOf(gap.raisedBy));
        return true;
    };
    const fillable = (i, st) => {
        const e = room.at.get(i);
        if (!e || e.kind !== 'chasm' || st.filled.has(i) || !canFill(i)) return false;
        const gap = e.obj;
        if (gap.kind === 'fragile') return !(st.ev & bitOf(gap.brokenBy));
        if (gap.kind === 'frame') return !!(st.ev & bitOf(gap.raisedBy));
        return true;
    };
    // The component of `start` under the state, after the greedy fill (fills only ever help, so each is taken at once).
    const component = (start, st) => {
        let comp = new Set([start]);
        for (let grew = true; grew;) {
            grew = false;
            comp = new Set([start]);
            const stack = [start];
            while (stack.length) {
                const t = stack.pop();
                for (const j of neighbourIdx(m, t)) {
                    if (j >= 0 && !comp.has(j) && walkable(j, st)) { comp.add(j); stack.push(j); }
                }
            }
            for (const t of comp) {
                for (const j of neighbourIdx(m, t)) {
                    if (j >= 0 && room.inRoom[j] && fillable(j, st)) { st.filled.add(j); grew = true; }
                }
            }
        }
        return comp;
    };
    // The signals on in a state: the outside ones, then the room's levers as the state has them (they win over outside names).
    const stateOn = (lv) => {
        const on = new Set(outerOn);
        room.levers.forEach((l, k) => { if (lv & (1 << k)) on.add(l.signal); else on.delete(l.signal); });
        return on;
    };
    const addNode = (lv, ev, filled, start) => {
        const st = { ev, filled, on: stateOn(lv) };
        const comp = component(start, st);
        const rep = Math.min(...comp);
        const key = `${lv}|${ev}|${[...filled].sort((a, b) => a - b).join(',')}|${rep}`;
        if (nodes.has(key)) return;
        if (nodes.size >= ROOM_CAP) { capped = true; return; }
        const node = { lv, ev, filled: st.filled, comp };
        nodes.set(key, node);
        queue.push(node);
        for (const t of comp) reached.add(t);
    };
    // Every entry starts with no lever pulled, no gap filled.
    for (const e of entries) addNode(0, 0, new Set(), e);
    for (let h = 0; h < queue.length && !capped; h++) {
        const node = queue[h];
        for (const p of node.comp) {
            for (const j of neighbourIdx(m, p)) {
                if (j < 0 || !room.leverAt.has(j)) continue;
                const k = room.leverAt.get(j);
                const lever = room.levers[k];
                const bit = 1 << k;
                let lv;
                let ev = node.ev;
                if (lever.oneWay) {
                    if (node.lv & bit) continue; // a oneWay lever that is on does nothing
                    lv = node.lv | bit;
                    ev |= bit;
                } else {
                    lv = node.lv ^ bit;
                    if (lv & bit) ev |= bit;
                }
                addNode(lv, ev, new Set(node.filled), p);
            }
        }
    }
    return { reached, capped };
}
