// checkMapProgress.mjs: the order the game opens up in (docs/game-switch-map-towers.md, "Progression"). The spire
// stairs open in three stages (map/mapSentries.js spireState), and each stage must reach what the next one needs:
//   A, Opal's quest open: the spire stairs are guarded for everyone. Her quest (talk to Austine, win a fight, use her
//      five fraymotifs) and the unlocks that need no spire (Isabela: talk to everyone; Chloe: the lost pet; Nicholas:
//      his mini-game, no map) must all be done on 1F and 2F.
//   B, her quest complete (Tyson unlocks): everyone but Opal climbs. Alexis unlocks when anyone beats a boss, so a
//      boss must be in reach of the characters unlocked without Alexis.
//   C, Alexis (played) has talked to Opal: the sentries are gone and she climbs too. The other checks model this stage.
// Part of the checker split: checkMap.mjs imports checkProgression.
import { BOSSES, SPIRE_FLOORS, at, fail, idx, neighbours, placeOf, reach } from './checkMapModel.mjs';
import { WALKER_FLOOR, WALKER_ROUTES } from './mapWalkers.js';
import { SENTRY_FLOOR, SENTRY_POSTS } from './mapSentries.js';

// Characters playable before Alexis: Isabela, Chloe and Nicholas (stage A) and Tyson (Opal's quest done). Opal is
// left out: in stage B she can't climb.
const BEFORE_ALEXIS = ['isabela', 'chloe', 'nicholas', 'tyson'];
const CLOSED = { spires: 'closed' };

// A character at `spawn` can be talked to from a reached tile on it or beside it.
const talkable = (m, seen, spawn) => {
    const i = idx(m, spawn.x, spawn.y);
    return !!seen[i] || neighbours(m, i).some(j => seen[j]);
};

const floorTile = (m, floorId, [x, y]) => {
    const f = m.world.floors.find(fl => fl.id === floorId);
    return f ? idx(m, f.x + x, f.y + y) : -1;
};

export function checkProgression(m) {
    const { world } = m;
    const spires = new Set(world.floors.map((f, fi) => (SPIRE_FLOORS.has(f.id) ? fi : -1)).filter(fi => fi >= 0));

    // ---- stage A: the spire stairs are closed ----
    const opalA = reach(m, new Set(['opal']), false, CLOSED);
    const everyoneA = reach(m, new Set(Object.keys(world.spawns).filter(id => id !== 'pet')), true, CLOSED);
    for (let i = 0; i < m.n; i++) {
        if (everyoneA[i] && spires.has(m.floorOf[i])) { fail(`stage A: ${placeOf(m, i)} is reachable while the spires are closed`); break; }
    }
    if (!talkable(m, opalA, world.spawns.austine)) fail('stage A: Opal alone cannot reach Austine (her quest step 1)');
    // A fight to win (step 2): the stair walkers come down onto 2F while her quest is open, and walk to her.
    const walkerTiles = WALKER_ROUTES.flatMap(({ route }) => route.map(p => floorTile(m, WALKER_FLOOR, p)));
    const guards = world.agents.filter(a => opalA[at(m, a)] && !spires.has(m.floorOf[at(m, a)]));
    if (!walkerTiles.some(i => i >= 0 && opalA[i]) && !guards.length) fail('stage A: Opal alone reaches no fight on 1F or 2F (her quest step 2)');
    // Fraymotif charge (step 3) comes from damage dealt in any fight and is kept between fights; the sentries can be
    // fought again and again (they pay no XP but give charge), so she must reach one.
    const sentryFronts = SENTRY_POSTS.map(p => floorTile(m, SENTRY_FLOOR, p.stair)).filter(i => i >= 0 && neighbours(m, i).some(j => opalA[j]));
    if (!sentryFronts.length) fail('stage A: Opal alone reaches no spire sentry (a fight she can repeat for fraymotif charge)');
    // Isabela unlocks when the others have been talked to (as Opal), Chloe when Opal and Isabela bring her the pet.
    for (const [id, spawn] of Object.entries(world.spawns)) {
        if (id === 'opal' || id === 'pet') continue;
        if (!talkable(m, opalA, spawn)) fail(`stage A: Opal alone cannot reach ${id} to talk (Isabela's unlock)`);
    }
    const petTeam = reach(m, new Set(['opal', 'isabela']), true, CLOSED);
    if (!talkable(m, petTeam, world.spawns.pet)) fail('stage A: Opal and Isabela cannot reach the lost pet (Chloe\'s unlock)');
    console.log(`INFO: stage A (spires closed): Opal's quest on 1F/2F: Austine, ${guards.length} guard(s) and the stair walkers, ${sentryFronts.length} sentry post(s) for charge`);

    // ---- stage B: everyone but Opal climbs; a boss must fall before Alexis is playable ----
    const bossesB = world.agents.filter(a => BOSSES.includes(a.type));
    const team = reach(m, new Set(BEFORE_ALEXIS), true);
    const reachable = bossesB.filter(a => team[at(m, a)]);
    if (!reachable.length) fail(`stage B: no boss is reachable by ${BEFORE_ALEXIS.join(', ')} (Alexis unlocks on a boss win)`);
    const solo = BEFORE_ALEXIS.map(id => {
        const seen = reach(m, new Set([id]), false);
        const names = bossesB.filter(a => seen[at(m, a)]).map(a => a.type);
        return `${id} ${names.join('/') || '-'}`;
    });
    console.log(`INFO: stage B (Opal barred): bosses before Alexis: ${reachable.map(a => a.type).join(', ')}; alone: ${solo.join(', ')}`);

    // ---- stage C: Alexis, played, talks to Opal ----
    if (!talkable(m, reach(m, new Set(['alexis']), false), world.spawns.opal)) fail('stage C: Alexis alone cannot reach Opal at her spawn');
}
