# Switch game: overview and orchestration

The Switch game is a canvas game in `public/games/switch/`. The reader embeds it through `GameEmbed.astro` (see `docs/centerpiece.md`) or the `/games/character-switch` page, which loads `/games/switch/index.html?seed=...` in an iframe.

The game has four modes: **map** (walking the Derse towers), **battle** (turn-based combat), **dialogue** (talk-to and character-switch conversations) and **minigame** (Nicholas's click game and the logic puzzles). `game.js` owns the canvas and the fixed-step loop. `GameOrchestrator` decides which mode is active.

## Sub-docs

| Area | Doc | Covers |
|------|-----|--------|
| Map: core | `docs/game-switch-map-core.md` | Floor data, world build, map checker, map AI and guards, floor loading, stairs, audio |
| Map: renderer | `docs/game-switch-map-renderer.md` | Canvas drawing, camera, bitmap font |
| Map: characters | `docs/game-switch-map-characters.md` | `GameState`, party, lost pet, inventory, save and load, `MAP_VERSION`, character switching |
| Map: interactions | `docs/game-switch-map-interactions.md` | Player input, chests, boulders, holes, signals and gates, stair walkers |
| Map: quests | `docs/game-switch-map-quests.md` | Quest data, step checks, quest log UI |
| Map: minigames | `docs/game-switch-map-minigames.md` | Nicholas's click game, logic puzzles, endings |
| Battle: core | `docs/game-switch-battle-core.md` | `BattleOrchestrator`, `BattleController`, `BattleState`, enemy AI, battle audio, agent bridge |
| Battle: combat | `docs/game-switch-battle-combat.md` | `PokemonCombatSystem`, stats, turns, strife, end of turn, combat data |
| Battle: fraymotifs | `docs/game-switch-battle-fraymotifs.md` | The 35 Fraymotifs and how they execute |
| Battle: UI | `docs/game-switch-battle-ui.md` | `BattleUI`, panels, input, log, text renderer |
| Battle: animations | `docs/game-switch-battle-animations.md` | Intro, attack and damage animations, feedback effects, battle CSS |
| Dialogue: core | `docs/game-switch-dialogue-core.md` | `DialogueOrchestrator`, `DialogueManager`, portraits, the NPC dialogue methods |
| Dialogue: content | `docs/game-switch-dialogue-content.md` | Talk-to, switch, encounter and special dialogue data |
| Map towers design | `docs/game-switch-map-towers.md` | The map format, `buildMap()` contract, progression and item placement |
| Map plan | `docs/switch-map-plan/` | The rendered floor plan and how to regenerate it |
| Debug and tests | `docs/game-switch-debug.md` | Debug mode, `window.SwitchDebug`, the panel and the `test:switch` runner |

## Loading and script types

`index.html` loads two kinds of script:

- **Classic scripts** (no `type`) define top-level globals that other code uses without importing: `dialogueTalkTo.js` (`DIALOGUES`), `dialogueSwitchCharacter.js` (`SWITCH_DIALOGUES`), `dialogueEncounter.js` (`AGENT_ENCOUNTER_DIALOGUES`), `dialogueSpecial.js` (`SPECIAL_DIALOGUES`), `dialoguePortraitLogic.js` (`DialoguePortraitManager`), `dialogueLogic.js` (`DialogueManager`), `map/mapMiniGames.js` (`NicholasMiniGame`, `LogicPuzzleMiniGame`), `map/mapAudio.js` (`AudioManager`), `map/mapRenderer.js` (`GameRenderer`), `bitmapFont.js` (`BitmapFontRenderer`), `battle/battleTextRenderer.js` (`BattleTextRenderer`), `battle/battleAnimations.js` (`BattleAnimations`), and `error-overlay.js`.
- **Module scripts** (`type="module"`) and everything `game.js` imports: `constants.js`, `game.js`, `map/mapCharacters.js`, `map/mapEnding.js`, `battle/battleController.js`, `battle/battleUI.js`, `battle/battleAI.js`, `battle/battleCombatData.js`, `battle/battleUIInput.js`.

Shared stylesheets, in load order: `../../styles.css` (site theme), `css/switch-theme.css`, `battle/battleEffects.css`, `css/switch-base.css`, `css/switch-dialogue.css`, `css/switch-hud.css`, `css/switch-stats.css`, `css/switch-menus.css`, `css/switch-battle.css`, `css/switch-battle-fx.css`, `css/switch-ending.css`.

**Theme and stage.** `css/switch-theme.css` is the one theme: variables (`--sw-bg`, `--sw-panel`, `--sw-purple`, `--sw-gold`, `--sw-text`, `--sw-muted`, per-character `--sw-<id>`, `--sw-char` = current player, `--sw-font`, `--sw-fs-title/body/small` = 14/10/8px) and the shared classes `.sw-panel` (2px gold border, inner dark line, no soft shadows), `.sw-button` (dark fill, gold border and text, hover/focus invert), `.sw-range`, `.sw-confirm` (the in-game confirm used by Restart), `.sw-nameplate`, `.sw-title`. The font is self-hosted in `fonts/` (Press Start 2P, OFL licence in `fonts/OFL.txt`) because the CSP allows only `'self'`. Use the classes, not inline styles. Everything sits in `#gameStage`, a fixed 640x480 space that `stageFit.js` scales (integer scale when close to the fit, otherwise the exact fit) inside `#gameFrame`. The canvas, dialogue, HUD panels, modals and the battle (`#combatUI`, authored at 700x500 and scaled to 0.9143) are all inside it, so they scale together. Mouse code maps clicks with `getBoundingClientRect()`, which already accounts for the scale.

## Main loop

1. `game.js` `gameLoop()` runs on `requestAnimationFrame`. It steps `update()` at a fixed 60 Hz (accumulator, capped at five steps) and then calls `render()`.
2. `SwitchGame.update()` returns early when the game is not running. It updates the floor banner and any floor transition (`gameStairs.js`). Otherwise it calls `gameOrchestrator.update()`, syncs signals (`map/mapSignals.js`), and tracks the current floor.
3. `GameOrchestrator.update()` gives the logic puzzle or Nicholas minigame first claim. After that it dispatches on `currentMode`: `map` runs `MapOrchestrator.update()`, `battle` runs `BattleOrchestrator.update()`, `dialogue` runs `DialogueOrchestrator.update()`.
4. `render()` draws the map through `GameRenderer` (`map/mapRenderer.js`). Battle and dialogue draw through their DOM UIs.

## Orchestration

`orchestration/BaseOrchestrator.js` is a small event base (`on`, `emit`, `isActive`). Three orchestrators extend it:

- `MapOrchestrator` (`map/MapOrchestrator.js`): player movement, camera, NPC and agent updates, interactions, pet and party following, and the stair walkers. It emits `combatTriggered`, `dialogueRequested`, `questCompleted`.
- `BattleOrchestrator` (`battle/BattleOrchestrator.js`): builds the combatants, starts the battle and emits `battleEnd`.
- `DialogueOrchestrator` (`dialogue/DialogueOrchestrator.js`): drives dialogue lines and the menu, emits `dialogueEnd` and `minigameRequested`.

`GameOrchestrator` (`orchestration/GameOrchestrator.js`) creates all three and wires their events to mode changes:

- `switchToMapMode`, `switchToBattleMode(agent)`, `switchToDialogueMode(npcId)`, `switchToEncounterDialogueMode(agent)`, `switchToMinigameMode(gameType)`.
- `onCombatEnded(result)` applies XP (`awardXP`, `levelUp`), records boss results, and returns to the map. `awardXP` levels up in a loop, so one win can add several levels (XP is cumulative and the overflow carries over).
- `saveGame`, `loadGame`, `resetGame`, `switchCharacter`, `unlockCharacter`.

Events emitted (listen with `on(name, fn)`):

- `MapOrchestrator`: `combatTriggered`, `dialogueRequested`, `questCompleted`, `playerMoved`.
- `BattleOrchestrator`: `battleStart`, `battleEnd`.
- `DialogueOrchestrator`: `dialogueStart`, `encounterDialogueStart`, `minigameRequested`, `dialogueEnd`.
- `GameOrchestrator`: `modeChanged` (`map`, `battle`, `dialogue`, `minigame`), `characterSwitched`, `characterUnlocked`, `gameSaved`, `gameLoaded`, `gameReset`, `combatStarted`, `combatEnded`, `dialogueStarted`, `dialogueEnded`, `questCompleted`.

The encounter path is: map AI sees the player → `SwitchGame.startAgentCombat()` (`gameAgents.js`) → `GameOrchestrator.onCombatTriggered()` → `switchToBattleMode()` → `BattleOrchestrator.startBattle()` → `BattleController.startAgentCombat()`. Battle ends when `BattleController.endCombat()` calls `battleOrchestrator.endBattle()`, which emits `battleEnd` to `onCombatEnded()`.

## Mixin pattern

Large classes are split across files without changing `this`. Each helper file exports a plain object of methods, and the host file mixes it in with `Object.assign(Host.prototype, ...)`. Method names and `this` binding stay the same, so callers do not change.

| Host | Host file | Mixin files | Assembled at |
|------|-----------|-------------|--------------|
| `SwitchGame` | `game.js` | `gameInput.js`, `gameWorld.js`, `gameStairs.js`, `gameAgents.js`, `gameCharacters.js`, `gameUI.js`, `gameDialogue.js`, `gameMiniGames.js` | `game.js` bottom |
| `PokemonCombatSystem` | `battle/battleCombat.js` | `battleCombatDamage.js`, `battleCombatMoves.js`, `battleCombatStrife.js`, `battleCombatStrifeStatus.js`, `battleCombatEndTurn.js`, `battleCombatTurns.js` | `battleCombat.js` bottom |
| `BattleUI` | `battle/battleUI.js` | `battleUIPanels.js`, `battleUIBadges.js`, `battleUIFraymotif.js`, `battleUILog.js`, `battleUIAnimations.js`, `battleUIHandlers.js`, `battleUIEffects.js` | `battleUI.js` bottom |

Shared constants and helpers that more than one mixin needs go in a `*Shared.js` file (`battleCombatShared.js`, `battleUIShared.js`) rather than in the host.

**File size rule:** keep source files under about 1000 lines. When a file grows past that, split it into a host file plus mixins (or a new module) as above.

## File map: game shell and orchestration

| File | What it does |
|------|--------------|
| `index.html` | The game page. Canvas `#gameCanvas` (640x480), HUD, settings, quest and stats modals, and the script list above. |
| `game.js` | `SwitchGame`: constructor (creates every subsystem), `update`, `render`, `gameLoop`. Mixes in the `game*.js` helpers. |
| `gameInput.js` | Keyboard and canvas click handling (`handleKeyPress`, `handleCanvasClick`, interact and party keys). |
| `gameWorld.js` | Builds the world (`initializeMap` via `buildMap`), chest and map-state save and restore, floor lookup, signal latch and gate refresh. |
| `gameStairs.js` | Stair checks, floor fade transitions, warping to the partner stair, floor banner. |
| `gameAgents.js` | Bridge from map guards to combat (`startAgentCombat`) and battle calls forwarded to `BattleController`. |
| `gameCharacters.js` | Character switching, switch rules (including Victor's ending), character theme application. |
| `gameUI.js` | Floating text, inventory and quest HUD, settings panel, in-game menu. |
| `gameDialogue.js` | Dialogue UI glue: show dialogue, interaction menu, start, advance and close. |
| `gameMiniGames.js` | Nicholas minigame and logic puzzle start, completion and result dialogue. |
| `constants.js` | `GAME_CONSTANTS` (tile size, timings, ranges), aspect colours, character to aspect map, `getInteractionRange()`, and the `DEBUG` flag with `debugLog()` (off by default). |
| `error-overlay.js` | Classic script. Shows uncaught errors in `#errorMessage` so a black screen is diagnosable. |
| `orchestration/BaseOrchestrator.js` | Event base class for the three orchestrators. |
| `orchestration/GameOrchestrator.js` | Mode switching, event wiring, save, load, reset, XP and level-up, boss tracking. |
| `css/switch-theme.css` | The theme: variables, font-face, `.sw-panel`, `.sw-button`, `.sw-range`, `.sw-confirm`, `.sw-nameplate`. |
| `css/switch-base.css` | Page layout, scaled stage and canvas, settings panel. |
| `css/switch-dialogue.css` | Dialogue box, name plate, portraits, interaction menu. |
| `css/switch-hud.css` | Inventory, current quest and abilities panels. |
| `css/switch-ending.css` | Ending overlays, themed fallback title card and end card. |
| `stageFit.js` | Scales `#gameStage` to the window. |
| `fonts/` | Self-hosted Press Start 2P. |
| `css/switch-menus.css` | Quest log panel and the quest chain list. |
| `css/switch-stats.css` | Character stats panel (covers the stage). |
| `css/switch-battle.css` | Static battle layout (field, HP bars, action menu, log, Fraymotif menu, tooltip). See `docs/game-switch-battle-ui.md`. |
| `css/switch-battle-fx.css` | Battle feedback effects and stat and status chips. See `docs/game-switch-battle-animations.md`. |
| `TODO.md` | Developer to-do list for the game. Not loaded by the game. |
| `images/`, `audio/` | Sprites, portraits, battle art and music. Assets, not code. |

Working notes in this folder are not part of the game and are not documented here.

## Where the save lives

Progress is stored in `localStorage` under `switchGameState` (see `game-switch-map-characters.md`). Audio settings are stored under `switchAudioSettings`. The ending reads the reader's progress keys (`progress:visited-series-1`, `progress:series-1`) from `game-switch-map-minigames.md`'s ending section.

## Tests and checks

- `node map/checkMap.mjs` (from `public/games/switch`) verifies the towers map. See `docs/game-switch-map-core.md`.
- `npm run test:switch -- <suite>` runs the auto tests (smoke, fraymotifs, strife, enemy-moves, ai, map, endings) against debug mode (`?debug=1`, `window.SwitchDebug`). See `docs/game-switch-debug.md`.
- Dialogue content is checked by playing the game.
