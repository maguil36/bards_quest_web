// suites.mjs: the test suites; battle, AI and state tests run in the page via window.SwitchDebug, smoke and endings use real keys and clicks.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { Session } from './session.mjs';
import { buildSheet } from './sheet.mjs';
import { installTurnTests } from './turnPage.mjs';
import { installPartyBattleTests } from './partyBattlePage.mjs';
import { polish } from './suitesPolish.mjs';
import { alchemy } from './suitesAlchemy.mjs';
import { sentry } from './suitesSentry.mjs';
import { opalLock } from './suitesOpalLock.mjs';
import { overlap } from './suitesOverlap.mjs';
import { stats } from './suitesStats.mjs';
import { targetGame } from './suitesTargetGame.mjs';
import { grid } from './suitesGrid.mjs';
import { abilities } from './suitesAbilities.mjs';
import { line } from './suitesLine.mjs';
import { seen } from './suitesSeen.mjs';
import { run } from './suitesRun.mjs';
import { menus } from './suitesMenus.mjs';

export const PLAYABLE = ['opal', 'alexis', 'tyson', 'nicholas', 'austine', 'chloe', 'isabela'];
const SHOT_FRACTIONS = [0.1, 0.3, 0.5, 0.7, 0.9];

// A tiny recorder for scripted checks.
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

// Runs one in-page test, screenshots and recovers (reload) after a failure that may have left timers behind.
async function inPage(s, ctx, fn, ...args) {
    const rec = await s.page.evaluate(fn, args);
    if (!rec.ok) {
        if (ctx.args.shots !== false) rec.screenshot = await s.screenshot(`fail-${rec.name}`);
        if (rec.stalled || (rec.errors && rec.errors.length)) await s.reload();
    }
    return rec;
}

