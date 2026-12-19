// suitesSentry.mjs: the `sentry` suite: the spire sentries on base2 (map/mapSentries.js) and the three spire states
// (spireState): A Opal's quest open (sentries for everyone), B complete (sentries only for Opal, who is also left behind
// as a follower), C complete and Alexis has talked to her since (no sentries, Opal climbs). Moved from suites.mjs.
import { Session } from './session.mjs';

function makeRunner(out, onTest) {
    return async (name, fn) => {
        const rec = { name, ok: true, ms: 0, problems: [] };
        const t0 = Date.now();
        try { await fn(rec); } catch (e) { rec.problems.push(String(e.message || e).split('\n')[0]); }
        rec.ok = rec.problems.length === 0;
        rec.ms = Date.now() - t0;
        out.push(rec);
        onTest(rec);
        return rec;
    };
}

async function open(ctx) {
    const s = await new Session(ctx.browser, ctx.base, ctx.outDir).open();
    await s.goto();
    return s;
}

// Page-level problems seen during a suite (page errors, CSP violations, console errors) as one extra record.
function collectorRecord(s) {
    const problems = [
        ...s.pageErrors.map((e) => `page error: ${e}`),
        ...s.csp.map((e) => `CSP: ${e}`),
        ...s.consoleErrors.map((e) => `console error: ${e}`)
    ];
    const uniq = [...new Set(problems)];
    return uniq.length ? { name: 'page-errors', ok: false, ms: 0, problems: uniq.slice(0, 12) } : null;
}

