# Switch map: quest system

Each playable character has a quest: an ordered list of steps. A step with `unlockPlayable` makes that character available for switching when it is done. Finishing a quest marks it complete and queues any completion notice. The quest data is in `map/mapQuestData.js`. The engine that advances steps is `map/mapQuestLogic.js`. The quest HUD, quest log and unlock messages are in the UI modules.

## How it connects

- `game.js` creates `this.questLogic = new MapQuestLogic(gameState)`, which is the engine. `questLogic.syncAll()` checks every active step and advances it when its condition is met; `game.js` runs it when a save is loaded and saves if anything changed. `MapOrchestrator.onQuestCompleted()` emits `questCompleted`, which `GameOrchestrator.onQuestCompleted()` handles.
- Dialogue completes switch steps through `questLogic.completeQuestStep()` (`dialogueLogic.js`). Dialogue, battle, minigame, interaction, character-switch and ending code call `questLogic.autoCompleteHistoricalActions(id)` so a player who already did a step's work is not stuck on it (see "Backwards compatibility" below).
- `game.mapQuests` (`MapQuests`) does not advance steps. It supplies the unlock requirement message (`getUnlockRequirementMessage`, used by `gameCharacters.js`) and the quest description and progress text in the HUD (`updateQuestUI`, called from `gameUI.js`). It also has its own copy of the step checks (`checkQuestStepCondition` and the `check*` methods). Those are not used for progression, but the HUD progress text calls them to show each step's status and reason, so they must stay in sync with `MapQuestLogic.checkStepConditionMet`.
- The quest HUD box (`#questUI`, with `#questDescription` and `#questProgress`) is updated by `MapQuests.updateQuestUI()`, which only writes the DOM when the text has changed since the last call (it runs every frame). The quest log modal (`#questLogModal`, opened with `Q`) is drawn by `MapQuestLogUI.updateQuestLog()`.
- Quest notices (`completionNotice`, and a step's `notice`) are queued with `queueCompletionNotice()` and `queueNotice()` and shown by `MapOrchestrator.showQuestNotices()` as floating text.

## Data model

Each entry in `CHARACTER_QUESTS` (exported also as `QUESTS`) has:

- `name`, `steps` (array), and optional `completionNotice` (lines shown when the quest finishes). Opal's notice is on her `opal_3` step instead (`notice`), since her quest finishes at `opal_5`.
- Each step has `id`, `name`, `description`, `checkType`, `checkData` (what to check, for example `{ character: 'austine' }`), optional `characterRequired`, and `unlockPlayable` (the character this step unlocks for switching). A step may also have `notice` (lines queued as floating text when that step is done) and `completes: true` (finishes the quest there).

The quests in the game (the steps are in the data file; this is the summary):

Austine's steps 3 and 4 are the Ability Amulet: step 3 (`item`, Tyson, `ability_amulet`, "Take the Ability Amulet") is done when Tyson holds it, which he gets from Courtyard Droll's drop on West 5F (the guard's `drops`, see `docs/game-switch-map-interactions.md`, "Guards with an owner"). Step 4 (`give_item`, Tyson to Austine) is recorded when Tyson talks to Austine while holding it (`recordItemsGiven`), and it unlocks Austine. Older saves: `renameRetiredItems` (`map/mapCharacters.js`) renames `necessary_item` to `ability_amulet` on load; a completed step stays completed because the step ids did not change.

| Character | Steps | Check types used | Unlocks playable |
|-----------|-------|------------------|------------------|
| Austine | 5 | interaction, dialogue, item, give_item | Austine |
| Isabela | 5 | interaction, dialogue, talk_to_all, grist, weapon_upgrade | Isabela |
| Alexis | 5 | interaction, dialogue, defeat_boss, collect_weapons | Alexis |
| Nicholas | 5 | interaction, dialogue, minigame, item, give_item | Nicholas |
| Tyson | 5 | interaction, dialogue, step_done, enter_boss_combat | Tyson |
| Chloe | 5 | interaction, dialogue, pet_delivered, level | Chloe |
| Opal | 5 | interaction, defeat_enemy, fraymotifs, switched_away, alexis_met_opal | (starts playable) |
| Victor | 5 | interaction, dialogue, all_quests_complete, character_switch, location | Victor (final character) |

Opal's quest has five steps, in two parts:

1. Opal's part (steps 1 to 3, `opal_1` to `opal_3`): talk to Austine, defeat one enemy, use all five Fraymotifs. Her part is done when `opal_3` is done (`gameState.opalPartDone()`, which reads `stepDone('opal', 'opal_3')`). That shows "Opal's part is done. Talk to another dreamer to switch to them." (the notice is on `opal_3`). Until it is done the spire stairs are guarded for every character (all three steps can be done on 1F and 2F). Once it is done the spires open to everyone but Opal (`docs/game-switch-map-towers.md`, "Opal's limits"), Tyson unlocks (`tyson_3`, `step_done` on `opal_3`), and the guards stop spotting her.
2. Leaving her (steps 4 and 5): `opal_4` "Switch to another dreamer" is done the first time the player story-switches or TAB-switches away from Opal after her part (`gameState.opalLeftAfterPart`, set by `noteCharacterLeft` in `switchToCharacter` and `swapControlTo`). From then until Alexis talks to her, Opal cannot be played: `canSwitchToCharacter('opal')` is false (`opalWaitsForAlexis`), so TAB and the party refuse her, and picking "Switch character" with her (anyone but Alexis) makes her answer "Not right now. I need to talk to Alexis first. Have them come find me." instead of switching. `opal_5` "Alexis talks to Opal" (`characterRequired: 'alexis'`, `completes: true`) is done when Alexis, played, talks to Opal (`alexisMetOpalAfterQuest`, set by `MapSentries.noteTalk`, which then runs the quest sync). Her quest is complete after that; `hasFinishedQuest('opal')` means all five steps.

A spire sentry win does not count for `opal_2`, but its charge and the fraymotifs used in it do count for `opal_3`. Chloe's `pet_delivered` step counts the rescue of the lost pet, not picking up an item.

Check types added for these: `step_done` (`checkData: { quest, step }`, the step id; true once the quest has moved past it), `switched_away` (`GameState.settleOpalLeft()`), and `alexis_met_opal` (`gameState.alexisMetOpalAfterQuest`). `opalPartDone()` replaces every "Opal's first three steps are done" test (spires, walkers, guards, Tyson's unlock, the completion notice, the map checker's model), so only the lock is new behaviour.

## Step checks (`checkStepConditionMet` in `mapQuestLogic.js`)

The engine reads the game state directly:

- `interaction`: `gameState.interactions[character] > 0`.
- `dialogue`: `gameState.dialogues["<character>_<dialogueKey>"] === true`.
- `item`: the item is in some inventory (or in the required character's inventory when `characterRequired` is set).
- `grist`: `gameState.getGrist(type) >= amount`, with `checkData: { type, amount }` (a grist id such as `zillium`). Isabela's step 4 is a zillion Zillium (`amount: 1000000000`), taken from her chest. Completing a step moves `currentStep` on, so a step is never checked again: spending the Zillium on the Axe of Zillyhoo later does not undo it. The HUD copy (`checkGrist` in `mapQuests.js`) shows the reason as `Collect a zillion Zillium grist`.
- `step_done`: another quest's step is done (`gameState.stepDone(quest, stepId)`). Tyson's step 3 is `step_done` on `opal_3`.
- `switched_away`: Opal has been left after her part (`gameState.settleOpalLeft()`, which also settles old saves).
- `alexis_met_opal`: `gameState.alexisMetOpalAfterQuest` is true.
- `weapon_upgrade`: `weaponUpgrades[character] === true`. Isabela's step 5 is set when she alchemizes the Axe of Zillyhoo (`mapAlchemy.js`): "Alchemize the Axe of Zillyhoo (Axe + Zillium)".
- Other check types (boss defeat, weapons collected, minigame, level, location, fraymotifs and so on) read the matching counters in `GameState`, such as `bossesDefeated`, `miniGameScores`, `levels`, `visitedLocations` and `usedFraymotifs`.

`completeQuestStep(characterId)` marks the step done and moves `currentStep` on. When the last step is done it sets `completed`, pushes the completion notice, and unlocks the playable character if the step had `unlockPlayable`. `unlockCharacter(id)` adds the character to `unlockedCharacters`.

`getQuestProgress`, `getAllQuestProgress`, `getCompletedQuestCount` and `getActiveQuests` give the views the UI needs.

## Backwards compatibility

- `repairQuestProgress(gameState, characterId)` (`mapQuestLogic.js`, imported by `mapQuests.js`) settles saves where a quest's position is past its last step. The quest is marked complete.
- `autoCompleteAllQuests()` runs `autoCompleteHistoricalActions` for every quest in data order. Every call site that used to list the eight characters by hand calls this instead.
- `recordItemsGiven(characterId, npcId)` marks a `give_item` step done when its giver (`characterRequired`) talks to the recipient while still holding the item (`hasInInventory`). The item is not removed. Tyson's and Nicholas's steps are both data-driven, so no talk alone completes them.
- `autoCompleteHistoricalActions(characterId)` looks at what the save already records (interactions, dialogues, items, defeated bosses, switches) and moves a quest past every step the player has already done. It is called from the code paths that produce those records, so a quest that was shortened or re-ordered in an update does not leave a player stuck.
- Opal's old saves completed at her third step, before `opal_4` and `opal_5` existed. `repairQuestProgress` reopens a completed quest whose `currentStep` is before its last step, so she is at `opal_4` on load. `settleOpalLeft` then finishes `opal_4` when someone else is playing (or Alexis has talked to her), and the quest sync finishes `opal_5` when `alexisMetOpalAfterQuest` is set. Only Opal's old quest completed before its last step, so no other quest is reopened.

## Files

| File | What it does |
|------|--------------|
| `map/mapQuestData.js` | `CHARACTER_QUESTS` (exported as `QUESTS`): every character's steps, check types, unlocks and notices. |
| `map/mapQuestLogic.js` | `MapQuestLogic`: the step engine (`syncAll`, `getCurrentQuestStep`, `completeQuestStep`, `checkStepConditionMet`, `unlockCharacter`, `autoCompleteHistoricalActions`, progress getters). Also `queueCompletionNotice`, `repairQuestProgress`. |
| `map/mapQuests.js` | `MapQuests`: unlock requirement messages and the quest HUD text (`updateQuestUI`, `getQuestProgressText`). Has a second copy of the step checks, used only for the HUD text (progression uses `MapQuestLogic`). |
| `map/mapQuestLogUI.js` | `MapQuestLogUI`: the quest log modal, with expandable quest chains (`updateQuestLog`, `renderCharacterQuest`). Exports `questStepText(gameState, id)`, the "Step n: ... (progress)" line, also used by the stats window's Current Quest box. The entry of the character you play now has the `quest-mine` class (gold glow, `css/switch-menus.css`). |
| `map/mapItems.js` | Item names shown in quest text (`itemName`). |
| `map/mapCharacters.js` | `GameState` fields the checks read and `unlockCharacter` / `canSwitchToCharacter`. |
| `css/switch-menus.css` | Styling for the quest log and quest chain list. |