async function suiteSession(ctx) {
    const s = await new Session(ctx.browser, ctx.base, ctx.outDir).open();
    await s.page.addInitScript(installTurnTests);
    await s.page.addInitScript(installPartyBattleTests);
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

// ---- smoke ----
async function smoke(ctx, emit) {
    const s = await suiteSession(ctx);
    const out = [];
    const t = makeRunner(out, emit);
    const page = s.page;
    const where = () => page.evaluate(() => SwitchDebug.where());
    const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
    const shown = (sel) => page.evaluate((q) => getComputedStyle(document.querySelector(q)).display !== 'none', sel);

    await t('load', async (r) => {
        const w = await where();
        if (w.floor !== 'base1' || w.mode !== 'map') r.problems.push(`expected base1/map, got ${w.floor}/${w.mode}`);
        const size = await page.evaluate(() => [document.getElementById('gameCanvas').width, document.getElementById('gameCanvas').height]);
        if (size.join('x') !== '640x480') r.problems.push(`canvas ${size.join('x')}`);
    });
    await t('walk', async (r) => {
        await page.bringToFront();
        const before = await where();
        let moved = false;
        for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) {
            await hold(key, 450);
            const after = await where();
            if (after.px.x !== before.px.x || after.px.y !== before.px.y) { moved = true; break; }
        }
        if (!moved) r.problems.push('no arrow key moved the player');
    });
    await t('Q, E and settings', async (r) => {
        for (const [key, sel] of [['q', '#questLogModal'], ['e', '#characterStatsModal']]) {
            await page.keyboard.press(key);
            if (!(await shown(sel))) r.problems.push(`${key} did not open ${sel}`);
            await page.keyboard.press(key);
            if (await shown(sel)) r.problems.push(`${key} did not close ${sel}`);
        }
        await page.keyboard.press('Escape');
        if (!(await shown('#settingsModal'))) r.problems.push('Esc did not open settings');
        await page.keyboard.press('Escape');
        if (await shown('#settingsModal')) r.problems.push('Esc did not close settings');
    });
    await t('talk then Esc', async (r) => {
        const spots = await page.evaluate(() => {
            const g = SwitchDebug.game;
            return g.npcs.filter((n) => n.position).map((n) => {
                const f = g.getFloorAt(n.position.x + 1, n.position.y + 1);
                const tx = Math.round(n.position.x / g.tileSize) - f.x, ty = Math.round(n.position.y / g.tileSize) - f.y;
                return { id: n.id, floor: f.id, tx, ty };
            });
        });
        let talked = false;
        for (const n of spots) {
            for (const [dx, dy, dir] of [[-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down'], [0, 1, 'up']]) {
                const w = await page.evaluate(([f, x, y, d]) => SwitchDebug.teleport(f, x, y).then((w) => { SwitchDebug.game.player.direction = d; return w; }), [n.floor, n.tx + dx, n.ty + dy, dir]);
                if (w.blocked) continue;
                await page.waitForTimeout(250);
                await page.keyboard.press('Space');
                const ok = await page.waitForFunction(() => SwitchDebug.game.showingDialogue, null, { timeout: 1500 }).then(() => true, () => false);
                if (ok) { talked = true; break; }
            }
            if (talked) { r.note = `talked to ${n.id}`; break; }
        }
        if (!talked) { r.problems.push('could not start a conversation beside any NPC'); return; }
        await page.keyboard.press('Escape');
        const closed = await page.waitForFunction(() => !SwitchDebug.game.showingDialogue && SwitchDebug.mode() === 'map', null, { timeout: 3000 }).then(() => true, () => false);
        if (!closed) r.problems.push('Esc did not close the dialogue');
    });
    await t('stairs both ways', async (r) => {
        const info = await page.evaluate(() => {
            const g = SwitchDebug.game, tl = g.tileSize;
            const st = g.stairs.find((x) => x.floor === 'base1' && x.to === 'base2');
            const f = g.rooms.find((x) => x.id === 'base1');
            const partner = g.stairs[st.link];
            const pf = g.rooms.find((x) => x.id === partner.floor);
            const dirKey = (a, b) => (b.x > a.x ? 'ArrowRight' : b.x < a.x ? 'ArrowLeft' : b.y > a.y ? 'ArrowDown' : 'ArrowUp');
            return {
                a: { floor: 'base1', x: st.arrive.x / tl - f.x, y: st.arrive.y / tl - f.y, key: dirKey(st.arrive, st), to: st.to },
                b: { floor: pf.id, x: partner.arrive.x / tl - pf.x, y: partner.arrive.y / tl - pf.y, key: dirKey(partner.arrive, partner), to: 'base1' }
            };
        });
        for (const leg of [info.a, info.b]) {
            await page.evaluate(([f, x, y]) => SwitchDebug.teleport(f, x, y), [leg.floor, leg.x, leg.y]);
            await page.waitForFunction(() => SwitchDebug.mode() === 'map', null, { timeout: 4000 });
            await page.keyboard.down(leg.key);
            const ok = await page.waitForFunction((to) => SwitchDebug.where().floor === to && !SwitchDebug.game.transition, leg.to, { timeout: 5000 }).then(() => true, () => false);
            await page.keyboard.up(leg.key);
            if (!ok) { r.problems.push(`walking ${leg.key} from ${leg.floor} did not reach ${leg.to}`); break; }
            await page.waitForFunction(() => !SwitchDebug.game.transition && !SwitchDebug.game.floorBanner, null, { timeout: 5000 });
        }
    });
    await t('save then reload', async (r) => {
        await page.evaluate(() => SwitchDebug.teleport('base2', 12, 17));
        const before = await where();
        await page.evaluate(() => SwitchDebug.game.gameState.save());
        await s.reload();
        const after = await where();
        if (after.floor !== before.floor || after.tile.x !== before.tile.x || after.tile.y !== before.tile.y) r.problems.push(`position ${before.floor} ${before.tile.x},${before.tile.y} became ${after.floor} ${after.tile.x},${after.tile.y}`);
        if (after.character !== before.character) r.problems.push('character changed across reload');
    });
    await t('dialogue: speaker colour shows at once, portraits fill the height', async (r) => {
        const res = await page.evaluate(() => {
            const box = document.getElementById('dialogueBox'), name = document.getElementById('dialogueName');
            const dur = (el) => getComputedStyle(el).transitionDuration.split(',').map((d) => parseFloat(d)).reduce((a, b) => Math.max(a, b), 0);
            const p = document.createElement('div');
            p.className = 'sw-portrait side-left is-shown';
            document.body.appendChild(p);
            const rect = p.getBoundingClientRect();
            p.remove();
            return { box: dur(box), name: dur(name), top: rect.top, height: rect.height, vh: innerHeight, ratio: rect.width / rect.height };
        });
        if (res.box > 0 || res.name > 0) r.problems.push(`dialogue colours fade (box ${res.box}s, name ${res.name}s)`);
        if (res.top !== 0 || Math.abs(res.height - res.vh) > 1) r.problems.push(`portrait ${res.top}+${res.height} of ${res.vh}px`);
        if (Math.abs(res.ratio - 239 / 449) > 0.01) r.problems.push(`portrait ratio ${res.ratio.toFixed(3)}`);
    });
    await t('restart: frames between the wipe and the reload save nothing', async (r) => {
        // A real browser can run a frame or two after "Erase and restart" before the page unloads. Those frames must
        // not save the old position (the map writes it every frame and saves on reaching an unvisited location).
        const res = await page.evaluate(() => {
            const g = SwitchDebug.game, gs = g.gameState;
            SwitchDebug.teleport('base2', 12, 17);
            const keep = localStorage.getItem('switchGameState');
            const realReload = gs.saveLocked;
            gs.reset();
            if (gs.wipeSave) gs.wipeSave(); else localStorage.removeItem('switchGameState');
            for (let i = 0; i < 10; i++) g.update(1000 / 60);
            const after = localStorage.getItem('switchGameState');
            // put the session back as it was
            gs.saveLocked = realReload;
            if (keep) localStorage.setItem('switchGameState', keep);
            return { savedAgain: after !== null, where: after ? JSON.parse(after).characterPositions?.opal : null };
        });
        if (res.savedAgain) r.problems.push(`the game saved again after the wipe (opal at ${JSON.stringify(res.where)})`);
        await s.reload();
        await page.evaluate(() => window.SwitchDebug.unlockAll());
    });
    await t('restart goes back to the spawn', async (r) => {
        await page.bringToFront(); // the game loop must run, as it does for a player, between the wipe and the reload
        const spawn = await page.evaluate(() => { const p = window.CHARACTERS.opal.position; return p ? { x: p.x, y: p.y } : null; }).catch(() => null);
        await page.evaluate(() => SwitchDebug.teleport('base2', 12, 17));
        await page.waitForFunction(() => SwitchDebug.mode() === 'map' && !SwitchDebug.game.transition, null, { timeout: 4000 });
        await page.evaluate(() => SwitchDebug.game.gameState.save());
        await Promise.all([
            page.waitForEvent('load', { timeout: 15000 }),
            page.evaluate(() => {
                document.getElementById('settingsButton').click();
                document.querySelector('[data-nav="btn-reset"]').click();
                document.querySelector('[data-nav="ask-reset"]').click();
            })
        ]);
        await page.waitForFunction(() => window.SwitchDebug, null, { timeout: 30000 });
        await page.evaluate(() => window.SwitchDebug.ready);
        const after = await where();
        if (after.floor !== 'base1') r.problems.push(`restart left the player on ${after.floor} ${after.tile.x},${after.tile.y}`);
        const pos = await page.evaluate(() => ({ x: SwitchDebug.game.player.x, y: SwitchDebug.game.player.y, c: SwitchDebug.game.gameState.currentCharacter }));
        if (pos.c !== 'opal') r.problems.push(`restart left ${pos.c} in control`);
        if (spawn && (pos.x !== spawn.x || pos.y !== spawn.y)) r.problems.push(`player at ${pos.x},${pos.y}, spawn is ${spawn.x},${spawn.y}`);
        await page.evaluate(() => window.SwitchDebug.unlockAll()); // as goto() leaves it, for whatever runs next
    });
    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    ctx.sessions.push(s);
    return out;
}

// ---- battle suites (in-page) ----
async function fraymotifs(ctx, emit) {
    const s = await suiteSession(ctx);
    const out = [];
    const chars = ctx.args.char ? [ctx.args.char] : PLAYABLE;
    const list = await s.page.evaluate((cs) => cs.map((c) => [c, getFraymotifAbilities(c).map((a) => ({ id: a.id, name: a.name }))]), chars);
    // The registry (battle/fraymotifs): every entry has a runner, a valid targeting kind and its three tooltip texts.
    const registry = await s.page.evaluate(async () => {
        const fd = await import('/games/switch/battle/battleFraymotifData.js');
        const reg = await import('/games/switch/battle/fraymotifs/registry.js');
        const kinds = ['none', 'enemy', 'ally', 'any', 'ordered3', 'bolts4', 'potionThenEnemy', 'blast'];
        const problems = [];
        const seen = new Set();
        for (const [c, list] of Object.entries(fd.FRAYMOTIF_ABILITIES)) {
            for (const a of list) {
                if (seen.has(a.id)) problems.push(`${c}: duplicate id ${a.id}`);
                seen.add(a.id);
                if (typeof reg.getFraymotifRunner(a.id) !== 'function') problems.push(`${a.id}: no runner`);
                if (!kinds.includes(a.targeting)) problems.push(`${a.id}: targeting '${a.targeting}'`);
                // base is always written; condition and bonus are '' (or 'none') when the fraymotif has none.
                if (typeof a.base !== 'string' || !a.base) problems.push(`${a.id}: no base text`);
                for (const k of ['condition', 'bonus']) if (typeof a[k] !== 'string') problems.push(`${a.id}: ${k} is not a string`);
                // Every {kind:text} token must use a known kind; a stray brace is a typo.
                for (const k of ['base', 'condition', 'bonus']) {
                    const stray = String(a[k] || '').replace(/\{(dmg|up|down|heal|turn|status):[^{}]+\}/g, '');
                    if (/[{}]/.test(stray)) problems.push(`${a.id}: bad token in ${k}`);
                }
            }
        }
        if (seen.size !== 35) problems.push(`expected 35 fraymotifs, found ${seen.size}`);
        return { name: 'registry: runner, targeting and tooltip text for every fraymotif', ok: problems.length === 0, ms: 0, problems, errors: [], cspViolations: [], log: [], numbers: [], returnedToMenu: false, stalled: false };
    });
    out.push(registry);
    emit(registry);
    const wantShots = !!ctx.args.shots;
    const frames = {};
    if (wantShots) {
        await s.page.exposeFunction('__dbgShot', async (c, f, i, ms) => {
            const box = await s.page.evaluate(() => { const r = document.getElementById('combatUI').getBoundingClientRect(); return { x: Math.max(0, r.x), y: Math.max(0, r.y), width: r.width, height: r.height }; });
            const png = await s.page.screenshot({ clip: box });
            ((frames[c] ||= {})[f] ||= []).push({ png, ms });
        });
    }
    for (const [c, abilities] of list) {
        for (const a of abilities) {
            const rec = await inPage(s, ctx, ([c2, f, shots]) => SwitchDebug.runFraymotif(c2, f, { shots }), c, a.id, wantShots ? SHOT_FRACTIONS : undefined);
            rec.title = a.name;
            out.push(rec);
            emit(rec);
        }
        if (wantShots && frames[c]) {
            const rows = abilities.filter((a) => frames[c][a.id]).map((a) => ({ label: `${a.name} (${a.id})`, frames: frames[c][a.id] }));
            const png = await buildSheet(s.context, `${c.toUpperCase()}: fraymotif animations`, rows);
            const file = `sheet-${c}.png`;
            (await import('node:fs')).writeFileSync(path.join(ctx.outDir, file), png);
            ctx.artifacts.push(file);
        }
    }
    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    ctx.sessions.push(s);
    return out;
}

async function listRun(ctx, emit, label, build) {
    const s = await suiteSession(ctx);
    const out = [];
    for (const [fn, ...args] of await build(s)) {
        const rec = await inPage(s, ctx, fn, ...args);
        out.push(rec);
        emit(rec);
    }
    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    ctx.sessions.push(s);
    return out;
}

// ALTERNATE opens a picker (it no longer cycles), so its strife test is the picker test in turnPage.mjs.
const strife = (ctx, emit) => listRun(ctx, emit, 'strife', async (s) => {
    const chars = ctx.args.char ? [ctx.args.char] : PLAYABLE;
    const opts = await s.page.evaluate((cs) => cs.flatMap((c) => STRIFE_OPTIONS[c].map((o) => [c, o.id])), chars);
    return opts.map(([c, o]) => (o === 'alternate'
        ? [([c2]) => window.__turn.run(`alternate picker: ${c2}`).then((r) => ({ ...r, name: `strife:${c2}:alternate` })), c]
        : [([c2, o2]) => SwitchDebug.runStrife(c2, o2), c, o]));
});

// Battle rules: turn order (priority, speed, ties), enemy-first turns, confusion, AVENGE and ABJURE blocks, the ALTERNATE picker.
async function turns(ctx, emit) {
    const s = await suiteSession(ctx);
    const out = [];
    const names = await s.page.evaluate(() => window.__turn.names());
    for (const name of names) {
        const rec = await inPage(s, ctx, ([n]) => window.__turn.run(n), name);
        out.push(rec);
        emit(rec);
        if (rec.reload) await s.reload();
    }
    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    ctx.sessions.push(s);
    return out;
}

// Party / squad battles (partyBattlePage.mjs): who joins, the command phase with targets, retargeting, the end, the saves.
async function partyBattle(ctx, emit) {
    const s = await suiteSession(ctx);
    const out = [];
    const names = await s.page.evaluate(() => window.__partyBattle.names());
    for (const name of names) {
        const rec = await inPage(s, ctx, ([n]) => window.__partyBattle.run(n), name);
        out.push(rec);
        emit(rec);
        if (rec.reload) await s.reload();
    }
    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    ctx.sessions.push(s);
    return out;
}

// Strife option tooltips: nothing for 2 s of hover or focus, a shine sweeping left to right meanwhile, both cancelled by moving away.
async function battleUi(ctx, emit) {
    const s = await suiteSession(ctx);
    const out = [];
    const t = makeRunner(out, emit);
    const page = s.page;
    await page.evaluate(() => SwitchDebug.battle({ character: 'alexis', enemyHp: 99999, seed: 1, charge: 1000 }));
    await page.evaluate(() => { SwitchDebug.game.battleUI.cooldownDuration = 60; });
    const sel = (id) => `[data-action="${id}"]`;
    const tipShown = () => page.evaluate(() => getComputedStyle(document.getElementById('battleTooltip')).display !== 'none');
    const btn = (id) => page.evaluate((q) => {
        const b = document.querySelector(q);
        const after = getComputedStyle(b, '::after');
        const tx = new DOMMatrixReadOnly(after.transform === 'none' ? undefined : after.transform).m41;
        return { charging: b.classList.contains('tip-charging'), shown: b.classList.contains('tip-shown'), anim: after.animationName, dur: after.animationDuration, ease: after.animationTimingFunction, width: parseFloat(after.width), btnWidth: b.offsetWidth, tx, bg: after.backgroundColor };
    }, sel(id));
    // Moves the pointer onto a button and, from the first mouseenter, samples the page every 100 ms for `ms`.
    const watchHover = async (id, ms, move = true) => {
        const sampler = page.evaluate(([q, total]) => new Promise((resolve) => {
            const b = document.querySelector(q), tip = document.getElementById('battleTooltip');
            const samples = [];
            let t0 = null;
            const start = () => {
                t0 = performance.now();
                const tick = () => {
                    const now = performance.now() - t0;
                    const after = getComputedStyle(b, '::after');
                    const m = after.transform === 'none' ? 0 : new DOMMatrixReadOnly(after.transform).m41;
                    samples.push({ t: Math.round(now), shown: getComputedStyle(tip).display !== 'none', charging: b.classList.contains('tip-charging'), tx: m, text: tip.textContent });
                    if (now < total) setTimeout(tick, 50); else resolve({ samples, expected: b.dataset.tooltip, btnWidth: b.offsetWidth });
                };
                tick();
            };
            if (b.matches(':hover') || document.activeElement === b) start(); else b.addEventListener('mouseenter', start, { once: true });
            // keyboard focus: the caller dispatches the key and calls window.__tipStart
            window.__tipStart = start;
        }), [sel(id), ms]);
        if (move) await page.hover(sel(id));
        return sampler;
    };

    await t('tooltip: not shown for 2 s of hover, shine sweeps left to right, then it appears', async (r) => {
        await page.mouse.move(5, 5);
        const res = await watchHover('aggrieve', 2600);
        const early = res.samples.filter((x) => x.t < 1700);
        const late = res.samples.filter((x) => x.t > 2300);
        if (early.some((x) => x.shown)) r.problems.push(`tooltip was visible before 1.7 s (at ${early.find((x) => x.shown).t} ms)`);
        if (!early.every((x) => x.charging)) r.problems.push('the button did not show the charging shine during the first 1.7 s');
        const shownAt = res.samples.find((x) => x.shown);
        if (!shownAt) r.problems.push('the tooltip never appeared');
        else if (shownAt.t < 1900 || shownAt.t > 2300) r.problems.push(`tooltip appeared at ${shownAt.t} ms, expected about 2000`);
        else if (shownAt.text !== res.expected) r.problems.push('tooltip text differs from the strife tooltip');
        if (late.length && late.some((x) => x.charging)) r.problems.push('still charging after the tooltip showed');
        const tx = early.map((x) => x.tx);
        for (let i = 1; i < tx.length; i++) if (tx[i] < tx[i - 1] - 0.5) { r.problems.push('the shine moved backwards'); break; }
        if (!(tx[0] < 5)) r.problems.push(`the shine starts at ${tx[0]}px, not at the left edge`);
        if (!(Math.max(...tx) > res.btnWidth * 0.6)) r.problems.push(`the shine only reached ${Math.max(...tx)}px of ${res.btnWidth}px by 1.7 s`);
        const info = await btn('aggrieve');
        if (info.charging) r.problems.push('class tip-charging left after the tooltip showed');
        r.note = `tooltip at ${shownAt ? shownAt.t : '?'} ms`;
    });
    await t('shine animation is a 2 s linear CSS animation', async (r) => {
        await page.mouse.move(5, 5);
        await page.waitForTimeout(100);
        await page.hover(sel('antagonize'));
        await page.waitForTimeout(150);
        const info = await btn('antagonize');
        if (info.anim !== 'tip-shine') r.problems.push(`animation is '${info.anim}'`);
        if (info.dur !== '2s') r.problems.push(`duration is '${info.dur}'`);
        if (info.ease !== 'linear') r.problems.push(`timing is '${info.ease}'`);
        if (await tipShown()) r.problems.push('tooltip is already visible 150 ms in');
    });
    await t('moving away cancels both the shine and the tooltip', async (r) => {
        await page.mouse.move(5, 5);
        await page.waitForTimeout(100);
        await page.hover(sel('aggrieve'));
        await page.waitForTimeout(900);
        let info = await btn('aggrieve');
        if (!info.charging) r.problems.push('not charging after 900 ms');
        await page.mouse.move(5, 5);
        await page.waitForTimeout(100);
        info = await btn('aggrieve');
        if (info.charging) r.problems.push('shine class stayed after the pointer left');
        await page.waitForTimeout(1900);
        if (await tipShown()) r.problems.push('the tooltip appeared after the pointer had left');
        info = await btn('aggrieve');
        if (info.charging || info.shown) r.problems.push('classes came back after the pointer left');
    });
    await t('moving to another option restarts the wait on that option', async (r) => {
        await page.mouse.move(5, 5);
        await page.waitForTimeout(100);
        await page.hover(sel('aggrieve'));
        await page.waitForTimeout(1500);
        await page.hover(sel('abuse'));
        await page.waitForTimeout(500);
        if (await tipShown()) r.problems.push('the tooltip showed 0.5 s after moving to a new option (the wait should restart)');
        const a = await btn('aggrieve'), b = await btn('abuse');
        if (a.charging) r.problems.push('the first option kept shining');
        if (!b.charging) r.problems.push('the new option is not shining');
        await page.waitForTimeout(1800);
        if (!(await tipShown())) r.problems.push('the tooltip never appeared on the new option');
    });
    await t('keyboard focus also waits 2 s with the shine', async (r) => {
        await page.mouse.move(5, 5);
        await page.waitForTimeout(150);
        await page.keyboard.press('ArrowDown');
        await page.waitForTimeout(300);
        if (await tipShown()) r.problems.push('tooltip visible 300 ms after moving focus with the keyboard');
        const charging = await page.evaluate(() => [...document.querySelectorAll('.action-button.tip-charging')].length);
        if (charging !== 1) r.problems.push(`${charging} buttons are shining, expected 1`);
        await page.waitForTimeout(2000);
        if (!(await tipShown())) r.problems.push('tooltip never appeared for the keyboard-focused option');
        const left = await page.evaluate(() => document.querySelectorAll('.action-button.tip-charging').length);
        if (left) r.problems.push('shine class left after the tooltip appeared');
        await page.keyboard.press('ArrowDown');
        await page.waitForTimeout(150);
        if (await tipShown()) r.problems.push('the previous tooltip stayed when focus moved on');
    });
    await t('prefers-reduced-motion: a still fill instead of the sweep', async (r) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        try {
            await page.mouse.move(5, 5);
            await page.waitForTimeout(100);
            await page.hover(sel('avenge'));
            await page.waitForTimeout(400);
            const info = await btn('avenge');
            if (!info.charging) r.problems.push('not marked as charging under reduced motion');
            if (info.anim !== 'none') r.problems.push(`animation under reduced motion is '${info.anim}'`);
            if (Math.abs(info.width - info.btnWidth) > 1) r.problems.push(`the still fill is ${info.width}px wide, expected the button width ${info.btnWidth}px`);
            if (/rgba?\(0, 0, 0, 0\)/.test(info.bg)) r.problems.push('the still fill has no colour');
            if (await tipShown()) r.problems.push('tooltip visible too early');
            await page.waitForTimeout(1900);
            if (!(await tipShown())) r.problems.push('tooltip never appeared under reduced motion');
        } finally { await page.emulateMedia({ reducedMotion: 'no-preference' }); }
    });
    await t('other menus keep instant tooltips (ANTHEM menu)', async (r) => {
        await page.mouse.move(5, 5);
        await page.waitForTimeout(100);
        await page.click(sel('anthem'));
        await page.waitForSelector('.fraymotif-ability-button', { timeout: 3000 });
        await page.waitForTimeout(200);
        await page.hover('.fraymotif-ability-button');
        await page.waitForTimeout(300);
        if (!(await tipShown())) r.problems.push('a Fraymotif tooltip did not show at once');
        await page.click('.fraymotif-back-button');
    });
    await t('ALTERNATE button opens the picker (Alexis), BACK returns', async (r) => {
        await page.waitForFunction(() => SwitchDebug.game.battleUI.currentPhase === 'selecting', null, { timeout: 3000 });
        await page.evaluate(() => { const c = SwitchDebug.game.combatSystem; if (c.getAlternateChoices().length < 2) c.player.weaponDeck = ['whip', 'rpg']; });
        await page.waitForTimeout(150);
        await page.click(sel('alternate'));
        const rows = await page.waitForSelector('.alt-button', { timeout: 3000 }).then(() => page.locator('.alt-button').count());
        if (rows < 2) r.problems.push(`picker shows ${rows} rows`);
        const cur = await page.locator('.alt-button.is-current .alt-mark').innerText();
        if (cur !== 'IN USE') r.problems.push('current weapon not marked IN USE');
        await page.waitForTimeout(150);
        await page.click('.alt-back-button');
        await page.waitForSelector(sel('alternate'), { timeout: 3000 });
    });
    await t('Esc: a sub-menu goes back to the strife menu, Esc there opens the settings, Esc again closes them', async (r) => {
        const state = () => page.evaluate(() => ({ phase: SwitchDebug.game.battleUI.currentPhase, settings: document.getElementById('settingsModal')?.style.display === 'block', inCombat: SwitchDebug.game.inCombat }));
        const esc = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(250); return state(); };
        await page.waitForFunction(() => SwitchDebug.game.battleUI.currentPhase === 'selecting' && !SwitchDebug.game.battleUI.buttonCooldownActive, null, { timeout: 5000 });
        for (const [action, phase] of [['anthem', 'fraymotif'], ['alternate', 'alternate']]) {
            await page.click(sel(action));
            await page.waitForFunction((p) => SwitchDebug.game.battleUI.currentPhase === p, phase, { timeout: 3000 }).catch(() => r.problems.push(`${action} did not open its menu`));
            const back = await esc();
            if (back.phase !== 'selecting' || back.settings) r.problems.push(`Esc in the ${phase} menu: phase ${back.phase}, settings ${back.settings ? 'open' : 'closed'}`);
            await page.waitForFunction(() => !SwitchDebug.game.battleUI.buttonCooldownActive, null, { timeout: 3000 });
        }
        const open = await esc();
        if (!open.settings || !open.inCombat) r.problems.push(`Esc on the strife menu: settings ${open.settings ? 'open' : 'closed'}, in combat ${open.inCombat}`);
        const closed = await esc();
        if (closed.settings || closed.phase !== 'selecting') r.problems.push(`Esc in the settings: settings ${closed.settings ? 'still open' : 'closed'}, phase ${closed.phase}`);
    });
    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    ctx.sessions.push(s);
    return out;
}

