// debugAI.js: SwitchDebug AI checks: headless guard simulation (real MapAI) and enemy move choice statistics (real pickEnemyMoveIndex).
import { ENEMY_MOVES } from '../battle/battleCombatData.js';
import { pickEnemyMoveIndex } from '../battle/battleAI.js';

const TICK_MS = 1000 / 60;

export function createAI(game, core) {
    const gs = game.gameState;
    const t = game.tileSize;
    const ai = game.mapAI;
    const ownKeys = ['playEncounterMusic', 'startEncounterDialogue', 'startAgentCombat', 'setPlayerFrozen', 'checkAgentDetection'];

    // Runs fn with the sim's side effects fenced off, then puts every touched piece of state back.
    function sandbox(floor, fn) {
        const agents = game.agents.map((a) => ({ ref: a, copy: { ...a, patrolPath: a.patrolPath } }));
        const saved = {
            alerted: [...(gs.alertedAgents || [])], chasing: [...(gs.chasingAgents || [])], save: gs.save,
            px: game.player.x, py: game.player.y, dir: game.player.direction, floor: game.currentFloor,
            frozen: game.playerFrozen, now: Date.now, flags: { ...core.flags }
        };
        const originals = Object.fromEntries(ownKeys.map((k) => [k, Object.getOwnPropertyDescriptor(ai, k)]));
        gs.save = () => {};
        game.currentFloor = floor;
        core.flags.noEncounters = false;
        try { return fn(); } finally {
            Date.now = saved.now;
            gs.save = saved.save;
            for (const k of ownKeys) { if (originals[k]) Object.defineProperty(ai, k, originals[k]); else delete ai[k]; }
            for (const { ref, copy } of agents) { for (const k of Object.keys(ref)) delete ref[k]; Object.assign(ref, copy); }
            gs.alertedAgents = saved.alerted;
            gs.chasingAgents = saved.chasing;
            game.player.x = saved.px; game.player.y = saved.py; game.player.direction = saved.dir;
            game.currentFloor = saved.floor;
            game.playerFrozen = saved.frozen;
            Object.assign(core.flags, saved.flags);
        }
    }

    function resetGuard(a) {
        Object.assign(a, {
            x: a.spawnX, y: a.spawnY, alerted: false, chasing: false, encounterStarted: false, alertTime: undefined,
            patrolIndex: 0, patrolReverse: false, stuckCounter: 0, chasePath: null, chasePathGoal: null, chasePathAge: 0,
            chaseBest: undefined, chaseIdle: 0, chaseTicks: 0, animationFrame: 0, animationTimer: 0
        });
    }

    const tileOf = (a) => ({ x: Math.round(a.x / t), y: Math.round(a.y / t) });
    const walkable = (tx, ty, floor) => {
        const inFloor = tx >= floor.x && ty >= floor.y && tx < floor.x + floor.width && ty < floor.y + floor.height;
        return inFloor && game.mapTiles[ty]?.[tx] === 0 && !game.mapInteractions.solidAt(tx * t, ty * t, t, t);
    };

    // Patrol only: detection off, player far away. Reports waypoint progress and standstills.
    function patrolReport(floor, guards, ticks) {
        const dirty = ai.checkAgentDetection;
        ai.checkAgentDetection = () => {};
        guards.forEach(resetGuard);
        game.player.x = -9999; game.player.y = -9999;
        const rows = guards.map((a) => ({ visited: new Set([0]), still: 0, maxStill: 0, last: `${a.x},${a.y}`, moved: 0 }));
        for (let k = 0; k < ticks; k++) {
            Date.now = () => k * TICK_MS;
            ai.updateAgents();
            guards.forEach((a, i) => {
                const r = rows[i];
                if (a.patrolPath.length > 1) r.visited.add(a.patrolIndex);
                const pos = `${a.x},${a.y}`;
                if (pos === r.last) { r.still++; r.maxStill = Math.max(r.maxStill, r.still); } else { r.still = 0; r.moved++; r.last = pos; }
            });
        }
        ai.checkAgentDetection = dirty;
        return guards.map((a, i) => ({
            guard: `${a.type}@${tileOf({ x: a.spawnX, y: a.spawnY }).x - floor.x},${tileOf({ x: a.spawnX, y: a.spawnY }).y - floor.y}`,
            waypoints: a.patrolPath.length, visited: rows[i].visited.size, moved: rows[i].moved, maxStillTicks: rows[i].maxStill,
            stationary: a.patrolPath.length <= 1
        }));
    }

    // One spot: reset every guard on the floor, put the player there, step until the first encounter or the tick limit.
    function spotRun(floor, guards, spot, ticks) {
        guards.forEach(resetGuard);
        const p = game.player;
        p.x = spot.x * t; p.y = spot.y * t;
        let encounter = null;
        ai.playEncounterMusic = () => {};
        ai.setPlayerFrozen = (v) => { game.playerFrozen = v; };
        ai.startEncounterDialogue = (a) => { encounter = { guard: guards.indexOf(a), tick }; };
        ai.startAgentCombat = ai.startEncounterDialogue;
        const stat = guards.map(() => ({ detectedAt: null, chasingAt: null, minDist: Infinity }));
        let tick = 0;
        for (; tick < ticks && !encounter; tick++) {
            Date.now = () => tick * TICK_MS;
            ai.updateAgents();
            guards.forEach((a, i) => {
                const s = stat[i];
                if ((a.alerted || a.chasing) && s.detectedAt === null) s.detectedAt = tick;
                if (a.chasing && s.chasingAt === null) s.chasingAt = tick;
                s.minDist = Math.min(s.minDist, Math.hypot(p.x - a.x, p.y - a.y));
            });
        }
        const out = { spot: { kind: spot.kind, x: spot.x - floor.x, y: spot.y - floor.y }, ticks: tick, encounterBy: encounter ? encounter.guard : null };
        out.guards = guards.map((a, i) => ({
            guard: i, detectedAt: stat[i].detectedAt, chasingAt: stat[i].chasingAt,
            minTiles: Math.round(stat[i].minDist / t * 10) / 10,
            reached: stat[i].minDist < t * 1.5, gaveUp: !!(encounter && encounter.guard === i && stat[i].minDist >= t * 1.5)
        }));
        return out;
    }

    // Auto spots for one guard: in line ahead (near, at the edge of its range, just outside it) and behind it.
    function autoSpots(floor, a, gi) {
        const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[a.direction] || [0, 1];
        const g = tileOf({ x: a.spawnX, y: a.spawnY });
        const range = a.detectionRange || 1;
        const picks = [['near', 2, 1], ['edge', range, 1], ['outside', range + 2, 1], ['behind', 3, -1]];
        const spots = [];
        for (const [kind, k, sign] of picks) {
            const sx = g.x + d[0] * k * sign, sy = g.y + d[1] * k * sign;
            if (!walkable(sx, sy, floor)) continue;
            spots.push({ kind, x: sx, y: sy, target: gi });
        }
        return spots;
    }

    // opts: floor (id), ticks (per spot, default 1500), patrolTicks, playerSpots ([[tileX, tileY], ...] floor-local).
    function runGuardSim(opts = {}) {
        const t0 = Date.now();
        const floor = game.rooms.find((f) => f.id === opts.floor);
        if (!floor) throw new Error(`unknown floor '${opts.floor}'`);
        if (game.inCombat) throw new Error('a battle is open');
        const guards = game.agents.filter((a) => a.floor === floor.id && !a.defeated && !a.transient);
        const rec = { name: `ai:${floor.id}`, ok: true, ms: 0, floor: floor.id, guardCount: guards.length, problems: [], patrol: [], spots: [], errors: [], cspViolations: [] };
        if (!guards.length) { rec.ms = Date.now() - t0; return rec; }
        const ticks = opts.ticks || 1500;
        sandbox(floor, () => {
            const longest = Math.max(...guards.map((a) => a.patrolPath.reduce((n, p, i, arr) => n + (i ? Math.hypot(p[0] - arr[i - 1][0], p[1] - arr[i - 1][1]) : 0), 0)));
            rec.patrol = patrolReport(floor, guards, opts.patrolTicks || Math.min(8000, Math.max(900, Math.ceil(longest * 2.2 * t)) + 120));
            const list = opts.playerSpots
                ? opts.playerSpots.map(([x, y]) => ({ kind: 'given', x: floor.x + x, y: floor.y + y, target: null }))
                : guards.flatMap((a, i) => autoSpots(floor, a, i));
            for (const sp of list) {
                const r = spotRun(floor, guards, sp, ticks);
                r.target = sp.target;
                rec.spots.push(r);
            }
        });
        for (const p of rec.patrol) {
            if (!p.stationary && p.visited < p.waypoints) rec.problems.push(`${p.guard}: visited ${p.visited}/${p.waypoints} patrol points`);
            if (!p.stationary && p.maxStillTicks > 240) rec.problems.push(`${p.guard}: stood still ${p.maxStillTicks} ticks on its patrol`);
        }
        for (const s of rec.spots) {
            for (const g of s.guards) {
                const label = `${guards[g.guard].type}@${s.spot.x},${s.spot.y}`;
                if (g.gaveUp) rec.problems.push(`${guards[g.guard].type} #${g.guard} chased but never got close (closest ${g.minTiles} tiles) with player at ${s.spot.kind} spot ${s.spot.x},${s.spot.y}`);
                if (s.target === g.guard && g.chasingAt !== null && s.encounterBy === null) rec.problems.push(`${label}: chase never ended in an encounter within ${s.ticks} ticks`);
            }
            const tg = s.target !== null ? guards[s.target] : null;
            if (tg && tg.patrolPath.length <= 1 && (s.spot.kind === 'near' || s.spot.kind === 'edge') && s.guards[s.target].detectedAt === null) {
                rec.problems.push(`stationary ${tg.type} #${s.target} never spotted the player in line at its ${s.spot.kind} spot ${s.spot.x},${s.spot.y}`);
            }
        }
        rec.summary = {
            patrolOk: rec.patrol.filter((p) => p.stationary || p.visited >= p.waypoints).length,
            spots: rec.spots.length,
            detected: rec.spots.filter((s) => s.target !== null && s.guards[s.target].detectedAt !== null).length,
            encounters: rec.spots.filter((s) => s.encounterBy !== null).length,
            medianTicksToEncounter: median(rec.spots.filter((s) => s.encounterBy !== null).map((s) => s.ticks))
        };
        rec.ok = rec.problems.length === 0;
        rec.ms = Date.now() - t0;
        return rec;
    }

    const median = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : null);

    function runGuardSimAll(opts = {}) {
        return game.rooms.filter((f) => game.agents.some((a) => a.floor === f.id)).map((f) => runGuardSim({ ...opts, floor: f.id }));
    }

    // Calls the real pickEnemyMoveIndex n times per scenario and reports how often each move was chosen.
    function runAIChoices({ enemy = 'derseAgent', n = 2000, seed = 7 } = {}) {
        const t0 = Date.now();
        const moves = ENEMY_MOVES[enemy];
        if (!moves) throw new Error(`unknown enemy '${enemy}'`);
        const cs = game.combatSystem;
        const rec = { name: `aichoice:${enemy}`, ok: true, ms: 0, n, problems: [], scenarios: [], errors: [], cspViolations: [] };
        core.seed(seed);
        try {
            const make = (ehp, php) => {
                const e = cs.initBattler(false, null, { id: enemy, name: enemy });
                const p = cs.initBattler(true, 'opal');
                e.hp = Math.max(1, Math.round(e.maxHp * ehp));
                p.hp = Math.max(1, Math.round(p.maxHp * php));
                return [e, p];
            };
            const tally = (e, p) => {
                const counts = moves.map(() => 0);
                for (let i = 0; i < n; i++) counts[pickEnemyMoveIndex(e, p)]++;
                return counts;
            };
            const scenario = (label, ehp, php, tweak) => {
                const [e, p] = make(ehp, php);
                if (tweak) tweak(e, p);
                const counts = tally(e, p);
                rec.scenarios.push({
                    label,
                    moves: moves.map((m, i) => ({ name: m.name, weight: m.aiWeight ?? 1, kind: m.effect?.type || (m.power ? 'damage' : 'status'), share: Math.round(counts[i] / n * 1000) / 10 }))
                });
                return counts;
            };
            const full = scenario('full HP', 1, 1);
            const enemyLow = scenario('enemy low (25%)', 0.25, 1);
            scenario('player low (20%)', 1, 0.2);
            moves.forEach((m, i) => {
                if (m.effect?.type !== 'heal' && (m.aiWeight ?? 1) >= 0.5 && full[i] === 0) rec.problems.push(`${m.name} (weight ${m.aiWeight ?? 1}) never chosen at full HP in ${n} picks`);
                if (m.effect?.type === 'heal' && !(enemyLow[i] > full[i])) rec.problems.push(`${m.name} (heal) is not chosen more when the enemy is low`);
                if (m.effect?.type === 'statChange') {
                    const self = m.effect.target === 'self';
                    const stage = Object.keys(m.effect.stats)[0];
                    const counts = scenario(`${m.name} saturated`, 1, 1, (e, p) => { (self ? e : p).stages[stage] = 2 * Math.sign(m.effect.stats[stage]); });
                    if (counts[i] > 0) rec.problems.push(`${m.name} still chosen ${counts[i]}x with ${stage} already at +/-2`);
                }
            });
        } catch (e) {
            rec.problems.push(`exception: ${e.message}`);
        } finally { core.seed(null); }
        const base = rec.scenarios[0];
        if (base) rec.note = base.moves.map((m) => `${m.name} ${m.share}%`).join(', ');
        rec.ok = rec.problems.length === 0;
        rec.ms = Date.now() - t0;
        return rec;
    }

    function runAllAIChoices(opts = {}) {
        return Object.keys(ENEMY_MOVES).map((enemy) => runAIChoices({ ...opts, enemy }));
    }

    return { runGuardSim, runGuardSimAll, runAIChoices, runAllAIChoices };
}
