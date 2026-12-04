// suites.mjs: the test suites; battle, AI and state tests run in the page via window.SwitchDebug, smoke and endings use real keys and clicks.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { Session } from './session.mjs';
import { buildSheet } from './sheet.mjs';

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
        await page.evaluate(() => SwitchDebug.teleport('base2', 12, 9));
        const before = await where();
        await page.evaluate(() => SwitchDebug.game.gameState.save());
        await s.reload();
        const after = await where();
        if (after.floor !== before.floor || after.tile.x !== before.tile.x || after.tile.y !== before.tile.y) r.problems.push(`position ${before.floor} ${before.tile.x},${before.tile.y} became ${after.floor} ${after.tile.x},${after.tile.y}`);
        if (after.character !== before.character) r.problems.push('character changed across reload');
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

const strife = (ctx, emit) => listRun(ctx, emit, 'strife', async (s) => {
    const chars = ctx.args.char ? [ctx.args.char] : PLAYABLE;
    const opts = await s.page.evaluate((cs) => cs.flatMap((c) => STRIFE_OPTIONS[c].map((o) => [c, o.id])), chars);
    return opts.map(([c, o]) => [([c2, o2]) => SwitchDebug.runStrife(c2, o2), c, o]);
});

const enemyMoves = (ctx, emit) => listRun(ctx, emit, 'enemy-moves', async (s) => {
    const list = await s.page.evaluate(() => Object.entries(ENEMY_MOVES).flatMap(([e, ms]) => ms.map((_, i) => [e, i])));
    return list.map(([e, i]) => [([e2, i2]) => SwitchDebug.runEnemyMove(e2, i2), e, i]);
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
    const r = spawnSync(process.execPath, ['map/checkMap.mjs', '--fast'], { cwd, encoding: 'utf8', timeout: 120000 });
    const text = `${r.stdout || ''}${r.stderr || ''}`.trim();
    const rec = { name: 'map:checkMap --fast', ok: r.status === 0, ms: Date.now() - t0, problems: r.status === 0 ? [] : text.split('\n').slice(-12), note: text.split('\n').slice(-1)[0] };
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

    // One browser context for the incomplete and complete endings: visiting the comic page in between is what changes the ending.
    const s = await fresh();
    await t('incomplete ending (Victor, comic page not read)', async (r) => {
        await s.page.evaluate(SETUP_ALL_DONE);
        await s.page.evaluate(() => SwitchDebug.switchTo('victor'));
        await s.page.waitForSelector('#endingCard', { timeout: 20000 });
        if (await s.page.$('#endingOverlay')) r.problems.push('video ending overlay shown, expected the incomplete ending');
        if (ctx.args.shots) await s.screenshot('ending-incomplete');
        await checkCleanSave(s, r);
    });
    await t('complete ending (after /read/2/1 in the same context)', async (r) => {
        const reader = await s.context.newPage();
        await reader.goto(`${ctx.base}/read/2/1`, { waitUntil: 'load' });
        await reader.waitForTimeout(800);
        const visited = await reader.evaluate(() => localStorage.getItem('progress:visited-series-1') || localStorage.getItem('progress:series-1'));
        await reader.close();
        if (!visited) r.problems.push('the reader recorded no visit to read/2/1');
        await s.reload();
        await s.page.evaluate(() => SwitchDebug.unlockAll({ victor: true }));
        await s.page.evaluate(SETUP_ALL_DONE);
        await s.page.evaluate(() => SwitchDebug.switchTo('victor'));
        await s.page.waitForSelector('#endingOverlay', { timeout: 20000 }).catch(() => r.problems.push('complete ending overlay never appeared'));
        if (ctx.args.shots) await s.screenshot('ending-complete');
    });
    await t('failure ending (lose a battle, then Start again)', async (r) => {
        const f = await fresh();
        const res = await f.page.evaluate(() => SwitchDebug.loseBattle({ character: 'opal', enemy: 'dd' }));
        if (!res.ok) { r.problems.push(...res.problems); return; }
        if (ctx.args.shots) await f.screenshot('ending-failure');
        await checkCleanSave(f, r);
    });
    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    return out;
}

export const SUITES = { smoke, fraymotifs, strife, 'enemy-moves': enemyMoves, ai, map, endings };
export const ALL = ['smoke', 'fraymotifs', 'strife', 'enemy-moves', 'ai', 'map', 'endings'];
