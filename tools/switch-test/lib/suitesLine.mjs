// suitesLine.mjs: the `line` suite: the party walks in a line behind the player (map/mapLine.js). Real keyboard events
// (page.keyboard.down / up / press) drive the game; SwitchDebug and window.__ln only set states up and read them.
// Covers: 3 followers on distinct tiles in a straight line and an L, no shared tile during a long random walk, talking to
// each of the 3 (open room and a one-tile dead-end corridor) in a few key presses, walking out of a dead end, stairs,
// a TAB switch, save then load, a waiting member who is not in the line, and the pet (in the line, or Chloe's).
import path from 'node:path';
import { Session } from './session.mjs';

export function makeRunner(out, onTest) {
    return async (name, fn) => {
        if (process.env.LINE_ONLY && !new RegExp(process.env.LINE_ONLY).test(name)) return { ok: true, problems: [] };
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

export function collectorRecord(s) {
    const problems = [
        ...s.pageErrors.map((e) => `page error: ${e}`),
        ...s.csp.map((e) => `CSP: ${e}`),
        ...s.consoleErrors.map((e) => `console error: ${e}`)
    ];
    const uniq = [...new Set(problems)];
    return uniq.length ? { name: 'page-errors', ok: false, ms: 0, problems: uniq.slice(0, 12) } : null;
}

// Page helpers on window.__ln.
export async function installHelpers() {
    const g = SwitchDebug.game, gs = g.gameState, t = g.tileSize;
    const ml = await import('/games/switch/map/mapLine.js');
    const FLOOR = 0;
    const tileOf = (x, y) => ({ col: Math.round(x / t), row: Math.round(y / t) });
    const nonParty = (n) => !['opal', 'isabela', 'tyson', 'alexis', 'pet'].includes(n.id);
    // A tile nothing stands on or blocks (ignoring the party and the pet, who are moved in afterwards).
    const freeTile = (col, row) => {
        const x = col * t, y = row * t;
        return g.mapTiles[row]?.[col] === FLOOR && !g.mapInteractions.solidAt(x, y, t, t) &&
            !g.stairs.some((s) => s.x === x && s.y === y) && !(g.holes || []).some((h) => h.x === x && h.y === y) &&
            !g.npcs.some((n) => n.position && nonParty(n) && Math.abs(n.position.x - x) < t && Math.abs(n.position.y - y) < t) &&
            !g.agents.some((a) => !a.defeated && Math.abs(a.x - x) < t * 2 && Math.abs(a.y - y) < t * 2);
    };
    const allFree = (cells) => cells.every(([c, r]) => freeTile(c, r));
    window.__ln = {
        freeTile,
        // Followers in line order with their tiles.
        state() {
            const p = tileOf(g.player.x, g.player.y);
            return {
                p: { ...p, dir: g.player.direction, step: !!g.player.step, floor: g.currentFloor?.id, x: g.player.x, y: g.player.y },
                f: ml.followerList(g).map((n) => ({ id: n.id, ...tileOf(n.position.x, n.position.y), x: n.position.x, y: n.position.y, moving: !!n.walk?.stepTo, floor: g.getFloorAt(n.position.x + 16, n.position.y + 16)?.id })),
            };
        },
        // An open straight run (row r, c-4..c+8) with a free column down from its right end (c+8, r..r+5).
        findRoom() {
            for (const f of g.rooms) {
                for (let r = f.y + 1; r < f.y + f.height - 6; r++) {
                    for (let c = f.x + 5; c < f.x + f.width - 10; c++) {
                        const cells = [];
                        for (let k = -4; k <= 8; k++) cells.push([c + k, r]);
                        for (let k = 1; k <= 5; k++) cells.push([c + 8, r + k]);
                        if (allFree(cells)) return { floor: f.id, c, r };
                    }
                }
            }
            return null;
        },
        // One-tile-wide dead ends: the dead-end tile (c,r), the direction out of it (dx,dy) and the length (>= 8).
        findDeadEnds() {
            const out = [];
            const fl = (c, r) => g.mapTiles[r]?.[c] === FLOOR;
            for (const f of g.rooms) {
                for (let r = f.y; r < f.y + f.height; r++) {
                    for (let c = f.x; c < f.x + f.width; c++) {
                        if (!fl(c, r)) continue;
                        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => fl(c + dx, r + dy));
                        if (nb.length !== 1) continue;
                        const [dx, dy] = nb[0];
                        let len = 0;
                        for (let k = 0; k < 14; k++) {
                            const cc = c + dx * k, rr = r + dy * k;
                            if (!freeTile(cc, rr)) break;
                            if (k > 0 && (fl(cc + dy, rr + dx) || fl(cc - dy, rr - dx))) break;
                            len++;
                        }
                        if (len >= 8) out.push({ floor: f.id, c, r, dx, dy, len });
                    }
                }
            }
            return out;
        },
        // A stair with 7 free tiles in line before it (walk toward it): { floor, c, r (the tile 4 before), dx, dy, to }.
        findStair() {
            const out = [];
            for (const s of g.stairs) {
                const sc = Math.round(s.x / t), sr = Math.round(s.y / t);
                const dx = Math.sign(s.x - s.arrive.x), dy = Math.sign(s.y - s.arrive.y);
                if (!dx && !dy) continue;
                const cells = [];
                for (let k = 1; k <= 8; k++) cells.push([sc - dx * k, sr - dy * k]);
                if (!allFree(cells)) continue;
                if (s.needs?.length || !['base1', 'base2'].includes(s.to)) continue; // spire stairs are barred by the sentries
                out.push({ floor: s.floor, c: sc - dx * 4, r: sr - dy * 4, dx, dy, to: s.to });
            }
            return out;
        },
        // The party, in join order, as 'follow' members standing on the given world tiles (the first `n` of `tiles`).
        party(ids, tiles, modes = {}) {
            gs.party = {};
            ids.forEach((id) => { gs.party[id] = modes[id] || 'follow'; });
            gs.sanitizeParty();
            ids.forEach((id, i) => {
                const n = g.npcs.find((x) => x.id === id);
                if (!n || !tiles[i]) return;
                n.position = { x: tiles[i][0] * t, y: tiles[i][1] * t };
                n.walk = null;
                gs.characterPositions[id] = { ...n.position };
            });
            g.partyTrail = [];
            return gs.partyIds().join(',');
        },
        pet(col, row, on) {
            const pet = g.npcs.find((n) => n.id === 'pet');
            gs.petGivenToChloe = false;
            gs.petFollowing = !!on;
            pet.position = { x: col * t, y: row * t };
            pet.walk = null;
            gs.characterPositions.pet = { ...pet.position };
        },
        npc(id) { const n = g.npcs.find((x) => x.id === id); return n ? { ...tileOf(n.position.x, n.position.y), x: n.position.x, y: n.position.y } : null; },
        // What SPACE would do right now: who is in front, the prompt, whether a dialogue is open and with whom.
        talkInfo() {
            const mi = g.mapInteractions;
            const cx = g.player.x + g.player.width / 2, cy = g.player.y + g.player.height / 2;
            return {
                front: mi.npcInFront()?.id || null,
                prompt: mi.npcPrompt(cx, cy)?.label || null,
                open: !!(g.showingDialogue || g.dialogueManager?.isActive),
                who: g.dialogueManager?.currentNPC?.id || null,
            };
        },
        closeDialogue() {
            if (g.showingDialogue || g.dialogueManager?.isActive) { g.gameOrchestrator.dialogueOrchestrator.endDialogue(); g.showDialogueUI(); }
        },
        save() { gs.save(); },
    };
    return true;
}

// A small seeded generator so the random walk is repeatable.
export function rng(seed) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }

const ARROW = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const VEC = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const adj = (a, b) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row) === 1;
const TEAM = ['opal', 'isabela', 'tyson']; // follow the player (Alexis), join order

export async function line(ctx, emit) {
    const s = await new Session(ctx.browser, ctx.base, ctx.outDir).open();
    await s.goto();
    ctx.sessions.push(s);
    const page = s.page;
    await page.bringToFront(); // the game loop only runs in the front tab
    const out = [];
    const t = makeRunner(out, emit);
    const shot = async (name) => {
        if (ctx.args?.shots) await page.screenshot({ path: path.join(ctx.outDir, `line-${name}.png`) });
    };

    // `who` plays at world tile (col,row), no fights, no walkers, no party, nothing open.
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
    };
    const state = () => page.evaluate(() => __ln.state());
    const key = (k, ms) => page.keyboard.down(k).then(() => page.waitForTimeout(ms)).then(() => page.keyboard.up(k));
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    // Wait until the player and every follower stand still.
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
    // Hold a direction for exactly `n` tiles (released while the n-th step is under way), then settle.
    const walk = async (dir, n) => {
        const p0 = await state();
        await page.keyboard.down(ARROW[dir]);
        const t0 = Date.now();
        let lastD = -1, lastChange = Date.now();
        for (;;) {
            const p = (await state()).p;
            const d = Math.abs(p.x - p0.p.x) + Math.abs(p.y - p0.p.y);
            if (d >= (n - 1) * 32 + 6) break;
            if (d !== lastD) { lastD = d; lastChange = Date.now(); }
            if (Date.now() - lastChange > 600 || Date.now() - t0 > 8000) break; // blocked
            await page.waitForTimeout(6);
        }
        await page.keyboard.up(ARROW[dir]);
        return settle();
    };
    const tileKey = (o) => `${o.col},${o.row}`;
    // Problems with a settled line: distinct tiles, none on the player, same floor, (chain) each next to the one before.
    const lineProblems = (st, label, chain = true) => {
        const probs = [];
        const seen = new Set([tileKey(st.p)]);
        let before = st.p;
        for (const f of st.f) {
            if (f.floor !== st.p.floor) probs.push(`${label}: ${f.id} is on ${f.floor}, the player on ${st.p.floor}`);
            if (seen.has(tileKey(f))) probs.push(`${label}: ${f.id} shares tile ${tileKey(f)} (player ${tileKey(st.p)}, line ${st.f.map((x) => `${x.id}@${tileKey(x)}`).join(' ')})`);
            seen.add(tileKey(f));
            if (chain && !adj(f, before)) probs.push(`${label}: ${f.id} at ${tileKey(f)} is not next to ${before.id || 'the player'} at ${tileKey(before)}`);
            before = f;
        }
        return probs;
    };
    const room = async () => {
        await setup('alexis', 'base1', 20, 10);
        const found = await page.evaluate(() => __ln.findRoom());
        if (!found) throw new Error('no open room found');
        return found;
    };
    // Alexis stands at the room's start, the team behind her, then she walks to form the line.
    const startRoom = async (found, dir = 'right') => {
        await setup('alexis', found.floor, found.c, found.r, dir);
        const ids = await page.evaluate(([ids, c, r]) => __ln.party(ids, ids.map((_, i) => [c - 1 - i, r])), [TEAM, found.c, found.r]);
        if (ids !== TEAM.join(',')) throw new Error(`party is ${ids}`);
        await page.waitForTimeout(700); // the floor banner holds the player for a moment
        return found;
    };

    await t('3 followers walk a straight line and an L: distinct tiles, one tile apart, nobody on the player', async (r) => {
        const found = await startRoom(await room());
        let st = await settle();
        r.problems.push(...lineProblems(st, 'standing', false));
        st = await walk('right', 8);
        r.problems.push(...lineProblems(st, 'after 8 tiles right'));
        if (st.f.length !== 3) r.problems.push(`${st.f.length} followers in the line`);
        await shot('room');
        st = await walk('down', 5);
        r.problems.push(...lineProblems(st, 'after turning down (L)'));
        // Back and forth: always distinct and next to nobody else's tile.
        st = await walk('up', 3);
        r.problems.push(...lineProblems(st, 'after walking back up', false));
        st = await walk('down', 2);
        r.problems.push(...lineProblems(st, 'after turning again', false));
    });

    await t('no two followers share a tile at any settled moment of a long random walk', async (r) => {
        const rand = rng(777);
        await startRoom(await room());
        await walk('right', 4);
        const dirs = ['up', 'down', 'left', 'right'];
        let moving = 0;
        for (let i = 0; i < 45; i++) {
            const dir = dirs[Math.floor(rand() * 4)];
            const ms = 80 + Math.floor(rand() * 520);
            await page.keyboard.down(ARROW[dir]);
            const t0 = Date.now();
            let prevShare = null;
            while (Date.now() - t0 < ms) {
                const st = await state();
                // Mid-walk: two followers both at rest on one tile in two samples in a row is a pile-up.
                const rest = st.f.filter((f) => !f.moving);
                const dup = rest.find((a, ai) => rest.some((b, bi) => bi > ai && a.col === b.col && a.row === b.row));
                if (dup && prevShare === tileKey(dup)) { moving++; r.problems.push(`step ${i} ${dir}: two followers rest on ${tileKey(dup)} while walking`); prevShare = null; } else prevShare = dup ? tileKey(dup) : null;
                await page.waitForTimeout(40);
            }
            await page.keyboard.up(ARROW[dir]);
            const st = await settle();
            const probs = lineProblems(st, `step ${i} (${dir} ${ms}ms)`, false);
            if (probs.length) { r.problems.push(...probs); break; }
            if (moving > 3 || r.problems.length > 4) break;
        }
    });

    // The key presses it takes to open `target`'s dialogue: turn toward a neighbour, step into members (swap), SPACE.
    const talkTo = async (target, maxPresses = 8) => {
        let presses = 0;
        for (let i = 0; i < 10; i++) {
            const st = await settle();
            const info = await page.evaluate(() => __ln.talkInfo());
            if (info.front === target) {
                presses++;
                await page.keyboard.press('Space');
                const ok = await page.waitForFunction(() => SwitchDebug.game.showingDialogue || SwitchDebug.game.dialogueManager?.isActive, null, { timeout: 2000 }).then(() => true, () => false);
                if (!ok) return { presses, problem: `SPACE facing ${target} opened nothing` };
                const who = (await page.evaluate(() => __ln.talkInfo())).who;
                await page.evaluate(() => __ln.closeDialogue());
                await page.waitForFunction(() => SwitchDebug.mode() === 'map', null, { timeout: 3000 }).catch(() => {});
                if (who !== target) return { presses, problem: `SPACE opened ${who}'s dialogue, wanted ${target}` };
                return { presses: presses <= maxPresses ? presses : presses, ok: true };
            }
            // The target if it is next to the player, else the deepest member next to them (stepping into them swaps, which
            // brings the next one in line to the front).
            const near = st.f.filter((f) => adj(f, st.p));
            const next = near.find((f) => f.id === target) || near[near.length - 1];
            if (!next) return { presses, problem: `no follower next to the player (player ${tileKey(st.p)}, line ${st.f.map((x) => `${x.id}@${tileKey(x)}`).join(' ')})` };
            const dir = Object.keys(VEC).find((d) => st.p.col + VEC[d][0] === next.col && st.p.row + VEC[d][1] === next.row);
            presses++;
            if (dir === st.p.dir) await key(ARROW[dir], 40); // facing it: one step into them (a swap)
            else await key(ARROW[dir], 30);                   // a tap only turns
            if (presses > maxPresses) return { presses, problem: `more than ${maxPresses} key presses` };
        }
        return { presses, problem: 'gave up' };
    };

    await t('talking: each of the 3 followers can be talked to in a few key presses (open room)', async (r) => {
        const found = await room();
        for (const target of TEAM) {
            await startRoom(found);
            await walk('right', 7);
            const res = await talkTo(target);
            if (!res.ok) r.problems.push(`${target}: ${res.problem}`);
            else if (res.presses > 8) r.problems.push(`${target}: ${res.presses} key presses`);
            else r.note = `${(r.note || '')}${target}:${res.presses} `;
        }
    });

    await t('SPACE: Talk shows over a faced follower and only that one', async (r) => {
        const found = await startRoom(await room());
        await walk('right', 7);
        let st = await settle();
        let info = await page.evaluate(() => __ln.talkInfo());
        if (info.prompt) r.problems.push(`prompt "${info.prompt}" while facing away from the line`);
        const first = st.f[0];
        const dir = Object.keys(VEC).find((d) => st.p.col + VEC[d][0] === first.col && st.p.row + VEC[d][1] === first.row);
        await key(ARROW[dir], 30); // turn toward the first follower
        await page.waitForTimeout(300);
        info = await page.evaluate(() => __ln.talkInfo());
        if (info.front !== first.id) r.problems.push(`front is ${info.front}, expected ${first.id}`);
        if (info.prompt !== 'SPACE: Talk') r.problems.push(`prompt is ${info.prompt}`);
        await shot('talk-prompt');
    });

    // A 1-tile-wide dead end with the team in the corridor behind the player; the player walks to the end.
    const startCorridor = async (dead) => {
        const at = (k) => [dead.c + dead.dx * k, dead.r + dead.dy * k];
        const p = at(3);
        await setup('alexis', dead.floor, p[0], p[1], dead.dx === 0 ? (dead.dy > 0 ? 'up' : 'down') : (dead.dx > 0 ? 'left' : 'right'));
        const ids = await page.evaluate(([ids, tiles]) => __ln.party(ids, tiles), [TEAM, [at(4), at(5), at(6)]]);
        if (ids !== TEAM.join(',')) throw new Error(`party is ${ids}`);
        await page.waitForTimeout(700);
        const toward = dead.dx === 0 ? (dead.dy > 0 ? 'up' : 'down') : (dead.dx > 0 ? 'left' : 'right');
        await key(ARROW[toward], 900); // into the dead end (held until blocked)
        return { toward, away: dead.dx === 0 ? (dead.dy > 0 ? 'down' : 'up') : (dead.dx > 0 ? 'right' : 'left'), at };
    };
    const deadEnd = async () => {
        await setup('alexis', 'base1', 20, 10);
        const list = await page.evaluate(() => __ln.findDeadEnds());
        if (!list.length) throw new Error('no one-tile dead-end corridor found');
        return list[0];
    };

    await t('talking: each of the 3 followers can be talked to in a 1-tile dead-end corridor', async (r) => {
        const dead = await deadEnd();
        for (const target of TEAM) {
            const c = await startCorridor(dead);
            let st = await settle();
            if (st.p.col !== dead.c || st.p.row !== dead.r) r.problems.push(`${target}: the player is at ${tileKey(st.p)}, not the dead end ${dead.c},${dead.r}`);
            r.problems.push(...lineProblems(st, `${target}: in the dead end`));
            if (target === TEAM[0]) await shot('corridor');
            const res = await talkTo(target);
            if (!res.ok) r.problems.push(`${target}: ${res.problem}`);
            else r.note = `${(r.note || '')}${target}:${res.presses} `;
            if (!c) break;
        }
    });

    await t('a dead end with 3 followers behind: the player always walks back out', async (r) => {
        const dead = await deadEnd();
        for (const round of [1, 2]) {
            const c = await startCorridor(dead);
            await settle();
            // Out again: hold the way back for the length of the corridor.
            const start = (await state()).p;
            await walk(c.away, 5);
            const p = (await state()).p;
            const moved = Math.abs(p.col - start.col) + Math.abs(p.row - start.row);
            if (moved < 4) r.problems.push(`round ${round}: walked only ${moved} of 5 tiles out of the dead end`);
            const st = await settle();
            r.problems.push(...lineProblems(st, `round ${round}: back in the corridor`, false));
            // And in again, then out by single taps.
            await key(ARROW[c.toward], 900);
            await settle();
            for (let i = 0; i < 3; i++) { await key(ARROW[c.away], 40); await settle(); }
            const q = (await state()).p;
            if (Math.abs(q.col - dead.c) + Math.abs(q.row - dead.r) < 3) r.problems.push(`round ${round}: three taps out moved ${Math.abs(q.col - dead.c) + Math.abs(q.row - dead.r)} tiles`);
        }
    });

    await t('stairs: carried followers land on distinct tiles near the landing', async (r) => {
        await setup('alexis', 'base1', 20, 10);
        const list = await page.evaluate(() => __ln.findStair());
        if (!list.length) { r.problems.push('no stair with a straight free approach found'); return; }
        let tested = 0;
        for (const st of list.slice(0, 2)) {
            await setup('alexis', st.floor, st.c, st.r, st.dx > 0 ? 'right' : st.dx < 0 ? 'left' : st.dy > 0 ? 'down' : 'up');
            await page.evaluate(([ids, st]) => {
                const tiles = ids.map((_, i) => [st.c - st.dx * (1 + i), st.r - st.dy * (1 + i)]);
                return __ln.party(ids, tiles);
            }, [TEAM, st]);
            const dir = st.dx > 0 ? 'right' : st.dx < 0 ? 'left' : st.dy > 0 ? 'down' : 'up';
            await settle();
            await page.keyboard.down(ARROW[dir]);
            const changed = await page.waitForFunction((f) => SwitchDebug.game.currentFloor?.id !== f, st.floor, { timeout: 7000 }).then(() => true, () => false);
            await page.keyboard.up(ARROW[dir]);
            if (!changed) { r.problems.push(`stair to ${st.to}: the player did not change floor`); continue; }
            await page.waitForFunction(() => !SwitchDebug.game.transition && SwitchDebug.mode() === 'map', null, { timeout: 5000 });
            const after = await settle();
            tested++;
            if (after.f.length !== 3) r.problems.push(`stair to ${st.to}: ${after.f.length} followers on the new floor`);
            r.problems.push(...lineProblems(after, `stair to ${st.to}`, false));
            for (const f of after.f) {
                const d = Math.abs(f.col - after.p.col) + Math.abs(f.row - after.p.row);
                if (d > 6) r.problems.push(`stair to ${st.to}: ${f.id} is ${d} tiles from the landing`);
            }
            // Right after the warp (before they walk) they were on distinct tiles too: checked by the settled state above,
            // and again after a few steps.
            const more = await walk(dir === 'up' ? 'down' : dir === 'down' ? 'up' : dir === 'left' ? 'right' : 'left', 3);
            r.problems.push(...lineProblems(more, `stair to ${st.to}, 3 steps on`, false));
        }
        if (!tested) r.problems.push('no stair was taken');
    });

    await t('TAB switch and save then load: followers re-form on distinct tiles', async (r) => {
        const found = await startRoom(await room());
        await walk('right', 6);
        // TAB: control goes to the next party member; the old player waits where she stands.
        await page.keyboard.press('Tab');
        await page.waitForFunction(() => SwitchDebug.mode() === 'map' && !SwitchDebug.game.transition, null, { timeout: 5000 });
        let st = await settle();
        const gs = await page.evaluate(() => ({ cur: SwitchDebug.game.gameState.currentCharacter, party: { ...SwitchDebug.game.gameState.party } }));
        if (gs.cur === 'alexis') r.problems.push('TAB did not switch character');
        if (st.f.length !== 2) r.problems.push(`after TAB: ${st.f.length} followers, expected 2 (the old player waits): ${JSON.stringify(gs.party)}`);
        r.problems.push(...lineProblems(st, 'after TAB', false));
        const waiter = await page.evaluate(() => { const g = SwitchDebug.game; return g.gameState.partyIds().filter((id) => g.gameState.partyMode(id) === 'wait'); });
        for (const f of st.f) if (waiter.includes(f.id)) r.problems.push(`${f.id} waits but is in the line`);
        // Walk a little, then save and load.
        st = await walk('left', 3);
        r.problems.push(...lineProblems(st, 'after TAB and walking', false));
        await page.evaluate(() => __ln.save());
        await s.reload();
        await page.bringToFront();
        await page.evaluate(() => { const g = SwitchDebug.game; SwitchDebug.noEncounters(true); g.gameOrchestrator.mapOrchestrator.mapWalkers.isActive = () => false; });
        await page.evaluate(installHelpers);
        await page.waitForFunction(() => SwitchDebug.mode() === 'map', null, { timeout: 8000 });
        st = await settle();
        if (st.f.length !== 2) r.problems.push(`after load: ${st.f.length} followers, expected 2`);
        r.problems.push(...lineProblems(st, 'after load', false));
        st = await walk('right', 4);
        r.problems.push(...lineProblems(st, 'after load and walking'));
    });

    await t('a waiting member is not part of the line and stays put', async (r) => {
        const found = await room();
        await setup('alexis', found.floor, found.c, found.r, 'right');
        const ids = await page.evaluate(([c, r]) => __ln.party(['opal', 'isabela', 'tyson'], [[c + 4, r], [c - 1, r], [c - 2, r]], { opal: 'wait' }), [found.c, found.r]);
        if (ids !== 'opal,isabela,tyson') { r.problems.push(`party is ${ids}`); return; }
        const before = await page.evaluate(() => __ln.npc('opal'));
        let st = await walk('right', 6); // the second follower's trail tile is the waiting member's tile
        if (st.f.some((f) => f.id === 'opal')) r.problems.push('the waiting member is in the line');
        if (st.f.some((f) => f.col === found.c + 4 && f.row === found.r)) r.problems.push('a follower stands on the waiting member\'s tile');
        st = await walk('right', 1);
        if (st.f.length !== 2) r.problems.push(`${st.f.length} followers, expected 2`);
        r.problems.push(...lineProblems(st, 'with a waiting member'));
        const after = await page.evaluate(() => __ln.npc('opal'));
        if (after.x !== before.x || after.y !== before.y) r.problems.push(`the waiting member moved from ${before.col},${before.row} to ${after.col},${after.row}`);
        st = await walk('down', 3);
        const after2 = await page.evaluate(() => __ln.npc('opal'));
        if (after2.x !== before.x || after2.y !== before.y) r.problems.push('the waiting member moved while the player walked down');
    });

    await t('the pet follows in the line after the members; Chloe\'s pet is not in the player\'s line', async (r) => {
        const found = await startRoom(await room());
        await page.evaluate(([c, row]) => __ln.pet(c - 4, row, true), [found.c, found.r]);
        await walk('right', 8);
        let st = await settle();
        if (st.f.length !== 4 || st.f[3].id !== 'pet') r.problems.push(`line is ${st.f.map((f) => f.id).join(',')}, expected the pet last`);
        r.problems.push(...lineProblems(st, 'with the pet'));
        await walk('down', 4);
        st = await settle();
        r.problems.push(...lineProblems(st, 'with the pet, after the L'));
        // Given to Chloe: Alexis is not followed by it.
        await page.evaluate(() => { const gs = SwitchDebug.game.gameState; gs.petFollowing = true; gs.petGivenToChloe = true; });
        st = await settle();
        if (st.f.some((f) => f.id === 'pet')) r.problems.push('the pet given to Chloe is in Alexis\'s line');
        await page.evaluate(() => { const gs = SwitchDebug.game.gameState; gs.petFollowing = false; gs.petGivenToChloe = false; });
    });

    const col = collectorRecord(s);
    if (col) { out.push(col); emit(col); }
    await s.close();
    return out;
}
