// suitesSeen.mjs: the `seen` suite: seen tiles, the fog of memory (public/games/switch/map/mapSeen.js). Page helpers on
// window.__sn find spots on a floor (a tile in clear sight, a tile behind a wall, a wall that bounds the room, a corner
// that a step reveals); SwitchDebug teleports and resets; one walk uses real arrow keys. Covers: seen after standing
// there, unseen behind a wall, the bounding wall seen, a step around a corner reveals, other floors untouched, the
// record survives save and reload (base64 in the save), a character switch keeps it, an old save without the field
// loads, and unseen tiles are darker on the canvas than the same tile once seen.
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

function collectorRecord(s) {
    const problems = [
        ...s.pageErrors.map((e) => `page error: ${e}`),
        ...s.csp.map((e) => `CSP: ${e}`),
        ...s.consoleErrors.map((e) => `console error: ${e}`),
    ];
    const uniq = [...new Set(problems)];
    return uniq.length ? { name: 'page-errors', ok: false, ms: 0, problems: uniq.slice(0, 12) } : null;
}

// Page helpers on window.__sn. The view is 20x15 tiles centred on the player, so spots are kept 9 tiles from the floor's
// edges and the camera is never clamped.
async function installSeenHelpers() {
    const g = SwitchDebug.game, t = g.tileSize;
    const { TILE } = await import('/games/switch/map/mapData.js');
    const HALF_W = 8, HALF_H = 5;
    const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const type = (c) => g.mapTiles[c.row]?.[c.col];
    const clear = (a, b) => g.mapInteractions.clearLine(a, b, { throughBars: true });
    const near = (a, b) => Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row)) <= 1;
    const inRect = (f, c) => c.col >= f.x && c.col < f.x + f.width && c.row >= f.y && c.row < f.y + f.height;
    const playerTile = () => ({ col: Math.round(g.player.x / t), row: Math.round(g.player.y / t) });
    const frames = async (n = 2) => {
        for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(() => r()));
    };
    const settleCamera = async () => {
        const t0 = Date.now();
        while (Date.now() - t0 < 4000) {
            const target = g.mapInteractions.cameraTarget();
            if (Math.abs(g.camera.x - target.x) < 0.01 && Math.abs(g.camera.y - target.y) < 0.01) return;
            await frames(1);
        }
    };
    // Finds, on the first floor that has them: a clear tile, a tile behind a wall, a wall that is seen, and a corner.
    const find = () => {
        for (const f of g.rooms) {
            for (let row = f.y + HALF_H + 1; row <= f.y + f.height - HALF_H - 2; row++) {
                for (let col = f.x + HALF_W + 1; col <= f.x + f.width - HALF_W - 2; col++) {
                    const P = { col, row };
                    if (type(P) !== TILE.FLOOR) continue;
                    const view = [];
                    for (let dr = -HALF_H; dr <= HALF_H; dr++) {
                        for (let dc = -HALF_W; dc <= HALF_W; dc++) view.push({ col: col + dc, row: row + dr });
                    }
                    const far = (c) => !near(P, c);
                    const T = view.find((c) => type(c) === TILE.FLOOR && far(c) && Math.hypot(c.col - col, c.row - row) >= 3 && clear(P, c));
                    const W = view.find((c) => type(c) === TILE.FLOOR && far(c) && !clear(P, c));
                    const X = view.find((c) => type(c) === TILE.WALL && far(c) && clear(P, c));
                    let corner = null;
                    for (const [dir, [dx, dy]] of Object.entries(DIRS)) {
                        const Q = { col: col + dx, row: row + dy };
                        if (!inRect(f, Q) || type(Q) !== TILE.FLOOR) continue;
                        const C = view.find((c) => type(c) === TILE.FLOOR && far(c) && clear(Q, c) && !clear(P, c));
                        if (C) { corner = { dir, Q, C }; break; }
                    }
                    if (T && W && X && corner) return { floor: f.id, P, T, W, X, corner };
                }
            }
        }
        return null;
    };
    const seenList = () => {
        const out = [];
        for (let row = 0; row < g.mapRows; row++) {
            for (let col = 0; col < g.mapCols; col++) if (SwitchDebug.isSeen(col, row)) out.push([col, row]);
        }
        return out;
    };
    // Mean brightness (0..255) of the middle of a tile as drawn on the canvas.
    const meanAt = (c) => {
        const x = Math.floor(c.col * t - g.camera.x) + 8;
        const y = Math.floor(c.row * t - g.camera.y) + 8;
        const d = g.ctx.getImageData(x, y, 16, 16).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
        return sum / (d.length / 4);
    };
    window.__sn = { find, frames, settleCamera, seenList, meanAt, playerTile, DIRS };
}

