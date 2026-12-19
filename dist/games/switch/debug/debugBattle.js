// debugBattle.js: SwitchDebug battle tools: start a real battle, drive its real UI, and the fraymotif, strife and enemy move auto tests.
import { CHARACTER_STATS, STRIFE_OPTIONS, ENEMY_MOVES } from '../battle/battleCombatData.js';
import { getFraymotifAbilities } from '../battle/battleFraymotifData.js';
import { POTION_IDS } from '../map/mapGrist.js';
import { FRAYMOTIF_ANIMATIONS, FRAYMOTIF_AURAS } from '../battle/fraymotifAnims/index.js';
import { sleep, frames, pollUntil } from './debugUtil.js';

export const PLAYABLE = ['opal', 'alexis', 'tyson', 'nicholas', 'austine', 'chloe', 'isabela'];
const BIG_HP = 99999;
const KEY_SPACE = { key: ' ', code: 'Space', bubbles: true, cancelable: true };

export function createBattle(game, core) {
    const gs = game.gameState;
    const ui = game.battleUI;
    const cs = game.combatSystem;
    let fakeAgents = 0;
    let lastRecord = null;

    const pressSpace = () => document.dispatchEvent(new KeyboardEvent('keydown', KEY_SPACE));
    const phase = () => ui.currentPhase;
    const promptUp = () => !!document.getElementById('continuePrompt');
    const snap = () => ({
        player: cs.player ? cs.player.hp : null, enemy: cs.enemy ? cs.enemy.hp : null,
        pStages: { ...(cs.player?.stages || {}) }, eStages: { ...(cs.enemy?.stages || {}) },
        charge: cs.player ? cs.player.fraymotifCharge : null
    });
    const diffStages = (a, b) => {
        const out = {};
        for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if ((a[k] || 0) !== (b[k] || 0)) out[k] = (b[k] || 0) - (a[k] || 0);
        return out;
    };

    // ---- Battle lifecycle ----

    // Ends the open battle through the controller's reset path (no XP, no defeat ending).
    async function endBattle() {
        if (!game.inCombat) return;
        game.battleController.endCombat(false, true);
        await frames(2);
    }

    // A won fight waits on the victory panel until it is dismissed. The auto tests dismiss it (the normal close, which
    // stops the jingle and ends the battle) so a run never hangs there. Returns true when a panel was closed.
    function dismissVictoryIfOpen() {
        if (!ui.isVictoryOpen()) return false;
        ui.dismissVictory();
        return true;
    }

    // Starts a battle through the real encounter path (startAgentCombat -> orchestrator -> controller) and resolves
    // when the command menu is ready. opts: character, enemy, playerHp, enemyHp, charge, seed.
    async function battle(opts = {}) {
        const { enemy = 'derseAgent' } = opts;
        if (!ENEMY_MOVES[enemy]) throw new Error(`unknown enemy '${enemy}' (${Object.keys(ENEMY_MOVES).join(', ')})`);
        await endBattle();
        if (core.mode() !== 'map') throw new Error(`cannot start a battle in mode '${core.mode()}'`);
        if (opts.character && gs.currentCharacter !== opts.character) {
            const r = await core.switchTo(opts.character);
            if (!r.ok) throw new Error(`cannot switch to ${opts.character}: ${r.reason}`);
        }
        const id = gs.currentCharacter;
        gs.characters[id].currentHp = opts.playerHp ?? CHARACTER_STATS[id].maxHp;
        if (opts.charge !== undefined) gs.characters[id].fraymotifCharge = opts.charge;
        if (opts.seed !== undefined) core.seed(opts.seed);

        const n = ++fakeAgents;
        const p = game.player;
        // opts.allies: party members who follow and stand next to the player (they join the fight, as in the real game);
        // opts.squad: extra enemy types beside the guard; opts.squadHp: the guard's squadHp.
        const t = game.tileSize;
        Object.keys(gs.party || {}).forEach((pid) => { delete gs.party[pid]; });
        (opts.allies || []).forEach((pid, i) => {
            gs.party[pid] = 'follow';
            gs.characters[pid] = gs.characters[pid] || {};
            gs.characters[pid].currentHp = CHARACTER_STATS[pid].maxHp;
            const npc = game.npcs.find(m => m.id === pid);
            if (npc) npc.position = { x: p.x + t * (i + 1), y: p.y };
        });
        const agent = {
            squad: opts.squad || [], squadHp: opts.squadHp ?? 1,
            type: enemy, floor: game.currentFloor.id, x: p.x, y: p.y, spawnX: -64 * n, spawnY: -64, transient: true,
            chasing: true, alerted: false, defeated: false, direction: 'down', speed: 1, detectionRange: 0, patrolPath: []
        };
        game.startAgentCombat(agent);
        if (!game.inCombat) throw new Error('battle did not start');
        core.armGod();
        if (opts.enemyHp !== undefined) {
            cs.enemy.maxHp = Math.max(cs.enemy.maxHp, opts.enemyHp);
            cs.enemy.hp = opts.enemyHp;
            ui.lastEnemyHP = opts.enemyHp;
            ui.fxBaseline(ui.combatData);
            ui.render();
        }
        const ready = await core.waitFor('menu', 20000);
        if (!ready.ok) throw new Error(`battle menu never became ready (phase ${phase()})`);
        return { player: id, enemy, hp: snap() };
    }

    // ---- Driving the real UI ----

    async function clickWhenReady(selector, timeoutMs = 8000) {
        const isStrife = selector.includes('data-action') || selector.includes('data-potion');
        const r = await pollUntil(() => {
            const el = ui.container.querySelector(selector);
            return el && !(isStrife && ui.buttonCooldownActive) ? el : null;
        }, timeoutMs);
        if (!r.ok) throw new Error(`button ${selector} not available`);
        r.value.click();
        return r.value;
    }

    // Presses SPACE at every "Press SPACE" prompt until the command menu is back (or the battle ended, or it stalls).
    async function driveToMenu(timeoutMs = 45000, settleMs = 250) {
        const start = Date.now();
        let sawBusy = false, lastPress = 0, stableSince = 0;
        for (;;) {
            const now = Date.now();
            if (dismissVictoryIfOpen()) await sleep(40);
            if (!game.inCombat) return { returnedToMenu: false, ended: true, stalled: false };
            if (phase() !== 'selecting') sawBusy = true;
            if (promptUp() && now - lastPress > 120) { pressSpace(); lastPress = now; }
            const ready = sawBusy && phase() === 'selecting' && !promptUp() && !ui.textRenderer.isTyping();
            if (ready) {
                stableSince = stableSince || now;
                if (now - stableSince >= settleMs) return { returnedToMenu: true, ended: false, stalled: false };
            } else stableSince = 0;
            if (now - start > timeoutMs) return { returnedToMenu: false, ended: false, stalled: true, phase: phase() };
            await sleep(40);
        }
    }

    function auraIds() {
        const cd = ui.combatData;
        if (!cd) return [];
        return FRAYMOTIF_AURAS.filter((sp) => { try { return cd[sp.side] && cd[sp.side].hp > 0 && sp.active(cd[sp.side]); } catch (_) { return false; } })
            .map((sp) => sp.id);
    }

    function leftovers() {
        const out = [];
        const layer = document.getElementById('battleFxLayer');
        if (layer && layer.children.length) out.push(`${layer.children.length} element(s) left in #battleFxLayer`);
        if (document.querySelector('.fray-canvas')) out.push('fraymotif canvas left behind');
        if (document.querySelector('.fx-flourish')) out.push('flourish left behind');
        if (document.getElementById('continuePrompt')) out.push('Press SPACE prompt left behind');
        const c = ui.container;
        if (c && /fray-hide-|fx-shake/.test(c.className)) out.push(`battle container classes: ${c.className}`);
        return out;
    }

    // ---- Test wrapper ----

    // Drives the open battle back to its menu and records how that went on `rec`.
    async function drive(rec, timeoutMs = 45000) {
        const d = await driveToMenu(timeoutMs);
        rec.returnedToMenu = d.returnedToMenu;
        rec.stalled = d.stalled;
        if (d.stalled) rec.problems.push(`stalled in phase '${d.phase}'`);
        if (d.ended) rec.problems.push('battle ended unexpectedly');
        return d;
    }

    // Runs `body(rec)` against a fresh battle and builds the result record. `body` returns { ended: true } when the
    // battle is expected to end (APPARATE, ABSCOND); otherwise runTest drives to the menu unless body already did.
    async function runTest(name, startOpts, body) {
        const dbg = window.__swDbg;
        const rec = { name, ok: false, ms: 0, returnedToMenu: false, stalled: false, errors: [], cspViolations: [], log: [], numbers: [], problems: [] };
        const t0 = Date.now();
        const errStart = dbg.errors.length, cspStart = dbg.csp.length;
        const tr = ui.textRenderer, origLog = tr.addLogMessage, origFloat = ui.fxFloat, origFray = cs.executeFraymotif;
        // The strife option animations that played (battle/strifeAnims: one .sfx-stage per animation, data-anim = option id).
        rec.strifeAnims = [];
        const sfxObs = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
            if (n.classList && n.classList.contains('sfx-stage')) rec.strifeAnims.push(n.dataset.anim);
        })));
        sfxObs.observe(ui.fxLayer(), { childList: true });
        tr.addLogMessage = function (m, ...rest) { rec.log.push(String(m)); return origLog.call(this, m, ...rest); };
        ui.fxFloat = function (side, text, cls, o) { rec.numbers.push(`${side}:${text}`); return origFloat.call(this, side, text, cls, o); };
        cs.executeFraymotif = function (...a) {
            const r = origFray.apply(this, a);
            rec.result = { success: r.success, damage: r.damage, hits: r.hitResults ? r.hitResults.length : undefined, heal: r.healAmount, stats: r.statChanges, target: r.statTarget };
            return r;
        };
        try {
            await battle(startOpts);
            rec.hpBefore = { player: cs.player.hp, enemy: cs.enemy.hp };
            const before = snap();
            const out = (await body(rec)) || {};
            if (out.ended) {
                dismissVictoryIfOpen();
                const ended = await pollUntil(() => !game.inCombat && core.mode() === 'map', 8000);
                rec.endedBattle = ended.ok;
                if (!ended.ok) { rec.stalled = true; rec.problems.push('battle did not end'); }
            } else if (!out.driven) await drive(rec, out.timeoutMs);
            const after = snap();
            rec.hpAfter = { player: cs.player ? cs.player.hp : null, enemy: cs.enemy ? cs.enemy.hp : null };
            rec.statChanges = { player: diffStages(before.pStages, after.pStages), enemy: diffStages(before.eStages, after.eStages) };
            rec.chargeAfter = after.charge;
            rec.auraIds = game.inCombat ? auraIds() : [];
            // The number check is for a 1 vs 1 fight (one player battler); a joint fraymotif's run is a squad battle,
            // whose floating numbers the party-battle suite checks.
            if (game.inCombat && !rec.stalled && !cs.isSquad) checkNumbers(rec);
        } catch (e) {
            rec.problems.push(`exception: ${e.message}`);
        } finally {
            sfxObs.disconnect();
            delete tr.addLogMessage;
            delete ui.fxFloat;
            cs.executeFraymotif = origFray;
            if (game.inCombat) { if (rec.stalled) await sleep(6000); await endBattle(); }
            await sleep(200);
            for (const l of leftovers()) rec.problems.push(`after battle: ${l}`);
            rec.errors = dbg.errors.slice(errStart);
            rec.cspViolations = dbg.csp.slice(cspStart);
            if (rec.errors.length) rec.problems.push(`${rec.errors.length} page error(s)`);
            if (rec.cspViolations.length) rec.problems.push(`${rec.cspViolations.length} CSP violation(s)`);
            rec.ms = Date.now() - t0;
            rec.ok = rec.problems.length === 0;
            lastRecord = rec;
        }
        return rec;
    }

    // The floating numbers must add up to each side's real HP change, and the UI's HP must match the combat system.
    function checkNumbers(rec) {
        for (const side of ['player', 'enemy']) {
            let sum = 0;
            for (const n of rec.numbers) {
                const i = n.indexOf(':');
                if (n.slice(0, i) === side && /^[+-]\d+$/.test(n.slice(i + 1))) sum += Number(n.slice(i + 1));
            }
            const delta = rec.hpAfter[side] - rec.hpBefore[side];
            if (sum !== delta) rec.problems.push(`${side} numbers add to ${sum} but HP changed by ${delta}`);
        }
        if (ui.lastPlayerHP !== cs.player.hp || ui.lastEnemyHP !== cs.enemy.hp) {
            rec.problems.push(`UI HP (${ui.lastPlayerHP}/${ui.lastEnemyHP}) differs from combat HP (${cs.player.hp}/${cs.enemy.hp})`);
        }
    }

    // ---- Suites ----

    const baseOpts = (o = {}) => ({ enemyHp: BIG_HP, seed: 1, ...o });

    // Short button cooldown and god mode for the run: the 600 ms mash guard is not what is being tested.
    async function withFastUi(fn) {
        const was = ui.cooldownDuration, god = core.flags.god;
        ui.cooldownDuration = 60;
        core.flags.god = true;
        try { return await fn(); } finally { ui.cooldownDuration = was; core.flags.god = god; }
    }

    // Real menu path: ANTHEM button, then the fraymotif button. opts.shots: fractions of the animation to screenshot
    // (needs window.__dbgShot, which the CLI provides).
    function runFraymotif(charId, fraymotifId, opts = {}) {
        const index = getFraymotifAbilities(charId).findIndex((a) => a.id === fraymotifId);
        if (index < 0) throw new Error(`no fraymotif '${fraymotifId}' for ${charId}`);
        // A joint fraymotif brings its partners into the fight (opts.battle.allies overrides).
        const allies = getFraymotifAbilities(charId)[index].partners || [];
        return withFastUi(() => runTest(`fraymotif:${charId}:${fraymotifId}`, baseOpts({ character: charId, charge: 1000, allies, ...opts.battle }), async (rec) => {
            await clickWhenReady('[data-action="anthem"]');
            const open = await pollUntil(() => phase() === 'fraymotif' && ui.container.querySelector(`[data-fraymotif-index="${index}"]`), 3000);
            if (!open.ok) { rec.problems.push('fraymotif menu did not open'); return { driven: true }; }
            let shots = null;
            const obs = new MutationObserver(() => { if (!shots && document.querySelector('#battleFxLayer .fray-stage')) shots = doShots(); });
            const wantShots = opts.shots && opts.shots.length && typeof window.__dbgShot === 'function';
            const dur = FRAYMOTIF_ANIMATIONS[fraymotifId]?.duration || 1500;
            const doShots = async () => {
                const t0 = performance.now();
                for (let i = 0; i < opts.shots.length; i++) {
                    core.clock.freezeAt(t0 + opts.shots[i] * dur);
                    document.querySelectorAll('.fx-flourish').forEach((f) => { f.style.visibility = 'hidden'; }); // the name banner runs on CSS time, not the frozen clock
                    await frames(3);
                    await window.__dbgShot(charId, fraymotifId, i, Math.round(opts.shots[i] * dur));
                }
                core.clock.resume();
                rec.animMs = Math.round(dur);
            };
            if (wantShots) { core.clock.install(); obs.observe(ui.fxLayer(), { childList: true, subtree: true }); }
            open.value.click();
            // A squad battle (a joint fraymotif's partners came along): every other ally picks AGGRIEVE so the round runs.
            for (let i = 0; i < 6 && cs.isSquad && game.inCombat; i++) {
                const picking = await pollUntil(() => phase() === 'selecting' && game.battleController.cmds?.size > 0 && !ui.buttonCooldownActive && ui.container.querySelector('[data-action="aggrieve"]'), 1500);
                if (!picking.ok) break;
                picking.value.click();
                await sleep(80);
            }
            await drive(rec, 60000);
            if (shots) await shots;
            obs.disconnect();
            core.clock.resume();
            if (!rec.result) rec.problems.push('fraymotif never executed');
            else if (!rec.result.success) rec.problems.push('fraymotif was rejected');
            return { driven: true };
        }));
    }

    async function runAllFraymotifs({ characters = PLAYABLE, shots } = {}) {
        const out = [];
        for (const c of characters) for (const a of getFraymotifAbilities(c)) out.push(await runFraymotif(c, a.id, { shots }));
        return out;
    }

    // One strife option through its real button. APPARATE and ABSCOND end the battle; ANTHEM opens the fraymotif menu.
    // Every option but ANTHEM must play its own animation (battle/strifeAnims) when it is used.
    // An option refused before the turn (ALTERNATE with one weapon, ADJUDGE with the companion exhausted, ...) plays nothing.
    function expectStrifeAnim(rec, action) {
        if (action === 'anthem' || rec.refused || rec.strifeAnims.includes(action)) return rec;
        rec.problems.push(`no ${action} animation played (saw ${rec.strifeAnims.join(', ') || 'none'})`);
        rec.ok = false;
        return rec;
    }

    async function runStrife(charId, action) {
        if (action === 'alchemize') return expectStrifeAnim(await runAlchemize(charId), action);
        const endsBattle = (charId === 'opal' && action === 'apparate') || (charId === 'tyson' && action === 'abscond');
        return expectStrifeAnim(await withFastUi(() => runTest(`strife:${charId}:${action}`, baseOpts({ character: charId, charge: 1000 }), async (rec) => {
            rec.refused = cs.strifeBlockReason(action) || '';
            await clickWhenReady(`[data-action="${action}"]`);
            if (action === 'anthem') {
                const open = await pollUntil(() => phase() === 'fraymotif', 2000);
                if (!open.ok) { rec.problems.push('ANTHEM did not open the fraymotif menu'); return { driven: true }; }
                ui.container.querySelector('.fraymotif-back-button')?.click();
                const back = await pollUntil(() => phase() === 'selecting', 2000);
                if (!back.ok) rec.problems.push('BACK did not return to the command menu');
                rec.returnedToMenu = back.ok;
                return { driven: true };
            }
            return endsBattle ? { ended: true } : {};
        })), action);
    }

    // ALCHEMIZE (Isabela) through the real buttons. With no potion the menu must not open and no turn is used; with one
    // of each it opens, the Ruby Draught raises ATK by one stage and is spent, and the turn then goes on to the enemy.
    function runAlchemize(charId) {
        return withFastUi(() => runTest(`strife:${charId}:alchemize`, baseOpts({ character: charId, charge: 1000 }), async (rec) => {
            const saved = { ...gs.potions };
            const setPotionCounts = (n) => { POTION_IDS.forEach((id) => gs.setPotionCount(id, n)); };
            try {
                setPotionCounts(0);
                await clickWhenReady('[data-action="alchemize"]');
                const notice = await pollUntil(() => ui.container.querySelector('.strife-notice')?.textContent.includes('No potions!'), 2000);
                if (!notice.ok) rec.problems.push('no-potion notice did not show');
                if (phase() !== 'selecting') rec.problems.push(`no-potion click left phase '${phase()}' (should stay on the strife menu)`);
                if (rec.log.some((l) => l.includes('drank'))) rec.problems.push('no-potion click drank something');

                // Two of each: Isabela's potions are cards in her pair deck and only a paired one can be drunk.
                setPotionCounts(2);
                await clickWhenReady('[data-action="alchemize"]');
                const open = await pollUntil(() => phase() === 'potion' && ui.container.querySelectorAll('.potion-button').length === POTION_IDS.length, 2000);
                if (!open.ok) { rec.problems.push('potion menu did not open'); return { driven: true }; }
                const atkBefore = cs.player.stages.attack;
                await clickWhenReady('[data-potion-id="atk"]');
                const rose = await pollUntil(() => cs.player.stages.attack === atkBefore + 1, 3000);
                if (!rose.ok) rec.problems.push(`ATK did not rise by one (${atkBefore} -> ${cs.player.stages.attack})`);
                if (gs.getPotion('atk') !== 1) rec.problems.push('the Ruby Draught was not spent');
                await drive(rec, 60000);

                // Garnet Restorative: heals a hurt player by half of max HP and is spent.
                cs.player.hp = Math.max(1, Math.floor(cs.player.maxHp / 4));
                const hurt = cs.player.hp;
                await clickWhenReady('[data-action="alchemize"]');
                const potionOpen = await pollUntil(() => phase() === 'potion', 2000);
                if (!potionOpen.ok) { rec.problems.push('potion menu did not reopen for the heal'); return { driven: true }; }
                await clickWhenReady('[data-potion-id="heal"]');
                const healed = await pollUntil(() => cs.player.hp > hurt, 3000);
                if (!healed.ok) rec.problems.push(`Garnet Restorative did not heal (hp ${hurt})`);
                if (healed.ok && cs.player.hp - hurt < 1) rec.problems.push('Garnet Restorative healed nothing');
                if (gs.getPotion('heal') !== 1) rec.problems.push('the Garnet Restorative was not spent');
                await drive(rec, 60000);
            } finally {
                POTION_IDS.forEach((id) => gs.setPotionCount(id, saved[id]));
                gs.save();
            }
            return { driven: true };
        }));
    }

    async function runAllStrife({ characters = PLAYABLE } = {}) {
        const out = [];
        for (const c of characters) for (const o of STRIFE_OPTIONS[c] || []) out.push(await runStrife(c, o.id));
        return out;
    }

    // Forces enemy move `moveIndex` on the enemy's next turn (after the player's AGGRIEVE) through the real turn flow.
    function runEnemyMove(enemy, moveIndex, charId = 'opal') {
        const move = ENEMY_MOVES[enemy][moveIndex];
        const eff = move.effect || {};
        const startOpts = baseOpts({ character: charId, enemy, enemyHp: Math.round(BIG_HP * 0.6), seed: 3 + moveIndex });
        return withFastUi(() => runTest(`enemy:${enemy}:${move.name}`, startOpts, async (rec) => {
            const ai = game.battleController.battleAI;
            ai.selectEnemyMove = () => moveIndex;
            try {
                await clickWhenReady('[data-action="aggrieve"]');
                await drive(rec, 60000);
            } finally { delete ai.selectEnemyMove; }
            const used = rec.log.some((l) => l.includes(`used ${move.name}`) || l.includes(`with ${move.name}`));
            if (!used) rec.problems.push(`log never says the enemy used ${move.name}`);
            const missed = rec.log.some((l) => l.includes('missed'));
            const after = snap();
            if (!missed) {
                if ((move.power || 0) > 0 && !(after.player < rec.hpBefore.player)) rec.problems.push('damage move did not hurt the player');
                if (eff.type === 'heal' && !rec.numbers.some((n) => n.startsWith('enemy:+'))) rec.problems.push('heal move showed no +N on the enemy');
                if (eff.type === 'statChange') {
                    const side = eff.target === 'self' ? after.eStages : after.pStages;
                    const key = Object.keys(eff.stats)[0];
                    if (!side[key]) rec.problems.push(`stat move left ${key} unchanged`);
                }
                if (eff.type === 'multihit' && !rec.log.some((l) => /^Hit for/.test(l))) rec.problems.push('multi-hit move printed no hit lines');
            }
            return { driven: true };
        }));
    }

    async function runEnemyMoves({ enemies = Object.keys(ENEMY_MOVES), character = 'opal' } = {}) {
        const out = [];
        for (const e of enemies) for (let i = 0; i < ENEMY_MOVES[e].length; i++) out.push(await runEnemyMove(e, i, character));
        return out;
    }

    // Loses a fight on purpose through the real UI (AGGRIEVE and SPACE until the failure ending's end card shows).
    async function loseBattle({ character = 'opal', enemy = 'dd', timeoutMs = 90000 } = {}) {
        const was = ui.cooldownDuration;
        ui.cooldownDuration = 60;
        core.flags.god = false;
        const rec = { name: 'defeat', ok: false, problems: [], ms: 0 };
        const t0 = Date.now();
        try {
            await battle({ character, enemy, playerHp: 1, seed: 5 });
            let lastPress = 0;
            const r = await pollUntil(() => {
                if (document.getElementById('endingCard')) return true;
                const now = Date.now();
                if (promptUp() && now - lastPress > 120) { pressSpace(); lastPress = now; }
                else if (game.inCombat && phase() === 'selecting' && !ui.buttonCooldownActive && !promptUp()) ui.container.querySelector('[data-action="aggrieve"]')?.click();
                return false;
            }, timeoutMs, 40);
            rec.ok = r.ok;
            if (!r.ok) rec.problems.push('no end card after losing');
            rec.endCard = !!document.getElementById('endingCard');
        } catch (e) { rec.problems.push(`exception: ${e.message}`); } finally { ui.cooldownDuration = was; }
        rec.ms = Date.now() - t0;
        return rec;
    }

    return {
        battle, endBattle, loseBattle, runFraymotif, runAllFraymotifs, runStrife, runAllStrife, runEnemyMove, runEnemyMoves,
        lastResult: () => lastRecord, snap, leftovers
    };
}
