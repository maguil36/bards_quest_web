# Switch battle: orchestration, state, AI and audio

The battle is a turn-based fight that starts when a guard catches the player on the map. This doc covers how a fight starts, how it is tracked, how it ends, and the enemy AI and music. The combat rules are in `docs/game-switch-battle-combat.md`, the Fraymotifs in `docs/game-switch-battle-fraymotifs.md`, the screen in `docs/game-switch-battle-ui.md`, and the visual effects in `docs/game-switch-battle-animations.md`.

## How it connects

Encounter path, from the map to the battle and back:

1. `MapAI` (`map/mapAI.js`) sees the player and calls `game.startAgentCombat(agent)`, which is defined in `gameAgents.js`. That stops the encounter music and calls `GameOrchestrator.onCombatTriggered(agent)`.
2. `GameOrchestrator.switchToBattleMode(agent)` pauses the map and dialogue orchestrators, stops the map music, marks bosses as entered, and calls `BattleOrchestrator.startBattle({ playerName, playerLevel, enemy..., agent })`.
3. `BattleOrchestrator.startBattle` builds the player and enemy data (`getCombatantData` from `battleCombatData.js`, or the enemy object passed in), starts `BattleState`, plays the enemy's music (`BattleAudio.playEnemyMusic`), and calls `BattleController.startAgentCombat(agent, playerData, enemyData)`.
4. `BattleController.startAgentCombat` calls `PokemonCombatSystem.startCombat(enemy, player)`, applies saved stage changes from `gameState.pendingCombat`, and shows the UI (`battleUI.show`). It sets `battleUI.onMoveSelected` and the other handlers.
5. The player acts. Each choice goes to `BattleController.useCombatMove(index)`, `useStrifeAction(action)` or `useFraymotif(index)`. These run the combat engine, play the animations, and then call `executeEnemyTurn()` when the player's part is done.
6. When one side reaches 0 HP, `executeEnemyTurn()` or the move result calls `BattleController.endCombat(playerWon, resetOnly)`. That hides the UI and either marks the agent defeated (`gameState.defeatAgent` or `defeatTransientAgent`) or, on defeat, shows the failure ending (`EndingManager.triggerFailureEnding`).
7. `endCombat` forwards to `BattleOrchestrator.endBattle(playerWon, resetOnly)`. That saves the player's Fraymotif charge (capped at 1000) to `gameState.characters[id]`, ends `BattleState` to produce a summary, and emits `battleEnd`. `GameOrchestrator.onCombatEnded` then awards XP, records boss results, updates quests, and returns to the map.

`BattleController._saveCombatSnapshot()` runs after each action when a `pendingCombat` exists. It copies HP and stage changes into `gameState.pendingCombat`, saves the player's HP and Fraymotif charge to `gameState.characters`, and saves the game. `GameOrchestrator.switchToBattleMode` uses `pendingCombat` (matched by the agent's spawn point) to restore an interrupted fight after a reload.

## Classes

| Class | Role |
|-------|------|
| `BattleOrchestrator` (`BattleOrchestrator.js`) | Battle-mode driver. Extends `BaseOrchestrator`. Builds the combatants, starts and ends the battle, and forwards input. Emits `battleEnd`. |
| `BattleState` (`BattleState.js`) | Battle bookkeeping: turn count, damage dealt and taken, current agent, and a snapshot for the UI. `startBattle`, `endBattle` (returns the summary), `incrementTurn`, `recordDamageDealt`, `recordDamageTaken`, `getBattleSnapshot`. |
| `BattleController` (`battleController.js`) | Turns the player's and enemy's choices into combat calls and UI updates. Owns `startAgentCombat`, `useCombatMove`, `useStrifeAction`, `apparateOut`, `executeEnemyTurn`, `useFraymotif`, `endCombat`. Uses `BattleAI` for enemy moves. |
| `PokemonCombatSystem` | The rules engine. See `docs/game-switch-battle-combat.md`. |
| `BattleUI` | The screen. See `docs/game-switch-battle-ui.md`. |
| `BattleAI` and `pickEnemyMoveIndex` (`battleAI.js`) | Enemy move choice. |
| `BattleAudio` (`BattleAudio.js`) | Enemy battle music per enemy id, victory jingle, mute and volume. |