export async function seen(ctx, emit) {
    const s = await new Session(ctx.browser, ctx.base, ctx.outDir).open();
    await s.goto();
    ctx.sessions.push(s);
    const page = s.page;
    await page.bringToFront(); // the game loop only runs in the front tab
    const out = [];
    const t = makeRunner(out, emit);
    const install = async () => {
        await page.evaluate(installSeenHelpers);
        await page.waitForFunction(() => SwitchDebug.mode() === 'map' && !SwitchDebug.game.transition, null, { timeout: 8000 });
    };
    await install();

    // Puts the player on a world tile, facing dir, with no fights, no walkers and no party, and forgets what was seen.
    // The record is then what the player sees from that tile (resetSeen re-marks it).
    const place = async (floorId, col, row, dir = 'down') => {
        await page.bringToFront();
        await page.evaluate(async ([fl, c, r, d]) => {
            const dbg = SwitchDebug, g = dbg.game;
            dbg.noEncounters(true);
            g.gameOrchestrator.mapOrchestrator.mapWalkers.isActive = () => false;
            g.gameState.party = {};
            g.keys = {};
            g.dirOrder = [];
            await dbg.teleport(fl, c, r, { world: true });
            g.player.direction = d;
            g.player.step = null;
            dbg.resetSeen();
            await window.__sn.frames(3);
            await window.__sn.settleCamera();
        }, [floorId, col, row, dir]);
    };
    const walkKey = async (dir, ms = 160) => {
        const k = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[dir];
        await page.keyboard.down(k);
        await page.waitForTimeout(ms);
        await page.keyboard.up(k);
        await page.waitForFunction(() => !SwitchDebug.game.player.step, null, { timeout: 4000 }).catch(() => {});
        await page.waitForTimeout(120);
    };
    const isSeenAt = (c) => page.evaluate(([col, row]) => SwitchDebug.isSeen(col, row), [c.col, c.row]);

    let sc = null;
    await t('setup: find spots on a floor (clear tile, tile behind a wall, wall, corner)', async (r) => {
        sc = await page.evaluate(() => window.__sn.find());
        if (!sc) r.problems.push('no suitable spots on any floor');
    });
    if (!sc) { const col = collectorRecord(s); if (col) { out.push(col); emit(col); } await s.close(); return out; }
    const P = sc.P;

    await t('a tile in clear sight is seen once the player stands on a tile that sees it', async (r) => {
        await place(sc.floor, P.col, P.row);
        if (!(await isSeenAt(P))) r.problems.push('the tile the player stands on is not seen');
        if (!(await isSeenAt(sc.T))) r.problems.push(`clear tile ${sc.T.col},${sc.T.row} not seen`);
    });

    await t('a tile behind a wall stays unseen (same floor, on screen)', async (r) => {
        await place(sc.floor, P.col, P.row);
        if (await isSeenAt(sc.W)) r.problems.push(`tile ${sc.W.col},${sc.W.row} behind a wall is seen`);
    });

    await t('the wall that stops sight is seen (room walls show)', async (r) => {
        await place(sc.floor, P.col, P.row);
        if (!(await isSeenAt(sc.X))) r.problems.push(`wall ${sc.X.col},${sc.X.row} in view is not seen`);
    });

    await t('walking around a corner reveals the tile', async (r) => {
        await place(sc.floor, P.col, P.row, sc.corner.dir);
        const C = sc.corner.C;
        if (await isSeenAt(C)) { r.problems.push(`corner tile ${C.col},${C.row} seen before the step`); return; }
        await walkKey(sc.corner.dir);
        const at = await page.evaluate(() => window.__sn.playerTile());
        if (at.col !== sc.corner.Q.col || at.row !== sc.corner.Q.row) r.problems.push(`step went to ${at.col},${at.row}, not ${sc.corner.Q.col},${sc.corner.Q.row}`);
        if (!(await isSeenAt(C))) r.problems.push(`corner tile ${C.col},${C.row} not seen after the step`);
    });

    await t('tiles on another floor are not marked', async (r) => {
        const other = await page.evaluate((fl) => SwitchDebug.floors().find((f) => f.id !== fl)?.id, sc.floor);
        if (!other) { r.problems.push('no second floor'); return; }
        await place(sc.floor, P.col, P.row);
        const counts = await page.evaluate((o) => ({ here: SwitchDebug.seenCount(SwitchDebug.where().floor), there: SwitchDebug.seenCount(o) }), other);
        if (counts.here === 0) r.problems.push('nothing seen on the current floor');
        if (counts.there !== 0) r.problems.push(`${counts.there} tiles of ${other} were marked`);
    });

    await t('the seen record shows in the canvas: an unseen tile is darker than the same tile seen', async (r) => {
        // A floor tile in view and out of sight of the player (behind a wall), drawn the same either way.
        await place(sc.floor, P.col, P.row);
        const W = sc.W;
        const before = await page.evaluate(async (c) => {
            await window.__sn.frames(2);
            return window.__sn.meanAt(c);
        }, W);
        await page.evaluate(async () => { SwitchDebug.revealAll(); await window.__sn.frames(3); });
        const after = await page.evaluate((c) => window.__sn.meanAt(c), W);
        r.numbers = [Math.round(before), Math.round(after)];
        if (!(before < after * 0.92)) r.problems.push(`unseen ${before.toFixed(1)} not darker than seen ${after.toFixed(1)}`);
        if (before < after * 0.6) r.problems.push(`unseen ${before.toFixed(1)} much darker than seen ${after.toFixed(1)}; the overlay is too strong`);
    });

    await t('a character switch keeps the seen record', async (r) => {
        await place(sc.floor, P.col, P.row);
        const beforeList = await page.evaluate(() => window.__sn.seenList());
        await page.evaluate(async () => {
            const dbg = SwitchDebug;
            if (dbg.game.gameState.currentCharacter !== 'alexis') await dbg.switchTo('alexis');
            await window.__sn.frames(3);
        });
        const after = await page.evaluate((list) => list.filter(([c, rr]) => SwitchDebug.isSeen(c, rr)).length, beforeList);
        if (after !== beforeList.length) r.problems.push(`${beforeList.length - after} seen tiles were lost in the switch`);
        const who = await page.evaluate(() => SwitchDebug.game.gameState.currentCharacter);
        if (who !== 'alexis') r.problems.push(`switch did not happen (${who})`);
    });

    await t('seen tiles survive save and reload; the save holds them as base64', async (r) => {
        await place(sc.floor, P.col, P.row);
        const beforeList = await page.evaluate(() => window.__sn.seenList());
        await page.evaluate(() => SwitchDebug.game.gameState.save());
        const raw = await page.evaluate(() => JSON.parse(localStorage.getItem('switchGameState')).seenTiles);
        if (typeof raw !== 'string' || !raw.length) r.problems.push(`save has no seenTiles string (${typeof raw})`);
        const bytes = await page.evaluate(() => { const g = SwitchDebug.game; return Math.ceil(g.mapRows * g.mapCols / 8); });
        if (typeof raw === 'string' && atob(raw).length !== bytes) r.problems.push(`seenTiles is ${atob(raw).length} bytes, expected ${bytes}`);
        await s.reload();
        await install();
        const missing = await page.evaluate((list) => list.filter(([c, rr]) => !SwitchDebug.isSeen(c, rr)).length, beforeList);
        if (missing) r.problems.push(`${missing} of ${beforeList.length} seen tiles were lost on reload`);
    });

    await t('an old save without seenTiles loads and starts with what the player sees', async (r) => {
        await place(sc.floor, P.col, P.row);
        await page.evaluate(() => SwitchDebug.game.gameState.save());
        await page.evaluate(() => {
            const data = JSON.parse(localStorage.getItem('switchGameState'));
            delete data.seenTiles;
            localStorage.setItem('switchGameState', JSON.stringify(data));
        });
        await s.reload();
        await install();
        const res = await page.evaluate(() => ({
            count: SwitchDebug.seenCount(),
            here: SwitchDebug.isSeen(Math.round(SwitchDebug.game.player.x / SwitchDebug.game.tileSize), Math.round(SwitchDebug.game.player.y / SwitchDebug.game.tileSize)),
        }));
        if (!res.here) r.problems.push('the tile the player stands on is not seen after loading an old save');
        if (res.count < 1 || res.count > 2000) r.problems.push(`unexpected seen count ${res.count}`);
    });

    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    await s.close();
    return out;
}
