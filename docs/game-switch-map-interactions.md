# Switch map: input, interactions, chests, obstacles and signals

Covers everything the player does on the map: keys and clicks, talking and interacting, opening chests, the character-specific obstacles and abilities (rubble, seals, boulders, chasms, teleport, grist), line-of-sight teleport, and the signal system that opens gates.

## How it connects

- `gameInput.js` (a `SwitchGame` mixin) listens for keys and canvas clicks. Keys go to `handleKeyPress`, clicks to `handleCanvasClick`. Clicks are passed to `MapInteractions.handleClickAbility`. Space calls `tryInteract` (talk, open, push, or use an obstacle). `TAB` passes control to the next party member (`map/mapParty.js`); joining and managing the party is in the conversation menu. `C`, `E` and `Q` open Controls, Stats and Quests (`gameMenus.js`), and `Escape` goes back (see "Keys you can change" below).
- `map/mapInteractions.js` `MapInteractions` does the work. `MapOrchestrator.update()` calls `updatePlayerMovement()` (collision and step), `checkForInteractions()` (sets the prompt), and `tryInteract()`.
- Talking to an NPC or agent starts a dialogue through `MapOrchestrator` → `requestDialogue` events → `GameOrchestrator.switchToDialogueMode()` (see `game-switch-dialogue-core.md`).
- Signals (`map/mapSignals.js`) are updated every frame by `game.signals.sync()` and decide which gates are open. Gates block the player's movement through `isBlocked()` and `checkCollision()`.
- Chest states are saved with `saveChestStates()` and restored with `restoreChestStates()` (both in `gameWorld.js`). Opened chests stay opened after a reload.

## Keys and clicks

| Input | What happens |
|-------|--------------|
| Arrow keys or `WASD` | Move one tile at a time (see Movement below). Up and down also move the menu in dialogue. |
| `Ctrl` or `Shift` (held) | Run: with a direction held, the player moves twice as fast (see Movement below). |
| `Space` | Interact with an object in reach, or talk. Objects come first: chest, pet, obstacle, then gap (`handleSpaceKeyInteractions`). Only when none is in reach does Space talk to the nearest NPC within 50 px (`tryInteract`). In dialogue, Space advances the text. |
| `E` | Opens the character window: one window with six areas (Stats, Strife Options, Fraymotifs, Sylladex, Strife Portfolio, Grist), see `game-switch-map-characters.md`. |
| `Left` / `Right` or `A` / `D` | While the character window is open: step through the party (`cycleStats`), on every area. Swallowed while open so the player does not walk. |
| `1` to `6` | While the character window is open: go to that area. |
| `[` / `]` | While the character window is open: previous or next area (wraps). |
| `Up` / `Down` or `W` / `S` | While the character window is open, on the Strife Portfolio area: move the weapon focus ring. |
| `Space` / `Enter` | While the character window is open: on the Strife Portfolio area, pick the focused weapon as the start weapon. Never reaches the map while open. |
| `Q` | Opens the quest log. |
| `Tab` | Party: pass control to the next follower (`tabSwitch`). |
| `Escape` | Opens Settings on play; in a menu it goes back one step. |
| Click on the canvas | Ability use for the current character (`handleClickAbility`). |

On touch screens (`touchControls.js`, see `game-switch.md`, "Touch / phones") the on-screen buttons send these same keys. The D-pad sends the arrows (a held direction repeats like a held key), A sends `Space` (`Space` key code), B sends `Escape`, and the pills send `E` (Stats), `Q` (Quests), `Tab` (Switch), `G` (Alchemy, shown only while Isabela plays) and, for Run, a held `ShiftLeft` that stays on until the pill is tapped again. Back to comic (shown only with a `return` URL) navigates instead of sending a key.

Party keys are only active when `canUsePartyKeys()` is true (no dialogue or battle open).

## Character obstacles and abilities

`SPACE_OBSTACLES` maps each obstacle type to the character who can deal with it and the message the player sees when they cannot:

| Obstacle | Who can use it | Effect |
|----------|----------------|--------|
| `rubble` | Alexis | Smashed. |
| `rock` | Alexis | Smashed: its plate's signal goes off (see Plates below). |
| `seal` | anyone (or `only`) | A mind seal: SPACE starts a logic puzzle (see Mind seals below). |
| `gate` | nobody directly | The hint is read from the signals the gate waits for (`gateHint`): a lever, a seal, or a plate. |
| `lever` | anyone | Toggles its signal (see Levers below). `oneWay` levers only turn on. |
| `bars` | nobody | Fixed bars: solid, see-through. Only a lever's `opensFixedBars` removes them. |

