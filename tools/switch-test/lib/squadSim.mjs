// squadSim.mjs: headless party / squad battle simulator for balance (no browser, no UI). It drives the real combat engine
// (PokemonCombatSystem, battleTurnOrder, battleAI, battleSquad) with a plain "sensible player" policy: use the strongest
// damage option, cast the most expensive Fraymotif the charge pays for, focus the enemy with the least HP.
// Used by `node tools/switch-test/lib/squadSim.mjs [trials]` (prints the table in docs/game-switch-battle-core.md) and by
// the party-battle suite's squad checks. Seeded, so a run is reproducible.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Minimal DOM shim, installed BEFORE any game module is imported. The game code reads the DOM at import time
// (e.g. map/mapCharacters.js reads CSS variables through getComputedStyle), and Node has no DOM.
// Everything below is set first, and the game modules are loaded with dynamic import() after it.
globalThis.document ??= {
    documentElement: {}, addEventListener() {}, removeEventListener() {},
    createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} }), body: { appendChild() {} }
};
globalThis.getComputedStyle ??= () => ({ getPropertyValue: () => '' });
// Node 22+ has a built-in localStorage getter that warns when read, so define the property directly instead of reading it.
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true, writable: true });
globalThis.window ??= globalThis;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../public/games/switch/');
const { PokemonCombatSystem } = await import(path.join(root, 'battle/battleCombat.js'));
const { getCombatantData, CHARACTER_STATS } = await import(path.join(root, 'battle/battleCombatData.js'));
const { getFraymotifAbilities } = await import(path.join(root, 'battle/battleFraymotifData.js'));
const { resolveTurnOrder } = await import(path.join(root, 'battle/battleTurnOrder.js'));
const { pickEnemyMoveIndex } = await import(path.join(root, 'battle/battleAI.js'));
const squadModule = await import(path.join(root, 'battle/battleSquad.js'));
const { chooseAllyTarget, squadFightData, SQUAD_HP_SCALE } = squadModule;
// SCALE="2:0.6,3:0.3" overrides the HP scale table for an exploration run (the game uses the table in battleSquad.js).
if (process.env.SCALE) for (const part of process.env.SCALE.split(',')) { const [n, v] = part.split(':'); SQUAD_HP_SCALE[n] = Number(v); }

export const PLAYABLE = ['opal', 'alexis', 'tyson', 'nicholas', 'austine', 'chloe', 'isabela'];

