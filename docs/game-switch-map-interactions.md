# Switch map: input, interactions, chests, obstacles and signals

Covers everything the player does on the map: keys and clicks, talking and interacting, opening chests, the character-specific obstacles and abilities (rubble, growth, seals, boulders, chasms, teleport, grist), line-of-sight teleport, and the signal system that opens gates.

## How it connects

- `gameInput.js` (a `SwitchGame` mixin) listens for keys and canvas clicks. Keys go to `handleKeyPress`, clicks to `handleCanvasClick`. Clicks are passed to `MapInteractions.handleClickAbility`. Space calls `tryInteract` (talk, open, push, or use an obstacle). `F` and `TAB` drive the party (`map/mapParty.js`). `Q` opens the quest log. `Escape` closes modals.
- `map/mapInteractions.js` `MapInteractions` does the work. `MapOrchestrator.update()` calls `updatePlayerMovement()` (collision and step), `checkForInteractions()` (sets the prompt), and `tryInteract()`.
- Talking to an NPC or agent starts a dialogue through `MapOrchestrator` → `requestDialogue` events → `GameOrchestrator.switchToDialogueMode()` (see `game-switch-dialogue-core.md`).
- Signals (`map/mapSignals.js`) are updated every frame by `game.signals.sync()` and decide which gates are open. Gates block the player's movement through `isBlocked()` and `checkCollision()`.
- Chest states are saved with `saveChestStates()` and restored with `restoreChestStates()` (both in `gameWorld.js`). Opened chests stay opened after a reload.

## Keys and clicks

| Input | What happens |
|-------|--------------|
| Arrow keys or `WASD` | Move. Up and down also move the menu in dialogue. |
| `Space` | Interact with an object in reach, or talk. Objects come first: chest, pet, obstacle, then gap (`handleSpaceKeyInteractions`). Only when none is in reach does Space talk to the nearest NPC within 50 px (`tryInteract`). In dialogue, Space advances the text. |
| `E` | Opens the stats modal (`viewCharacterStatsBtn` in the settings), see `game-switch-map-characters.md`. |
| `Q` | Opens the quest log. |
| `F` | Party: switch a teammate on or toggle follow and wait (`toggleTeammate`). |
| `Tab` | Party: pass control to the next follower (`tabSwitch`). |
| `Escape` | Closes the open modal. |
| Click on the canvas | Ability use for the current character (`handleClickAbility`). |

Party keys are only active when `canUsePartyKeys()` is true (no dialogue or battle open).

## Character obstacles and abilities

`SPACE_OBSTACLES` maps each obstacle type to the character who can deal with it and the message the player sees when they cannot:

| Obstacle | Who can use it | Effect |
|----------|----------------|--------|
| `rubble` | Alexis | Smashed. |
| `growth` | Chloe | The growth blooms and parts. |
| `seal` | Austine | A mind-lock unravels. |
| `gate` | nobody directly | The hint is read from the signals the gate waits for (`gateHint`): a target, a lever, a seal, or a plate. |
| `lever` | anyone | Latches a signal on (see Signals below). |
| `reset` | anyone | Resets the stones in its area (see boulders below). |

Click abilities (`handleClickAbility`):

- **Opal, teleport:** `handleTeleport(x, y)` moves her to a clicked tile in line of sight (`targetInLine`, `clearLine`, `blocksSight`). The click needs no range limit; the line of sight and landing checks decide. Teleport is blocked while `playerFrozen` (being watched).
- **Isabela, grist creator:** `handleGristCreation` adds 10 grist (capped at 100) and saves.
- **Austine, puzzle solver:** with the Ability Amulet in his inventory, clicking shows that he can auto-solve locked cases. The auto-solve button in the logic puzzle uses the same item (see `game-switch-map-minigames.md`).

Other characters' abilities (battle abilities in `ABILITIES`, such as Alexis's Adaptation) are not map clicks. Alexis's weapon steal happens in dialogue (`showStealWeaponDialogue` in `dialogueLogic.js`).

## Talking and interacting

`checkForInteractions()` sets the prompt for what Space would do, in the same order as Space: `objectPrompt()` first, then `npcPrompt()`. `gameInput.js` runs `tryInteractWithObjects()` first and calls `tryInteract()` only when it returns false:

