// suitesStrifeFx.mjs: tests of the strife option animations (battle/strifeAnims/), run inside the `polish` suite.
// `t` is the suite's test runner, `page` the Playwright page, `s` the Session (page errors, CSP), `freshBattle(opts)` starts a battle
// and waits for the command menu.
//
// - every strife option id (all characters, ANTHEM excluded) has its own registered animation, and no two use the same set of pieces;
// - each animation (and the variants: the wound-up ball and chain smash, AVENGE's counter, failed blocks, a miss), 1 vs 1 and squad: adds visible
//   pieces, moves or lights no sprite after it ends, leaves nothing behind, calls `done` once at about its duration, no page error;
// - replaced by another, or cut off by fxClear (the battle hiding): `done` still runs once and everything is cleaned up;
// - prefers-reduced-motion: a still frame for about 350 ms, no sprite movement;
// - the real buttons in a squad battle play each option's own animation (the 1 vs 1 buttons are checked by the `strife` suite).

const SOLO = { character: 'alexis', enemy: 'derseAgent' };
const SQUAD = { character: 'opal', allies: ['alexis', 'chloe'], enemy: 'derseAgent', squad: ['derseGuard', 'derseGuard'] };

// [label, option id, info]
const CASES = [
    ['aggrieve', 'aggrieve', {}], ['aggrieve (wound-up smash)', 'aggrieve', { heavy: true }], ['aggrieve (miss)', 'aggrieve', { didHit: false }],
    ['alternate', 'alternate', { fromName: 'Whip', choiceName: 'Fire Poker' }], ['antagonize', 'antagonize', {}], ['abuse', 'abuse', {}],
    ['avenge', 'avenge', {}], ['avenge (failed)', 'avenge', { failed: true }], ['avenge (counter)', 'avenge', { counter: true }],
    ['aggress', 'aggress', {}], ['accost', 'accost', {}], ['assail', 'assail', { hits: 4 }], ['apparate', 'apparate', {}], ['align', 'align', {}],
    ['accuse', 'accuse', {}], ['afflict', 'afflict', {}], ['annihilate', 'annihilate', {}], ['ameliorate', 'ameliorate', {}], ['avoid', 'avoid', {}],
    ['ambush', 'ambush', {}], ['abstain', 'abstain', {}], ['apologize', 'apologize', {}],
    ['abscond', 'abscond', {}], ['abjure', 'abjure', {}], ['abjure (failed)', 'abjure', { failed: true }], ['alchemize', 'alchemize', { potion: 'ruby' }],
    ['analyze', 'analyze', {}], ['assault', 'assault', {}]
];

// Runs one animation in the page and measures it. Returns { calls, cancelled, doneAt, dur, maxVisible, posed, left, restored, acting, classes }.
const measure = (page, id, info, opts = {}) => page.evaluate(async ([id, info, opts]) => {
    const ui = SwitchDebug.game.battleUI, c = ui.container, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const sprites = [c.querySelector('.player-sprite'), c.querySelector('.enemy-sprite')];
    const before = sprites.map((e) => (e && e.getAttribute('style')) || '');
    const classes = new Set();
    const mo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
        // The pieces (class sfx) and their kinds; the blink loop says nothing about the look.
        if (n.classList && n.classList.contains('sfx')) n.classList.forEach((cl) => { if (cl !== 'sfx' && cl !== 'sfx-blink') classes.add(cl); });
    })));
    mo.observe(ui.fxLayer(), { childList: true, subtree: true });
    let calls = 0, cancelled = null, doneAt = 0;
    const t0 = performance.now();
    const h = ui.playStrifeAnimation(id, info, (r) => { calls++; cancelled = r && r.cancelled; doneAt = Math.round(performance.now() - t0); });
    const dur = h ? h.duration : 0;
    let maxVisible = 0, posed = false, misses = 0;
    while (!calls && performance.now() - t0 < 6000) {
        if (opts.cutAt && performance.now() - t0 >= opts.cutAt) { if (opts.cut === 'clear') ui.fxClear(); else ui.playStrifeAnimation(opts.cut, {}, () => { window.__sfxSecond = (window.__sfxSecond || 0) + 1; }); }
        await sleep(20);
        const st = document.querySelector('#battleFxLayer .sfx-stage');
        if (st) {
            const vis = [...st.querySelectorAll('.sfx')].filter((e) => {
                const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
                return r.width > 0.5 && r.height > 0.5 && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
            }).length;
            maxVisible = Math.max(maxVisible, vis);
        }
        if (sprites[0] && sprites[0].style.transform && sprites[0].style.transform !== 'none') posed = true;
        misses = Math.max(misses, document.querySelectorAll('#battleFxLayer .fx-miss').length);
    }
    mo.disconnect();
    await sleep(opts.after || 300);
    const after = sprites.map((e) => (e && e.getAttribute('style')) || '');
    return {
        calls, cancelled, doneAt, dur, maxVisible, posed, misses, classes: [...classes].sort(),
        left: document.querySelectorAll('#battleFxLayer .sfx-stage, #battleFxLayer .sfx').length,
        restored: before.every((b, i) => b === after[i]), styles: after,
        acting: !!c.querySelector('.sq-acting'), second: window.__sfxSecond || 0
    };
}, [id, info, opts]);

