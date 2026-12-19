// suitesStats.mjs: the `stats` suite: the character stats window (E) shows the HEALTH VIAL (battle/battleVial.js) over the
// portrait's bottom-right corner instead of the old green bar: inside the portrait box, rod and gel at the HP, the grey slid-off
// rod at low HP, snap on open, slide when re-rendered while open, an empty capsule (not hidden) at 0 HP, no page errors or CSP.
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

// Page side: everything about the stats vial, in screen pixels and in the vial's own pixels (160 px capsule).
function probe() {
    const box = document.getElementById('statsPortraitContainer');
    const vial = document.querySelector('#statsVial .hp-vial');
    const modal = document.getElementById('characterStatsModal');
    const res = { open: !!modal && modal.style.display === 'block', hasVial: !!vial };
    if (!box || !vial) return res;
    const R = (el) => el.getBoundingClientRect();
    const b = R(box), cap = R(vial.querySelector('.vial-capsule'));
    const s = cap.width / 160;                                  // screen px per vial px
    const rod = R(vial.querySelector('.vial-rodclip:not(.vial-rodclip-out) .vial-rod'));
    const out = R(vial.querySelector('.vial-rod-out')), clipOut = R(vial.querySelector('.vial-rodclip-out'));
    const gel = R(vial.querySelector('.vial-gel')), track = R(vial.querySelector('.vial-track'));
    const greyW = Math.max(0, Math.min(out.right, clipOut.right) - Math.max(out.left, clipOut.left));
    // Everything drawn: the capsule and, if any, the grey part.
    const left = greyW > 0 ? Math.min(cap.left, Math.max(out.left, clipOut.left)) : cap.left;
    const cs = getComputedStyle(vial);
    const zoom = b.width / box.offsetWidth;
    return {
        ...res,
        box: { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height },
        drawn: { l: left, t: cap.top, r: cap.right, b: cap.bottom },
        scale: s / zoom,
        rodEnd: (rod.right - cap.left) / s,                  // vial px from the capsule's left edge
        greyW: greyW / s,
        gelFrac: track.width ? gel.width / track.width : -1,
        hp: Number(vial.dataset.hp),
        visibility: cs.visibility,
        capsuleOpacity: getComputedStyle(vial.querySelector('.vial-capsule')).opacity,
        rodTransform: vial.querySelector('.vial-rod').style.transform,
        computedRod: getComputedStyle(vial.querySelector('.vial-rod')).transform,
        oldBar: !!document.querySelector('#characterStatsModal .stats-vitality-bar, #characterStatsModal .stats-vitality-fill'),
        hpText: document.querySelector('#statsHpText')?.textContent || null
    };
}

