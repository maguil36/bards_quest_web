# Switch map: quest system

Each playable character has a quest: an ordered list of steps. A step with `unlockPlayable` makes that character available for switching when it is done. Finishing a quest marks it complete and queues any completion notice. The quest data is in `map/mapQuestData.js`. The engine that advances steps is `map/mapQuestLogic.js`. The quest HUD, quest log and unlock messages are in the UI modules.

## How it connects

- `game.js` creates `this.questLogic = new MapQuestLogic(gameState)`, which is the engine. `questLogic.syncAll()` checks every active step and advances it when its condition is met; `game.js` runs it when a save is loaded and saves if anything changed. `MapOrchestrator.onQuestCompleted()` emits `questCompleted`, which `GameOrchestrator.onQuestCompleted()` handles.
- Dialogue completes switch steps through `questLogic.completeQuestStep()` (`dialogueLogic.js`). Dialogue, battle, minigame, interaction, character-switch and ending code call `questLogic.autoCompleteHistoricalActions(id)` so a player who already did a step's work is not stuck on it (see "Backwards compatibility" below).
- `game.mapQuests` (`MapQuests`) does not advance steps. It supplies the unlock requirement message (`getUnlockRequirementMessage`, used by `gameCharacters.js`) and the quest description and progress text in the HUD (`updateQuestUI`, called from `gameUI.js`). It also has its own copy of the step checks (`checkQuestStepCondition` and the `check*` methods). Those are not used for progression, but the HUD progress text calls them to show each step's status and reason, so they must stay in sync with `MapQuestLogic.checkStepConditionMet`.
- The quest HUD box (`#questUI`, with `#questDescription` and `#questProgress`) is updated by `MapQuests.updateQuestUI()`. `MapQuestUI.updateQuestDisplay()` writes the quest list into `#questLogContainer`. The quest log modal (`#questLogModal`, opened with `Q`) is drawn by `MapQuestLogUI.updateQuestLog()`.
- Quest notices (`completionNotice`) are queued with `queueCompletionNotice()` and shown by `MapOrchestrator.showQuestNotices()` as floating text.

## Data model

Each entry in `CHARACTER_QUESTS` (exported also as `QUESTS`) has:

- `name`, `steps` (array), and optional `completionNotice` (lines shown when the quest finishes).
- Each step has `id`, `name`, `description`, `checkType`, `checkData` (what to check, for example `{ character: 'austine' }`), optional `characterRequired`, and `unlockPlayable` (the character this step unlocks for switching).

The quests in the game (the steps are in the data file; this is the summary):

| Character | Steps | Check types used | Unlocks playable |
|-----------|-------|------------------|------------------|
| Austine | 5 | interaction, dialogue, item, give_item | Austine |
| Isabela | 5 | interaction, dialogue, talk_to_all, item, weapon_upgrade | Isabela |
| Alexis | 5 | interaction, dialogue, defeat_boss, collect_weapons | Alexis |
| Nicholas | 5 | interaction, dialogue, minigame, item, give_item | Nicholas |
| Tyson | 5 | interaction, dialogue, quest_complete, enter_boss_combat | Tyson |
| Chloe | 5 | interaction, dialogue, pet_delivered, level | Chloe |
| Opal | 3 | interaction, defeat_enemy, fraymotifs | (starts playable) |
| Victor | 5 | interaction, dialogue, all_quests_complete, character_switch, location | Victor (final character) |

Opal's quest ends after her practice fight: talk, defeat one enemy, use all five Fraymotifs. Completion shows "Talk to another dreamer to switch to them". Chloe's `pet_delivered` step counts the rescue of the lost pet, not picking up an item.

## Step checks (`checkStepConditionMet` in `mapQuestLogic.js`)

The engine reads the game state directly:

- `interaction`: `gameState.interactions[character] > 0`.
- `dialogue`: `gameState.dialogues["<character>_<dialogueKey>"] === true`.
- `item`: the item is in some inventory (or in the required character's inventory when `characterRequired` is set).
- Other check types (boss defeat, weapons collected, minigame, level, location, fraymotifs and so on) read the matching counters in `GameState`, such as `bossesDefeated`, `miniGameScores`, `levels`, `visitedLocations` and `usedFraymotifs`.

`completeQuestStep(characterId)` marks the step done and moves `currentStep` on. When the last step is done it sets `completed`, pushes the completion notice, and unlocks the playable character if the step had `unlockPlayable`. `unlockCharacter(id)` adds the character to `unlockedCharacters`.

`getQuestProgress`, `getAllQuestProgress`, `getCompletedQuestCount` and `getActiveQuests` give the views the UI needs.

## Backwards compatibility

- `repairQuestProgress(gameState, characterId)` (`mapQuestLogic.js`, imported by `mapQuests.js`) settles saves where a quest's position is past its last step. The quest is marked complete.
- `autoCompleteAllQuests()` runs `autoCompleteHistoricalActions` for every quest in data order. Every call site that used to list the eight characters by hand calls this instead.
- `recordItemsGiven(characterId, npcId)` marks a `give_item` step done when its giver (`characterRequired`) talks to the recipient while still holding the item (`hasInInventory`). The item is not removed. Tyson's and Nicholas's steps are both data-driven, so no talk alone completes them.
- `autoCompleteHistoricalActions(characterId)` looks at what the save already records (interactions, dialogues, items, defeated bosses, switches) and moves a quest past every step the player has already done. It is called from the code paths that produce those records, so a quest that was shortened or re-ordered in an update does not leave a player stuck.
- Opal's old saves past step 3 are completed on load (see TODO).

## Files

| File | What it does |
|------|--------------|
| `map/mapQuestData.js` | `CHARACTER_QUESTS` (exported as `QUESTS`): every character's steps, check types, unlocks and notices. |
| `map/mapQuestLogic.js` | `MapQuestLogic`: the step engine (`syncAll`, `getCurrentQuestStep`, `completeQuestStep`, `checkStepConditionMet`, `unlockCharacter`, `autoCompleteHistoricalActions`, progress getters). Also `queueCompletionNotice`, `repairQuestProgress`. |
| `map/mapQuests.js` | `MapQuests`: unlock requirement messages and the quest HUD text (`updateQuestUI`, `getQuestProgressText`). Has a second copy of the step checks, used only for the HUD text (progression uses `MapQuestLogic`). |
| `map/mapQuestUI.js` | `MapQuestUI`: the quest HUD box (`updateQuestDisplay`, `renderQuestLog`). |
| `map/mapQuestLogUI.js` | `MapQuestLogUI`: the quest log modal, with expandable quest chains (`updateQuestLog`, `renderCharacterQuest`). |
| `map/mapItems.js` | Item names shown in quest text (`itemName`). |
| `map/mapCharacters.js` | `GameState` fields the checks read and `unlockCharacter` / `canSwitchToCharacter`. |
| `css/switch-menus.css` | Styling for the quest log and quest chain list. |