const enemyMoves = (ctx, emit) => listRun(ctx, emit, 'enemy-moves', async (s) => {
    // Every enemy type with a move list: the regular enemies' item kits and the bosses' move sets (battleCombatData.js).
    const list = await s.page.evaluate(() => ENEMY_TYPE_IDS.flatMap((e) => enemyMoveList(e).map((_, i) => [e, i])));
    // runEnemyMove forces the enemy's move for the turn that follows the player's AGGRIEVE. Turn order now follows speed, so the player
    // is made the faster side here (otherwise a heal at full HP shows nothing); enemy-first turns are covered by the `turns` suite.
    const items = list.map(([e, i]) => [([e2, i2]) => {
        const cs = SwitchDebug.game.combatSystem, start = cs.startCombat;
        // Jack's moves are priority moves: he acts first whatever the speeds, so the player is not sped up for him.
        cs.startCombat = function (...a) { const r = start.apply(this, a); if (e2 !== 'ss') cs.player.speed = 99999; return r; };
        return SwitchDebug.runEnemyMove(e2, i2).finally(() => { cs.startCombat = start; });
    }, e, i]);
    // The boss phase thresholds never cut a hit short (battleCombatBoss.js bossCap): one line and both lines (debugBattle.js thresholdCross).
    items.push([() => SwitchDebug.thresholdCross(), null, null]);
    return items;
});

