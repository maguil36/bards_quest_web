# Switch map: mini-games, logic puzzles and endings

Covers the three non-battle play modes on the map: Nicholas's target game (used to unlock him), the logic puzzle chests (Lights-Out style boards), and the endings (the complete ending video, the Victor swap ending, and the battle-defeat ending).

## Nicholas's target game

- Entered when the player asks to switch to Nicholas (`switchToMinigameMode` in `GameOrchestrator`). `SwitchGame.startSwitchMiniGame()` (`gameMiniGames.js`) sets `inMiniGame` and calls `miniGame.start(id, speed)` with the current character's battle speed (`CHARACTER_STATS` from `battle/battleCombatData.js`).
- **Rules:** 5 shots and 7 targets per run. Targets fall from the top, at most 2 on screen at once, with at least 1.1 s between spawns, and sway side to side. Every click on the field spends a shot. A click within 12 px of a target's centre is a bullseye (the target shatters); within 32 px is a ring hit (the target cracks and falls at twice the speed); anything else misses. Win with 5 bullseyes (every shot must be a bullseye; `TG.REQUIRED`). The run also ends early when the shots run out or when every target is gone. Clicks do nothing during the 1.8 s intro. Esc or the close button quits without spending a shot.
- **Speed:** the fall factor is `(306 / speed)^4`, clamped to [0.5, 10]. Alexis (306) is the reference with factor 1. Fall speed is `min(600, 70 * factor)` px/s, and sway is `min(40, 14 * (factor - 1))` px (floored at 0). Faster characters fall more slowly. The table is computed from these formulas:

| Character | Speed | Factor | Fall px/s | Sway px |
|-----------|-------|--------|-----------|---------|
| Victor | 399 | 0.50 | 35.0 | 0.0 |
| Alexis | 306 | 1.00 | 70.0 | 0.0 |
| Nicholas | 248 | 2.32 | 162.2 | 18.4 |
| Isabela | 243 | 2.51 | 176.0 | 21.2 |
| Opal | 220 | 3.74 | 262.0 | 38.4 |
| Austine | 205 | 4.96 | 347.5 | 40.0 |
| Tyson | 174 | 9.57 | 600.0 | 40.0 |
| Chloe | 172 | 10.00 | 600.0 | 40.0 |

- **Files:** `map/mapTargetGame.js` (classic global `NicholasMiniGame`, the `TG` constants, the speed formula, and the pixel-art rendering; the file also exposes `window.TARGET_GAME` and `window.targetFallFactor`). Clicks reach `handleClick(x, y)` from `map/mapInteractions.js`. The aim canvas hides the cursor through the `tg-aim` class (`css/switch-base.css`).
- The game writes the bullseye count to `miniGameScores.nicholas` when the run ends. The quest step `nicholas_3` passes at 5.
- On completion, `onMiniGameComplete(success)` (`gameMiniGames.js`) branches:
  - **Unlock** (Nicholas not yet unlocked): success unlocks him (`unlockCharacter`) and the Nicholas quest step is checked; failure shows the failure dialogue.
  - **Challenge** (already unlocked): the score is stored in `miniGameScores` and the result dialogue shows (`showMinigameResultDialogue`, `dialogueSpecial.js` `nicholasMinigame.success` or `failure`).
  - `autoCompleteHistoricalActions('nicholas')` runs in both cases so the quest step is not repeated.

## Logic puzzle chests

Some chests hold a logic puzzle instead of an item. Any character can open them, and Austine can auto-solve them once he has the Ability Amulet. Mind seals on the map use the same puzzle (`game.currentPuzzleSeal`, default type `mixed`); see `game-switch-map-interactions.md`.

**Flow:**

1. `MapInteractions.handleChestInteraction` sees a chest with `requiresPuzzle` set and calls `handlePuzzleChest(chest, currentChar)`.
2. That sets `game.logicPuzzle.puzzleType` from the chest (default `neighbor`), stores `game.currentPuzzleChest`, and calls `LogicPuzzleMiniGame.start(characterId)`.
3. The puzzle runs in `update()` until the player solves it, runs out of moves, or quits (Esc or X). `GameOrchestrator.update()` gives it priority over the map while active.
4. `onLogicPuzzleComplete(success)` marks the chest `puzzleSolved` on success and saves. On failure it shows "Puzzle failed! Try again" and the puzzle re-rolls on the next attempt.

**Board rules (`LogicPuzzleEngine`):**

- Boards are 5x5. Each switch is on or off. Pressing a switch flips the switches its pattern covers. Pressing it again undoes it and costs 2 moves.
- Patterns are in `LOGIC_PATTERNS`: `plus` (the switch and the four beside it), `cross` (its whole row and column), `row`, `col`, `diag` (both diagonals), `block` (the 3x3 square), and `knight` (knight moves).
- `LOGIC_PUZZLE_TYPES` sets the difficulty for each puzzle type:

