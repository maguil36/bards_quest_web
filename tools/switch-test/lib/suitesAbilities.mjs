// suitesAbilities.mjs: the `abilities` suite: a teammate in 'follow' mode on the current floor lends their map ability
// (hasAbilityOf / lentBy in map/mapParty.js): Alexis's rubble smash, Isabela's gap fill, Austine's seal reading (only with
// the Ability Amulet), and Opal's boulder push. A waiting teammate, or one on another floor, lends
// nothing. Opal's teleport and Isabela's Alchemizer are NOT lent. The SPACE prompt label follows the same rule.
// Real SPACE / G key presses and real canvas clicks; SwitchDebug sets states up.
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

function installHelpers() {
    const g = SwitchDebug.game, gs = g.gameState, t = g.tileSize;
    const freeTile = (col, row) => {
        const x = col * t, y = row * t;
        return g.mapTiles[row]?.[col] === 0 && !g.mapInteractions.solidAt(x, y, t, t) &&
            !g.stairs.some((s) => s.x === x && s.y === y) && !(g.holes || []).some((h) => h.x === x && h.y === y) &&
            !g.npcs.some((n) => n.position && Math.abs(n.position.x - x) < t && Math.abs(n.position.y - y) < t) &&
            !g.agents.some((a) => !a.defeated && Math.abs(a.x - x) < t * 2 && Math.abs(a.y - y) < t * 2);
    };
    const list = (kind) => kind === 'gap' ? g.fillableChasms : g.obstacles.filter((o) => o.type === kind);
    const DONE = { rubble: (o) => o.broken, seal: (o) => o.broken, gap: (o) => o.filled };
    const RESET = { rubble: (o) => { o.broken = false; }, seal: (o) => { o.broken = false; }, gap: (o) => { o.filled = false; } };
    window.__ab = {
        freeTile,
        // Spots (world tiles) to stand on for the first usable object of `kind`: its neighbours.
        spots(kind) {
            for (const [i, o] of list(kind).entries()) {
                if (DONE[kind](o)) continue;
                const oc = Math.round(o.x / t), or = Math.round(o.y / t);
                const out = [];
                for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
                    const c = oc + dx, r = or + dy;
                    if (freeTile(c, r)) out.push([c, r]);
                }
                if (out.length) return { i, spots: out };
            }
            return null;
        },
        reset(kind, i) { RESET[kind](list(kind)[i]); },
        done: (kind, i) => !!DONE[kind](list(kind)[i]),
        label: () => g.mapInteractions.objectPrompt()?.label || null,
        otherFloorTile(not) {
            for (const f of g.rooms) {
                if (f === not) continue;
                for (let row = f.y; row < f.y + f.height; row++) for (let col = f.x; col < f.x + f.width; col++) if (freeTile(col, row)) return [col, row];
            }
            return [0, 0];
        },
        // Teammate `id` (an NPC) at world tile col,row, with party mode `mode`.
        place(id, col, row, mode) {
            gs.party = mode ? { [id]: mode } : {};
            gs.sanitizeParty();
            const n = g.npcs.find((x) => x.id === id);
            n.position = { x: col * t, y: row * t };
            n.walk = null;
            gs.characterPositions[id] = { ...n.position };
            return gs.partyMode(id);
        },
        floorOfPlayer: () => g.getFloorAt(g.player.x + 16, g.player.y + 16)?.id,
        pos: () => ({ x: g.player.x, y: g.player.y }),
    };
    return true;
}

