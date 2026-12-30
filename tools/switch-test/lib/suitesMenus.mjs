// suitesMenus.mjs: the `menus` suite: the one settings menu (SETTINGS, CONTROLS, STATS, QUESTS) and its keys. The panel's
// order; C, E and Q in play and from one another's pages; the way back (Esc, the X, a click on the scrim, a page's own
// key); the reset question (C, E and Q do nothing, Esc cancels); rebinding (the key translation in gameKeys.js, the
// prompts, swaps, the saved set after a reload); the two sliders; and that a reset keeps the volume and the controls.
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

// The menu state, as the game keeps it (gameMenus.js) and as the DOM shows it.
function menuState() {
    const g = SwitchDebug.game;
    const host = document.getElementById('settingsModal');
    const stats = document.getElementById('characterStatsModal');
    const quests = document.getElementById('questLogModal');
    const shown = (el) => !!el && el.style.display === 'block';
    return {
        view: g.menuView,
        from: g.menuFrom,
        host: shown(host),
        settings: g.settingsPanel?.view || null,
        stats: shown(stats),
        quests: shown(quests),
        focus: document.activeElement?.dataset?.nav || null
    };
}

export async function menus(ctx, emit) {
    const s = new Session(ctx.browser, ctx.base, ctx.outDir);
    await s.open();
    await s.goto();
    ctx.sessions.push(s);
    const page = s.page;
    await page.bringToFront();
    const out = [];
    const t = makeRunner(out, emit);

    const state = () => page.evaluate(menuState);
    const press = async (key) => { await page.keyboard.press(key); await page.waitForTimeout(80); };
    const clickNav = async (name) => { await page.evaluate((n) => document.querySelector(`[data-nav="${n}"]`).click(), name); await page.waitForTimeout(80); };
    // A point on the scrim: the top-left corner of the menu host, outside the centred panels.
    const scrimClick = async () => {
        const p = await page.evaluate(() => { const r = document.getElementById('settingsCenter').getBoundingClientRect(); return { x: r.left + 6, y: r.top + 6 }; });
        await page.mouse.click(p.x, p.y);
        await page.waitForTimeout(80);
    };
    // The gear is hidden while the menu is open, so it is pressed by script.
    const openGear = async () => { await page.evaluate(() => document.getElementById('settingsButton').click()); await page.waitForTimeout(80); };
    // Back to play: Esc until no menu is open (Esc in play opens Settings, so it is only pressed while a menu is open).
    const toPlay = async () => {
        for (let i = 0; i < 4 && (await state()).view; i++) await press('Escape');
        if ((await state()).view) throw new Error('could not get back to play');
    };
    const expect = (r, got, want, what) => {
        for (const k of Object.keys(want)) {
            if (got[k] !== want[k]) r.problems.push(`${what}: ${k} is ${JSON.stringify(got[k])}, expected ${JSON.stringify(want[k])}`);
        }
    };

    await t('play: the menu is closed when the game starts (a new game opens Controls, and goto() closes it)', async (r) => {
        expect(r, await state(), { view: null, host: false }, 'in play');
    });

    await t('the settings panel: order from the top', async (r) => {
        await toPlay();
        await openGear();
        const order = await page.evaluate(() => {
            const panel = document.querySelector('#settingsCenter .gs-panel:not(.gs-ask)');
            return [...panel.children].map((n) => (
                n.classList.contains('gs-head') ? 'head'
                    : n.classList.contains('gs-trio') ? 'trio'
                        : n.classList.contains('gs-volume') ? 'vol'
                            : n.classList.contains('gs-label') ? n.textContent
                                : n.dataset.nav));
        });
        const want = ['head', 'resume', 'fullscreen', 'trio', 'Music', 'vol', 'Sound effects', 'vol', 'btn-reset'];
        if (JSON.stringify(order) !== JSON.stringify(want)) r.problems.push(`order ${order.join(' > ')}`);
        const names = await page.evaluate(() => [...document.querySelectorAll('#settingsCenter .gs-trio button')].map((b) => b.textContent));
        if (JSON.stringify(names) !== JSON.stringify(['Controls (C)', 'Stats (E)', 'Quests (Q)'])) r.problems.push(`the row reads ${names.join(' | ')}`);
        const reset = await page.evaluate(() => document.querySelector('[data-nav="btn-reset"]').textContent);
        if (reset !== 'Reset game') r.problems.push(`reset button reads "${reset}"`);
        await press('Escape');
    });

    await t('C, E and Q in play open their pages; Esc goes back to play', async (r) => {
        await toPlay();
        await press('c');
        expect(r, await state(), { view: 'controls', from: 'play', host: true }, 'C in play');
        await press('Escape');
        expect(r, await state(), { view: null, host: false }, 'Esc from Controls');
        await press('e');
        expect(r, await state(), { view: 'stats', from: 'play', stats: true }, 'E in play');
        await press('Escape');
        expect(r, await state(), { view: null, stats: false }, 'Esc from Stats');
        await press('q');
        expect(r, await state(), { view: 'quests', from: 'play', quests: true }, 'Q in play');
        await press('q');
        expect(r, await state(), { view: null, quests: false }, 'Q again from Quests');
    });

    await t('from Settings: a page goes back to Settings with its button focused', async (r) => {
        await toPlay();
        await openGear();
        await clickNav('btn-controls');
        expect(r, await state(), { view: 'controls', from: 'settings' }, 'Controls from Settings');
        await press('Escape');
        expect(r, await state(), { view: 'settings', from: 'settings', host: true, focus: 'btn-controls' }, 'Esc back to Settings');
        await clickNav('btn-stats');
        await press('q');
        expect(r, await state(), { view: 'quests', from: 'settings', quests: true, stats: false }, 'Q from Stats');
        await press('c');
        expect(r, await state(), { view: 'controls', from: 'settings', quests: false }, 'C from Quests');
        await press('c');
        expect(r, await state(), { view: 'settings', from: 'settings', focus: 'btn-controls' }, 'C again goes back');
        await clickNav('btn-quests');
        await press('Escape');
        expect(r, await state(), { view: 'settings', focus: 'btn-quests' }, 'Esc from Quests');
        await press('Escape');
        expect(r, await state(), { view: null, host: false }, 'Esc closes Settings');
    });

    await t('the reset question: C, E and Q do nothing; Esc cancels back to Settings', async (r) => {
        await toPlay();
        await openGear();
        await clickNav('btn-reset');
        expect(r, await state(), { view: 'settings', settings: 'confirm', host: true }, 'question open');
        await press('c');
        await press('e');
        await press('q');
        expect(r, await state(), { view: 'settings', settings: 'confirm', stats: false, quests: false }, 'C, E, Q on the question');
        await press('Escape');
        expect(r, await state(), { view: 'settings', settings: 'settings', host: true }, 'Esc on the question');
        await press('Escape');
        expect(r, await state(), { view: null, host: false }, 'Esc closes Settings');
    });

    await t('a click on the scrim is one step back', async (r) => {
        await toPlay();
        await openGear();
        await scrimClick();
        expect(r, await state(), { view: null, host: false }, 'scrim click in Settings');
        await press('c');
        await scrimClick();
        await page.waitForTimeout(80);
        expect(r, await state(), { view: null, host: false }, 'scrim click on Controls from play');
    });

    await t('Controls: a click on a key waits, a new key goes in; a click on the scrim cancels the wait and stays on the page', async (r) => {
        await toPlay();
        await press('c');
        const cap = () => page.evaluate(() => { const b = document.querySelector('[data-nav="cap-kb-alchemy-0"]'); return b.textContent; });
        const clickCap = async () => { await page.click('[data-nav="cap-kb-alchemy-0"]'); await page.waitForTimeout(80); };
        await clickCap();
        if (await cap() !== 'Press a key') r.problems.push(`the waiting key reads "${await cap()}"`);
        await scrimClick();
        expect(r, await state(), { view: 'controls', host: true }, 'the scrim click that cancels');
        if (await cap() !== 'G') r.problems.push(`after the cancel it reads "${await cap()}"`);
        await clickCap();
        await press('j');
        if (await cap() !== 'J') r.problems.push(`after J it reads "${await cap()}"`);
        await clickNav('reset');
        if (await cap() !== 'G') r.problems.push(`after Reset controls it reads "${await cap()}"`);
        await scrimClick();
        expect(r, await state(), { view: null, host: false }, 'a scrim click with nothing waiting');
    });

    await t('Ctrl held from running: E opens Stats and closes it', async (r) => {
        await toPlay();
        await page.keyboard.down('Control');
        await press('e');
        expect(r, await state(), { view: 'stats', stats: true }, 'Ctrl+E in play');
        await press('e');
        expect(r, await state(), { view: null, stats: false }, 'Ctrl+E in Stats');
        await page.keyboard.up('Control');
    });

    await t('the "Which axe?" list keeps C, E and Q', async (r) => {
        await toPlay();
        await page.evaluate(() => SwitchDebug.game.gameOrchestrator.dialogueOrchestrator.openAxePick());
        for (const key of ['c', 'e', 'q']) {
            await press(key);
            expect(r, await state(), { view: null, stats: false, quests: false, host: false }, `${key} over the list`);
        }
        await press('Escape');
        if (await page.evaluate(() => !!document.querySelector('.axe-pick'))) r.problems.push('Esc did not close the list');
        expect(r, await state(), { view: null }, 'Esc on the list');
    });

    await t('the first click starts the music, on a menu button too', async (r) => {
        const started = await page.evaluate(() => {
            const g = SwitchDebug.game, play = g.audioManager.playCharacterMusic;
            let n = 0;
            g.audioManager.playCharacterMusic = () => { n++; };
            g._audioUnlocked = false;
            g.openSettings();
            document.querySelector('[data-nav="resume"]').click();
            g.audioManager.playCharacterMusic = play;
            return n;
        });
        if (started !== 1) r.problems.push(`the music was started ${started} times`);
        expect(r, await state(), { view: null }, 'Resume');
    });

    await t('a strife under Stats and Quests gets no keys', async (r) => {
        await toPlay();
        await page.evaluate(() => SwitchDebug.battle({ character: 'alexis', enemyHp: 99999, seed: 1, charge: 1000 }));
        const at = () => page.evaluate(() => { const ui = SwitchDebug.game.battleUI; return `${ui.currentPhase} ${ui.focusedButtonIndex}`; });
        for (const key of ['e', 'q']) {
            const before = await at();
            await press(key);
            expect(r, await state(), { view: key === 'e' ? 'stats' : 'quests' }, `${key} in a strife`);
            for (const k of ['ArrowDown', 's', 'Space']) await press(k);
            if (await at() !== before) r.problems.push(`under ${key} the strife went from "${before}" to "${await at()}"`);
            await press('Escape');
            expect(r, await state(), { view: null, host: false }, 'Esc goes back to the strife');
        }
        const before = await at();
        await press('ArrowDown');
        if (await at() === before) r.problems.push('back in the strife, ArrowDown does nothing');
        await page.evaluate(() => SwitchDebug.endBattle());
    });

    await t('rebinding Talk to F: F talks, Space does nothing, the prompt reads F', async (r) => {
        await toPlay();
        const seen = await page.evaluate(async () => {
            const K = await import('./gameKeys.js');
            K.keys.rebind('interact', 0, 'KeyF');
            window.__keyLog = [];
            document.addEventListener('keydown', (e) => window.__keyLog.push(e.code));
            return { prompt: document.getElementById('dialoguePrompt').textContent, fill: window.swKeys.fill('{interact}') };
        });
        if (seen.prompt !== 'F' || seen.fill !== 'F') r.problems.push(`prompt reads "${seen.prompt}", fill "${seen.fill}"`);
        await page.evaluate(() => { window.__keyLog = []; });
        await press('f');
        let log = await page.evaluate(() => window.__keyLog.slice());
        if (!log.includes('Space')) r.problems.push(`F did not send Space (saw ${log.join(', ') || 'nothing'})`);
        if (log.includes('KeyF')) r.problems.push('F reached the game as F');
        await page.evaluate(() => { window.__keyLog = []; });
        await press('Space');
        log = await page.evaluate(() => window.__keyLog.slice());
        if (log.length) r.problems.push(`Space still reached the game (${log.join(', ')})`);
    });

    await t('swapping keys, and the key moves away from its control', async (r) => {
        await toPlay();
        const got = await page.evaluate(async () => {
            const K = await import('./gameKeys.js');
            K.keys.rebind('party', 0, 'KeyG');   // G is the Alchemizer's: they swap
            return { party: K.keys.keysOf('party')[0], alchemy: K.keys.keysOf('alchemy')[0] };
        });
        if (got.party !== 'KeyG' || got.alchemy !== 'Tab') r.problems.push(`swap gave party ${got.party}, alchemy ${got.alchemy}`);
        await page.evaluate(() => { window.__keyLog = []; });
        await press('g');
        const log = await page.evaluate(() => window.__keyLog.slice());
        if (!log.includes('Tab')) r.problems.push(`G did not send Tab (saw ${log.join(', ') || 'nothing'})`);
        await page.evaluate(async () => { const K = await import('./gameKeys.js'); K.keys.resetBindings(); });
    });

    await t('the set is kept after a reload', async (r) => {
        await page.evaluate(async () => { const K = await import('./gameKeys.js'); K.keys.rebind('interact', 0, 'KeyF'); });
        await s.reload();
        await page.evaluate(() => window.SwitchDebug.unlockAll());
        if (await page.evaluate(() => document.getElementById('settingsModal')?.style.display === 'block')) await press('Escape');
        const kept = await page.evaluate(async () => { const K = await import('./gameKeys.js'); return K.keys.keysOf('interact')[0]; });
        if (kept !== 'KeyF') r.problems.push(`after reload Talk is ${kept}`);
        const prompt = await page.evaluate(() => document.getElementById('dialoguePrompt').textContent);
        if (prompt !== 'F') r.problems.push(`after reload the prompt reads "${prompt}"`);
        await page.evaluate(async () => { const K = await import('./gameKeys.js'); K.keys.resetBindings(); });
    });

    await t('the two sliders set the music and the effects volume and save them', async (r) => {
        await toPlay();
        await openGear();
        await page.evaluate(() => {
            const set = (nav, v) => { const el = document.querySelector(`[data-nav="${nav}"]`); el.value = String(v); el.dispatchEvent(new Event('input')); };
            set('vol-music', 30);
            set('vol-sfx', 20);
        });
        const vols = await page.evaluate(() => ({ music: SwitchDebug.game.audioManager.getVolume(), sfx: SwitchDebug.game.audioManager.getSfxVolume(), saved: JSON.parse(localStorage.getItem('switchAudioSettings') || '{}') }));
        if (Math.abs(vols.music - 0.3) > 0.005) r.problems.push(`music volume ${vols.music}`);
        if (Math.abs(vols.sfx - 0.2) > 0.005) r.problems.push(`effects volume ${vols.sfx}`);
        if (Math.abs((vols.saved.sfxVolume ?? -1) - 0.2) > 0.005 || Math.abs((vols.saved.volume ?? -1) - 0.3) > 0.005) r.problems.push('the volumes were not saved');
        await press('Escape');
    });

    await t('reset game keeps the volume and the controls', async (r) => {
        await toPlay();
        await page.evaluate(async () => {
            const K = await import('./gameKeys.js');
            K.keys.rebind('interact', 0, 'KeyF');
            const am = SwitchDebug.game.audioManager;
            am.setVolume(0.33);
        });
        await openGear();
        await clickNav('btn-reset');
        await Promise.all([
            page.waitForEvent('load', { timeout: 15000 }),
            clickNav('ask-reset')
        ]);
        await page.waitForFunction(() => window.SwitchDebug, null, { timeout: 30000 });
        await page.evaluate(() => window.SwitchDebug.ready);
        const kept = await page.evaluate(async () => {
            const K = await import('./gameKeys.js');
            return { talk: K.keys.keysOf('interact')[0], volume: SwitchDebug.game.audioManager.getVolume() };
        });
        if (kept.talk !== 'KeyF') r.problems.push(`reset lost the controls (Talk is ${kept.talk})`);
        if (Math.abs(kept.volume - 0.33) > 0.005) r.problems.push(`reset lost the volume (${kept.volume})`);
        await page.evaluate(async () => { const K = await import('./gameKeys.js'); K.keys.resetBindings(); });
    });

    return out;
}
