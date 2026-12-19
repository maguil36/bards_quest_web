// Verifies the Derse towers map is completable. Run from public/games/switch: node map/checkMap.mjs
// Flood-fills the world with signals and boulder pushing, then checks the design assertions.
// Floors with holes are solved by a boulder search (analyseHoleFloor), also used by the design scratch tools.
// The checks are split across checkMapModel.mjs, checkMapSolvers.mjs, checkMapSoftLock.mjs, checkMapChecks.mjs and
// checkMapProgress.mjs (the three spire stages);
// this file is the CLI entry point and re-exports the functions other scripts use.
import { pathToFileURL } from 'node:url';
import { FLOOR_ORDER, SPAWNS, TILE, buildMap } from './mapData.js';
import { fail, failureCount, inRect, indexWorld, resetFailures, uniqueRects } from './checkMapModel.mjs';
import { analyseBoulderArea, analyseHoleFloor, buildPuzzle } from './checkMapSolvers.mjs';
import { analyseSoftLocks, checkSoftLocks } from './checkMapSoftLock.mjs';
import { checkProgression } from './checkMapProgress.mjs';
import { checkCompletable, checkFloorItems, checkItems, checkOpalAlone, checkPatrols, checkPet, checkPetFlaps, checkQuestItems, checkRequirements, checkSignals, checkSquads, checkSpawns, checkWalkerRoutes } from './checkMapChecks.mjs';

export function main({ fast = false, traps = false } = {}) {
    resetFailures();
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
    // Each puzzle area is its own puzzle: the holes of a floor are solved inside the one area that holds
    // them all; an area with boulders and no holes is a boulder room (Opal's pushes open its chest).
    world.floors.forEach((f, fi) => {
        const areas = uniqueRects(world.puzzleAreas.filter(a => a.floor === f.id));
        const floorHoles = world.holes.filter(h => h.floor === f.id);
        if (floorHoles.length && !areas.length) {
            const res = analyseHoleFloor(m, fi, null);
            m.holeResults.set(fi, res);
            if (!res.solvable) fail(`${f.id}: the holes cannot be solved (${res.reason})`);
        }
        // Each puzzle area that holds holes is its own hole puzzle; the pet wing's result is the floor's (checkPet reads it).
        for (const area of areas) {
            const holesHere = floorHoles.filter(h => inRect(area, h.x, h.y));
            if (!holesHere.length) continue;
            const res = analyseHoleFloor(m, fi, area);
            if (!m.holeResults.has(fi) || (world.spawns.pet && inRect(area, world.spawns.pet.x, world.spawns.pet.y))) m.holeResults.set(fi, res);
            if (!res.solvable) fail(`${f.id} area (${area.x0},${area.y0})-(${area.x1},${area.y1}): the holes cannot be solved (${res.reason})`);
        }
        for (const h of floorHoles) {
            if (areas.length && !areas.some(a => inRect(a, h.x, h.y))) fail(`${f.id}: a hole lies outside every puzzle area`);
        }
        for (const area of areas) {
            const inArea = (o) => inRect(area, o.x, o.y);
            if (floorHoles.some(inArea)) continue; // holes are solved above, with the whole area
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
    checkProgression(m);
    checkPet(m);
    checkPetFlaps(m);
    if (fast) console.log('INFO: soft-lock search skipped (--fast)');
    else checkSoftLocks(m, { all: traps });
    checkPatrols(m);
    checkWalkerRoutes(m);
    checkSignals(m);
    checkSpawns(m);
    checkItems(world);
    checkFloorItems(m);
    checkSquads(m);
    if (failureCount() === 0) {
        console.log(`OK: ${world.floors.length} floors, ${world.chests.length} chests, ${world.agents.length} guards, ${world.stairs.length / 2} stair pairs`);
    }
    return failureCount();
}

const isEntry = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntry) {
    main({ fast: process.argv.includes('--fast'), traps: process.argv.includes('--traps') });
    if (failureCount() > 0) {
        console.log(`${failureCount()} problem(s)`);
        process.exitCode = 1;
    }
}

export { indexWorld, buildPuzzle, analyseBoulderArea, analyseHoleFloor, analyseSoftLocks };