async function ai(ctx, emit) {
    const s = await suiteSession(ctx);
    const out = [];
    const sims = await s.page.evaluate(() => SwitchDebug.runGuardSimAll({}));
    const choices = await s.page.evaluate(() => SwitchDebug.runAllAIChoices({ n: 2000 }));
    for (const rec of [...sims, ...choices]) {
        if (rec.summary) rec.note = `${rec.guardCount} guards, ${rec.summary.spots} spots, ${rec.summary.detected} detected, ${rec.summary.encounters} encounters, median ${rec.summary.medianTicksToEncounter} ticks`;
        out.push(rec);
        emit(rec);
    }
    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    ctx.sessions.push(s);
    return out;
}

// ---- map checker ----
async function map(ctx, emit) {
    const t0 = Date.now();
    const cwd = path.join(ctx.root, 'public/games/switch');
    const r = spawnSync(process.execPath, ['map/checkMap.mjs', '--fast'], { cwd, encoding: 'utf8', timeout: 540000 });
    const text = `${r.stdout || ''}${r.stderr || ''}`.trim();
    const rec = { name: 'map:checkMap --fast', ok: r.status === 0, ms: Date.now() - t0, problems: r.status === 0 ? [] : text.split('\n').slice(-12), note: text.split('\n').slice(-1)[0] };
    emit(rec);
    return [rec];
}