export async function strifeFxTests({ t, page, s, freshBattle }) {
    const errs = () => ({ page: s.pageErrors.length, csp: s.csp.length, console: s.consoleErrors.length });
    const checkErrs = (r, e0) => {
        const e1 = errs();
        if (e1.page > e0.page) r.problems.push(`page errors: ${s.pageErrors.slice(e0.page).join(' | ')}`);
        if (e1.csp > e0.csp) r.problems.push(`CSP violations: ${s.csp.slice(e0.csp).join(' | ')}`);
        if (e1.console > e0.console) r.problems.push(`console errors: ${s.consoleErrors.slice(e0.console).join(' | ')}`);
    };

    await t('strife fx: every strife option has its own animation', async (r) => {
        await freshBattle(SOLO);
        const res = await page.evaluate(async () => {
            const m = await import('/games/switch/battle/strifeAnims/index.js');
            const ids = [...new Set(Object.values(window.STRIFE_OPTIONS).flat().map((o) => o.id))].filter((id) => id !== 'anthem');
            const anims = ids.map((id) => m.resolveStrifeAnimation(id, {}));
            return { ids, missing: ids.filter((id, i) => !anims[i] || typeof anims[i].run !== 'function'), shared: ids.filter((id, i) => anims.indexOf(anims[i]) !== i) };
        });
        if (res.ids.length < 23) r.problems.push(`only ${res.ids.length} option ids found`);
        if (res.missing.length) r.problems.push(`no animation for ${res.missing.join(', ')}`);
        if (res.shared.length) r.problems.push(`animations shared by more than one id: ${res.shared.join(', ')}`);
        r.note = `${res.ids.length} ids`;
    });

    const signatures = {};
    for (const [mode, opts] of [['1 vs 1', SOLO], ['squad', SQUAD]]) {
        await t(`strife fx: open a ${mode} battle`, async () => { await freshBattle(opts); await page.waitForTimeout(300); });
        for (const [label, id, info] of CASES) {
            await t(`strife fx: ${label} (${mode})`, async (r) => {
                const e0 = errs();
                const m = await measure(page, id, info);
                if (m.calls !== 1) r.problems.push(`done ran ${m.calls} times`);
                if (m.cancelled) r.problems.push('done reported cancelled');
                if (!(m.dur >= 400 && m.dur <= 1700)) r.problems.push(`duration ${m.dur} ms (want 400 to 1700)`);
                if (m.calls && Math.abs(m.doneAt - m.dur) > 250) r.problems.push(`done after ${m.doneAt} ms, duration ${m.dur}`);
                if (m.maxVisible < 1) r.problems.push('no visible piece on the stage');
                if (m.left) r.problems.push(`${m.left} piece(s) left in #battleFxLayer`);
                if (!m.restored) r.problems.push(`sprite styles not restored: ${JSON.stringify(m.styles)}`);
                if (m.acting) r.problems.push('sq-acting left on a slot');
                if (info.didHit === false && !m.misses) r.problems.push('a miss showed no MISS');
                checkErrs(r, e0);
                if (mode === '1 vs 1' && info.didHit !== false && !info.failed) signatures[label] = m.classes.join(' ');
                r.note = `${m.doneAt} ms, ${m.maxVisible} pieces${m.posed ? ', sprite moves' : ''}`;
            });
        }
    }

    await t('strife fx: no two options draw the same set of pieces', async (r) => {
        const seen = new Map();
        for (const [label, sig] of Object.entries(signatures)) {
            if (seen.has(sig)) r.problems.push(`${label} and ${seen.get(sig)} use the same pieces (${sig})`);
            else seen.set(sig, label);
        }
        if (Object.keys(signatures).length < 24) r.problems.push(`only ${Object.keys(signatures).length} signatures recorded`);
    });

    await t('strife fx: replaced mid-way, the first still calls done once and nothing is left', async (r) => {
        await freshBattle(SOLO);
        await page.evaluate(() => { window.__sfxSecond = 0; });
        const m = await measure(page, 'assault', {}, { cutAt: 200, cut: 'abuse', after: 1300 });
        if (m.calls !== 1) r.problems.push(`first done ran ${m.calls} times`);
        if (!m.cancelled) r.problems.push('the replaced one was not reported cancelled');
        if (m.doneAt > 400) r.problems.push(`the replaced one's done came at ${m.doneAt} ms, not at once`);
        if (m.second !== 1) r.problems.push(`the second one's done ran ${m.second} times`);
        if (m.left) r.problems.push(`${m.left} piece(s) left`);
        if (!m.restored) r.problems.push('sprite styles not restored');
    });
    await t('strife fx: fxClear (the battle hiding) cuts it off, done runs once, all cleaned up', async (r) => {
        await freshBattle(SQUAD);
        const m = await measure(page, 'annihilate', {}, { cutAt: 300, cut: 'clear' });
        if (m.calls !== 1) r.problems.push(`done ran ${m.calls} times`);
        if (!m.cancelled) r.problems.push('not reported cancelled');
        if (m.left) r.problems.push(`${m.left} piece(s) left`);
        if (!m.restored) r.problems.push('sprite styles not restored');
        if (m.acting) r.problems.push('sq-acting left on a slot');
    });
    await t('strife fx: reduced motion shows a still frame for about 350 ms, no sprite movement', async (r) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        try {
            await freshBattle(SOLO);
            for (const id of ['assault', 'avoid', 'alchemize']) {
                const m = await measure(page, id, {});
                if (m.calls !== 1) r.problems.push(`${id}: done ran ${m.calls} times`);
                if (!(m.doneAt >= 250 && m.doneAt <= 600)) r.problems.push(`${id}: done after ${m.doneAt} ms`);
                if (m.maxVisible < 1) r.problems.push(`${id}: no still frame`);
                if (m.posed) r.problems.push(`${id}: the sprite moved`);
                if (m.left) r.problems.push(`${id}: ${m.left} piece(s) left`);
            }
        } finally { await page.emulateMedia({ reducedMotion: null }); }
    });

    // ---- The real buttons on the squad stage ----
    // One command round: the character under test picks `id` (and its target), the other allies AGGRIEVE; SPACE through the
    // log until the character's menu is back (or the battle ended). Returns the animations that played and what was left.
    const round = async (id) => {
        await page.evaluate(() => {
            window.__sfxSeen = []; window.__lg = []; const u = SwitchDebug.game.battleUI; if (!u.__w) { u.__w = 1; const o = u.addLogMessage.bind(u); u.addLogMessage = (m, c) => { window.__lg.push(m); return o(m, c); }; }
            window.__sfxMo?.disconnect();
            window.__sfxMo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
                if (n.classList && n.classList.contains('sfx-stage')) window.__sfxSeen.push(n.dataset.anim);
            })));
            window.__sfxMo.observe(SwitchDebug.game.battleUI.fxLayer(), { childList: true });
        });
        const me = await page.evaluate(() => SwitchDebug.game.combatSystem.player.id);
        let clicked = false, resolving = false, ended = false;
        const t0 = Date.now();
        while (Date.now() - t0 < 45000) {
            const st = await page.evaluate(() => {
                const g = SwitchDebug.game, u = g.battleUI;
                return { inCombat: g.inCombat, phase: u.currentPhase, cool: u.buttonCooldownActive, cont: !!document.getElementById('continuePrompt'), who: g.combatSystem.player && g.combatSystem.player.id };
            });
            if (!st.inCombat) { ended = true; break; }
            if (clicked && (st.phase === 'animating')) resolving = true;
            if (st.cont) await page.keyboard.press('Space');
            else if (st.phase === 'target') await page.keyboard.press('Enter');
            else if (st.phase === 'alternate') await page.click('.alt-button:not(.is-current)');
            else if (st.phase === 'potion') await page.click('[data-potion-id="atk"]');
            // A squad asks who gets the potion (ALCHEMIZE targets self or an ally): Isabela herself.
            else if (st.phase === 'potionTarget') await page.click(`[data-potion-target-id="${me}"]`);
            else if (st.phase === 'selecting' && !st.cool) {
                if (st.who === me && resolving) break;
                if (st.who === me && !clicked) { await page.click(`[data-action="${id}"]`); clicked = true; }
                else if (st.who !== me) await page.click('[data-action="aggrieve"]');
            }
            await page.waitForTimeout(100);
        }
        await page.waitForTimeout(300);
        const res = await page.evaluate(() => {
            window.__sfxMo?.disconnect();
            const c = SwitchDebug.game.battleUI.container;
            return { lg: window.__lg, seen: window.__sfxSeen, left: document.querySelectorAll('#battleFxLayer .sfx-stage').length, posed: [...c.querySelectorAll('.player-sprite, .enemy-sprite, .sq-sprite')].some((e) => e.style.transform) };
        });
        return { ...res, ended, clicked, timedOut: Date.now() - t0 >= 45000 };
    };
    const PLAN = [
        ['opal', ['aggrieve', 'aggress', 'accost', 'assail', 'apparate']],
        ['alexis', ['antagonize', 'abuse', 'avenge']],
        ['nicholas', ['align', 'accuse', 'afflict', 'annihilate']],
        ['chloe', ['ameliorate', 'avoid', 'ambush']],
        // ABSTAIN winds up the ball and chain, so the AGGRIEVE after it plays the x3 smash.
        ['tyson', ['abstain', 'aggrieve', 'abjure', 'apologize', 'abscond']],
        ['isabela', ['abjure', 'alchemize', 'analyze', 'assault']],
        ['austine', ['alternate']]
    ];
    for (const [char, ids] of PLAN) {
        await t(`strife fx (real buttons, squad): ${char}: ${ids.join(', ')}`, async (r) => {
            const e0 = errs();
            const partner = char === 'alexis' ? 'opal' : 'alexis';
            // Two ATK potions (the alchemize step drinks ATK), every slot lit so they can be fetched.
            await page.evaluate(() => { SwitchDebug.setPotions(2, ['atk']); SwitchDebug.lightDeck('isabela'); });
            await freshBattle({ character: char, allies: [partner], enemy: 'derseAgent', squad: ['derseGuard'] });
            const notes = [];
            for (const id of ids) {
                // The guard's Beat Stick may make this character flinch (it loses the action, so no animation): not what is tested here.
                // The flinch is then logged for the character; press the same button again (up to 4 tries).
                let res = await round(id);
                for (let tries = 0; tries < 3 && res.clicked && !res.ended && !res.seen.includes(id)
                    && res.lg.some((l) => l.toLowerCase().startsWith(`${char} flinched and couldn't move`)); tries++) res = await round(id);
                if (!res.clicked) { r.problems.push(`${id}: the button was never pressed`); break; }
                if (res.timedOut) r.problems.push(`${id}: the round did not finish`);
                if (!res.seen.includes(id)) r.problems.push(`${id}: its animation did not play (saw ${res.seen.join(', ') || 'none'}) LOG ${res.lg.join(' | ')}`);
                if (res.left) r.problems.push(`${id}: ${res.left} stage(s) left after the round`);
                if (res.posed && !res.ended) r.problems.push(`${id}: a sprite was left moved`);
                const exits = id === 'apparate' || id === 'abscond';
                if (exits && !res.ended) r.problems.push(`${id}: the battle did not end`);
                if (!exits && res.ended) { r.problems.push(`${id}: the battle ended`); break; }
                notes.push(`${id}: ${res.seen.join('+')}`);
            }
            checkErrs(r, e0);
            r.note = notes.join('; ');
        });
    }
    await page.evaluate(async () => { if (SwitchDebug.game.inCombat) await SwitchDebug.endBattle(); });
}
