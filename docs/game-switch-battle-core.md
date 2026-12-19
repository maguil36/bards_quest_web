# Switch battle: orchestration, state, AI and audio

The battle is a turn-based fight that starts when a guard catches the player on the map. This doc covers how a fight starts, how it is tracked, how it ends, and the enemy AI and music. The combat rules are in `docs/game-switch-battle-combat.md`, the Fraymotifs in `docs/game-switch-battle-fraymotifs.md`, the screen in `docs/game-switch-battle-ui.md`, and the visual effects in `docs/game-switch-battle-animations.md`.

## How it connects

Encounter path, from the map to the battle and back:

1. `MapAI` (`map/mapAI.js`) sees the player and calls `game.startAgentCombat(agent)`, which is defined in `gameAgents.js`. That stops the encounter music and calls `GameOrchestrator.onCombatTriggered(agent)`.
2. `GameOrchestrator.switchToBattleMode(agent)` pauses the map and dialogue orchestrators, stops the map music, marks bosses as entered, and calls `BattleOrchestrator.startBattle({ playerName, playerLevel, enemy..., agent })`.
3. `BattleOrchestrator.startBattle` builds the player and enemy data (`getCombatantData` from `battleCombatData.js`, or the enemy object passed in), starts `BattleState`, plays the enemy's music (`BattleAudio.playEnemyMusic`), and calls `BattleController.startAgentCombat(agent, playerData, enemyData)`.
4. `BattleController.startAgentCombat` calls `PokemonCombatSystem.startCombat(enemy, player)`, applies saved stage changes from `gameState.pendingCombat`, and shows the UI (`battleUI.show`). A fight with a boss in it first plays the VS screen (`battleVsScreen.js`, about 2.4 s), then the strife intro. It sets `battleUI.onStrifeAction`, `onFragmotifSelected`, `onPotionSelected` and `onAlternateSelected`.
5. The player acts. Each choice goes to `BattleController.useCombatMove(index)`, `useStrifeAction(action, choice)`, `usePotion(id)` or `useFraymotif(index)`. Each first checks that the action can be used (`strifeBlockReason`, the potion rules, Fraymotif charge; a refused one gives the menu back and costs nothing), then calls `_commitTurn(action, play)` (see "Turn flow" below).
6. When one side reaches 0 HP, the turn path calls `BattleController.showVictory()` (a win) or `endCombat(false)` (a defeat). Either can happen in either phase of a turn, and the rest of the turn is dropped. A win goes through the victory screen (see "Victory" below), and only the panel's dismissal calls `endCombat(true)`. A defeat hides the UI and shows the failure ending (`EndingManager.triggerFailureEnding`).
7. `endCombat(playerWon, resetOnly)` stops the victory jingle, hides the UI and, on a win, marks the agent defeated (`gameState.defeatAgent` or `defeatTransientAgent`). It forwards to `BattleOrchestrator.endBattle(playerWon, resetOnly)`. That saves the player's Fraymotif charge (capped at 1000) to `gameState.characters[id]`, ends `BattleState` to produce a summary, and emits `battleEnd`. `GameOrchestrator.onCombatEnded` then awards XP, records boss results, updates quests, and returns to the map.

`BattleController._saveCombatSnapshot()` runs after each action when a `pendingCombat` exists. It copies HP and stage changes into `gameState.pendingCombat`, saves the player's HP and Fraymotif charge to `gameState.characters`, and saves the game. `GameOrchestrator.switchToBattleMode` uses `pendingCombat` (matched by the agent's spawn point) to restore an interrupted fight after a reload. A defeat (`endCombat(false)`, not a reset) clears `pendingCombat` and saves before the failure ending. `GameState.load()` also drops a saved `pendingCombat` when the player is at 0 HP, so a defeated fight never resumes.

## Classes

| Class | Role |
|-------|------|
| `BattleOrchestrator` (`BattleOrchestrator.js`) | Battle-mode driver. Extends `BaseOrchestrator`. Builds the combatants, starts and ends the battle, and forwards input. Emits `battleEnd`. |
| `BattleState` (`BattleState.js`) | Battle bookkeeping: turn count, damage dealt and taken, current agent, and a snapshot for the UI. `startBattle`, `endBattle` (returns the summary), `getBattleSnapshot`. |
| `BattleController` (`battleController.js`) | Turns the player's and enemy's choices into combat calls and UI updates. Owns `startAgentCombat`, `useCombatMove`, `useStrifeAction`, `apparateOut`, `executeEnemyTurn`, `useFraymotif`, `endCombat`. Uses `BattleAI` for enemy moves. |
| `PokemonCombatSystem` | The rules engine. See `docs/game-switch-battle-combat.md`. |
| `BattleUI` | The screen. See `docs/game-switch-battle-ui.md`. |
| `BattleAI` and `pickEnemyMoveIndex` (`battleAI.js`) | Enemy move choice. |
| `BattleAudio` (`BattleAudio.js`) | Enemy battle music per enemy id, victory jingle, mute and volume. |