// ---- binary fetch modus checker ----
async function modus(ctx, emit) {
    const t0 = Date.now();
    const cwd = path.join(ctx.root, 'public/games/switch');
    const r = spawnSync(process.execPath, ['map/sylladex/checkBinaryModus.mjs'], { cwd, encoding: 'utf8', timeout: 120000 });
    const text = `${r.stdout || ''}${r.stderr || ''}`.trim();
    const rec = { name: 'modus:checkBinaryModus', ok: r.status === 0, ms: Date.now() - t0, problems: r.status === 0 ? [] : text.split('\n').slice(-12), note: text.split('\n').slice(-1)[0] };
    emit(rec);
    return [rec];
}

// ---- endings ----
const SETUP_ALL_DONE = () => {
    const d = SwitchDebug;
    d.unlockAll({ victor: true });
    d.completeAllDialogues();
    for (const c of ['opal', 'austine', 'isabela', 'alexis', 'nicholas', 'tyson', 'chloe']) d.completeQuest(c);
    d.setQuestStep('victor', 3);
};

async function checkCleanSave(s, r) {
    const [nav] = await Promise.all([
        s.page.waitForEvent('load', { timeout: 15000 }),
        s.page.locator('#endingCard button').click()
    ]);
    void nav;
    await s.page.waitForFunction(() => window.SwitchDebug, null, { timeout: 30000 });
    await s.page.evaluate(() => window.SwitchDebug.ready);
    const save = await s.page.evaluate(() => JSON.parse(localStorage.getItem('switchGameState') || '{}'));
    if ((save.completedDialogues || []).length) r.problems.push(`save kept ${save.completedDialogues.length} completed dialogues after Start again`);
    if ((save.completedQuests || []).length) r.problems.push('save kept completed quests after Start again');
    if (save.currentCharacter && save.currentCharacter !== 'opal') r.problems.push(`save kept character ${save.currentCharacter}`);
}

