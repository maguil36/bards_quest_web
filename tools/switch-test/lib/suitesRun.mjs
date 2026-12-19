// suitesRun.mjs: the `run` suite: holding Ctrl or Shift while moving runs at 2x speed on the tile grid (map/mapGridMove.js
// isRunning / moveSpeed, followers in map/mapFollow.js). Real keyboard events (page.keyboard.down / up) drive the game;
// SwitchDebug and window.__ln (from suitesLine.mjs) only set states up and read them.
// Covers: the distance in a fixed time with Ctrl and with Shift (about 2x), always resting on a tile after release (random
// holds, run key toggled mid-walk), 3 followers keeping the line while running and being carried through a stair,
// preventDefault only for Ctrl+WASD/arrows on the map, blur clearing the held keys, and Shift/Ctrl held in a dialogue
// or a battle doing nothing.
import { Session } from './session.mjs';
import { installHelpers, makeRunner, collectorRecord, rng } from './suitesLine.mjs';

const ARROW = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const RUN_KEYS = { none: null, ctrl: 'Control', shift: 'Shift' };
const adj = (a, b) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row) === 1;
const TEAM = ['opal', 'isabela', 'tyson']; // follow the player (Alexis), join order

export async function run(ctx, emit) {
    const s = await new Session(ctx.browser, ctx.base, ctx.outDir).open();
    await s.goto();
    ctx.sessions.push(s);
    const page = s.page;
    await page.bringToFront(); // the game loop only runs in the front tab
    const out = [];
    const t = makeRunner(out, emit);

    const setup = async (who, floor, col, row, dir = 'right') => {
        await page.bringToFront();
        await page.evaluate(async ([id, fl, x, y, d]) => {
            const dbg = SwitchDebug, g = dbg.game;
            if (g.inCombat) await dbg.endBattle();
            if (g.showingDialogue) { g.gameOrchestrator.dialogueOrchestrator.endDialogue(); g.showDialogueUI(); }
            dbg.noEncounters(true);
            g.gameOrchestrator.mapOrchestrator.mapWalkers.isActive = () => false;
            g.gameState.party = {};
            g.gameState.petFollowing = false;
            g.gameState.petGivenToChloe = false;
            for (const c of ['alexis', 'isabela', 'opal', 'tyson', 'chloe', 'austine', 'nicholas']) dbg.unlockCharacter(c);
            if (g.gameState.currentCharacter !== id) await dbg.switchTo(id);
            g.gameState.party = {};
            g.keys = {};
            g.dirOrder = [];
            await dbg.teleport(fl, x, y, { world: true });
            g.player.direction = d;
            g.player.step = null;
            g.partyTrail = [];
        }, [who, floor, col, row, dir]);
        await page.evaluate(installHelpers);
        await page.waitForFunction(() => SwitchDebug.mode() === 'map' && !SwitchDebug.game.transition, null, { timeout: 5000 });
        await page.waitForTimeout(700); // the floor banner holds the player for a moment
    };
    const state = () => page.evaluate(() => __ln.state());
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const settle = async (maxMs = 9000) => {
        const t0 = Date.now();
        let prev = null;
        while (Date.now() - t0 < maxMs) {
            const st = await state();
            const still = !st.p.step && st.f.every((f) => !f.moving);
            if (still && prev && same(prev, [st.p.x, st.p.y, st.f.map((f) => [f.x, f.y])])) return st;
            prev = still ? [st.p.x, st.p.y, st.f.map((f) => [f.x, f.y])] : null;
            await page.waitForTimeout(220);
        }
        return state();
    };
    const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    const room = async () => {
        await setup('alexis', 'base1', 20, 10);
        const found = await page.evaluate(() => __ln.findRoom());
        if (!found) throw new Error('no open room found');
        return found;
    };
    const place = async (found, withTeam = false) => {
        const at = withTeam ? found.c - 1 : found.c - 3; // the room's open run starts 4 tiles left of found.c
        await setup('alexis', found.floor, at, found.r, 'right');
        if (withTeam) await page.evaluate(([ids, c, r]) => __ln.party(ids, ids.map((_, i) => [c - 1 - i, r])), [TEAM, at, found.r]);
    };
    const tileKey = (o) => `${o.col},${o.row}`;
    const lineProblems = (st, label) => {
        const probs = [];
        const seen = new Set([tileKey(st.p)]);
        let before = st.p;
        for (const f of st.f) {
            if (f.floor !== st.p.floor) probs.push(`${label}: ${f.id} is on ${f.floor}, the player on ${st.p.floor}`);
            if (seen.has(tileKey(f))) probs.push(`${label}: ${f.id} shares tile ${tileKey(f)}`);
            seen.add(tileKey(f));
            if (!adj(f, before)) probs.push(`${label}: ${f.id} at ${tileKey(f)} is not next to ${before.id || 'the player'} at ${tileKey(before)}`);
            before = f;
        }
        return probs;
    };
    const onTile = (p) => p.x % 32 === 0 && p.y % 32 === 0;

    // ---- a) speed ----
    for (const mod of ['ctrl', 'shift']) {
        await t(`holding ${mod} covers about twice the distance of walking in the same time`, async (r) => {
            const found = await room();
            const HOLD = 800;
            const covered = async (key) => {
                await place(found);
                await settle();
                const a = await state();
                if (key) await page.keyboard.down(key);
                await page.keyboard.down(ARROW.right);
                await page.waitForTimeout(HOLD);
                await page.keyboard.up(ARROW.right);
                if (key) await page.keyboard.up(key);
                const b = await settle();
                return dist(a.p, b.p);
            };
            const walked = await covered(null);
            const ran = await covered(RUN_KEYS[mod]);
            r.note = `walk ${walked / 32} tiles, ${mod} ${ran / 32}`;
            if (walked < 64) r.problems.push(`walked only ${walked}px in ${HOLD}ms`);
            const ratio = ran / walked;
            if (ratio < 1.5 || ratio > 2.5) r.problems.push(`${mod} ratio ${ratio.toFixed(2)} (walk ${walked}px, run ${ran}px), expected about 2`);
        });
    }

    // ---- b) always rests on a tile ----
    await t('after release the player always rests on a tile (random holds, with and without Ctrl or Shift, toggled mid-walk)', async (r) => {
        const rand = rng(4242);
        const found = await room();
        await place(found);
        const dirs = ['up', 'down', 'left', 'right'];
        const mods = ['none', 'ctrl', 'shift'];
        for (let i = 0; i < 40; i++) {
            const dir = dirs[Math.floor(rand() * 4)];
            const mod = mods[Math.floor(rand() * 3)];
            const toggle = rand() < 0.5 ? mods[Math.floor(rand() * 3)] : null;
            const ms = 40 + Math.floor(rand() * 500);
            if (RUN_KEYS[mod]) await page.keyboard.down(RUN_KEYS[mod]);
            await page.keyboard.down(ARROW[dir]);
            await page.waitForTimeout(ms / 2);
            let cur = mod;
            if (toggle && toggle !== mod) {
                if (RUN_KEYS[cur]) await page.keyboard.up(RUN_KEYS[cur]);
                if (RUN_KEYS[toggle]) await page.keyboard.down(RUN_KEYS[toggle]);
                cur = toggle;
            }
            await page.waitForTimeout(ms / 2);
            await page.keyboard.up(ARROW[dir]);
            if (RUN_KEYS[cur]) await page.keyboard.up(RUN_KEYS[cur]);
            const st = await settle(4000);
            if (st.p.step || !onTile(st.p)) {
                r.problems.push(`round ${i} (${dir}, ${mod}${toggle ? '->' + toggle : ''}, ${ms}ms): rests at ${st.p.x},${st.p.y} step=${st.p.step}`);
                break;
            }
            // Walk back toward the middle when against a wall so the next holds still move.
            if (i % 8 === 7) await place(found);
        }
    });

    // ---- c) followers ----
    for (const mod of ['ctrl', 'shift']) {
        await t(`3 followers keep up while running with ${mod}: in line on distinct tiles after a 9-tile run and an L`, async (r) => {
            const found = await room();
            await place(found, true);
            await settle();
            const key = RUN_KEYS[mod];
            await page.keyboard.down(key);
            for (const [dir, n] of [['right', 9], ['down', 4]]) {
                const p0 = (await state()).p;
                await page.keyboard.down(ARROW[dir]);
                const t0 = Date.now();
                for (;;) {
                    const p = (await state()).p;
                    if (Math.abs(p.x - p0.x) + Math.abs(p.y - p0.y) >= (n - 1) * 32 + 12 || Date.now() - t0 > 6000) break;
                    await page.waitForTimeout(8);
                }
                await page.keyboard.up(ARROW[dir]);
            }
            await page.keyboard.up(key);
            const st = await settle();
            if (st.f.length !== 3) r.problems.push(`${st.f.length} followers`);
            r.problems.push(...lineProblems(st, `after running with ${mod}`));
        });
    }

    await t('running into a stair carries all 3 followers', async (r) => {
        await setup('alexis', 'base1', 20, 10);
        const list = await page.evaluate(() => __ln.findStair());
        if (!list.length) { r.problems.push('no stair with a straight free approach found'); return; }
        let tested = 0;
        for (const st of list.slice(0, 2)) {
            const dir = st.dx > 0 ? 'right' : st.dx < 0 ? 'left' : st.dy > 0 ? 'down' : 'up';
            await setup('alexis', st.floor, st.c, st.r, dir);
            await page.evaluate(([ids, st]) => __ln.party(ids, ids.map((_, i) => [st.c - st.dx * (1 + i), st.r - st.dy * (1 + i)])), [TEAM, st]);
            await settle();
            await page.keyboard.down('Control');
            await page.keyboard.down(ARROW[dir]);
            const changed = await page.waitForFunction((f) => SwitchDebug.game.currentFloor?.id !== f, st.floor, { timeout: 7000 }).then(() => true, () => false);
            await page.keyboard.up(ARROW[dir]);
            await page.keyboard.up('Control');
            if (!changed) { r.problems.push(`stair to ${st.to}: the player did not change floor`); continue; }
            await page.waitForFunction(() => !SwitchDebug.game.transition && SwitchDebug.mode() === 'map', null, { timeout: 5000 });
            const after = await settle();
            tested++;
            if (after.f.length !== 3) r.problems.push(`stair to ${st.to}: ${after.f.length} followers on the new floor`);
            for (const f of after.f) if (f.floor !== after.p.floor) r.problems.push(`stair to ${st.to}: ${f.id} left behind on ${f.floor}`);
            const seen = new Set([tileKey(after.p)]);
            for (const f of after.f) { if (seen.has(tileKey(f))) r.problems.push(`stair to ${st.to}: ${f.id} shares tile ${tileKey(f)}`); seen.add(tileKey(f)); }
        }
        if (!tested) r.problems.push('no stair was taken');
    });

    // ---- d) preventDefault ----
    await t('Ctrl+W/A/S/D and Ctrl+arrows are defaultPrevented on the map; plain S, Ctrl alone, Ctrl+X and Ctrl+Shift+S are not', async (r) => {
        await setup('alexis', 'base1', 20, 10);
        const fire = (code, mods) => page.evaluate(([code, mods]) => {
            const e = new KeyboardEvent('keydown', { code, key: code.replace('Key', '').toLowerCase(), ctrlKey: !!mods.ctrl, shiftKey: !!mods.shift, bubbles: true, cancelable: true });
            document.dispatchEvent(e);
            document.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
            SwitchDebug.game.keys = {}; SwitchDebug.game.dirOrder = [];
            return e.defaultPrevented;
        }, [code, mods]);
        for (const code of ['KeyS', 'KeyD', 'KeyA', 'KeyW', 'ArrowUp', 'ArrowLeft']) {
            if (!(await fire(code, { ctrl: true }))) r.problems.push(`Ctrl+${code} not defaultPrevented`);
        }
        if (await fire('KeyS', {})) r.problems.push('plain S was defaultPrevented');
        if (await fire('ControlLeft', { ctrl: true })) r.problems.push('Ctrl alone was defaultPrevented');
        if (await fire('KeyX', { ctrl: true })) r.problems.push('Ctrl+X was defaultPrevented');
        // Not Ctrl+Q: the existing Q handler (gameInput.js, quest log) preventDefaults any Q, with or without Ctrl.
        if (await fire('KeyS', { ctrl: true, shift: true })) r.problems.push('Ctrl+Shift+S was defaultPrevented');
        if (await fire('KeyS', { shift: true })) r.problems.push('Shift+S was defaultPrevented');
    });

    // ---- e) blur ----
    await t('a window blur clears the held keys: the player finishes the step and stops', async (r) => {
        const found = await room();
        await place(found);
        await settle();
        await page.keyboard.down('Control');
        await page.keyboard.down(ARROW.right);
        await page.waitForTimeout(300);
        const moving = await state();
        await page.evaluate(() => window.dispatchEvent(new Event('blur')));
        const keys = await page.evaluate(() => Object.values(SwitchDebug.game.keys).filter(Boolean).length + SwitchDebug.game.dirOrder.length);
        if (keys) r.problems.push(`${keys} keys still held after blur`);
        const st = await settle(3000);
        const later = await (async () => { await page.waitForTimeout(500); return state(); })();
        if (st.p.step || !onTile(st.p)) r.problems.push(`not resting on a tile after blur: ${st.p.x},${st.p.y}`);
        if (later.p.x !== st.p.x || later.p.y !== st.p.y) r.problems.push('the player kept walking after blur');
        if (moving.p.x === found.c * 32 - 96) r.problems.push('the player had not moved before blur');
        await page.keyboard.up(ARROW.right);
        await page.keyboard.up('Control');
    });

    // ---- f) dialogue and battle ----
    await t('Shift or Ctrl held in a dialogue: the player does not move and the menu still works', async (r) => {
        const found = await room();
        await place(found);
        await settle();
        const before = await state();
        await page.evaluate(async () => {
            SwitchDebug.game.gameOrchestrator.showInteractionMenu('opal');
            await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        });
        const menu = () => page.evaluate(() => ({ showing: SwitchDebug.game.dialogueManager.showingMenu, sel: SwitchDebug.game.dialogueManager.selectedMenuOption }));
        const m0 = await menu();
        if (!m0.showing) { r.problems.push('the menu did not open'); return; }
        for (const key of ['Shift', 'Control']) {
            await page.keyboard.down(key);
            await page.keyboard.down(ARROW.right);
            await page.waitForTimeout(400);
            await page.keyboard.up(ARROW.right);
            const a = await menu();
            await page.keyboard.press('KeyS');
            await page.keyboard.up(key);
            const b = await menu();
            if (!a.showing || !b.showing) r.problems.push(`${key}: the menu closed`);
            await page.keyboard.down(key);
            await page.keyboard.press('ArrowDown');
            await page.keyboard.up(key);
            const c = await menu();
            if (c.sel === b.sel && b.sel === a.sel) r.problems.push(`${key}: the menu selection never changed`);
        }
        const mid = await state();
        if (mid.p.x !== before.p.x || mid.p.y !== before.p.y) r.problems.push('the player moved while the menu was open');
        // A dialogue line (not a menu): Shift + direction does not walk.
        await page.evaluate(() => { SwitchDebug.game.gameOrchestrator.dialogueOrchestrator.endDialogue?.(); SwitchDebug.game.showDialogueUI?.(); });
        await page.evaluate(() => { const g = SwitchDebug.game; if (g.showingDialogue) { g.gameOrchestrator.dialogueOrchestrator.endDialogue(); g.showDialogueUI(); } });
        await page.waitForTimeout(300);
        await page.keyboard.down('Shift');
        await page.keyboard.down(ARROW.right);
        await page.waitForTimeout(300);
        await page.keyboard.up(ARROW.right);
        await page.keyboard.up('Shift');
        const done = await settle();
        if (done.p.x === before.p.x && done.p.y === before.p.y) r.note = 'the player did not walk after the dialogue closed (menu left over?)';
        const running = await page.evaluate(() => SwitchDebug.game.player.running);
        if (running) r.problems.push('player.running is still set after the keys were released');
    });

    await t('Shift and Ctrl held in a battle: nothing moves, the battle goes on, running stays off', async (r) => {
        const found = await room();
        await place(found);
        await settle();
        const before = await state();
        await page.evaluate(() => SwitchDebug.battle({}));
        for (const key of ['Shift', 'Control']) {
            await page.keyboard.down(key);
            await page.keyboard.down(ARROW.right);
            await page.waitForTimeout(250);
            const during = await page.evaluate(() => ({ inCombat: SwitchDebug.game.inCombat, running: SwitchDebug.game.player.running, x: SwitchDebug.game.player.x, y: SwitchDebug.game.player.y }));
            await page.keyboard.up(ARROW.right);
            await page.keyboard.up(key);
            if (!during.inCombat) r.problems.push(`${key}: the battle ended`);
            if (during.running) r.problems.push(`${key}: player.running set in combat`);
            if (during.x !== before.p.x || during.y !== before.p.y) r.problems.push(`${key}: the player moved in combat`);
        }
        await page.evaluate(() => SwitchDebug.endBattle());
        await page.waitForFunction(() => SwitchDebug.mode() === 'map', null, { timeout: 4000 });
        const after = await settle();
        if (after.p.step || !onTile(after.p)) r.problems.push('off the grid after the battle');
    });

    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    await s.close();
    return out;
}
