// suitesAlchemy.mjs: the `alchemy` suite (Isabela's Sburb-style Alchemizer window, G). Real keys and clicks on the
// window; the rules (punching, && and ||, duplicating, old saves) are checked through the GameState methods and the
// window's own buttons. Registered in suites.mjs. See docs/game-switch-map-characters.md (Alchemizer section).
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

const MODULE = '/games/switch/map/mapAlchemy.js';

export async function alchemy(ctx, emit) {
    const s = await new Session(ctx.browser, ctx.base, ctx.outDir).open();
    await s.goto();
    const page = s.page;
    const removedSvgs = new Set(); // the old hand-made tool-*.svg pictures: nothing may ask for them
    page.on('request', (rq) => { if (/images\/sburb\/tool-[a-z]+\.svg/.test(rq.url())) removedSvgs.add(new URL(rq.url()).pathname); });
    const out = [];
    const t = makeRunner(out, emit);
    const key = (k) => page.locator(`#alchemizerModal [data-key="${k}"]`);
    const ui = (fn, ...args) => page.evaluate(([src, a]) => new Function('ui', 'gs', 'args', `return (${src})(ui, gs, args)`)(
        SwitchDebug.game.alchemizerUI, SwitchDebug.game.gameState, a), [fn.toString(), args]);
    const eq = (r, label, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) r.problems.push(`${label}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); };

    // Isabela on the map with the window closed and a fresh alchemy state and plenty of grist.
    const reset = async (grist = {}) => {
        await page.bringToFront(); // the game loop only runs in the front tab
        await page.evaluate(async (g) => {
            const d = SwitchDebug;
            if (d.game.alchemizerUI.isOpen()) d.game.alchemizerUI.close();
            if (d.game.inCombat) await d.endBattle();
            if (d.game.gameState.currentCharacter !== 'isabela') await d.switchTo('isabela');
            const m = await import('/games/switch/map/mapAlchemy.js');
            const gs = d.game.gameState;
            gs.alchemy = m.startingAlchemy();
            gs.startSylladex(); // her start deck
            // Under AND a card is fetchable when both ring neighbours hold cards. SwitchDebug.lightDeck is the debug override
            // that lights every slot (every bit 1), so every card is usable. A test that needs a locked card empties its
            // right neighbour with SwitchDebug.emptySlot (the card goes to the floor).
            SwitchDebug.lightDeck('isabela');
            gs.potions = Object.fromEntries(Object.keys(gs.potions).map((k) => [k, 0]));
            // Grist is per player (gs.grist[charId][type]): every cache is emptied, then the amounts go to Isabela's.
            for (const cache of Object.values(gs.grist)) for (const k of Object.keys(cache)) cache[k] = 0;
            for (const [k, v] of Object.entries(g)) gs.grist.isabela[k] = v;
            gs.weaponUpgrades = {};
        }, grist);
        await page.waitForFunction(() => SwitchDebug.mode() === 'map' && !SwitchDebug.game.transition, null, { timeout: 8000 });
    };
    const openWindow = async () => {
        await page.keyboard.press('g');
        await page.waitForFunction(() => SwitchDebug.game.alchemizerUI.isOpen(), null, { timeout: 3000 });
    };
    const state = () => page.evaluate(() => { const gs = SwitchDebug.game.gameState; return JSON.stringify({ a: gs.alchemy, p: gs.potions, g: gs.grist }); });
    // Punches tokens without the window (the cards must already be paired in her deck).
    const punchAll = (tokens, blanks = 9) => page.evaluate(([tk, n]) => {
        const gs = SwitchDebug.game.gameState;
        const lonely = tk.filter((t) => !gs.isPaired(t));
        if (lonely.length) throw new Error(`punchAll: lonely ${lonely.join(', ')}`);
        gs.alchemy.blankCards = n; gs.alchemy.punched = [...new Set([...gs.alchemy.punched, ...tk])];
    }, [tokens, blanks]);

    await t('opens as Isabela with the tab and seven titled tools', async (r) => {
        await reset();
        await openWindow();
        const info = await page.evaluate(() => ({
            titles: [...document.querySelectorAll('#alchemizerToolbar button')].map((b) => b.title),
            tab: document.getElementById('alchemizerTabIcon').getAttribute('src'),
            tool: SwitchDebug.game.alchemizerUI.tool,
            font: getComputedStyle(document.getElementById('alchemizerModal')).fontFamily
        }));
        eq(r, 'toolbar titles', info.titles, ['Select', 'Revise', 'Deploy', 'Phernalia Registry', 'Grist Cache', 'Punch Designix', 'Alchemiter']);
        if (!/(tool|tab)-alchemize\.png/.test(info.tab)) r.problems.push(`tab icon is ${info.tab}`);
        if (/Press Start/i.test(info.font)) r.problems.push(`window uses the pixel font: ${info.font}`);
        eq(r, 'one active tool', await page.locator('.sb-tool.is-active').count(), 1);
    });

    await t('the four left tools give an error and change nothing', async (r) => {
        await reset();
        await openWindow();
        const before = await state();
        for (const id of ['select', 'revise', 'deploy', 'registry']) {
            await key(`tool:${id}`).click();
            const msg = await page.locator('#alchemizerMessage').textContent();
            if (msg !== "You can't use that right now.") r.problems.push(`${id}: message was "${msg}"`);
            eq(r, `${id} tool`, await ui((u) => u.tool), 'alchemize');
            await ui((u) => u.say(''));
        }
        eq(r, 'state', await state(), before);
        eq(r, 'active tool frame', await page.locator('.sb-tool.is-active').getAttribute('title'), 'Alchemiter');
    });

    await t('the three right tools switch the page', async (r) => {
        await reset();
        await openWindow();
        await key('tool:grist').click();
        eq(r, 'grist page shows the torrent', await page.locator('#alchemizerPage .gt').count(), 1);
        if (!(await page.locator('#alchemizerPage .gt-peer').count() > 0)) r.problems.push('no peer columns in the torrent');
        if (!/tool-grist/.test(await page.locator('#alchemizerTabIcon').getAttribute('src'))) r.problems.push('tab icon did not follow to grist');
        await key('tool:punch').click();
        eq(r, 'punch button', await page.locator('[data-key="punch"]').count(), 1);
        if (!/tool-punch/.test(await page.locator('#alchemizerTabIcon').getAttribute('src'))) r.problems.push('tab icon did not follow to punch');
        await key('tool:alchemize').click();
        eq(r, 'alchemize button', await page.locator('[data-key="alchemize"]').count(), 1);
        eq(r, 'message line is in the last panel', await page.locator('#alchemizerPage > .sb-panel:last-child > #alchemizerMessage').count(), 1);
    });

    await t('every picture in the window loads (cut-outs, toolbar icons, backgrounds), and no removed SVG is requested', async (r) => {
        await reset();
        await openWindow();
        const seen = new Set();
        for (const id of ['grist', 'punch', 'alchemize']) {
            await key(`tool:${id}`).click();
            const res = await page.evaluate(async () => {
                const bad = [], urls = new Set();
                const imgs = [...document.querySelectorAll('#alchemizerModal img')];
                for (const im of imgs) { if (!im.complete) await im.decode().catch(() => {}); if (!(im.naturalWidth > 0)) bad.push(`img ${im.getAttribute('src')}`); }
                for (const node of document.querySelectorAll('#alchemizerHeader, .sb-tool, .sb-tool.is-active, #alchemizerPage, .sb-panel, .sb-square, .sb-op')) {
                    const cs = getComputedStyle(node);
                    for (const v of [cs.backgroundImage, cs.borderImageSource, getComputedStyle(node, '::after').backgroundImage]) for (const m of v.matchAll(/url\("?([^")]+)"?\)/g)) urls.add(m[1]);
                }
                for (const u of urls) { const im = new Image(); im.src = u; try { await im.decode(); } catch (e) { /* reported below */ } if (!(im.naturalWidth > 0)) bad.push(`css ${u}`); }
                return { bad, n: imgs.length, css: urls.size, toolImgs: document.querySelectorAll('#alchemizerToolbar img').length, tabOk: document.getElementById('alchemizerTabIcon').naturalWidth > 0 };
            });
            eq(r, `${id}: broken pictures`, res.bad, []);
            eq(r, `${id}: toolbar icons`, res.toolImgs, 7);
            if (!res.tabOk) r.problems.push(`${id}: tab icon did not load`);
            seen.add(res.css);
        }
        if (Math.max(...seen) < 9) r.problems.push(`only ${[...seen]} css pictures found`);
        eq(r, 'removed svg requests', [...removedSvgs], []);
    });

    await t('punching a kit item uses a blank card and adds a card', async (r) => {
        await reset();
        await openWindow();
        await key('tool:punch').click();
        await key('item:kit:vial').click();
        await key('punch').click();
        const a = await page.evaluate(() => SwitchDebug.game.gameState.alchemy);
        eq(r, 'blankCards', a.blankCards, 0);
        eq(r, 'punched', a.punched, ['card:blank', 'kit:vial']);
        const left = await page.evaluate(() => SwitchDebug.game.gameState.punchableItems().includes('kit:vial'));
        if (!left) r.problems.push('the item was used up');
        eq(r, 'cards shown', await page.locator('#alchemizerPage .sb-cards .sb-card').count(), 3);
    });

    await t('punching with 0 blank cards, or twice, is refused', async (r) => {
        await reset();
        const res = await page.evaluate(() => {
            const gs = SwitchDebug.game.gameState;
            gs.alchemy.blankCards = 0;
            const none = gs.punchCard('kit:bandage');
            gs.alchemy.blankCards = 3;
            const first = gs.punchCard('kit:bandage');
            const again = gs.punchCard('kit:bandage');
            const bogus = gs.punchCard('kit:nonsense');
            const unheld = gs.punchCard('potion:atk');
            return { none, first, again, bogus, unheld, a: gs.alchemy };
        });
        if (res.none.ok) r.problems.push('punched with no blank cards');
        if (!res.first.ok) r.problems.push('punch with blanks failed');
        if (res.again.ok || !/already/.test(res.again.message)) r.problems.push(`second punch: ${JSON.stringify(res.again)}`);
        if (res.bogus.ok || res.unheld.ok) r.problems.push('punched something she does not have');
        eq(r, 'blankCards after one punch', res.a.blankCards, 2);
        // And through the window: with 0 blanks the message shows.
        await page.evaluate(() => { SwitchDebug.game.gameState.alchemy.blankCards = 0; });
        await openWindow();
        await key('tool:punch').click();
        await key('item:kit:chainsaw').click();
        await key('punch').click();
        const msg = await page.locator('#alchemizerMessage').textContent();
        if (!/no blank/i.test(msg)) r.problems.push(`window message was "${msg}"`);
    });

    await t('duplicating the blank card costs 20 Build and adds a blank', async (r) => {
        await reset({ build: 100 });
        await openWindow();
        await key('have:card:blank').click();
        const name = await page.locator('.sb-name').textContent();
        eq(r, 'result name', name, 'Captchalogue Card');
        await key('alchemize').click();
        const res = await page.evaluate(() => ({ b: SwitchDebug.game.gameState.alchemy.blankCards, build: SwitchDebug.game.gameState.getGrist('build'), punched: SwitchDebug.game.gameState.alchemy.punched }));
        eq(r, 'blankCards', res.b, 2);
        eq(r, 'build', res.build, 80);
        eq(r, 'punched card kept', res.punched, ['card:blank']);
    });

    await t('vial && bandage makes a Garnet Restorative and spends the grist', async (r) => {
        await reset({ build: 5000, garnet: 3000 });
        await punchAll(['kit:vial', 'kit:bandage']);
        await openWindow();
        await key('have:kit:vial').click();
        await key('have:kit:bandage').click();
        eq(r, 'result name', await page.locator('.sb-name').textContent(), 'Garnet Restorative');
        await key('alchemize').click();
        const res = await page.evaluate(() => { const gs = SwitchDebug.game.gameState; return { heal: gs.potions.heal, build: gs.getGrist('build'), garnet: gs.getGrist('garnet'), punched: gs.alchemy.punched.length }; });
        eq(r, 'result', res, { heal: 1, build: 4000, garnet: 2000, punched: 3 });
    });

    await t('the axe recipes: Diamond Axe, and the Axe of Zillyhoo from the found statue; made axes go to her sylladex', async (r) => {
        await reset({ build: 1000, diamond: 800, zillium: 1000000000 });
        // The statue is a found item (restricted to her). With its sanding block it is paired, so it can be punched.
        await page.evaluate(() => {
            const gs = SwitchDebug.game.gameState;
            gs.captchalogue('isabela', 'zilliumSantaStatue');
            gs.captchalogue('isabela', 'zilliumSandingBlock');
            // The debug override lights every slot (every bit 1), so every card is usable whatever its neighbours hold.
            SwitchDebug.lightDeck('isabela');
        });
        await punchAll(['weapon:axe', 'kit:diamond', 'item:zilliumSantaStatue']);
        const res = await page.evaluate(() => {
            const gs = SwitchDebug.game.gameState;
            const d = gs.alchemizeCards('kit:diamond', 'weapon:axe', '&&');
            const z = gs.alchemizeCards('weapon:axe', 'item:zilliumSantaStatue', '&&');
            return {
                d, z,
                specibus: gs.alchemy.isabelaWeapons,
                // A made axe goes to the sylladex; when the deck and hands are full it drops at her feet (nothing is lost).
                cards: [...gs.sylladexCards().map((c) => c.token), ...(gs.floorItems || []).map((f) => f.item)].filter((t) => t.startsWith('weapon:')),
                upgrade: gs.weaponUpgrades.isabela, build: gs.getGrist('build'), diamond: gs.getGrist('diamond'), zillium: gs.getGrist('zillium')
            };
        });
        if (!res.d.ok || !res.z.ok) r.problems.push(`axes not made: ${JSON.stringify([res.d, res.z])}`);
        eq(r, 'specibus (made axes do not go there)', res.specibus, ['axe']);
        eq(r, 'axe cards in the sylladex', res.cards, ['weapon:axe', 'weapon:diamondAxe', 'weapon:zillyhooAxe']);
        eq(r, 'zillyhoo quest flag', res.upgrade, true);
        eq(r, 'costs: build, diamond, zillium', [res.build, res.diamond, res.zillium], [600, 0, 0]);
    });

    await t('the Axe of Zillyhoo needs the statue: a lonely statue is refused', async (r) => {
        await reset({ build: 1000, zillium: 1000000000 });
        const res = await page.evaluate(() => {
            const gs = SwitchDebug.game.gameState;
            gs.captchalogue('isabela', 'zilliumSantaStatue'); // no sanding block: and it is locked (an empty neighbour)
            const m = gs.sylladexMetaFor('isabela');
            const at = m.slots.findIndex((sl) => sl.item === 'item:zilliumSantaStatue');
            SwitchDebug.emptySlot('isabela', (at + 1) % m.slots.length);
            gs.alchemy.blankCards = 9;
            return { lonely: gs.punchCard('item:zilliumSantaStatue'), preview: gs.alchemyPreview('weapon:axe', 'item:zilliumSantaStatue', '&&') };
        });
        if (res.lonely.ok || !/locked/.test(res.lonely.message)) r.problems.push(`lonely statue punched: ${JSON.stringify(res.lonely)}`);
        if (!res.preview || res.preview.kind !== 'lonely') r.problems.push(`preview: ${JSON.stringify(res.preview)}`);
    });

    await t('a lonely Hand Mirror is refused for punching and shown greyed in the Punch Designix', async (r) => {
        await reset();
        const direct = await page.evaluate(() => {
            const gs = SwitchDebug.game.gameState;
            const m = gs.sylladexMetaFor('isabela');
            const at = m.slots.findIndex((sl) => sl.item === 'kit:handMirror');
            SwitchDebug.emptySlot('isabela', (at + 1) % m.slots.length); // lock it: its right neighbour is empty
            return { paired: gs.isPaired('kit:handMirror'), res: gs.punchCard('kit:handMirror') };
        });
        eq(r, 'Hand Mirror is lonely at the start', direct.paired, false);
        if (direct.res.ok || !/locked/.test(direct.res.message)) r.problems.push(`punch: ${JSON.stringify(direct.res)}`);
        await openWindow();
        await key('tool:punch').click();
        const cls = await key('item:kit:handMirror').getAttribute('class');
        if (!/is-lonely/.test(cls)) r.problems.push(`Hand Mirror not greyed: class "${cls}"`);
        await key('item:kit:handMirror').click();
        eq(r, 'window message', await page.locator('#alchemizerMessage').textContent(), "The Hand Mirror is locked: fetch it first, then it can be punched");
        eq(r, 'nothing punched', await page.evaluate(() => SwitchDebug.game.gameState.alchemy.punched), ['card:blank']);
    });

    await t('|| and unrecipe pairs preview a Perfectly Generic Object that cannot be made', async (r) => {
        await reset({ build: 5000, garnet: 3000 });
        await punchAll(['kit:vial', 'kit:bandage', 'kit:chainsaw']);
        await openWindow();
        await key('have:kit:vial').click();
        await key('have:kit:bandage').click();
        await key('op').click();
        eq(r, 'operator shown', await page.locator('.sb-op').first().textContent(), '||');
        eq(r, 'result name', await page.locator('.sb-name').textContent(), 'Perfectly Generic Object');
        if (!(await key('alchemize').isDisabled())) r.problems.push('ALCHEMIZE is enabled for the generic object');
        if (!/generic\.svg/.test(await page.locator('.sb-square.is-result img').getAttribute('src'))) r.problems.push('no generic cube picture');
        const before = await state();
        const res = await ui((u, gs) => gs.alchemizeCards('kit:vial', 'kit:bandage', '||'));
        if (res.ok) r.problems.push('|| made something');
        await key('op').click(); // back to &&
        await key('have:kit:vial').click(); // out
        await key('have:kit:chainsaw').click(); // bandage && chainsaw is not a recipe
        eq(r, 'no-recipe pair', await page.locator('.sb-name').textContent(), 'Perfectly Generic Object');
        eq(r, 'state unchanged', await state(), before);
    });

    await t('a single card duplicates its item (potions at their cost, kit and owned axes blocked)', async (r) => {
        await reset({ build: 5000, garnet: 3000, sulfur: 500 });
        await page.evaluate(() => { const gs = SwitchDebug.game.gameState; gs.removeSylladexCard(gs.sylladexCards().find((c) => c.token === 'kit:handMirror').uid); });
        // Two heal potion cards: same tag and name, so they pair with each other (score 50).
        await page.evaluate(() => { SwitchDebug.game.gameState.setPotionCount('heal', 2); });
        await punchAll(['potion:heal', 'kit:vial', 'weapon:axe']);
        await openWindow();
        await key('have:potion:heal').click();
        eq(r, 'result name', await page.locator('.sb-name').textContent(), 'Garnet Restorative');
        await key('alchemize').click();
        const res = await page.evaluate(() => { const gs = SwitchDebug.game.gameState; return { heal: gs.potions.heal, build: gs.getGrist('build'), garnet: gs.getGrist('garnet') }; });
        eq(r, 'after', res, { heal: 3, build: 4000, garnet: 2000 });
        // A kit item duplicates for 100 Build (kit items are never used up, and can be copied).
        const kit = await page.evaluate(() => SwitchDebug.game.gameState.alchemyPreview('kit:vial', null, '&&'));
        eq(r, 'kit duplicate allowed', [kit.kind, kit.blocked, kit.cost], ['duplicate', null, { build: 100 }]);
        // The owned axe: a recipe for an axe she already holds is blocked (Flame Axe made once, then blocked).
        await page.evaluate(() => { SwitchDebug.game.gameState.grist.isabela.sulfur = 500; });
        await punchAll(['kit:blowTorch']);
        const flame = await page.evaluate(() => { const gs = SwitchDebug.game.gameState; return [gs.alchemizeCards('weapon:axe', 'kit:blowTorch', '&&'), gs.alchemizeCards('weapon:axe', 'kit:blowTorch', '&&')]; });
        if (!flame[0].ok) r.problems.push(`flame axe not made: ${JSON.stringify(flame[0])}`);
        if (flame[1].ok || !/already has/.test(flame[1].message)) r.problems.push(`flame axe again: ${JSON.stringify(flame[1])}`);
        const noCard = await page.evaluate(() => SwitchDebug.game.gameState.alchemizeCards('kit:chainsaw', null, '&&'));
        if (noCard.ok) r.problems.push('alchemized with no punched card');
    });

    await t('old saves without the new fields load with the defaults', async (r) => {
        await reset();
        const res = await page.evaluate(async () => {
            const m = await import('/games/switch/map/mapAlchemy.js');
            return {
                old: m.normalizeAlchemy({ known: ['potion:heal'], isabelaWeapons: ['axe', 'chainAxe'], isabelaEquipped: 'chainAxe' }),
                junk: m.normalizeAlchemy({ blankCards: 3, punched: ['kit:vial', 'bogus:x', 'weapon:zillyhooAxe', 'card:blank', 'kit:vial', 'potion:nope'] }),
                none: m.normalizeAlchemy(undefined)
            };
        });
        eq(r, 'old save blankCards', res.old.blankCards, 1);
        eq(r, 'old save punched', res.old.punched, ['card:blank']);
        eq(r, 'old save weapons kept', res.old.isabelaWeapons, ['axe', 'chainAxe']);
        eq(r, 'junk filtered', res.junk.punched, ['kit:vial', 'card:blank']);
        // A punched axe is kept only when she owns it (specibus, or a card in the saved sylladex).
        const axes = await page.evaluate(async () => {
            const m = await import('/games/switch/map/mapAlchemy.js');
            return m.normalizeAlchemy({
                punched: ['weapon:diamondAxe', 'weapon:flameAxe', 'weapon:axe'],
                isabelaWeapons: ['axe', 'flameAxe'],
                sylladex: { cards: [{ uid: 1, token: 'weapon:diamondAxe' }], pairs: [], nextUid: 2 }
            }).punched;
        });
        eq(r, 'axes kept only when owned', axes, ['weapon:diamondAxe', 'weapon:flameAxe', 'weapon:axe']);
        const unowned = await page.evaluate(async () => {
            const m = await import('/games/switch/map/mapAlchemy.js');
            return m.normalizeAlchemy({ punched: ['weapon:zillyhooAxe', 'weapon:chainAxe'], sylladex: { cards: [], pairs: [], nextUid: 1 } }).punched;
        });
        eq(r, 'unowned axes dropped', unowned, []);
        eq(r, 'blankCards kept', res.junk.blankCards, 3);
        eq(r, 'no save', [res.none.blankCards, res.none.punched], [1, ['card:blank']]);
        // A real save with the fields stripped, then a reload.
        await page.evaluate(() => {
            const gs = SwitchDebug.game.gameState;
            gs.save();
            const data = JSON.parse(localStorage.getItem('switchGameState'));
            delete data.alchemy.blankCards; delete data.alchemy.punched; data.alchemy.known = ['potion:heal'];
            localStorage.setItem('switchGameState', JSON.stringify(data));
        });
        await s.reload();
        const loaded = await page.evaluate(() => SwitchDebug.game.gameState.alchemy);
        eq(r, 'reloaded defaults', [loaded.blankCards, loaded.punched], [1, ['card:blank']]);
    });

    await t('a fetchable snack (Cold Pizza) can be eaten: it heals her and leaves the deck', async (r) => {
        await reset();
        // Two pizzas (one in her first empty slot, one in a hand). Eating one heals; the one left is locked by an empty neighbour
        // (the sylladex page's lock), so it is refused and heals nothing.
        const res = await page.evaluate(async () => {
            const gs = SwitchDebug.game.gameState;
            const st = gs.characters.isabela;
            gs.captchalogue('isabela', 'coldPizza');
            gs.captchalogue('isabela', 'coldPizza');
            const paired = gs.pairedCount('item:coldPizza');
            const max = (await import('/games/switch/battle/battleCombatData.js')).CHARACTER_STATS.isabela.maxHp;
            st.currentHp = 1;
            const eat = gs.usePairItem('item:coldPizza');
            const after = { hp: st.currentHp, max, cards: gs.sylladexCount('item:coldPizza') };
            const m = gs.sylladexMetaFor('isabela');
            const at = m.slots.findIndex((sl) => sl.item === 'item:coldPizza');
            SwitchDebug.emptySlot('isabela', (at + 1) % m.slots.length);
            const lockedNow = !gs.isPaired('item:coldPizza');
            const refused = gs.usePairItem('item:coldPizza');
            const hpAfterRefusal = st.currentHp;
            const noUse = gs.usePairItem('kit:vial');
            return { paired, eat, after, lockedNow, refused, hpAfterRefusal, noUse };
        });
        eq(r, 'fetchable before', res.paired, 2);
        if (!res.eat.ok) r.problems.push(`eat refused: ${JSON.stringify(res.eat)}`);
        eq(r, 'healed 30% (capped)', res.after.hp, Math.min(res.after.max, 1 + Math.round(0.3 * res.after.max)));
        eq(r, 'one pizza left', res.after.cards, 1);
        eq(r, 'the one left is locked', res.lockedNow, true);
        if (res.refused.ok || !/locked/.test(res.refused.message)) r.problems.push(`locked pizza eaten: ${JSON.stringify(res.refused)}`);
        eq(r, 'refused eat heals nothing', res.hpAfterRefusal, res.after.hp);
        if (res.noUse.ok) r.problems.push('a kit item was eaten');
        // The sylladex page: USE is shown on a fetchable snack; on a locked one it is shown too, and the engine refuses it
        // (the card shakes, and the status line gives the reason).
        const page2 = await page.evaluate(async () => {
            const gs = SwitchDebug.game.gameState;
            const { binaryPageEl } = await import('/games/switch/map/sylladex/ui/binaryPage.js');
            const char = { id: 'isabela', name: 'Isabela' };
            const m = gs.sylladexMetaFor('isabela');
            const pageNow = () => binaryPageEl(null, gs, char, {});
            const select = (i) => pageNow().querySelector(`.syl-bin-cell[data-slot="${i}"]`).click();
            const useShown = () => [...pageNow().querySelectorAll('.syl-bin-detail button')].some((b) => b.textContent === 'USE');
            SwitchDebug.lightDeck('isabela'); // every card lit: the pizza in her first slot is fetchable
            const at = m.slots.findIndex((sl) => sl.item === 'item:coldPizza');
            if (at < 0) return { error: 'no pizza in a slot' };
            select(at);
            const usableShown = useShown();
            SwitchDebug.emptySlot('isabela', (at + 1) % m.slots.length); // empty right neighbour: the pizza is locked now
            const hpBefore = gs.characters.isabela.currentHp;
            const pizzasBefore = gs.sylladexCount('item:coldPizza');
            select(at);
            const lockedShown = useShown();
            [...pageNow().querySelectorAll('.syl-bin-detail button')].filter((b) => b.textContent === 'USE').forEach((b) => b.click());
            return {
                usableShown, lockedShown, hadLocked: true,
                shook: !!pageNow().querySelector('.is-shake'),
                status: pageNow().querySelector('.syl-kit-status')?.textContent || '',
                eaten: pizzasBefore - gs.sylladexCount('item:coldPizza'), healed: gs.characters.isabela.currentHp - hpBefore
            };
        });
        if (page2.error) r.problems.push(page2.error);
        eq(r, 'USE on a fetchable snack', page2.usableShown, true);
        if (page2.hadLocked) {
            eq(r, 'USE on a locked snack is shown (the engine refuses it)', page2.lockedShown, true);
            eq(r, 'a locked snack is not eaten and does not heal', [page2.eaten, page2.healed], [0, 0]);
            if (!page2.shook) r.problems.push('the locked card did not shake');
            if (!/AND needs|locked/i.test(page2.status)) r.problems.push(`no lock reason in the status: "${page2.status}"`);
        }
    });

    await t('keyboard: open, move focus, activate, close', async (r) => {
        await reset({ build: 100 });
        await page.keyboard.press('g');
        await page.waitForFunction(() => SwitchDebug.game.alchemizerUI.isOpen(), null, { timeout: 3000 });
        eq(r, 'start focus', await ui((u) => u.focusKey), 'tool:alchemize');
        await page.keyboard.press('ArrowLeft');
        eq(r, 'after left', await ui((u) => u.focusKey), 'tool:punch');
        await page.keyboard.press('KeyA');
        await page.keyboard.press('Space');
        eq(r, 'Space on Grist Cache', await ui((u) => u.tool), 'grist');
        await page.keyboard.press('ArrowLeft');
        await page.keyboard.press('Enter');
        eq(r, 'Enter on Phernalia Registry keeps the page', await ui((u) => u.tool), 'grist');
        eq(r, 'error shown', await page.locator('#alchemizerMessage').textContent(), "You can't use that right now.");
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Space');
        eq(r, 'Space on Grist Cache again', await ui((u) => u.tool), 'grist');
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Space');
        eq(r, 'Alchemiter', await ui((u) => u.tool), 'alchemize');
        // Down from the toolbar reaches the cards; Space puts the card in a slot; Backspace empties.
        for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft'); // along the toolbar
        await page.keyboard.press('ArrowDown');
        eq(r, 'down from the toolbar reaches the equation', await ui((u) => u.focusKey), 'slot:1');
        for (let i = 0; i < 4 && (await ui((u) => u.focusKey)) !== 'have:card:blank'; i++) await page.keyboard.press('ArrowDown');
        eq(r, 'focus reached the card', await ui((u) => u.focusKey), 'have:card:blank');
        await page.keyboard.press('Space');
        eq(r, 'card in slot', await ui((u) => u.slots), ['card:blank', null]);
        await page.keyboard.press('Backspace');
        eq(r, 'slots emptied', await ui((u) => u.slots), [null, null]);
        // The map is paused while the window is open.
        const x0 = await page.evaluate(() => SwitchDebug.game.player.x);
        await page.keyboard.down('ArrowRight'); await page.waitForTimeout(250); await page.keyboard.up('ArrowRight');
        eq(r, 'player did not move', await page.evaluate(() => SwitchDebug.game.player.x), x0);
        await page.keyboard.press('Escape');
        eq(r, 'Escape closes', await ui((u) => u.isOpen()), false);
        await page.keyboard.press('g');
        eq(r, 'G reopens', await ui((u) => u.isOpen()), true);
        await page.keyboard.press('g');
        eq(r, 'G closes', await ui((u) => u.isOpen()), false);
        await openWindow();
        for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowLeft'); // along the toolbar to the back arrow
        eq(r, 'focus on the back arrow', await ui((u) => u.focusKey), 'back');
        await page.keyboard.press('Enter');
        eq(r, 'back arrow closes', await ui((u) => u.isOpen()), false);
    });

    await t('another character: G does not open it', async (r) => {
        await reset();
        await page.evaluate(async () => { await SwitchDebug.switchTo('alexis'); });
        await page.waitForFunction(() => SwitchDebug.mode() === 'map' && !SwitchDebug.game.transition, null, { timeout: 8000 });
        await page.keyboard.press('g');
        eq(r, 'open for Alexis', await ui((u) => u.isOpen()), false);
        await reset();
    });

    const problems = [
        ...s.pageErrors.map((e) => `page error: ${e}`),
        ...s.csp.map((e) => `CSP: ${e}`),
        ...s.consoleErrors.map((e) => `console error: ${e}`)
    ];
    const uniq = [...new Set(problems)];
    if (uniq.length) { const col = { name: 'page-errors', ok: false, ms: 0, problems: uniq.slice(0, 12) }; out.push(col); emit(col); }
    await s.close();
    return out;
}