export async function stats(ctx, emit) {
    const s = await new Session(ctx.browser, ctx.base, ctx.outDir).open();
    await s.goto();
    ctx.sessions.push(s);
    const page = s.page;
    await page.bringToFront();
    const out = [];
    const t = makeRunner(out, emit);

    // Sets the current character's map HP to `frac` of max; returns {cur, max}.
    // The window shows currentHp / CHARACTER_STATS[id].maxHp; the max is read back from a render.
    const setHp = (frac) => page.evaluate((f) => {
        const g = SwitchDebug.game, gs = g.gameState, id = gs.currentCharacter;
        g.characterStatsUI.updateStatsModal();
        const max = Number(document.querySelector('#statsHpText').textContent.split('/')[1]);
        gs.characters[id].currentHp = Math.round(max * f);
        return { id, cur: gs.characters[id].currentHp, max };
    }, frac);
    const shown = () => page.evaluate(() => document.getElementById('characterStatsModal').style.display === 'block');
    const openStats = async () => { if (!(await shown())) await page.keyboard.press('e'); await page.waitForTimeout(60); };
    const closeStats = async () => { if (await shown()) await page.keyboard.press('e'); await page.waitForTimeout(60); };
    const expectEnd = (f) => (f > 0 ? 10 + 148 * Math.min(1, f) : 0);  // the rod's right end in vial px (battleVial.js)

    const check = (r, p, f, label) => {
        if (!p.open) r.problems.push(`${label}: the stats window is not open`);
        if (!p.hasVial) { r.problems.push(`${label}: no vial in #statsVial`); return; }
        if (p.oldBar) r.problems.push(`${label}: the old green bar is still there`);
        if (p.visibility !== 'visible') r.problems.push(`${label}: vial visibility ${p.visibility}`);
        if (Math.abs(p.scale - 0.5) > 0.02) r.problems.push(`${label}: vial scale ${p.scale.toFixed(3)}, expected 0.5`);
        const { box, drawn } = p;
        // Inside the portrait box (nothing clipped or sticking out), in its bottom-right corner.
        if (drawn.l < box.l - 0.5 || drawn.r > box.r + 0.5 || drawn.t < box.t - 0.5 || drawn.b > box.b + 0.5) {
            r.problems.push(`${label}: vial outside the portrait box (${JSON.stringify(drawn)} vs ${JSON.stringify(box)})`);
        }
        if (box.r - drawn.r > 12 || box.b - drawn.b > 12) r.problems.push(`${label}: vial not in the bottom-right corner (${(box.r - drawn.r).toFixed(1)} px from the right, ${(box.b - drawn.b).toFixed(1)} px from the bottom)`);
        if (drawn.t < box.t + box.h / 2) r.problems.push(`${label}: vial not in the box's lower half`);
        if (Math.abs(p.rodEnd - expectEnd(f)) > 2) r.problems.push(`${label}: rod end at ${p.rodEnd.toFixed(1)}, expected ${expectEnd(f).toFixed(1)}`);
        if (Math.abs(p.gelFrac - f) > 0.02) r.problems.push(`${label}: gel at ${p.gelFrac.toFixed(3)} of the track, HP ${f.toFixed(3)}`);
        if (Math.abs(p.hp - f) > 0.005) r.problems.push(`${label}: data-hp ${p.hp}, expected ${f}`);
    };

    await t('stats vial: full HP, in the portrait corner, no grey, no old bar', async (r) => {
        await closeStats();
        const hp = await setHp(1);
        await openStats();
        await page.waitForTimeout(300);
        const p = await page.evaluate(probe);
        check(r, p, 1, 'full');
        if (p.greyW > 0.5) r.problems.push(`full: grey rod showing (${p.greyW.toFixed(1)} vial px)`);
        if (p.hpText !== `${hp.cur} / ${hp.max}`) r.problems.push(`full: HP text "${p.hpText}", expected "${hp.cur} / ${hp.max}"`);
    });
    await t('stats vial: 40% HP snaps on open, grey part shows', async (r) => {
        await closeStats();
        const hp = await setHp(0.4);
        const f = hp.cur / hp.max;
        await page.keyboard.press('e');
        // Right after opening the rod is already at the HP (no slide from the last value).
        const now = await page.evaluate(probe);
        if (Math.abs(now.rodEnd - expectEnd(f)) > 2) r.problems.push(`open: rod at ${now.rodEnd.toFixed(1)} right after opening, expected ${expectEnd(f).toFixed(1)} (it slid)`);
        await page.waitForTimeout(300);
        const p = await page.evaluate(probe);
        check(r, p, f, '40%');
        const grey = 158 - expectEnd(f);
        if (Math.abs(p.greyW - grey) > 2) r.problems.push(`40%: grey part ${p.greyW.toFixed(1)} vial px, expected ${grey.toFixed(1)}`);
        if (p.hpText !== `${hp.cur} / ${hp.max}`) r.problems.push(`40%: HP text "${p.hpText}"`);
    });
    await t('stats vial: a re-render while open slides the rod', async (r) => {
        await openStats();
        const res = await page.evaluate(() => {
            const g = SwitchDebug.game, gs = g.gameState, id = gs.currentCharacter;
            const max = Number(document.querySelector('#statsHpText').textContent.split('/')[1]);
            gs.characters[id].currentHp = max;
            g.characterStatsUI.updateStatsModal();
            const rod = document.querySelector('#statsVial .vial-rod');
            return { inline: rod.style.transform, computed: getComputedStyle(rod).transform };
        });
        // steps(3, end): at the start of the transition the computed value is still the old position.
        const startX = Number((res.computed.match(/matrix\(([^)]+)\)/) || [])[1]?.split(',')[4]);
        const endX = Number((res.inline.match(/translateX\((-?[\d.]+)px\)/) || [])[1]);
        if (!Number.isFinite(startX) || !Number.isFinite(endX)) r.problems.push(`could not read the rod transform (${JSON.stringify(res)})`);
        else if (Math.abs(startX - endX) < 20) r.problems.push(`no slide: the rod started at ${startX}, target ${endX}`);
        await page.waitForTimeout(400);
        const p = await page.evaluate(probe);
        check(r, p, 1, 'after slide');
    });
    await t('stats vial: 0 HP shows an empty capsule, not hidden', async (r) => {
        await closeStats();
        await setHp(0);
        await openStats();
        await page.waitForTimeout(700);                       // past the battle pop's slide + 384 ms
        const p = await page.evaluate(probe);
        check(r, p, 0, '0 HP');
        if (p.capsuleOpacity !== '1') r.problems.push(`0 HP: capsule opacity ${p.capsuleOpacity}`);
        if (Math.abs(p.greyW - 158) > 2) r.problems.push(`0 HP: grey part ${p.greyW.toFixed(1)}, expected the whole rod (158)`);
        // Dropping to 0 while open: still an empty capsule afterwards.
        await page.evaluate(() => {
            const g = SwitchDebug.game, gs = g.gameState;
            gs.characters[gs.currentCharacter].currentHp = 5;
            g.characterStatsUI.updateStatsModal();
            gs.characters[gs.currentCharacter].currentHp = 0;
            g.characterStatsUI.updateStatsModal();
        });
        await page.waitForTimeout(700);
        const q = await page.evaluate(probe);
        if (q.visibility !== 'visible' || q.capsuleOpacity !== '1') r.problems.push(`drop to 0 while open: vial ${q.visibility}, capsule opacity ${q.capsuleOpacity}`);
        await closeStats();
        await setHp(1);
    });
    await t('stats vial: no page errors or CSP violations', async (r) => {
        if (s.pageErrors.length) r.problems.push(`page errors: ${s.pageErrors.join(' | ')}`);
        if (s.consoleErrors.length) r.problems.push(`console errors: ${s.consoleErrors.join(' | ')}`);
        if (s.csp.length) r.problems.push(`CSP: ${s.csp.join(' | ')}`);
    });

    return out;
}
