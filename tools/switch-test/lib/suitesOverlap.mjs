// suitesOverlap.mjs: the `overlap` suite: nobody is ever trapped inside another box (map/mapOverlap.js). A story switch
// or TAB with a follower right beside you moves the character you left off the new player (separateAfterSwitch), and
// the player can always walk out of a character, guard or object they already overlap (isBlocked).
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
        ...s.consoleErrors.map((e) => `console error: ${e}`)
    ];
    const uniq = [...new Set(problems)];
    return uniq.length ? { name: 'page-errors', ok: false, ms: 0, problems: uniq.slice(0, 12) } : null;
}

// Page helpers on window.__ov. Tiles are floor-local, as SwitchDebug.teleport takes them.
function installHelpers() {
    const g = SwitchDebug.game, gs = g.gameState, t = g.tileSize;
    const room = (id) => g.rooms.find((r) => r.id === id);
    const area = (ax, ay, bx, by) => {
        const w = Math.min(ax + t, bx + t) - Math.max(ax, bx);
        const h = Math.min(ay + t, by + t) - Math.max(ay, by);
        return w > 0 && h > 0 ? w * h : 0;
    };
    const blocks = (n) => n.position && n.id !== 'pet' && !gs.partyMode(n.id);
    window.__ov = {
        npc: (id) => g.npcs.find((n) => n.id === id),
        // Puts character `id` (an NPC now) at the player's position plus dx, dy pixels; `mode` is its party mode.
        place(id, dx, dy, mode) {
            gs.party = mode ? { [id]: mode } : {};
            gs.sanitizeParty();
            const n = this.npc(id);
            n.position = { x: g.player.x + dx, y: g.player.y + dy };
            n.walk = null;
            gs.characterPositions[id] = { ...n.position };
            return gs.partyMode(id);
        },
        // Same, at a floor-local tile.
        placeAt(id, floor, x, y, mode) {
            gs.party = mode ? { [id]: mode } : {};
            gs.sanitizeParty();
            const f = room(floor), n = this.npc(id);
            n.position = { x: (f.x + x) * t, y: (f.y + y) * t };
            n.walk = null;
            gs.characterPositions[id] = { ...n.position };
        },
        overlapWith: (id) => { const n = g.npcs.find((x) => x.id === id); return n?.position ? area(g.player.x, g.player.y, n.position.x, n.position.y) : -1; },
        // Where character `id` (an NPC) stands: floor, floor-local tile, on the grid, on a free floor tile, saved.
        report(id) {
            const n = this.npc(id);
            if (!n?.position) return { missing: true };
            const { x, y } = n.position;
            const floor = g.getFloorAt(x + t / 2, y + t / 2);
            const col = Math.round(x / t), row = Math.round(y / t);
            const saved = gs.characterPositions[id];
            return {
                floor: floor?.id,
                tile: floor ? [col - floor.x, row - floor.y] : null,
                grid: x % t === 0 && y % t === 0,
                freeTile: g.mapTiles[row]?.[col] === 0 && !g.mapInteractions.solidAt(x, y, t, t) && !g.stairs.some((s) => s.x === x && s.y === y) &&
                    !g.plates.some((p) => p.x === x && p.y === y) && !g.agents.some((a) => !a.defeated && area(a.x, a.y, x, y)),
                overlapPlayer: area(g.player.x, g.player.y, x, y),
                overlapOthers: g.npcs.filter((o) => o !== n && o.position && area(o.position.x, o.position.y, x, y)).map((o) => o.id),
                saved: !!saved && saved.x === x && saved.y === y,
            };
        },
        // Is the tile next to the player (direction dx, dy) one a player could walk onto?
        freeDir(dx, dy) {
            const col = Math.round(g.player.x / t) + dx, row = Math.round(g.player.y / t) + dy;
            const x = col * t, y = row * t;
            if (g.mapTiles[row]?.[col] !== 0 || g.mapInteractions.solidAt(x, y, t, t)) return false;
            if (g.npcs.some((n) => blocks(n) && area(n.position.x, n.position.y, x, y))) return false;
            return !g.agents.some((a) => !a.defeated && area(a.x, a.y, x, y));
        },
        where: () => ({ x: g.player.x, y: g.player.y, floor: g.currentFloor?.id, char: gs.currentCharacter }),
    };
    return true;
}

