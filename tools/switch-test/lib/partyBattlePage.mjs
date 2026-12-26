// partyBattlePage.mjs: page-side tests of the party / squad battle for the `party-battle` suite (who joins, the command phase with
// targets, retargeting, defeat and victory, HP saved, flight, squad data on the floors). installPartyBattleTests is serialized into
// the game page by Playwright, so it must not use anything from this module's scope. It defines window.__partyBattle = { names(), run(name) };
// run resolves to a result record { name, ok, ms, problems[], errors[], cspViolations[], log[], reload? } like the `turns` tests.

export function installPartyBattleTests() {
    const D = () => window.SwitchDebug;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const SPACE = { key: ' ', code: 'Space', bubbles: true, cancelable: true };
    const key = (k) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, bubbles: true, cancelable: true }));

    async function poll(fn, ms = 5000, every = 30) {
        const t0 = Date.now();
        for (;;) {
            let v;
            try { v = fn(); } catch (_) { v = false; }
            if (v) return v;
            if (Date.now() - t0 >= ms) return null;
            await sleep(every);
        }
    }

    const mods = {};
    async function load() {
        if (mods.squad) return;
        mods.squad = await import('/games/switch/battle/battleSquad.js');
        mods.combat = await import('/games/switch/battle/battleCombat.js');
        mods.data = await import('/games/switch/battle/battleCombatData.js');
        mods.map = await import('/games/switch/map/mapData.js');
    }

    const game = () => D().game;
    const ui = () => D().game.battleUI;
    const cs = () => D().game.combatSystem;
    const ctl = () => D().game.battleController;
    const gs = () => D().game.gameState;

    async function test(name, fn) {
        const dbg = window.__swDbg;
        const rec = { name, ok: false, ms: 0, problems: [], log: [], errors: [], cspViolations: [] };
        const t0 = Date.now(), e0 = dbg.errors.length, c0 = dbg.csp.length, realRandom = Math.random;
        try { await load(); await fn(rec); } catch (e) { rec.problems.push(`exception: ${e.message}`); }
        Math.random = realRandom;
        rec.errors = dbg.errors.slice(e0);
        rec.cspViolations = dbg.csp.slice(c0);
        if (rec.errors.length) rec.problems.push(`${rec.errors.length} page error(s): ${rec.errors[0]}`);
        if (rec.cspViolations.length) rec.problems.push(`${rec.cspViolations.length} CSP violation(s)`);
        rec.ms = Date.now() - t0;
        rec.ok = rec.problems.length === 0;
        return rec;
    }
    const expect = (rec, cond, msg) => { if (!cond) rec.problems.push(msg); };

    function hookLog(rec) {
        const tr = ui().textRenderer, orig = tr.addLogMessage;
        tr.addLogMessage = function (m, ...rest) { rec.log.push(String(m)); return orig.call(this, m, ...rest); };
        return () => { delete tr.addLogMessage; };
    }

    async function click(sel, ms = 8000) {
        const el = await poll(() => { const e = ui().container.querySelector(sel); return e && !ui().buttonCooldownActive ? e : null; }, ms);
        if (!el) throw new Error(`button ${sel} not available (phase ${ui().currentPhase})`);
        el.click();
        return el;
    }

    // Presses SPACE at every prompt until a new command menu is open (phase 'selecting', nobody has chosen yet) or the battle ended.
    async function driveRound(rec, timeoutMs = 60000) {
        const start = Date.now();
        let busy = false, last = 0, stable = 0;
        for (;;) {
            const now = Date.now();
            if (ui().isVictoryOpen()) return { victory: true };
            if (!game().inCombat) return { ended: true };
            if (ui().currentPhase !== 'selecting') busy = true;
            const prompt = document.getElementById('continuePrompt');
            if (prompt && now - last > 120) { document.dispatchEvent(new KeyboardEvent('keydown', SPACE)); last = now; }
            const ready = busy && ui().currentPhase === 'selecting' && !prompt && !ui().textRenderer.isTyping() && ctl().cmds && ctl().cmds.size === 0;
            if (ready) { stable = stable || now; if (now - stable >= 250) return { next: true }; } else stable = 0;
            if (now - start > timeoutMs) { rec.problems.push(`stalled in phase '${ui().currentPhase}'`); rec.reload = true; return { stalled: true }; }
            await sleep(40);
        }
    }

    // Picks the target in the target step: the enemy object, or the first one standing.
    async function pickTarget(enemy) {
        const tm = await poll(() => ui().targetMode, 4000);
        if (!tm) return false;
        const e = enemy && enemy.hp > 0 ? enemy : tm.candidates[0];
        ui().pickTarget(e);
        return true;
    }

    // The command phase for the ally whose menu is open: action id + target enemy (index into cs().enemies).
    async function command(rec, action, targetIdx = 0) {
        await poll(() => ui().currentPhase === 'selecting' && !ui().buttonCooldownActive, 8000);
        await click(`[data-action="${action}"]`);
        if (cs().livingEnemies().length > 1 && mods.squad.strifeNeedsTarget(action)) {
            const asked = await pickTarget(cs().enemies[targetIdx]);
            if (!asked) rec.problems.push(`no target step for ${action} with ${cs().livingEnemies().length} enemies up`);
        }
    }

    async function squadTest(name, opts, body) {
        return test(name, async (rec) => {
            const was = ui().cooldownDuration;
            ui().cooldownDuration = 60;
            D().god(opts.god === false ? false : true);
            const unhook = hookLog(rec);
            try {
                await D().battle({ seed: 1, ...opts });
                await body(rec);
            } finally {
                unhook();
                ui().cooldownDuration = was;
                D().god(true);
                if (game().inCombat) await D().endBattle();
                Object.keys(gs().party).forEach((id) => { delete gs().party[id]; });
                await sleep(150);
            }
        });
    }

    const tests = {};
    const add = (name, fn) => { tests[name] = fn; };

    // -- Squad data and the pure rules --
    add('squads: floor data (types, size, 1F stays 1 vs 1, 2F squads only in the pet wing and the dreamer rooms)', (name) => test(name, async (r) => {
        const world = mods.map.buildMap();
        const known = ['derseGuard', 'derseAgent', 'derseArchagent', 'hb', 'ss', 'dd', 'cd'];
        let upper = 0;
        for (const a of world.agents) {
            const squad = a.squad || [];
            expect(r, Array.isArray(squad), `${a.floor} ${a.type}: squad is not a list`);
            expect(r, squad.every(t => known.includes(t)), `${a.floor} ${a.type}: unknown type in ${squad}`);
            expect(r, squad.length <= 3, `${a.floor} ${a.type}: ${1 + squad.length} enemies`);
            const petWing = a.floor === 'base2' && a.x === 131 && a.y === 10; // the pet wing agent at floor-local (23,2)
            if (petWing) {
                expect(r, a.type === 'derseAgent' && squad.join() === 'derseGuard,derseGuard', `pet wing guard is ${a.type} + ${squad}`);
            } else if (a.floor === 'base1') {
                expect(r, squad.length === 0, `${a.floor} ${a.type} has a squad`);
            } else if (a.floor === 'base2') {
                // The 2F hall stays 1 vs 1; the dreamer rooms (Nicholas's guard x4 fights, Austine's hard pockets) hold squads.
                const inRoom = (world.dreamerRooms || []).some(d => d.floor === 'base2' && a.x >= d.x0 && a.x <= d.x1 && a.y >= d.y0 && a.y <= d.y1);
                expect(r, squad.length === 0 || inRoom, `${a.floor} ${a.type} at (${a.x},${a.y}) has a squad outside the pet wing and the dreamer rooms`);
            } else if (squad.length) upper++;
        }
        expect(r, upper >= 6, `only ${upper} upper-floor encounters have squads`);
        const sizes = new Set(world.agents.filter(a => !['base1', 'base2'].includes(a.floor)).map(a => 1 + (a.squad || []).length));
        expect(r, [...sizes].some(n => n >= 3), 'no upper-floor fight has 3 or more enemies');
        expect(r, world.agents.filter(a => ['hb', 'ss', 'dd', 'cd'].includes(a.type)).some(a => (a.squad || []).length >= 1), 'no boss has a minion');
    }));
    add('squads: HP scale by fight size, lone guards untouched, names', (name) => test(name, async (r) => {
        const { squadFightData, nameDuplicates, SQUAD_HP_SCALE, chooseAllyTarget } = mods.squad;
        const base = mods.data.getCombatantData('derseGuard');
        const one = squadFightData(['derseGuard'], mods.data.getCombatantData);
        expect(r, one.length === 1 && one[0].maxHealth === base.maxHealth, 'a lone guard changed HP');
        const three = squadFightData(['derseAgent', 'derseGuard', 'derseGuard'], mods.data.getCombatantData);
        expect(r, three.length === 3 && three[1].maxHealth === Math.round(base.maxHealth * SQUAD_HP_SCALE[3]), 'a 3-enemy fight did not scale HP');
        expect(r, squadFightData(['derseGuard', 'nonsense'], (t) => (t === 'nonsense' ? null : mods.data.getCombatantData(t))).length === 1, 'an unknown type was kept');
        expect(r, squadFightData(Array(6).fill('derseGuard'), mods.data.getCombatantData).length === 4, 'more than 4 enemies were kept');
        const names = [{ id: 'derseGuard', name: 'Derse Guard' }, { id: 'derseAgent', name: 'Derse Agent' }, { id: 'derseGuard', name: 'Derse Guard' }];
        nameDuplicates(names);
        expect(r, names[0].name === 'Derse Guard A' && names[2].name === 'Derse Guard B' && names[1].name === 'Derse Agent', `names: ${names.map(n => n.name)}`);
        // Targets lean toward the weak: the nearly dead ally is picked far more than the healthy one.
        const allies = [{ hp: 10, maxHp: 100 }, { hp: 100, maxHp: 100 }];
        let low = 0;
        for (let i = 0; i < 1000; i++) if (chooseAllyTarget(allies) === allies[0]) low++;
        expect(r, low > 600 && low < 900, `the weak ally was chosen ${low}/1000 times`);
        expect(r, chooseAllyTarget([{ hp: 0, maxHp: 5 }]) === null, 'a fainted ally was chosen');
    }));

    // -- Who joins --
    add('join: follow + near + same floor joins; wait, far and other floors do not', (name) => test(name, async (r) => {
        await D().switchTo('opal');
        const g = game(), t = g.tileSize, p = g.player;
        const members = ['alexis', 'tyson', 'isabela'];
        Object.keys(gs().party).forEach((id) => { delete gs().party[id]; });
        members.forEach((id) => { gs().party[id] = 'follow'; gs().characters[id] = gs().characters[id] || {}; gs().characters[id].currentHp = 100; });
        const place = (id, dx, dy) => { g.npcs.find(n => n.id === id).position = { x: p.x + dx * t, y: p.y + dy * t }; };
        place('alexis', 2, 0); place('tyson', 5, 0); place('isabela', 5, 5);       // near, near (5.0), far (7.07)
        let ids = mods.squad.pickBattleAllies(g);
        expect(r, ids.join() === 'alexis,tyson', `near followers: ${ids}`);
        gs().party.alexis = 'wait';
        ids = mods.squad.pickBattleAllies(g);
        expect(r, ids.join() === 'tyson', `a waiting member joined: ${ids}`);
        gs().party.alexis = 'follow';
        place('tyson', 6, 1);
        expect(r, !mods.squad.pickBattleAllies(g).includes('tyson'), 'a follower beyond 6 tiles joined');
        place('tyson', 6, 0);
        expect(r, mods.squad.pickBattleAllies(g).includes('tyson'), 'a follower exactly 6 tiles away did not join');
        // Another floor
        const other = g.npcs.find(n => n.id === 'alexis');
        const keep = other.position;
        other.position = { x: 1, y: 1 };
        expect(r, !mods.squad.pickBattleAllies(g).includes('alexis'), 'a member on another floor joined');
        other.position = keep;
        // The real encounter path
        place('alexis', 2, 0); place('tyson', 3, 0); place('isabela', 1, 1);
        await D().battle({ character: 'opal', allies: [], enemy: 'derseGuard', enemyHp: 99999 });
        await D().endBattle();
        Object.keys(gs().party).forEach((id) => { delete gs().party[id]; });
    }));
    add('join: the real encounter takes the near followers, at most 4 allies', (name) => squadTest(name, { character: 'opal', allies: ['alexis', 'tyson', 'isabela'], enemy: 'derseAgent', squad: ['derseGuard'] }, async (r) => {
        expect(r, cs().isSquad && cs().allies.map(a => a.id).join() === 'opal,alexis,tyson,isabela', `allies: ${cs().allies.map(a => a.id)}`);
        expect(r, cs().enemies.length === 2, `enemies: ${cs().enemies.length}`);
        expect(r, ui().squadView && ui().container.querySelectorAll('.sq-slot.sq-ally').length === 4 && ui().container.querySelectorAll('.sq-slot.sq-enemy').length === 2, 'the allies and enemies are not all on the stage');
        expect(r, ui().container.querySelectorAll('.sq-ally.sq-mark').length === 1, 'the commanded ally is not marked');
        expect(r, !/style\s*=/.test(ui().renderSquadBanner() + ui().renderBattleField(cs().player, cs().enemy)), 'a style attribute is written from an HTML string (CSP)');
    }));
    add('join: 1 vs 1 stays a plain battle (no squad view, no target step)', (name) => squadTest(name, { character: 'opal', enemy: 'derseGuard', enemyHp: 99999 }, async (r) => {
        expect(r, !cs().isSquad && cs().allies.length === 1 && cs().enemies.length === 1, 'a 1 vs 1 became a squad');
        expect(r, !ui().squadView && !ui().container.querySelector('.sq-slot, .roster, .sq-banner'), 'squad elements drawn in a 1 vs 1');
        await click('[data-action="aggrieve"]');
        await sleep(300);
        expect(r, !ui().targetMode && ui().currentPhase !== 'target', 'a target step opened in a 1 vs 1');
        await driveRound(r);
    }));
    add('join: two allies against one enemy ask no target', (name) => squadTest(name, { character: 'opal', allies: ['alexis'], enemy: 'derseGuard', enemyHp: 99999 }, async (r) => {
        await click('[data-action="aggrieve"]');
        await sleep(300);
        expect(r, !ui().targetMode, 'a target step opened with one enemy');
        expect(r, cs().player.id === 'alexis', `the second ally's menu did not open (${cs().player.id})`);
        await click('[data-action="aggrieve"]');
        const d = await driveRound(r);
        expect(r, d.next || d.victory, 'the round did not finish');
        expect(r, r.log.filter(l => /aggrieved with|used AGGRIEVE/.test(l)).length >= 2, 'not every combatant acted');
    }));

    // -- The command phase --
    add('command: 2 vs 3 with targets, keys, Escape, and a log naming actor and target', (name) => squadTest(name, { character: 'opal', allies: ['alexis'], enemy: 'derseAgent', squad: ['derseGuard', 'derseGuard'] }, async (r) => {
        const e = cs().enemies;
        e.forEach(x => { x.maxHp = x.hp = 9999; });
        await click('[data-action="aggrieve"]');
        expect(r, !!(await poll(() => ui().targetMode)), 'no target step with three enemies');
        expect(r, cs().enemy === e[0], 'the target did not start on the first enemy');
        key('ArrowRight');
        expect(r, cs().enemy === e[1], `ArrowRight moved to ${cs().enemy.name}`);
        key('ArrowLeft');
        expect(r, cs().enemy === e[0], `ArrowLeft moved to ${cs().enemy.name}`);
        key('ArrowRight'); key('ArrowRight');
        expect(r, cs().enemy === e[2], 'two lefts did not reach the last enemy');
        expect(r, ui().container.querySelectorAll('.sq-enemy.sq-mark').length === 1, 'the targeted enemy is not marked');
        key('Escape');
        await poll(() => !ui().targetMode && ui().currentPhase === 'selecting');
        expect(r, cs().player.id === 'opal' && ctl().cmds.size === 0, 'Escape in the target step did not return to the same ally');
        await click('[data-action="aggrieve"]');
        await poll(() => ui().targetMode);
        key('ArrowRight');                        // Opal -> Guard A
        key('Enter');
        await poll(() => cs().player.id === 'alexis');
        expect(r, cs().player.id === 'alexis' && ctl().cmds.size === 1, 'the second ally was not asked');
        key('Escape');                            // back to Opal
        await poll(() => cs().player.id === 'opal');
        expect(r, cs().player.id === 'opal' && ctl().cmds.size === 0, 'Escape did not go back to the previous ally');
        await click('[data-action="aggrieve"]');
        await poll(() => ui().targetMode);
        key('ArrowRight'); key('Enter');          // Opal -> Guard A
        await poll(() => cs().player.id === 'alexis');
        await click('[data-action="aggrieve"]');
        await poll(() => ui().targetMode);
        key('ArrowRight'); key('Enter');  // Alexis starts on Opal's pick (Guard A), one step right is Guard B
        const hp0 = e.map(x => x.hp);
        const d = await driveRound(r);
        expect(r, d.next, 'the round did not finish');
        expect(r, e[1].hp < hp0[1], 'the chosen target (Guard A) took no damage');
        expect(r, e[2].hp < hp0[2], 'the second ally\'s target (Guard B) took no damage');
        expect(r, r.log.some(l => /^opal .* on Derse ?Guard A/i.test(l)), 'no log line names Opal and Guard A');
        expect(r, r.log.some(l => /alexis .* on Derse ?Guard B/i.test(l)), 'no log line names Alexis and Guard B');
        expect(r, r.log.some(l => /^Derse ?Agent .* on (opal|alexis)/i.test(l) || /^Derse ?Guard [AB] .* on (opal|alexis)/i.test(l)), 'no enemy log line names its target');
        expect(r, cs().player.id === 'opal' && ctl().cmds.size === 0, 'the next round did not start with the first ally');
    }));
    add('command: 4 vs 4 resolves all eight actions in one round', (name) => squadTest(name, { character: 'opal', allies: ['alexis', 'tyson', 'isabela'], enemy: 'derseArchagent', squad: ['derseAgent', 'derseGuard', 'derseGuard'] }, async (r) => {
        cs().enemies.forEach(x => { x.maxHp = x.hp = 99999; });
        for (let i = 0; i < 4; i++) await command(r, 'aggrieve', i % 4);
        expect(r, ctl().turn && ctl().turn.squad || ui().currentPhase !== 'selecting', 'the round did not start after the fourth command');
        const order = ctl().lastTurnOrder;
        expect(r, order && order.length === 8 && order.filter(s => s === 'player').length === 4 && order.filter(s => s === 'enemy').length === 4, `turn order ${JSON.stringify(order)}`);
        const d = await driveRound(r);
        expect(r, d.next, 'the round did not finish');
        const acted = new Set(r.log.filter(l => /aggrieved with|used /.test(l)).map(l => l.split(' ')[0]));
        ['opal', 'alexis', 'tyson', 'isabela'].forEach(id => expect(r, [...acted].some(a => a.toLowerCase() === id), `${id} never acted`));
    }));
    add('command: a target that fainted is replaced by a random living enemy', (name) => squadTest(name, { character: 'opal', allies: ['alexis'], enemy: 'derseAgent', squad: ['derseGuard'] }, async (r) => {
        const [a, b] = cs().enemies;
        a.maxHp = a.hp = 99999; b.maxHp = b.hp = 99999;
        const [opal, alexis] = cs().allies;
        opal.speed = 99999; alexis.speed = 1; a.speed = 1; b.speed = 1;
        cs().allies.forEach(x => { x.weapon = 'fist'; });
        await command(r, 'aggrieve', 1);          // Opal -> the guard
        await command(r, 'aggrieve', 1);          // Alexis -> the guard too
        // The guard faints under the first hit: set it to 1 HP now that the commands are in.
        b.hp = 1;
        const d = await driveRound(r);
        expect(r, b.hp <= 0, 'the first hit did not fell the guard');
        expect(r, r.log.some(l => /alexis turns on Derse ?Agent/i.test(l)), `no retarget line: ${r.log.filter(l => /turns on/.test(l))}`);
        expect(r, a.hp < 99999, 'the second ally\'s hit did not land on the other enemy');
        expect(r, d.next || d.victory, 'the round did not finish');
    }));
    add('command: an enemy whose target fainted first turns on another living ally', (name) => squadTest(name, { character: 'opal', allies: ['alexis'], enemy: 'derseAgent', squad: ['derseGuard'], god: false }, async (r) => {
        const bc = ctl(), realRandom = Math.random;
        const origLoses = bc._playerLoses;
        bc._playerLoses = () => { cs().inCombat = false; };
        try {
            const [e1, e2] = cs().enemies;
            const smash = [{ name: 'Smash', type: 'physical', power: 9999, accuracy: null }];
            e1.moves = smash.map(m => ({ ...m })); e2.moves = smash.map(m => ({ ...m }));
            e1.maxHp = e1.hp = e2.maxHp = e2.hp = 99999;
            e1.speed = 99999; e2.speed = 50000;
            cs().allies.forEach(a => { a.speed = 1; a.hp = a.maxHp; });
            Math.random = () => 0;              // every enemy picks the first ally, so both aim at Opal
            await command(r, 'aggrieve', 0);
            await command(r, 'aggrieve', 0);
            await poll(() => r.log.some(l => /turns on/.test(l)), 30000, 100);
            expect(r, r.log.some(l => /^Derse ?Guard turns on alexis/i.test(l)), `no retarget line: ${r.log.filter(l => /turns on|fainted/.test(l))}`);
            expect(r, r.log.some(l => /opal fainted/i.test(l)), 'Opal did not faint first');
        } finally { bc._playerLoses = origLoses; Math.random = realRandom; }
    }));
    add('command: fainted ally is skipped, and the fight is lost only when all fall', (name) => squadTest(name, { character: 'opal', allies: ['alexis'], enemy: 'derseAgent', squad: ['derseGuard'], god: false }, async (r) => {
        const bc = ctl();
        const loses = [];
        const orig = bc._playerLoses;
        bc._playerLoses = () => { loses.push(1); cs().inCombat = false; };
        try {
            const [opal, alexis] = cs().allies;
            opal.hp = 0;
            expect(r, bc._allyDown(opal) === false && loses.length === 0, 'one fainted ally lost the fight');
            alexis.hp = 0;
            expect(r, bc._allyDown(alexis) === true && loses.length === 1, 'all allies fainted but the fight was not lost');
            expect(r, cs().allAlliesDown() && !cs().allEnemiesDown(), 'side bookkeeping wrong');
            // A real round: Opal at 0 HP never gets a menu.
            cs().inCombat = true; opal.hp = 0; alexis.hp = 500; loses.length = 0;
            bc.cmds = new Map();
            bc._beginSquadRound();
            await sleep(200);
            expect(r, cs().player === alexis, `the fainted ally was asked (${cs().player.id})`);
        } finally { bc._playerLoses = orig; }
    }));
    add('end: victory saves every ally\'s HP and charge, a fainted ally gets up at 1 HP', (name) => squadTest(name, { character: 'opal', allies: ['alexis'], enemy: 'derseGuard', squad: ['derseGuard'] }, async (r) => {
        const [opal, alexis] = cs().allies;
        cs().enemies.forEach(x => { x.hp = 1; });
        opal.hp = 200; opal.fraymotifCharge = 420; alexis.hp = 0; alexis.fraymotifCharge = 310;
        const xpBefore = { opal: gs().xp.opal || 0, alexis: gs().xp.alexis || 0 };
        // Alexis is fainted, so Opal's command alone starts each round. Two guards at 1 HP fall within a few rounds.
        let won = false;
        for (let round = 0; round < 6 && !won; round++) {
            await command(r, 'aggrieve', 0);
            won = !!(await driveRound(r)).victory;
        }
        const d = won;
        expect(r, !!d, 'no victory panel');
        ui().dismissVictory();
        await poll(() => !game().inCombat, 8000);
        const c = gs().characters;
        expect(r, c.opal.currentHp > 0 && c.opal.currentHp <= 200, `Opal's HP saved as ${c.opal.currentHp}`);
        expect(r, c.alexis.currentHp === 1, `the fainted ally was left at ${c.alexis.currentHp} HP`);
        expect(r, c.alexis.fraymotifCharge === 310, `Alexis's charge saved as ${c.alexis.fraymotifCharge}`);
        expect(r, c.opal.fraymotifCharge >= 420, `Opal's charge saved as ${c.opal.fraymotifCharge}`);
        await sleep(300);
        // Transient guards do not award XP (see GameOrchestrator), so only check that the summary path ran without error.
        expect(r, !game().awaitingEnding, 'a win started the failure ending');
    }));
    add('end: APPARATE takes the whole party out, HP kept, no defeat', (name) => squadTest(name, { character: 'opal', allies: ['alexis'], enemy: 'derseAgent', squad: ['derseGuard'] }, async (r) => {
        const [opal, alexis] = cs().allies;
        alexis.hp = 123;
        cs().enemies.forEach(x => { x.maxHp = x.hp = 99999; });
        let defeats = 0;
        const orig = ctl().endCombat.bind(ctl());
        ctl().endCombat = (won, reset) => { if (!won && !reset) defeats++; return orig(won, reset); };
        try {
            await command(r, 'apparate', 0);
            await command(r, 'aggrieve', 0);
            const ended = await poll(() => !game().inCombat, 40000, 100);
            expect(r, !!ended, 'the battle did not end');
            expect(r, defeats === 0 && !game().awaitingEnding, 'a flight counted as a defeat');
            expect(r, gs().characters.alexis.currentHp === 123, `Alexis's HP after the flight: ${gs().characters.alexis.currentHp}`);
            const home = game().player, npc = game().npcs.find(n => n.id === 'alexis');
            const dist = Math.hypot(npc.position.x - home.x, npc.position.y - home.y) / game().tileSize;
            expect(r, dist <= 6, `Alexis was left ${dist.toFixed(1)} tiles from the party after the flight`);
        } finally { delete ctl().endCombat; }
    }));

    // -- The engine in a squad --
    add('engine: AMELIORATE clears the team\'s lowered stats, keeps boosts, heals nothing, needs no amulet', (name) => test(name, async (r) => {
        const state = game().gameState;
        const couldUse = state.canUseItem.bind(state);
        state.canUseItem = (id, item) => item !== 'ability_amulet' && couldUse(id, item);
        try {
            const c = new mods.combat.PokemonCombatSystem(state);
            c.startCombat({ id: 'derseAgent', name: 'A', health: 9999, maxHealth: 9999 }, { id: 'chloe' }, { allyIds: ['alexis', 'tyson'], enemies: [] });
            const [chloe, alexis, tyson] = c.allies;
            c.enemyActing = true;
            c.setActors(alexis, c.enemies[0]); c.changeStats(alexis, { attack: -2, speed: -1 });
            c.setActors(tyson, c.enemies[0]); c.changeStats(tyson, { defense: -1 });
            c.enemyActing = false;
            c.changeStats(tyson, { attack: 1 });
            c.setActors(chloe, c.enemies[0]); c.changeStats(chloe, { speed: -1 });
            alexis.hp = 100;
            const res = c.executeStrifeOption('ameliorate', {});
            expect(r, res.success, `AMELIORATE failed: ${res.messages}`);
            for (const a of [chloe, alexis, tyson]) {
                const low = Object.entries(a.stages).filter(([, v]) => v < 0);
                expect(r, low.length === 0, `${a.id} still has lowered stats: ${JSON.stringify(low)}`);
                expect(r, !(a.stageModifiers || []).some((m) => m.stages < 0), `${a.id} kept a negative stage timer`);
            }
            expect(r, tyson.stages.attack === 1, `Tyson's ATK boost became ${tyson.stages.attack}`);
            expect(r, alexis.hp === 100, `AMELIORATE healed Alexis to ${alexis.hp}`);
            expect(r, !chloe.statusEffects.ameliorate, 'AMELIORATE still starts a regeneration');
            expect(r, /Chloe/.test(res.messages.join(' ')) && /Alexis/.test(res.messages.join(' ')), `the restored allies are not named: ${res.messages}`);
        } finally { state.canUseItem = couldUse; }
    }));
    add('engine: ball and chain wind-up (Tyson ABSTAIN, Alexis AVENGE): x3 next turn only, AVENGE always blocks and does not counter', (name) => test(name, async (r) => {
        Math.random = () => 0.5;
        const c = new mods.combat.PokemonCombatSystem(game().gameState);
        c.startCombat({ id: 'derseAgent', name: 'A', health: 9999, maxHealth: 9999 }, { id: 'tyson' }, { allyIds: ['alexis'], enemies: [] });
        const [tyson, alexis] = c.allies;
        const enemy = c.enemies[0];
        c.setActors(tyson, enemy);
        const base = c.calculateWeaponDamage(tyson, enemy, 95, 1, false);
        c.executeStrifeOption('abstain', {});
        expect(r, c.calculateWeaponDamage(tyson, enemy, 95, 1, false) === base, 'ABSTAIN\'s own turn is already tripled');
        c.handleEndOfTurn({ part: 'ally' });
        const tripled = c.calculateWeaponDamage(tyson, enemy, 95, 1, false);
        expect(r, tripled === base * 3, `next turn: ${tripled}, expected ${base * 3}`);
        c.handleEndOfTurn({ part: 'ally' });
        expect(r, c.calculateWeaponDamage(tyson, enemy, 95, 1, false) === base, 'the wind-up lasted past its turn');
        // Alexis with the stolen Inferior Ball and Chain: AVENGE works even as a 3rd block in a row, blocks 50, no counter.
        alexis.weapon = 'inferiorBallAndChain';
        c.setActors(alexis, enemy);
        c.blockStreak = 2;
        Math.random = () => 0.99;
        const res = c.executeStrifeOption('avenge', {});
        expect(r, res.success && !res.blockFailed, `AVENGE with the ball and chain failed: ${res.messages}`);
        expect(r, alexis.statusEffects.avenge?.remaining === 50 && alexis.statusEffects.avenge?.noCounter, `avenge state ${JSON.stringify(alexis.statusEffects.avenge)}`);
        expect(r, alexis.statusEffects.windUp?.phase === 'winding', 'AVENGE with the ball and chain did not wind up');
        alexis.speed = 99999;
        const out = { messages: [] };
        c.counterAfterAvenge(alexis, enemy, out);
        expect(r, !out.counter, 'AVENGE with the ball and chain countered');
        // With another weapon the old rule stands: a 3rd block in a row fails and nothing winds up.
        alexis.weapon = 'whip';
        delete alexis.statusEffects.windUp;
        c.blockStreak = 2;
        const res2 = c.executeStrifeOption('avenge', {});
        expect(r, res2.blockFailed, 'a 3rd AVENGE in a row with the whip did not fail');
        expect(r, !alexis.statusEffects.windUp, 'AVENGE with the whip wound up');
    }));
    add('engine: Opportunist and Tactician work per their own action, retarget and per-ally state', (name) => test(name, async (r) => {
        Math.random = () => 0.5;
        const c = new mods.combat.PokemonCombatSystem(game().gameState);
        c.startCombat({ id: 'derseAgent', name: 'A', health: 9999, maxHealth: 9999 }, { id: 'alexis' },
            { allyIds: ['austine', 'opal'], enemies: [{ id: 'derseGuard', name: 'G', health: 9999, maxHealth: 9999 }] });
        const [alexis, austine, opal] = c.allies;
        const [agent, guard] = c.enemies;
        c.setActors(alexis, guard);
        c.executeStrifeOption('antagonize', {});
        expect(r, alexis.stages.attack === 1, `Alexis's Opportunist gave ${alexis.stages.attack}`);
        expect(r, austine.stages.attack === 0 && opal.stages.attack === 0, 'Opportunist leaked to another ally');
        expect(r, guard.statusEffects.confused || guard.statusEffects.confusion || Object.keys(guard.statusEffects).length > 0, 'the target was not confused');
        expect(r, Object.keys(agent.statusEffects).length === 0 && agent.stages.attack === 0, 'the other enemy was affected');
        c.setActors(austine, agent);
        const before = agent.stages.attack;
        c.executeStrifeOption('accost', {});
        // Tactician only makes Austine's own stat RAISES bigger; a drop she causes is not changed.
        expect(r, agent.stages.attack - before <= -2 || agent.stages.defense <= -2 || agent.stages.attack < before, `Austine's stat change on the target: ${JSON.stringify(agent.stages)}`);
        expect(r, guard.stages.defense === 0, 'Austine\'s change hit the wrong enemy');
        expect(r, alexis.stages.attack === 1, 'Austine\'s action changed Alexis (Opportunist must only react to Alexis\'s own actions)');
        // Per-ally block streak travels with the ally.
        c.setActors(opal, guard);
        c.blockStreak = 2;
        c.setActors(alexis, guard);
        expect(r, c.blockStreak === 0, 'the block streak leaked between allies');
        c.setActors(opal, guard);
        expect(r, c.blockStreak === 2, 'Opal lost her own block streak');
    }));
    add('save: a squad fight stores allies and squad, an old save without them is a 1 vs 1', (name) => squadTest(name, { character: 'opal', allies: ['alexis'], enemy: 'derseAgent', squad: ['derseGuard'] }, async (r) => {
        cs().enemies.forEach(x => { x.maxHp = x.hp = 99999; });
        await command(r, 'aggrieve', 0);
        await command(r, 'aggrieve', 1);
        await driveRound(r);
        const pc = gs().pendingCombat;
        expect(r, pc && Array.isArray(pc.allyIds) && pc.allyIds.join() === 'alexis', `pendingCombat.allyIds ${pc && pc.allyIds}`);
        expect(r, pc && Array.isArray(pc.squadEnemies) && pc.squadEnemies.length === 1 && pc.squadEnemies[0].id === 'derseGuard', 'pendingCombat.squadEnemies missing');
        expect(r, pc && typeof pc.enemyHp === 'number' && typeof pc.playerHp === 'number', 'the 1 vs 1 fields are gone');
        const copy = JSON.parse(JSON.stringify(pc));
        expect(r, copy.agentKey === pc.agentKey, 'pendingCombat does not survive JSON');
    }));

    // -- The squad stage: everyone on it at once, zoomed out (battleUIParty.js, css/switch-battle-party.css) --
    const rectOf = (el) => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height, cx: b.left + b.width / 2, cy: b.top + b.height / 2 }; };
    const overlaps = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
    const slotEl = (kind, i) => ui().container.querySelector(`.sq-slot[data-side="${kind}"][data-slot="${i}"]`);
    const unitEl = (kind, i) => slotEl(kind, i)?.querySelector('.sq-unit');

    function checkStage(r, nAllies, nEnemies) {
        const c = ui().container, box = c.getBoundingClientRect();
        const slots = [...c.querySelectorAll('.sq-slot')];
        expect(r, slots.filter(s => s.dataset.side === 'ally').length === nAllies && slots.filter(s => s.dataset.side === 'enemy').length === nEnemies, `stage holds ${slots.length} battlers, expected ${nAllies}+${nEnemies}`);
        expect(r, !c.querySelector('.roster, .roster-card'), 'the old card row is still drawn');
        const units = slots.map(s => ({ s, u: rectOf(s.querySelector('.sq-unit')), w: rectOf(s) }));
        units.forEach(({ s, u, w }) => {
            const id = `${s.dataset.side} ${s.dataset.slot}`;
            expect(r, u.w > 20 && u.h > 20, `${id}: sprite box is ${u.w}x${u.h}`);
            expect(r, u.l >= box.left - 1 && u.r <= box.right + 1 && u.t >= box.top - 1 && w.b <= box.bottom + 1, `${id}: not inside the stage`);
            expect(r, s.querySelector('img.battle-sprite-img') && s.querySelector('img').complete, `${id}: sprite image missing`);
            expect(r, !!s.querySelector('.hp-current') && !!s.querySelector('.sq-name'), `${id}: no HP pill or name`);
        });
        for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) {
            expect(r, !overlaps(units[i].u, units[j].u), `sprites overlap: ${units[i].s.dataset.side}${units[i].s.dataset.slot} and ${units[j].s.dataset.side}${units[j].s.dataset.slot}`);
            expect(r, !overlaps(units[i].w, units[j].w), `slots (sprite + HP) overlap: ${units[i].s.dataset.side}${units[i].s.dataset.slot} and ${units[j].s.dataset.side}${units[j].s.dataset.slot}`);
        }
        const allyR = Math.max(...units.filter(x => x.s.dataset.side === 'ally').map(x => x.u.r));
        const enemyL = Math.min(...units.filter(x => x.s.dataset.side === 'enemy').map(x => x.u.l));
        expect(r, allyR < enemyL, 'the two groups are not on their own sides');
        const big = c.querySelector('.battle-sprite-img').getBoundingClientRect().width / (box.width / c.offsetWidth);
        expect(r, big < 128 * 0.7, `sprites are ${big.toFixed(0)} px wide (not zoomed out from 128)`);
    }
    add('stage: 4 vs 4 are all on the stage at once, no overlap, all inside', (name) => squadTest(name, { character: 'opal', allies: ['alexis', 'tyson', 'isabela'], enemy: 'derseArchagent', squad: ['derseAgent', 'derseGuard', 'derseGuard'] }, async (r) => {
        checkStage(r, 4, 4);
        expect(r, ui().container.querySelectorAll('.sq-slot.sq-ally .sq-sprite, .sq-slot.sq-ally .player-sprite').length === 4, 'an ally sprite is missing');
        // The acting pair carries the 1 vs 1 classes, so the effects find it; nobody else does.
        expect(r, ui().container.querySelectorAll('.player-sprite-container').length === 1 && ui().container.querySelectorAll('.enemy-sprite-container').length === 1, 'more than one battler per side carries the acting classes');
        expect(r, !/style\s*=/.test(ui().renderSquadField() + ui().renderSquadBanner()), 'a style attribute is written from an HTML string (CSP)');
        // The map guard (enemy slot 0) stands in front: nearest the allies and on the front row.
        const g = rectOf(unitEl('enemy', 0)), others = [1, 2, 3].map(i => rectOf(unitEl('enemy', i)));
        expect(r, others.every(o => g.l < o.l) && others.some(o => g.b > o.b), 'the map guard is not at the front');
        const o0 = rectOf(unitEl('ally', 0));
        expect(r, [1, 2, 3].every(i => rectOf(unitEl('ally', i)).l < o0.l), 'the first ally is not nearest the enemy');
        // Still true after a re-render and in the target step.
        ui().render();
        checkStage(r, 4, 4);
        await click('[data-action="aggrieve"]');
        await poll(() => ui().targetMode);
        checkStage(r, 4, 4);
        key('Escape');
    }));
    add('stage: 2 vs 3 are all on the stage at once, no overlap, all inside', (name) => squadTest(name, { character: 'opal', allies: ['alexis'], enemy: 'derseAgent', squad: ['derseGuard', 'derseGuard'] }, async (r) => {
        checkStage(r, 2, 3);
    }));
    add('stage: each battler\'s HP pill matches its HP after a hit', (name) => squadTest(name, { character: 'opal', allies: ['alexis'], enemy: 'derseAgent', squad: ['derseGuard'] }, async (r) => {
        const pill = (kind, i) => { const el = slotEl(kind, i); return el.querySelector('.hp-current').getBoundingClientRect().width / el.querySelector('.hp-track').getBoundingClientRect().width; };
        const checkAll = (when) => {
            [['ally', cs().allies], ['enemy', cs().enemies]].forEach(([kind, list]) => list.forEach((b, i) => {
                const want = Math.max(0, b.hp / b.maxHp), got = pill(kind, i);
                expect(r, Math.abs(got - want) < 0.03, `${when}: ${kind} ${i} (${b.name || b.id}) pill ${got.toFixed(2)} but HP is ${b.hp}/${b.maxHp} = ${want.toFixed(2)}`);
            }));
        };
        cs().enemies.forEach(x => { x.maxHp = 400; x.hp = 400; });
        ui().render();
        await sleep(700);
        checkAll('full');
        const hp0 = cs().enemies.map(e => e.hp);
        await command(r, 'aggrieve', 1);
        await command(r, 'aggrieve', 1);
        await driveRound(r);
        await sleep(900);
        expect(r, cs().enemies[1].hp < hp0[1], 'the target took no damage');
        const hurt = [...cs().allies, ...cs().enemies].filter(b => b.hp < b.maxHp).length;
        expect(r, hurt >= 1, 'nobody was hurt');
        checkAll('after the round');
        expect(r, pill('enemy', 1) < 0.98, 'the hit enemy\'s pill did not shrink');
        expect(r, Math.abs(pill('enemy', 0) - cs().enemies[0].hp / cs().enemies[0].maxHp) < 0.03, 'the other enemy\'s pill is wrong');
    }));
    add('stage: the markers follow the commanded ally and the target', (name) => squadTest(name, { character: 'opal', allies: ['alexis', 'tyson'], enemy: 'derseAgent', squad: ['derseGuard', 'derseGuard'] }, async (r) => {
        const e = cs().enemies;
        e.forEach(x => { x.maxHp = x.hp = 99999; });
        const marked = (kind) => [...ui().container.querySelectorAll(`.sq-${kind}.sq-mark`)].map(el => Number(el.dataset.slot));
        // The pixel markers: a chevron over the commanded ally, a reticle on the targeted enemy (css/switch-battle-party.css).
        const arrow = (kind, i) => { const a = slotEl(kind, i).querySelector(kind === 'ally' ? '.sq-arrow' : '.sq-reticle'); return getComputedStyle(a).display !== 'none' && a.getBoundingClientRect().width > 0; };
        const markOf = (kind, i) => getComputedStyle(slotEl(kind, i)).getPropertyValue('--sq-mark').trim();
        const { chargeColor } = await import('/games/switch/battle/fraymotifStyle.js');
        expect(r, marked('ally').join() === '0' && arrow('ally', 0), `menu: ally marks ${marked('ally')}`);
        expect(r, marked('enemy').length === 0, 'an enemy is marked while the menu is open');
        expect(r, markOf('ally', 0) === chargeColor('opal'), `the ally marker is ${markOf('ally', 0)}, not Opal's colour ${chargeColor('opal')}`);
        expect(r, getComputedStyle(slotEl('ally', 0).querySelector('.sq-arrow'), '::before').backgroundColor !== 'rgba(0, 0, 0, 0)', 'the chevron has no colour');
        await click('[data-action="aggrieve"]');
        await poll(() => ui().targetMode);
        expect(r, marked('enemy').join() === '0' && arrow('enemy', 0), `target step: enemy marks ${marked('enemy')}`);
        expect(r, markOf('enemy', 0) === '#ff1744', `the enemy marker is ${markOf('enemy', 0)}, not red`);
        expect(r, getComputedStyle(slotEl('enemy', 0).querySelector('.sq-arrow')).display === 'none', 'the targeted enemy shows the ally chevron');
        expect(r, marked('ally').join() === '0', 'the commanded ally lost its marker in the target step');
        key('ArrowRight');
        expect(r, marked('enemy').join() === '1', `ArrowRight: enemy marks ${marked('enemy')}`);
        key('ArrowRight');
        expect(r, marked('enemy').join() === '2', `ArrowRight x2: enemy marks ${marked('enemy')}`);
        key('ArrowLeft'); key('ArrowLeft');
        expect(r, marked('enemy').join() === '0', `back: enemy marks ${marked('enemy')}`);
        key('ArrowDown');                                    // S / D / Down also go on, W / A / Up back
        key('d');
        expect(r, marked('enemy').join() === '2', `Down, D: enemy marks ${marked('enemy')}`);
        key('w'); key('a');
        expect(r, marked('enemy').join() === '0', `W, A: enemy marks ${marked('enemy')}`);
        key('Enter');
        await poll(() => cs().player.id === 'alexis' && ui().currentPhase === 'selecting');
        expect(r, marked('ally').join() === '1', `second ally's menu: ally marks ${marked('ally')}`);
        expect(r, marked('enemy').length === 0, 'an enemy is marked at the next ally\'s menu');
        key('Escape');
        await poll(() => cs().player.id === 'opal');
        expect(r, marked('ally').join() === '0', `Escape back: ally marks ${marked('ally')}`);
    }));
    add('stage: a click on an enemy sprite in the target step picks it', (name) => squadTest(name, { character: 'opal', allies: ['alexis'], enemy: 'derseAgent', squad: ['derseGuard', 'derseGuard'] }, async (r) => {
        const e = cs().enemies;
        e.forEach(x => { x.maxHp = x.hp = 99999; });
        await click('[data-action="aggrieve"]');
        await poll(() => ui().targetMode);
        const img = unitEl('enemy', 2).querySelector('img'), b = rectOf(img);
        // What is under the pointer at the sprite's centre must be that sprite (nothing covers it).
        const hit = document.elementFromPoint(b.cx, b.cy);
        expect(r, !!hit && slotEl('enemy', 2).contains(hit), `the point over enemy 2 hits ${hit && (hit.className || hit.tagName)}`);
        hit.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: b.cx, clientY: b.cy }));
        await poll(() => !ui().targetMode, 3000);
        expect(r, !ui().targetMode, 'the click did not end the target step');
        expect(r, ctl().cmds.size === 1 && [...ctl().cmds.values()][0] && cs().player.id === 'alexis', 'the next ally was not asked after the click');
        // Alexis's menu: the pick of Opal is her default; the stored target is the clicked enemy.
        const stored = JSON.stringify([...ctl().cmds.values()][0], (k, v) => (k === 'target' || k === 'enemy') ? (v && v.name) : (typeof v === 'object' && v ? v : v));
        expect(r, /Derse ?Guard B/.test(stored), `Opal's stored command does not aim at the clicked enemy: ${stored.slice(0, 200)}`);
        // A fainted enemy takes no click.
        await click('[data-action="aggrieve"]');
        await poll(() => ui().targetMode);
        expect(r, getComputedStyle(slotEl('enemy', 0)).pointerEvents === 'auto' && getComputedStyle(slotEl('ally', 0)).pointerEvents === 'none', 'only enemies take the click');
        key('Escape');
    }));
    add('stage: an attack animation runs from the actor to the target on the stage', (name) => squadTest(name, { character: 'opal', allies: ['alexis', 'tyson'], enemy: 'derseAgent', squad: ['derseGuard', 'derseGuard'] }, async (r) => {
        cs().enemies.forEach(x => { x.maxHp = x.hp = 99999; });
        const near = (a, b, slack) => Math.hypot(a.cx - b.cx, a.cy - b.cy) <= slack;
        for (const [label, actor, target, byPlayer, move] of [
            ['ally 2 hits enemy 2 (melee)', cs().allies[2], cs().enemies[2], true, { type: 'physical', power: 40 }],
            ['enemy 1 hits ally 1 (melee)', cs().allies[1], cs().enemies[1], false, { type: 'physical', power: 40 }],
            ['ally 1 hits enemy 3 (ranged)', cs().allies[1], cs().enemies[2], true, { type: 'special', power: 40 }],
            ['enemy 2 hits ally 0 (ranged)', cs().allies[0], cs().enemies[2], false, { type: 'special', power: 40 }]
        ]) {
            const ally = actor, enemy = target;
            cs().setActors(ally, enemy);
            ui().setActors(cs());
            await sleep(120);
            const aKind = byPlayer ? 'ally' : 'enemy', tKind = byPlayer ? 'enemy' : 'ally';
            const aSlot = byPlayer ? cs().allies.indexOf(ally) : cs().enemies.indexOf(enemy), tSlot = byPlayer ? cs().enemies.indexOf(enemy) : cs().allies.indexOf(ally);
            const atk = rectOf(unitEl(aKind, aSlot)), tgt = rectOf(unitEl(tKind, tSlot));
            expect(r, ui().container.querySelector(byPlayer ? '.player-sprite' : '.enemy-sprite') === unitEl(aKind, aSlot).firstElementChild, `${label}: the animated sprite is not the actor's`);
            const samples = [];
            const t0 = Date.now();
            let done = false;
            const sample = () => {
                const proj = [...document.body.children].find(n => n.style && /radial-gradient/.test(n.style.cssText || n.style.background || ''));
                const spr = unitEl(aKind, aSlot).firstElementChild;
                samples.push({ t: Date.now() - t0, proj: proj ? rectOf(proj) : null, spr: rectOf(spr) });
                if (!done) requestAnimationFrame(sample);
            };
            requestAnimationFrame(sample);
            await new Promise(res => ui().playAttackAnimationWithResult(byPlayer, move, true, res));
            done = true;
            if (move.type === 'special') {
                const ps = samples.filter(x => x.proj);
                expect(r, ps.length > 3, `${label}: no projectile seen`);
                if (ps.length) {
                    const first = ps[0].proj, last = ps[ps.length - 1].proj;
                    expect(r, near(first, atk, atk.w), `${label}: projectile starts ${Math.round(Math.hypot(first.cx - atk.cx, first.cy - atk.cy))} px from the actor`);
                    expect(r, near(last, tgt, tgt.w * 0.8), `${label}: projectile ends ${Math.round(Math.hypot(last.cx - tgt.cx, last.cy - tgt.cy))} px from the target`);
                }
            } else {
                const closest = samples.reduce((m, x) => Math.min(m, Math.hypot(x.spr.cx - tgt.cx, x.spr.cy - tgt.cy)), 1e9);
                expect(r, samples[0] && near(samples[0].spr, atk, atk.w * 0.4), `${label}: the lunge does not start at the actor`);
                expect(r, closest <= (atk.w + tgt.w) * 0.75, `${label}: the lunge gets only within ${Math.round(closest)} px of the target (sprites ${Math.round(atk.w)} wide)`);
                expect(r, closest < Math.hypot(atk.cx - tgt.cx, atk.cy - tgt.cy) * 0.6 || Math.hypot(atk.cx - tgt.cx, atk.cy - tgt.cy) < atk.w * 2, `${label}: the lunge did not close in on the target`);
                const end = rectOf(unitEl(aKind, aSlot).firstElementChild);
                expect(r, near(end, atk, atk.w * 0.4), `${label}: the actor did not return`);
            }
            expect(r, !document.querySelector('.sq-acting'), `${label}: the acting lift was left on`);
            await sleep(150);
        }
        // Stat effects and numbers appear at the real place: a damage number floats over the target.
        cs().setActors(cs().allies[1], cs().enemies[2]);
        ui().setActors(cs());
        const before = cs().enemy.hp;
        ui().updateCombatData({ player: cs().player, enemy: Object.assign(Object.create(Object.getPrototypeOf(cs().enemy)), cs().enemy, { hp: before - 50 }) });
        await sleep(200);
        const fl = [...document.querySelectorAll('#battleFxLayer .fx-float')].pop(), tr = rectOf(unitEl('enemy', 2));
        expect(r, !!fl && Math.abs(rectOf(fl).cx - tr.cx) < tr.w, 'the damage number is not over the target');
        const flr = fl && rectOf(fl);
        expect(r, !!flr && flr.cy < tr.b + 40 && flr.cy > tr.t - 80, 'the damage number is not at the target\'s height');
    }));
    add('stage: fainted battlers are shown fainted on the stage', (name) => squadTest(name, { character: 'opal', allies: ['alexis', 'tyson'], enemy: 'derseAgent', squad: ['derseGuard', 'derseGuard'] }, async (r) => {
        const downs = () => [...ui().container.querySelectorAll('.sq-slot.sq-down')].map(el => `${el.dataset.side}${el.dataset.slot}`).sort().join();
        expect(r, downs() === '', `battlers start fainted: ${downs()}`);
        cs().allies[1].hp = 0;
        cs().enemies[2].hp = 0;
        ui().render();
        expect(r, downs() === 'ally1,enemy2', `after fainting: ${downs()}`);
        // The HEALTH VIAL slides empty and pops (battleVial.js), about half a second.
        await sleep(700);
        for (const [kind, i] of [['ally', 1], ['enemy', 2]]) {
            const u = unitEl(kind, i), st = getComputedStyle(u);
            expect(r, u && /grayscale/.test(st.filter) && Number(st.opacity) < 0.8, `${kind} ${i}: filter ${st.filter}, opacity ${st.opacity}`);
            expect(r, rectOf(u).w > 20, `${kind} ${i} left the stage`);
            const vial = slotEl(kind, i).querySelector('.hp-vial');
            const gel = vial.querySelector('.hp-current').getBoundingClientRect().width;
            expect(r, getComputedStyle(vial).visibility === 'hidden' || gel < 1, `${kind} ${i}: the health vial is still showing (gel ${gel.toFixed(1)} px)`);
        }
        const ok = getComputedStyle(unitEl('ally', 0));
        expect(r, !/grayscale/.test(ok.filter), 'a living ally is greyed');
        // A battler that falls during the fight goes grey without a re-render (refreshRoster).
        cs().enemies[1].hp = 0;
        ui().refreshRoster();
        expect(r, downs() === 'ally1,enemy1,enemy2', `after another fell: ${downs()}`);
        // A fainted enemy cannot be picked (enemy 2 stands again, enemy 1 stays down).
        cs().enemies[2].hp = 50;
        ui().render();
        await poll(() => ui().currentPhase === 'selecting' && !ui().buttonCooldownActive);
        await click('[data-action="aggrieve"]');
        await poll(() => ui().targetMode);
        const cand = ui().targetMode ? ui().targetMode.candidates : [];
        expect(r, cand.length === 2 && cand[0] === cs().enemies[0] && cand[1] === cs().enemies[2], 'a fainted enemy is a target');
        expect(r, getComputedStyle(slotEl('enemy', 1)).pointerEvents === 'none', 'a fainted enemy takes the click');
        key('Escape');
    }));
    add('stage: a 1 vs 1 battle is drawn as before (no squad elements, sprites in the old places)', (name) => squadTest(name, { character: 'opal', enemy: 'derseGuard', enemyHp: 99999 }, async (r) => {
        const c = ui().container;
        expect(r, !c.querySelector('.battle-screen.squad, .sq-slot, .sq-banner, .sq-unit, .sq-panel'), 'squad elements in a 1 vs 1');
        const box = c.getBoundingClientRect(), k = box.width / c.offsetWidth;
        const lp = c.querySelector('.player-sprite-container'), le = c.querySelector('.enemy-sprite-container');
        const p = lp.getBoundingClientRect(), e = le.getBoundingClientRect();
        // In the 700x500 box: the player's sprite 20 px from the left and bottom, the enemy's 20 px from the right and bottom.
        const near = (got, want, what) => expect(r, Math.abs(got - want) <= 4, `${what}: ${got.toFixed(1)} instead of ${want}`);
        near((p.left - box.left) / k, 20, 'player left');
        near((box.bottom - p.bottom) / k, 20, 'player bottom');
        near((box.right - e.right) / k, 20, 'enemy right');
        near((box.bottom - e.bottom) / k, 20, 'enemy bottom');
        near(lp.querySelector('img').getBoundingClientRect().width / k, 128, 'player sprite width');
        near(le.querySelector('img').getBoundingClientRect().width / k, 128, 'enemy sprite width');
        const sp = getComputedStyle(lp), se = getComputedStyle(le);
        expect(r, sp.position === 'absolute' && sp.left === '20px' && sp.bottom === '20px' && se.position === 'absolute' && se.right === '20px' && se.bottom === '20px', `1 vs 1 sprite placement changed (${sp.left} ${sp.bottom} / ${se.right} ${se.bottom})`);
        ['.player-panel', '.enemy-panel'].forEach(q => expect(r, getComputedStyle(c.querySelector(q)).visibility === 'visible', `${q} is hidden`));
        // The 1 vs 1 melee dash now crosses to the enemy (as in the strife flash), not the old fixed 150 px lunge.
        const sprite = c.querySelector('.player-sprite'), foe = c.querySelector('.enemy-sprite');
        const cx = (el) => { const b = el.getBoundingClientRect(); return b.left + b.width / 2; };
        const start = cx(sprite), gap0 = cx(foe) - start;
        let reach = 0;
        const iv = setInterval(() => { reach = Math.max(reach, cx(sprite) - start); }, 10);
        await new Promise(res => ui().playAttackAnimationWithResult(true, { type: 'physical', power: 40 }, true, res));
        clearInterval(iv);
        expect(r, reach > gap0 * 0.6, `the 1 vs 1 dash went ${reach.toFixed(0)} of ${gap0.toFixed(0)} px toward the enemy`);
        expect(r, Math.abs(cx(sprite) - start) < 3, 'the attacker did not come back');
    }));

    // -- Joint fraymotifs: the partner must be in the strife, and the cost comes out of both players' pooled charge --
    add('joint fraymotif: ANTHEM opens at any charge, per-fraymotif bars, solo first; the caster pays first, the partner the rest', (name) => squadTest(name, { character: 'isabela', allies: ['chloe'], enemy: 'derseAgent', enemyHp: 99999, charge: 700 }, async (r) => {
        const fd = await import('/games/switch/battle/battleFraymotifData.js');
        const vein = fd.getFraymotifAbilities('isabela').findIndex((a) => a.id === 'vein_vibrato');
        const chloe = cs().allies.find((a) => a.id === 'chloe');
        expect(r, cs().player.id === 'isabela' && chloe, 'Isabela is not picking first, or Chloe is not in the strife');
        for (const [id, list] of Object.entries(fd.FRAYMOTIF_ABILITIES)) {
            const joint = list.map((a) => !!a.partners?.length);
            expect(r, joint.indexOf(true) < 0 || !joint.slice(joint.indexOf(true)).includes(false), `${id}: a solo fraymotif listed after a joint one`);
        }
        cs().player.fraymotifCharge = 0;
        expect(r, cs().strifeBlockReason('anthem') === '', `ANTHEM blocked at 0 charge (it opens at any charge): ${cs().strifeBlockReason('anthem')}`);
        cs().player.fraymotifCharge = 700;
        chloe.fraymotifCharge = 300;
        ui().render();
        await click('[data-action="anthem"]');
        await poll(() => ui().currentPhase === 'fraymotif', 3000);
        const btn = (i) => ui().container.querySelector(`[data-fraymotif-index="${i}"]`);
        expect(r, await poll(() => btn(vein)?.classList.contains('is-ready'), 2000), 'Vein Vibrato not ready with the pooled 1000'); // painted after insertion
        const cantata = fd.getFraymotifAbilities('isabela').findIndex((a) => a.id === 'crimson_cantata');
        expect(r, !btn(cantata)?.classList.contains('is-ready'), 'Crimson Cantata (needs Alexis) shows ready without her');
        // The detail names the partner ("Who: With Chloe", then Does); the charge split is on the bar below.
        expect(r, /^Who: With Chloe\nDoes: /.test(btn(vein)?.dataset.tooltip || ''), `tooltip: ${btn(vein)?.dataset.tooltip}`);
        const bar = ui().container.querySelector(`[data-fraymotif-charge="${vein}"]`);
        const parts = [...(bar?.children || [])].map((p) => `${p.dataset.id} ${p.style.width} ${p.style.background}`);
        expect(r, parts.length === 2 && /^isabela 70% rgb\(186, 16, 22\)/.test(parts[0]) && /^chloe 30% rgb\(114, 235, 52\)/.test(parts[1]) && bar.classList.contains('is-full'),
            `Vein's charge bar (Isabela's share in her blood red, then Chloe's in her life green): ${parts.join(' | ')}`);
        // Partner hexagons: blank until a joint fraymotif with that partner is focused (Crimson Cantata: rage only).
        // Her own blood hexagon is laid last and always shown, so a partner's hexagon edge never cuts into it.
        const all = [...ui().container.querySelectorAll('.fm-hex')];
        const own = all[all.length - 1];
        expect(r, own && own.classList.contains('fm-hex-own') && getComputedStyle(own).display !== 'none', `the caster's own hexagon is not the shown top layer: ${own && own.className}`);
        const shown = () => [...ui().container.querySelectorAll('.fm-hex:not(.fm-hex-own)')].filter((h) => getComputedStyle(h).display !== 'none').map((h) => h.className);
        const hexes = all.filter((h) => h !== own).map((h) => h.className.replace('fm-hex fm-hex-', '')).sort().join(',');
        expect(r, hexes === 'life,light,mind,rage', `partner hexagon layers: ${hexes}`);
        const focusedNow = [...ui().container.querySelectorAll('.fraymotif-ability-button.is-focused')];
        focusedNow.forEach((b) => b.classList.remove('is-focused'));
        expect(r, shown().length === 0, `partner hexagons coloured with nothing focused: ${shown()}`);
        btn(cantata).classList.add('is-focused');
        expect(r, shown().join() === 'fm-hex fm-hex-rage', `focusing Crimson Cantata shows: ${shown()}`);
        btn(cantata).classList.remove('is-focused');
        focusedNow.forEach((b) => b.classList.add('is-focused'));
        expect(r, !ui().container.querySelector('.fraymotif-meter'), 'the old top charge meter is still there');
        await click(`[data-fraymotif-index="${vein}"]`);
        await click('[data-action="aggrieve"]'); // Chloe's pick
        await poll(() => r.log.some((l) => /Vein Vibrato/.test(l)), 30000);
        expect(r, r.log.some((l) => /Chloe added 300 charge!/.test(l)), `no "Chloe added 300 charge!" line: ${r.log.slice(0, 6).join(' | ')}`);
        expect(r, cs().allies.find((a) => a.id === 'isabela').fraymotifCharge === 0, 'Isabela did not pay her 700 first');
    }));
    add('joint fraymotif: refused without the partner in the strife, even with a full charge', (name) => squadTest(name, { character: 'isabela', allies: [], enemy: 'derseAgent', enemyHp: 99999, charge: 1000 }, async (r) => {
        const fd = await import('/games/switch/battle/battleFraymotifData.js');
        const vein = fd.getFraymotifAbilities('isabela').findIndex((a) => a.id === 'vein_vibrato');
        const res = cs().executeFraymotif(vein);
        expect(r, !res.success && /Needs Chloe in the strife/.test(res.message), `vein vibrato alone: ${JSON.stringify(res)}`);
        expect(r, cs().player.fraymotifCharge === 1000, 'charge spent on a refused cast');
        // Every Isabela fraymotif is joint now (Bloodborne Ballad takes the party), so ANTHEM itself is what stays open.
        expect(r, cs().strifeBlockReason('anthem') === '', 'ANTHEM blocked with a full charge');
    }));

    const names = Object.keys(tests);
    window.__partyBattle = { names: () => names, run: (name) => tests[name](name) };
}