| Type | Name shown | Pattern pool |
|------|------------|--------------|
| `neighbor` | Plus Lock | plus |
| `rowcol` | Cross Lock | cross |
| `diag` | Saltire Lock | diag |
| `block` | Block Lock | block |
| `mixed` | Chaos Lock | every pattern, each switch shows its own |

- `generate(type)` makes a solvable board: it starts from the solved target and applies `scramble` random legal moves. Boards whose optimal solution is shorter than `minOpt` are rejected.
- `solve(grid, target, patterns, n)` solves the board exactly over GF(2) (each switch is pressed at most once), so the optimal number of presses is known.
- The turn limit is the optimal count plus `slack` (3). It is shown as "Moves left". Running out fails the attempt.
- `autoSolve()` (`setupAutoSolveButton`) animates the optimal presses. It is only offered when the character can use it (Austine with the amulet, see `game-switch-map-interactions.md`).


## Endings (`map/mapEnding.js`)

`EndingManager` (created by `game.js` as `this.endingManager`) has four entry points:

| Entry | Trigger | What plays |
|-------|---------|-------------|
| `triggerGlitchEnding()` | Nothing for now (kept for the planned Victor unlock). It used to run when switching to Victor once `getRemainingInteractionsToFinishGame() === 0` | Switches to Victor, completes his historical steps, then `startEndingSequence()` |

| `startEndingSequence()` | Above | `checkEndingType()` picks the ending |
| `triggerFailureEnding()` | Battle defeat, called from `battleController.js` | The incomplete (Victor swap) ending with a Start again button |
| `startTimeBreak(reason)` | Switching to Victor, always for now (`startFinalEnding()` routes here with `'victor'`), or a story item taken by someone it is not meant for (`'item'`, `map/mapFloorItems.js`: the Ability Amulet, or the Compass to the Queen) | The time break (below), with a "Start again" button |
| `restartGame()` | The "Start again" button | Clears the saved game (`switchGameState`) and reloads |

When the switch comes from a dialogue, `startFinalEnding()` waits: `switchToCharacter` sets `endingPending`, and `GameOrchestrator.onDialogueEnded` starts the ending once the dialogue has closed. Input is ignored while the loop is stopped (`handleKeyPress` and `handleCanvasClick` check `isGameRunning`).

`checkEndingType()` returns `'complete'` if the reader has visited `read/2/1` (`hasVisitedReaderPage`). It reads the reader's `progress:visited-series-1` list, which `public/js/reader.js` writes. Otherwise it returns `'incomplete'`.