1. The nearest NPC within 50 px that SPACE can talk to (`nearestTalkable`). The current character, a following pet, and party members in `follow` mode are skipped. A following teammate is talked to only after F tells them to wait. The prompt shows only the F hint for a following teammate. Others open the interaction menu (`showInteractionMenu`), which leads to talk or switch dialogue. Party prompts use `partyPromptLabel`.
2. First, `tryInteractWithObjects()` runs `handleSpaceKeyInteractions()`: the chest in reach (`handleChestInteraction`), the lost pet (`handlePetInteraction`, freed with `freePet()`), an obstacle (`handleObstacleInteraction`), then a fillable gap (`handleChasmInteraction`). It returns true when one of them acted, so no talk happens.

Boulders are not interacted with directly; they move when Opal walks into them (see below).

## Chests

- `handleChestInteraction` opens the nearest unopened chest. A chest with `requiresPuzzle` set goes to `handlePuzzleChest` (logic puzzle, see the minigames doc). Other chests go to `openChest`.
- `openChest` records the chest as opened, then `takeChestItem` gives its item to the current character. Grist chests add grist instead.
- Chest data (contents, positions) comes from `map/mapData.js`. The checker (`checkMapChecks.mjs`, `checkItems`) makes sure every quest item is reachable and that only grist and quest items are placed.

## Boulders, holes and resets

- Only Opal can push boulders. Walking into one (`tryStep` → `tryPushBoulder`) moves it one tile in the direction she faces, onto open floor. It never moves into a wall, another boulder, or a closed gate.
- Holes are drawn by `drawHoles`; fillable chasms are dealt with by `handleChasmInteraction`. Followers (the pet and party) never cross holes, gaps, or boulders (`mapFollow.js`).
- A `reset` obstacle resets the stones of its area to their start positions (`resetStones`). It lets the player retry a boulder puzzle.
- The floor puzzles are solved by the checker, so every room has a solution (`checkMapSolvers.mjs`).

## Signals and gates (`map/mapSignals.js`)

A signal is a name. It is on when it is:

- **latched** (levers, targets and seals latch for good), or
- **held** (a plate that emits it is pressed down).

A gate is open while every signal in its `opens` list is on. A gate never closes on something standing in it. Signal names are global, so a gate on one floor can be opened from another.

`MapSignals` methods: `isOn(name)`, `sync({ announce })` (updates every plate and lever each frame and shows a message when a gate changes), `refreshGates()`, `occupants(gate)`, `gateMessage(gate)`. `gameWorld.js` `latchSignal(name)` and `isSignalOn(name)` are the public wrappers used by the rest of the game.

## Collision

`MapInteractions.checkCollision(x, y, w, h, excludeAgent)` tests a box against walls, obstacles, closed gates, boulders, and agents. `isBlocked()` and `isSolidObstacle()` cover the tile rules. `updatePlayerMovement()` tries the x and y steps separately (`tryStep`), so the player slides along walls. Movement stops during battle, a floor transition, a dialogue menu, or while the player is frozen.

## Files

| File | What it does |
|------|--------------|
| `map/mapInteractions.js` | `MapInteractions`: movement, collision, interaction selection, chests, boulders, chasms, obstacles, click abilities (teleport, grist, auto-solve), line of sight, chest persistence, puzzle completion. |
| `map/mapSignals.js` | `MapSignals`: signal state, plates, levers, targets, seals, gate opening and messages. `centreTile()`. |
| `map/mapWalkers.js` | Stair walkers on 2F (see the core doc). Listed here because they walk into the player's path. |
| `map/mapPet.js` | Pet interaction (freeing, delivering to Chloe). |
| `map/mapParty.js` | Party keys and prompts. |
| `gameInput.js` | `SwitchGame` mixin: key and click listeners, Space, party keys, canvas clicks, re-start and settings buttons. |
| `gameWorld.js` | `saveChestStates`, `restoreChestStates`, `isSignalOn`, `latchSignal`, `refreshGates`. |
| `constants.js` | `getInteractionRange()` and the interaction multiplier. |
