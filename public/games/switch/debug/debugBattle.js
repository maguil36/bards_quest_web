// debugBattle.js: SwitchDebug battle tools: start a real battle, drive its real UI, and the fraymotif, strife and enemy move auto tests.
import { CHARACTER_STATS, STRIFE_OPTIONS, ENEMY_TYPE_IDS, enemyMoveList } from '../battle/battleCombatData.js';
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
        if (!enemyMoveList(enemy)) throw new Error(`unknown enemy '${enemy}' (${ENEMY_TYPE_IDS.join(', ')})`);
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
            squad: opts.squad || [], squadHp: opts.squadHp ?? 1, leaderHp: opts.leaderHp ?? 1, solo: !!opts.solo,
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
        // A boss starts at a phase (battleCombatBoss.js bossStartPhase): HP at the threshold that opens it, unless enemyHp is given.
        if (opts.phase && cs.enemy && cs.isBossBattler(cs.enemy)) {
            const hp = cs.enemy.hp;
            cs.bossStartPhase(cs.enemy, opts.phase);
            if (opts.enemyHp !== undefined) cs.enemy.hp = hp;
            ui.lastEnemyHP = cs.enemy.hp;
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

    // The partners a cast brings into the fight. A joint fraymotif brings its named partners; a 'party' one brings up to three
    // other playable characters (the caster is never its own partner; Victor has no module and is not in the party pool).
    function partnersFor(charId, partners) {
        if (partners === 'party') return PLAYABLE.filter((id) => id !== charId).slice(0, 3);
        return partners || [];
    }

    // Picks the cast's targets through the real pick UI while the cast waits for them: the first enemy (the first living ally for
    // 'ally'). For potionThenEnemy it clicks the first stat potion of the potion menu (not heal) first. Returns the stop function.
    function startTargetPicks(targeting) {
        const tick = setInterval(() => {
            if (ui.potionPick) {
                const potion = ui.container.querySelector('[data-potion-id]:not([data-potion-id="heal"]):not(.is-empty):not(.is-capped)');
                if (potion) potion.click();
                return;
            }
            const tm = ui.targetMode;
            if (!tm || !tm.candidates.length) return;
            const pick = targeting === 'ally'
                ? tm.candidates.find((b) => !cs.enemies.includes(b))
                : tm.candidates.find((b) => cs.enemies.includes(b));
            ui.pickTarget(pick || tm.candidates[0]);
        }, 40);
        return () => clearInterval(tick);
    }

    // Real menu path: ANTHEM button, then the fraymotif button. opts.shots: fractions of the animation to screenshot
    // (needs window.__dbgShot, which the CLI provides).
    function runFraymotif(charId, fraymotifId, opts = {}) {
        const index = getFraymotifAbilities(charId).findIndex((a) => a.id === fraymotifId);
        if (index < 0) throw new Error(`no fraymotif '${fraymotifId}' for ${charId}`);
        const def = getFraymotifAbilities(charId)[index];
        const allies = partnersFor(charId, def.partners);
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
            // potionThenEnemy needs stock to drink from (the potion step ignores an empty menu).
            if (def.targeting === 'potionThenEnemy') core.setPotions(2);
            const stopPicks = startTargetPicks(def.targeting);
            open.value.click();
            // A squad battle (a joint fraymotif's partners came along): every other ally picks AGGRIEVE so the round runs.
            for (let i = 0; i < 6 && cs.isSquad && game.inCombat; i++) {
                const picking = await pollUntil(() => phase() === 'selecting' && game.battleController.cmds?.size > 0 && !ui.buttonCooldownActive && ui.container.querySelector('[data-action="aggrieve"]'), 1500);
                if (!picking.ok) break;
                picking.value.click();
                await sleep(80);
            }
            await drive(rec, 60000);
            stopPicks();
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
    // An option refused before the turn (ALTERNATE with one weapon, ...) plays nothing.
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

                // Two ATK and two heal potions: Isabela's potions are cards in her binary deck (28 slots + 2 hands), and
                // only a fetchable one can be drunk, so every slot is lit afterwards (AND: lit neighbours).
                setPotionCounts(0);
                gs.setPotionCount('atk', 2);
                // (the debug override of debugCore.js lightDeck: every bit 1, so her potions have lit neighbours)
                const lightIsabela = () => { const m = gs.sylladexMetaFor('isabela'); m.slots.forEach((sl) => { sl.bit = 1; }); m.prevBits = m.slots.map((sl) => sl.bit); gs.syncSylladexInventory('isabela'); };
                lightIsabela();
                await clickWhenReady('[data-action="alchemize"]');
                const open = await pollUntil(() => phase() === 'potion' && ui.container.querySelectorAll('.potion-button').length === POTION_IDS.length, 2000);
                if (!open.ok) { rec.problems.push('potion menu did not open'); return { driven: true }; }
                const atkBefore = cs.player.stages.attack;
                await clickWhenReady('[data-potion-id="atk"]');
                const rose = await pollUntil(() => cs.player.stages.attack === atkBefore + 1, 3000);
                if (!rose.ok) rec.problems.push(`ATK did not rise by one (${atkBefore} -> ${cs.player.stages.attack})`);
                if (gs.getPotion('atk') !== 1) rec.problems.push('the Ruby Draught was not spent');
                await drive(rec, 60000);

                // Garnet Restorative: heals a hurt player by half of max HP and is spent. Her deck holds 11 start cards in 28
                // slots + 2 hands, so there is room in her deck for the two heal potions.
                gs.setPotionCount('atk', 0);
                gs.setPotionCount('heal', 2);
                lightIsabela();
                cs.player.hp = Math.max(1, Math.floor(cs.player.maxHp / 4));
                const hurt = cs.player.hp;
                await clickWhenReady('[data-action="alchemize"]');
                const potionOpen = await pollUntil(() => phase() === 'potion', 2000);
                if (!potionOpen.ok) { rec.problems.push('potion menu did not reopen for the heal'); return { driven: true }; }
                await clickWhenReady('[data-potion-id="heal"]');
                // A faster enemy acts first (at a quarter HP the agent picks Knife, priority +1), and its line waits for SPACE
                // before the drink plays, so drive the round to the menu and then check the heal.
                await drive(rec, 60000);
                const healed = { ok: cs.player.hp > hurt };
                if (!healed.ok) rec.problems.push(`Garnet Restorative did not heal (hp ${hurt})`);
                if (healed.ok && cs.player.hp - hurt < 1) rec.problems.push('Garnet Restorative healed nothing');
                if (gs.getPotion('heal') !== 1) rec.problems.push('the Garnet Restorative was not spent');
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
        const move = enemyMoveList(enemy)[moveIndex];
        const eff = move.effect || {};
        // A boss item runs in the phase that holds it (battler.moves is that phase's list); a charge takes two rounds.
        // The Dignitary fights with his minions (a squad: the Radio has a slot to fill); Jack Noir fights alone.
        const squadOpts = enemy === 'dd' ? { squad: ['derseGuard', 'derseAgent'] } : enemy === 'ss' ? { solo: true } : {};
        // A boss starts with HP that leaves its phase unchanged (phase 1 full, phase 2 just under 66%, phase 3 at 30%; no damage clamp, so leave room before the next line). Healing needs room to show.
        const bossMax = CHARACTER_STATS[enemy] ? CHARACTER_STATS[enemy].maxHp : 0;
        // Phase 1 starts full: a player hit must not cross the 66% line before the forced move runs.
        // A heal needs room below the top (80% HP, still above 66%). A phase 3 strike run starts with the player at full HP, so Jack's first turns do not end the fight.
        const phase1Hp = eff.type === 'heal' ? 0.8 : 1;
        const enemyHp = move.bossPhase ? Math.round(bossMax * (move.bossPhase === 1 ? phase1Hp : move.bossPhase === 2 ? 0.64 : 0.3)) : Math.round(BIG_HP * 0.6);
        const playerHpOpt = move.bossPhase === 3 ? { playerHp: CHARACTER_STATS[charId].maxHp } : {};
        const startOpts = baseOpts({ character: charId, enemy, enemyHp, seed: 3 + moveIndex, phase: move.bossPhase, ...squadOpts, ...playerHpOpt });
        return withFastUi(() => runTest(`enemy:${enemy}:${move.name}`, startOpts, async (rec) => {
            const ai = game.battleController.battleAI;
            // The forced move is looked up by name in the battler's current list (the phase's list for a boss).
            ai.selectEnemyMove = (e) => Math.max(0, e.moves.findIndex(m => m.itemId === move.itemId));
            // A charge takes two rounds: a charged item, and Hegemonic Brute's phase 2 (every damage item charges, flags.charge).
            const rounds = (move.charge || (enemy === 'hb' && move.bossPhase === 2 && (move.power || 0) > 0)) ? 2 : 1;
            try {
                for (let r = 0; r < rounds; r++) {
                    // Phase 3 starts Jack at 33%: an AGGRIEVE crit would end the fight before his strikes, so the player does a non-damage action.
                    // Tyson's non-damage option is APOLOGIZE (his AGGRESS became ABJURE); the others use AGGRESS.
                    await clickWhenReady(move.bossPhase === 3 ? '[data-action="aggress"], [data-action="apologize"]' : '[data-action="aggrieve"]');
                    // A squad asks for a target: the first living enemy.
                    await pollUntil(() => ui.targetMode, 2500);
                    if (ui.targetMode) ui.pickTarget(ui.targetMode.candidates[0]);
                    await drive(rec, 60000);
                }
            } finally { delete ai.selectEnemyMove; }
            // Hegemonic Brute's phase 3 (flags.escalate) strikes n + 1 times, each item picked by weight: the forced move is not used,
            // the turn must print its strikes line instead (battleCombatBoss.js bossEscalate).
            const escalating = enemy === 'hb' && move.bossPhase === 3;
            const used = escalating
                ? rec.log.some((l) => /strikes \d+ times!/.test(l))
                : rec.log.some((l) => l.includes(`used ${move.name}`) || l.includes(`uses ${move.name}`) || l.includes(`with ${move.name}`));
            if (!used) rec.problems.push(escalating ? 'escalating phase printed no strikes line' : `log never says the enemy used ${move.name}`);
            if (move.charge && !rec.log.some((l) => l.includes(move.windup))) rec.problems.push(`charge item printed no windup line ("${move.windup}")`);
            const missed = rec.log.some((l) => l.includes('missed'));
            const after = snap();
            if (!missed && !move.charge && !escalating) {
                if ((move.power || 0) > 0 && !(after.player < rec.hpBefore.player)) rec.problems.push('damage move did not hurt the player');
                // A squad boss's heal shows on its slot, not the enemy side: the log's "restored N HP" line is checked too.
                if (eff.type === 'heal' && !rec.numbers.some((n) => n.startsWith('enemy:+')) && !rec.log.some((l) => /restored \d+ HP/.test(l))) rec.problems.push('heal move showed no +N on the enemy');
                if (eff.type === 'statChange') {
                    const side = eff.target === 'self' ? after.eStages : after.pStages;
                    const key = Object.keys(eff.stats)[0];
                    if (!side[key]) rec.problems.push(`stat move left ${key} unchanged`);
                }
                if (eff.type === 'multihit' && !rec.log.some((l) => /^Hit for/.test(l))) rec.problems.push('multi-hit move printed no hit lines');
                // Item effects (battleEnemyItems.js) with their own log lines.
                const itemLine = { shield: 'Shield is up', aim: 'takes aim', poisonParty: 'was poisoned', partyStatChange: 'Smoke fills', bomb: 'plants a C-4', timeBomb: 'plants a Time Bomb', safeDoor: 'tears a safe door', stance: 'readies' }[eff.type] || eff.line;
                if (itemLine && !rec.log.some((l) => l.includes(itemLine))) rec.problems.push(`item effect ${eff.type} printed no "${itemLine}" line`);
            }
            // Boss items: a charge hits on its second round (no damage on the windup).
            if (move.charge && !missed && (move.power || 0) > 0 && !(after.player < rec.hpBefore.player)) rec.problems.push('charged hit did not hurt the player');
            return { driven: true };
        }));
    }

    // Courtyard Droll's phase thresholds, no clamp (battleCombatBoss.js bossCap): a hit that crosses one line deals its full damage
    // and the phase changes after it; a hit across both lines changes the phase twice, and the boss ends in phase 3's loadout.
    function thresholdCross() {
        const enemy = 'cd';
        const max = CHARACTER_STATS[enemy].maxHp;
        const startOpts = baseOpts({ character: 'tyson', enemy, enemyHp: max, seed: 11, phase: 1 });
        return withFastUi(() => runTest('threshold: a hit across one line and across both', startOpts, async (rec) => {
            const boss = cs.enemy;
            const line1 = Math.floor(max * 0.66), line2 = Math.floor(max * 0.33);
            // One line: the boss is 4 HP above the 66% line and a 100-damage hit goes through it.
            boss.hp = line1 + 4;
            const dmg1 = cs.bossCap(boss, 100);
            if (dmg1 !== 100) rec.problems.push(`one-line hit dealt ${dmg1}, expected the full 100`);
            boss.hp -= dmg1;
            if (boss.hp !== line1 + 4 - 100) rec.problems.push(`boss HP ${boss.hp} after a 100 hit, expected ${line1 + 4 - 100}`);
            if (cs.bossPhasePending() !== boss) rec.problems.push('a hit across the 66% line did not make the phase due');
            cs.bossAdvance(boss);
            if (boss.bossPhase !== 2) rec.problems.push(`phase ${boss.bossPhase} after one line, expected 2`);
            if (cs.bossPhasePending() === boss) rec.problems.push('phase 2 is due again after one line');
            // Both lines: 4 HP above the 66% line, then a 300-damage hit goes through both (the 33% line too).
            boss.bossPhase = 1; cs.setBossMoves(boss);
            boss.hp = line1 + 4;
            const dmg2 = cs.bossCap(boss, 300);
            if (dmg2 !== 300) rec.problems.push(`two-line hit dealt ${dmg2}, expected the full 300`);
            boss.hp -= dmg2;
            if (cs.bossPhasePending() !== boss) rec.problems.push('a hit across both lines: phase 2 not due');
            cs.bossAdvance(boss);
            if (cs.bossPhasePending() !== boss) rec.problems.push('a hit across both lines: phase 3 not due after phase 2');
            cs.bossAdvance(boss);
            if (boss.bossPhase !== 3) rec.problems.push(`two-line hit ended in phase ${boss.bossPhase}, expected 3`);
            if (cs.bossPhasePending() === boss) rec.problems.push('phase 3 is due again');
            const ids = boss.moves.map(m => m.itemId);
            if (!ids.includes('golf') || ids.includes('timeBomb')) rec.problems.push(`phase 3 loadout not in place: ${ids.join(',')}`);
            // The battle goes on from here: Tyson's APOLOGIZE (a non-damage action), then the rest of the fight (drive) so the record closes.
            await clickWhenReady('[data-action="apologize"]');
            await drive(rec, 60000);
            return { driven: true };
        }));
    }

    async function runEnemyMoves({ enemies = ENEMY_TYPE_IDS, character = 'opal' } = {}) {
        const out = [];
        for (const e of enemies) for (let i = 0; i < enemyMoveList(e).length; i++) out.push(await runEnemyMove(e, i, character));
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
        battle, endBattle, loseBattle, runFraymotif, runAllFraymotifs, runStrife, runAllStrife, runEnemyMove, runEnemyMoves, thresholdCross,
        lastResult: () => lastRecord, snap, leftovers
    };
}