- **Complete:** `playCompleteEnding()` plays `ENDING_VIDEO_SRC` (`assets/ending/ending.mp4`, relative to the game folder). If the video errors, does not start within `ENDING_VIDEO_TIMEOUT_MS` (15 s), or cannot play, it shows the fallback text "Thanks for playing Bards Quest." **The video file is not in the repo** (the game's `assets/` folder does not exist), so the complete ending currently shows the fallback text.
- **Incomplete:** `startGlitchSequence()` starts the time break visuals (`TimeBreak`, `map/mapTimeBreak.js`) and `showEndCard()` shows the end card with the restart button.

The ending clears the game save only through `restartGame()`, so a player can still reload the final state.

**Time break** (`startTimeBreak(reason)`) is the break for time fraying. It forces a restart: the save is wiped the moment it starts (`wipeSave`), so even a reload begins a new game, and all saving stops for the rest of the session (`gameState.save` and `saveMapState` become no-ops). The only button is "Start again" (`restartGame`). For now every switch to Victor breaks time, even with every interaction done; the complete and incomplete Victor endings (`triggerGlitchEnding`) are kept for a planned unlock (Victor playable once the reader has passed a set story page) but nothing reaches them. The break runs in cycles of about 8.7 s, repeating until the page reloads ("Start again"). Each cycle:

Each cycle is about 9 s and runs in this order:

1. **CALM** (1 s): the clean map exactly as the game draws it. Nobody moves.
2. **WALK** (1.2 s): only the central character walks forward on open floor, with the real walk animation.
3. **SPREAD** (3 s): the static starts (`audio/victor.mp3`, from a random point). The floor breaks apart from under the player and the break races outward (radius `p^1.2`) until the whole screen is covered. Broken tiles are stale, split, displaced or missing, and missing ones show the crimson void; the void backdrop (blobs, cracks, shards, specks) fades in. Glitch intensity grows with `p^2`: shake, scanlines, displacement, tile re-rolls, flashes, short freezes (80-160 ms) and echo alpha rise with it. Tiles go missing faster after they break, so by the end almost nothing of the floor is left. The player moves erratically, switching every 0.8 s down to 0.25 s: fast walk (1.5-3x), a stuttering rewind facing forward, a 2-tile skip with a ghost, or a brief stop, always on open floor, with echo trails. Followers and guards stay still and fray with the world. One whole-scene rewind (the last 12 frames backwards over 400 ms, with a tracking band) happens once, 55-85% into SPREAD.
4. **ALONE** (2.5 s): only the void, the player and the one floor tile under their feet are left (that tile is drawn clean, moving with them, with a faint crimson edge). The player darts around the screen: every 0.15-0.3 s a fast run (2.5-4x walk), a rewind facing forward, or a 2-3 tile skip, in a new direction each time, never stopping, always on open floor and at least one tile inside the screen. The camera stays fixed. The spot is chosen so that at least 40 tiles are reachable from it on screen (up to 60 random tries), and a player with fewer than 2 open neighbours, or a move that goes nowhere, jumps 2-5 tiles to a random open tile instead. The glitch runs at full strength on what is left.
5. **FREEZE** (1 s): the screen holds its last glitched frame and nothing moves. The static keeps playing.
6. **SNAP** (0.35 s): a whiplash. 0-120 ms the frozen frame is yanked: it zooms 1.0 to 1.3 about the player, with smear copies and a sideways jerk (+24 px, then -12 px). At 120 ms is the impact: the static stops hard, one frame flashes, and the next cycle is set up (another central character, floor, spot, party and guards). From 120 to 350 ms the next cycle's clean frame flies back together, cell by cell, each cell starting 1-3 tiles away and easing into place with an ease-out-back overshoot, over the void that fades out, with a shake that decays to 0.

The central character changes every cycle (shuffled, never the same twice in a row), on a random floor and open spot, facing a random way, with 1 to 4 followers trailing and 1 to 3 guards facing them. The first cycle starts from where the player is, with no snap before it. The central character is set by assigning `gameState.currentCharacter` directly (not `switchToCharacter`, which starts the break logic), and the NPC list is rebuilt without the central character, as a switch does. Characters are drawn once per frame: the floor is rendered without them (`renderFloor`), then each one is drawn alone into its own canvas and laid over the floor. Everything is tuned by the named constants at the top of `map/mapTimeBreak.js`, `map/mapTimeBreakMotion.js` and `map/mapTimeBreakCycle.js`.

Audio: the break stops the background track (`startGlitchSequence()` calls `stopMusic()`). The static (`audio/victor.mp3`) plays from the start of SPREAD through FREEZE, at the game's volume, and stops hard at the snap's impact.

## Files

| File | What it does |
|------|--------------|
| `map/mapTargetGame.js` | Classic script. `NicholasMiniGame` (target game: rules, fall speed from the character's battle speed, pixel-art rendering, HUD). |
| `map/mapMiniGames.js` | Classic script. `LogicPuzzleEngine` (patterns, board generation, GF(2) solver). `LogicPuzzleMiniGame` (puzzle UI, input, move limit, auto-solve). |
| `map/mapEnding.js` | `EndingManager`: time break and Victor ending, complete and incomplete endings, failure ending, restart. Exports `ENDING_VIDEO_SRC` and `COMPLETE_ENDING_PAGE`. |
| `map/mapTimeBreak.js` | `TimeBreak`: the time break loop. Cycles (CALM, WALK, SPREAD, ALONE, FREEZE, SNAP), the spread, broken tiles, the glitch layer, the void backdrop, the snap. Draws onto `game.canvas`. |
| `map/mapTimeBreakMotion.js` | Time break motion: the player's walk, SPREAD and ALONE moves, echoes and ghosts, the per-character sprite canvases, and the whole-scene rewind. Mixed into `TimeBreak.prototype`. |
| `map/mapTimeBreakCycle.js` | Time break cycles: the central character rotation, the cycle's placement (floor, spot, party, guards), the actor list, parking, and the static sound. Mixed into `TimeBreak.prototype`. |
| `gameMiniGames.js` | `SwitchGame` mixin: start the Nicholas game, handle its result (unlock or challenge), start and finish logic puzzles. |
| `dialogue/dialogueSpecial.js` | Result lines for the Nicholas game (`nicholasMinigame`). |
| `map/mapInteractions.js` | `handlePuzzleChest` and `onLogicPuzzleComplete`: opens puzzles from chests and records the result. |
| `css/switch-base.css` | Styling for the glitch overlay (`#glitchOverlay` in `index.html`). The overlay stays hidden now; the time break draws on the canvas. |
