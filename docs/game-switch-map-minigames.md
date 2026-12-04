# Switch map: mini-games, logic puzzles and endings

Covers the three non-battle play modes on the map: Nicholas's click game (used to unlock him), the logic puzzle chests (Lights-Out style boards), and the endings (the complete ending video, the Victor swap ending, and the battle-defeat ending).

## Nicholas's click game

- Entered when the player asks to switch to Nicholas (`switchToMinigameMode` in `GameOrchestrator`). `SwitchGame.startSwitchMiniGame()` (`gameMiniGames.js`) sets `inMiniGame` and starts `NicholasMiniGame`.
- `NicholasMiniGame` (classic global, `map/mapMiniGames.js`) draws targets on the canvas. `update()` spawns targets on an interval (`spawnTarget()`) and removes them when they age out or fall off screen. The game ends when every target has been spent (`maxTotalTargets`), and `onComplete(success)` reports whether enough bullseyes were hit. `handleClick(x, y)` scores hits, and `render()` draws the score line (`Bullseye Hits: n/required`).
- On completion, `onMiniGameComplete(success)` (`gameMiniGames.js`) branches:
  - **Unlock** (Nicholas not yet unlocked): success unlocks him (`unlockCharacter`) and the Nicholas quest step is checked; failure shows the failure dialogue.
  - **Challenge** (already unlocked): the score is stored in `miniGameScores` and the result dialogue shows (`showMinigameResultDialogue`, `dialogueSpecial.js` `nicholasMinigame.success` or `failure`).
  - `autoCompleteHistoricalActions('nicholas')` runs in both cases so the quest step is not repeated.

## Logic puzzle chests

Some chests hold a logic puzzle instead of an item. Any character can open them, and Austine can auto-solve them once he has the Ability Amulet.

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
| `triggerGlitchEnding()` | Switching to Victor once `getRemainingInteractionsToFinishGame() === 0` (and Victor can be switched to). `SwitchGame.switchToCharacter` calls `startFinalEnding()`, which stops the map loop (`isGameRunning = false`) and calls this | Switches to Victor, completes his historical steps, then `startEndingSequence()` |

When the switch comes from a dialogue, `startFinalEnding()` waits: `switchToCharacter` sets `endingPending`, and `GameOrchestrator.onDialogueEnded` starts the ending once the dialogue has closed. Input is ignored while the loop is stopped (`handleKeyPress` and `handleCanvasClick` check `isGameRunning`).
| `startEndingSequence()` | Above | `checkEndingType()` picks the ending |
| `triggerFailureEnding()` | Battle defeat, called from `battleController.js` | The incomplete (Victor swap) ending with a Start again button |
| `restartGame()` | The "Start again" button | Clears the saved game (`switchGameState`) and reloads |

`checkEndingType()` returns `'complete'` if the reader has visited `read/2/1` (`hasVisitedReaderPage`). It reads the reader's `progress:visited-series-1` list, which `public/js/reader.js` writes. Otherwise it returns `'incomplete'`.

- **Complete:** `playCompleteEnding()` plays `ENDING_VIDEO_SRC` (`assets/ending/ending.mp4`, relative to the game folder). If the video errors, does not start within `ENDING_VIDEO_TIMEOUT_MS` (15 s), or cannot play, it shows the fallback text "Thanks for playing Bards Quest." **The video file is not in the repo** (the game's `assets/` folder does not exist), so the complete ending currently shows the fallback text.
- **Incomplete:** `startGlitchSequence()` runs the glitch effect (`startGlitchEffect`, `runGlitchLoop`, `renderGlitchFrame`, `startScrambleBurst`, `addRealityBreakEffects`) and `showEndCard()` shows the end card with the restart button.

The ending clears the game save only through `restartGame()`, so a player can still reload the final state.

## Files

| File | What it does |
|------|--------------|
| `map/mapMiniGames.js` | Classic script. `NicholasMiniGame` (click game). `LogicPuzzleEngine` (patterns, board generation, GF(2) solver). `LogicPuzzleMiniGame` (puzzle UI, input, move limit, auto-solve). |
| `map/mapEnding.js` | `EndingManager`: glitch ending for Victor, complete and incomplete endings, failure ending, restart. Exports `ENDING_VIDEO_SRC` and `COMPLETE_ENDING_PAGE`. |
| `gameMiniGames.js` | `SwitchGame` mixin: start the Nicholas game, handle its result (unlock or challenge), start and finish logic puzzles, the minigame prompt. |
| `dialogue/dialogueSpecial.js` | Result lines for the Nicholas game (`nicholasMinigame`). |
| `map/mapInteractions.js` | `handlePuzzleChest` and `onLogicPuzzleComplete`: opens puzzles from chests and records the result. |
| `css/switch-base.css` | Styling for the minigame prompt and the glitch overlay (`#miniGamePrompt`, `#glitchOverlay` in `index.html`). |
