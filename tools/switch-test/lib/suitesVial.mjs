// suitesVial.mjs: tests of the HEALTH VIAL (battle/battleVial.js) and the strife motion (battleAnimations.js), run inside the `polish` suite.
// `t` is the suite's test runner, `page` the Playwright page, `freshBattle(opts)` starts a battle and waits for the command menu.

export async function vialTests({ t, page, freshBattle }) {
    // The gel width (a fraction of the 150 px full-HP strip) of every vial in `scope`, with the HP it should show.
    const readGel = (scope) => page.evaluate((sc) => {
        const ui = SwitchDebug.game.battleUI, cs = SwitchDebug.game.combatSystem, out = [];
        const frac = (v) => { const g = v.querySelector('.hp-current').getBoundingClientRect().width, tr = v.querySelector('.hp-track').getBoundingClientRect().width; return g / tr; };
        if (sc === 'solo') {
            for (const side of ['player', 'enemy']) { const v = ui.container.querySelector(`.${side}-panel .hp-vial`); const b = cs[side]; out.push({ who: side, got: frac(v), want: Math.max(0, b.hp / b.maxHp) }); }
        } else {
            for (const el of ui.container.querySelectorAll('.sq-slot')) {
                const kind = el.dataset.side, b = (kind === 'ally' ? cs.allies : cs.enemies)[Number(el.dataset.slot)];
                out.push({ who: `${kind}${el.dataset.slot}`, got: frac(el.querySelector('.hp-vial')), want: Math.max(0, b.hp / b.maxHp) });
            }
        }
        return out;
    }, scope);
    const check = (r, rows, when) => rows.forEach((x) => { if (Math.abs(x.got - x.want) > 0.03) r.problems.push(`${when}: ${x.who} gel ${x.got.toFixed(2)} but HP is ${x.want.toFixed(2)}`); });
    // One real turn: AGGRIEVE, confirm a target in a squad battle, Space through the log, until the menu is back.
    const hit = async () => {
        await page.click('[data-action="aggrieve"]');
        const t0 = Date.now();
        let left = false;
        while (Date.now() - t0 < 40000) {
            const st = await page.evaluate(() => { const u = SwitchDebug.game.battleUI; return { phase: u.currentPhase, cool: u.buttonCooldownActive, cont: !!document.getElementById('continuePrompt') }; });
            if (st.phase !== 'selecting') left = true;
            if (left && st.phase === 'selecting' && !st.cool && !st.cont) break;
            if (st.phase === 'target') await page.keyboard.press('Enter');
            else if (st.cont) await page.keyboard.press('Space');
            await page.waitForTimeout(120);
        }
        await page.waitForTimeout(400);
    };
    await t('vial: the gel width matches HP after a hit (1 vs 1)', async (r) => {
        await freshBattle({ character: 'opal', enemy: 'derseAgent', enemyHp: 600 });
        check(r, await readGel('solo'), 'before');
        await page.evaluate(() => { const c = SwitchDebug.game.combatSystem; c.enemy.hp = Math.round(c.enemy.maxHp * 0.4); SwitchDebug.game.battleUI.updateHealthBars(); });
        await page.waitForTimeout(400);
        const mid = await readGel('solo');
        check(r, mid, 'set to 40%');
        if (Math.abs(mid.find((x) => x.who === 'enemy').got - 0.4) > 0.03) r.problems.push('the enemy gel is not at 40%');
        await hit();
        check(r, await readGel('solo'), 'after a real hit');
    });
    await t('vial: the gel width matches HP after a hit (squad)', async (r) => {
        await freshBattle({ character: 'opal', allies: ['alexis'], enemy: 'derseAgent', squad: ['derseGuard'], enemyHp: 600 });
        check(r, await readGel('squad'), 'before');
        await page.evaluate(() => { const c = SwitchDebug.game.combatSystem; c.enemies[1].hp = Math.round(c.enemies[1].maxHp * 0.3); SwitchDebug.game.battleUI.updateHealthBars(); });
        await page.waitForTimeout(400);
        check(r, await readGel('squad'), 'set to 30%');
        await hit();
        check(r, await readGel('squad'), 'after a real hit');
    });
    await t('vial: the rod fills the capsule, keeps its length and slides left out of it, the slid-off part grey', async (r) => {
        await freshBattle({ character: 'opal', enemy: 'derseAgent' });
        const rows = await page.evaluate(async () => {
            const ui = SwitchDebug.game.battleUI, v = ui.container.querySelector('.enemy-panel .hp-vial'), rod = v.querySelector('.vial-rod:not(.vial-rod-out)'), out = [];
            const grey = v.querySelector('.vial-rod-out'), greyClip = v.querySelector('.vial-rodclip-out').getBoundingClientRect();
            for (const f of [1, 0.6, 0.2]) {
                ui.setSideVial('enemy', f); await new Promise((res) => setTimeout(res, 250));
                const a = rod.getBoundingClientRect(), b = v.getBoundingClientRect(), cap = v.querySelector('.vial-capsule').getBoundingClientRect(), clip = v.querySelector('.vial-rodclip').getBoundingClientRect();
                out.push({ f, w: a.width, left: a.left - b.left, scale: b.width / v.offsetWidth,
                    // What shows of the rod (the clip cuts it) must lie inside the glass; at full HP the whole rod must.
                    shown: { l: Math.max(a.left, clip.left) - cap.left, r: Math.min(a.right, clip.right) - cap.right }, whole: { l: a.left - cap.left, r: a.right - cap.right },
                    // The slid-off part: the grey rod lines up with the white one, and what shows of it is left of the capsule.
                    greyOff: Math.abs(grey.getBoundingClientRect().left - a.left), greyShown: Math.max(0, Math.min(greyClip.right, a.right) - Math.max(greyClip.left, a.left)), greyRight: Math.min(greyClip.right, a.right) - cap.left,
                    greyColour: getComputedStyle(grey).backgroundColor });
            }
            return out;
        });
        const [full, mid, low] = rows;
        if (full.whole.l < -0.5 || full.whole.r > 0.5) r.problems.push(`at full HP the rod sticks out of the capsule (${full.whole.l.toFixed(1)} left, ${full.whole.r.toFixed(1)} right)`);
        for (const x of rows) if (x.shown.l < -0.5 || x.shown.r > 0.5) r.problems.push(`at ${x.f * 100}% the white rod shows outside the capsule`);
        for (const x of rows) if (x.greyOff > 0.5) r.problems.push(`at ${x.f * 100}% the grey rod is ${x.greyOff.toFixed(1)} px off the white one`);
        if (full.greyShown > 0.5) r.problems.push(`at full HP ${full.greyShown.toFixed(1)} px of grey rod sticks out`);
        // The rod slid 148*(1-f) vial px, so about that much grey sticks out left of the capsule's inside.
        for (const x of [mid, low]) {
            const want = 148 * (1 - x.f) * full.scale;
            if (Math.abs(x.greyShown - want) > 3) r.problems.push(`at ${x.f * 100}% ${x.greyShown.toFixed(1)} px of grey sticks out, want about ${want.toFixed(1)}`);
            if (x.greyRight > 2.5 * full.scale) r.problems.push(`at ${x.f * 100}% the grey part reaches into the capsule`);
        }
        if (!/rgb\((1[0-9]{2}), \1, \1\)/.test(full.greyColour)) r.problems.push(`the slid-off part is ${full.greyColour}, not grey`);
        if (!(Math.abs(full.w - mid.w) < 0.5 && Math.abs(full.w - low.w) < 0.5)) r.problems.push(`the rod changed length: ${rows.map((x) => x.w.toFixed(1)).join(', ')}`);
        const want = (a, b) => 148 * (a.f - b.f) * full.scale;
        if (Math.abs((full.left - mid.left) - want(full, mid)) > 2) r.problems.push(`full to 60% moved the rod ${(full.left - mid.left).toFixed(1)} px, want ${want(full, mid).toFixed(1)}`);
        if (Math.abs((mid.left - low.left) - want(mid, low)) > 2) r.problems.push(`60% to 20% moved the rod ${(mid.left - low.left).toFixed(1)} px, want ${want(mid, low).toFixed(1)}`);
    });
    // A hero's gel is the hero's colour and pulses toward white; an enemy's gel is plain black and does not pulse.
    await t('vial: the hero gel pulses, the enemy gel is plain black', async (r) => {
        await freshBattle({ character: 'alexis', enemy: 'derseAgent' });
        const res = await page.evaluate(async () => {
            const c = SwitchDebug.game.battleUI.container;
            const hero = c.querySelector('.player-panel .vial-gel'), foe = c.querySelector('.enemy-panel .vial-gel'), seen = [], foeSeen = [];
            for (let i = 0; i < 40; i++) {
                seen.push(getComputedStyle(hero).backgroundColor); foeSeen.push(getComputedStyle(foe).backgroundColor);
                await new Promise((res) => setTimeout(res, 20));
            }
            return { seen, foeSeen };
        });
        const distinct = new Set(res.seen).size;
        if (distinct < 4) r.problems.push(`only ${distinct} distinct hero gel colours in 800 ms`);
        const foe = [...new Set(res.foeSeen)];
        if (foe.length !== 1 || foe[0] !== 'rgb(0, 0, 0)') r.problems.push(`the enemy gel is ${foe.join(', ')}, want plain rgb(0, 0, 0)`);
        r.note = `${distinct} distinct hero colours; enemy ${foe.join(', ')}`;
    });
    await t('vial: a faint slides the rod out, pops the capsule and the vial is gone (1 vs 1)', async (r) => {
        await freshBattle({ character: 'opal', enemy: 'derseAgent' });
        const res = await page.evaluate(async () => {
            const ui = SwitchDebug.game.battleUI, v = ui.container.querySelector('.enemy-panel .hp-vial'), cap = v.querySelector('.vial-capsule'), rod = v.querySelector('.vial-rod');
            // The rod's end, from the vial's left edge (the rod keeps its length and slides).
            const end = () => rod.getBoundingClientRect().right - v.getBoundingClientRect().left;
            ui.setSideVial('enemy', 0.5); await new Promise((res) => setTimeout(res, 300));
            const rodBefore = end();
            ui.setSideVial('enemy', 0);
            const tf = new Set(); let popped = false, gone = false, rodMin = rodBefore;
            for (let i = 0; i < 70; i++) {
                await new Promise((res) => setTimeout(res, 12));
                rodMin = Math.min(rodMin, end());
                if (v.classList.contains('vial-pop')) { popped = true; tf.add(getComputedStyle(cap).transform); }
                if (getComputedStyle(v).visibility === 'hidden') { gone = true; break; }
            }
            return { popped, gone, steps: tf.size, rodBefore, rodMin };
        });
        if (!res.popped) r.problems.push('the capsule never popped');
        if (res.steps < 4) r.problems.push(`the pop showed only ${res.steps} distinct sizes`);
        if (!res.gone) r.problems.push('the vial is still visible after the pop');
        if (!(res.rodMin < res.rodBefore * 0.7)) r.problems.push(`the rod did not slide out (${res.rodBefore.toFixed(0)} to ${res.rodMin.toFixed(0)})`);
        // A heal brings it back.
        const back = await page.evaluate(async () => { const ui = SwitchDebug.game.battleUI; ui.setSideVial('enemy', 0.6); await new Promise((res) => setTimeout(res, 200)); return getComputedStyle(ui.container.querySelector('.enemy-panel .hp-vial')).visibility; });
        if (back !== 'visible') r.problems.push('a healed vial stays hidden');
    });
    await t('vial: a fainted battler\'s vial pops and goes (squad)', async (r) => {
        await freshBattle({ character: 'opal', allies: ['alexis'], enemy: 'derseAgent', squad: ['derseGuard'] });
        const res = await page.evaluate(async () => {
            const cs = SwitchDebug.game.combatSystem, ui = SwitchDebug.game.battleUI;
            const v = ui.container.querySelector('.sq-slot.sq-enemy[data-slot="1"] .hp-vial');
            cs.enemies[1].hp = 0; ui.refreshRoster();
            let popped = false, gone = false;
            for (let i = 0; i < 70; i++) { await new Promise((res) => setTimeout(res, 12)); if (v.classList.contains('vial-pop')) popped = true; if (getComputedStyle(v).visibility === 'hidden') { gone = true; break; } }
            return { popped, gone };
        });
        if (!res.popped || !res.gone) r.problems.push(`popped ${res.popped}, gone ${res.gone}`);
    });

    // ---- melee: flash and dash ----
    const melee = (scope) => page.evaluate(async (sc) => {
        const ui = SwitchDebug.game.battleUI, a = ui.animations, c = ui.container;
        // Let the intro slide-in finish: wait until both sprites hold still for 300 ms.
        const pos = () => ['.player-sprite', '.enemy-sprite'].map((q) => { const b = c.querySelector(q).getBoundingClientRect(); return Math.round(b.x / 10); }).join();   // the stepped idle shifts a few px: ignore that
        for (let last = pos(), still = 0, i = 0; still < 300 && i < 200; i++) { await new Promise((res) => setTimeout(res, 50)); const p = pos(); still = p === last ? still + 50 : 0; last = p; }
        const att = c.querySelector('.player-sprite'), def = c.querySelector('.enemy-sprite'), panel = c.querySelector('.enemy-panel');
        const centre = (e) => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width }; };
        // Where a sprite rests with its stepped idle switched off for the reading (the idle pose alone is up to ~10 screen px off).
        const rest = (e) => { const keep = e.style.animation; e.style.animation = 'none'; const p = centre(e); e.style.animation = keep; return p; };
        const ra0 = rest(att), rd0 = rest(def);
        const a0 = centre(att), d0 = centre(def), gap0 = Math.hypot(a0.x - d0.x, a0.y - d0.y);
        let flashes = 0, flashMax = 0;
        const mo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.classList && n.classList.contains('battle-hit-flash')) flashes++; })));
        mo.observe(document.body, { childList: true });
        let done = false, minGap = gap0, defMove = 0;
        a.playPhysicalAttackAnimation(att, def, panel, true, true, () => { done = true; });
        const t0 = performance.now();
        while (!done && performance.now() - t0 < 4000) {
            await new Promise((res) => setTimeout(res, 8));
            const a1 = centre(att), d1 = centre(def);
            minGap = Math.min(minGap, Math.hypot(a1.x - d1.x, a1.y - d1.y));
            defMove = Math.max(defMove, Math.hypot(d1.x - d0.x, d1.y - d0.y));
        }
        mo.disconnect();
        await new Promise((res) => setTimeout(res, 100));
        const a2 = rest(att), d2 = rest(def);
        return { done, ms: Math.round(performance.now() - t0), flashes, gap0, minGap, defMove, endAtt: Math.hypot(a2.x - ra0.x, a2.y - ra0.y), endDef: Math.hypot(d2.x - rd0.x, d2.y - rd0.y), aw: a0.w, dw: d0.w };
    }, scope);
    for (const [label, opts] of [['1 vs 1', { character: 'opal', enemy: 'derseAgent' }], ['squad', { character: 'opal', allies: ['alexis'], enemy: 'derseAgent', squad: ['derseGuard'] }]]) {
        await t(`strife: a melee hit flashes the frame white, the dash reaches the target and returns (${label})`, async (r) => {
            await freshBattle(opts);
            const m = await melee(label);
            if (!m.done) { r.problems.push('the attack never finished'); return; }
            if (m.flashes < 1) r.problems.push('no white flash on the hit');
            if (!(m.minGap < m.gap0 * 0.65 && m.minGap <= (m.aw + m.dw) / 2 * 1.05)) r.problems.push(`the dash did not reach the target (gap ${m.gap0.toFixed(0)} to ${m.minGap.toFixed(0)})`);
            if (m.defMove < 8) r.problems.push(`the target was not knocked back (${m.defMove.toFixed(1)} px)`);
            // Read with the idle off, so they must be back where they stood.
            if (m.endAtt > 2 || m.endDef > 2) r.problems.push(`they did not return (attacker off by ${m.endAtt.toFixed(1)}, target by ${m.endDef.toFixed(1)})`);
            r.note = `${m.ms} ms, gap ${m.gap0.toFixed(0)} -> ${m.minGap.toFixed(0)}, ${m.flashes} flash`;
        });
    }
    await t('strife: the idle is stepped (the sprite jumps between poses, it does not glide)', async (r) => {
        await freshBattle({ character: 'opal', enemy: 'derseAgent' });
        const res = await page.evaluate(async () => {
            const e = SwitchDebug.game.battleUI.container.querySelector('.enemy-sprite'), seen = [];
            for (let i = 0; i < 60; i++) { seen.push(getComputedStyle(e).transform); await new Promise((res) => setTimeout(res, 16)); }
            return { distinct: new Set(seen).size, anim: getComputedStyle(e).animationTimingFunction };
        });
        if (res.distinct < 4) r.problems.push(`only ${res.distinct} distinct poses in 1 s`);
        if (!/step/.test(res.anim)) r.problems.push(`the idle easing is ${res.anim}`);
    });
    // Every vial floats over its battler's head: the capsule's bottom is above the sprite's top and the capsule is over the sprite.
    for (const [label, opts] of [['1 vs 1', { character: 'opal', enemy: 'derseAgent' }], ['squad', { character: 'opal', allies: ['alexis'], enemy: 'derseAgent', squad: ['derseGuard', 'derseGuard'] }]]) {
        await t(`vial: every health vial is over its battler's head (${label})`, async (r) => {
            await freshBattle(opts);
            await page.waitForTimeout(300);
            const rows = await page.evaluate((sq) => {
                const c = SwitchDebug.game.battleUI.container, out = [];
                const pairs = sq
                    ? [...c.querySelectorAll('.sq-slot')].map((el) => [`${el.dataset.side}${el.dataset.slot}`, el.querySelector('.hp-vial'), el.querySelector('.sq-unit img')])
                    : ['player', 'enemy'].map((side) => [side, c.querySelector(`.${side}-panel .hp-vial`), c.querySelector(`.${side}-sprite img`)]);
                for (const [who, vial, img] of pairs) {
                    const cap = vial.querySelector('.vial-capsule').getBoundingClientRect(), sp = img.getBoundingClientRect();
                    out.push({ who, capBottom: cap.bottom, capMid: (cap.left + cap.right) / 2, spTop: sp.top, spL: sp.left, spR: sp.right });
                }
                return out;
            }, label === 'squad');
            for (const x of rows) {
                if (!(x.capBottom <= x.spTop + 2)) r.problems.push(`${x.who}: the vial's bottom ${x.capBottom.toFixed(0)} is below the head ${x.spTop.toFixed(0)}`);
                if (!(x.capBottom > x.spTop - 40)) r.problems.push(`${x.who}: the vial floats ${(x.spTop - x.capBottom).toFixed(0)} px over the head`);
                if (!(x.capMid > x.spL && x.capMid < x.spR)) r.problems.push(`${x.who}: the vial is not over the sprite`);
            }
            if (label === '1 vs 1') {
                const clash = await page.evaluate(() => { const c = SwitchDebug.game.battleUI.container, a = c.querySelector('.actions')?.getBoundingClientRect(), v = c.querySelector('.player-panel .vial-capsule').getBoundingClientRect(); return a ? a.bottom - v.top : -1; });
                if (clash > 0.5) r.problems.push(`the player's vial is under the strife menu by ${clash.toFixed(1)} px`);
            }
        });
    }
    await t('stage: every squad battler stands on the checker floor below the railing (4 vs 4)', async (r) => {
        await freshBattle({ character: 'opal', allies: ['alexis', 'tyson', 'isabela'], enemy: 'derseAgent', squad: ['derseGuard', 'derseGuard', 'derseGuard'] });
        await page.waitForTimeout(2500);   // the intro slide-in
        const res = await page.evaluate(() => {
            const c = SwitchDebug.game.battleUI.container, bf = c.querySelector('.battlefield'), box = c.querySelector('.battle-screen') || c;
            const cr = box.getBoundingClientRect(), k = cr.width / box.offsetWidth, b = bf.getBoundingClientRect();
            // derse.png (1454x998) is drawn with background-size cover, centred: its floor runs from y 815 (under the railing) to the bottom.
            const W = b.width / k, H = b.height / k, s = Math.max(W / 1454, H / 998), top = (b.top - cr.top) / k + (H - 998 * s) / 2;
            const floorTop = top + 815 * s, stageBottom = (b.bottom - cr.top) / k;
            const slots = [...c.querySelectorAll('.sq-slot')].map((el) => {
                const img = el.querySelector('.sq-unit img').getBoundingClientRect(), r = el.getBoundingClientRect();
                return { who: `${el.dataset.side}${el.dataset.slot}`, feet: (img.bottom - cr.top) / k, bottom: (r.bottom - cr.top) / k };
            });
            return { floorTop, stageBottom, slots };
        });
        for (const x of res.slots) {
            if (x.feet < res.floorTop + 8) r.problems.push(`${x.who}: feet at y ${x.feet.toFixed(0)}, above the floor (starts at ${res.floorTop.toFixed(0)})`);
            if (x.bottom > res.stageBottom + 0.5) r.problems.push(`${x.who}: its name runs off the stage (${x.bottom.toFixed(0)} > ${res.stageBottom.toFixed(0)})`);
        }
        r.note = `floor from y ${res.floorTop.toFixed(0)}, feet ${[...new Set(res.slots.map((x) => Math.round(x.feet)))].join('/')}`;
    });
    await t('stat fx: a raise and a drop play on the sprites, then clean up and go on', async (r) => {
        await freshBattle({ character: 'opal', enemy: 'derseAgent' });
        const res = await page.evaluate(async () => {
            const ui = SwitchDebug.game.battleUI, c = ui.container, sleep = (ms) => new Promise((res) => setTimeout(res, ms));
            const t0 = performance.now(); let upDone = 0, downDone = 0;
            ui.animations.playStatWaveEffect(null, { attack: 2 }, true, () => { upDone = performance.now() - t0; });
            ui.animations.playStatWaveEffect(null, { defense: -1 }, false, () => { downDone = performance.now() - t0; });
            await sleep(200);
            const mid = {
                up: !!c.querySelector('.player-sprite .stat-fx-up.stat-fx-x2'), down: !!c.querySelector('.enemy-sprite .stat-fx-down.stat-fx-x1'),
                upImg: c.querySelector('.player-sprite img').classList.contains('stat-fx-img-up'),
                mask: getComputedStyle(c.querySelector('.player-sprite .stat-fx')).maskImage || getComputedStyle(c.querySelector('.player-sprite .stat-fx')).webkitMaskImage,
            };
            await sleep(1000);
            const left = c.querySelectorAll('.stat-fx').length + c.querySelectorAll('.stat-fx-img-up, .stat-fx-img-down, .stat-fx-host').length;
            return { mid, upDone, downDone, left };
        });
        if (!res.mid.up || !res.mid.down) r.problems.push(`overlays: up ${res.mid.up}, down ${res.mid.down}`);
        if (!res.mid.upImg) r.problems.push('the raised sprite has no outline / hop class');
        if (!/url\(/.test(res.mid.mask || '')) r.problems.push(`the overlay is not cut to the sprite (mask ${res.mid.mask})`);
        if (!(res.upDone > 800 && res.upDone < 1200) || !(res.downDone > 800 && res.downDone < 1200)) r.problems.push(`callbacks at ${res.upDone.toFixed(0)} / ${res.downDone.toFixed(0)} ms (want about 960)`);
        if (res.left) r.problems.push(`${res.left} effect pieces left behind`);
    });
}
