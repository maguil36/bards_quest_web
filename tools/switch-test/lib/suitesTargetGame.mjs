// suitesTargetGame.js: the `target-game` suite: Nicholas's falling-target game (map/mapTargetGame.js, started by gameMiniGames.js).
// Shots, scoring radii, win / loss and the unlock flow, fall speed per character, spawning limits, cleanup and no page errors or CSP violations.
// Most tests freeze the field (fall 0, sway 0, no spawns, one far-away sentinel target) and drive handleClick()/update() by hand.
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

// The speeds the spec lists (CHARACTER_STATS) and the factor / fall / sway they give.
const SPEEDS = { victor: 399, alexis: 306, nicholas: 248, isabela: 243, opal: 220, austine: 205, tyson: 174, chloe: 172 };
const fFactor = (s) => Math.min(10, Math.max(0.5, Math.pow(306 / s, 4)));

export async function targetGame(ctx, emit) {
    const s = await new Session(ctx.browser, ctx.base, ctx.outDir).open();
    await s.goto();
    ctx.sessions.push(s);
    const page = s.page;
    await page.bringToFront();
    const out = [];
    const t = makeRunner(out, emit);

    // A clean game: reload, everyone unlocked except (optionally) Nicholas.
    const fresh = async (locked = false) => {
        await s.reload();
        await page.evaluate(() => window.SwitchDebug.unlockAll());
        if (locked) await page.evaluate(() => { SwitchDebug.game.gameState.unlockedCharacters.delete('nicholas'); });
        await page.bringToFront();
    };
    const waitFor = (fn, ms = 5000) => page.waitForFunction(fn, null, { timeout: ms });
    // Starts the game as `id` through the real entry (pendingSwitch + startSwitchMiniGame). `skipIntro` jumps to play.
    // `freeze` stops the fall, sway and spawns and leaves one sentinel target far above the field.
    const begin = (id, { skipIntro = true, freeze = true } = {}) => page.evaluate(({ id, skipIntro, freeze }) => {
        const g = SwitchDebug.game, mg = g.miniGame;
        g.gameState.currentCharacter = id;
        g.dialogueManager.pendingSwitch = 'nicholas';
        window.__done = [];
        const orig = mg.onComplete;
        if (!window.__wrapped) { window.__wrapped = true; mg.onComplete = (ok) => { window.__done.push(ok); return orig.call(g, ok); }; }
        g.startSwitchMiniGame();
        if (skipIntro) mg.phaseStart -= 2000;
        if (freeze) {
            mg.fallSpeed = 0; mg.sway = 0; mg.totalTargetsSpawned = window.TARGET_GAME.TARGETS;
            mg.targets = [{ baseX: 0, x: 0, y: -50000, phase0: 0, born: performance.now(), hit: null, sentinel: true }];
        }
        return { phase: mg.phase, shots: mg.shotsLeft };
    }, { id, skipIntro, freeze }).then(async (v) => { if (skipIntro) await waitFor(() => SwitchDebug.game.miniGame.phase === 'play'); return v; });
    // Adds a frozen target at (x, y) (canvas px).
    const put = (x, y) => page.evaluate(([x, y]) => {
        const mg = SwitchDebug.game.miniGame;
        const tg = { baseX: x, x, y, phase0: 0, born: performance.now(), hit: null };
        mg.targets.push(tg);
        return mg.targets.length;
    }, [x, y]);
    const st = () => page.evaluate(() => { const mg = SwitchDebug.game.miniGame, g = SwitchDebug.game; return { active: mg.active, phase: mg.phase, result: mg.result, shots: mg.shotsLeft, bull: mg.bullseyeHits, ring: mg.ringHits, inMini: g.inMiniGame, done: window.__done, aim: document.getElementById('gameCanvas').classList.contains('tg-aim'), score: g.gameState.miniGameScores?.nicholas, n: mg.targets.length }; });
    // A real mouse click at canvas coordinates.
    const clickAt = async (x, y) => {
        const b = await page.evaluate(() => { const r = document.getElementById('gameCanvas').getBoundingClientRect(); return { l: r.left, t: r.top, sx: r.width / 640, sy: r.height / 480 }; });
        await page.mouse.click(b.l + x * b.sx, b.t + y * b.sy);
    };

    await t('target-game: shots: 5 clicks spend 5 shots, a 6th does nothing; the close button spends none', async (r) => {
        await fresh();
        await begin('alexis');
        for (let i = 0; i < 5; i++) {
            await clickAt(100 + i * 10, 400);
            const q = await st();
            if (q.shots !== 4 - i) r.problems.push(`after click ${i + 1}: ${q.shots} shots left, expected ${4 - i}`);
        }
        await clickAt(300, 400);
        await waitFor(() => SwitchDebug.game.miniGame.phase === 'outro');
        const q = await st();
        if (q.shots !== 0) r.problems.push(`a 6th click changed the shots to ${q.shots}`);
        if (q.phase !== 'outro' || q.result !== 'shots') r.problems.push(`after the shots ran out: phase ${q.phase}, result ${q.result}`);
        // The close button on a fresh run: never a shot, ends the run as a loss.
        await fresh();
        await begin('alexis');
        await clickAt(640 - 80 + 15, 25);
        const c = await st();
        if (c.shots !== 5) r.problems.push(`the close button changed the shots to ${c.shots}`);
        if (c.active || c.inMini) r.problems.push('the close button did not end the game');
        if (JSON.stringify(c.done) !== '[false]') r.problems.push(`the close button called onComplete ${JSON.stringify(c.done)}, expected [false]`);
    });

    await t('target-game: intro clicks are ignored (1800 ms), clicks work after it', async (r) => {
        await fresh();
        await begin('alexis', { skipIntro: false, freeze: false });
        await clickAt(300, 300);
        const a = await st();
        if (a.phase !== 'intro' || a.shots !== 5) r.problems.push(`an intro click: phase ${a.phase}, shots ${a.shots}`);
        await waitFor(() => SwitchDebug.game.miniGame.phase === 'play');
        const waited = await page.evaluate(() => performance.now() - SwitchDebug.game.miniGame.phaseStart);
        if (waited < 1790) r.problems.push(`play started after only ${waited.toFixed(0)} ms`);
        await clickAt(600, 440);
        const b = await st();
        if (b.shots !== 4) r.problems.push(`a click in play left ${b.shots} shots`);
        await page.keyboard.press('Escape');
    });

    await t('target-game: scoring: centre bullseye, 20 px ring hit (cracked, falls 2x), 40 px miss', async (r) => {
        await fresh();
        await begin('alexis');
        await put(200, 200);
        await put(400, 200);
        await put(550, 200);
        await clickAt(200, 200);
        let q = await st();
        if (q.bull !== 1 || q.ring !== 0) r.problems.push(`centre click: bullseyes ${q.bull}, rings ${q.ring}`);
        if (q.n !== 3) r.problems.push(`a bullseye left ${q.n} targets, expected the sentinel plus 2`);
        await clickAt(420, 200);
        q = await st();
        if (q.bull !== 1 || q.ring !== 1) r.problems.push(`20 px click: bullseyes ${q.bull}, rings ${q.ring}`);
        const ring = await page.evaluate(() => {
            const mg = SwitchDebug.game.miniGame, tg = mg.targets.find((x) => x.hit === 'ring');
            if (!tg) return null;
            mg.fallSpeed = 100;
            const y0 = tg.y, t0 = performance.now();
            return new Promise((res) => setTimeout(() => res({ rate: (tg.y - y0) / ((performance.now() - t0) / 1000) }), 400));
        });
        if (!ring) r.problems.push('the ring-hit target is not marked hit="ring"');
        else if (Math.abs(ring.rate - 200) > 30) r.problems.push(`the cracked target falls ${ring.rate.toFixed(0)} px/s, expected about 200 (2 x 100)`);
        await page.evaluate(() => { SwitchDebug.game.miniGame.fallSpeed = 0; });
        await clickAt(550 + 40, 200);
        q = await st();
        if (q.bull !== 1 || q.ring !== 1 || q.shots !== 2) r.problems.push(`40 px click: bullseyes ${q.bull}, rings ${q.ring}, shots ${q.shots}`);
        // Boundaries by hand: 12 is a bullseye, 13 a ring; 32 a ring, 33 a miss.
        const edge = await page.evaluate(() => {
            const mg = SwitchDebug.game.miniGame, res = {};
            mg.shotsLeft = 5; mg.phase = 'play';
            for (const d of [12, 13, 32, 33]) {
                const b0 = mg.bullseyeHits, r0 = mg.ringHits;
                mg.targets = [{ baseX: 300, x: 300, y: 300, phase0: 0, born: 0, hit: null }];
                mg.handleClick(300 + d, 300);
                res[d] = mg.bullseyeHits > b0 ? 'bull' : mg.ringHits > r0 ? 'ring' : 'miss';
            }
            return res;
        });
        const want = { 12: 'bull', 13: 'ring', 32: 'ring', 33: 'miss' };
        for (const d of Object.keys(want)) if (edge[d] !== want[d]) r.problems.push(`distance ${d}: ${edge[d]}, expected ${want[d]}`);
        await page.keyboard.press('Escape');
    });

    await t('target-game: 5 bullseyes win: CLEAR outro (1400 ms), onComplete(true), score 5, Nicholas unlocked', async (r) => {
        await fresh(true);
        await begin('alexis');
        for (let i = 0; i < 5; i++) { await put(60 + i * 115, 250); await clickAt(60 + i * 115, 250); }
        let q = await st();
        const t0 = Date.now();
        await waitFor(() => SwitchDebug.game.miniGame.phase === 'outro');
        q = await st();
        if (q.result !== 'win') r.problems.push(`result ${q.result}, expected win`);
        if (q.done.length) r.problems.push('onComplete ran before the outro finished');
        await waitFor(() => window.__done.length === 1);
        const ms = Date.now() - t0;
        if (ms < 1300 || ms > 2600) r.problems.push(`the outro took ${ms} ms, expected about 1400`);
        q = await st();
        if (JSON.stringify(q.done) !== '[true]') r.problems.push(`onComplete ${JSON.stringify(q.done)}`);
        if (q.score !== 5) r.problems.push(`miniGameScores.nicholas ${q.score}, expected 5`);
        if (q.inMini || q.active || q.aim) r.problems.push(`not cleaned up: inMiniGame ${q.inMini}, active ${q.active}, tg-aim ${q.aim}`);
        const u = await page.evaluate(() => ({ unlocked: SwitchDebug.game.gameState.unlockedCharacters.has('nicholas'), mode: SwitchDebug.game.gameOrchestrator.currentMode }));
        if (!u.unlocked) r.problems.push('Nicholas was not unlocked');
        if (u.mode !== 'dialogue') r.problems.push(`mode after the win is ${u.mode}, expected the result dialogue`);
    });

    await t('target-game: the 5th bullseye on the last shot is a win, not "shots"', async (r) => {
        await fresh();
        await begin('alexis');
        for (let i = 0; i < 5; i++) { await put(60 + i * 115, 250); await clickAt(60 + i * 115, 250); }
        await waitFor(() => SwitchDebug.game.miniGame.phase === 'outro');
        const q = await st();
        if (q.result !== 'win') r.problems.push(`result ${q.result}, expected win`);
        await page.keyboard.press('Escape');
    });

    await t('target-game: 4 bullseyes and a miss on 5 shots is a loss (shots), score 4, still locked', async (r) => {
        await fresh(true);
        await begin('alexis');
        for (let i = 0; i < 4; i++) { await put(60 + i * 115, 250); await clickAt(60 + i * 115, 250); }
        await clickAt(600, 440);                             // the 5th shot misses
        await waitFor(() => SwitchDebug.game.miniGame.phase === 'outro');
        await waitFor(() => window.__done.length === 1, 4000);
        const q = await st();
        if (q.result !== 'shots') r.problems.push(`result ${q.result}, expected shots`);
        if (JSON.stringify(q.done) !== '[false]') r.problems.push(`onComplete ${JSON.stringify(q.done)}, expected [false]`);
        if (q.score !== 4) r.problems.push(`miniGameScores.nicholas ${q.score}, expected 4`);
        const u = await page.evaluate(() => SwitchDebug.game.gameState.unlockedCharacters.has('nicholas'));
        if (u) r.problems.push('Nicholas was unlocked by a 4-bullseye run');
    });

    await t('target-game: running out of shots: OUT OF SHOTS outro, onComplete(false), failure flow, still locked', async (r) => {
        await fresh(true);
        await begin('alexis');
        await put(300, 250);
        await clickAt(300, 250);                             // one bullseye
        for (let i = 0; i < 4; i++) await clickAt(30 + i * 20, 440);
        await waitFor(() => SwitchDebug.game.miniGame.phase === 'outro');
        let q = await st();
        if (q.result !== 'shots') r.problems.push(`result ${q.result}, expected shots`);
        await waitFor(() => window.__done.length === 1, 4000);
        q = await st();
        if (JSON.stringify(q.done) !== '[false]') r.problems.push(`onComplete ${JSON.stringify(q.done)}`);
        if (q.score !== 1) r.problems.push(`miniGameScores.nicholas ${q.score}, expected the 1 bullseye`);
        if (q.inMini || q.aim) r.problems.push('not cleaned up');
        const u = await page.evaluate(() => ({ unlocked: SwitchDebug.game.gameState.unlockedCharacters.has('nicholas'), mode: SwitchDebug.game.gameOrchestrator.currentMode }));
        if (u.unlocked) r.problems.push('Nicholas was unlocked by a lost run');
        if (u.mode !== 'dialogue') r.problems.push(`mode after the loss is ${u.mode}, expected the failure dialogue`);
    });

    await t('target-game: fall factor table matches the formula for all 8 characters, and the wiring uses the game speeds', async (r) => {
        await fresh();
        const rows = await page.evaluate((speeds) => {
            const mg = SwitchDebug.game.miniGame, res = {};
            for (const [id, sp] of Object.entries(speeds)) {
                mg.start(id, sp);
                res[id] = { factor: mg.factor, fall: mg.fallSpeed, sway: mg.sway, fn: window.targetFallFactor(sp) };
                mg.stop();
            }
            return res;
        }, SPEEDS);
        for (const [id, sp] of Object.entries(SPEEDS)) {
            const f = fFactor(sp), x = rows[id];
            const fall = Math.min(600, 70 * f), sway = Math.min(40, Math.max(0, 14 * (f - 1)));
            if (Math.abs(x.factor - f) > 1e-9 || Math.abs(x.fn - f) > 1e-9) r.problems.push(`${id}: factor ${x.factor}, expected ${f}`);
            if (Math.abs(x.fall - fall) > 1e-6) r.problems.push(`${id}: fall ${x.fall}, expected ${fall}`);
            if (Math.abs(x.sway - sway) > 1e-6) r.problems.push(`${id}: sway ${x.sway}, expected ${sway}`);
        }
        // Through the real entry, each playable character gets its battle speed.
        for (const [id, sp] of Object.entries(SPEEDS)) {
            const got = await page.evaluate((id) => {
                const g = SwitchDebug.game;
                g.gameState.currentCharacter = id;
                if (!g.gameState.getCurrentCharacter()) return null;
                g.startSwitchMiniGame();
                const o = { speed: g.miniGame.speed }; g.miniGame.stop(); g.inMiniGame = false; return o;
            }, id);
            if (got && got.speed !== sp) r.problems.push(`${id}: the game starts with speed ${got.speed}, expected ${sp}`);
        }
    });

    for (const [id, want] of [['alexis', 70], ['chloe', 600]]) {
        await t(`target-game: ${id} targets fall about ${want} px/s in real frames`, async (r) => {
            await fresh();
            await begin(id);
            const m = await page.evaluate(() => {
                const mg = SwitchDebug.game.miniGame;
                mg.fallSpeed = id_fall(mg);
                function id_fall(m) { return Math.min(600, 70 * m.factor); }
                mg.sway = 0;
                mg.targets = [{ baseX: 300, x: 300, y: 10, phase0: 0, born: performance.now(), hit: null }];
                const y0 = mg.targets[0].y, t0 = performance.now();
                return new Promise((res) => setTimeout(() => { const tg = mg.targets[0]; res({ rate: (tg.y - y0) / ((performance.now() - t0) / 1000), factor: mg.factor, fall: mg.fallSpeed }); }, 500));
            });
            if (Math.abs(m.rate - want) > want * 0.15) r.problems.push(`measured ${m.rate.toFixed(0)} px/s, expected ${want} (+-15%)`);
            await page.keyboard.press('Escape');
        });
    }

    await t('target-game: the sway uses the amplitude (chloe 40 px) and stays within it', async (r) => {
        await fresh();
        await begin('chloe', { freeze: false });
        const m = await page.evaluate(() => {
            const mg = SwitchDebug.game.miniGame;
            mg.fallSpeed = 0; mg.phase = 'outro'; mg.phaseStart = performance.now() + 1e9;
            mg.targets = [{ baseX: 320, x: 320, y: 200, phase0: 0, born: performance.now(), hit: null }];
            return new Promise((res) => { let lo = 1e9, hi = -1e9; const t0 = performance.now(); const tick = () => { const x = mg.targets[0].x; lo = Math.min(lo, x); hi = Math.max(hi, x); if (performance.now() - t0 < 1500) requestAnimationFrame(tick); else res({ lo, hi }); }; tick(); });
        });
        if (m.lo < 320 - 40.5 || m.hi > 320 + 40.5) r.problems.push(`sway range ${m.lo.toFixed(1)}..${m.hi.toFixed(1)} exceeds +-40`);
        if (m.hi - m.lo < 60) r.problems.push(`sway range only ${(m.hi - m.lo).toFixed(1)} px`);
        await page.keyboard.press('Escape');
    });

    await t('target-game: spawning: at most 2 on screen, 7 total, gaps >= 1100 ms, then "targets" ends the run as a loss', async (r) => {
        await fresh(true);
        await begin('alexis', { skipIntro: false, freeze: false });
        const info = await page.evaluate(() => {
            const g = SwitchDebug.game, mg = g.miniGame;
            const spawns = [], orig = mg.spawnTarget.bind(mg);
            mg.spawnTarget = (now) => { spawns.push(now); orig(now); };
            mg.fallSpeed = 250; mg.sway = 0;   // each target is on screen about 2 s, so the 2-at-once cap matters
            return new Promise((res) => {
                let maxOn = 0, outro = false, t0 = performance.now();
                const tick = () => {
                    maxOn = Math.max(maxOn, mg.targets.filter((x) => x.hit === null).length);
                    if (mg.phase === 'outro') outro = mg.result;
                    if (!mg.active || performance.now() - t0 > 30000) { mg.spawnTarget = orig; res({ spawns, maxOn, outro, total: mg.totalTargetsSpawned }); }
                    else requestAnimationFrame(tick);
                };
                tick();
            });
        });
        if (info.maxOn > 2) r.problems.push(`${info.maxOn} targets on screen at once`);
        if (info.maxOn < 2) r.problems.push(`never saw 2 targets on screen (max ${info.maxOn})`);
        if (info.spawns.length !== 7) r.problems.push(`${info.spawns.length} targets spawned, expected 7`);
        for (let i = 1; i < info.spawns.length; i++) if (info.spawns[i] - info.spawns[i - 1] < 1099) r.problems.push(`gap ${i}: ${(info.spawns[i] - info.spawns[i - 1]).toFixed(0)} ms`);
        if (info.outro !== 'targets') r.problems.push(`ended with "${info.outro}", expected targets`);
        const q = await st();
        if (JSON.stringify(q.done) !== '[false]') r.problems.push(`onComplete ${JSON.stringify(q.done)}`);
        if (q.score !== 0) r.problems.push(`score ${q.score}, expected 0`);
    });

    await t('target-game: effects do not pile up (shots and misses expire)', async (r) => {
        await fresh();
        await begin('alexis');
        for (let i = 0; i < 5; i++) await clickAt(40 + i * 30, 430);
        await page.waitForTimeout(900);
        const n = await page.evaluate(() => SwitchDebug.game.miniGame.effects.length);
        if (n !== 0) r.problems.push(`${n} effects left 900 ms after the last click`);
        await page.keyboard.press('Escape');
    });

    await t('target-game: stop() removes the aim class and the mouse listeners; Esc quits cleanly', async (r) => {
        await fresh(true);
        await begin('alexis', { freeze: false });
        const moved = async (x, y) => {
            await page.evaluate(([x, y]) => { const c = document.getElementById('gameCanvas'), b = c.getBoundingClientRect(); c.dispatchEvent(new MouseEvent('mousemove', { clientX: b.left + x * b.width / 640, clientY: b.top + y * b.height / 480, bubbles: true })); }, [x, y]);
            return page.evaluate(() => SwitchDebug.game.miniGame.pointer);
        };
        let p = await moved(100, 120);
        if (!p || Math.abs(p.x - 100) > 1 || Math.abs(p.y - 120) > 1) r.problems.push(`pointer after a mousemove: ${JSON.stringify(p)}`);
        if (!(await st()).aim) r.problems.push('no tg-aim class while playing');
        await page.evaluate(() => document.getElementById('gameCanvas').dispatchEvent(new MouseEvent('mouseleave')));
        if ((await page.evaluate(() => SwitchDebug.game.miniGame.pointer)) !== null) r.problems.push('mouseleave did not clear the pointer');
        await moved(100, 120);
        await page.keyboard.press('Escape');
        const q = await st();
        if (q.inMini || q.active || q.aim) r.problems.push(`after Esc: inMiniGame ${q.inMini}, active ${q.active}, tg-aim ${q.aim}`);
        if (JSON.stringify(q.done) !== '[false]') r.problems.push(`Esc called onComplete ${JSON.stringify(q.done)}`);
        const p2 = await page.evaluate(() => { const mg = SwitchDebug.game.miniGame; mg.pointer = { x: 1, y: 2 }; const c = document.getElementById('gameCanvas'), b = c.getBoundingClientRect(); c.dispatchEvent(new MouseEvent('mousemove', { clientX: b.left + 300, clientY: b.top + 300, bubbles: true })); return mg.pointer; });
        if (p2.x !== 1 || p2.y !== 2) r.problems.push(`a mousemove after stop() changed the pointer to ${JSON.stringify(p2)}`);
        // Esc must not leave the game frozen: the loop is back on the dialogue/map.
        const g = await page.evaluate(() => ({ mini: SwitchDebug.game.inMiniGame, mode: SwitchDebug.game.gameOrchestrator.currentMode }));
        if (g.mini) r.problems.push('inMiniGame is stuck after Esc');
        // A second run after the first works (listeners re-added, class back).
        await fresh();
        await begin('alexis');
        p = await moved(50, 60);
        if (!p) r.problems.push('a second run does not track the pointer');
        if (!(await st()).aim) r.problems.push('a second run has no tg-aim class');
        await page.keyboard.press('Escape');
    });

    await t('target-game: no page errors or CSP violations', async (r) => {
        if (s.pageErrors.length) r.problems.push(`page errors: ${s.pageErrors.join(' | ')}`);
        if (s.consoleErrors.length) r.problems.push(`console errors: ${s.consoleErrors.join(' | ')}`);
        if (s.csp.length) r.problems.push(`CSP: ${s.csp.join(' | ')}`);
    });

    return out;
}