## Enemy AI (`battleAI.js`)

Each enemy move has an `aiWeight` (default 1) that sets how often the enemy picks it. `pickEnemyMoveIndex(enemy, player)` adjusts those weights for the situation:

- Bosses (`dd`, `cd`, `hb`, `ss`) start healing at half HP (`BOSS_HEAL_HP`). Regular enemies only heal below 30% (`AGENT_HEAL_HP`).
- When the player is below 35% (`PLAYER_LOW_HP`), the enemy favours its big hits.
- `BattleAI.selectEnemyMove(enemy, player)` is called by `BattleController.executeEnemyTurn()`. The combat engine's `chooseEnemyMoveIndex()` calls `pickEnemyMoveIndex()` directly for enemy moves within turn resolution. Both use the same weights.

## Battle audio (`BattleAudio.js`)

`playEnemyMusic(enemyId)` looks up the track in `getEnemyMusicConfig(enemyId)` and plays it, unless muted. `playVictory(volume, duration)` plays the victory jingle. `stopMusic()`, `setVolume()` and `toggleMute()` control the battle track. The map's own music is in `map/mapAudio.js`.

## Standalone battle (`StandaloneBattle.js`)

`StandaloneBattle` is a wrapper that would start a battle without the map. **It is not loaded by `index.html`, nothing in the repo uses it, and its import of `../gameState.js` points at a file that does not exist**, so importing it would fail. Treat it as dead code; it is kept for reference only. It also sets `window.StandaloneBattle`.

## Shared globals

Some battle code reads `window` globals instead of importing. `battleCombatData.js` publishes `window.CHARACTER_STATS`, `WEAPON_DATABASE`, `DEFAULT_WEAPONS`, `ABILITY_DESCRIPTIONS`, `STRIFE_OPTIONS`, `STRIFE_CATEGORIES`, `ENEMY_MOVES` and `ABILITIES`. `battleFraymotifData.js` publishes `window.getFraymotifAbilities` and `window.getFraymotifBackground`. `battleController.js`, `battleUIPanels.js` and `dialogueLogic.js` read them through `window`. The import is the reliable source; the globals only work because the module has already run. New code should import the value instead.

## Files

| File | What it does |
|------|--------------|
| `battle/BattleOrchestrator.js` | `BattleOrchestrator`: builds combatants (`startBattle`), delegates moves to the controller, ends the battle (`endBattle`), emits `battleEnd`, saves Fraymotif charge. |
| `battle/BattleState.js` | `BattleState`: battle record, turn counter, damage totals, current agent, snapshot, summary on end. |
| `battle/battleController.js` | `BattleController`: fight flow for player moves, strife, Fraymotifs, enemy turn, end of combat and defeat handling. |
| `battle/battleAI.js` | Enemy move weights (`pickEnemyMoveIndex`) and `BattleAI`. |
| `battle/BattleAudio.js` | `BattleAudio`: enemy music, victory jingle, volume and mute. |
| `battle/StandaloneBattle.js` | Unused standalone wrapper. Broken import (`../gameState.js`). Not loaded. |
| `orchestration/GameOrchestrator.js` | `switchToBattleMode`, `onCombatTriggered`, `onCombatEnded`, XP and level-up, boss tracking. |
| `gameAgents.js` | `SwitchGame` mixin: `startAgentCombat` (map to battle), and the battle-facing helpers forwarded to `BattleController`. |
| `map/mapAI.js` | Guard detection that starts the encounter (see the map core doc). |
| `battle/battleCombatData.js` | Combatant stats and the battle data tables (see the combat doc). |
