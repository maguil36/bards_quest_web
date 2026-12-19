// debugCore.js: SwitchDebug map and state tools (teleport, switching, unlocks, quests, items, god, seed, clock) on the game's real objects.
import { CHARACTERS } from '../map/mapCharacters.js';
import { GRIST_TYPES, GRIST_CAP, GRIST_CACHES, GRIST_PLAYERS, POTION_IDS, POTION_MAX, gristLimit } from '../map/mapGrist.js';
import { CHARACTER_QUESTS } from '../map/mapQuestData.js';
import { GAME_CONSTANTS } from '../constants.js';
import { sleep, frames, pollUntil, mulberry32 } from './debugUtil.js';

export function createCore(game) {
    const gs = game.gameState;
    const t = game.tileSize;
    const flags = { god: false, noEncounters: false, seed: null };
    let realRandom = null;

    // ---- Debug clock: lets a screenshot harness freeze requestAnimationFrame time and step it by hand ----
    const clock = { on: false, frozen: null, offset: 0, realNow: null, realRaf: null };
    const vnow = () => (clock.frozen !== null ? clock.frozen : clock.realNow() + clock.offset);
    function installClock() {
        if (clock.on) return;
        clock.on = true;
        clock.realNow = performance.now.bind(performance);
        clock.realRaf = window.requestAnimationFrame.bind(window);
        performance.now = vnow;
        window.requestAnimationFrame = (cb) => clock.realRaf(() => cb(vnow()));
    }
    function uninstallClock() {
        if (!clock.on) return;
        performance.now = clock.realNow;
        window.requestAnimationFrame = clock.realRaf;
        clock.on = false;
        clock.frozen = null;
    }

    const core = {
        game,
        flags,
        clock: {
            install: installClock,
            uninstall: uninstallClock,
            now: () => performance.now(),
            freezeAt(v) { installClock(); clock.frozen = v; },
            resume() { if (clock.frozen !== null) { clock.offset = clock.frozen - clock.realNow(); clock.frozen = null; } },
            isFrozen: () => clock.frozen !== null
        },

        // Resolves when sprites are loaded and the main loop runs.
        whenReady() {
            return pollUntil(() => game.spritesLoaded && game.gameOrchestrator && game.currentFloor, 20000).then((r) => {
                if (!r.ok) throw new Error('game did not finish loading');
                return true;
            });
        },

        floors() {
            return game.rooms.map((f) => ({
                id: f.id, label: f.label, name: f.name,
                width: f.width, height: f.height, world: { x: f.x, y: f.y },
                stairs: game.stairs.filter((s) => s.floor === f.id).map((s) => ({ x: s.x / t - f.x, y: s.y / t - f.y, to: s.to })),
                guards: game.agents.filter((a) => a.floor === f.id).length
            }));
        },

        mode() {
            if (game.transition) return 'transition';
            if (game.endingPending || game.awaitingEnding || !game.isGameRunning) return 'ending';
            return game.gameOrchestrator.currentMode;
        },

        // Where the player is. Tile coordinates are local to the floor (the ASCII grid row and column).
        where() {
            const p = game.player;
            const cx = p.x + p.width / 2;
            const cy = p.y + p.height / 2;
            const floor = game.getFloorAt(cx, cy);
            const wx = Math.floor(cx / t);
            const wy = Math.floor(cy / t);
            return {
                floor: floor ? floor.id : null, tile: floor ? { x: wx - floor.x, y: wy - floor.y } : null,
                world: { x: wx, y: wy }, px: { x: p.x, y: p.y }, mode: core.mode(), character: gs.currentCharacter,
                currentFloor: game.currentFloor ? game.currentFloor.id : null, frozen: !!game.playerFrozen
            };
        },

        // Moves the player to a floor-local tile through setCurrentFloor (guards reset, camera snap, floor banner).
        async teleport(floorId, tileX, tileY, opts = {}) {
            const floor = game.rooms.find((f) => f.id === floorId);
            if (!floor) throw new Error(`unknown floor '${floorId}' (${game.rooms.map((f) => f.id).join(', ')})`);
            const mode = core.mode();
            if (mode !== 'map' && mode !== 'transition') throw new Error(`cannot teleport in mode '${mode}'`);
            const wx = opts.world ? tileX : floor.x + tileX;
            const wy = opts.world ? tileY : floor.y + tileY;
            if (wx < floor.x || wy < floor.y || wx >= floor.x + floor.width || wy >= floor.y + floor.height) {
                throw new RangeError(`tile ${tileX},${tileY} is outside ${floorId} (${floor.width}x${floor.height})`);
            }
            const p = game.player;
            game.transition = null;
            game.playerFrozen = false;
            p.x = wx * t;
            p.y = wy * t;
            p.isMoving = false;
            p.animationFrame = 0;
            if (!opts.trigger) game.refusedStair = game.stairs.find((s) => s.x === wx * t && s.y === wy * t) || null;
            const from = game.currentFloor;
            game.setCurrentFloor(floor);
            if (from === floor) game.mapInteractions.snapCamera();
            else game.floorBanner = { label: floor.label, name: floor.name, t: 0, duration: GAME_CONSTANTS.FLOOR_BANNER_MS };
            gs.characterPositions[gs.currentCharacter] = { x: p.x, y: p.y };
            gs.save();
            await frames(2);
            const at = core.where();
            const tile = game.mapTiles[wy]?.[wx];
            if (tile !== 0 || game.mapInteractions.solidAt(p.x, p.y, p.width, p.height)) at.blocked = true;
            return at;
        },

        // Real character switch. Unless opts.force === false, the quest step that unlocks them is credited first.
        async switchTo(charId, opts = {}) {
            if (!CHARACTERS[charId]) throw new Error(`unknown character '${charId}'`);
            if (gs.currentCharacter === charId) return { ok: true, already: true, ...core.where() };
            if (opts.force !== false && !gs.canSwitchToCharacter(charId)) core.unlockCharacter(charId);
            const ok = game.gameOrchestrator.switchCharacter(charId);
            await frames(3);
            return { ok, ...core.where(), reason: ok ? undefined : game.getUnlockRequirementMessage(charId) };
        },

        // Credits the quest step that makes `charId` playable (never touches Victor).
        unlockCharacter(charId) {
            const quest = CHARACTER_QUESTS[charId];
            if (!quest) { gs.unlockCharacter(charId); return; }
            const idx = quest.steps.findIndex((s) => s.unlockPlayable === charId);
            const cur = gs.questProgress[charId]?.currentStep || 0;
            core.setQuestStep(charId, Math.max(cur, idx + 1));
        },

        // Every character playable. opts.victor also credits Victor's unlock step.
        unlockAll(opts = {}) {
            for (const id of Object.keys(CHARACTERS)) {
                if (id === 'opal') continue;
                if (id === 'victor' && !opts.victor) continue;
                core.unlockCharacter(id);
            }
            gs.save();
            return [...gs.unlockedCharacters];
        },

        // Every talk-to dialogue counts as done (the 42 interactions toward Victor).
        completeAllDialogues() {
            for (const a of Object.keys(CHARACTERS)) for (const b of Object.keys(CHARACTERS)) if (a !== b) gs.completeDialogue(a, b);
            gs.save();
            return gs.getRemainingInteractionsToFinishGame();
        },

        setQuestStep(charId, step) {
            const quest = CHARACTER_QUESTS[charId];
            if (!quest) throw new Error(`no quest for '${charId}'`);
            const n = Math.max(0, Math.min(quest.steps.length, Math.floor(step)));
            const prog = gs.questProgress[charId] || (gs.questProgress[charId] = { unlocked: true, completed: false, progress: {} });
            quest.steps.slice(0, n).forEach((s) => { if (s.unlockPlayable) { gs.unlockCharacter(s.unlockPlayable); game.questLogic.unlockCharacter(s.unlockPlayable); } });
            prog.currentStep = n;
            prog.unlocked = true;
            prog.completed = n >= quest.steps.length;
            if (prog.completed) gs.completedQuests.add(charId);
            else gs.completedQuests.delete(charId);
            gs.save();
            game.updateQuestUI?.();
            return { charId, step: n, of: quest.steps.length, completed: prog.completed };
        },

        completeQuest(charId) {
            return core.setQuestStep(charId, CHARACTER_QUESTS[charId]?.steps.length ?? 0);
        },

        give(itemId, charId = gs.currentCharacter) {
            const ok = gs.addToInventory(charId, itemId);
            gs.save();
            game.updateInventoryUI?.();
            return ok;
        },

        // Sets one of the 21 grist types (id such as build, ruby, zillium; see GRIST_TYPES in mapGrist.js) in a player's
        // cache to n, clamped to 0..that player's limit (default: the current character).
        setGrist(n, type = 'build', charId = gs.currentCharacter) {
            if (!GRIST_TYPES.some((t) => t.id === type)) return `Unknown grist type: ${type}`;
            if (!GRIST_PLAYERS.includes(charId)) return `Unknown player: ${charId}`;
            gs.grist[charId][type] = Math.max(0, Math.min(gristLimit(charId, type), GRIST_CAP, Math.floor(n)));
            gs.save();
            game.updateInventoryUI?.();
            return gs.grist[charId][type];
        },

        // Changes a player's download speed (grist per second, GRIST_CACHES). Not saved: a reload restores the table.
        setGristSpeed(charId, n) {
            if (!GRIST_CACHES[charId]) return `Unknown player: ${charId}`;
            GRIST_CACHES[charId].speed = Math.max(0, Number(n) || 0);
            return GRIST_CACHES[charId].speed;
        },

        // Changes a player's cache limit: for every grist type, or only `type` (an override in GRIST_CACHES.limits).
        // Not saved: a reload restores the table.
        setGristLimit(charId, n, type) {
            const cache = GRIST_CACHES[charId];
            if (!cache) return `Unknown player: ${charId}`;
            const value = Math.max(0, Math.min(GRIST_CAP, Math.floor(Number(n) || 0)));
            if (type) {
                cache.limits = { ...(cache.limits || {}), [type]: value };
                return cache.limits[type];
            }
            cache.limit = value;
            return cache.limit;
        },

        // Sets every potion (heal, atk, def, spatk, spdef, speed) to n, clamped to 0..POTION_MAX. Redraws an open potion menu.
        setPotions(n) {
            const count = Math.max(0, Math.min(POTION_MAX, Math.floor(n)));
            POTION_IDS.forEach((id) => gs.setPotionCount(id, count));
            gs.save();
            if (game.inCombat && game.battleUI.currentPhase === 'potion') game.battleUI.render();
            return { ...gs.potions };
        },

        // Player cannot drop below 1 HP in battle. The clamp is an accessor on the battler, installed at each startCombat.
        god(on = true) { flags.god = !!on; core.armGod(); return flags.god; },
        armGod() {
            const player = game.combatSystem.player;
            if (!player || Object.getOwnPropertyDescriptor(player, 'hp')?.get) return;
            let hp = player.hp;
            Object.defineProperty(player, 'hp', {
                enumerable: true, configurable: true,
                get: () => hp,
                set: (v) => { hp = flags.god && v < 1 ? 1 : v; }
            });
        },

        // Guards stop spotting the player (and any chase in progress is dropped).
        noEncounters(on = true) {
            flags.noEncounters = !!on;
            if (on) {
                for (const a of game.agents) {
                    if (a.alerted || a.chasing) { a.alerted = false; a.chasing = false; a.encounterStarted = false; }
                }
                game.playerFrozen = false;
            }
            return flags.noEncounters;
        },

        // Fraymotif charge to 1000 (saved, and live when a battle is open).
        fullCharge() {
            const id = gs.currentCharacter;
            gs.characters[id].fraymotifCharge = 1000;
            const cs = game.combatSystem;
            if (game.inCombat && cs.player) {
                cs.player.fraymotifCharge = 1000;
                if (game.battleUI.currentPhase === 'selecting') game.battleUI.render();
            }
            gs.save();
            return 1000;
        },

        // Deterministic Math.random for reproducible battles. seed(null) restores the real one.
        seed(n) {
            if (n === null || n === undefined || n === false) {
                if (realRandom) { Math.random = realRandom; realRandom = null; }
                flags.seed = null;
                return null;
            }
            if (!realRandom) realRandom = Math.random;
            Math.random = mulberry32(n);
            flags.seed = n;
            return n;
        },

        // predicate: function, or a state name: map | battle | dialogue | menu (battle command menu ready) | victory (victory panel open) | idle.
        async waitFor(what, timeoutMs = 10000) {
            const states = {
                map: () => core.mode() === 'map' && !game.showingDialogue,
                battle: () => game.inCombat && game.battleUI.isVisible,
                dialogue: () => game.showingDialogue,
                victory: () => game.battleUI.isVictoryOpen(),
                menu: () => game.inCombat && game.battleUI.isVisible && game.battleUI.currentPhase === 'selecting' && !game.battleUI.buttonCooldownActive,
                idle: () => core.mode() === 'map' && !game.transition && !game.floorBanner
            };
            const fn = typeof what === 'function' ? what : states[what];
            if (!fn) throw new Error(`unknown wait state '${what}' (${Object.keys(states).join(', ')})`);
            const r = await pollUntil(fn, timeoutMs);
            return { ok: r.ok, ms: r.ms };
        },

        sleep
    };
    return core;
}