## Turn flow (`battleControllerTurns.js`)

The turn sequencing is a mixin on `BattleController` (`turnFlowMethods`). Priority and speed decide the order (rules: `game-switch-battle-combat.md`, "Turn order").

1. `_commitTurn(playerAction, play)`: picks the enemy's move now (`battleAI.selectEnemyMove`, which uses Austine's planned move if there is one), asks `combatSystem.planTurnOrder` for the order, stores `this.turn = { order, enemyMoveIndex, play, playerDone, enemyDone }` (and `lastTurnOrder`), and starts the first phase. `playerAction` is `{ type }` for a strife option, `{ type: 'move', move }`, `{ type: 'potion' }` or `{ type: 'fraymotif', priority }`.
2. `_nextInTurn()` clears the log and plays the next phase that has not happened, or ends the turn. The player's phase is the `play` function from `useStrifeAction` / `useCombatMove` / `usePotion` / `useFraymotif` (the old code, unchanged); it ends by calling `_nextInTurn()` after its own win check and a short beat once the line has typed (`_beatThen`, 700 ms); only the enemy's phase waits for a SPACE press, so a round has one press. The enemy's phase is `_enemyPhase()`.
3. `_enemyPhase()` runs the chosen move through `executeMove` and plays it: attack animation (skipped when it flinches or hurts itself in confusion), the summary line, block and counter lines, confusion lines, then `_enemyPhaseDone()`. That shows the HP (a counter is its own attack animation and HP change first), then goes to the victory (the enemy fainted from a counter, a confusion self-hit or a residual), the defeat (the player fainted: the player's action never plays when the enemy went first) or `_nextInTurn()`.
4. `_finishTurn()` runs once both phases are done: `handleEndOfTurn()` (statuses, stage timers, the ball and chain's wind-up, regeneration), the lines in the log with a wait if there are any, a win check (a residual can finish the enemy) and then `_beginPlayerTurn()`.
5. `_playerActionFailed(reason, reopen)` is the safety net for an action that is refused after the turn was committed. If the enemy has not acted yet the turn is cancelled (and Austine's planned move is put back) and `reopen` gives the menu back. If the enemy already acted the turn is spent.

`executeEnemyTurn()` still exists for `gameAgents.js` and `BattleOrchestrator.js` (an enemy-only turn: the enemy acts, then the turn ends). The end-of-turn effects used to run between the player's action and the enemy's; they now run after both.

## Party and squad battles (`battleSquad.js`, `battleControllerParty.js`, `battleCombatSquad.js`)

A fight can have up to 4 allies against up to 4 enemies. A plain 1 vs 1 (`combatSystem.isSquad` false) never touches any of this code.

**Who fights.** `GameOrchestrator.switchToBattleMode` asks `pickBattleAllies(game)` (`battleSquad.js`): the player's party members in mode `'follow'`, on the player's floor, within `JOIN_RADIUS_TILES` (6) tiles, in join order, at most 3 (so 4 allies). Members who wait, are farther, or are on another floor stay out. The guard's floor entry may have a `squad` (extra enemy types, docs/game-switch-map-towers.md "Squads"); `squadFightData(types, getData, squadHp, leaderHp)` builds the enemy data and scales every enemy's HP by the fight size (`SQUAD_HP_SCALE`): the squad members by the guard's `squadHp`, the guard itself by its `leaderHp` (default: `squadHp`, as before). The map still shows only the one guard. Both lists go to `BattleOrchestrator.startBattle({ squad: { allyIds, enemies } })`, then to `BattleController.startAgentCombat(agent, playerData, enemyData, squad)` and `PokemonCombatSystem.startCombat(enemy, player, squad)`.

**The engine.** The combat system keeps `allies` and `enemies` (battlers, each with its own HP, stats, weapon, stages, statuses, charge, strife options and ability) and, as always, `player` and `enemy`: the acting or defending ally and the acting or targeted enemy. `setActors(ally, enemy)` swaps that pair before each action, so every strife option, move and Fraymotif runs the unchanged 1 vs 1 code (single-target moves hit the chosen target, "enemy stat" effects land on it, self effects on the user, Alexis's Opportunist and Austine's Tactician react to their own action only). Duplicate enemy names get a letter (`DerseGuard A`, `DerseGuard B`).

**A round** (`battleControllerParty.js`, mixed into `BattleController`):

1. Command phase: every living ally in order picks an action. `BattleController.startAgentCombat` wraps the UI callbacks in `_withTarget`: an action aimed at an enemy (`strifeNeedsTarget`, `fraymotifNeedsTarget`) opens the target step when two or more enemies stand (`BattleUI.beginTargetSelect`); with one enemy standing there is no target step. `_commitTurn` stores the choice (`_squadCommit`) instead of playing it, and `_nextCommand` opens the next ally's menu. Escape goes back one ally (`_cancelCommand`).
2. `_resolveRound`: each living enemy picks a move (`BattleAI.selectEnemyMove`) and a living ally (`chooseAllyTarget`: weight 1 at full HP up to 4 at 0 HP). `resolveTurnOrder` orders all combatants by priority, then speed (`foeId` tells the Polearm check which entry a combatant faces). `turn = { squad: true, queue }`.
3. `_squadNext` (called by `_nextInTurn`) plays the queue: it skips a fainted actor, replaces a fainted target with a random living opponent (log line `X turns on Y!`), swaps the pair (`setActors`), and runs the saved player action or `_enemyPhase`. Action lines name actor and target (`opal aggrieved with X on DerseGuard A for 40 damage`).
4. `_finishTurn` runs `handleEndOfTurnSquad` (each living ally's and enemy's own end-of-turn effects) and starts the next round.

**End.** Victory when every enemy has fainted (`_enemyDown`; the rewards and the defeated guard are as before, the XP is the sum of all the squad's drops, awarded to you and to each ally who fought). Defeat only when every ally has fainted (`_allyDown`, then the existing failure ending). A fainted ally stays out of the command phase; at the end of a win or a flight everyone's HP and Fraymotif charge are saved to `gameState.characters` and a fainted ally is left at 1 HP (`_saveAlliesAtEnd`). APPARATE and ABSCOND (`apparateOut`) take the whole party out: the leader goes to their own spawn, the allies who fought are placed beside them.

**Saves.** `pendingCombat` keeps its 1 vs 1 fields (the map guard and the character you play). A squad fight adds `allyIds`, `allyStages` and `squadEnemies` (id, HP, stages); an old save without them restores as a 1 vs 1 (or a squad fight from the current floor data with full HP). Every ally's HP and charge are written to `gameState.characters` after each action.

**Solo.** A guard with `solo: true` (map `agentAt` carries it; `GameOrchestrator` asks for no followers) fights alone: Jack Noir (`ss`).

**Balance.** `tools/switch-test/lib/squadSim.mjs` is a headless simulator (the real engine, no UI) used to tune the HP scale and the squads. See `docs/game-switch-map-towers.md`, "Squads", for the numbers.

## Victory (`showVictory`, `dismissVictory`)

Every win path (the places in `battleController.js` and `battleControllerTurns.js` that see `enemy.hp <= 0`) calls `showVictory()` after its own 1 s wait for the faint effect. The steps, in order:

1. `showVictory()` sets `victoryPending` and waits (`waitForBattleTextIdle`) until the battle log has no line still typing. It gives up after 10 s.
2. A 600 ms beat.
3. `openVictoryPanel()` stops the fight music (`battleAudio.stopMusic()`), starts the victory jingle (`battleAudio.playVictory(volume)`, muted when the audio manager is muted) and shows the Victory panel (`battleUI.showVictoryPanel`, in `battle/battleUIVictory.js`). The panel reads: VICTORY!, `<Enemy> was defeated!`, `XP +N` (`CHARACTER_STATS[enemy.id].xpDrop`), a level line when the XP crosses a level (`previewLevelUp`, the same level^3 rule and cap 100 as `GameOrchestrator.awardXP`), and a blinking SPACE prompt.
4. The panel waits. A SPACE or Enter press closes it only when it is a fresh press: auto-repeat is ignored and a key already held when the panel opened must be released and pressed again (`heldKeys`, `victoryBlockedKeys`). A click closes it (ignored for the first 300 ms). The key event is taken in the capture phase, so the map never sees it.
5. `dismissVictory()` calls `battleAudio.stopVictory()` (fades the jingle out over 250 ms and pauses it), `battleUI.hideVictoryPanel()`, then `endCombat(true)`. The XP is only applied after this, in `GameOrchestrator.onCombatEnded`. The preview does not change any stats.

The jingle is no longer a fixed 6 s clip. It plays while the panel is open. `startAgentCombat` and `endCombat` also call `stopVictory()` and hide the panel, so a new fight or any other battle end never leaves the jingle running. The map's floating text after a win is now `+N XP`.

## Enemy AI (`battleAI.js`)

Each enemy move has an `aiWeight` (default 1) that sets how often the enemy picks it. `pickEnemyMoveIndex(enemy, player)` adjusts those weights for the situation:

- Bosses (`cd`, `hb`, `dd`, `ss`) are item kits too, phase by phase: `pickKitMoveIndex` hands them to `pickBossMoveIndex` (`battleBossAI.js`); the phase change is `_bossGate` (`battleControllerBoss.js`), checked at each action and before each player turn (combat doc, Bosses). The Dignitary's round setup (`_bossRoundSetup`) runs before the minions choose; Jack Noir's stance is read in `_jackWrap` on the player's action (1 vs 1).
- Regular enemies (`derseGuard`, `derseAgent`, `derseArchagent`) have item kits and are chosen by `pickKitMoveIndex` (`battleEnemyAI.js`): rules per type from the design doc, with a weighted fallback. The `group` function the combat system attaches to each enemy (`attachEnemyGroup`, non-enumerable) gives the item AI the party and the enemy side.
- Bosses (`dd`, `cd`, `hb`, `ss`) start healing at half HP (`BOSS_HEAL_HP`). Regular enemies only heal below 30% (`AGENT_HEAL_HP`).
- When the player is below 35% (`PLAYER_LOW_HP`), the enemy favours its big hits.
- `BattleAI.selectEnemyMove(enemy, player)` is called by `BattleController._commitTurn()` at the start of each turn. The combat engine's `chooseEnemyMoveIndex()` calls `pickEnemyMoveIndex()` directly for enemy moves within turn resolution. Both use the same weights.

### Planned move (`planEnemyMove`, `takePlannedMoveIndex`)

While Austine fights holding the Ability Amulet (`BattleController._enemyPreviewActive()`), the enemy's next move is decided at the start of each player turn, before the player picks, so his preview (`battle/battleUIIntel.js`) shows the move the enemy really makes. For every other fight nothing is planned and the enemy chooses at the start of its own turn, as before:

- `BattleController.startAgentCombat` calls `battleAI.planEnemyMove(enemy, player)` (preview only) after the saved stages are applied and before the intro. `BattleController._beginPlayerTurn()` (used wherever a new player turn opens the strife menu) plans again and then sets the phase to `selecting`. The plan is stored as `enemy.plannedMoveIndex`.
- The turn consumes it. `BattleController._commitTurn()` calls `battleAI.selectEnemyMove()`, which calls `takePlannedMoveIndex(enemy)`. That returns the planned index when it is a valid move index, and always deletes the stored value. With no valid plan it rolls as before (`pickEnemyMoveIndex`).
- The combat engine's `chooseEnemyMoveIndex()` (`battleCombat.js`) uses the same `takePlannedMoveIndex` first.
- In Austine's preview fights the plan is made before the player's action, so it does not see stage changes or damage his own move causes this turn, nor the end-of-turn ticks. This is the price of a truthful preview; other fights are unaffected.
- `debug/debugAI.js` still calls `pickEnemyMoveIndex` directly. `debug/debugBattle.js` replaces `ai.selectEnemyMove`, which bypasses the plan.

### Counter preview (`bestCounterOption`)

`bestCounterOption(player, enemy, plannedMove, options)` in `battleAI.js` is pure and deterministic. It returns the strife option to highlight:

1. A heal: the strongest damage option (`DAMAGE_RANK`: ANNIHILATE, ASSAIL, ASSAULT, then AGGRIEVE and ADJUDGE; AVENGE is a block now and is not ranked).
2. Any other move with no `power` (a stat move) leaves a free turn: a self-buff (`SELF_BUFF_OPTIONS`: AGGRESS for ATK, ACCUSE for SP.ATK, ANALYZE for crit) whose stage is still below +2, in list order, else the strongest damage option.
3. A damaging move while the player is at or below 35% HP (`PLAYER_LOW_HP`): a defensive option the character has (`abjure`, `avenge`, `avoid`, `apparate`, `abscond`; block moves fail when used repeatedly, but the preview does not track that), else the strongest damage option.
4. A damaging move while the player is healthy: an option that lowers the matching enemy attack (`accost` and `apologize` for ATK, and for a special move SP.ATK), if that stage is above -2. Otherwise the strongest damage option.
5. Items (`category: 'item'`) are never chosen. ANTHEM is only a candidate with a full charge of the ally's own (1000), and ranks top when it is. (A player can open the menu at any charge.)


## Battle audio (`BattleAudio.js`)

`playEnemyMusic(enemyId)` looks up the track in `getEnemyMusicConfig(enemyId)` and plays it, unless muted. `playVictory(volume)` starts the victory jingle on its own `Audio` element (kept in `victoryJingle`) and returns it. `stopVictory(fadeMs = 250)` fades that element out and pauses it. `stopMusic()`, `setVolume()` and `toggleMute()` control the battle track. The map's own music is in `map/mapAudio.js`.

## Shared globals

Some battle code reads `window` globals instead of importing. `battleCombatData.js` publishes `window.CHARACTER_STATS`, `WEAPON_DATABASE`, `DEFAULT_WEAPONS`, `ABILITY_DESCRIPTIONS`, `STRIFE_OPTIONS`, `STRIFE_CATEGORIES`, `ENEMY_MOVES` and `ABILITIES`. `battleFraymotifData.js` publishes `window.getFraymotifAbilities` and `window.getFraymotifBackground`. `battleController.js`, `battleUIPanels.js` and `dialogueLogic.js` read them through `window`. The import is the reliable source; the globals only work because the module has already run. New code should import the value instead.

## Files

| File | What it does |
|------|--------------|
| `battle/BattleOrchestrator.js` | `BattleOrchestrator`: builds combatants (`startBattle`), delegates moves to the controller, ends the battle (`endBattle`), emits `battleEnd`, saves Fraymotif charge. |
| `battle/BattleState.js` | `BattleState`: battle record, turn counter, damage totals, current agent, snapshot, summary on end (the summary carries `squad`). |
| `battle/battleController.js` | `BattleController`: the player's actions (moves, strife, potions, Fraymotifs), victory, end of combat and defeat handling. |
| `battle/battleControllerTurns.js` | `BattleController` mixin: the turn sequencing (`_commitTurn`, `_nextInTurn`, the enemy phase, `_finishTurn`). |
| `battle/battleTurnOrder.js` | Who acts first (priority, speed, ties). Pure functions. |
| `battle/battleControllerParty.js` | `BattleController` mixin: the party / squad battle (command phase, targets, round resolution, retargeting, win and defeat checks, saves). |
| `battle/battleSquad.js` | Pure rules of party / squad battles: who joins (`pickBattleAllies`), which actions need a target, `chooseAllyTarget`, `squadFightData` (HP scale), `nameDuplicates`. |
| `battle/battleAI.js` | Enemy move weights (`pickEnemyMoveIndex`), the planned move (`BattleAI.planEnemyMove`, `takePlannedMoveIndex`) and the counter preview (`bestCounterOption`). |
| `battle/battleEnemyAI.js`, `battle/battleEnemyItems.js`, `battle/battleCombatEnemyItems.js` | The regular enemies' item kits, their AI rules and effects (see the combat doc, "Enemy items"). |
| `battle/BattleAudio.js` | `BattleAudio`: enemy music, victory jingle (`playVictory` / `stopVictory`), volume and mute. |
| `battle/battleVsScreen.js` | The boss VS screen before the intro (a fight with a boss, see `docs/game-switch-battle-animations.md`, "Boss VS screen"). |
| `battle/battleUIVictory.js` | `BattleUI` mixin: the victory panel (`showVictoryPanel`, `hideVictoryPanel`, `dismissVictory`, `isVictoryOpen`). |
| `orchestration/GameOrchestrator.js` | `switchToBattleMode`, `onCombatTriggered`, `onCombatEnded`, XP and level-up, boss tracking. |
| `gameAgents.js` | `SwitchGame` mixin: `startAgentCombat` (map to battle), and the battle-facing helpers forwarded to `BattleController`. |
| `map/mapAI.js` | Guard detection that starts the encounter (see the map core doc). |
| `battle/battleCombatData.js` | Combatant stats and the battle data tables (see the combat doc). |
