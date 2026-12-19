// suitesOpalLock.mjs: the `opal-lock` suite: Opal's five-step quest and her lock (map/mapCharacters.js opalPartDone,
// noteCharacterLeft, opalWaitsForAlexis; dialogue/dialogueLogic.js startSwitchDialogue; map/mapSentries.js noteTalk).
// Flows use the real conversation menu, the real story switch, TAB and the real save/load.
import { Session } from './session.mjs';

const REFUSAL = 'Not right now. I need to talk to Alexis first. Have them come find me.';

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

export async function opalLock(ctx, emit) {
    const s = await new Session(ctx.browser, ctx.base, ctx.outDir).open();
    await s.goto();
    const out = [];
    const t = makeRunner(out, emit);
    const page = s.page;

    // Back to a known state: `who` plays on base2, Opal's quest at `step`, no lock, no party, Tyson locked again.
    const reset = async (who = 'opal', step = 0) => {
        await page.bringToFront(); // the game loop only runs in the front tab
        await page.evaluate(async ([id, n]) => {
            const d = SwitchDebug, g = d.game, gs = g.gameState;
            if (g.inCombat) await d.endBattle();
            if (g.showingDialogue) { g.gameOrchestrator.dialogueOrchestrator.endDialogue(); g.showDialogueUI(); }
            d.noEncounters(true);
            g.gameOrchestrator.mapOrchestrator.mapWalkers.isActive = () => false;
            gs.party = {};
            gs.opalLeftAfterPart = false;
            gs.alexisMetOpalAfterQuest = false;
            gs.pendingQuestNotices = [];
            gs.fraymotifsUsed = {};
            d.setQuestStep('opal', n);
            // Tyson unlocks at opal_3 (tyson_3 is a step_done check): locked again below that, playable from there.
            d.setQuestStep('tyson', n >= 3 ? 3 : 2);
            if (n < 3) gs.unlockedCharacters.delete('tyson');
            d.setQuestStep('alexis', 3); // Alexis playable (anyone beat a boss)
            d.completeAllDialogues();
            if (gs.currentCharacter !== id) await d.switchTo(id, { force: false });
            await d.teleport('base2', 12, 17); // the open main hall (the old (12,9) is now a gap)
        }, [who, step]);
        await page.waitForFunction(() => SwitchDebug.mode() === 'map' && !SwitchDebug.game.transition, null, { timeout: 5000 });
        await page.waitForTimeout(150);
    };
    const state = () => page.evaluate(() => {
        const g = SwitchDebug.game, gs = g.gameState, q = gs.questProgress.opal;
        return {
            cur: gs.currentCharacter, step: q.currentStep, completed: q.completed, part: gs.opalPartDone(), left: gs.opalLeftAfterPart,
            met: gs.alexisMetOpalAfterQuest, canOpal: gs.canSwitchToCharacter('opal'), canTyson: gs.canSwitchToCharacter('tyson'),
            party: { ...gs.party }, mode: SwitchDebug.mode(), notices: [...(gs.pendingQuestNotices || [])]
        };
    });
    // Opens the conversation menu with `npc`, reports its options, clicks `option` (when given) and runs the dialogue to its end.
    const menu = (npc) => page.evaluate(async (who) => {
        const g = SwitchDebug.game;
        g.gameOrchestrator.showInteractionMenu(who);
        await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        const opts = [...document.querySelectorAll('#interactionMenuContent [data-option-id]')].map((el) => ({
            id: el.dataset.optionId, label: el.textContent, enabled: el.dataset.enabled === 'true', disabledClass: el.classList.contains('is-disabled'), hasReason: !!el.querySelector('.menu-reason')
        }));
        return opts;
    }, npc);
    const pick = (npc, option) => page.evaluate(async ([who, opt]) => {
        const g = SwitchDebug.game, dm = g.dialogueManager, dlg = g.gameOrchestrator.dialogueOrchestrator;
        g.gameOrchestrator.showInteractionMenu(who);
        await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        const el = document.querySelector(`#interactionMenuContent [data-option-id="${opt}"]`);
        if (!el) return { found: false };
        el.click();
        const lines = [];
        let guard = 0;
        while (dm.isActive && guard++ < 40) {
            const line = dm.getCurrentLine();
            if (line) lines.push(line.text);
            dm.completeTextInstantly?.();
            dlg.advanceDialogue();
        }
        if (g.showingDialogue) { dlg.endDialogue(); g.showDialogueUI(); }
        await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        return { found: true, lines };
    }, [npc, option]);
    const settle = async () => { await page.waitForTimeout(500); await page.waitForFunction(() => SwitchDebug.mode() === 'map' && !SwitchDebug.game.transition, null, { timeout: 5000 }); };

    await t('the five steps complete in order: part, switch away, Alexis talks (and Tyson unlocks at opal_3)', async (r) => {
        await reset('opal', 0);
        let st = await state();
        if (st.part || st.step !== 0) r.problems.push(`start: ${JSON.stringify(st)}`);
        await page.evaluate(() => SwitchDebug.setQuestStep('opal', 2));
        st = await state();
        if (st.part) r.problems.push('part done after two steps');
        if (st.canTyson) r.problems.push('Tyson playable before opal_3');
        // Step 3: all five fraymotifs used.
        await page.evaluate(() => {
            const g = SwitchDebug.game;
            g.gameState.fraymotifsUsed.opal = new Set([0, 1, 2, 3, 4]);
            g.questLogic.autoCompleteHistoricalActions('opal');
            g.questLogic.syncAll();
        });
        st = await state();
        if (!st.part || st.step !== 4 && st.step !== 3) r.problems.push(`after opal_3: ${JSON.stringify(st)}`);
        if (st.completed) r.problems.push('quest complete after her part');
        if (st.left) r.problems.push('locked while she is still the player');
        if (!st.canTyson) r.problems.push('Tyson did not unlock at opal_3');
        if (!st.notices.some((n) => /Opal's part is done/.test(n))) r.problems.push(`no completion notice: ${JSON.stringify(st.notices)}`);
        // Step 4: a real story switch away from her.
        await page.evaluate(() => { SwitchDebug.game.gameState.switchDialogueShown = { ...SwitchDebug.game.gameState.switchDialogueShown, 'opal->tyson': true }; });
        const res = await pick('tyson', 'switch');
        if (!res.found) { r.problems.push('no Switch option for Tyson'); return; }
        await settle();
        st = await state();
        if (st.cur !== 'tyson') { r.problems.push(`story switch did not happen: ${JSON.stringify(st)}`); return; }
        if (!st.left || st.step !== 4 || st.completed) r.problems.push(`after switching away: ${JSON.stringify(st)}`);
        if (st.canOpal) r.problems.push('Opal still playable after being left');
        // Step 5: Alexis (story switch from Tyson), then Alexis talks to Opal.
        await page.evaluate(() => { SwitchDebug.game.gameState.switchDialogueShown = { ...SwitchDebug.game.gameState.switchDialogueShown, 'tyson->alexis': true }; });
        await pick('alexis', 'switch');
        await settle();
        st = await state();
        if (st.cur !== 'alexis') { r.problems.push(`could not switch to Alexis: ${JSON.stringify(st)}`); return; }
        if (st.completed || st.met) r.problems.push(`complete before Alexis talked: ${JSON.stringify(st)}`);
        await pick('opal', 'cancel');
        st = await state();
        if (st.met || st.completed) r.problems.push('"Stop talking to them" counted as the talk');
        await pick('opal', 'talk');
        st = await state();
        if (!st.met || st.step !== 5 || !st.completed) r.problems.push(`after Alexis talked: ${JSON.stringify(st)}`);
        if (!st.canOpal) r.problems.push('Opal still locked after Alexis talked to her');
    });

    await t('the lock: Switch character is a normal option and Opal explains; TAB skips her; Ask to join is refused', async (r) => {
        await reset('tyson', 3);
        await page.evaluate(() => { SwitchDebug.game.gameState.opalLeftAfterPart = true; SwitchDebug.game.questLogic.syncAll(); });
        let st = await state();
        if (st.canOpal || st.step !== 4) r.problems.push(`setup: ${JSON.stringify(st)}`);
        const opts = await menu('opal');
        const sw = opts.find((o) => o.id === 'switch');
        if (!sw) r.problems.push('no Switch character option');
        else if (!sw.enabled || sw.disabledClass || sw.hasReason || sw.label !== 'Switch character') r.problems.push(`Switch option not plain: ${JSON.stringify(sw)}`);
        await page.evaluate(() => { const g = SwitchDebug.game; g.gameOrchestrator.dialogueOrchestrator.endDialogue(); g.showDialogueUI(); });
        const res = await pick('opal', 'switch');
        if (!res.lines.includes(REFUSAL)) r.problems.push(`no refusal line: ${JSON.stringify(res.lines)}`);
        await settle();
        st = await state();
        if (st.cur !== 'tyson') r.problems.push(`the switch happened anyway: ${st.cur}`);
        if (st.mode !== 'map') r.problems.push(`mode ${st.mode} after the refusal`);
        // Ask to join.
        const j = await pick('opal', 'partyJoin');
        if (!j.found) r.problems.push('no Ask to join option');
        st = await state();
        if (st.party.opal) r.problems.push('Opal joined while locked');
        // TAB: a stale party entry for Opal comes first; TAB goes to the next member.
        await page.evaluate(() => { SwitchDebug.game.gameState.party = { opal: 'wait', isabela: 'wait' }; });
        await page.keyboard.press('Tab');
        await page.waitForTimeout(2500);
        await page.waitForFunction(() => SwitchDebug.mode() === 'map', null, { timeout: 5000 });
        st = await state();
        if (st.cur !== 'isabela') r.problems.push(`TAB went to ${st.cur}, expected isabela (Opal skipped)`);
        // TAB away from Opal herself, before her part is done: no lock.
        await reset('opal', 2);
        await page.evaluate(() => { SwitchDebug.game.gameState.party = { isabela: 'wait' }; });
        await page.keyboard.press('Tab');
        await page.waitForTimeout(2500);
        st = await state();
        if (st.left) r.problems.push('TAB away from Opal before her part locked her');
        // TAB away from Opal after her part: locked, and she does not join the party.
        await reset('opal', 3);
        await page.evaluate(() => { SwitchDebug.game.gameState.party = { isabela: 'follow' }; });
        await page.keyboard.press('Tab');
        await page.waitForTimeout(2500);
        await page.waitForFunction(() => SwitchDebug.mode() === 'map', null, { timeout: 5000 });
        st = await state();
        if (st.cur !== 'isabela') r.problems.push(`TAB from Opal went to ${st.cur}`);
        if (!st.left || st.step !== 4) r.problems.push(`TAB away did not leave Opal: ${JSON.stringify(st)}`);
        if (st.party.opal) r.problems.push('Opal joined the party when left by TAB');
        if (st.canOpal) r.problems.push('Opal playable after TAB away');
    });

    await t('release: Alexis talking to Opal (Switch character) makes her playable, joinable, TAB-able', async (r) => {
        await reset('alexis', 3);
        await page.evaluate(() => { SwitchDebug.game.gameState.opalLeftAfterPart = true; SwitchDebug.game.questLogic.syncAll(); SwitchDebug.game.gameState.switchDialogueShown['alexis->opal'] = true; });
        let st = await state();
        if (st.canOpal) r.problems.push('setup: Opal not locked');
        await pick('opal', 'switch');
        await settle();
        st = await state();
        if (st.cur !== 'opal') r.problems.push(`Alexis's Switch character did not reach Opal: ${JSON.stringify(st)}`);
        if (!st.completed || st.step !== 5) r.problems.push(`quest not complete: ${JSON.stringify(st)}`);
        // Now anyone can switch to her and she can join.
        await reset('tyson', 5);
        await page.evaluate(() => { const gs = SwitchDebug.game.gameState; gs.opalLeftAfterPart = true; gs.alexisMetOpalAfterQuest = true; });
        const ok = await page.evaluate(() => { const gs = SwitchDebug.game.gameState; return { can: gs.canSwitchToCharacter('opal'), join: gs.partyJoinStatus('opal') }; });
        if (!ok.can || !ok.join.ok) r.problems.push(`Opal not free after opal_5: ${JSON.stringify(ok)}`);
        const j = await pick('opal', 'partyJoin');
        st = await state();
        if (!j.found || !st.party.opal) r.problems.push(`Opal did not join after the release: ${JSON.stringify(st.party)}`);
        await page.keyboard.press('Tab');
        await page.waitForTimeout(1500);
        await page.waitForFunction(() => SwitchDebug.mode() === 'map', null, { timeout: 5000 });
        st = await state();
        if (st.cur !== 'opal') r.problems.push(`TAB did not reach Opal: ${st.cur}`);
    });

    await t('spire states unchanged: B (part done) sentries for Opal only, C (Alexis talked) none', async (r) => {
        const count = () => page.evaluate(() => SwitchDebug.game.agents.filter((a) => a.sentry && !a.defeated).length);
        const spire = () => page.evaluate(() => import('/games/switch/map/mapSentries.js').then((m) => m.spireState(SwitchDebug.game.gameState)));
        await reset('opal', 2);
        if ((await spire()) !== 'closed') r.problems.push('state A not closed');
        await page.evaluate(() => { const g = SwitchDebug.game; g.gameState.fraymotifsUsed.opal = new Set([0, 1, 2, 3, 4]); g.questLogic.autoCompleteHistoricalActions('opal'); });
        await page.waitForTimeout(400);
        if ((await spire()) !== 'opalBarred') r.problems.push(`after her part: ${await spire()}`);
        if ((await count()) !== 2) r.problems.push(`as Opal in B: ${await count()} sentries`);
        await page.evaluate(() => { SwitchDebug.game.gameState.switchDialogueShown['opal->alexis'] = true; });
        await pick('alexis', 'switch');
        await settle();
        await page.evaluate(() => SwitchDebug.teleport('base2', 12, 17));
        await page.waitForTimeout(400);
        if ((await count()) !== 0) r.problems.push(`as Alexis in B: ${await count()} sentries`);
        await pick('opal', 'talk');
        if ((await spire()) !== 'open') r.problems.push('not open after Alexis talked');
    });

    // Old saves: write the old shape into localStorage, reload, let the quest sync run.
    const oldSave = async (patch) => {
        await page.evaluate((p) => {
            const gs = SwitchDebug.game.gameState;
            gs.save();
            gs.saveLocked = true;
            const data = JSON.parse(localStorage.getItem('switchGameState'));
            p.apply(data);
            localStorage.setItem('switchGameState', JSON.stringify(data));
        }, { apply: patch });
    };
    const reloadState = async () => {
        await s.reload();
        await page.bringToFront();
        await page.waitForTimeout(800);
        return state();
    };
    const patchOld = (cur, extra) => new Function('data', `
        data.currentCharacter = ${JSON.stringify(cur)};
        data.questProgress.opal = { unlocked: true, completed: true, currentStep: 3, progress: {} };
        data.unlockedCharacters = ['opal', 'alexis', 'tyson', 'isabela'];
        delete data.opalLeftAfterPart; delete data.alexisMetOpalAfterQuest;
        ${extra}`);

    await t('old save: Opal complete at step 3, someone else playing, Opal in the party -> reopened at opal_4, locked, dropped from the party', async (r) => {
        await reset('alexis', 0);
        await page.evaluate(() => SwitchDebug.setQuestStep('opal', 3));
        // functions do not cross page.evaluate, so build the patch inside the page
        await page.evaluate(() => {
            const gs = SwitchDebug.game.gameState;
            gs.save(); gs.saveLocked = true;
            const data = JSON.parse(localStorage.getItem('switchGameState'));
            data.currentCharacter = 'alexis';
            data.questProgress.opal = { unlocked: true, completed: true, currentStep: 3, progress: {} };
            data.unlockedCharacters = ['opal', 'alexis', 'tyson', 'isabela'];
            data.party = { opal: 'follow', isabela: 'follow' };
            delete data.opalLeftAfterPart; delete data.alexisMetOpalAfterQuest;
            localStorage.setItem('switchGameState', JSON.stringify(data));
        });
        const st = await reloadState();
        if (st.cur !== 'alexis') r.problems.push(`current ${st.cur}`);
        if (st.completed || st.step !== 4) r.problems.push(`quest not reopened at opal_4 done: ${JSON.stringify(st)}`);
        if (!st.left || st.canOpal) r.problems.push(`Opal not locked: ${JSON.stringify(st)}`);
        if (st.party.opal) r.problems.push('Opal stayed in the party');
        if (!st.party.isabela) r.problems.push('Isabela was dropped too');
    });
    await t('old save: Opal complete at step 3 and Alexis had talked to her -> quest complete, Opal free', async (r) => {
        await reset('alexis', 3);
        await page.evaluate(() => {
            const gs = SwitchDebug.game.gameState;
            gs.save(); gs.saveLocked = true;
            const data = JSON.parse(localStorage.getItem('switchGameState'));
            data.currentCharacter = 'alexis';
            data.questProgress.opal = { unlocked: true, completed: true, currentStep: 3, progress: {} };
            data.unlockedCharacters = ['opal', 'alexis', 'tyson', 'isabela'];
            data.alexisMetOpalAfterQuest = true;
            delete data.opalLeftAfterPart;
            localStorage.setItem('switchGameState', JSON.stringify(data));
        });
        const st = await reloadState();
        if (!st.completed || st.step !== 5) r.problems.push(`quest not complete: ${JSON.stringify(st)}`);
        if (!st.canOpal) r.problems.push('Opal locked');
    });
    await t('old save: Opal complete at step 3 and still the player -> reopened, not locked; leaving her locks her', async (r) => {
        await reset('opal', 3);
        await page.evaluate(() => {
            const gs = SwitchDebug.game.gameState;
            gs.save(); gs.saveLocked = true;
            const data = JSON.parse(localStorage.getItem('switchGameState'));
            data.currentCharacter = 'opal';
            data.questProgress.opal = { unlocked: true, completed: true, currentStep: 3, progress: {} };
            data.unlockedCharacters = ['opal', 'alexis', 'tyson', 'isabela'];
            delete data.opalLeftAfterPart; delete data.alexisMetOpalAfterQuest;
            localStorage.setItem('switchGameState', JSON.stringify(data));
        });
        let st = await reloadState();
        if (st.cur !== 'opal' || st.completed || st.step !== 3 || st.left) r.problems.push(`after load: ${JSON.stringify(st)}`);
        if (!st.part) r.problems.push('her part is not done');
        await page.evaluate(() => { const gs = SwitchDebug.game.gameState; gs.saveLocked = false; gs.switchDialogueShown = { ...gs.switchDialogueShown, 'opal->tyson': true }; gs.completeDialogue('opal', 'tyson'); });
        await pick('tyson', 'switch');
        await settle();
        st = await state();
        if (st.cur !== 'tyson' || !st.left || st.step !== 4 || st.canOpal) r.problems.push(`after leaving her: ${JSON.stringify(st)}`);
    });

    // Opal's reachability (map/mapOpalLock.js). The page's own copies of the walk rules (map/mapFollow.js, map/mapData.js)
    // are imported by the URL the page loaded them from. `pocketInfo` finds a base2 tile no walker reaches from the
    // player's tile (a pocket behind a gap, a closed gate or a boulder room) and a free tile beside the player.
    const pocketInfo = () => page.evaluate(async () => {
        const g = SwitchDebug.game, gs = g.gameState, t = g.tileSize;
        const url = (n) => performance.getEntriesByType('resource').map((e) => e.name).find((u) => u.includes(n));
        const F = await import(url('/map/mapFollow.js'));
        const floor = g.rooms.find((f) => f.id === 'base2');
        const blocked = F.blockedTiles(g);
        const start = { col: Math.round(g.player.x / t), row: Math.round(g.player.y / t) };
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        const seen = new Set([`${start.col},${start.row}`]);
        const queue = [start];
        for (let i = 0; i < queue.length; i++) {
            const c = queue[i];
            for (const [dc, dr] of dirs) {
                const col = c.col + dc, row = c.row + dr, k = `${col},${row}`;
                if (seen.has(k) || !F.canStand(g, floor, blocked, col, row)) continue;
                seen.add(k); queue.push({ col, row });
            }
        }
        let pocket = null;
        for (let row = floor.y; row < floor.y + floor.height && !pocket; row++) {
            for (let col = floor.x; col < floor.x + floor.width && !pocket; col++) {
                if (F.canStand(g, floor, blocked, col, row) && !seen.has(`${col},${row}`)) pocket = { col, row };
            }
        }
        const hall = dirs.map(([dc, dr]) => ({ col: start.col + dc, row: start.row + dr }))
            .find((c) => F.canStand(g, floor, blocked, c.col, c.row)) || null;
        return { pocket, hall, start };
    });

    await t('opal lock: Opal left in a pocket Alexis cannot walk to goes back to her base1 spawn, with a message', async (r) => {
        await reset('opal', 4);
        const info = await pocketInfo();
        if (!info.pocket || !info.hall) { r.problems.push(`no pocket or hall tile on base2: ${JSON.stringify(info)}`); return; }
        const res = await page.evaluate(async ([p, h]) => {
            const g = SwitchDebug.game, gs = g.gameState, t = g.tileSize;
            const D = await import(performance.getEntriesByType('resource').map((e) => e.name).find((u) => u.includes('/map/mapData.js')));
            g.player.x = p.col * t; g.player.y = p.row * t; g.player.isMoving = false;
            gs.characterPositions.tyson = { x: h.col * t, y: h.row * t };
            g.floatingTexts = [];
            const switched = g.switchToCharacter('tyson');
            const opal = g.npcs.find((n) => n.id === 'opal');
            const floor = g.getFloorAt(opal.position.x + t / 2, opal.position.y + t / 2);
            const spawn = D.SPAWNS.opal;
            return {
                switched, cur: gs.currentCharacter, left: gs.opalLeftAfterPart, floor: floor?.id || null,
                dist: (Math.abs(opal.position.x - spawn.x) + Math.abs(opal.position.y - spawn.y)) / t,
                saved: gs.characterPositions.opal, npc: { x: opal.position.x, y: opal.position.y },
                msg: (g.floatingTexts || []).some((f) => f.text === "Opal heads back to the Dreamer's Ground"),
            };
        }, [info.pocket, info.hall]);
        if (!res.switched || res.cur !== 'tyson' || !res.left) { r.problems.push(`story switch did not lock her: ${JSON.stringify(res)}`); return; }
        if (res.floor !== 'base1') r.problems.push(`Opal is on ${res.floor}, expected base1 (${JSON.stringify(res)})`);
        if (!(res.dist <= 3)) r.problems.push(`Opal is ${res.dist} tiles from her spawn: ${JSON.stringify(res)}`);
        if (!res.saved || res.saved.x !== res.npc.x || res.saved.y !== res.npc.y) r.problems.push(`saved position not updated: ${JSON.stringify(res)}`);
        if (!res.msg) r.problems.push('no "Opal heads back to the Dreamer\'s Ground" message');
    });

    await t('opal lock: Opal left in the open hall stays where she is, no message', async (r) => {
        await reset('opal', 4);
        const info = await pocketInfo();
        if (!info.hall) { r.problems.push(`no hall tile beside the player: ${JSON.stringify(info)}`); return; }
        const res = await page.evaluate(async (h) => {
            const g = SwitchDebug.game, gs = g.gameState, t = g.tileSize;
            const before = { x: g.player.x, y: g.player.y };
            gs.characterPositions.tyson = { x: h.col * t, y: h.row * t };
            g.floatingTexts = [];
            const switched = g.switchToCharacter('tyson');
            const opal = g.npcs.find((n) => n.id === 'opal');
            return {
                switched, cur: gs.currentCharacter, left: gs.opalLeftAfterPart,
                stayed: opal.position.x === before.x && opal.position.y === before.y,
                msg: (g.floatingTexts || []).some((f) => /Opal heads back/.test(f.text)),
            };
        }, info.hall);
        if (!res.switched || res.cur !== 'tyson' || !res.left) { r.problems.push(`story switch did not lock her: ${JSON.stringify(res)}`); return; }
        if (!res.stayed) r.problems.push('Opal moved although Alexis can walk to her');
        if (res.msg) r.problems.push('message shown although Opal was not moved');
    });

    const bad = [...s.pageErrors.map((e) => `page error: ${e}`), ...s.csp.map((e) => `CSP: ${e}`), ...s.consoleErrors.map((e) => `console error: ${e}`)];
    if (bad.length) { const col = { name: 'page-errors', ok: false, ms: 0, problems: [...new Set(bad)].slice(0, 12) }; out.push(col); emit(col); }
    await s.close();
    return out;
}
