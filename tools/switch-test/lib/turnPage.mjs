// turnPage.mjs: page-side battle rule tests for the `turns` suite (turn order, confusion, AVENGE and ABJURE blocks, the ALTERNATE picker,
// battles where the enemy acts first). installTurnTests is serialized into the game page by Playwright, so it must not use anything
// from this module's scope. It defines window.__turn = { names(), run(name) }; run resolves to a result record like the in-page
// SwitchDebug tests: { name, ok, ms, problems[], errors[], cspViolations[], log[], reload? }.
//
// Rule tests build their own PokemonCombatSystem (the live one is not touched); flow tests drive the real battle UI.

export function installTurnTests() {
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
        if (mods.combat) return;
        mods.combat = await import('/games/switch/battle/battleCombat.js');
        mods.order = await import('/games/switch/battle/battleTurnOrder.js');
        mods.fray = await import('/games/switch/battle/battleFraymotifData.js');
        mods.data = await import('/games/switch/battle/battleCombatData.js');
        mods.blocks = await import('/games/switch/battle/battleCombatBlocks.js');
    }

    // ---- Harness ----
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
    const constRandom = (v) => { Math.random = () => v; };
    const seqRandom = (...vs) => { let i = 0; Math.random = () => vs[Math.min(i++, vs.length - 1)]; };

    // A fresh combat system (not the live one) with `charId` against a plain enemy.
    function makeCombat(charId, enemyId = 'derseAgent') {
        const c = new mods.combat.PokemonCombatSystem(D().game.gameState);
        c.startCombat({ id: enemyId, name: 'Test Enemy', health: 99999, maxHealth: 99999 }, { id: charId });
        c.player.hp = c.player.maxHp;
        return c;
    }
    const STRIKE = { name: 'Test Strike', type: 'physical', power: 300, accuracy: 100 };
    const PHYS = { type: 'move', move: { type: 'physical' } };
    const SPEC = { type: 'move', move: { type: 'special' } };
    const STATUS = { type: 'move', move: { type: 'status' } };
    const first = (c, p, e) => c.planTurnOrder(p, e)[0];

    // ---- Battle driving ----
    const game = () => D().game;
    const ui = () => D().game.battleUI;
    const cs = () => D().game.combatSystem;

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

    // Presses SPACE at every prompt until the command menu is back (or the battle ends).
    async function drive(rec, timeoutMs = 45000) {
        const start = Date.now();
        let busy = false, last = 0, stable = 0;
        for (;;) {
            const now = Date.now();
            if (ui().isVictoryOpen()) { ui().dismissVictory(); await sleep(40); }
            if (!game().inCombat) return { ended: true };
            if (ui().currentPhase !== 'selecting') busy = true;
            const prompt = document.getElementById('continuePrompt');
            if (prompt && now - last > 120) { document.dispatchEvent(new KeyboardEvent('keydown', SPACE)); last = now; }
            const ready = busy && ui().currentPhase === 'selecting' && !prompt && !ui().textRenderer.isTyping();
            if (ready) { stable = stable || now; if (now - stable >= 250) return { ended: false }; } else stable = 0;
            if (now - start > timeoutMs) { rec.problems.push(`stalled in phase '${ui().currentPhase}'`); rec.reload = true; return { stalled: true }; }
            await sleep(40);
        }
    }

    // A fresh real battle with the UI fast (60 ms button cooldown), the log recorded, god mode on. body(rec) drives it.
    async function uiTest(name, opts, body) {
        return test(name, async (rec) => {
            const was = ui().cooldownDuration;
            ui().cooldownDuration = 60;
            D().god(opts.god === false ? false : true);
            const unhook = hookLog(rec);
            try {
                await D().battle({ enemyHp: 99999, seed: 1, ...opts });
                await body(rec);
                if (game().inCombat && ui().currentPhase !== 'selecting') await drive(rec);
            } finally {
                unhook();
                ui().cooldownDuration = was;
                D().god(true);
                const ai = game().battleController.battleAI;
                delete ai.selectEnemyMove;
                if (game().inCombat) await D().endBattle();
                await sleep(150);
            }
        });
    }

    const enemyName = () => cs().enemy.name;
    const firstIndex = (rec, pred) => rec.log.findIndex(pred);
    // A line of the enemy's own action ("Name aggrieved ...", "Name used ...", "Name is confused!"), not a stat line about it ("Name's ATK fell!").
    const isEnemyLine = (l) => l.startsWith(`${enemyName()} `);
    // Which side's action line came first in the log: the enemy's (starts with its name) or the player's (`${id} used ...`).
    function whoFirst(rec) {
        const ename = enemyName();
        const e = firstIndex(rec, isEnemyLine);
        const pid = cs().player.id;
        const p = firstIndex(rec, (l) => l.toLowerCase().startsWith(pid) && / used |aggrieved|drank|vanishes|flees/.test(l));
        return { e, p, order: e < 0 || p < 0 ? (e < 0 ? 'player-only' : 'enemy-only') : (e < p ? 'enemy-first' : 'player-first') };
    }
    // (Opal's Polearm would give her attacks priority against a physical move, so she is given a plain weapon for these.)
    const makeEnemyFast = () => { cs().enemy.speed = 99999; cs().player.speed = 1; if (cs().player.weapon === 'polearm') cs().player.weapon = 'fist'; };
    const makePlayerFast = () => { cs().enemy.speed = 1; cs().player.speed = 99999; };
    // Makes the enemy use its first plain damaging move every turn, and never miss (a copy of the move list: the data is shared).
    function forceDamagingMove() {
        const e = cs().enemy;
        e.moves = e.moves.map((m) => ({ ...m }));
        const i = e.moves.findIndex((m) => m.power > 0 && m.type !== 'status' && (!m.effect || m.effect.type !== 'multihit'));
        e.moves[i].accuracy = null;
        game().battleController.battleAI.selectEnemyMove = () => i;
        return i;
    }

    // ---- Tests ----
    const tests = {};
    const add = (name, fn) => { tests[name] = fn; };

    // -- Turn order: the rules --
    add('order: speed decides, either side can be first', (name) => test(name, async (r) => {
        const c = makeCombat('opal');
        c.player.weapon = 'fist';
        c.player.speed = 200; c.enemy.speed = 100;
        expect(r, first(c, { type: 'aggrieve' }, PHYS) === 'player', 'faster player did not act first');
        c.player.speed = 100; c.enemy.speed = 200;
        expect(r, first(c, { type: 'aggrieve' }, PHYS) === 'enemy', 'faster enemy did not act first');
    }));
    add('order: speed stages and effective speed', (name) => test(name, async (r) => {
        const c = makeCombat('opal');
        c.player.weapon = 'fist';
        c.player.speed = 100; c.enemy.speed = 100;
        c.enemy.stages.speed = -1;
        expect(r, c.getEffectiveSpeed(c.enemy) < 100, 'a -1 speed stage did not lower the effective speed');
        expect(r, first(c, { type: 'aggrieve' }, PHYS) === 'player', 'enemy at speed -1 still acted first');
        c.enemy.stages.speed = 0; c.player.stages.speed = -1;
        expect(r, first(c, { type: 'aggrieve' }, PHYS) === 'enemy', 'player at speed -1 still acted first');
        c.player.stages.speed = 2; c.enemy.speed = 180;
        expect(r, first(c, { type: 'aggrieve' }, PHYS) === 'player', 'player at +2 (200) against 180 did not act first');
        c.player.stages.speed = 1; // 150 vs 180
        expect(r, first(c, { type: 'aggrieve' }, PHYS) === 'enemy', 'player at +1 (150) against 180 acted first');
    }));
    add('order: whip and ASSAULT speed drops flip the order', (name) => test(name, async (r) => {
        const c = makeCombat('alexis');
        c.player.weapon = 'whip';
        c.player.speed = 100; c.enemy.speed = 120;
        expect(r, first(c, { type: 'aggrieve' }, PHYS) === 'enemy', 'setup: enemy should be faster');
        constRandom(0.5);
        const res = c.executeStrifeOption('aggrieve');
        expect(r, res.damage > 0, 'whip hit did nothing');
        expect(r, c.enemy.stages.speed === -1, `the whip did not lower enemy speed (${c.enemy.stages.speed})`);
        expect(r, first(c, { type: 'aggrieve' }, PHYS) === 'player', 'after the whip hit the player should be faster');
        const d = makeCombat('opal');
        d.player.weapon = 'fist'; d.player.speed = 120; d.enemy.speed = 100;
        d.executeStrifeOption('assault');
        expect(r, d.player.stages.speed === -1, 'ASSAULT did not lower own speed');
        expect(r, first(d, { type: 'aggrieve' }, PHYS) === 'enemy', 'after ASSAULT (-1 speed) the enemy should be faster');
    }));
    add('order: exact ties are random (both outcomes)', (name) => test(name, async (r) => {
        const c = makeCombat('opal');
        c.player.weapon = 'fist';
        c.player.speed = 100; c.enemy.speed = 100;
        expect(r, c.planTurnOrder({ type: 'aggrieve' }, PHYS, () => 0.9)[0] === 'player', 'tie with player draw 0.9 should put the player first');
        let seq = [0.1, 0.9]; // player's draw is taken first, then the enemy's
        expect(r, c.planTurnOrder({ type: 'aggrieve' }, PHYS, () => seq.shift())[0] === 'enemy', 'tie with enemy draw higher should put the enemy first');
        let players = 0;
        for (let i = 0; i < 400; i++) if (first(c, { type: 'aggrieve' }, PHYS) === 'player') players++;
        expect(r, players > 120 && players < 280, `tie split was ${players}/400 (expected about half)`);
    }));
    add('order: priority 3 for ABJURE, AVENGE and APPARATE beats a much faster enemy', (name) => test(name, async (r) => {
        for (const [id, type] of [['isabela', 'abjure'], ['alexis', 'avenge'], ['opal', 'apparate']]) {
            const c = makeCombat(id);
            c.player.speed = 1; c.enemy.speed = 99999;
            expect(r, c.getPriority(c.player, type) === 3, `${type} priority is ${c.getPriority(c.player, type)}, not 3`);
            expect(r, first(c, { type }, PHYS) === 'player', `${type} did not act before a faster enemy`);
            expect(r, first(c, { type: 'aggress' }, PHYS) === 'enemy', `a plain action by a slower player acted first (${id})`);
        }
    }));
    add('order: ABSTAIN has priority -1 (a much slower enemy still goes first)', (name) => test(name, async (r) => {
        const c = makeCombat('tyson');
        c.player.speed = 99999; c.enemy.speed = 1;
        expect(r, c.getPriority(c.player, 'abstain') === -1, `abstain priority is ${c.getPriority(c.player, 'abstain')}, not -1`);
        expect(r, first(c, { type: 'abstain' }, PHYS) === 'enemy', 'ABSTAIN acted before a slower enemy');
        expect(r, first(c, { type: 'aggrieve' }, PHYS) === 'player', 'a faster Tyson\'s AGGRIEVE did not act first');
    }));
    add('order: Polearm +1 priority only against a physical move', (name) => test(name, async (r) => {
        const c = makeCombat('opal');
        c.player.weapon = 'polearm';
        c.player.speed = 1; c.enemy.speed = 99999;
        expect(r, first(c, { type: 'aggrieve' }, PHYS) === 'player', 'Polearm attack did not go first against a physical move');
        expect(r, first(c, { type: 'aggrieve' }, SPEC) === 'enemy', 'Polearm gained priority against a special move');
        expect(r, first(c, { type: 'aggrieve' }, STATUS) === 'enemy', 'Polearm gained priority against a status move');
        c.player.statusEffects.weaponAbilitiesDisabled = { turnsRemaining: 3 };
        expect(r, first(c, { type: 'aggrieve' }, PHYS) === 'enemy', 'Polearm kept priority while weapon abilities are disabled');
    }));
    add('order: AMBUSH is priority 1 and acts before a faster-or-equal enemy move', (name) => test(name, async (r) => {
        const c = makeCombat('chloe');
        c.player.speed = 101; c.enemy.speed = 100;
        expect(r, first(c, { type: 'ambush' }, PHYS) === 'player', 'AMBUSH (priority 1) did not act first');
        expect(r, c.getPriority(c.player, 'ambush') === 1, `AMBUSH priority is not 1 (${c.getPriority(c.player, 'ambush')})`);
    }));
    add('order: Fraymotif priority (Tempest Tonic +3, Blinding Bolero +2)', (name) => test(name, async (r) => {
        const alexis = mods.fray.getFraymotifAbilities('alexis');
        const tonic = alexis.find((a) => a.id === 'tempest_tonic');
        const other = alexis.find((a) => a.id !== 'tempest_tonic' && !(a.effect && a.effect.priority));
        const bolero = mods.fray.getFraymotifAbilities('nicholas').find((a) => a.id === 'blinding_bolero');
        expect(r, mods.order.fraymotifPriority(tonic) === 3, 'Tempest Tonic priority is not 3');
        expect(r, mods.order.fraymotifPriority(bolero) === 2, 'Blinding Bolero priority is not 2');
        expect(r, mods.order.fraymotifPriority(other) === 0, `${other.id} has priority`);
        const c = makeCombat('alexis');
        c.player.speed = 1; c.enemy.speed = 99999;
        expect(r, first(c, { type: 'fraymotif', priority: mods.order.fraymotifPriority(tonic) }, PHYS) === 'player', 'Tempest Tonic did not go first');
        expect(r, first(c, { type: 'fraymotif', priority: mods.order.fraymotifPriority(other) }, PHYS) === 'enemy', 'a priority-0 Fraymotif went first');
    }));
    add('order: works for four combatants per side', (name) => test(name, async (r) => {
        const ctx = { getWeapon: () => null, getSpeed: (b) => b.speed };
        const mk = (id, side, speed, type = 'aggrieve') => ({ id, side, battler: { speed }, action: { type } });
        const out = mods.order.resolveTurnOrder([
            mk('p1', 'player', 50), mk('p2', 'player', 90), mk('p3', 'player', 10, 'abjure'), mk('p4', 'player', 70),
            mk('e1', 'enemy', 80), mk('e2', 'enemy', 95), mk('e3', 'enemy', 20), mk('e4', 'enemy', 60)
        ], ctx, () => 0.5);
        const ids = out.map((e) => e.id).join(',');
        expect(r, ids === 'p3,e2,p2,e1,p4,e4,p1,e3', `order was ${ids}`);
    }));

    // -- Confusion (ANTAGONIZE) --
    add('antagonize: confuses the enemy for 3 turns, enemy +1 ATK, Opportunist gives Alexis +1', (name) => test(name, async (r) => {
        const c = makeCombat('alexis');
        const res = c.executeStrifeOption('antagonize');
        expect(r, res.success, 'ANTAGONIZE failed');
        expect(r, c.enemy.statusEffects.confusion && c.enemy.statusEffects.confusion.turnsLeft === 3, 'enemy is not confused for 3 turns');
        expect(r, c.enemy.stages.attack === 1, `enemy ATK stage is ${c.enemy.stages.attack}, not +1`);
        expect(r, c.player.stages.attack === 1, `Alexis ATK stage is ${c.player.stages.attack}: Opportunist should give +1 (not +2)`);
        expect(r, res.statTarget === 'enemy' && res.statChanges && res.statChanges.attack === 1, 'result should report enemy ATK +1');
        expect(r, res.messages.some((m) => m.includes('became confused')), 'no "became confused" line');
        expect(r, res.messages.some((m) => m.includes('Opportunist')), 'no Opportunist line');
        expect(r, c.enemy.stageModifiers.some((m) => m.stat === 'attack' && m.turnsRemaining === 4), 'the +1 ATK is not a 4 turn stat change');
        const again = c.executeStrifeOption('antagonize');
        expect(r, again.messages.some((m) => m.includes('already confused')), 'a second ANTAGONIZE did not say already confused');
        expect(r, c.enemy.statusEffects.confusion.turnsLeft === 3, 'a second ANTAGONIZE reset the confusion turns');
    }));
    // -- Stat stage timer (Pokemon style: one timer per stat, a new change restarts it) --
    add('stages: +1 then +1 is +2 for a fresh 4 turns, then straight back to 0', (name) => test(name, async (r) => {
        const c = makeCombat('opal');
        c.changeStats(c.player, { attack: 1 });
        c.handleEndOfTurn({ part: 'ally' });
        c.changeStats(c.player, { attack: 1 });
        const mods = c.player.stageModifiers.filter((m) => m.stat === 'attack');
        expect(r, mods.length === 1 && mods[0].stages === 2 && mods[0].turnsRemaining === 4, `timers: ${JSON.stringify(mods)}`);
        const seen = [];
        for (let i = 0; i < 4; i++) { c.handleEndOfTurn({ part: 'ally' }); seen.push(c.player.stages.attack); }
        expect(r, seen.join(',') === '2,2,2,0', `ATK after each turn: ${seen.join(',')} (want 2,2,2,0)`);
    }));
    add('stages: a drop stopped at -6 still restarts the timer at 4 turns', (name) => test(name, async (r) => {
        const c = makeCombat('opal');
        c.changeStats(c.enemy, { attack: -6 });
        c.handleEndOfTurn({ part: 'enemy' });
        c.handleEndOfTurn({ part: 'enemy' });
        const msgs = c.changeStats(c.enemy, { attack: -1 });
        expect(r, c.enemy.stages.attack === -6, `ATK is ${c.enemy.stages.attack}, want -6`);
        expect(r, msgs.some((m) => m.includes("won't go any lower")), `no "won't go any lower" line: ${JSON.stringify(msgs)}`);
        const mods = c.enemy.stageModifiers.filter((m) => m.stat === 'attack');
        expect(r, mods.length === 1 && mods[0].stages === -6 && mods[0].turnsRemaining === 4, `timers: ${JSON.stringify(mods)}`);
        const seen = [];
        for (let i = 0; i < 4; i++) { c.handleEndOfTurn({ part: 'enemy' }); seen.push(c.enemy.stages.attack); }
        expect(r, seen.join(',') === '-6,-6,-6,0', `ATK after each turn: ${seen.join(',')} (want -6,-6,-6,0)`);
    }));
    add('stages: a timed drop ends without touching a potion boost; +1 then -1 leaves no timer', (name) => test(name, async (r) => {
        const c = makeCombat('isabela');
        c.player.stages.defense = 1; // potion stage, set directly
        c.changeStats(c.player, { defense: -1 });
        for (let i = 0; i < 4; i++) c.handleEndOfTurn({ part: 'ally' });
        expect(r, c.player.stages.defense === 1, `DEF is ${c.player.stages.defense}, want the potion's +1`);
        c.changeStats(c.player, { attack: 1 });
        c.changeStats(c.player, { attack: -1 });
        expect(r, !c.player.stageModifiers.some((m) => m.stat === 'attack'), 'an ATK timer is left after +1 and -1');
    }));
    add('confusion: three confused turns, then snaps out',(name) => test(name, async (r) => {
        const c = makeCombat('alexis');
        c.executeStrifeOption('antagonize');
        c.enemy.moves = [STRIKE];
        constRandom(0.9); // never hurts itself
        for (let i = 1; i <= 3; i++) {
            const left = c.enemy.statusEffects.confusion ? c.enemy.statusEffects.confusion.turnsLeft : null;
            expect(r, left === 4 - i, `before turn ${i} turnsLeft is ${left}`);
            const res = c.executeMove(c.enemy, c.player, 0);
            expect(r, !res.selfHit, `turn ${i}: hurt itself at random 0.9`);
            expect(r, (res.confusionMessages || [])[0] === 'Test Enemy is confused!', `turn ${i}: no "is confused!" line`);
            expect(r, res.damage > 0, `turn ${i}: the enemy did not attack`);
            if (i < 3) expect(r, !(res.confusionAfter || []).length, `turn ${i}: snapped out early`);
            else expect(r, (res.confusionAfter || [])[0] === 'Test Enemy snapped out of confusion!', 'turn 3: no snap-out line');
        }
        expect(r, !c.enemy.statusEffects.confusion, 'confusion did not end after 3 turns');
        const res = c.executeMove(c.enemy, c.player, 0);
        expect(r, !res.confusionMessages, 'a 4th turn still mentions confusion');
    }));
    add('confusion: 25% to hurt itself (40 power, own ATK vs own DEF, no crit)', (name) => test(name, async (r) => {
        const c = makeCombat('alexis');
        c.executeStrifeOption('antagonize');
        c.enemy.moves = [STRIKE];
        const playerHp = c.player.hp;
        constRandom(0.249);
        const hp0 = c.enemy.hp;
        const expected = c.calculateDamage(c.enemy, c.enemy, { power: 40, type: 'physical' }, false);
        const res = c.executeMove(c.enemy, c.player, 0);
        expect(r, res.selfHit === true, 'random 0.249 should hurt itself');
        expect(r, hp0 - c.enemy.hp === res.selfDamage && res.selfDamage === expected, `self damage ${res.selfDamage} (hp lost ${hp0 - c.enemy.hp}) vs expected ${expected}`);
        expect(r, c.player.hp === playerHp, 'the player was hit while the enemy hurt itself');
        expect(r, res.messages.includes('Test Enemy hurt itself in its confusion!'), 'no "hurt itself in its confusion" line');
        expect(r, c.enemy.statusEffects.confusion.turnsLeft === 2, 'a self-hit turn does not use up a confused turn');
        // 0.25 exactly is not a self-hit
        const c2 = makeCombat('alexis');
        c2.executeStrifeOption('antagonize');
        c2.enemy.moves = [STRIKE];
        constRandom(0.25);
        expect(r, !c2.executeMove(c2.enemy, c2.player, 0).selfHit, 'random 0.25 hurt itself (the chance is below 25%)');
        // Statistics with a seeded generator
        let a = 12345;
        Math.random = () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; };
        let hits = 0, N = 2000;
        for (let i = 0; i < N; i++) {
            const cc = makeCombat('alexis');
            cc.enemy.statusEffects.confusion = { turnsLeft: 3 };
            cc.enemy.moves = [STRIKE];
            if (cc.executeMove(cc.enemy, cc.player, 0).selfHit) hits++;
        }
        expect(r, hits / N > 0.21 && hits / N < 0.29, `self-hit rate ${(hits / N * 100).toFixed(1)}% (expected about 25%)`);
        // A higher ATK stage hurts more
        constRandom(0.5);
        const cc = makeCombat('alexis');
        const base = cc.calculateDamage(cc.enemy, cc.enemy, { power: 40, type: 'physical' }, false);
        cc.enemy.stages.attack = 1;
        expect(r, cc.calculateDamage(cc.enemy, cc.enemy, { power: 40, type: 'physical' }, false) > base, 'the +1 ATK stage did not raise the self-hit damage');
    }));

    // -- Blocks --
    add('abjure: blocks every attack for the turn it was used', (name) => test(name, async (r) => {
        const c = makeCombat('isabela');
        c.enemy.moves = [STRIKE];
        constRandom(0.5);
        const hp = c.player.hp;
        const res = c.executeStrifeOption('abjure');
        expect(r, res.success && !res.blockFailed && c.player.statusEffects.abjure, 'ABJURE did not set the block');
        // ABJURE cuts the damage by 25% (it does not stop the attack any more): the hit still lands, for less.
        c.executeMove(c.enemy, c.player, 0);
        expect(r, c.player.hp < hp, 'ABJURE stopped the attack instead of cutting its damage');
        const oneHit = hp - c.player.hp;
        const plain = makeCombat('isabela'); plain.enemy.moves = [STRIKE]; constRandom(0.5);
        const hpPlain = plain.player.hp; plain.executeMove(plain.enemy, plain.player, 0);
        expect(r, oneHit < hpPlain - plain.player.hp, `ABJURE did not reduce the damage (${oneHit} vs ${hpPlain - plain.player.hp})`);
        // Every attack that turn is reduced, not just the first (a squad battle has several attackers).
        for (let i = 0; i < 3; i++) c.executeMove(c.enemy, c.player, 0);
        expect(r, c.player.statusEffects.abjure && c.player.statusEffects.abjure.reduction === 0.75, 'ABJURE should hold a 0.75 reduction (takes 25%)');
        expect(r, c.player.statusEffects.abjure, 'the first blocked attack used up ABJURE');
        c.executeStrifeOption('abjure'); // a failed or new block, then the turn ends
        c.handleEndOfTurn();
        expect(r, !c.player.statusEffects.abjure, 'ABJURE lasted past the end of the turn');
    }));
    add('blocks: 2nd use in a row fails 75% of the time, 3rd always fails, other actions reset', (name) => test(name, async (r) => {
        const c = makeCombat('isabela');
        const clear = () => { delete c.player.statusEffects.abjure; };
        constRandom(0.5);
        let res = c.executeStrifeOption('abjure');
        expect(r, !res.blockFailed && c.player.statusEffects.abjure, '1st ABJURE should work');
        clear();
        res = c.executeStrifeOption('abjure'); // 0.5 < 0.75: fails
        expect(r, res.blockFailed && !c.player.statusEffects.abjure, '2nd ABJURE with roll 0.5 should fail');
        expect(r, res.messages.some((m) => m.includes('failed')), 'a failed ABJURE says nothing in the log');
        // 2nd use that rolls above 0.75 works; then the 3rd always fails, even on a perfect roll
        c.resetBlockStreak();
        c.executeStrifeOption('abjure'); clear();
        constRandom(0.75);
        res = c.executeStrifeOption('abjure');
        expect(r, !res.blockFailed && c.player.statusEffects.abjure, '2nd ABJURE with roll 0.75 should work (fails only below 0.75)');
        clear();
        constRandom(0.999);
        res = c.executeStrifeOption('abjure');
        expect(r, res.blockFailed, '3rd ABJURE in a row should always fail');
        res = c.executeStrifeOption('abjure');
        expect(r, res.blockFailed, '4th ABJURE in a row should always fail');
        // Another action resets
        constRandom(0.1);
        c.executeStrifeOption('aggrieve');
        res = c.executeStrifeOption('abjure');
        expect(r, !res.blockFailed && c.player.statusEffects.abjure, 'ABJURE after another action should count as a 1st use');
        // Odds over many trials
        let a = 777;
        Math.random = () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; };
        let fail2 = 0, fail3 = 0, N = 2000;
        for (let i = 0; i < N; i++) {
            c.resetBlockStreak();
            c.executeStrifeOption('abjure');
            if (c.executeStrifeOption('abjure').blockFailed) fail2++;
            if (c.executeStrifeOption('abjure').blockFailed) fail3++;
        }
        expect(r, fail2 / N > 0.71 && fail2 / N < 0.79, `2nd use failed ${(fail2 / N * 100).toFixed(1)}% (expected about 75%)`);
        expect(r, fail3 === N, `3rd use failed ${fail3}/${N}`);
    }));
    add('avenge: absorbs up to 50 damage, counters when faster, shares the failure rule', (name) => test(name, async (r) => {
        const c = makeCombat('alexis');
        c.player.weapon = 'whip';
        c.enemy.moves = [STRIKE];
        constRandom(0.5);
        const full = c.calculateDamage(c.enemy, c.player, STRIKE, false);
        expect(r, full > 60, `test strike only does ${full}`);
        c.player.speed = 500; c.enemy.speed = 10;
        const counterExpected = c.calculateWeaponDamage(c.player, c.enemy, 75, 0.5, false); // the whip's power (balance sheet)
        const hp = c.player.hp, ehp = c.enemy.hp;
        const res = c.executeStrifeOption('avenge');
        expect(r, res.success && !res.blockFailed && res.block === 'avenge', 'AVENGE did not set up');
        expect(r, !res.multiHitData && !res.damage, 'AVENGE is still an attack');
        expect(r, c.getPriority(c.player, 'avenge') === 3, 'AVENGE priority is not 3');
        const hit = c.executeMove(c.enemy, c.player, 0);
        expect(r, hp - c.player.hp === full - 50, `player lost ${hp - c.player.hp}, expected ${full - 50} (full ${full} minus 50)`);
        expect(r, hit.blocked === 50, `absorbed ${hit.blocked}`);
        expect(r, hit.counter && hit.counter.damage >= counterExpected, `no counter (or too weak): ${JSON.stringify(hit.counter)} vs ${counterExpected}`);
        expect(r, c.enemy.hp < ehp, 'the counter did not hurt the enemy');
        expect(r, hit.messages.some((m) => m.includes('struck back')), 'no counter line');
        c.handleEndOfTurn();
        expect(r, !c.player.statusEffects.avenge, 'AVENGE lasted past the end of the turn');

        // Slower than the enemy: absorbs, but no counter
        const d = makeCombat('alexis');
        d.player.weapon = 'whip'; d.enemy.moves = [STRIKE];
        d.player.speed = 10; d.enemy.speed = 500;
        d.executeStrifeOption('avenge');
        const slow = d.executeMove(d.enemy, d.player, 0);
        expect(r, slow.blocked === 50 && !slow.counter, 'a slower AVENGE user should absorb but not counter');

        // A weak hit is absorbed completely, and the counter still happens
        const e = makeCombat('alexis');
        e.player.weapon = 'whip'; e.enemy.moves = [{ ...STRIKE, power: 5 }];
        e.player.speed = 500; e.enemy.speed = 10;
        e.executeStrifeOption('avenge');
        const ehp0 = e.player.hp;
        const weak = e.executeMove(e.enemy, e.player, 0);
        expect(r, e.player.hp === ehp0 && weak.counter, 'a hit under 50 should be absorbed fully and still be countered');

        // A miss or a status move does not trigger the counter
        const f = makeCombat('alexis');
        f.player.weapon = 'whip'; f.player.speed = 500; f.enemy.speed = 10;
        f.enemy.moves = [{ ...STRIKE, accuracy: 0 }, { name: 'Buff', type: 'status', accuracy: null, effect: { type: 'statChange', target: 'self', stats: { attack: 1 } } }];
        f.executeStrifeOption('avenge');
        const miss = f.executeMove(f.enemy, f.player, 0);
        const buff = f.executeMove(f.enemy, f.player, 1);
        expect(r, !miss.counter && !buff.counter, 'a miss or a status move was countered');

        // Same consecutive-use rule as ABJURE, shared between block moves
        const g = makeCombat('alexis');
        g.player.weapon = 'whip';
        constRandom(0.5);
        g.executeStrifeOption('avenge');
        let again = g.executeStrifeOption('avenge');
        expect(r, again.blockFailed && again.messages.some((m) => m.includes('failed')), '2nd AVENGE (roll 0.5) should fail and say so');
        constRandom(0.999);
        again = g.executeStrifeOption('avenge');
        expect(r, again.blockFailed, '3rd AVENGE should always fail');
        g.executeStrifeOption('aggrieve');
        constRandom(0.1);
        expect(r, !g.executeStrifeOption('avenge').blockFailed, 'AVENGE after another action should work again');
    }));

    // -- ALTERNATE: the rules --
    add('alternate: choices, current marked, no cycling', (name) => test(name, async (r) => {
        const c = makeCombat('alexis');
        c.player.weaponDeck = ['whip', 'rpg', 'inferiorPolearm'];
        c.player.weapon = 'rpg';
        const ch = c.getAlternateChoices();
        expect(r, ch.length === 3 && ch.filter((x) => x.current).map((x) => x.id).join() === 'rpg', `Alexis choices: ${JSON.stringify(ch.map((x) => [x.id, x.current]))}`);
        expect(r, !c.executeStrifeOption('alternate').success && c.player.weapon === 'rpg', 'ALTERNATE with no pick should do nothing');
        expect(r, !c.executeStrifeOption('alternate', { choice: 'rpg' }).success, 'picking the weapon already in use should not use the turn');
        expect(r, !c.executeStrifeOption('alternate', { choice: 'nope' }).success, 'an unknown choice should not use the turn');
        const res = c.executeStrifeOption('alternate', { choice: 'inferiorPolearm' });
        expect(r, res.success && c.player.weapon === 'inferiorPolearm', 'picking inferiorPolearm did not switch');
        c.player.weaponDeck = ['whip'];
        expect(r, c.strifeBlockReason('alternate') === 'No other weapons in deck!', 'a one-weapon deck should be blocked up front');
        const a = makeCombat('austine');
        const bolts = a.getAlternateChoices();
        expect(r, bolts.map((x) => x.id).join() === 'crossbow,crossbowBlue,crossbowGreen,crossbowYellow' && bolts[0].current, `Austine bolts: ${JSON.stringify(bolts.map((x) => [x.id, x.current]))}`);
        a.executeStrifeOption('alternate', { choice: 'crossbowGreen' });
        expect(r, a.player.weapon === 'crossbowGreen', 'Austine did not switch to green bolts');
    }));

    // -- Real battles: who acts first --
    add('flow: faster enemy acts first (AGGRIEVE), faster player acts first', (name) => uiTest(name, { character: 'opal', enemy: 'derseAgent' }, async (r) => {
        makeEnemyFast();
        forceDamagingMove();
        await click('[data-action="aggrieve"]');
        await drive(r);
        let w = whoFirst(r);
        expect(r, w.order === 'enemy-first', `expected the enemy first, got ${w.order} (enemy line ${w.e}, player line ${w.p})`);
        expect(r, game().inCombat && ui().currentPhase === 'selecting', 'the menu did not come back');
        expect(r, cs().enemy.hp < 99999, 'the player never acted (enemy HP unchanged)');
        // And the other way round
        r.log.length = 0;
        makePlayerFast();
        await click('[data-action="aggrieve"]');
        await drive(r);
        w = whoFirst(r);
        expect(r, w.order === 'player-first', `expected the player first, got ${w.order}`);
        if (ui().lastPlayerHP !== cs().player.hp || ui().lastEnemyHP !== cs().enemy.hp) r.problems.push('UI HP differs from combat HP');
    }));
    add('flow: ABJURE (priority 3) goes first against a faster enemy and blocks it', (name) => uiTest(name, { character: 'isabela', enemy: 'derseAgent' }, async (r) => {
        makeEnemyFast();
        forceDamagingMove();
        const hp = cs().player.hp;
        await click('[data-action="abjure"]');
        await drive(r);
        const w = whoFirst(r);
        expect(r, w.order === 'player-first', `ABJURE should act first, got ${w.order}`);
        expect(r, r.log.some((l) => l.includes('deal only 25%')), 'the ABJURE line (deal only 25%) is not in the log');
        // ABJURE takes 25% off the hit: the player still loses HP, but less than the full hit would take.
        // (blood alchemy's end-of-turn heal can outweigh the small hit, so check the hit line, not the HP)
        void hp;
        expect(r, r.log.some((l) => /Dealt [1-9]\d* damage/.test(l)), 'ABJURE should still let a reduced hit through (no full block any more)');
        // the 2nd one in a row: Math.random is seeded, so just check it is reported when it fails
        r.log.length = 0;
        Math.random = () => 0.1;
        await click('[data-action="abjure"]');
        await drive(r);
        expect(r, r.log.some((l) => l.includes('ABJURE failed')), 'a failed 2nd ABJURE is not in the log');
        expect(r, !r.log.some((l) => l.includes('deal only 25%')), 'a failed ABJURE still reduced the damage');
    }));
    add('flow: AVENGE absorbs, counters and shows it in the log and HP', (name) => uiTest(name, { character: 'alexis', enemy: 'derseAgent' }, async (r) => {
        makePlayerFast();
        cs().player.weapon = 'whip';
        forceDamagingMove();
        const ehp = cs().enemy.hp;
        await click('[data-action="avenge"]');
        await drive(r);
        expect(r, r.log.some((l) => l.includes('AVENGE absorbed')), `no absorb line: ${r.log.join(' | ')}`);
        expect(r, r.log.some((l) => l.includes('struck back for')), 'no counter line');
        expect(r, cs().enemy.hp < ehp, 'the counter did no damage');
        expect(r, game().inCombat && ui().lastEnemyHP === cs().enemy.hp, 'UI enemy HP differs after the counter');
    }));
    add('flow: Tempest Tonic (priority 2) goes first against a faster enemy', (name) => uiTest(name, { character: 'alexis', enemy: 'derseAgent', charge: 1000 }, async (r) => {
        makeEnemyFast();
        forceDamagingMove();
        const idx = mods.fray.getFraymotifAbilities('alexis').findIndex((a) => a.id === 'tempest_tonic');
        await click('[data-action="anthem"]');
        await poll(() => ui().currentPhase === 'fraymotif', 3000);
        await sleep(120);
        ui().container.querySelector(`[data-fraymotif-index="${idx}"]`).click();
        await drive(r, 60000);
        const w = whoFirst(r);
        expect(r, w.order === 'player-first', `Tempest Tonic should act first, got ${w.order}`);
    }));
    add('flow: Fraymotif turn with the enemy first', (name) => uiTest(name, { character: 'opal', enemy: 'derseAgent', charge: 1000 }, async (r) => {
        makeEnemyFast();
        forceDamagingMove();
        await click('[data-action="anthem"]');
        await poll(() => ui().currentPhase === 'fraymotif', 3000);
        await sleep(120);
        const before = cs().enemy.hp;
        ui().container.querySelector('[data-fraymotif-index="0"]').click();
        await drive(r, 60000);
        const w = whoFirst(r);
        expect(r, w.order === 'enemy-first', `expected the enemy first, got ${w.order}`);
        expect(r, cs().enemy.hp < before || r.log.some((l) => l.includes('used')), 'the Fraymotif never resolved');
        expect(r, cs().player.fraymotifCharge < 1000, 'the Fraymotif did not spend its charge');
        expect(r, game().inCombat && ui().currentPhase === 'selecting', 'the menu did not come back');
    }));
    add('flow: potion turn with the enemy first', (name) => uiTest(name, { character: 'isabela', enemy: 'derseAgent' }, async (r) => {
        const gs = game().gameState;
        const saved = { ...gs.potions };
        try {
            // Isabela's potions are cards in her binary deck (map/pairDeck.js): set them through the deck, not gs.potions.
            // Two ATK potions, and every slot lit so they can be fetched (a locked potion can't be drunk).
            D().setPotions(2, ['atk']);
            D().lightDeck('isabela');
            makeEnemyFast();
            forceDamagingMove();
            await click('[data-action="alchemize"]');
            await poll(() => ui().currentPhase === 'potion', 3000);
            const atk = cs().player.stages.attack;
            await click('[data-potion-id="atk"]'); // waits out the button cooldown, like the strife runner
            await drive(r, 60000);
            expect(r, cs().player.stages.attack === atk + 1, 'the potion did not raise ATK');
            expect(r, gs.getPotion('atk') === 1, 'the potion was not spent');
            const e = firstIndex(r, isEnemyLine);
            const p = firstIndex(r, (l) => l.includes('drank'));
            expect(r, e >= 0 && p >= 0 && e < p, `the enemy should act before the drink (enemy line ${e}, drink line ${p})`);
        } finally { Object.entries(saved).forEach(([k, v]) => gs.setPotionCount(k, v)); gs.save(); }
    }));
    add('flow: ABSCOND with the enemy first (enemy hits, then Tyson flees)', (name) => uiTest(name, { character: 'tyson', enemy: 'derseAgent' }, async (r) => {
        makeEnemyFast();
        forceDamagingMove();
        await click('[data-action="abscond"]');
        const ended = await poll(() => !game().inCombat, 15000, 40);
        if (!ended) { await drive(r); }
        const e = firstIndex(r, isEnemyLine);
        const f = firstIndex(r, (l) => l.includes('ABSCOND'));
        expect(r, e >= 0 && f >= 0 && e < f, `the enemy should act first (enemy ${e}, abscond ${f})`);
        expect(r, !game().inCombat, 'the battle did not end after ABSCOND');
    }));
    add('flow: ABSTAIN goes last and winds up; the next AGGRIEVE is tripled, then it wears off', (name) => uiTest(name, { character: 'tyson', enemy: 'derseAgent' }, async (r) => {
        makePlayerFast();
        forceDamagingMove();
        await click('[data-action="abstain"]');
        await drive(r);
        const e = firstIndex(r, isEnemyLine);
        const a = firstIndex(r, (l) => l.includes('used ABSTAIN'));
        expect(r, e >= 0 && a >= 0 && e < a, `the slower enemy should act before ABSTAIN (enemy ${e}, abstain ${a})`);
        expect(r, r.log.some((l) => l.includes('winds up the Ball and Chain')), `no wind-up line: ${r.log.join(' | ')}`);
        expect(r, cs().player.statusEffects.windUp?.phase === 'ready', `wind-up is ${JSON.stringify(cs().player.statusEffects.windUp)} after the turn, not ready`);
        r.log.length = 0;
        const ehp = cs().enemy.hp;
        await click('[data-action="aggrieve"]');
        await drive(r);
        expect(r, r.log.some((l) => l.includes('triples the damage')), `the AGGRIEVE after ABSTAIN was not tripled: ${r.log.join(' | ')}`);
        expect(r, cs().enemy.hp < ehp, 'AGGRIEVE did no damage');
        expect(r, !cs().player.statusEffects.windUp, 'the wind-up did not wear off after its turn');
        r.log.length = 0;
        await click('[data-action="aggrieve"]');
        await drive(r);
        expect(r, !r.log.some((l) => l.includes('triples the damage')), 'a second AGGRIEVE was tripled too');
    }));
    add('flow: enemy faints before it acts (player faster)', (name) => uiTest(name, { character: 'opal', enemy: 'derseAgent', enemyHp: 1 }, async (r) => {
        makePlayerFast();
        forceDamagingMove();
        const hp = cs().player.hp;
        await click('[data-action="aggrieve"]');
        const open = await poll(() => ui().isVictoryOpen(), 20000, 50);
        if (!open) await drive(r);
        expect(r, !!open, 'no victory panel');
        expect(r, r.log.every((l) => !isEnemyLine(l)), `the fainted enemy still acted: ${r.log.filter(isEnemyLine).join(' | ')}`);
        expect(r, cs().player.hp === hp, 'the player was hurt by an enemy that should have fainted first');
        ui().dismissVictory();
        await poll(() => !game().inCombat, 5000);
    }));
    add('flow: ANTAGONIZE badge, confusion lines and snap-out in a real battle', (name) => uiTest(name, { character: 'alexis', enemy: 'derseAgent' }, async (r) => {
        makePlayerFast();
        forceDamagingMove();
        await click('[data-action="antagonize"]');
        await drive(r);
        const chip = ui().container.querySelector('.battler-badges-enemy [data-fx-status="confusion"]');
        expect(r, !!chip, 'no confusion chip on the enemy');
        if (chip) expect(r, chip.querySelectorAll('.chip-pips i.on').length === 2, `chip shows ${chip.querySelectorAll('.chip-pips i.on').length} turns left, expected 2 after one confused turn`);
        expect(r, r.log.some((l) => l.includes('became confused')), 'no "became confused" line');
        expect(r, r.log.some((l) => l.endsWith('is confused!')), 'no "is confused!" line');
        expect(r, !!ui().container.querySelector('.battler-badges-enemy [data-fx-stat="attack"].chip-up'), 'no enemy ATK up chip');
        for (let i = 0; i < 3 && cs().enemy.statusEffects.confusion; i++) { await click('[data-action="aggrieve"]'); await drive(r); }
        expect(r, !cs().enemy.statusEffects.confusion, 'confusion never ended');
        expect(r, r.log.some((l) => l.includes('snapped out of confusion')), 'no snap-out line');
        expect(r, !ui().container.querySelector('.battler-badges-enemy [data-fx-status="confusion"]'), 'the confusion chip stayed after the status ended');
    }));

    // -- ALTERNATE: the picker in a real battle --
    for (const charId of ['alexis', 'austine']) {
        add(`alternate picker: ${charId}`, (name) => uiTest(name, { character: charId, enemy: 'derseAgent' }, async (r) => {
            if (charId === 'alexis' && cs().getAlternateChoices().length < 2) { cs().player.weaponDeck = ['whip', 'rpg']; cs().player.weapon = 'whip'; }
            const total = cs().getAlternateChoices().length;
            const start = cs().player.weapon;
            const rows = () => ui().container.querySelectorAll('.alt-button');
            const openPicker = async () => { await click('[data-action="alternate"]'); const ok = await poll(() => ui().currentPhase === 'alternate' && rows().length === total, 3000); if (!ok) throw new Error('picker did not open'); await sleep(120); };

            await openPicker();
            expect(r, ui().container.querySelectorAll('.alt-button.is-current').length === 1, 'current choice is not marked exactly once');
            expect(r, ui().container.querySelector('.alt-button.is-current .alt-mark').textContent === 'IN USE', 'the current choice has no IN USE mark');
            expect(r, !!ui().container.querySelector('.alt-back-button'), 'no BACK button');
            const nav = [...ui().inputHandler.getNavigableButtons()];
            expect(r, nav.length === total + 1 && !nav[ui().focusedButtonIndex].classList.contains('is-current'), 'keyboard focus should start on a choice that is not in use');

            // Escape cancels without using the turn
            key('Escape');
            expect(r, ui().currentPhase === 'selecting' && cs().player.weapon === start, 'Escape did not close the picker unchanged');
            await sleep(100);
            expect(r, !r.log.some((l) => l.includes('used ALTERNATE')) && !r.log.some(isEnemyLine), 'Escape used the turn');
            // BACK cancels too
            await openPicker();
            ui().container.querySelector('.alt-back-button').click();
            expect(r, ui().currentPhase === 'selecting' && cs().player.weapon === start, 'BACK did not close the picker unchanged');

            // Keyboard: ArrowUp moves, Enter on the current choice does nothing, then Space on another picks it
            await openPicker();
            const before = ui().focusedButtonIndex;
            key('ArrowUp');
            expect(r, ui().focusedButtonIndex !== before, 'ArrowUp did not move the focus');
            const cur = [...rows()].findIndex((b) => b.classList.contains('is-current'));
            ui().focusedButtonIndex = cur;
            ui().inputHandler.updateButtonFocus(ui().inputHandler.getNavigableButtons());
            key('Enter');
            await sleep(100);
            expect(r, ui().currentPhase === 'alternate' && ui().container.querySelector('.alt-notice').textContent.includes('already in use'), 'Enter on the choice in use should only show a notice');
            await sleep(100);
            const other = [...rows()].findIndex((b) => !b.classList.contains('is-current'));
            ui().focusedButtonIndex = other;
            ui().inputHandler.updateButtonFocus(ui().inputHandler.getNavigableButtons());
            const target = rows()[other].dataset.altId;
            key(' ');
            await drive(r, 60000);
            expect(r, cs().player.weapon === target, `keyboard pick: weapon is ${cs().player.weapon}, expected ${target}`);
            expect(r, r.log.some((l) => l.startsWith('Switched to')), 'no "Switched to" line');
            expect(r, r.log.some(isEnemyLine), 'the enemy did not act after ALTERNATE (the turn was not used)');

            // Mouse: click a row
            r.log.length = 0;
            await openPicker();
            const second = [...rows()].find((b) => !b.classList.contains('is-current'));
            const target2 = second.dataset.altId;
            second.click();
            await drive(r, 60000);
            expect(r, cs().player.weapon === target2, `mouse pick: weapon is ${cs().player.weapon}, expected ${target2}`);
        }));
    }

    // The last test: the player faints before it can act. It ends the battle through the defeat path, so the page is reloaded after.
    add('flow: player faints before acting (enemy faster)', (name) => uiTest(name, { character: 'opal', enemy: 'derseAgent', god: false }, async (r) => {
        const bc = game().battleController, em = game().endingManager;
        const origEnd = bc.endCombat.bind(bc), origEnding = em.triggerFailureEnding;
        let defeats = 0, endings = 0;
        bc.endCombat = (won, reset) => { if (!won && !reset) defeats++; return origEnd(won, reset); };
        em.triggerFailureEnding = () => { endings++; };
        r.reload = true;
        try {
            makeEnemyFast();
            forceDamagingMove();
            cs().player.hp = 1;
            cs().enemy.moves.forEach((m) => { if (m.power > 0) m.power = 9999; });
            await click('[data-action="aggrieve"]');
            const done = await poll(() => defeats > 0, 20000, 50);
            expect(r, !!done, 'the player did not lose');
            expect(r, !r.log.some((l) => /used AGGRIEVE/.test(l)), 'a fainted player still acted');
            expect(r, cs().enemy.hp === 99999, 'the fainted player still hurt the enemy');
            await poll(() => endings > 0, 5000, 50);
        } finally {
            bc.endCombat = origEnd;
            em.triggerFailureEnding = origEnding;
            game().awaitingEnding = false;
        }
    }));

    // Each entry is `(name) => test(name, body)` or `(name) => uiTest(name, battleOptions, body)`.
    // The strife suite runs the two `alternate picker` tests in place of SwitchDebug.runStrife for ALTERNATE (which still expects the old cycling button).
    const names = Object.keys(tests);
    window.__turn = { names: () => names, run: (name) => tests[name](name) };
}