Click abilities (`handleClickAbility`):

- **Opal, teleport:** `handleTeleport(x, y)` moves her to a clicked tile in line of sight (`clearLine(from, to, { throughBars: true })`, `blocksSight`: she sees through closed gate bars). The click needs no range limit; the line of sight and landing checks decide. Teleport is blocked while `playerFrozen` (being watched).
- **Seen tiles:** the same line-of-sight rules decide which tiles the party has seen (the fog of memory). `updateSeen` in `map/mapSeen.js` calls `clearLine` with `{ throughBars: true }` from the player's tile, and a tile counts as seen when the line is clear up to it, so the wall that stops sight is seen. See `docs/game-switch-map-renderer.md`, "Seen tiles".
- **Isabela, grist creator:** `handleGristCreation` adds 100 Build grist to Isabela's cache (`addGrist('build', 100, 'isabela')`) and saves. The text is `Build grist: N` (her total, `formatGristShort`). If her Build cache has no room the text is `Isabela's Build cache is full` and nothing changes.
- **Austine, puzzle solver:** with the Ability Amulet in his inventory, clicking shows that he can auto-solve locked cases and seals. The auto-solve button in the logic puzzle uses the same item (see `game-switch-map-minigames.md`).

### Levers and signals on

- **SPACE at a lever** (`pullLever` in `map/mapLevers.js`) flips it. On: the signal is latched off again ("Lever pushed back", the lever prompt reads `SPACE: Push back`). Off: the signal is latched on ("Lever pulled"). A `oneWay` lever that is on does nothing ("It only goes one way"). The lever's `pulled` flag mirrors its latched signal, set every sync.
- Lever state is the saved latched signal list (`mapState.signals`). A lever is not in `mapState.cleared`.
- When a signal turns on (`latchSignal`, via `signalTurnedOn`), anything that names it reacts:
  - a lever with `opensFixedBars` removes every `|` in its rectangle for good;
  - a fragile gap with `brokenBy` falls (see Gaps);
  - a frame with `raisedBy` is raised (see Gaps).
- Seals still latch for good; their signals are never pushed back.

### Plates

A plate's signal is on while it is held, and for `timed` seconds after it is let go (only while the timer runs down: a quarter speed while Victor is the character played; `plate.holdLeft`, not saved). Who holds a plate (`MapSignals.countsFor`):

- `boulder: true`: only a boulder.
- `only: 'chloe'`: only that character (the one played, or a standing NPC of that id).
- `petOnly: true`: only Chloe's pet. The pet is not a weight yet, so such a plate stays off until the pet flaps arrive (stage 2).
- anything else: the player, or a character standing still.

A plate with `latch: '<leverSignal>'` turns that lever on when it goes from up to held. It does not turn it off when released. A rock (`r`) is a plate whose signal is on while the rock is whole: smashing it (Alexis, or lent) breaks the rock, and only refreshes the gates (the signal is not latched).

### Mind seals

There is no miasma and no growth on the map: not every character has an obstacle of their own. A mind seal `K` is the one obstacle that asks for thinking instead of a character. The code is in `map/mapSeals.js`, called from `handleObstacleInteraction` and `onLogicPuzzleComplete`.

- SPACE at a seal starts the logic puzzle (`game.logicPuzzle`) with `seal.puzzleType` (from the floor's `seals` entry, default `'mixed'`, the Chaos Lock) and stores the seal in `game.currentPuzzleSeal`. Any character can do this, unless the seal has `only` (then anyone else gets "Only Austine can open this seal.", as the name is given).
- On success the seal breaks: `broken = true`, `latchSignal(seal.signal)`, `saveMapState()`, text "The seal unravels". On failure: "Puzzle failed! Try again". `finishSealPuzzle` clears `currentPuzzleSeal` either way.
- `byHand` and `auto` (signal names): on success the seal also latches the one for the way it was opened. Auto means the logic puzzle's AUTO-SOLVE button was used (`game.logicPuzzle.autoUsed`, set by `autoSolve()` in `map/mapMiniGames.js`).
- **Austine with the Ability Amulet** (`hasInInventory('austine', 'ability_amulet')`) skips the puzzle: SPACE opens the seal at once. The prompt reads `SPACE: Read seal`; for everyone else it reads `SPACE: Solve seal`. A seal with `byHand` or `auto` is never read at once: SPACE always opens the puzzle, and the amulet's AUTO-SOLVE button is how it is used there.
- Austine without the amulet solves by hand. If Chloe holds the amulet, a floating hint shows once per session when he starts a seal: "Chloe has the Ability Amulet. Ask for it back to read seals instantly."
- The checker treats a seal as breakable by anyone standing beside it.

Other characters' abilities (battle abilities in `ABILITIES`, such as Alexis's Opportunist) are not map clicks. Alexis's weapon steal happens in dialogue (`showStealWeaponDialogue` in `dialogueLogic.js`).

### Party abilities

A party member in `follow` mode who is on the current floor lends their map ability to whoever is playing (`hasAbilityOf`, `lentBy` in `map/mapParty.js`). Waiting members and members on other floors lend nothing. Lent: Opal's boulder pushing (`canPushBoulders`), Alexis smashing rubble (text "Alexis smashes it!"), Isabela filling gaps (text "Isabela fills the gap!", same grist cost), and Austine reading seals with the amulet (text "Austine reads the seal"). The SPACE prompts use the same rule. Not lent: Opal's teleport, Isabela's Alchemizer, chest restrictions (`restrictedTo`), and Austine's amulet click hint.

## Talking and interacting

`checkForInteractions()` sets the prompt for what Space would do, in the same order as Space: `objectPrompt()` first, then `npcPrompt()`. `gameInput.js` runs `tryInteractWithObjects()` first and calls `tryInteract()` only when it returns false:

1. First, the NPC on the tile directly in front of the player (`npcInFront`, by `player.direction`), party members included. This is how you pick a member of the party line: turn to face them, step into the first member (you swap places), and the next one is in front. Otherwise, the nearest NPC within 50 px that SPACE can talk to (`nearestTalkable`). The current character and a following pet are skipped (`isTalkable`). Party members can be talked to, but anyone else in reach wins over them. The prompt is always `SPACE: Talk` (there is no F hint), except over a following party member (`partyMode` is `follow`): `npcPrompt` draws nothing there, unless that member is the one you face (then it shows the prompt, so you can see who you will talk to). Waiting members and ordinary NPCs keep the prompt. The NPC opens the interaction menu (`showInteractionMenu`), which leads to talk, switch or party options (Ask to join you, Leave the team, and Follow me for a waiting member).
2. First, `tryInteractWithObjects()` runs `handleSpaceKeyInteractions()`: the chest in reach (`handleChestInteraction`), the lost pet (`handlePetInteraction`, freed with `freePet()`), an obstacle (`handleObstacleInteraction`), then a fillable gap (`handleChasmInteraction`). It returns true when one of them acted, so no talk happens.

Boulders are not interacted with directly; they move when Opal walks into them (see below).

## Guards with an owner (`onlyFor`, `solo`, `drops`)

A guard entry (`map/floors/*.js`) can say three things more:

- `onlyFor: ['tyson']` (`mapData.js` `agentAt` carries it): only the listed characters spot and chase it. For anyone else the guard drops its alert and chase (`map/mapAI.js` `updateAgents`), and it is not solid (`map/mapOverlap.js` `isBlocked`), so they walk past it. Followers still follow.
- `solo: true`: the fight is 1 vs 1 (no followers join, `GameOrchestrator` asks for no allies).
- `drops: 'ability_amulet'`: winning the first time drops the item as a floor item on the guard's tile (`gameState.defeatAgent` → `dropGuardItem` in `map/mapCharacters.js`; the tile is the guard's rounded position). The line "Courtyard Droll dropped the Ability Amulet!" shows at the tile (`GameOrchestrator.onCombatEnded` reads `gameState.lastDrop`). A saved win never drops again (the defeat key is checked first). The drop is saved with `floorItems`.

Courtyard Droll (West 5F, `map/floors/west.js`) is the only guard with all three. The item is picked up with SPACE like any floor item: Tyson is a holder of the Ability Amulet (`ITEM_HOLDERS`), so he takes it without a time break; anyone else who takes it breaks time.

## Grist from battles

When the player wins a fight on the map, `GameOrchestrator.onCombatEnded` calls `gameState.battleGristDrop(isBoss)` (`map/mapCharacters.js`), then saves. A guard gives 200 Build and 150 of one random type. A boss gives 1,000 Build and 500 each of two different random types. The grist pays the current character's cache. A part that does not fit is lost and its text ends `(cache full)`, e.g. `+150 Ruby grist (cache full)`. The random types come from `garnet, ruby, shale, amber, cobalt, quartz, rust, sulfur, diamond`. A boss is one of `dd, ss, hb, cd` (`BOSS_TYPES`). A floating text above the player shows the drop, e.g. `+200 Build, +150 Ruby grist`. A lost fight drops nothing.

## Chests

- The west5 vault chest (Tyson only, 700 Build) and the east4 logic-puzzle chest (1200 Build, the mixed puzzle, needs Isabela) are grist chests. The Ability Amulet is a guard drop (above), not a chest.

- `handleChestInteraction` opens the nearest unopened chest. A chest with `requiresPuzzle` set goes to `handlePuzzleChest` (logic puzzle, see the minigames doc). Other chests go to `openChest`.
- `openChest` (and a solved puzzle chest) sends grist chests to `takeGristChest`, which fills the current character's cache (`gristRoom`, then `addGrist(type, take, charId)`). What does not fit stays in the chest: `chest.amount` is lowered, the chest stays unopened, and the floating text is `+1,000 Build (cache full, 500 left)`. `saveChestStates` saves that amount, so a reload keeps the rest. If the cache has no room at all the text is `<Name>'s <Type> cache is full` and the chest is untouched. When the chest is empty it is opened and the text is `Found 1,600 Ruby grist!` (`foundText`, `formatGristAmount`), or `Found a zillion Zillium grist!`. Quest auto-complete runs in every case. Item chests still go through `takeChestItem` (inventory). A grist chest can have `restrictedTo` (the Zillium chest is Isabela's only); `openChest` checks it before anything is taken. Chasm filling spends `GAME_CONSTANTS.GRIST_COST_FILL_CHASM` from Isabela's Build cache (`spendGrist(..., 'isabela')`, else `Isabela needs 10 Build grist`).
- Chest data (contents, positions) comes from `map/mapData.js`. The checker (`checkMapChecks.mjs`, `checkItems`) makes sure each quest item (`REQUIRED_ITEMS` in `checkMapModel.mjs`) is in exactly one chest, that every other chest is grist, and that each grist chest's `gristType` is one of the 21 ids.

## Movement

- The player moves on a tile grid (`map/mapGridMove.js`, `gridMoveMethods`). The player is always standing on a tile or in the middle of one step (`player.step = { fromX, fromY, toX, toY, dx, dy }`). No diagonal moves.
- A step is one tile at `player.speed` px per frame (16 frames). Once started it always finishes, even if the key is released. If a direction is still held when it finishes, the next step starts in the same frame.
- Running: holding Ctrl (`ControlLeft` / `ControlRight`) or Shift (`ShiftLeft` / `ShiftRight`) with a direction held doubles the speed to 4 px per frame (8 frames a tile). Shift is the second key because on macOS Ctrl+arrow switches desktops and on Windows Ctrl+W closes the tab. `isRunning(game)` and `moveSpeed(game)` (`map/mapGridMove.js`, the constant is `GAME_CONSTANTS.PLAYER_RUN_MULTIPLIER`) decide it each frame, and `advanceStep` uses `moveSpeed`, so running can start or stop mid-step (the step carries on at the new speed). `player.running` is true only while the player is mid-step with a run key held. The followers (party members in follow mode and the pet, `map/mapFollow.js` `moveToward`) use the doubled speed as their base when `player.running`, and keep their 1.5x catch-up on top. The walk animation halves its frame delay while running (`MapOrchestrator.updateAnimations`). NPC and pet idle animation is not walk-driven and is unchanged.
- Browser shortcuts: on the map, Ctrl+W/A/S/D and Ctrl+arrow are prevented (`isMapMovementShortcut` in `gameInput.js`), so Ctrl+S, Ctrl+D and Ctrl+A do nothing in the browser. Plain Ctrl, Shift, other combinations and typing in a text field are left alone.
- Held keys are cleared on window blur and when the tab is hidden (`gameInput.js`), so a key released while the window is unfocused does not stay held.
- Direction choice: the most recently pressed held key wins. `gameInput.js` keeps `game.dirOrder` (press order of up/down/left/right).
- Tapping a new direction while standing still turns the player at once but waits 6 frames (`player.turnHold`) before stepping. While walking, a new direction turns and steps at once.
- The target tile is checked with `isBlocked()`. If it is blocked, the player faces it, stays put, and `tryPushBoulder` runs.
- `player.isMoving` is true only while a step is in progress (the walk animation).
- Anything that writes `player.x/y` directly (saves, stair warps, party switches, teleports) drops the step. A player standing still off the grid is snapped to the nearest free tile (floor/ceil combinations as fallback).
- Opal's teleport lands on the tile under the click.

## Gaps

Isabela's gaps are the `chasms` of the world, each with a `kind` (`map/mapGaps.js`):

- `gap` (`o`): fill for 10 Build grist (`GRIST_COST_FILL_CHASM`).
- `deep` (`O`): fill for 100 Build grist (`DEEP_GAP_COST`). Drawn with a double rim.
- `fragile` (`x`): a bridge. Unfilled it is a gap; filled it is a bridge. When its `brokenBy` signal turns on it falls for good (tile becomes sky, it leaves `fillableChasms`), filled or not. A filled bridge does not fall under anyone: if someone stands on it, the fall waits (`breakPending`) until the tile is clear.
- `frame` (`y`): sky until its `raisedBy` signal turns on, then an unfilled gap that Isabela can fill. It stays raised.

`game.chasmObjects` holds every gap. `game.fillableChasms` holds the gaps that exist now (filled or not), so the fill, sight, follow and collision code read them the same way. `initGaps(game, saved)` rebuilds the state on load from `mapState.gaps` (`broken` and `raised` keys) and `mapState.filled`. A fragile gap whose lever is on but has not fallen yet falls on the first sync (it is pending).

## Boulders, holes and puzzle areas

- Only Opal can push boulders, and only while she is the current character or following in the party on the same floor (`canPushBoulders`). A push needs a boulder exactly on the tile the player tried to step into. The player stays put while the boulder moves, then steps into the tile it left. A boulder moves one tile in the direction of the push, onto open floor. It never moves into a wall, another boulder, an NPC, or a closed gate.
- Holes are drawn by `drawHoles`; fillable chasms are dealt with by `handleChasmInteraction`. Followers (the pet and party) never cross holes, gaps, or boulders (`mapFollow.js`).
- **Puzzle areas reset by themselves** (`resetPuzzlesOutOfView(game)` in `map/mapPuzzleReset.js`, called every tick from `update()`). A puzzle area is a rectangle (`puzzleAreas` in the floor spec, `world.puzzleAreas`, copied to `game.puzzleAreas`) with `resets` (default `['boulders']`) and an optional `solvedBy` signal. When the area is entirely out of the camera's view, or the player is on another floor, and `solvedBy` is not on, the listed things go back to how they started:
  - `boulders`: every boulder whose home is inside and which is not at home goes home, unless it sits on a plate. If the home is taken, that boulder waits for a later tick. A boulder that fell into a hole is gone, and holes are never reopened.
  - `rocks`: every rock in the area is whole again (its signal is back on).
  - `levers`: every lever in the area that is not `oneWay` goes back off.
  - `gaps` (`resetGapsIn`, `map/mapGaps.js`): filled gaps open again, broken bridges come back as unfilled gaps, raised frames go back to sky.
  - `pet`: a pet sitting in a pocket whose plate is in the area comes back to Chloe.
  Nothing is announced: the signals are synced without messages and the map is saved once.
- The floor puzzles are solved by the checker, so every room has a solution (`checkMapSolvers.mjs`).

## Signals and gates (`map/mapSignals.js`)

A signal is a name. It is on when it is:

- **latched** (seals latch for good; a lever is latched while it is on), or
- **held** (a plate that emits it is pressed down, or still inside its `timed` seconds). A held plate draws its glowing purple sprite; see "Pressure plates" in game-switch-map-renderer.md, or
- **a rock** on its plate, while unbroken.

A gate is open by the rule in `map/mapObstacleRules.js` (`gateWanted`): every `opens` signal on, no `closes` signal on; or any `alsoOpens` signal on. A gate never closes on something standing in it. Signal names are global, so a gate on one floor can be opened from another.

`MapSignals` methods: `isOn(name)`, `sync({ announce })` (plates, timers, lever flags, pending gap falls and gates, each frame; shows a message when a gate changes), `countsFor(plate, box)`, `refreshGates()`, `occupants()`, `gateMessage(gate)`. `gameWorld.js` `latchSignal(name)` (which also runs the signal's effects, `signalTurnedOn` in `map/mapLevers.js`) and `isSignalOn(name)` are the public wrappers used by the rest of the game.

## Gates, bars and sight (`map/mapObstacleRules.js`)

Pure functions, the single source of the rules (the game and the mechanics check use them):

| Obstacle | Walk (`obstacleIsSolid`) | Sight and teleport line (`obstacleBlocksSight`) | Guard sight (`obstacleBlocksGuardSight`) |
|----------|------|------|------|
| `bars` | solid until removed | passes | passes |
| default `gate` | solid while shut | sight stops, a teleport passes (Opal sees through its bars) | stops |
| `gate` with `solid` | solid while shut | stops while shut, passes open | stops while shut |
| `gate` with `shutter` | always solid (a window, never walkable) | passes while open, stops while shut | passes while open, stops while shut |
| `rock`, `rubble`, `seal`, `lever` | solid until broken or hit | stops | stops |

`node map/checkMapMechanics.mjs` checks these tables and the gate rule on tiny floors (run it from `public/games/switch`).

## Levers, plates and rocks: check list

- A lever flips with SPACE: on latches its signal; off unlatches it (`pullLever`). `oneWay` stops the second flip.
- `opensFixedBars` removes the bars in its rectangle the moment it turns on, for good.
- A `latch` plate turns its lever on while held.
- A `timed` plate's signal runs on for N seconds after release.
- `only` and `boulder` plates count only the boulder or character named.
- A rock is on while whole and off once smashed.
- Levers toggle: SPACE pulls one on, and pulls it back off unless it is `oneWay`.
- A `boulder` plate is held only by a boulder, a `petOnly` plate only by Chloe's pet (see below).

## Chloe's pet and the flaps (`map/mapPetFlaps.js`, `map/mapPetPockets.js`)

- A flap `f` is a wall for everyone. A pocket is a connected area of pet-walkable floor (no flap, object, gap, hole, stair or boulder on it) cut off by walls and flaps. Only an area that holds a `petOnly` plate is a pocket (`petPockets(world)`, the same in the game and the checker).
- Chloe, playing, with her pet following (`petGivenToChloe`), faces a flap: SPACE sends the pet through (`sendPetThrough`). The pet appears on the tile behind the flap and walks (`pet.errand`, 4 tiles a second, along `pocketPath`) to the pocket's plate and holds it. Prompt: "SPACE: Send your pet through".
- SPACE facing a flap whose far side is the pet's pocket: "SPACE: Call your pet" (`callPetBack`), and the pet comes to Chloe and follows her again. A flap of another pocket: "Your pet can't hear you from there".
- `gameState.petPocket` holds the pocket id (saved). A loaded pet with a pocket sits on that pocket's plate. The walk itself is not saved.
- The pet weighs on plates only as a `petOnly` holder (`countsFor` in `map/mapSignals.js`). It never holds other plates, and no pet stairs: a pet in a pocket stays there when Chloe takes the stairs.

## Dreamer rooms

`dreamerRooms: [{ who, x0, y0, x1, y1 }]` (`world.dreamerRooms`, `game.dreamerRooms`). While the player stands in one, `hasAbilityOf` (`map/mapParty.js`) lets only the room's owner's verb work: `who` is played, or `who` follows on the floor and lends it. Every other dreamer's verb (push, smash, gap fill, seal read) does nothing there. Chests inside carry `needs: [who]`. The map checker models the same rule (`canVerb` only counts when `who` is in the set).

## Collision

`MapInteractions.checkCollision(x, y, w, h, excludeAgent)` tests a box against walls, obstacles, closed gates, boulders, and agents. `isBlocked()` (the player's test, in `map/mapOverlap.js`, mixed into `MapInteractions` with `solidAt()` and `someSolid()`) and `isSolidObstacle()` cover the tile rules. `isBlocked()` has a walk-out rule: a box the player already overlaps (wall tile, solid object, blocking character, guard, reserved sentry stair) blocks only a move that makes that overlap bigger, so the player can always walk out of something they were put inside (see `docs/game-switch-map-characters.md`, "Overlaps after a switch"). `updatePlayerMovement()` (in `map/mapGridMove.js`) starts one grid step at a time with `tryStep`. Movement stops during battle, a floor transition, a dialogue menu, or while the player is frozen.

## Keys you can change

The table is `gameKeys.js` (`CONTROLS`): Move (up, left, down, right, run), Act (talk, party, Alchemizer) and Windows (controls C, stats E, quests Q, and Settings on Esc, which cannot change). The game itself keeps reading its fixed codes (`KeyW`, `Space`, `KeyE` ...), so the translation does the work: one window-level capture listener, registered first (gameKeys.js is the first module script in `index.html`), turns a trusted key of a control into that control's table key before any other listener sees it. Keys that are not on any control pass unchanged. A key whose control moved away does nothing.

- Untrusted events (touch buttons, debug tools, the translation's own events) are never translated.
- Text fields and the range sliders keep their keys. A Ctrl chord is a browser shortcut while Ctrl is not the run key.
- Keys saved in `switchControls` are loaded at start. A rebinding clears the held keys and redraws the prompts (`refreshKeyPrompts` in `gameMenus.js`).
- Texts that name a key use `fill()` (capitals, as in the prompts: `SPACE: Talk`) or `fillPlain()` (as in sentences). On a touch screen (`TOUCH`) they name the on-screen button instead (`A`, `B`, `D-PAD`, `Run`). Classic scripts call `window.swKeys.fill`. With the table's keys every string is what it was before.
- Enter, Backquote and the brackets are not bindable (the menus and the stats pages use them).

## Files

| File | What it does |
|------|--------------|
| `map/mapGridMove.js` | Grid movement (mixed into `MapInteractions`): `updatePlayerMovement`, `tryStep`, the turn-on-tap wait, grid snap, `tryPushBoulder`, `canPushBoulders`. |
| `map/mapInteractions.js` | `MapInteractions`: movement (through `mapGridMove.js`), collision, interaction selection, chests, boulders, chasms, obstacles, click abilities (teleport, grist, auto-solve), line of sight, chest persistence, puzzle completion. |
| `map/mapSeals.js` | Mind seals: `useSeal` (SPACE, with `only`, `byHand`, `auto`), `finishSealPuzzle`, `sealLabel`, `readsSeals`. |
| `map/mapSignals.js` | `MapSignals`: signal state, plates (`countsFor`, timers, latch), rocks, gate opening and messages. `centreTile()`. |
| `map/mapLevers.js` | `pullLever` (SPACE at a lever: toggle, oneWay) and `signalTurnedOn` (what a signal does: bars, fragile gaps, frames). |
| `map/mapGaps.js` | Isabela's gaps: kinds (`gap`, `deep`, `fragile`, `frame`), `initGaps` (load), `breakGap`, `raiseFrame`, `gapCost`, `gapSaveState`. |
| `map/mapObstacleRules.js` | Pure rules: `gateWanted`, `obstacleIsSolid`, `obstacleBlocksSight`, `obstacleBlocksGuardSight`. |
| `map/mapRendererMechanics.js` | Classic script mixed into `MapRenderer`: drawings for bars, rocks, solid gates, shutters and the gap kinds. |
| `map/checkMapMechanics.mjs` | Unit-style checks of the parser, the gate and sight rules, levers, plates, rocks and gaps on tiny in-memory floors, and (second half) the checker model: bars, rocks, gaps, frames, gates, toggles, seals, plates and pet flaps, read through `reachOn`. |
| `map/mapPetFlaps.js` | Pet flaps: `flapPetAction` (the SPACE action and prompt at a flap), `sendPetThrough`, `callPetBack`, `stepPetErrand`. |
| `map/mapPetPockets.js` | Pure pet pockets: `petPockets(world)`, `pocketAt`, `pocketPath`, `petWalkableKeys`. |
| `map/mapWalkers.js` | Stair walkers on 2F (see the core doc). Listed here because they walk into the player's path. |
| `map/mapPet.js` | Pet interaction (freeing, delivering to Chloe). |
| `map/mapParty.js` | TAB control passing, party walking and stair carry. |
| `gameInput.js` | `SwitchGame` mixin: key and click listeners, Space, party keys, canvas clicks, the audio unlock, the Alchemizer. |
| `gameKeys.js` | The key table, the saved set and the translation (see "Keys you can change"). |
| `gameMenus.js` | The menus: Settings, Controls, Stats and Quests, their keys and the way back. |
| `gameWorld.js` | `saveChestStates`, `restoreChestStates`, `isSignalOn`, `latchSignal`, `refreshGates`, the load of obstacles and gaps, `saveMapState`. |
| `constants.js` | `getInteractionRange()` and the interaction multiplier. |
