# Switch game: overview and orchestration

The Switch game is a canvas game in `public/games/switch/`. The reader embeds it through `GameEmbed.astro` (see `docs/centerpiece.md`) or the `/games/character-switch` page, which loads `/games/switch/index.html?seed=...` in an iframe.

The game has four modes: **map** (walking the Derse towers), **battle** (turn-based combat), **dialogue** (talk-to and character-switch conversations) and **minigame** (Nicholas's target game and the logic puzzles). `game.js` owns the canvas and the fixed-step loop. `GameOrchestrator` decides which mode is active.

## Sub-docs

| Area | Doc | Covers |
|------|-----|--------|
| Map: core | `docs/game-switch-map-core.md` | Floor data, world build, map checker, map AI and guards, floor loading, stairs, audio |
| Map: renderer | `docs/game-switch-map-renderer.md` | Canvas drawing, camera, bitmap font |
| Map: characters | `docs/game-switch-map-characters.md` | `GameState`, party, lost pet, inventory, save and load, `MAP_VERSION`, character switching |
| Map: interactions | `docs/game-switch-map-interactions.md` | Player input, chests, boulders, holes, signals and gates, stair walkers |
| Map: quests | `docs/game-switch-map-quests.md` | Quest data, step checks, quest log UI |
| Map: minigames | `docs/game-switch-map-minigames.md` | Nicholas's target game, logic puzzles, endings |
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

- **Classic scripts** (no `type`) define top-level globals that other code uses without importing: `dialogueTalkTo.js` (`DIALOGUES`), `dialogueSwitchCharacter.js` (`SWITCH_DIALOGUES`), `dialogueEncounter.js` (`AGENT_ENCOUNTER_DIALOGUES`), `dialogueSpecial.js` (`SPECIAL_DIALOGUES`), `dialoguePortraitLogic.js` (`DialoguePortraitManager`), `dialogueLogic.js` (`DialogueManager`, its method mixins `dialogueLines.js`, `dialogueComplete.js`, `dialogueMenu.js`, `dialogueSwitch.js`, `dialogueSpecialCases.js`, `dialogueWeapons.js`), `map/mapTargetGame.js` (`NicholasMiniGame`), `map/mapMiniGames.js` (`LogicPuzzleMiniGame`), `map/mapAudio.js` (`AudioManager`), `map/mapRenderer.js` (`GameRenderer`), `bitmapFont.js` (`BitmapFontRenderer`), `battle/battleTextRenderer.js` (`BattleTextRenderer`), `battle/battleAnimations.js` (`BattleAnimations`), and `error-overlay.js`.
- **Module scripts** (`type="module"`) and everything `game.js` imports: `constants.js`, `game.js`, `map/mapCharacters.js`, `map/mapEnding.js`, `battle/battleController.js`, `battle/battleUI.js`, `battle/battleAI.js`, `battle/battleCombatData.js`, `battle/battleUIInput.js`.

Shared stylesheets, in load order: `../../styles.css` (site theme), `css/switch-theme.css`, `battle/battleEffects.css`, `css/switch-base.css`, `css/switch-dialogue.css`, `css/switch-hud.css`, `css/switch-stats.css`, `css/switch-stats-strife.css`, `css/switch-stats-fray.css`, `css/switch-stats-portfolio.css`, `css/switch-menus.css`, `css/switch-alchemy.css`, `css/switch-torrent.css`, `css/switch-strife.css`, `css/switch-battle-fx.css`, `css/switch-battle.css`, `css/switch-battle-party.css`, `css/switch-battle-vial.css`, `css/switch-battle-motion.css`, `css/switch-battle-statfx.css`, `css/switch-battle-strife-fx.css`, `css/switch-fraymotif-fx.css`, `css/switch-ending.css`.

**Theme and stage.** `css/switch-theme.css` is the one theme: variables (`--sw-bg`, `--sw-panel`, `--sw-purple`, `--sw-gold`, `--sw-text`, `--sw-muted`, per-character `--sw-<id>`, `--sw-char` = current player, `--sw-font`, `--sw-fs-title/body/small` = 14/10/8px) and the shared classes `.sw-panel` (2px gold border, inner dark line, no soft shadows), `.sw-button` (dark fill, gold border and text, hover/focus invert), `.sw-nameplate`, `.sw-title`. The menus (Settings, Controls, Stats, Quests) use the shared look in `public/games/shared/menu.css` (`gs-` classes, see `game-shared-menu.md`). The font is self-hosted in `fonts/` (Press Start 2P, OFL licence in `fonts/OFL.txt`) because the CSP allows only `'self'`. Use the classes, not inline styles. Everything sits in `#gameStage`, a fixed 640x480 space that `stageFit.js` scales (integer scale when close to the fit, otherwise the exact fit) inside `#gameFrame`. The canvas, HUD panels, modals and the battle (`#combatUI`, authored at 700x500 and scaled to 0.9143) are all inside it, so they scale together. Mouse code maps clicks with `getBoundingClientRect()`, which already accounts for the scale. The one exception is the dialogue: `#dialogueBox` and the portraits are children of `<body>` and cover the whole window (see `game-switch-dialogue-core.md`).

## Main loop

1. `game.js` `gameLoop()` runs on `requestAnimationFrame`. It steps `update()` at a fixed 60 Hz (accumulator, capped at five steps) and then calls `render()`.
2. `SwitchGame.update()` returns early when the game is not running. It updates the floor banner and any floor transition (`gameStairs.js`). Otherwise it calls `gameOrchestrator.update()`, syncs signals (`map/mapSignals.js`), resets puzzle areas that are out of view (`map/mapPuzzleReset.js`), and tracks the current floor.
3. `GameOrchestrator.update()` gives the logic puzzle or Nicholas minigame first claim. After that it dispatches on `currentMode`: `map` runs `MapOrchestrator.update()`, `battle` runs `BattleOrchestrator.update()`, `dialogue` runs `DialogueOrchestrator.update()`.
4. `render()` draws the map through `GameRenderer` (`map/mapRenderer.js`). Battle and dialogue draw through their DOM UIs.

## Orchestration

`orchestration/BaseOrchestrator.js` is a small event base (`on`, `emit`, `isActive`). Three orchestrators extend it:

- `MapOrchestrator` (`map/MapOrchestrator.js`): player movement, camera, NPC and agent updates, interactions, pet and party following, the stair walkers, and the spire sentries (`map/mapSentries.js`). It emits no events: the encounter and dialogue starts are direct calls.
- `BattleOrchestrator` (`battle/BattleOrchestrator.js`): builds the combatants, starts the battle and emits `battleEnd`.
- `DialogueOrchestrator` (`dialogue/DialogueOrchestrator.js`): drives dialogue lines and the menu, emits `dialogueEnd` and `minigameRequested`.

`GameOrchestrator` (`orchestration/GameOrchestrator.js`) creates all three and wires their events to mode changes:

- `switchToMapMode`, `switchToBattleMode(agent)`, `switchToDialogueMode(npcId)`, `switchToEncounterDialogueMode(agent)`, `showInteractionMenu(npcId)`, `onMinigameRequested(targetChar)`.
- `onCombatEnded(result)` applies XP (`awardXP`, `levelUp`), records boss results, and returns to the map. `awardXP` levels up in a loop, so one win can add several levels (XP is cumulative and the overflow carries over).
- `switchCharacter(characterId)`.

Events emitted (listen with `on(name, fn)`):

- `MapOrchestrator`: `combatTriggered`, `dialogueRequested`, `questCompleted`, `playerMoved`.
- `BattleOrchestrator`: `battleEnd` (`{ won, resetOnly, summary }`).
- `DialogueOrchestrator`: `dialogueEnd`, `minigameRequested` (the target character).
- `GameOrchestrator`: `modeChanged` (`map`, `battle`, `dialogue`).

The encounter path is: map AI sees the player → `SwitchGame.startAgentCombat()` (`gameAgents.js`) → `GameOrchestrator.onCombatTriggered()` → `switchToBattleMode()` → `BattleOrchestrator.startBattle()` → `BattleController.startAgentCombat()`. Battle ends when `BattleController.endCombat()` calls `battleOrchestrator.endBattle()`, which emits `battleEnd` to `onCombatEnded()`.

## Mixin pattern

Large classes are split across files without changing `this`. Each helper file exports a plain object of methods, and the host file mixes it in with `Object.assign(Host.prototype, ...)`. Method names and `this` binding stay the same, so callers do not change.

| Host | Host file | Mixin files | Assembled at |
|------|-----------|-------------|--------------|
| `SwitchGame` | `game.js` | `gameInput.js`, `gameMenus.js`, `gameWorld.js`, `gameStairs.js`, `gameAgents.js`, `gameCharacters.js`, `gameUI.js`, `gameDialogue.js`, `gameMiniGames.js` | `game.js` bottom |
| `PokemonCombatSystem` | `battle/battleCombat.js` | `battleCombatDamage.js`, `battleCombatMoves.js`, `battleCombatStrife.js`, `battleCombatStrifeStatus.js`, `battleCombatEndTurn.js`, `battleCombatTurns.js`, `battleCombatSquad.js` | `battleCombat.js` bottom |
| `MapCharacterStatsUI` | `map/mapCharacterStatsUI.js` | `map/mapStatsAreas.js` (its area modules `mapStatsStrife.js`, `mapStatsFray.js` and `mapStatsPortfolio.js` are plain functions it calls, not mixins) | `mapCharacterStatsUI.js` bottom |
| `BattleUI` | `battle/battleUI.js` | `battleUIPanels.js`, `battleUIBadges.js`, `battleUIFraymotif.js`, `battleUILog.js`, `battleUIAnimations.js`, `battleUIHandlers.js`, `battleUIEffects.js`, `battleUIVictory.js`, `battleUIPotions.js`, `battleUIParty.js` | `battleUI.js` bottom |

Shared constants and helpers that more than one mixin needs go in a `*Shared.js` file (`battleCombatShared.js`, `battleUIShared.js`) rather than in the host.

**File size rule:** keep source files under about 1000 lines. When a file grows past that, split it into a host file plus mixins (or a new module) as above.

## File map: game shell and orchestration

| File | What it does |
|------|--------------|
| `index.html` | The game page. Canvas `#gameCanvas` (640x480), HUD, the settings host `#settingsModal` (Settings, Controls and the reset question are built inside it), quest and stats windows, and the script list above. `gameKeys.js` is the first module script. |
| `game.js` | `SwitchGame`: constructor (creates every subsystem), `update`, `render`, `gameLoop`. Mixes in the `game*.js` helpers. |
| `gameKeys.js` | The player's keys: the table of controls (`CONTROLS`, `TRICKS`), the saved set (`switchControls`), the key translation (a capture listener on window that turns the player's key into the table's key before the game sees it), `capture()` for the Controls page, and `fill()` / `fillPlain()` for texts that name a key (`window.swKeys` for the classic scripts). Loads in Node. |
| `gameInput.js` | Keyboard and canvas click handling (`handleKeyPress`, `handleCanvasClick`, interact and party keys), the audio unlock on the first key, and the G Alchemizer (`tryOpenAlchemizer`). |
| `gameMenus.js` | The menus (mixin): the Settings host, the Controls page, the Stats window and the Quest Log. C, E and Q open their pages in play and from one another; Back goes to where the page was opened from (`menuView`, `menuFrom`). Also the reset question (`resetGame`). See `game-shared-menu.md`. |
| `gameWorld.js` | Builds the world (`initializeMap` via `buildMap`), chest and map-state save and restore, floor lookup, signal latch and gate refresh. |
| `gameStairs.js` | Stair checks, floor fade transitions, warping to the partner stair, floor banner. The spire refusal is silent (sentries stand guard; the three spire states are in `map/mapSentries.js`). |
| `map/mapSentries.js` | The three spire states (`spireState`: closed until Opal's quest is complete, then closed to Opal until Alexis has talked to her, then open) and `MapSentries`: the two spire sentries on 2F while the player is barred: solid guards, SPACE to fight, replacement walks in from off the map, `noteTalk` sets `alexisMetOpalAfterQuest`; built in `game.js`, updated by `MapOrchestrator`. |
| `map/mapLine.js` | The party line: the player's trail (`recordTrail`, `clearTrail`), `followerList`, `lineSlots` and `computeLineSlots` (one place per follower, computed once per frame). See `docs/game-switch-map-towers.md`, "The party". |
| `map/mapOverlap.js` | Player collision with the walk-out rule (mixed into `MapInteractions`) and `separateAfterSwitch` (the character you leave steps off the new player). |
| `map/mapGridMove.js` | Grid movement: one tile per step (`player.step`), turn-on-tap, grid snap, boulder pushing with `canPushBoulders` (mixed into `MapInteractions`). |
| `map/mapPuzzleReset.js` | Puzzle areas: `resetPuzzlesOutOfView(game)` rolls the loose boulders of each area that is out of view back home (not the ones on a plate). Called every tick from `update()`. See `docs/game-switch-map-interactions.md`. |
| `gameAgents.js` | Bridge from map guards to combat (`startAgentCombat`) and battle calls forwarded to `BattleController`. |
| `gameCharacters.js` | Character switching, switch rules (including Victor's ending), character theme application. |
| `gameUI.js` | Floating text, inventory and quest HUD, Alchemizer HUD button, the conversation menu's hint. The conversation menu: `renderMenu`, mouse listeners, and `confirmInteractionMenu()`, which SPACE and a mouse click both use so an option that ends the conversation also returns the game to map mode. |
| `gameDialogue.js` | Dialogue UI glue: show dialogue, interaction menu, start, advance and close. |
| `gameMiniGames.js` | Nicholas minigame and logic puzzle start, completion and result dialogue. |
| `constants.js` | `GAME_CONSTANTS` (tile size, timings, ranges), aspect colours, character to aspect map, `getInteractionRange()`, and the `DEBUG` flag with `debugLog()` (off by default). |
| `error-overlay.js` | Classic script. Shows uncaught errors in `#errorMessage` so a black screen is diagnosable. |
| `orchestration/BaseOrchestrator.js` | Event base class for the three orchestrators. |
| `orchestration/GameOrchestrator.js` | Mode switching, event wiring, save, load, reset, XP and level-up, boss tracking. |
| `css/switch-theme.css` | The theme: variables, font-face, `.sw-panel`, `.sw-button`, `.sw-nameplate`. |
| `css/switch-base.css` | Page layout, scaled stage and canvas, the gear's place and the settings host. |
| `css/switch-dialogue.css` | Dialogue box, name plate, portraits, interaction menu. |
| `css/switch-hud.css` | Inventory, current quest and abilities panels. |
| `css/switch-ending.css` | Ending overlays, themed fallback title card and end card. |
| `stageFit.js` | Scales `#gameStage` to the window. With touch on, it fits the stage into the room the controls leave and sets `sw-upright` or `sw-sideways` on `<html>`. |
| `touchText.js` | `TOUCH` (is this a touch screen) and the words Click or Tap. The pages that the Black King game shows too import this, never `gameKeys.js`, which would translate that game's keys. |
| `touchControls.js` | On-screen D-pad, A, B and pill buttons for touch screens, built into `#touchControls` (see "Touch / phones"). Classic script, loaded after `stageFit.js`. |
| `css/switch-touch.css` | Touch layout and button styles, all scoped to `html.sw-touch`. |
| `fonts/` | Self-hosted Press Start 2P. |
| `css/switch-menus.css` | Quest log panel and the quest chain list. |
| `css/switch-alchemy.css` | The Alchemizer window (Sburb-style tab, toolbar and three panels, in `--sburb-font`) and its HUD button. |
| `css/switch-torrent.css` | The gristTorrent view of the grist caches (peer columns, tiles, transfer table), in the character window's Grist area and the Alchemizer's Grist Cache page. |
| `map/mapGristTorrent.js` | `gristTorrentEl(gameState)` (the view) and `refreshGristTorrents()` (called by `game.js` while transfers run). Drag and click to send grist between players. |
| `map/mapGrist.js` | The 21 grist types (`GRIST_TYPES`), the per-player cache table (`GRIST_CACHES`), the potions (`POTIONS`), grist formatting, the comic's starting grist and the `SWITCH_GRIST` message, and their `GameState` methods. See `game-switch-map-characters.md`. |
| `map/mapGristTransfers.js` | Grist downloads between players (`gristTransferMethods`): start, pause, cancel, the per-frame move (`tickGristTransfers`, called by `game.js`) and save loading. See `game-switch-map-characters.md`. |
| `map/mapAlchemy.js` | Isabela's alchemy: the kit, her axes, the `&&`/`||` recipes, punched cards (`punchCard`), alchemizing cards (`alchemizeCards`, duplicates), and who holds which weapon (`getEquippedWeapon`, `getWeaponDeck`). `GameState` methods. See `game-switch-map-characters.md`. |
| `map/sylladex/modi.js` | Sylladex tables, pure: every character's gate (`SYLLADEX_GATE`), the ring length (`SYLLADEX_CAPACITY`, from each character's grid `SYLLADEX_GRID`), `HAND_SIZE`, and the gate colours (`SYLLADEX_PALETTES`). See `game-switch-map-sylladex.md`. |
| `map/sylladex/binary.js` | The binary + logic gate rules, pure: the truth tables, `slotCheck`, the deck actions (captchalogue, fetch, swap), the getting-items `pickup`, the seed, and the log line. |
| `map/sylladex/checkBinaryModus.mjs` | Checker for the gate rules and random play (`node map/sylladex/checkBinaryModus.mjs`; the `modus` suite). |
| `map/sylladex/items.js` | Sylladex item catalogue (`SYLLADEX_ITEMS`: names, descriptions, heal, JUJU) and each character's starting deck (`START_DECKS`). |
| `map/sylladex/sylladexState.js` | `sylladexMethods`, mixed into `GameState`: the decks, `sylladexView`, `sylladexPreview`, `sylladexAction`, `captchalogue`, `canFetch`, `fetchBlockReason`, `canUseItem`, and the save, load and migration of the decks. |
| `map/sylladex/ui/index.js` | `sylladexPageFor(charId)`: every character's page (`binaryPage.js`). |
| `map/sylladex/ui/binaryPage.js` | The sylladex page: scene, slot grid with wires, hands, status and log, the modus card's back, Isabela's recipe back and cookbook. |
| `map/sylladex/ui/binaryParts.js` | The page's pieces: slot and hand cards, the gate line, the wire layer, the truth table and the backs. |
| `map/sylladex/ui/kit.js` | The shared sylladex look: captchalogue cards (`captchaCard`), the page frame (`pageFrame`), modus badges (`modusBadge`), pixel buttons (`pixelButton`) and the palettes (`PALETTES`). See `game-switch-map-sylladex.md`, "Look". |
| `map/pairDeck.js` | Isabela's side on `GameState` (`pairDeckMethods`): her tokens on the AND deck, fetchable cards (the names the Alchemizer and battle call), pickups, the axe move to her specibus. |
| `map/mapAlchemy.js` | Alchemy: the kit, crafted and found items, `RECIPES`, `findRecipe` (also used by Isabela's recipe back). |
| `map/mapFloorItems.js` | Floor items: seeds `gameState.floorItems` from the floors' `items` lists, SPACE pickup (`floorItemInteraction`), the drop spot for spills and drops, and the card drawing (`MapFloorItems.draw`). See `game-switch-map-sylladex.md`. |
| `map/mapStatsAreas.js` | Mixin for `MapCharacterStatsUI`: the six areas of the character window (E): Stats, Strife Options, Fraymotifs, Sylladex, Strife Portfolio, Grist; the area tabs' keys and the strife portfolio's focus ring. Also `mapItemsPages.js` (Sylladex and Strife Portfolio pages), `mapGristTorrent.js` (Grist, shared with the Alchemizer), `mapStrifeAbilities.js`. |
| `map/mapStatsStrife.js` | `strifeAreaEl`: the Strife Options area of the character window (battle art buttons, description bar). See `game-switch-map-characters.md`. |
| `map/mapStatsFray.js` | `fraymotifAreaEl`: the Fraymotifs area of the character window (battle look, charge meter, description bar). |
| `map/mapStatsPortfolio.js` | `portfolioAreaEl`: the Strife Portfolio area, a wrapper around `strifePageEl` in `mapItemsPages.js`. |
| `map/mapStrife.js` | Strife data (no DOM): each weapon's kind and picture, `strifeDeck`, `strifeCards`, `captchaCode`. |
| `map/mapStrifeBridge.js` | Sends the strife portfolio to the comic page and takes its primary-weapon pick (refused during a strife). |
| `map/mapStrifeFolio.js` | The strife portfolio of the character window: a 1:1 copy of the site's open rage folio. |
| `map/mapStrifeUI.js` | Shared DOM builders for the character window and the Alchemizer: the strife portfolio (via `mapStrifeFolio.js`), captcha cards, grist chips. |
| `css/switch-strife.css` | Styles for the shared strife and captcha parts. |
| `map/mapAlchemizerUI.js` | `MapAlchemizerUI`: the Alchemizer window, its state, keys and actions. The map pauses while it is open. |
| `map/mapAlchemizerRender.js` | Mixin for `MapAlchemizerUI`: the toolbar (`TOOLS`), tab, keyboard registry, message line and shared pieces (picture squares, punched cards). |
| `map/mapAlchemizerPages.js` | Mixin for `MapAlchemizerUI`: the three pages (Grist Cache, Punch Designix, Alchemiter), each three panels. |
| `images/sburb/` | Flat SVG pictures for the Alchemizer: the blank card, the Perfectly Generic Object, the kit items and the potions. No inline styles (CSP). `images/sburb/ui/` holds the window chrome cut from the reference image (PNG). |
| `map/mapAxePickUI.js` | `MapAxePickUI`: the "Which axe?" list Alexis picks from when Isabela hands her an axe (`game-switch-dialogue-content.md`). The map pauses while it is open. |
| `css/switch-stats.css` | The character window (E): header, area tabs, the portrait panel and the wide pages, the Stats area, plus the look of the Sylladex and Grist pages. |
| `css/switch-stats-strife.css` | The Strife Options area of the character window. |
| `css/switch-stats-fray.css` | The Fraymotifs area of the character window. |
| `css/switch-stats-portfolio.css` | The Strife Portfolio area of the character window. |
| `css/switch-sylladex-kit.css` | The shared sylladex look (class prefix `syl-kit-`): the captchalogue card, the page frame, the badges and the pixel buttons.  |
| `css/switch-sylladex-binary.css` | The binary sylladex page (class prefix `syl-bin-`), loaded after the kit sheet. |
| `battle/fraymotifStyle.js` | `paintFraymotifButton`: the Fraymotif button in its caster's aspect colours (`ASPECT_PALETTES` in `constants.js`), split diagonally for a joint fraymotif. Used by the battle menu and `map/mapStatsFray.js`. See `docs/game-switch-battle-fraymotifs.md`. |
| `css/switch-battle.css` | Static battle layout (field, HP bars, action menu, log, Fraymotif menu, tooltip). See `docs/game-switch-battle-ui.md`. |
| `css/switch-battle-party.css` | Party / squad view of the battle (cards, highlights, banner). See `docs/game-switch-battle-ui.md`. |
| `css/switch-battle-fx.css` | Battle feedback effects and stat and status chips. See `docs/game-switch-battle-animations.md`. |
| `TODO.md` | Developer to-do list for the game. Not loaded by the game. |
| `images/`, `audio/` | Sprites, portraits, battle art and music. Assets, not code. |

Working notes in this folder are not part of the game and are not documented here.

## Touch / phones

`touchControls.js` runs when the pointer is coarse (`matchMedia('(pointer: coarse)')`) or the URL has `touch=1`; `touch=0` turns it off. When it runs it adds `sw-touch` to `<html>` and builds `#touchControls`, a fixed layer outside the scaled stage, so the buttons keep real-pixel sizes. Nothing is built on desktop.

- The controls send synthetic `keydown`/`keyup` events on `document`, with the same `key`, `code` and `keyCode` as the keyboard. The game handles them with no touch code of its own. Key mapping: `docs/game-switch-map-interactions.md`.
- D-pad: a held direction sends a repeat `keydown` (`repeat: true`) every 150 ms after a 320 ms delay, so the dialogue menu scrolls like a held key. Other keys send one `keydown` on press and a `keyup` on release.
- Run is a toggle. It holds `ShiftLeft` down (the game reads run from held keys) and direction events carry `shiftKey` while it is on.
- Layout (`stageFit.js`, `css/switch-touch.css`): portrait puts the stage above a 300 px panel (pills in three columns on top, a 174 px D-pad left, A (76 px) and B (62 px) right). Landscape puts the stage between two 150 px columns (pills in two columns and A/B on the right, D-pad left). In portrait, a line at the top says "Turn your phone for a bigger picture" when the screen is at least 720 px tall.
- Texts name the on-screen buttons, not the keys. `gameKeys.js` exports `TOUCH` (the `sw-touch` class is on `<html>`) and `TOUCH_NAMES` (D-pad, A, B, Run, Switch, Alchemy, and so on). `fill()`, and `window.swKeys.fill` for the classic scripts, write `A` for `{interact}` and `D-PAD` for `{move}` when `TOUCH` is on. Fixed texts that name keys check `TOUCH` (or `window.swKeys.touch`) and have a touch version beside the keyboard one.
- The Controls page on a touch screen lists the on-screen buttons (`TOUCH_CONTROLS`, with `label` rows) and the touch tricks (`TOUCH_TRICKS`), instead of the keys. Those rows have no keys to change.
- Open windows (stats, quests, alchemizer, controls, settings): `syncTouchWindow` (`gameUI.js`) puts `sw-window` on `<html>` (and `sw-settings` for the settings panel). The stage then fills its room one way, up to 1.2 times its size, and a finger moves it the other way (`sw-pan`, `#gameContainer` scrolls), so its text can be read. The pills are hidden meanwhile. Sideways the window gets the whole screen except a strip for B. Every window starts at its top left corner.
- Dialogue, upright: the text box is as wide as the screen and stands right above the D-pad, and the speaker's portrait stands on it. Sideways: the big portraits of `css/switch-dialogue.css` stay, and the box reaches to the column of A. While someone talks only the needed buttons are shown (`css/switch-touch.css`). The longest line of the game fits on a 320 px phone. A tap on the box goes on, like A.
- Battle: the text of an option is a child of `<body>` at a readable size (`tooltipElement` in `battle/battleUIBadges.js`), not part of the small picture. It stands below the options (upright) or beside them (sideways) and lets taps through.
- When the page loses the focus the buttons let go: Run turns off and the D-pad's direction ends.
- `?return=<comic path>` (set by `GameEmbed.astro`'s "Tap to play") adds a "Back to comic" pill. Only same-origin paths starting with `/` are accepted. `?next=<comic path>` is the page `window.swGameComplete()` goes to when the game runs on its own page.
- Not in the game yet: nothing posts `gameComplete`, so `swGameComplete()` has no caller. Its parent branch posts the message when the game is in an iframe.

## Where the save lives

Progress is stored in `localStorage` under `switchGameState` (see `game-switch-map-characters.md`). Audio settings (music and sound effects volume, mute) are stored under `switchAudioSettings`, and the controls under `switchControls` (only what differs from the defaults). The ending reads the reader's progress keys (`progress:visited-series-1`, `progress:series-1`) from `game-switch-map-minigames.md`'s ending section.

## Tests and checks

- `node map/checkMap.mjs` (from `public/games/switch`) verifies the towers map. See `docs/game-switch-map-core.md`.
- `npm run test:switch -- <suite>` runs the auto tests (smoke, fraymotifs, strife, enemy-moves, ai, map, endings) against debug mode (`?debug=1`, `window.SwitchDebug`). See `docs/game-switch-debug.md`.
- Dialogue content is checked by playing the game.