function mulberry32(seed) {
    return () => {
        seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const DAMAGE_RANK = { annihilate: 2, assail: 1.75, assault: 1.5, ambush: 1.2, aggrieve: 1 };

function fakeState(weapons = {}) {
    return {
        characters: {}, questProgress: {}, petGivenToChloe: false, fraymotifsUsed: {},
        getEquippedWeapon: (id) => weapons[id] || null, getWeaponDeck: (id) => (weapons[id] ? [weapons[id]] : null),
        hasInInventory: () => false, partyIds: () => [], getPotion: () => 0, save() {},
        getCurrentCharacter: () => ({ id: 'opal' })
    };
}

// The ally's action: { kind: 'fray', index } | { kind: 'strife', id }
function chooseAction(ally) {
    const locked = ally.statusEffects.crescendoLocked;
    const fray = getFraymotifAbilities(ally.id);
    if (locked) {
        const i = fray.findIndex(a => a.effect && a.effect.type === 'crescendo');
        if (i >= 0) return { kind: 'fray', index: i };
    }
    let best = -1;
    fray.forEach((a, i) => { if (ally.fraymotifCharge >= a.cost && (best < 0 || a.cost > fray[best].cost)) best = i; });
    if (best >= 0) return { kind: 'fray', index: best };
    const damage = ally.moves.filter(o => DAMAGE_RANK[o.id]).sort((a, b) => DAMAGE_RANK[b.id] - DAMAGE_RANK[a.id]);
    return { kind: 'strife', id: (damage[0] || ally.moves[0]).id };
}

// Runs one fight. allyIds: the characters (first is "you"); enemyTypes: the guard and its squad. Returns { won, rounds, hp }.
export function simulate({ allyIds, enemyTypes, hpScale = 1, seed = 1, maxRounds = 80, weapons = {} }) {
    const rng = mulberry32(seed);
    const realRandom = Math.random;
    Math.random = rng;
    try {
        const cs = new PokemonCombatSystem(fakeState(weapons));
        const fight = squadFightData(enemyTypes, getCombatantData, hpScale);
        cs.startCombat(fight[0], { id: allyIds[0] }, { allyIds: allyIds.slice(1), enemies: fight.slice(1) });
        cs.setActors(cs.allies[0], cs.enemies[0]);
        let rounds = 0;
        while (rounds < maxRounds && !cs.allEnemiesDown() && !cs.allAlliesDown()) {
            rounds++;
            const entries = [];
            const cmds = new Map();
            for (const ally of cs.livingAllies()) {
                const target = cs.livingEnemies().sort((a, b) => a.hp - b.hp)[0];
                const act = chooseAction(ally);
                cmds.set(ally, { act, target });
                const fray = act.kind === 'fray' ? getFraymotifAbilities(ally.id)[act.index] : null;
                entries.push({ id: ally.id, side: 'player', battler: ally, foeId: `e${cs.enemies.indexOf(target)}`,
                    action: act.kind === 'fray' ? { type: 'fraymotif', priority: (fray.priority || 0) } : { type: act.id } });
            }
            for (const enemy of cs.livingEnemies()) {
                const targetAlly = chooseAllyTarget(cs.allies, rng);
                const moveIndex = pickEnemyMoveIndex(enemy, targetAlly);
                entries.push({ id: `e${cs.enemies.indexOf(enemy)}`, side: 'enemy', battler: enemy, foeId: targetAlly.id,
                    action: { type: 'move', move: enemy.moves[moveIndex] }, targetAlly, moveIndex });
            }
            const order = resolveTurnOrder(entries, cs.turnOrderContext(), rng);
            for (const e of order) {
                if (e.battler.hp <= 0) continue;
                if (e.side === 'player') {
                    const { act } = cmds.get(e.battler);
                    let target = cmds.get(e.battler).target;
                    if (target.hp <= 0) target = cs.livingEnemies()[Math.floor(rng() * cs.livingEnemies().length)];
                    if (!target) break;
                    cs.setActors(e.battler, target);
                    if (act.kind === 'fray') cs.executeFraymotif(act.index);
                    else cs.executeStrifeOption(act.id, {});
                } else {
                    let target = e.targetAlly;
                    if (target.hp <= 0) target = chooseAllyTarget(cs.allies, rng);
                    if (!target) break;
                    cs.setActors(target, e.battler);
                    cs.executeMove(e.battler, target, e.moveIndex);
                }
                if (cs.allEnemiesDown() || cs.allAlliesDown()) break;
            }
            if (cs.allEnemiesDown() || cs.allAlliesDown()) break;
            cs.handleEndOfTurnSquad();
        }
        const won = cs.allEnemiesDown() && !cs.allAlliesDown();
        return { won, rounds, hp: cs.allies.map(a => Math.max(0, a.hp)), alliesLeft: cs.livingAllies().length };
    } finally {
        Math.random = realRandom;
    }
}

export function winRate(opts, trials = 200) {
    let wins = 0, rounds = 0, left = 0;
    for (let i = 0; i < trials; i++) {
        const r = simulate({ ...opts, seed: 1000 + i });
        if (r.won) { wins++; rounds += r.rounds; left += r.alliesLeft; }
    }
    return { rate: wins / trials, rounds: wins ? rounds / wins : 0, alliesLeft: wins ? left / wins : 0 };
}

export { CHARACTER_STATS };

// ---- CLI: solo and team win rates of every guard in the floor data ----
// `*` marks a character who can reach the guard alone (the map checker's reach, no party). `base` is the same guard fought alone.
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
    const trials = Number(process.argv[2]) || 200;
    const weapons = { isabela: 'chainAxe' };   // the cheap alchemized axe the later fights assume (the plain axe cannot beat an agent)
    const { buildMap } = await import(path.join(root, 'map/mapData.js'));
    const model = await import(path.join(root, 'map/checkMapModel.mjs'));
    const world = buildMap();
    const m = model.indexWorld(world);
    const reachable = Object.fromEntries(PLAYABLE.map((c) => [c, model.reach(m, new Set([c]), false)]));
    const teams = { prospit: ['opal', 'alexis', 'tyson', 'isabela'], derse: ['austine', 'chloe', 'nicholas', 'isabela'] };
    const pct = (r) => `${(r * 100).toFixed(0)}%`.padStart(4);
    console.log(`trials per cell: ${trials}; solo = one character, party = a team of four\n`);
    console.log(`${'floor'.padEnd(6)} ${'fight'.padEnd(40)} ${PLAYABLE.map(c => c.slice(0, 4).padStart(5)).join('')} | prospit derse`);
    for (const a of world.agents) {
        const types = [a.type, ...(a.squad || [])];
        if (types.length < 2) continue;
        const solo = PLAYABLE.map((c) => {
            const r = winRate({ allyIds: [c], enemyTypes: types, hpScale: a.squadHp, weapons }, trials).rate;
            return `${pct(r)}${reachable[c][model.at(m, a)] ? '*' : ' '}`;
        });
        const base = PLAYABLE.map(c => pct(winRate({ allyIds: [c], enemyTypes: [a.type], weapons }, Math.min(trials, 60)).rate));
        const team = Object.values(teams).map(ids => pct(winRate({ allyIds: ids, enemyTypes: types, hpScale: a.squadHp, weapons }, trials).rate));
        const label = types.map(t => t.replace('derse', '').replace('Archagent', 'Arch')).join('+');
        console.log(`${a.floor.padEnd(6)} ${label.padEnd(40)} ${solo.join('')} | ${team.join('   ')}    (alone: ${base.join(' ')})`);
    }
}