export async function overlap(ctx, emit) {
    const s = await new Session(ctx.browser, ctx.base, ctx.outDir).open();
    await s.goto();
    const page = s.page;
    await page.bringToFront(); // the game loop only runs in the front tab
    const out = [];
    const t = makeRunner(out, emit);

    // `who` plays, standing on a floor-local tile of `floor`, facing `dir`, nothing open, no fights, no walkers.
    const setup = async (who, floor, tile, dir = 'down') => {
        await page.bringToFront();
        await page.evaluate(async ([id, fl, x, y, d]) => {
            const dbg = SwitchDebug, g = dbg.game;
            if (g.inCombat) await dbg.endBattle();
            if (g.showingDialogue) { g.gameOrchestrator.dialogueOrchestrator.endDialogue(); g.showDialogueUI(); }
            dbg.noEncounters(true);
            g.gameOrchestrator.mapOrchestrator.mapWalkers.isActive = () => false;
            g.gameState.party = {};
            if (g.gameState.currentCharacter !== id) await dbg.switchTo(id);
            g.gameState.party = {};
            await dbg.teleport(fl, x, y);
            g.player.direction = d;
        }, [who, floor, tile[0], tile[1], dir]);
        await page.evaluate(installHelpers);
        await page.waitForFunction(() => SwitchDebug.mode() === 'map' && !SwitchDebug.game.transition, null, { timeout: 5000 });
    };
    const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
    const where = () => page.evaluate(() => __ov.where());
    const KEYS = [['ArrowLeft', -1, 0], ['ArrowRight', 1, 0], ['ArrowUp', 0, -1], ['ArrowDown', 0, 1]];
    // From the current spot, every direction whose next tile is free must move the player; then back to the spot.
    const walkEveryFreeWay = async (r, label, floor, tile) => {
        let free = 0;
        for (const [key, dx, dy] of KEYS) {
            const ok = await page.evaluate(([a, b]) => __ov.freeDir(a, b), [dx, dy]);
            if (!ok) continue;
            free++;
            const before = await where();
            await hold(key, 300);
            const after = await where();
            const moved = (after.x - before.x) * dx + (after.y - before.y) * dy;
            if (moved < 8) r.problems.push(`${label}: ${key} toward a free tile moved ${moved}px`);
            await page.evaluate(async ([fl, x, y]) => { await SwitchDebug.teleport(fl, x, y); }, [floor, tile[0], tile[1]]);
        }
        if (!free) r.problems.push(`${label}: no free direction around the player`);
    };
    const checkLeft = (r, label, rep, floor) => {
        if (rep.missing) { r.problems.push(`${label}: the character you left is not on the map`); return; }
        if (rep.overlapPlayer) r.problems.push(`${label}: the character you left still overlaps the player (${rep.overlapPlayer} px²)`);
        if (rep.floor !== floor) r.problems.push(`${label}: moved to another floor (${rep.floor})`);
        if (!rep.grid) r.problems.push(`${label}: not on the tile grid`);
        if (!rep.freeTile) r.problems.push(`${label}: not on a free floor tile ${JSON.stringify(rep.tile)}`);
        if (rep.overlapOthers.length) r.problems.push(`${label}: on top of ${rep.overlapOthers.join(', ')}`);
        if (!rep.saved) r.problems.push(`${label}: position not saved`);
    };

    // A follower right beside the player (its tile under 14 px of the player's box), or exactly on top.
    for (const [label, dx] of [['too close', 14], ['on top', 0]]) {
        await t(`story switch with a follower ${label}: the one you left steps off and the player walks every free way`, async (r) => {
            await setup('opal', 'base1', [40, 13], 'right');
            // Placed and switched in one go, so the follower takes no step in between.
            const res = await page.evaluate(([ox]) => {
                const g = SwitchDebug.game, p = g.player, tl = g.tileSize;
                // Too close: the player stands `ox` px right of a tile and the follower on the next tile, so the boxes
                // share 14 px. On top: both on the same tile.
                const base = Math.round(p.x / tl) * tl;
                p.x = base + ox;
                const mode = __ov.place('alexis', (ox ? base + tl : base) - p.x, 0, 'follow');
                const before = __ov.overlapWith('alexis');
                const ok = g.gameOrchestrator.switchCharacter('alexis');
                return { mode, before, ok, char: g.gameState.currentCharacter, opal: __ov.report('opal') };
            }, [dx]);
            if (res.mode !== 'follow' || !res.before) { r.problems.push(`setup: ${JSON.stringify(res)}`); return; }
            if (!res.ok || res.char !== 'alexis') { r.problems.push(`switch failed: ${JSON.stringify(res)}`); return; }
            checkLeft(r, 'Opal', res.opal, 'base1');
            const at = await page.evaluate(() => { const g = SwitchDebug.game, f = g.rooms.find((x) => x.id === 'base1'); return [g.player.x / g.tileSize - f.x, g.player.y / g.tileSize - f.y]; });
            await walkEveryFreeWay(r, 'Alexis', 'base1', at);
        });
    }

    await t('TAB with a follower too close: the one you left waits off the new player', async (r) => {
        await setup('opal', 'base1', [40, 13], 'right');
        const res = await page.evaluate(async () => {
            const g = SwitchDebug.game, p = g.player, tl = g.tileSize;
            const { swapControlTo } = await import('/games/switch/map/mapParty.js');
            p.x = Math.round(p.x / tl) * tl + 14 - tl; // the follower's tile is 14 px under the right of the box
            __ov.place('alexis', tl - 14, 0, 'follow');
            const before = __ov.overlapWith('alexis');
            const ok = swapControlTo(g, 'alexis');
            return { before, ok, char: g.gameState.currentCharacter, mode: g.gameState.partyMode('opal'), opal: __ov.report('opal') };
        });
        if (!res.before) { r.problems.push(`setup: no overlap ${JSON.stringify(res)}`); return; }
        if (!res.ok || res.char !== 'alexis') { r.problems.push(`TAB failed: ${JSON.stringify(res)}`); return; }
        if (res.mode !== 'wait') r.problems.push(`Opal should wait in the party, is ${res.mode}`);
        checkLeft(r, 'Opal', res.opal, 'base1');
    });

    await t('doorway: in a one-tile corridor the one you left does not block the way out', async (r) => {
        // base2 col 3, rows 21-22: a one-tile corridor (walls both sides) from the strength vault's mouth (3,20) down to a boulder (3,23).
        await setup('opal', 'base2', [3, 21], 'down');
        const res = await page.evaluate(() => {
            const g = SwitchDebug.game, p = g.player, tl = g.tileSize;
            p.y += 14;
            __ov.place('alexis', 0, tl - 14, 'follow');
            const ok = g.gameOrchestrator.switchCharacter('alexis');
            return { ok, opal: __ov.report('opal') };
        });
        if (!res.ok) { r.problems.push('switch failed'); return; }
        checkLeft(r, 'Opal', res.opal, 'base2');
        const [ox, oy] = res.opal.tile || [];
        if (ox === 3 && oy >= 20 && oy <= 22) r.problems.push(`Opal stands in the corridor or its mouth at ${res.opal.tile}`);
        await hold('ArrowUp', 1600);
        const p = await page.evaluate(() => { const g = SwitchDebug.game, f = g.rooms.find((x) => x.id === 'base2'); return (g.player.y + 16) / g.tileSize - f.y; });
        if (p >= 21) {
            const dbg = await page.evaluate(() => { const g = SwitchDebug.game; return { p: [g.player.x, g.player.y], up: g.mapInteractions.isBlocked(g.player.x, g.player.y - 2), npcs: g.npcs.filter((n) => n.position && Math.abs(n.position.x - g.player.x) < 64 && Math.abs(n.position.y - g.player.y) < 96).map((n) => `${n.id}@${n.position.x},${n.position.y}:${g.gameState.partyMode(n.id)}`), frozen: g.playerFrozen, mode: SwitchDebug.mode(), menu: g.dialogueManager.showingMenu }; });
            r.problems.push(`Alexis could not walk out of the corridor (row ${p.toFixed(2)}) opal ${JSON.stringify(res.opal.tile)} ${JSON.stringify(dbg)}`);
        }
    });

    await t('next to a boulder: the one you left lands on a free tile, never on the boulder', async (r) => {
        // Pet wing (base2): boulder at (12,3) with floor at (11,3) and (13,3); Opal stands beside it, the follower above her at (11,2).
        await setup('opal', 'base2', [11, 3], 'down');
        const res = await page.evaluate(() => {
            const g = SwitchDebug.game, p = g.player, tl = g.tileSize;
            p.y -= 14;
            __ov.place('alexis', 0, -tl + 14, 'follow');
            const boulders = g.boulders.map((b) => `${b.x},${b.y}`).join(';');
            const ok = g.gameOrchestrator.switchCharacter('alexis');
            return { ok, opal: __ov.report('opal'), same: boulders === g.boulders.map((b) => `${b.x},${b.y}`).join(';') };
        });
        if (!res.ok) { r.problems.push('switch failed'); return; }
        checkLeft(r, 'Opal', res.opal, 'base2');
        if (!res.same) r.problems.push('a boulder moved');
        const at = await page.evaluate(() => { const g = SwitchDebug.game, f = g.rooms.find((x) => x.id === 'base2'); return [Math.round(g.player.x / g.tileSize) - f.x, Math.round(g.player.y / g.tileSize) - f.y]; });
        await walkEveryFreeWay(r, 'Alexis', 'base2', at);
    });

    await t('switching to a character on a sentry\'s stair (state A): they walk off it', async (r) => {
        // The west spire stair (0,15) is sentry post 0 (SENTRY_POSTS in map/mapSentries.js); Alexis stands on the carpet beside it.
        await setup('alexis', 'base2', [3, 15], 'left');
        await page.evaluate(() => { SwitchDebug.setQuestStep('opal', 0); SwitchDebug.game.gameState.alexisMetOpalAfterQuest = false; });
        await page.waitForTimeout(250);
        const res = await page.evaluate(() => {
            const g = SwitchDebug.game;
            __ov.placeAt('opal', 'base2', 0, 15, null);
            const ok = g.gameOrchestrator.switchCharacter('opal');
            const sentry = g.agents.find((a) => a.sentry && !a.defeated && a.sentryIndex === 0);
            return { ok, sentry: !!sentry, overlap: sentry ? Math.max(0, Math.min(g.player.x, sentry.x) + 32 - Math.max(g.player.x, sentry.x)) : 0 };
        });
        if (!res.ok || !res.sentry) { r.problems.push(`setup: ${JSON.stringify(res)}`); return; }
        if (!res.overlap) r.problems.push('Opal does not start on the sentry');
        await hold('ArrowRight', 700);
        const after = await page.evaluate(() => {
            const g = SwitchDebug.game, f = g.rooms.find((x) => x.id === 'base2');
            return { floor: g.currentFloor.id, tx: g.player.x / g.tileSize - f.x, combat: g.inCombat };
        });
        if (after.floor !== 'base2' || after.tx < 1) r.problems.push(`Opal did not walk off the stair: ${JSON.stringify(after)}`);
        // And back toward it: the sentry blocks again once she is off.
        await hold('ArrowLeft', 700);
        const back = await page.evaluate(() => { const g = SwitchDebug.game, f = g.rooms.find((x) => x.id === 'base2'); return { floor: g.currentFloor.id, tx: g.player.x / g.tileSize - f.x }; });
        if (back.floor !== 'base2' || back.tx < 0.99) r.problems.push(`Opal got back onto the sentry's stair: ${JSON.stringify(back)}`);
    });

    await t('a character left standing on a chest: switched back to, they walk out', async (r) => {
        // Any unopened base2 chest with a free tile to its left.
        await setup('opal', 'base1', [40, 13], 'down');
        const chest = await page.evaluate(() => {
            const g = SwitchDebug.game, f = g.rooms.find((x) => x.id === 'base2'), tl = g.tileSize;
            const c = g.chests.find((ch) => !ch.opened && ch.x / tl >= f.x && ch.x / tl < f.x + f.width && ch.y / tl >= f.y && ch.y / tl < f.y + f.height &&
                g.mapTiles[ch.y / tl][ch.x / tl - 1] === 0 && !g.mapInteractions.solidAt(ch.x - tl, ch.y, tl, tl));
            return c ? [c.x / tl - f.x, c.y / tl - f.y] : null;
        });
        if (!chest) { r.problems.push('no chest with a free tile to its left on base2'); return; }
        await page.evaluate(async ([x, y]) => { await SwitchDebug.teleport('base2', x, y); }, chest);
        await page.evaluate(async () => { await SwitchDebug.switchTo('alexis'); await SwitchDebug.switchTo('opal'); });
        await page.evaluate(installHelpers);
        const on = await page.evaluate(() => { const g = SwitchDebug.game; return g.mapInteractions.solidAt(g.player.x, g.player.y, g.player.width, g.player.height); });
        if (!on) { r.problems.push('Opal is not back on the chest'); return; }
        await hold('ArrowLeft', 500);
        const off = await page.evaluate(() => { const g = SwitchDebug.game; return g.mapInteractions.solidAt(g.player.x, g.player.y, g.player.width, g.player.height); });
        if (off) r.problems.push('Opal could not walk off the chest');
    });

    await t('walk-out: a character you overlap blocks only moves deeper in, an adjacent one still blocks', async (r) => {
        await setup('alexis', 'base1', [40, 13], 'down');
        // Tyson (not in the party, so solid) 10 px into the player's right side.
        await page.evaluate(() => __ov.place('tyson', 22, 0, null));
        const o0 = await page.evaluate(() => __ov.overlapWith('tyson'));
        await hold('ArrowRight', 300);
        const o1 = await page.evaluate(() => __ov.overlapWith('tyson'));
        if (o1 > o0) r.problems.push(`walking right made the overlap bigger (${o0} -> ${o1})`);
        await hold('ArrowLeft', 300);
        const o2 = await page.evaluate(() => __ov.overlapWith('tyson'));
        if (o2 !== 0) r.problems.push(`walking left did not get out (${o2})`);
        // Exactly on top: every free direction gets out.
        for (const [key] of [['ArrowUp'], ['ArrowDown'], ['ArrowLeft'], ['ArrowRight']]) {
            await page.evaluate(async () => { await SwitchDebug.teleport('base1', 40, 13); __ov.place('tyson', 0, 0, null); });
            await hold(key, 600);
            const o = await page.evaluate(() => __ov.overlapWith('tyson'));
            if (o !== 0) r.problems.push(`on top, ${key} did not get out (${o})`);
        }
        // An adjacent (not overlapping) character blocks as before.
        await page.evaluate(async () => { await SwitchDebug.teleport('base1', 40, 13); __ov.place('tyson', 32, 0, null); });
        const x0 = (await where()).x;
        await hold('ArrowRight', 300);
        const x1 = (await where()).x;
        if (x1 !== x0) r.problems.push(`walked into an adjacent character (${x0} -> ${x1})`);
        // A boulder the player overlaps: out yes, deeper no. Pet wing boulder (12,3), floor at (11,3) and (13,3).
        await page.evaluate(async () => {
            await SwitchDebug.teleport('base2', 13, 3);
            SwitchDebug.game.player.x -= 12;
        });
        const b0 = await page.evaluate(() => SwitchDebug.game.player.x);
        await hold('ArrowLeft', 300);
        const b1 = await page.evaluate(() => SwitchDebug.game.player.x);
        if (b1 < b0) r.problems.push('walked deeper into a boulder');
        await hold('ArrowRight', 300);
        const b2 = await page.evaluate(() => { const g = SwitchDebug.game; return g.mapInteractions.solidAt(g.player.x, g.player.y, 32, 32); });
        if (b2) r.problems.push('could not walk out of a boulder');
        await page.evaluate(async () => { await SwitchDebug.teleport('base1', 40, 13); __ov.placeAt('tyson', 'base1', 9, 11, null); });
    });

    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    await s.close();
    return out;
}
