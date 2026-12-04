# Switch game: debug mode and auto tests

Debug mode lets you (or the test runner) go anywhere in the map, start any battle, and auto-test every fraymotif, strife option, enemy move and guard, so these do not need to be checked by hand. It uses the game's real objects and entry points (real floor changes, real encounter path, real battle buttons), not copies of the state.

## Opening debug mode

- Add `?debug=1` to the game URL: `/games/switch/index.html?debug=1`, or run `localStorage.switchDebug = '1'` once.
- `game.js` then loads `debug/index.js` with a dynamic `import()` after the game is created. Without the flag nothing from `debug/` or `css/switch-debug.css` is fetched, so normal play is unchanged.
- Press the backtick key (`` ` ``) to open or close the panel. While it is open real key presses do not reach the game (typing in its fields still works); Esc closes it. Shift+click on the map teleports to that tile.

## The panel (`debug/debugPanel.js`, `css/switch-debug.css`)

Live readout (character, HP, mode, floor, tile, nearby guards and whether they patrol, are alerted or chase), then: teleport (floor + tile), character switch and unlock all, quest step set and done, give item and grist, toggles (God, No fights, Full charge, Seed), a battle launcher (character x enemy) and buttons for each auto test with a compact result list (failures show their problems).

## `window.SwitchDebug`

All methods that wait return promises. Tile coordinates are local to a floor (the ASCII row and column of the floor data, the same numbers `checkMap` prints and the plan page shows).

| Call | What it does |
|------|--------------|
| `game`, `flags` | The `SwitchGame`; `{god, noEncounters, seed}` |
| `ready` | Promise: game loaded and playable |
| `floors()`, `where()`, `mode()` | Floor list (size, stairs, guard count); player floor, tile, mode, character; current mode |
| `teleport(floorId, x, y, opts?)` | Moves the player through `setCurrentFloor` (guards reset, camera snap, floor banner). Result has `blocked: true` if the tile is not walkable. `opts.world` for world tiles, `opts.trigger` to let a stair under the target fire |
| `switchTo(charId, {force})` | Real `switchToCharacter`. By default credits the quest step that unlocks them first |
| `unlockAll({victor})`, `completeAllDialogues()` | Everyone playable (Victor only with `victor: true`); all 42 talk-to dialogues done |
| `setQuestStep(charId, n)`, `completeQuest(charId)` | Quest position (credits unlocks before it) or finished |
| `give(itemId, charId?)`, `setGrist(n)` | Inventory and grist |
| `god(on)`, `noEncounters(on)`, `fullCharge()` | Player cannot drop below 1 HP; guards stop spotting; fraymotif charge 1000 |
| `seed(n)` / `seed(null)` | Deterministic `Math.random`, restored by `null`. Reproducible for the battle logic; the battle animations also draw from it, so keep the same actions for the same result |
| `battle({character, enemy, playerHp, enemyHp, charge, seed})` | Starts a battle through `startAgentCombat` and resolves when the command menu is ready. The enemy is a transient fake guard, so winning or losing it saves nothing |
| `endBattle()` | Ends the open battle through the controller reset path (no XP, no defeat ending) |
| `waitFor(fn or state, ms)` | States: `map`, `battle`, `dialogue`, `menu` (battle command menu ready), `idle` |
| `runFraymotif(char, id, {shots})`, `runAllFraymotifs({characters})` | ANTHEM button, then the fraymotif button |
| `runStrife(char, action)`, `runAllStrife({characters})` | The real action button. APPARATE and ABSCOND are expected to end the battle |
| `runEnemyMove(enemy, i)`, `runEnemyMoves({enemies})` | Forces `ENEMY_MOVES[enemy][i]` on the enemy turn after the player's AGGRIEVE, through the real turn flow, and checks the effect (damage, heal +N, stat stage, multi-hit lines) |
| `runAIChoices({enemy, n})`, `runAllAIChoices()` | Calls the real `pickEnemyMoveIndex` n times per scenario (full HP, enemy low, player low, each stat move saturated) and returns the move shares vs `aiWeight` |
| `runGuardSim({floor, ticks, playerSpots})`, `runGuardSimAll()` | See below |
| `loseBattle({character, enemy})` | Loses a fight through the UI until the end card shows |

Battle tests shorten the 4.5 s button cooldown to 60 ms and press SPACE at every "Press SPACE" prompt. Each test starts a fresh battle (enemy HP 99999 so nothing dies, charge 1000, player at full HP, god on) and returns a result record:

`{name, ok, ms, returnedToMenu, stalled, errors[], cspViolations[], problems[], log[] (battle log lines), numbers[] ("enemy:-101", "player:MISS", "enemy:+20"), hpBefore{player,enemy}, hpAfter, statChanges{player,enemy}, auraIds[], result (fraymotif result), chargeAfter}`.

`ok` is false when `problems` is not empty. Problems are: stalled (no return to the menu in 45 s), page errors and `console.error`, CSP violations, floating numbers that do not add up to each side's HP change, the UI's HP differing from the combat system's, and anything left after the battle ends (fx layer elements, fraymotif canvases, flourish, SPACE prompt, container classes).

### Guard simulation (`debug/debugAI.js`)

Runs the real `MapAI.updateAgents` headless: no rendering, `Date.now` driven by the tick, all changes (guard positions, alerts, saves, player position) put back afterwards. Per floor it reports patrol progress (waypoints visited, standstills) and, for each auto-chosen player spot (near, edge of range, outside range, behind, per guard) or the given `playerSpots` (`[[x, y], ...]` floor-local): when each guard detected the player, started chasing, how close it got, and whether the encounter started. Problems: a patrol point never visited, standing still for 4 s, a chase that never gets close (the guard gives up), a stationary guard that does not spot a player in line within its range.

## Test runner: `npm run test:switch -- <suite>`

`tools/switch-test/run.mjs` (not under `public/`, so it never ships). It starts `astro dev` on a free port (or uses `--url`), opens system Chrome with Playwright (`playwright-core`, found with `import('playwright-core')`, then the `PLAYWRIGHT_CORE` folder, then the npx cache path in `lib/pw.mjs`), applies the site CSP to the game document, runs the suites, and always stops the server.

| Suite | What it does |
|-------|--------------|
| `smoke` | Load, walk (real keys), Q / E / Esc windows, talk then Esc, stairs both ways (walked), save then reload |
| `fraymotifs` | All 35 (`--char opal` for one character) |
| `strife` | Every strife option of every character (`--char`) |
| `enemy-moves` | Every move of every enemy type |
| `ai` | Guard simulation on every floor, plus move choice statistics for every enemy |
| `map` | `node map/checkMap.mjs --fast` in `public/games/switch` |
| `endings` | Incomplete ending (Victor with everything done), complete ending (after visiting `/read/2/1` in the same browser context), failure ending (lose a battle); "Start again" must leave a clean save |
| `all` | All of the above, in that order |

Flags: `--char <id>`, `--shots`, `--url <base>`, `--chrome <path>` (or `CHROME_PATH`), `--headed`. Several suites can be given: `npm run test:switch -- smoke ai`.

Output is one line per test (`ok` / `FAIL`, time) with problems under failures, totals, and the missing-art 404s listed once (they are ignored). The exit code is non-zero on any failure. Each run writes `tools/switch-test/out/<timestamp>/report.json` (every result record) plus images; `out/` is git-ignored. Typical times: smoke 6 s, ai 3 s, endings 15 s, map 1 to 2 min, enemy-moves 3.5 min, strife 5.5 min, fraymotifs 6 min (each battle test 7 to 12 s).

### Screenshots (`--shots`)

- `fraymotifs`: for each fraymotif the runner freezes the debug clock (`SwitchDebug.clock`, which controls `performance.now` and the `requestAnimationFrame` time) at 10, 30, 50, 70 and 90 percent of the animation's duration and screenshots the battle box. It builds one contact sheet per character, `sheet-<char>.png`: one row per fraymotif (name and id), five frames, each labelled with its time in ms. The name banner is hidden in these frames. A fraymotif without its own animation uses the generic fallback; its duration is taken as 1500 ms.
- Other suites: one screenshot per failing test (`fail-<test name>.png`), and a screenshot of each ending screen.

### Reading a failure

Look at `problems` in the console or in `report.json` for that test; `log`, `numbers`, `hpBefore`/`hpAfter` show what happened. To reproduce by hand open `?debug=1`, then `await SwitchDebug.runFraymotif('opal', 'cosmic_canon')` (or the matching `run*` call) in the console, or use the panel's battle launcher.

## Adding a test

1. In-page test: add a function in `debug/debugBattle.js` (battle) or `debug/debugAI.js` (map or AI) that returns a result record. For a battle test use `runTest(name, startOpts, body)`: `body(rec)` clicks the real buttons (`clickWhenReady`) and may push to `rec.problems`; it returns `{ended: true}` if the battle should end, `{driven: true}` if it already drove to the menu, or nothing to let `runTest` drive it. Export it through the returned object, so it appears on `window.SwitchDebug`.
2. Run it from the CLI: add it to `tools/switch-test/lib/suites.mjs` (a list of `[fn, ...args]` through `listRun`, or a scripted suite with `makeRunner` for real keyboard and click flows), and add the suite name to `SUITES` and `ALL`.
3. Add a button in `debug/debugPanel.js` if it should be runnable by hand, and a row in the tables above.

## Notes

- The debug files add a few hooks to normal code: only the dynamic `import()` in `game.js`. Everything else is in `debug/`, `css/switch-debug.css` and `tools/switch-test/`.
- Debug mode changes the live game (teleport, quest steps, god mode) and saves it. Use a throwaway browser profile, or `Restart game` in settings, to go back to a clean save. The runner always uses a fresh browser context.