async function endings(ctx, emit) {
    const out = [];
    const t = makeRunner(out, emit);
    const fresh = async () => { const s = await new Session(ctx.browser, ctx.base, ctx.outDir).open(); await s.goto(); ctx.sessions.push(s); return s; };

    // Victor always breaks time (game.startTimeBreak('victor')): the save is wiped at once, the end card has only
    // "Start again", and the restart gives a fresh game as Opal.
    const victorBreak = async (r, allDone) => {
        const s = await fresh();
        if (allDone) await s.page.evaluate(SETUP_ALL_DONE);
        else await s.page.evaluate(() => SwitchDebug.unlockAll({ victor: true }));
        await s.page.evaluate(() => { SwitchDebug.switchTo('victor'); });
        await s.page.waitForSelector('#endingCard', { timeout: 20000 });
        const st = await s.page.evaluate(() => ({ glitching: !!SwitchDebug.game.isGlitching, save: localStorage.getItem('switchGameState'), overlay: !!document.getElementById('endingOverlay') }));
        if (!st.glitching) r.problems.push('game.isGlitching is false: the time break is not running');
        if (st.save !== null) r.problems.push('switchGameState still in localStorage right after the break started');
        if (st.overlay) r.problems.push('video ending overlay shown, expected the time break');
        const btns = await s.page.$$eval('#endingCard button', (b) => b.map((x) => x.textContent.trim()));
        if (btns.length !== 1 || btns[0] !== 'Start again') r.problems.push(`end card buttons: ${JSON.stringify(btns)}, expected only "Start again"`);
        await s.page.waitForTimeout(5000);
        const later = await s.page.evaluate(() => localStorage.getItem('switchGameState'));
        if (later !== null) r.problems.push('switchGameState came back during the break');
        if (ctx.args.shots) await s.screenshot(allDone ? 'ending-victor-break-done' : 'ending-victor-break');
        await checkCleanSave(s, r);
    };
    await t('Victor breaks time (interactions not all done)', (r) => victorBreak(r, false));
    await t('Victor breaks time (every interaction done)', (r) => victorBreak(r, true));
    await t('failure ending (lose a battle, then Start again)', async (r) => {
        const f = await fresh();
        const res = await f.page.evaluate(() => SwitchDebug.loseBattle({ character: 'opal', enemy: 'dd' }));
        if (!res.ok) { r.problems.push(...res.problems); return; }
        if (ctx.args.shots) await f.screenshot('ending-failure');
        await checkCleanSave(f, r);
    });
    return out;
}