export async function sentry(ctx, emit) {
    const s = await open(ctx);
    const out = [];
    const t = makeRunner(out, emit);
    const page = s.page;
    // Opal on open floor of base2, back in map mode with nothing open.
    const reset = async (tile = [12, 15], who = 'opal') => {
        await page.bringToFront(); // the game loop only runs in the front tab
        await page.evaluate(async ([x, y, id]) => {
            const d = SwitchDebug, g = d.game;
            if (g.inCombat) await d.endBattle();
            if (g.showingDialogue) { g.gameOrchestrator.dialogueOrchestrator.endDialogue(); g.showDialogueUI(); }
            g.gameState.party = {};
            // Leaving Opal after her part locks her (opalLeftAfterPart); these tests set the quest state by hand, so unlock first.
            g.gameState.opalLeftAfterPart = false;
            if (g.gameState.currentCharacter !== id) await d.switchTo(id);
            // The stair walkers and other guards must not interrupt: only sentry behaviour is tested.
            d.noEncounters(true);
            g.gameOrchestrator.mapOrchestrator.mapWalkers.isActive = () => false;
            await d.teleport('base2', x, y);
        }, [...tile, who]);
        await page.waitForFunction(() => SwitchDebug.mode() === 'map' && !SwitchDebug.game.transition && !SwitchDebug.game.inCombat, null, { timeout: 5000 });
        await page.waitForTimeout(150);
    };
    // The sentries now: floor-local position, direction, flags; and the stair tiles.
    const sentries = () => page.evaluate(() => {
        const g = SwitchDebug.game, f = g.rooms.find((r) => r.id === 'base2'), tl = g.tileSize;
        return g.agents.filter((a) => a.sentry && !a.defeated).map((a) => ({
            tx: a.x / tl - f.x, ty: a.y / tl - f.y, dir: a.direction, arriving: !!a.arriving, transient: a.transient, type: a.type, chasing: a.chasing, alerted: a.alerted
        })).sort((a, b) => a.tx - b.tx);
    });
    const player = () => page.evaluate(() => {
        const g = SwitchDebug.game, f = g.rooms.find((r) => r.id === 'base2'), tl = g.tileSize, p = g.player;
        return { tx: (p.x + p.width / 2) / tl - f.x, ty: (p.y + p.height / 2) / tl - f.y, x: p.x / tl - f.x, y: p.y / tl - f.y, floor: g.currentFloor.id, combat: g.inCombat, dialogue: !!g.showingDialogue, frozen: g.playerFrozen };
    });
    const hold = async (keys, ms) => {
        for (const k of keys) await page.keyboard.down(k);
        await page.waitForTimeout(ms);
        for (const k of keys.reverse()) await page.keyboard.up(k);
    };
    const faceAt = (tile, dir) => page.evaluate(async ([x, y, d]) => {
        const w = await SwitchDebug.teleport('base2', x, y);
        SwitchDebug.game.player.direction = d;
        return w;
    }, [tile[0], tile[1], dir]);
    const counts = () => page.evaluate(() => {
        const gs = SwitchDebug.game.gameState;
        return JSON.stringify({ defeated: gs.combatStats.agentsDefeated, grist: gs.grist, by: gs.enemiesDefeatedBy || {}, xp: gs.xp?.opal, lists: gs.defeatedAgents });
    });
    // Starts the fight with SPACE (pressing again through the encounter lines) and waits for the battle.
    const startFight = async () => {
        await page.evaluate(() => SwitchDebug.noEncounters(false)); // the debug no-fights switch also drops the sentry's encounter
        await page.keyboard.press('Space');
        for (let i = 0; i < 30; i++) {
            if (await page.evaluate(() => SwitchDebug.game.inCombat)) return true;
            await page.waitForTimeout(350);
            await page.keyboard.press('Space');
        }
        return page.evaluate(() => SwitchDebug.game.inCombat);
    };

    await t('as Opal on base2 both sentries stand on the spire stairs, facing in', async (r) => {
        await reset();
        const list = await sentries();
        if (list.length !== 2) { r.problems.push(`expected 2 sentries, got ${list.length}`); return; }
        const [w, e] = list;
        if (w.tx !== 0 || w.ty !== 15 || w.dir !== 'right') r.problems.push(`west sentry ${JSON.stringify(w)}`);
        if (e.tx !== 63 || e.ty !== 15 || e.dir !== 'left') r.problems.push(`east sentry ${JSON.stringify(e)}`);
        for (const a of list) {
            if (!a.transient || a.type !== 'derseGuard' || a.chasing || a.alerted || a.arriving) r.problems.push(`bad sentry ${JSON.stringify(a)}`);
        }
        const saved = await page.evaluate(() => localStorage.getItem('switchGameState') || '');
        if (/sentry/.test(saved)) r.problems.push('a sentry was written to the save');
    });
    await t('holding a key toward a stair never gets Opal onto it, from the side, the diagonal or either end', async (r) => {
        for (const [start, keys, east] of [[[5, 15], ['ArrowLeft'], false], [[1, 14], ['ArrowLeft', 'ArrowDown'], false], [[1, 16], ['ArrowLeft', 'ArrowUp'], false],
            [[60, 15], ['ArrowRight'], true], [[62, 14], ['ArrowRight', 'ArrowDown'], true], [[62, 16], ['ArrowRight', 'ArrowUp'], true]]) {
            await reset(start);
            for (let i = 0; i < 6; i++) {
                await hold([...keys], 250);
                const p = await player();
                // Distance of Opal's centre into the stair tile: her centre must never be inside it.
                const inside = east ? p.tx >= 63 : p.tx < 1;
                if (inside || p.floor !== 'base2' || p.combat || p.dialogue) { r.problems.push(`${keys.join('+')} from ${start}: ${JSON.stringify(p)}`); break; }
            }
            const p = await player();
            if (east ? p.x > 64.01 : p.x < 0.99) r.problems.push(`${keys.join('+')} from ${start}: Opal overlaps the stair tile (x ${p.x})`);
        }
    });
    await t('standing next to a sentry for a few seconds starts no fight, and shows the prompt', async (r) => {
        await reset();
        await faceAt([1, 15], 'left');
        await page.waitForTimeout(3500);
        const res = await page.evaluate(() => ({ combat: SwitchDebug.game.inCombat, dialogue: !!SwitchDebug.game.showingDialogue, frozen: SwitchDebug.game.playerFrozen, label: SwitchDebug.game.interactionTarget?.label || '' }));
        if (res.combat || res.dialogue || res.frozen) r.problems.push(`fight or freeze started on its own: ${JSON.stringify(res)}`);
        if (res.label !== 'SPACE: Fight') r.problems.push(`prompt is '${res.label}'`);
        const list = await sentries();
        if (list.some((a) => a.chasing || a.alerted)) r.problems.push('a sentry alerted or chased');
        // Facing away: no prompt, and SPACE starts nothing.
        await page.evaluate(() => { SwitchDebug.game.player.direction = 'right'; });
        await page.waitForTimeout(200);
        const away = await page.evaluate(() => SwitchDebug.game.interactionTarget?.label || '');
        if (/Fight/.test(away)) r.problems.push(`prompt shows while facing away: '${away}'`);
    });
    await t('SPACE facing a sentry starts a battle (east sentry too)', async (r) => {
        await reset();
        await faceAt([62, 15], 'right');
        await page.waitForTimeout(200);
        if (!(await startFight())) { r.problems.push('no battle after SPACE'); return; }
        const info = await page.evaluate(() => ({ sentry: !!SwitchDebug.game.currentAgentInCombat?.sentry, pending: SwitchDebug.game.gameState.pendingCombat }));
        if (!info.sentry) r.problems.push('the fight is not against the sentry');
        if (info.pending) r.problems.push(`a sentry fight is saved as pendingCombat: ${JSON.stringify(info.pending)}`);
        await page.waitForTimeout(1500); // let the battle music start before the battle ends
        await page.evaluate(() => SwitchDebug.endBattle()); // a flight: the sentry stays
        await page.waitForFunction(() => SwitchDebug.mode() === 'map', null, { timeout: 5000 });
        const after = await sentries();
        if (after.length !== 2) r.problems.push(`after fleeing there are ${after.length} sentries`);
    });
    await t('a won fight: the sentry is replaced from off the map, fast, the stair stays shut, nothing is counted', async (r) => {
        await reset();
        await faceAt([1, 15], 'left');
        await page.waitForTimeout(200);
        const before = await counts();
        if (!(await startFight())) { r.problems.push('no battle after SPACE'); return; }
        await page.waitForTimeout(1500);
        // Force the win through the controller (the real end of a won battle).
        await page.evaluate(() => { SwitchDebug.game.battleController.endCombat(true); });
        await page.waitForFunction(() => SwitchDebug.mode() === 'map' && !SwitchDebug.game.showingDialogue, null, { timeout: 5000 });
        // Hold toward the stair right away: Opal must not reach it. Sample the replacement meanwhile.
        const track = page.evaluate(() => new Promise((done) => {
            const g = SwitchDebug.game, f = g.rooms.find((x) => x.id === 'base2'), tl = g.tileSize;
            const log = [], t0 = performance.now();
            const tick = () => {
                const a = g.agents.find((x) => x.sentry && !x.defeated && x.sentryIndex === 0);
                const p = g.player;
                log.push({ ms: Math.round(performance.now() - t0), tx: a ? a.x / tl - f.x : null, arriving: a ? !!a.arriving : null, px: (p.x + p.width / 2) / tl - f.x, floor: g.currentFloor.id });
                if (performance.now() - t0 < 1500) requestAnimationFrame(tick); else done(log);
            };
            tick();
        }));
        await hold(['ArrowLeft'], 1200);
        const log = await track;
        const seen = log.filter((e) => e.tx !== null);
        if (!seen.length) { r.problems.push('no replacement sentry appeared'); return; }
        if (!seen.some((e) => e.tx < 0)) r.problems.push(`never seen off the map (min tx ${Math.min(...seen.map((e) => e.tx))})`);
        const back = log.find((e) => e.tx === 0 && e.arriving === false);
        if (!back) r.problems.push('the replacement never settled on the stair');
        else if (back.ms > 700) r.problems.push(`replacement took ${back.ms} ms to reach the stair`);
        if (log.some((e) => e.floor !== 'base2' || e.px < 1)) r.problems.push('Opal got onto the stair or left the floor in between');
        const list = await sentries();
        if (list.length !== 2) r.problems.push(`${list.length} sentries after the respawn`);
        const after = await counts();
        if (after !== before) r.problems.push(`counts changed: ${before} -> ${after}`);
    });
    // ---- the three spire states ----
    // A: Opal's quest open. B: complete. C: complete and Alexis has talked to her since (alexisMetOpalAfterQuest).
    const setState = (state) => page.evaluate((st) => {
        const d = SwitchDebug, gs = d.game.gameState;
        if (st === 'A') d.setQuestStep('opal', 0); else d.completeQuest('opal');
        gs.alexisMetOpalAfterQuest = st === 'C';
        gs.opalLeftAfterPart = false;
        gs.save();
    }, state);
    // What the stairs say for `id`: the base2 stairs up into the spires, and the spire stairs down to base2.
    const refusals = (id) => page.evaluate((who) => {
        const g = SwitchDebug.game;
        const up = g.stairs.filter((st) => st.floor === 'base2' && st.to !== 'base1');
        const down = g.stairs.filter((st) => st.to === 'base2' && st.floor !== 'base1');
        return { up: up.map((st) => g.stairRefusedFor(st, who)), down: down.map((st) => g.stairRefusedFor(st, who)) };
    }, id);
    const floorNow = () => page.evaluate(() => SwitchDebug.game.currentFloor.id);
    const sentryExpected = (st, who) => st === 'A' || (st === 'B' && who === 'opal');

    await t('three states: who meets the sentries on 2F, what the stairs refuse, and who walks up the west stair', async (r) => {
        for (const st of ['A', 'B', 'C']) {
            for (const who of ['opal', 'alexis']) {
                await reset([3, 15], who);
                await setState(st);
                await page.waitForTimeout(250);
                const barred = sentryExpected(st, who);
                const n = (await sentries()).length;
                if (n !== (barred ? 2 : 0)) r.problems.push(`state ${st} as ${who}: ${n} sentries (expected ${barred ? 2 : 0})`);
                const ref = await refusals(who);
                if (ref.up.some((x) => x !== barred)) r.problems.push(`state ${st} as ${who}: up stairs refused ${JSON.stringify(ref.up)}`);
                const downRefused = st === 'B' && who === 'opal';
                if (ref.down.some((x) => x !== downRefused)) r.problems.push(`state ${st} as ${who}: down stairs refused ${JSON.stringify(ref.down)}`);
                await page.evaluate(() => { SwitchDebug.game.player.direction = 'left'; });
                await hold(['ArrowLeft'], 1500);
                await page.waitForTimeout(800);
                const floor = await floorNow();
                if (barred && floor !== 'base2') r.problems.push(`state ${st}: ${who} got up the west stair (floor ${floor})`);
                if (!barred && floor !== 'west3') r.problems.push(`state ${st}: ${who} could not take the west stair (floor ${floor})`);
            }
        }
    });
    await t('state A as another character: a beaten sentry is replaced at once and the stair stays shut', async (r) => {
        await reset([12, 15], 'alexis');
        await setState('A');
        await faceAt([1, 15], 'left');
        await page.waitForTimeout(250);
        if ((await sentries()).length !== 2) r.problems.push('Alexis meets no sentries in state A');
        if (!(await startFight())) { r.problems.push('no battle after SPACE'); return; }
        await page.waitForTimeout(1200);
        await page.evaluate(() => { SwitchDebug.game.battleController.endCombat(true); });
        await page.waitForFunction(() => SwitchDebug.mode() === 'map' && !SwitchDebug.game.showingDialogue, null, { timeout: 5000 });
        await hold(['ArrowLeft'], 1200);
        const p = await player();
        if (p.floor !== 'base2' || p.tx < 1) r.problems.push(`Alexis got onto the stair: ${JSON.stringify(p)}`);
        const list = await sentries();
        if (list.length !== 2 || list.some((a) => a.arriving)) r.problems.push(`after the win: ${JSON.stringify(list)}`);
    });
    // Under the lock (map/mapCharacters.js opalWaitsForAlexis) a follower Opal exists only when she was already a party member
    // before her part was done; the moment she is left she drops out of the party. So state B has no following Opal, and state C does.
    await t('Opal as a follower: cannot follow in state B once left (dropped from the party), follows and climbs in state C', async (r) => {
        // State B, Opal left: she can't join, and a stale party entry is dropped.
        await reset([4, 15], 'alexis');
        await setState('B');
        const b = await page.evaluate(() => {
            const gs = SwitchDebug.game.gameState;
            gs.opalLeftAfterPart = true;
            const status = gs.partyJoinStatus('opal');
            gs.party = { opal: 'follow' };
            const dropped = gs.sanitizeParty();
            return { status, party: { ...gs.party }, canSwitch: gs.canSwitchToCharacter('opal'), dropped };
        });
        if (b.status.ok || b.status.code !== 'notReady') r.problems.push(`state B: Opal can join: ${JSON.stringify(b.status)}`);
        if (b.canSwitch) r.problems.push('state B: Opal can be switched to once left');
        if (b.party.opal) r.problems.push('state B: sanitizeParty kept the locked Opal');
        // State B, Opal a member when her part completes: she leaves the party at once.
        await reset([4, 15], 'alexis');
        await setState('A');
        const dropNow = await page.evaluate(() => {
            const g = SwitchDebug.game, gs = g.gameState;
            gs.party = { opal: 'follow' };
            SwitchDebug.setQuestStep('opal', 3);
            gs.settleOpalLeft();
            return { ...gs.party };
        });
        if (dropNow.opal) r.problems.push('Opal stayed in the party when her part was done while someone else played');
        // State C: she follows Alexis up the west stair.
        await reset([4, 15], 'alexis');
        await setState('C');
        await page.evaluate(() => {
            const g = SwitchDebug.game, gs = g.gameState, f = g.rooms.find((x) => x.id === 'base2'), tl = g.tileSize;
            gs.party = { opal: 'follow' };
            gs.sanitizeParty();
            const n = g.npcs.find((x) => x.id === 'opal');
            n.position = { x: (f.x + 5) * tl, y: (f.y + 10) * tl };
            n.walk = null;
            g.player.direction = 'left';
        });
        const mode = await page.evaluate(() => SwitchDebug.game.gameState.partyMode('opal'));
        if (mode !== 'follow') { r.problems.push(`state C: Opal is not following (${mode})`); return; }
        await page.keyboard.down('ArrowLeft');
        await page.waitForFunction(() => SwitchDebug.game.currentFloor.id === 'west3', null, { timeout: 6000 }).catch(() => {});
        await page.keyboard.up('ArrowLeft');
        await page.waitForTimeout(1500);
        const res = await page.evaluate(() => {
            const g = SwitchDebug.game, n = g.npcs.find((x) => x.id === 'opal');
            return { floor: g.currentFloor.id, opal: g.getFloorAt(n.position.x + 16, n.position.y + 16)?.id };
        });
        if (res.floor !== 'west3') r.problems.push(`state C: Alexis did not get up (${res.floor})`);
        else if (res.opal !== 'west3') r.problems.push(`state C: following Opal ended on ${res.opal}, expected west3`);
        await page.evaluate(() => { SwitchDebug.game.gameState.party = {}; });
    });

    // ---- the flag: Alexis (played) talks to Opal after her quest ----
    // Opens the conversation menu with `npc` as the current character and clicks `option` in the DOM, then closes
    // whatever dialogue it started. Returns the flag afterwards and whether it is in the save.
    const talk = (npc, option) => page.evaluate(async ([who, opt]) => {
        const g = SwitchDebug.game;
        g.gameOrchestrator.showInteractionMenu(who);
        await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        const el = document.querySelector(`#interactionMenuContent [data-option-id="${opt}"]`);
        if (!el) return { found: false };
        el.click();
        let guard = 0;
        while (g.dialogueManager.isActive && guard++ < 20) { g.dialogueManager.completeTextInstantly?.(); g.dialogueManager.nextLine(); }
        if (g.showingDialogue) { g.gameOrchestrator.dialogueOrchestrator.endDialogue(); g.showDialogueUI(); }
        const saved = JSON.parse(localStorage.getItem('switchGameState') || '{}');
        return { found: true, flag: g.gameState.alexisMetOpalAfterQuest, saved: saved.alexisMetOpalAfterQuest, current: g.gameState.currentCharacter };
    }, [npc, option]);

    await t('the flag: only Alexis, played, talking to Opal after her quest sets it', async (r) => {
        await reset([12, 15], 'alexis');
        await setState('A');
        let res = await talk('opal', 'talk');
        if (!res.found) { r.problems.push('no Talk option for Opal'); return; }
        if (res.flag) r.problems.push('set while her quest is still open (state A)');
        await reset([12, 15], 'tyson');
        await setState('B');
        res = await talk('opal', 'talk');
        if (res.flag) r.problems.push('set by Tyson talking to Opal');
        await reset([12, 15], 'alexis');
        await setState('B');
        res = await talk('opal', 'cancel');
        if (res.flag) r.problems.push('set by "Stop talking to them"');
        res = await talk('opal', 'talk');
        if (!res.flag) r.problems.push('not set by Alexis talking to Opal in state B');
        if (res.saved !== true) r.problems.push(`not in the save (${res.saved})`);
        await reset([5, 15], 'opal');
        await page.waitForTimeout(250);
        if ((await sentries()).length) r.problems.push('Opal still meets sentries after Alexis talked to her');
    });
    await t('the flag is saved and loaded; an old save without it loads as not yet', async (r) => {
        await reset([12, 15], 'alexis');
        await setState('C');
        await s.reload();
        await page.bringToFront();
        let res = await page.evaluate(() => ({ flag: SwitchDebug.game.gameState.alexisMetOpalAfterQuest, done: SwitchDebug.game.gameState.hasFinishedQuest('opal') }));
        if (res.flag !== true || !res.done) r.problems.push(`after a reload: ${JSON.stringify(res)}`);
        await reset([5, 15], 'opal');
        await page.waitForTimeout(250);
        if ((await sentries()).length) r.problems.push('sentries for Opal after reloading state C');
        // An old save: the field is missing. Lock saving so no frame writes it back before the reload.
        await page.evaluate(() => {
            const gs = SwitchDebug.game.gameState;
            gs.save();
            gs.saveLocked = true;
            const data = JSON.parse(localStorage.getItem('switchGameState'));
            delete data.alexisMetOpalAfterQuest;
            localStorage.setItem('switchGameState', JSON.stringify(data));
        });
        await s.reload();
        await page.bringToFront();
        res = await page.evaluate(() => ({ flag: SwitchDebug.game.gameState.alexisMetOpalAfterQuest, done: SwitchDebug.game.gameState.hasFinishedQuest('opal') }));
        if (res.flag !== false || !res.done) r.problems.push(`old save: ${JSON.stringify(res)}`);
        await reset([5, 15], 'opal');
        await page.waitForTimeout(250);
        if ((await sentries()).length !== 2) r.problems.push('an old save (state B) shows no sentries for Opal');
    });
    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    await s.close();
    return out;
}
