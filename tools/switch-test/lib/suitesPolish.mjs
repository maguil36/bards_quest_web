// suitesPolish.mjs: the `polish` suite: no talk icon over a following teammate, no strife tooltip while a turn resolves, the HEALTH VIAL and strife motion (suitesVial.mjs), the strife option animations (suitesStrifeFx.mjs).
import { Session } from './session.mjs';
import { installTurnTests } from './turnPage.mjs';
import { installPartyBattleTests } from './partyBattlePage.mjs';
import { vialTests } from './suitesVial.mjs';
import { strifeFxTests } from './suitesStrifeFx.mjs';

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
    await s.page.addInitScript(installTurnTests);
    await s.page.addInitScript(installPartyBattleTests);
    await s.goto();
    await s.page.bringToFront();
    return s;
}

export async function polish(ctx, emit) {
    const s = await open(ctx);
    const out = [];
    const t = makeRunner(out, emit);
    const page = s.page;

    // ---- talk icon ----
    // Opal stands beside `id` (placed next to her), the party is `mode` for them; returns the prompt the map would draw and
    // what SPACE would talk to.
    const stand = (id, mode) => page.evaluate(([who, m]) => {
        const g = SwitchDebug.game, gs = g.gameState;
        if (gs.currentCharacter !== 'opal') g.switchToCharacter('opal');
        gs.party = m ? { [who]: m } : {};
        gs.sanitizeParty();
        let npc = g.npcs.find((n) => n.id === who);
        if (!npc) return { missing: true };
        g.player.x = npc.position.x + 20; g.player.y = npc.position.y;
        g.mapInteractions.checkForInteractions();
        return { missing: false, mode: gs.partyMode(who), prompt: g.interactionTarget, talk: g.mapInteractions.nearestTalkable(g.player.x + g.player.width / 2, g.player.y + g.player.height / 2)?.id || null };
    }, [id, mode]);
    const isTalkPrompt = (p) => !!p && /Talk/.test(p.label || '');

    // Opal stands on the tile beside the follower `id`, facing `dir` (map/mapInteractions.js npcPrompt: a following
    // teammate gets the prompt only when they are the NPC directly in front of the player).
    const beside = (id, dir) => page.evaluate(([who, facing]) => {
        const g = SwitchDebug.game, gs = g.gameState, t = g.tileSize;
        if (gs.currentCharacter !== 'opal') g.switchToCharacter('opal');
        gs.party = { [who]: 'follow' };
        gs.sanitizeParty();
        const npc = g.npcs.find((n) => n.id === who);
        if (!npc) return { missing: true };
        g.player.x = npc.position.x - t; g.player.y = npc.position.y; g.player.direction = facing;
        g.mapInteractions.checkForInteractions();
        return { missing: false, mode: gs.partyMode(who), prompt: g.interactionTarget, talk: g.mapInteractions.nearestTalkable(g.player.x + g.player.width / 2, g.player.y + g.player.height / 2)?.id || null };
    }, [id, dir]);

    await t('talk icon: a following teammate gets no prompt while you face away, and "SPACE: Talk" when you face them', async (r) => {
        const away = await beside('alexis', 'left');
        if (away.missing) { r.problems.push('Alexis is not on the map'); return; }
        if (away.mode !== 'follow') r.problems.push(`mode is ${away.mode}`);
        // Another dreamer may stand next to the spot (the 1F start group), and talking to them is right: only a prompt
        // that would talk to the follower herself is wrong.
        if (isTalkPrompt(away.prompt) && away.talk === 'alexis') r.problems.push(`talk prompt drawn over a follower while facing away: ${away.prompt.label}`);
        const facing = await beside('alexis', 'right');
        if (!isTalkPrompt(facing.prompt) || facing.prompt.label !== 'SPACE: Talk') r.problems.push(`no "SPACE: Talk" over a follower you face (${JSON.stringify(facing.prompt)})`);
        if (facing.talk !== 'alexis') r.problems.push(`nearestTalkable is ${facing.talk}`);
        await page.evaluate(() => { SwitchDebug.game.showingDialogue = false; });
        await page.keyboard.press('Space');
        await page.waitForTimeout(400);
        const open = await page.evaluate(() => { const g = SwitchDebug.game; return !!(g.showingDialogue || g.dialogueManager?.isActive); });
        if (!open) r.problems.push('Space did not open dialogue with the follower');
        await page.evaluate(() => { const g = SwitchDebug.game; g.gameOrchestrator.dialogueOrchestrator.endDialogue(); g.showDialogueUI(); });
    });
    await t('talk icon: drawn for a waiting member', async (r) => {
        const res = await stand('alexis', 'wait');
        if (res.missing) { r.problems.push('Alexis is not on the map'); return; }
        if (!isTalkPrompt(res.prompt)) r.problems.push(`no talk prompt for a waiting member (${JSON.stringify(res.prompt)})`);
    });
    await t('talk icon: drawn for an ordinary NPC', async (r) => {
        const res = await stand('alexis', null);
        if (res.missing) { r.problems.push('Alexis is not on the map'); return; }
        if (!isTalkPrompt(res.prompt)) r.problems.push(`no talk prompt for a normal NPC (${JSON.stringify(res.prompt)})`);
    });
    await page.evaluate(() => { const gs = SwitchDebug.game.gameState; gs.party = {}; gs.sanitizeParty(); });

    // ---- strife tooltip ----
    await page.evaluate(() => SwitchDebug.battle({ character: 'alexis', enemyHp: 99999, seed: 1, charge: 1000 }));
    await page.evaluate(() => { SwitchDebug.game.battleUI.cooldownDuration = 60; });
    await page.waitForTimeout(400);
    const sel = (id) => `[data-action="${id}"]`;
    const state = () => page.evaluate(() => {
        const ui = SwitchDebug.game.battleUI, tip = document.getElementById('battleTooltip');
        return { phase: ui.currentPhase, shown: !!tip && getComputedStyle(tip).display !== 'none', timer: ui.tooltipTimer !== null, charging: !!document.querySelector('.tip-charging') };
    });
    const waitPhase = async (phase, ms = 30000) => {
        const t0 = Date.now();
        while (Date.now() - t0 < ms) { if ((await state()).phase === phase) return true; await page.waitForTimeout(100); }
        return false;
    };

    await t('tooltip: still works when the menu is idle', async (r) => {
        await page.mouse.move(5, 5);
        await page.hover(sel('aggrieve'));
        await page.waitForTimeout(2400);
        const st = await state();
        if (st.phase !== 'selecting') r.problems.push(`phase is ${st.phase}`);
        if (!st.shown) r.problems.push('tooltip did not appear after 2 s on an idle menu');
    });
    await t('tooltip: a visible tooltip is hidden and its timer cancelled when the turn starts resolving', async (r) => {
        // Visible tooltip, then the phase flips to animating exactly as battleController does when a turn is picked.
        const st = await page.evaluate(async () => {
            const ui = SwitchDebug.game.battleUI, b = document.querySelector('[data-action="aggrieve"]');
            ui.hideTooltip();
            ui.displayTooltip(b); // a shown tooltip
            ui.tooltipButton = b; ui.tooltipTimer = setTimeout(() => {}, 5000); b.classList.add('tip-charging');
            ui.currentPhase = 'animating';
            const tip = document.getElementById('battleTooltip');
            const res = { shown: getComputedStyle(tip).display !== 'none', timer: ui.tooltipTimer !== null, charging: !!document.querySelector('.tip-charging') };
            ui.currentPhase = 'selecting';
            return res;
        });
        if (st.shown) r.problems.push('tooltip stayed visible when the turn started resolving');
        if (st.timer || st.charging) r.problems.push('the 2 s tooltip timer or shine was not cancelled');
        // And the real flow: picking AGGRIEVE moves to animating with no tooltip.
        await page.mouse.move(5, 5);
        await page.hover(sel('aggrieve'));
        await page.waitForTimeout(2300);
        await page.click(sel('aggrieve'));
        const after = await state();
        if (after.phase !== 'animating') r.problems.push(`phase is ${after.phase}, expected animating`);
        if (after.shown) r.problems.push('tooltip visible right after picking an option');
    });
    await t('tooltip: does not appear when hovering during the animation', async (r) => {
        // The turn panel replaces the strife buttons, but a hover or focus that still lands on one (a stale handle, a
        // focus update racing the re-render) must not start the 2 s wait. Hold on one for 2.6 s while the turn resolves.
        if (!(await waitPhase('selecting'))) { r.problems.push('menu never became idle'); return; }
        await page.waitForTimeout(300);
        await page.mouse.move(5, 5);
        await page.evaluate((q) => { window.__strifeBtn = document.querySelector(q); }, sel('abuse'));
        await page.click(sel('aggrieve'));
        await page.evaluate(() => SwitchDebug.game.battleUI.showTooltipForButton(window.__strifeBtn));
        const samples = [];
        for (let i = 0; i < 26; i++) { samples.push(await state()); await page.waitForTimeout(100); }
        const during = samples.filter((x) => x.phase === 'animating');
        if (during.length < 21) r.problems.push(`the turn ended too early to cover the 2 s wait (${during.length}/26 samples during animation)`);
        if (during.some((x) => x.shown)) r.problems.push('tooltip appeared while animating');
        if (during.some((x) => x.timer || x.charging)) r.problems.push('a tooltip timer or shine was started while animating');
        r.note = `${during.length}/${samples.length} samples during animation`;
    });
    await t('tooltip: comes back once the player can pick again', async (r) => {
        if (!(await waitPhase('selecting'))) { r.problems.push('menu never became idle again'); return; }
        await page.waitForTimeout(300);
        await page.mouse.move(5, 5);
        await page.hover(sel('aggrieve'));
        await page.waitForTimeout(2400);
        if (!(await state()).shown) r.problems.push('tooltip did not return on the idle menu');
    });

    // ---- strife tooltip: the real mouse and keyboard path ----
    // A player hovers an option and clicks it BEFORE the 2 s wait is over. The click re-renders the screen (new DOM), but the old
    // wait kept running and, 2 s after the hover began, showed the tooltip over the turn that was playing. A page-side sampler
    // (every 50 ms) records the phase, the tooltip's computed visibility, and any wait/shine, through the whole turn.
    const startSampler = () => page.evaluate(() => {
        clearInterval(window.__tipIv);
        window.__tip = [];
        window.__tipIv = setInterval(() => {
            const ui = SwitchDebug.game.battleUI, tip = document.getElementById('battleTooltip');
            let shown = false;
            if (tip) { const cs = getComputedStyle(tip), r = tip.getBoundingClientRect(); shown = cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0 && r.width > 0 && r.height > 0; }
            const m = window.__tipMouse;
            let native = null;
            if (m) for (let n = document.elementFromPoint(m.x, m.y); n; n = n.parentElement) if (n.hasAttribute('title')) { native = n.getAttribute('title'); break; }
            window.__tip.push({ phase: ui.currentPhase, shown, wait: ui.tooltipTimer !== null || !!document.querySelector('.tip-charging'), native });
        }, 50);
        if (!window.__tipMouseHook) { window.__tipMouseHook = true; document.addEventListener('mousemove', (e) => { window.__tipMouse = { x: e.clientX, y: e.clientY }; }, true); }
    });
    const stopSampler = () => page.evaluate(() => { clearInterval(window.__tipIv); return window.__tip; });
    const centre = async (selector) => { const b = await page.locator(selector).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    // Presses SPACE at each prompt until the menu is back for a new round; `chooseAgain` picks for the next ally of a party.
    const finishRound = async (chooseAgain) => {
        const t0 = Date.now();
        let calm = 0;
        while (Date.now() - t0 < 90000) {
            await page.waitForTimeout(120);
            const st = await page.evaluate(() => { const u = SwitchDebug.game.battleUI, c = SwitchDebug.game.battleController; return { phase: u.currentPhase, prompt: !!document.getElementById('continuePrompt'), typing: u.textRenderer.isTyping(), cmds: c.cmds ? c.cmds.size : 0, turn: !!c.turn, cool: u.buttonCooldownActive, inCombat: SwitchDebug.game.inCombat }; });
            if (!st.inCombat) return;
            if (st.prompt) { await page.keyboard.press('Space'); continue; }
            if (st.phase === 'target') { await page.keyboard.press('Enter'); continue; }
            if (st.phase === 'selecting' && !st.typing && !st.turn) {
                if (st.cmds > 0 && !st.cool) { await chooseAgain(); calm = 0; continue; }
                if (st.cmds === 0) { calm += 120; if (calm > 900) return; } else calm = 0;
            } else calm = 0;
        }
    };
    const judge = (r, samples, what) => {
        const off = samples.filter((x) => x.phase !== 'selecting');
        if (off.length < 10) r.problems.push(`${what}: the turn was too short to cover (${off.length} samples outside the idle menu)`);
        if (off.some((x) => x.shown)) r.problems.push(`${what}: the strife tooltip was visible while the turn played (${off.filter((x) => x.shown).length} samples, phase ${[...new Set(off.filter((x) => x.shown).map((x) => x.phase))]})`);
        if (off.some((x) => x.wait)) r.problems.push(`${what}: a tooltip wait or shine was running while the turn played (${off.filter((x) => x.wait).length} samples)`);
        if (samples.some((x) => x.native)) r.problems.push(`${what}: a native title tooltip sat under the mouse (${samples.find((x) => x.native).native})`);
        r.note = `${off.length}/${samples.length} samples outside the idle menu`;
    };
    const readyMenu = async () => {
        await page.waitForFunction(() => { const u = SwitchDebug.game.battleUI; return u.currentPhase === 'selecting' && !u.buttonCooldownActive && !document.getElementById('continuePrompt'); }, null, { timeout: 30000 });
        await page.waitForTimeout(300);
    };
    const freshBattle = async (opts) => {
        await page.evaluate(async () => { if (SwitchDebug.game.inCombat) await SwitchDebug.endBattle(); });
        await page.evaluate((o) => SwitchDebug.battle(o), { seed: 1, enemyHp: 99999, ...opts });
        await page.evaluate(() => { SwitchDebug.god(true); SwitchDebug.game.battleUI.cooldownDuration = 60; });
        await readyMenu();
    };
    const mouseClickOption = async (action, holdMs) => {
        const c = await centre(sel(action));
        await page.mouse.move(c.x, c.y, { steps: 6 });     // the mouse then rests here, as a player leaves it
        await page.waitForTimeout(holdMs);
        await page.mouse.down(); await page.mouse.up();
    };

    for (const [label, opts, hold] of [
        ['1 vs 1, click 0.9 s after the hover began', { character: 'alexis' }, 900],
        ['1 vs 1, click 1.6 s after the hover began', { character: 'alexis' }, 1600],
        ['party battle, click 0.9 s after the hover began', { character: 'opal', allies: ['alexis', 'tyson'], enemy: 'derseAgent', squad: ['derseGuard'] }, 900]
    ]) {
        await t(`tooltip (real mouse): none during the turn, ${label}`, async (r) => {
            await freshBattle(opts);
            await page.mouse.move(5, 5);
            await startSampler();
            await mouseClickOption('aggrieve', hold);
            await finishRound(async () => { await page.mouse.move(5, 5); await mouseClickOption('aggrieve', hold); });
            judge(r, await stopSampler(), 'mouse');
        });
    }
    await t('tooltip (real mouse): an ASSAIL turn (attack and enemy animations) shows none', async (r) => {
        await freshBattle({ character: 'opal' });
        await page.mouse.move(5, 5);
        await startSampler();
        await mouseClickOption('assail', 1000);
        await finishRound(async () => {});
        judge(r, await stopSampler(), 'mouse ASSAIL');
    });
    await t('tooltip (real mouse): the Fraymotif menu tooltip is gone when the cast plays', async (r) => {
        await freshBattle({ character: 'alexis', charge: 1000 });
        await page.mouse.move(5, 5);
        await startSampler();
        await mouseClickOption('anthem', 400);
        await page.waitForFunction(() => SwitchDebug.game.battleUI.currentPhase === 'fraymotif', null, { timeout: 5000 });
        await page.waitForTimeout(700);
        const c = await centre('.fraymotif-ability-button');
        await page.mouse.move(c.x, c.y, { steps: 5 });
        await page.waitForTimeout(500);                    // an instant tooltip is expected in this menu
        await page.mouse.down(); await page.mouse.up();
        await finishRound(async () => {});
        judge(r, (await stopSampler()).filter((x) => x.phase !== 'fraymotif'), 'mouse ANTHEM');
    });
    await t('tooltip (keyboard): arrows then Enter, none during the turn', async (r) => {
        await freshBattle({ character: 'alexis' });
        await startSampler();
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('ArrowUp');           // back on AGGRIEVE
        await page.waitForTimeout(700);
        await page.keyboard.press('Enter');
        await finishRound(async () => {});
        judge(r, await stopSampler(), 'keyboard');
    });
    await t('tooltip (keyboard, party battle): arrows, Enter, target step, none during the turn', async (r) => {
        await freshBattle({ character: 'opal', allies: ['alexis', 'tyson'], enemy: 'derseAgent', squad: ['derseGuard'] });
        await startSampler();
        const pick = async () => { await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(500); await page.keyboard.press('Enter'); };
        await pick();
        await finishRound(pick);
        judge(r, await stopSampler(), 'keyboard party');
    });
    await page.evaluate(async () => { if (SwitchDebug.game.inCombat) await SwitchDebug.endBattle(); });

    await vialTests({ t, page, freshBattle });
    await page.evaluate(async () => { if (SwitchDebug.game.inCombat) await SwitchDebug.endBattle(); });

    await strifeFxTests({ t, page, s, freshBattle });

    await s.close();
    return out;
}
