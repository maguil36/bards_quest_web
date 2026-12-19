// suitesGrid.mjs: the `grid` suite: the player moves on a strict tile grid (map/mapGridMove.js). Real keyboard events
// (page.keyboard.down / up) and the real canvas click drive the game; SwitchDebug sets up states.
// Covers: holds always end on a tile, a quick tap only turns, the latest key wins, boulder pushing (Opal, Opal following,
// not onto an NPC), snapping an off-grid save, Opal's teleport, a stair taken mid-walk, and the Character Stats window
// refreshing after a TAB switch.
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

// Page helpers on window.__gr.
function installHelpers() {
    const g = SwitchDebug.game, gs = g.gameState, t = g.tileSize;
    const FLOOR = 0;
    const freeTile = (col, row) => {
        const x = col * t, y = row * t;
        return g.mapTiles[row]?.[col] === FLOOR && !g.mapInteractions.solidAt(x, y, t, t) &&
            !g.stairs.some((s) => s.x === x && s.y === y) && !(g.holes || []).some((h) => h.x === x && h.y === y) &&
            !g.npcs.some((n) => n.position && Math.abs(n.position.x - x) < t && Math.abs(n.position.y - y) < t) &&
            !g.agents.some((a) => !a.defeated && Math.abs(a.x - x) < t * 2 && Math.abs(a.y - y) < t * 2);
    };
    const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    window.__gr = {
        DIRS, freeTile,
        pos: () => ({ x: g.player.x, y: g.player.y, dir: g.player.direction, step: !!g.player.step, floor: g.currentFloor?.id, char: gs.currentCharacter }),
        // A boulder with a free tile to push from and a free tile beyond it. Returns world tiles.
        findPush(prefer) {
            for (const b of g.boulders) {
                const bc = b.x / t, br = b.y / t;
                if (!Number.isInteger(bc) || !Number.isInteger(br)) continue;
                for (const [name, [dx, dy]] of Object.entries(DIRS)) {
                    const pc = bc - dx, pr = br - dy, qc = bc + dx, qr = br + dy;
                    if (!freeTile(pc, pr) || !freeTile(qc, qr)) continue;
                    const floor = g.getFloorAt(pc * t + t / 2, pr * t + t / 2);
                    if (!floor || floor !== g.getFloorAt(bc * t + t / 2, br * t + t / 2)) continue;
                    if (prefer && floor.id !== prefer) continue;
                    // a perpendicular tile to turn from is not needed (facing is set directly)
                    return { floor: floor.id, pc, pr, dir: name, bc, br, qc, qr, bi: g.boulders.indexOf(b) };
                }
            }
            return null;
        },
        boulder: (i) => ({ x: g.boulders[i].x, y: g.boulders[i].y }),
        // A character (an NPC now) at world tile col,row; `mode` its party mode (null: not in the party).
        placeTile(id, col, row, mode) {
            gs.party = mode ? { [id]: mode } : {};
            gs.sanitizeParty();
            const n = g.npcs.find((x) => x.id === id);
            n.position = { x: col * t, y: row * t };
            n.walk = null;
            gs.characterPositions[id] = { ...n.position };
            return gs.partyMode(id);
        },
        idle: () => !g.player.step && !g.boulderPushing && !g.transition,
    };
    return true;
}

// A small seeded generator so the random holds are repeatable.
function rng(seed) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }

export async function grid(ctx, emit) {
    const s = await new Session(ctx.browser, ctx.base, ctx.outDir).open();
    await s.goto();
    ctx.sessions.push(s);
    const page = s.page;
    await page.bringToFront(); // the game loop only runs in the front tab
    const out = [];
    const t = makeRunner(out, emit);

    // `who` plays, standing on a floor-local tile of `floor` (or, with world, a world tile), no fights, no walkers,
    // empty party, nothing open.
    const setup = async (who, floor, tile, dir = 'down', world = false) => {
        await page.bringToFront();
        await page.evaluate(async ([id, fl, x, y, d, w]) => {
            const dbg = SwitchDebug, g = dbg.game;
            if (g.inCombat) await dbg.endBattle();
            if (g.showingDialogue) { g.gameOrchestrator.dialogueOrchestrator.endDialogue(); g.showDialogueUI(); }
            dbg.noEncounters(true);
            g.gameOrchestrator.mapOrchestrator.mapWalkers.isActive = () => false;
            g.gameState.party = {};
            dbg.unlockCharacter(id);
            if (g.gameState.currentCharacter !== id) await dbg.switchTo(id);
            g.gameState.party = {};
            g.keys = {};
            g.dirOrder = [];
            await dbg.teleport(fl, x, y, { world: w });
            g.player.direction = d;
            g.player.step = null;
        }, [who, floor, tile[0], tile[1], dir, world]);
        await page.evaluate(installHelpers);
        await page.waitForFunction(() => SwitchDebug.mode() === 'map' && !SwitchDebug.game.transition, null, { timeout: 5000 });
    };
    const pos = () => page.evaluate(() => __gr.pos());
    const settle = () => page.waitForFunction(() => __gr.idle(), null, { timeout: 5000 });
    const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
    const ARROW = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
    const onGrid = (p) => p.x % 32 === 0 && p.y % 32 === 0;

    await t('a hold of any length ends on a tile after release (16 random holds)', async (r) => {
        const rand = rng(12345);
        const keys = Object.values(ARROW);
        for (let i = 0; i < 16; i++) {
            await setup('alexis', 'base1', [40, 13]);
            const key = keys[Math.floor(rand() * 4)];
            const ms = 30 + Math.floor(rand() * 700);
            await hold(key, ms);
            await settle();
            const p = await pos();
            if (!onGrid(p)) r.problems.push(`${key} for ${ms} ms ended at ${p.x},${p.y}`);
        }
    });

    await t('a quick tap toward a new direction only turns (a hold steps)', async (r) => {
        await setup('alexis', 'base1', [38, 13], 'down');
        const p0 = await pos();
        await hold('ArrowRight', 30);
        await page.waitForTimeout(300);
        const p1 = await pos();
        if (p1.x !== p0.x || p1.y !== p0.y) r.problems.push(`the tap moved the player ${p0.x},${p0.y} -> ${p1.x},${p1.y}`);
        if (p1.dir !== 'right') r.problems.push(`the tap did not turn the player (facing ${p1.dir})`);
        // Facing that way already: a tap steps one tile.
        await hold('ArrowRight', 30);
        await settle();
        const p2 = await pos();
        if (p2.x - p1.x !== 32 || p2.y !== p1.y) r.problems.push(`a tap while facing that way moved ${p2.x - p1.x} px, expected 32`);
        // A hold toward a new direction steps after the turn delay.
        await hold('ArrowDown', 400);
        await settle();
        const p3 = await pos();
        if (p3.y <= p2.y) r.problems.push('holding a new direction did not step');
        if (!onGrid(p3)) r.problems.push(`ended off the grid at ${p3.x},${p3.y}`);
    });

    await t('two keys held: the most recently pressed one wins', async (r) => {
        for (const [first, second] of [['left', 'up'], ['up', 'left'], ['right', 'down']]) {
            await setup('alexis', 'base1', [38, 13], 'down');
            const p0 = await pos();
            await page.keyboard.down(ARROW[first]);
            await page.waitForTimeout(25);
            await page.keyboard.down(ARROW[second]);
            await page.waitForTimeout(260);
            const p1 = await pos();
            const [dx, dy] = await page.evaluate((d) => __gr.DIRS[d], second);
            const [ox, oy] = await page.evaluate((d) => __gr.DIRS[d], first);
            const moved2 = (p1.x - p0.x) * dx + (p1.y - p0.y) * dy;
            const moved1 = (p1.x - p0.x) * ox + (p1.y - p0.y) * oy;
            if (moved2 <= 0 || moved1 !== 0) r.problems.push(`${first} then ${second}: moved ${moved2} toward ${second}, ${moved1} toward ${first}`);
            // Let go of the newer key: the older one walks.
            await page.keyboard.up(ARROW[second]);
            await page.waitForTimeout(300);
            const p2 = await pos();
            const back = (p2.x - p1.x) * ox + (p2.y - p1.y) * oy;
            await page.keyboard.up(ARROW[first]);
            await settle();
            if (back <= 0) r.problems.push(`${first} then ${second}: after releasing ${second} the player did not walk ${first}`);
            const p3 = await pos();
            if (!onGrid(p3)) r.problems.push(`${first} then ${second}: ended off the grid at ${p3.x},${p3.y}`);
        }
    });

    // Sets up `who` beside a boulder facing a perpendicular direction. Returns the candidate or null.
    const besideBoulder = async (who, prefer) => {
        await setup(who, 'base1', [40, 13]);
        const c = await page.evaluate((p) => __gr.findPush(p), prefer || null);
        if (!c) return null;
        await setup(who, c.floor, [c.pc, c.pr], 'down', true);
        const perp = c.dir === 'up' || c.dir === 'down' ? 'left' : 'up';
        await page.evaluate((d) => { SwitchDebug.game.player.direction = d; }, perp);
        return c;
    };
    // Tap toward the boulder, then hold into it for 150 ms (less than the 250 ms push). Returns what moved.
    const pushTry = async (c, holdMs = 150) => {
        const b0 = await page.evaluate((i) => __gr.boulder(i), c.bi);
        const p0 = await pos();
        await hold(ARROW[c.dir], 30);
        await page.waitForTimeout(250);
        const p1 = await pos();
        const b1 = await page.evaluate((i) => __gr.boulder(i), c.bi);
        await hold(ARROW[c.dir], holdMs);
        await page.waitForTimeout(450);
        await settle();
        const p2 = await pos();
        const b2 = await page.evaluate((i) => __gr.boulder(i), c.bi);
        return { b0, p0, p1, b1, p2, b2 };
    };
    const tiles = (a, b, c) => ({ dx: (b.x - a.x) / 32, dy: (b.y - a.y) / 32, dir: c.dir });
    const expectPush = (r, label, c, res) => {
        const mv = tiles(res.b0, res.b2, c);
        const [dx, dy] = [{ up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[c.dir]][0];
        if (mv.dx !== dx || mv.dy !== dy) r.problems.push(`${label}: the boulder moved ${mv.dx},${mv.dy} tiles, expected ${dx},${dy}`);
    };
    const expectStill = (r, label, res) => {
        if (res.b2.x !== res.b0.x || res.b2.y !== res.b0.y) r.problems.push(`${label}: the boulder moved`);
    };

    await t('Opal beside a boulder: a tap turns, a hold pushes exactly one tile', async (r) => {
        const c = await besideBoulder('opal');
        if (!c) { r.problems.push('no boulder with free tiles on both sides'); return; }
        const res = await pushTry(c);
        if (res.b1.x !== res.b0.x || res.b1.y !== res.b0.y) r.problems.push('the tap pushed the boulder');
        if (res.p1.x !== res.p0.x || res.p1.y !== res.p0.y) r.problems.push('the tap moved the player');
        if (res.p1.dir !== c.dir) r.problems.push(`the tap did not turn toward the boulder (${res.p1.dir})`);
        expectPush(r, 'Opal hold', c, res);
        if (res.p2.x !== res.p0.x || res.p2.y !== res.p0.y) r.problems.push('the player stepped into the boulder tile');
        if (!onGrid(res.p2)) r.problems.push('the player ended off the grid');
        // Long hold: pushes on (more than one tile) and still ends on the grid.
        await hold(ARROW[c.dir], 900);
        await settle();
        const p = await pos();
        if (!onGrid(p)) r.problems.push(`after a long push the player is at ${p.x},${p.y}`);
    });

    await t('Alexis with Opal following on the same floor pushes; waiting or on another floor does not', async (r) => {
        const probe = await besideBoulder('alexis');
        if (!probe) { r.problems.push('no boulder with free tiles on both sides'); return; }
        // Alexis alone: no push.
        let c = probe;
        let res = await pushTry(c, 400);
        expectStill(r, 'Alexis alone', res);
        const run = async (label, mode, where) => {
            const cc = await besideBoulder('alexis');
            await page.evaluate(async ([col, row, m, w, fl, ps]) => {
                // Opal behind the player, or far on another floor.
                const g = SwitchDebug.game;
                const mode = __gr.placeTile('opal', w === 'same' ? col : ps[0], w === 'same' ? row : ps[1], m);
                g.npcs.find((n) => n.id === 'opal').direction = 'down';
                return mode;
            }, [cc.pc, cc.pr, mode, where, cc.floor, await page.evaluate((f) => {
                const g = SwitchDebug.game, o = g.rooms.find((x) => x.id === (f === 'base1' ? 'base2' : 'base1'));
                // a far floor tile on the other floor
                for (let row = o.y; row < o.y + o.height; row++) for (let col = o.x; col < o.x + o.width; col++) if (__gr.freeTile(col, row)) return [col, row];
                return [0, 0];
            }, cc.floor)]);
            const m = await page.evaluate(() => SwitchDebug.game.gameState.partyMode('opal'));
            if (m !== mode) r.problems.push(`${label}: Opal's party mode is ${m}, expected ${mode}`);
            const rr = await pushTry(cc, 400);
            return { cc, rr };
        };
        const a = await run('follow, same floor', 'follow', 'same');
        expectPush(r, 'Alexis with Opal following', a.cc, a.rr);
        const b = await run('wait, same floor', 'wait', 'same');
        expectStill(r, 'Alexis with Opal waiting', b.rr);
        const o = await run('follow, other floor', 'follow', 'other');
        expectStill(r, 'Alexis with Opal following on another floor', o.rr);
    });

    await t('a boulder is not pushed onto an NPC', async (r) => {
        const c = await besideBoulder('opal');
        if (!c) { r.problems.push('no boulder with free tiles on both sides'); return; }
        await page.evaluate(([col, row]) => __gr.placeTile('tyson', col, row, null), [c.qc, c.qr]);
        const res = await pushTry(c, 400);
        expectStill(r, 'NPC beyond the boulder', res);
        // Control: the NPC gone, the same push works.
        await page.evaluate(([col, row]) => __gr.placeTile('tyson', col + 6, row + 6, null), [c.qc, c.qr]);
        await page.evaluate(([i, x, y]) => { const b = SwitchDebug.game.boulders[i]; b.x = x; b.y = y; }, [c.bi, res.b0.x, res.b0.y]);
        const ctl = await pushTry(c);
        expectPush(r, 'control (no NPC)', c, ctl);
    });

    await t('an off-grid saved position loads snapped onto a free tile', async (r) => {
        await setup('alexis', 'base1', [40, 13]);
        const saved = await page.evaluate(() => {
            const g = SwitchDebug.game, gs = g.gameState, t = g.tileSize, f = g.currentFloor;
            // A free tile with a wall to its right: the rounded tile of x + 20 is the wall.
            let spot = null;
            for (let row = f.y; row < f.y + f.height && !spot; row++) {
                for (let col = f.x; col < f.x + f.width - 1 && !spot; col++) {
                    if (__gr.freeTile(col, row) && g.mapTiles[row][col + 1] !== 0 && !g.mapInteractions.solidAt((col + 1) * t, row * t, t, t)) spot = [col, row];
                }
            }
            const [col, row] = spot || [f.x + 40, f.y + 13];
            const near = [{ x: (f.x + 40) * t + 13, y: (f.y + 13) * t + 9 }, { x: col * t + 20, y: row * t + 11 }];
            gs.characterPositions[gs.currentCharacter] = near[0];
            gs.save();
            return { near, wall: !!spot, tile: [col, row] };
        });
        for (let i = 0; i < saved.near.length; i++) {
            const o = saved.near[i];
            await page.evaluate(({ x, y }) => { const gs = SwitchDebug.game.gameState; gs.characterPositions[gs.currentCharacter] = { x, y }; gs.save(); }, o);
            await s.reload();
            await page.bringToFront();
            await page.waitForFunction(() => SwitchDebug.game.currentFloor && SwitchDebug.game.spritesLoaded, null, { timeout: 10000 });
            await page.waitForTimeout(400);
            await page.evaluate(installHelpers);
            const res = await page.evaluate(() => {
                const g = SwitchDebug.game, p = g.player, t = g.tileSize;
                return { x: p.x, y: p.y, free: __gr.freeTile(p.x / t, p.y / t), blocked: g.mapTiles[Math.round(p.y / t)]?.[Math.round(p.x / t)] !== 0 };
            });
            if (res.x % 32 !== 0 || res.y % 32 !== 0) r.problems.push(`saved ${o.x},${o.y} loaded at ${res.x},${res.y}`);
            else if (res.blocked) r.problems.push(`saved ${o.x},${o.y} loaded on a wall at ${res.x},${res.y}`);
            else if (Math.abs(res.x - o.x) > 32 || Math.abs(res.y - o.y) > 32) r.problems.push(`saved ${o.x},${o.y} snapped far away to ${res.x},${res.y}`);
            if (i === 1 && !saved.wall) r.problems.push('no tile with a wall to its right found (second case not meaningful)');
        }
    });

    await t('Opal\'s teleport lands tile-aligned (real clicks)', async (r) => {
        await setup('opal', 'base1', [40, 13]);
        const offsets = [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2], [4, 1], [-4, 1]];
        let ok = 0;
        for (const [ox, oy] of offsets) {
            if (ok >= 3) break;
            await page.evaluate(async () => { await SwitchDebug.teleport('base1', 40, 13); });
            await page.waitForTimeout(150);
            const click = await page.evaluate(([ox, oy, jx, jy]) => {
                const g = SwitchDebug.game, rect = g.canvas.getBoundingClientRect();
                const wx = g.player.x + ox * 32 + jx, wy = g.player.y + oy * 32 + jy;
                const sx = rect.width / g.canvas.width, sy = rect.height / g.canvas.height;
                return { x: rect.left + (wx - g.camera.x) * sx, y: rect.top + (wy - g.camera.y) * sy, from: { x: g.player.x, y: g.player.y } };
            }, [ox, oy, 13 + ok * 5, 9 + ok * 3]);
            await page.mouse.click(click.x, click.y);
            await page.waitForTimeout(150);
            const p = await pos();
            if (p.x === click.from.x && p.y === click.from.y) continue; // refused (no line of sight, not floor): try another spot
            ok++;
            if (!onGrid(p)) r.problems.push(`teleport by ${ox},${oy} tiles landed at ${p.x},${p.y}`);
        }
        if (ok === 0) r.problems.push('no teleport succeeded');
    });

    await t('taking a stair mid-walk leaves the player on the grid at the landing', async (r) => {
        const cand = await page.evaluate(() => {
            const g = SwitchDebug.game, t = g.tileSize;
            for (const st of g.stairs) {
                if (st.floor !== 'base1' || st.to !== 'base2') continue;
                const sc = st.x / t, sr = st.y / t;
                for (const [name, [dx, dy]] of Object.entries(__gr.DIRS)) {
                    const cells = [1, 2, 3].map((k) => [sc - dx * k, sr - dy * k]);
                    if (cells.every(([c, rr]) => __gr.freeTile(c, rr))) return { dir: name, col: cells[2][0], row: cells[2][1] };
                }
            }
            return null;
        });
        if (!cand) { r.problems.push('no base1 stair to base2 with a straight free run of 3 tiles'); return; }
        await setup('alexis', 'base1', [cand.col, cand.row], cand.dir, true);
        await page.keyboard.down(ARROW[cand.dir]);
        await page.waitForFunction(() => SwitchDebug.game.transition, null, { timeout: 5000 });
        const atTrigger = await pos();
        await page.keyboard.up(ARROW[cand.dir]);
        await page.waitForFunction(() => !SwitchDebug.game.transition, null, { timeout: 5000 });
        await settle();
        const p = await pos();
        if (p.floor !== 'base2') r.problems.push(`ended on ${p.floor}, expected base2`);
        if (!onGrid(p)) r.problems.push(`landed at ${p.x},${p.y} (off the grid; walking when the stair triggered: ${atTrigger.step})`);
        // Then walking on from the landing stays on the grid too.
        await hold(ARROW[{ up: 'down', down: 'up', left: 'right', right: 'left' }[cand.dir]], 250);
        await settle();
        const q = await pos();
        if (!onGrid(q)) r.problems.push(`after walking on from the landing: ${q.x},${q.y}`);
    });

    await t('the Character Stats window updates after a TAB party switch while open', async (r) => {
        await setup('alexis', 'base1', [40, 13]);
        await page.evaluate(() => {
            SwitchDebug.unlockCharacter('opal');
            __gr.placeTile('opal', SwitchDebug.game.player.x / 32 + 3, SwitchDebug.game.player.y / 32, 'follow');
        });
        const read = () => page.evaluate(() => ({
            open: document.getElementById('characterStatsModal').style.display === 'block',
            title: document.getElementById('statsModalTitle')?.textContent || '',
            html: document.getElementById('statsModalContent')?.textContent || '',
            char: SwitchDebug.game.gameState.currentCharacter
        }));
        await page.keyboard.press('e');
        await page.waitForTimeout(150);
        const before = await read();
        if (!before.open) { r.problems.push('the stats window did not open with E'); return; }
        await page.keyboard.press('Tab');
        await page.waitForTimeout(500);
        const after = await read();
        if (after.char === before.char) { r.problems.push('TAB did not switch the character'); return; }
        if (!after.open) r.problems.push('the stats window closed');
        if (after.title === before.title) r.problems.push(`the title still reads "${before.title}"`);
        const name = await page.evaluate((id) => SwitchDebug.game.gameState.getCurrentCharacter().name, after.char);
        if (!after.title.includes(name)) r.problems.push(`the title "${after.title}" does not name ${name}`);
        if (after.html === before.html) r.problems.push('the stats contents did not change');
        await page.keyboard.press('e');
    });

    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    await s.close();
    return out;
}