// ---- party (teams and the conversation menu) ----
async function party(ctx, emit) {
    const s = await suiteSession(ctx);
    const out = [];
    const t = makeRunner(out, emit);
    const page = s.page;
    // Resets to a known state: `current` is playing and has finished talking to the `talked` ids (also marked as
    // played), the party is `members`. `switchable` (a list) stubs canSwitchToCharacter so only those ids are
    // ready to switch to; null keeps the real rule (debug mode makes everyone switchable).
    const setup = (current, talked, members = {}, switchable = null) => page.evaluate(([cur, tk, mem, sw]) => {
        const g = SwitchDebug.game, gs = g.gameState;
        if (!gs.__realCanSwitch) gs.__realCanSwitch = gs.canSwitchToCharacter;
        gs.canSwitchToCharacter = gs.__realCanSwitch;
        if (gs.currentCharacter !== cur) g.switchToCharacter(cur);
        gs.playedCharacters = new Set([cur, ...tk]);
        for (const key of [...gs.completedDialogues]) if (key.startsWith(cur + ':')) gs.completedDialogues.delete(key);
        tk.forEach((id) => gs.completeDialogue(cur, id));
        if (sw) gs.canSwitchToCharacter = (id) => id !== gs.currentCharacter && sw.includes(id);
        gs.party = mem;
        gs.sanitizeParty();
        return { party: gs.party };
    }, [current, talked, members, switchable]);
    // The party entry of the conversation menu for `id`, as the real menu builds it.
    const menu = (id) => page.evaluate((who) => {
        const g = SwitchDebug.game, dm = g.dialogueManager;
        g.gameOrchestrator.showInteractionMenu(who);
        const opts = dm.menuOptions.map((o) => ({ id: o.id, label: o.label, enabled: o.enabled }));
        const i = opts.findIndex((o) => o.id === 'switch');
        const out = { opts, next: opts[i + 1] || null };
        g.gameOrchestrator.dialogueOrchestrator.endDialogue(); g.showDialogueUI();
        return out;
    }, id);
    const partyOf = () => page.evaluate(() => ({ ...SwitchDebug.game.gameState.party }));
    // Opens the menu for `id`, clicks the option in the DOM, and closes whatever dialogue it started.
    const click = (id, optionId) => page.evaluate(async ([who, opt]) => {
        const g = SwitchDebug.game;
        g.gameOrchestrator.showInteractionMenu(who);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const el = document.querySelector(`#interactionMenuContent [data-option-id="${opt}"]`);
        if (!el) return { found: false };
        const before = JSON.stringify(g.gameState.interactions || {});
        el.click();
        const line = g.dialogueManager.currentDialogue ? g.dialogueManager.currentDialogue.map((l) => l.text).join(' | ') : null;
        let guard = 0;
        while (g.dialogueManager.isActive && guard++ < 10) { g.dialogueManager.completeTextInstantly?.(); g.dialogueManager.nextLine(); }
        if (g.showingDialogue) { g.gameOrchestrator.dialogueOrchestrator.endDialogue(); g.showDialogueUI(); }
        return { found: true, line, talkRecorded: before !== JSON.stringify(g.gameState.interactions || {}) };
    }, [id, optionId]);

    await t('Ask to join you is greyed out until you have talked to them', async (r) => {
        await setup('opal', []);
        for (const id of ['alexis', 'isabela', 'austine', 'chloe']) {
            const m = await menu(id);
            if (m.next?.id !== 'partyJoin') { r.problems.push(`${id}: no Ask to join option beside Switch`); continue; }
            if (m.next.enabled) r.problems.push(`${id}: option should be greyed out`);
            if (m.next.label !== 'Ask to join you') r.problems.push(`${id}: label '${m.next.label}' should be exactly 'Ask to join you'`);
        }
        const v = await menu('victor');
        if (v.opts.some((o) => o.id.startsWith('party'))) r.problems.push('Victor has a party option');
    });
    await t('F does nothing, and shows no prompt', async (r) => {
        await setup('opal', ['opal', 'alexis']);
        await page.evaluate(() => {
            const g = SwitchDebug.game;
            const n = g.npcs.find((x) => x.id === 'alexis');
            SwitchDebug.teleportNear?.('alexis');
            g.player.x = n.position.x + 20; g.player.y = n.position.y;
        });
        await page.waitForTimeout(150);
        await page.keyboard.press('f');
        await page.waitForTimeout(150);
        const r2 = await page.evaluate(() => ({ party: { ...SwitchDebug.game.gameState.party }, label: SwitchDebug.game.interactionTarget?.label || '' }));
        if (Object.keys(r2.party).length) r.problems.push(`F changed the party: ${JSON.stringify(r2.party)}`);
        if (/F:/.test(r2.label)) r.problems.push(`prompt still mentions F: ${r2.label}`);
    });
    await t('ask to join after talking, once switchable (click in the menu)', async (r) => {
        await setup('opal', ['alexis']);
        const m = await menu('alexis');
        if (!m.next?.enabled || m.next.label !== 'Ask to join you') r.problems.push(`expected an enabled 'Ask to join you', got ${JSON.stringify(m.next)}`);
        const c = await click('alexis', 'partyJoin');
        if (!c.found) { r.problems.push('option not in the DOM'); return; }
        const p = await partyOf();
        if (p.alexis !== 'follow') r.problems.push(`party is ${JSON.stringify(p)}`);
        if (!c.line) r.problems.push('no confirmation line');
        if (c.talkRecorded) r.problems.push('the party answer counted as a conversation');
    });
    await t('talked to but not switchable yet: askable, and they say not yet', async (r) => {
        await setup('opal', ['alexis'], {}, ['isabela']);
        const m = await menu('alexis');
        if (!m.next?.enabled || m.next.label !== 'Ask to join you') r.problems.push(`expected an enabled 'Ask to join you', got ${JSON.stringify(m.next)}`);
        const c = await click('alexis', 'partyJoin');
        if (Object.keys(await partyOf()).length) r.problems.push('they joined before their switch criteria were met');
        if (!/Not yet/.test(c.line || '')) r.problems.push(`expected a 'Not yet' answer, got ${c.line}`);
        await setup('opal', []);
    });
    await t('another team: askable after talking, and they refuse', async (r) => {
        await setup('opal', ['austine']);
        const m = await menu('austine');
        if (!m.next?.enabled || m.next.label !== 'Ask to join you') r.problems.push(`expected an enabled 'Ask to join you', got ${JSON.stringify(m.next)}`);
        const c = await click('austine', 'partyJoin');
        if (Object.keys(await partyOf()).length) r.problems.push('someone from another team joined');
        if (!/not on your team/.test(c.line || '')) r.problems.push(`expected a 'not on your team' answer, got ${c.line}`);
    });
    await t('a greyed option cannot be chosen', async (r) => {
        await setup('opal', []);
        const c = await click('alexis', 'partyJoin');
        const p = await partyOf();
        if (Object.keys(p).length) r.problems.push(`party is ${JSON.stringify(p)}`);
        if (c.found && c.line) r.problems.push('a greyed option started a dialogue');
    });
    await t('clicking Stop talking to them gives back control', async (r) => {
        await setup('opal', []);
        await page.bringToFront(); // the game loop only runs in the front tab
        await page.evaluate(() => SwitchDebug.teleport('base2', 12, 17)); // open floor (the smoke suite walks from here)
        await page.waitForFunction(() => SwitchDebug.mode() === 'map' && !SwitchDebug.game.transition, null, { timeout: 4000 });
        const res = await page.evaluate(async () => {
            const g = SwitchDebug.game;
            g.gameOrchestrator.showInteractionMenu('alexis');
            await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
            document.querySelector('#interactionMenuContent [data-option-id="cancel"]')?.click();
            return { mode: g.gameOrchestrator.currentMode, showing: !!g.showingDialogue, active: !!g.dialogueManager.isActive };
        });
        if (res.mode !== 'map' || res.showing || res.active) r.problems.push(`after the click: ${JSON.stringify(res)}`);
        // Any step in any direction (one may be a wall) means control came back.
        const pos = () => page.evaluate(() => [SwitchDebug.game.player.x, SwitchDebug.game.player.y].join(','));
        let moved = false;
        for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) {
            const before = await pos();
            await page.keyboard.down(key); await page.waitForTimeout(250); await page.keyboard.up(key);
            if ((await pos()) !== before) { moved = true; break; }
        }
        if (!moved) r.problems.push('the player cannot move after clicking Stop talking to them');
    });
    await t('plates: a follower is no weight, a waiting member is', async (r) => {
        await setup('opal', ['alexis'], { alexis: 'follow' });
        const res = await page.evaluate(() => {
            const g = SwitchDebug.game, gs = g.gameState;
            const plate = g.plates.find((p) => !p.boulder && !g.boulders.some((b) => b.x === p.x && b.y === p.y));
            const npc = g.npcs.find((n) => n.id === 'alexis');
            const keep = { ...npc.position };
            const px = g.player.x, py = g.player.y;
            g.player.x = 0; g.player.y = 0; // off every plate
            npc.position.x = plate.x; npc.position.y = plate.y;
            const pressed = () => { g.signals.sync({ announce: false }); return g.plates.find((p) => p === plate).pressed; };
            const following = pressed();
            gs.party.alexis = 'wait';
            const waiting = pressed();
            npc.position.x = keep.x; npc.position.y = keep.y; g.player.x = px; g.player.y = py;
            g.signals.sync({ announce: false });
            return { plate: plate.signal, following, waiting };
        });
        if (res.following) r.problems.push(`a follower held ${res.plate} down`);
        if (!res.waiting) r.problems.push(`a waiting member did not hold ${res.plate} down`);
        await setup('opal', []);
    });
    await t('Opal sees through closed gate bars (teleport only)', async (r) => {
        const res = await page.evaluate(() => {
            const g = SwitchDebug.game, mi = g.mapInteractions, t = g.tileSize;
            const gate = g.obstacles.find((o) => o.type === 'gate' && !o.open);
            if (!gate) return null;
            const col = Math.round(gate.x / t), row = Math.round(gate.y / t);
            return { sight: mi.blocksSight(col, row), teleport: mi.blocksSight(col, row, { throughBars: true }) };
        });
        if (!res) { r.problems.push('no closed gate to test'); return; }
        if (!res.sight) r.problems.push('a closed gate no longer blocks sight');
        if (res.teleport) r.problems.push("a closed gate still blocks Opal's teleport line");
    });
    await t('team rule: Isabela makes it Prospit, Austine cannot be asked', async (r) => {
        await setup('opal', ['opal', 'isabela', 'austine', 'alexis', 'tyson']);
        const ok = await page.evaluate(() => { const gs = SwitchDebug.game.gameState; gs.joinParty('isabela', 'follow'); return gs.partyJoinStatus('austine', 'Austine'); });
        if (ok.ok || ok.reason !== 'Not on your team') r.problems.push(`austine: ${JSON.stringify(ok)}`);
        const a = await page.evaluate(() => SwitchDebug.game.gameState.partyJoinStatus('alexis', 'Alexis'));
        if (!a.ok) r.problems.push(`alexis should still fit: ${JSON.stringify(a)}`);
    });
    await t('team rule: Derse, and Isabela fits either', async (r) => {
        await setup('austine', ['austine', 'chloe', 'nicholas', 'isabela', 'opal']);
        const st = await page.evaluate(() => { const gs = SwitchDebug.game.gameState; return ['opal', 'isabela', 'chloe', 'victor', 'tyson'].map((id) => [id, gs.partyJoinStatus(id, id).ok]); });
        const want = { opal: false, isabela: true, chloe: true, victor: false, tyson: false };
        for (const [id, ok] of st) if (ok !== want[id]) r.problems.push(`${id}: ok=${ok}, expected ${want[id]}`);
    });
    await t('max 3 members, and a full team is greyed', async (r) => {
        await setup('opal', ['opal', 'isabela', 'alexis', 'tyson']);
        const res = await page.evaluate(() => {
            const gs = SwitchDebug.game.gameState;
            gs.joinParty('isabela'); gs.joinParty('alexis'); gs.joinParty('tyson');
            // A fourth member is refused even if a team could hold them.
            gs.playedCharacters.add('nicholas');
            return { n: gs.partyIds().length, extra: gs.partyJoinStatus('nicholas', 'Nicholas'), saved: JSON.parse(JSON.stringify(gs.party)) };
        });
        if (res.n !== 3) r.problems.push(`party size ${res.n}`);
        if (res.extra.ok) r.problems.push('a fourth could be asked');
        if (Object.values(res.saved).some((m) => m !== 'follow' && m !== 'wait')) r.problems.push('save format changed');
        const full = await page.evaluate(() => { const gs = SwitchDebug.game.gameState; const keep = gs.party; gs.party = { isabela: 'follow', alexis: 'follow', tyson: 'follow' }; const st = gs.partyJoinStatus('opal'); gs.party = keep; return st; });
        if (full.ok) r.problems.push('opal joinable while current');
    });
    await t('no wait here: a follower can only leave the team, and stays where they stand', async (r) => {
        await setup('opal', ['opal', 'alexis'], { alexis: 'follow' });
        let m = await menu('alexis');
        let labels = m.opts.map((o) => o.label);
        if (JSON.stringify(labels.filter((l) => /Wait here|Follow me|Leave the team|Ask to join/.test(l))) !== JSON.stringify(['Leave the team'])) r.problems.push(`follower labels ${labels.join(', ')}`);
        const before = await page.evaluate(() => { const n = SwitchDebug.game.npcs.find((x) => x.id === 'alexis'); return n?.position ? { ...n.position } : null; });
        await click('alexis', 'partyLeave');
        if ('alexis' in (await partyOf())) r.problems.push('Leave the team left them in the party');
        const after = await page.evaluate(() => { const g = SwitchDebug.game; const n = g.npcs.find((x) => x.id === 'alexis'); return { pos: n?.position ? { ...n.position } : null, saved: g.gameState.characterPositions?.alexis || null }; });
        if (!before || JSON.stringify(after.pos) !== JSON.stringify(before)) r.problems.push(`moved on leaving: ${JSON.stringify(before)} -> ${JSON.stringify(after.pos)}`);
        if (JSON.stringify(after.saved) !== JSON.stringify(before)) r.problems.push(`saved spot ${JSON.stringify(after.saved)}, stands at ${JSON.stringify(before)}`);
        // A waiting member (left behind with TAB) can be told to follow, or to leave.
        await setup('opal', ['opal', 'alexis'], { alexis: 'wait' });
        m = await menu('alexis');
        labels = m.opts.map((o) => o.label);
        if (!labels.includes('Follow me') || !labels.includes('Leave the team') || labels.includes('Wait here')) r.problems.push(`waiting labels ${labels.join(', ')}`);
        await click('alexis', 'partyMode');
        if ((await partyOf()).alexis !== 'follow') r.problems.push('Follow me did not make them follow');
    });
    await t('story switch drops members on another team', async (r) => {
        await setup('isabela', ['isabela', 'opal', 'alexis', 'austine'], { opal: 'follow', alexis: 'wait' });
        let p = await page.evaluate(() => { SwitchDebug.game.switchToCharacter('opal'); return { ...SwitchDebug.game.gameState.party }; });
        if (JSON.stringify(p) !== JSON.stringify({ alexis: 'wait' })) r.problems.push(`isabela->opal: ${JSON.stringify(p)}`);
        await setup('isabela', ['isabela', 'opal', 'alexis', 'austine'], { opal: 'follow', alexis: 'wait' });
        p = await page.evaluate(() => { SwitchDebug.game.switchToCharacter('austine'); return { ...SwitchDebug.game.gameState.party }; });
        if (Object.keys(p).length) r.problems.push(`isabela->austine kept ${JSON.stringify(p)}`);
        const pos = await page.evaluate(() => !!SwitchDebug.game.npcs.find((n) => n.id === 'opal')?.position);
        if (!pos) r.problems.push('a dropped member vanished from the map');
    });
    await t('sanitizeParty cleans an old save (cross-team, Victor, too many)', async (r) => {
        await setup('opal', ['opal']);
        const res = await page.evaluate(() => {
            const gs = SwitchDebug.game.gameState;
            gs.party = { alexis: 'follow', austine: 'follow', victor: 'follow', tyson: 'wait', isabela: 'follow', opal: 'wait', chloe: 'bogus' };
            const dropped = gs.sanitizeParty();
            return { party: { ...gs.party }, dropped };
        });
        if (JSON.stringify(res.party) !== JSON.stringify({ alexis: 'follow', tyson: 'wait', isabela: 'follow' })) r.problems.push(`kept ${JSON.stringify(res.party)}`);
    });
    await t('TAB still passes control', async (r) => {
        await setup('opal', ['opal', 'alexis'], { alexis: 'wait' });
        
        await page.keyboard.press('Tab');
        await page.waitForFunction(() => SwitchDebug.game.gameState.currentCharacter === 'alexis', null, { timeout: 4000 }).catch(() => r.problems.push('TAB did not switch to Alexis'));
        const p = await partyOf();
        if (p.opal !== 'wait') r.problems.push(`Opal should wait in the party: ${JSON.stringify(p)}`);
    });
    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    await s.close();
    return out;
}

export const SUITES = { smoke, party, 'party-battle': partyBattle, sentry, 'opal-lock': opalLock, overlap, fraymotifs, strife, turns, 'battle-ui': battleUi, 'enemy-moves': enemyMoves, ai, map, modus, endings, polish, alchemy, stats, 'target-game': targetGame, grid, abilities, line, seen, run, menus };
export const ALL = ['smoke', 'party', 'party-battle', 'sentry', 'opal-lock', 'overlap', 'fraymotifs', 'strife', 'turns', 'battle-ui', 'enemy-moves', 'ai', 'map', 'modus', 'endings', 'polish', 'alchemy', 'stats', 'target-game', 'grid', 'abilities', 'line', 'seen', 'run', 'menus'];