export async function abilities(ctx, emit) {
    const s = await new Session(ctx.browser, ctx.base, ctx.outDir).open();
    await s.goto();
    ctx.sessions.push(s);
    const page = s.page;
    await page.bringToFront();
    const out = [];
    const t = makeRunner(out, emit);

    const setup = async (who, floor, tile, dir = 'down') => {
        await page.bringToFront();
        await page.evaluate(async ([id, fl, x, y, d]) => {
            const dbg = SwitchDebug, g = dbg.game;
            if (g.inCombat) await dbg.endBattle();
            if (g.showingDialogue) { g.gameOrchestrator.dialogueOrchestrator.endDialogue(); g.showDialogueUI(); }
            dbg.noEncounters(true);
            g.gameOrchestrator.mapOrchestrator.mapWalkers.isActive = () => false;
            g.gameState.party = {};
            for (const c of ['alexis', 'isabela', 'nicholas', 'austine', 'opal', id]) dbg.unlockCharacter(c);
            if (g.gameState.currentCharacter !== id) await dbg.switchTo(id);
            g.gameState.party = {};
            g.keys = {};
            g.dirOrder = [];
            await dbg.teleport(fl, x, y, { world: true });
            g.player.direction = d;
            g.player.step = null;
        }, [who, floor, tile[0], tile[1], dir]);
        await page.evaluate(installHelpers);
        await page.waitForFunction(() => SwitchDebug.mode() === 'map' && !SwitchDebug.game.transition, null, { timeout: 5000 });
    };
    const floorIdAt = (col, row) => page.evaluate(([c, r]) => SwitchDebug.game.getFloorAt(c * 32 + 16, r * 32 + 16)?.id, [col, row]);
    const press = async (key) => { await page.keyboard.press(key); await page.waitForTimeout(250); };

    // [kind, lender, label when lent, label when not, grist needed]
    const KINDS = [
        ['rubble', 'alexis', 'SPACE: Smash', 'SPACE: Inspect'],
        ['gap', 'isabela', 'SPACE: Fill gap', 'SPACE: Inspect gap'],
        ['seal', 'austine', 'SPACE: Read seal', 'SPACE: Solve seal'],
    ];

    for (const [kind, lender, lentLabel, plainLabel] of KINDS) {
        const who = lender === 'austine' ? 'chloe' : 'tyson'; // on the lender's team
        await t(`${lender} lends ${kind}: follow on this floor works; wait or another floor does not (and the SPACE label matches)`, async (r) => {
            await setup(who, 'base1', [40, 13]);
            const found = await page.evaluate((k) => __ab.spots(k), kind);
            if (!found) { r.problems.push(`no free ${kind} on the map`); return; }
            const amulet = kind === 'seal';
            const cases = [['follow', 'same', true], ['wait', 'same', false], ['follow', 'other', false]];
            for (const [mode, where, lent] of cases) {
                const label = `${lender} ${mode}/${where}`;
                const standing = found.spots[0];
                await setup(who, await floorIdAt(standing[0], standing[1]), standing, 'down');
                await page.evaluate(([k, i]) => __ab.reset(k, i), [kind, found.i]);
                if (amulet) await page.evaluate(() => SwitchDebug.toHand('austine', 'ability_amulet'));
                await page.evaluate(([k, i]) => { SwitchDebug.setGrist(1000, 'build', 'isabela'); __ab.reset(k, i); }, [kind, found.i]);
                const spot = where === 'same' ? standing : await page.evaluate(([c, rr]) => {
                    const g = SwitchDebug.game; return __ab.otherFloorTile(g.getFloorAt(c * 32 + 16, rr * 32 + 16));
                }, standing);
                const m = await page.evaluate(([id, c, rr, md]) => __ab.place(id, c, rr, md), [lender, spot[0], spot[1], mode]);
                if (m !== mode) { r.problems.push(`${label}: party mode is ${m}`); continue; }
                await page.waitForTimeout(200);
                const lab = await page.evaluate(() => __ab.label());
                const want = lent ? lentLabel : plainLabel;
                if (want === null) { if (lab === lentLabel) r.problems.push(`${label}: label "${lab}" shown though not lent`); }
                else if (lab !== want) r.problems.push(`${label}: label "${lab}", expected "${want}"`);
                if (kind === 'seal' && !lent) continue; // pressing SPACE would open the puzzle
                await press('Space');
                const done = await page.evaluate(([k, i]) => __ab.done(k, i), [kind, found.i]);
                if (done !== lent) r.problems.push(`${label}: ${kind} ${done ? 'was' : 'was not'} dealt with, expected ${lent ? 'yes' : 'no'}`);
                await page.evaluate(() => { const g = SwitchDebug.game; if (g.logicPuzzle?.active) g.logicPuzzle.active = false; });
            }
        });
    }

    await t('Austine lends seal reading only with the Ability Amulet', async (r) => {
        await setup('chloe', 'base1', [40, 13]);
        const found = await page.evaluate(() => __ab.spots('seal'));
        if (!found) { r.problems.push('no seal on the map'); return; }
        const [c, rr] = found.spots[0];
        const floor = await floorIdAt(c, rr);
        await setup('chloe', floor, [c, rr], 'down');
        await page.evaluate(() => {
            const gs = SwitchDebug.game.gameState;
            if (gs.hasInInventory('austine', 'ability_amulet')) gs.removeFromInventory('austine', 'ability_amulet');
            __ab.place('austine', SwitchDebug.game.player.x / 32, SwitchDebug.game.player.y / 32, 'follow');
        });
        await page.waitForTimeout(200);
        let lab = await page.evaluate(() => __ab.label());
        if (lab !== 'SPACE: Solve seal') r.problems.push(`no amulet: label "${lab}", expected "SPACE: Solve seal"`);
        await page.evaluate(() => SwitchDebug.toHand('austine', 'ability_amulet'));
        await page.waitForTimeout(200);
        lab = await page.evaluate(() => __ab.label());
        if (lab !== 'SPACE: Read seal') r.problems.push(`amulet: label "${lab}", expected "SPACE: Read seal"`);
    });

    await t('Opal lends the boulder push (follow, same floor) but not her teleport', async (r) => {
        await setup('alexis', 'base1', [40, 13]);
        await page.evaluate(() => { const g = SwitchDebug.game; __ab.place('opal', g.player.x / 32 + 1, g.player.y / 32, 'follow'); });
        await page.waitForTimeout(150);
        const offsets = [[3, 0], [-3, 0], [0, 3], [0, -3]];
        for (const [ox, oy] of offsets) {
            const click = await page.evaluate(([ox, oy]) => {
                const g = SwitchDebug.game, rect = g.canvas.getBoundingClientRect();
                const wx = g.player.x + ox * 32 + 16, wy = g.player.y + oy * 32 + 16;
                return { x: rect.left + (wx - g.camera.x) * rect.width / g.canvas.width, y: rect.top + (wy - g.camera.y) * rect.height / g.canvas.height, p: __ab.pos() };
            }, [ox, oy]);
            await page.mouse.click(click.x, click.y);
            await page.waitForTimeout(150);
            const p = await page.evaluate(() => __ab.pos());
            if (p.x !== click.p.x || p.y !== click.p.y) { r.problems.push(`Alexis teleported with Opal following (click ${ox},${oy})`); break; }
        }
        // Control: Opal herself teleports.
        await setup('opal', 'base1', [40, 13]);
        let moved = false;
        for (const [ox, oy] of offsets) {
            const click = await page.evaluate(([ox, oy]) => {
                const g = SwitchDebug.game, rect = g.canvas.getBoundingClientRect();
                const wx = g.player.x + ox * 32 + 16, wy = g.player.y + oy * 32 + 16;
                return { x: rect.left + (wx - g.camera.x) * rect.width / g.canvas.width, y: rect.top + (wy - g.camera.y) * rect.height / g.canvas.height, p: __ab.pos() };
            }, [ox, oy]);
            await page.mouse.click(click.x, click.y);
            await page.waitForTimeout(150);
            const p = await page.evaluate(() => __ab.pos());
            if (p.x !== click.p.x || p.y !== click.p.y) { moved = true; break; }
        }
        if (!moved) r.problems.push('control: Opal herself could not teleport');
    });

    await t('Isabela does not lend the Alchemizer (G): only when she is the player', async (r) => {
        await setup('tyson', 'base1', [40, 13]);
        await page.evaluate(() => { const g = SwitchDebug.game; __ab.place('isabela', g.player.x / 32 + 1, g.player.y / 32, 'follow'); });
        await page.waitForTimeout(150);
        await press('g');
        let open = await page.evaluate(() => SwitchDebug.game.alchemizerUI.isOpen());
        if (open) r.problems.push('the Alchemizer opened for Tyson with Isabela following');
        await setup('isabela', 'base1', [40, 13]);
        await press('g');
        open = await page.evaluate(() => SwitchDebug.game.alchemizerUI.isOpen());
        if (!open) r.problems.push('control: the Alchemizer did not open for Isabela');
        else { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
    });

    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    await s.close();
    return out;
}
