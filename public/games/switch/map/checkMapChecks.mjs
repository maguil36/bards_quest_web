// checkMapChecks.mjs: the individual design checks (completability, requirements, quest items, Opal alone, pet, patrols, walker routes, signals, spawns, items).
// Part of the checker split: checkMap.mjs (the CLI entry point) imports these and re-exports the public functions.
import { ADJACENT_KINDS, BOSSES, CHARACTERS, NO_BASE1, REQUIRED_ITEMS, SOLID_KINDS, allObjects, at, between, fail, gateOpen, idx, kindAt, neighbours, placeOf, pushable, reach, reachOn, warn } from './checkMapModel.mjs';
import { petWalk } from './checkMapSolvers.mjs';
import { SPAWNS, TILE } from './mapData.js';
import { WALKER_FLOOR, WALKER_ROUTES } from './mapWalkers.js';
import { CHARACTER_QUESTS } from './mapQuestData.js';

const isReached = (m, seen, kind, i) => !!seen[i] || (ADJACENT_KINDS.has(kind) && neighbours(m, i).some(j => seen[j]));

function describe(m, kind, obj) {
    const where = placeOf(m, at(m, obj));
    switch (kind) {
        case 'chest': return `chest ${obj.item} on ${where}`;
        case 'stair': return `stairs to ${obj.to} on ${where}`;
        case 'plate': return `plate ${obj.signal} on ${where}`;
        default: return `${kind} on ${where}`;
    }
}

export function checkCompletable(m) {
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
export function checkRequirements(m) {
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
export function checkOpalAlone(m) {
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
export function checkPet(m) {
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

export function checkPatrols(m) {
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
export function checkWalkerRoutes(m) {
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

export function checkSignals(m) {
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

export function checkSpawns(m) {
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
export function checkQuestItems(m) {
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

export function checkItems(world) {
    const exactlyOne = (n, what) => { if (n !== 1) fail(`${what} appears ${n} times (expected exactly 1)`); };
    for (const item of REQUIRED_ITEMS) exactlyOne(world.chests.filter(c => c.item === item).length, `item ${item}`);
    for (const chest of world.chests) {
        if (chest.item !== 'grist' && !REQUIRED_ITEMS.includes(chest.item)) fail(`chest holds unknown item ${chest.item}`);
    }
    for (const boss of BOSSES) exactlyOne(world.agents.filter(a => a.type === boss).length, `boss ${boss}`);
}

// ---------- main ----------
