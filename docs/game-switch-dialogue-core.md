# Switch dialogue: orchestration, engine and portraits

Covers how a conversation starts, moves line by line, and ends: the `DialogueOrchestrator` that drives the mode, the `DialogueManager` engine that holds the lines, the interaction menu, the switch flow that moves the player to a new character, and the portrait manager. The dialogue text itself is in `docs/game-switch-dialogue-content.md`.

## Key idea

NPCs are the playable characters. Each NPC's lines depend on who is talking to them. The lines are keyed `NPC -> speaking character`, so Opal talking to Alexis gets different text from Austine talking to Alexis. The engine looks up the entry for the current character and NPC and falls back to a default if there is none.

## How it connects

Talk path:

1. The player presses Space near an NPC. `MapInteractions.tryInteract()` calls `gameOrchestrator.showInteractionMenu(npcId)` (see the interactions doc).
2. `DialogueManager.showInteractionMenu(npcId)` builds the menu (talk, switch and other options that the NPC allows). `SwitchGame.showInteractionMenu` shows it.
3. Choosing an option calls `startDialogue(npcId)` (talk lines from `DIALOGUES`) or `startSwitchDialogue(targetNpcId)` (switch lines from `SWITCH_DIALOGUES`). `DialogueOrchestrator.startDialogue` sets `isActive` and shows the portraits.
4. Each Space press calls `advanceDialogue()`, which calls `DialogueManager.nextLine()`. The first press finishes the typing (`completeTextInstantly`). A line can carry an action, such as `minigame`. The engine then closes the dialogue and starts the mini-game (`startSwitchMiniGame`).
5. At the last line, `DialogueManager.completeDialogue()` runs. For switch dialogue it completes the quest step (`questLogic.completeQuestStep`) and checks other quests (`checkAndCompleteQuests`). It also records the conversation (`completeDialogue` in `GameState`) so the same talk is not repeated for new story steps.
6. `DialogueOrchestrator.endDialogue()` emits `dialogueEnd`. `GameOrchestrator.onDialogueEnded()` returns to the map.

Encounter path: when a guard spots the player, `GameOrchestrator.switchToEncounterDialogueMode(agent)` calls `DialogueOrchestrator.startEncounterDialogue(agent)`, which plays `AGENT_ENCOUNTER_DIALOGUES.spotted` (`dialogueEncounter.js`), then the battle starts.

Mini-game path: a line with `action: 'minigame'` or the Nicholas prompt (`showMiniGamePrompt`) starts the game. `handleMiniGameComplete(success, targetNpcId)` picks the result line (`showMinigameResultDialogue`), and then the dialogue continues or ends.

## DialogueManager (`dialogueLogic.js`)

A classic global. It holds the lines and the state. The main methods:

| Method | What it does |
|--------|--------------|
| `startDialogue(npcId)` | Finds the NPC (falls back to `CHARACTERS` for off-list NPCs), picks the lines for the current speaker, and starts the text crawl. |
| `startEncounterDialogue(enemyType)` | Starts the guard's spotted lines. |
| `startTextCrawl`, `updateTextCrawl(dt)`, `getVisibleText`, `completeTextInstantly` | Typewriter: reveals characters over time, and finishes the line on request. |
| `nextLine()`, `getCurrentLine()`, `getProgress()` | Moves forward through the lines. Returns an action object when the line has one. |
| `completeDialogue()` | Ends the conversation, completes switch steps, checks quests, records the conversation. |
| `cancelDialogue()` | Ends the conversation early. Called from `gameInput.js` (Escape) and `DialogueOrchestrator.endDialogue`. |
| `showInteractionMenu(npcId)`, `selectMenuOption`, `navigateMenu`, `confirmMenuSelection` | The option menu (for example talk or switch). Up and down move the selection; Space confirms. |
| `startSwitchDialogue(targetNpcId)`, `performSwitch(targetNpcId)` | The switch flow (see below). |
| `showHealingDialogue()`, `showStealWeaponDialogue()`, `showMiniGameChallengeDialogue()`, `showMinigameResultDialogue(npcId, success)` | Built-in special conversations that use the special lines (`dialogueSpecial.js`). |
| `handleMiniGameComplete(success, targetNpcId)` | Shows the result line and continues the switch or challenge flow. |

`normalizeDialogue(dialogue)` turns a plain array of strings into alternating `npc` and `player` lines, so short entries can be written as arrays. Entries with `speaker` set are used as they are.

## Switch flow

`startSwitchDialogue(targetNpcId)` uses `SWITCH_DIALOGUES[current][target]`, which has up to four branches:

- `firstTime`: the first time the switch is asked (remembered in `gameState.switchDialogueShown`, which is saved, so it does not replay after a reload).
- `preMinigame`: code path for a target that needs a mini-game first (`unlockCriteria === 'beatMiniGame'`). No entry in `SWITCH_DIALOGUES` defines it yet, so the branch is currently never used.
- `success`: shown when the switch is allowed (`gameState.canSwitchToCharacter`).
- `failure`: shown when it is not yet allowed.

If the switch is allowed, the Yes/Not Yet prompt (`#switchPrompt`) appears and `performSwitch` calls `switchToCharacter` (`gameCharacters.js`). The switch quest step is completed in `completeDialogue`.

## DialogueOrchestrator (`dialogue/DialogueOrchestrator.js`)

Extends `BaseOrchestrator`. It holds `dialogueManager`, the dialogue box and text elements from `game`, and a `DialoguePortraitManager` when that class is loaded. It is a thin layer:

- `startDialogue(npcId)`, `startEncounterDialogue(agent)`, `showMinigameResultDialogue`, `handleMiniGameComplete`.
- `update(deltaTime)` advances the text crawl while a line is showing and refreshes the dialogue UI. `render(ctx)` draws nothing; dialogue is HTML, not canvas.
- `advanceDialogue()`, `endDialogue()`, `selectMenuOption`, `navigateMenu`, `confirmMenuSelection`.
- `getNearbyNPCs(position)`, `canInteractWithNPC(npcId)`, `hasCompletedDialogue`, `isDialogueActive`, `isShowingMenu`, `getCurrentNPC`, `getCurrentLine`.
- `pause()` and `resume()`: used when a battle starts.

## Portraits (`dialoguePortraitLogic.js`)

`DialoguePortraitManager` (classic global) shows the speaking character's portrait on each side of the dialogue box.

- `initializePortraitContainers()` creates the player and NPC portrait slots.
- `updatePortraitsForLine(line, playerCharId, npcCharId)` shows the portrait of whoever speaks the line, with a second image for expressions when `image2Name` is given (`showPlayerPortrait`, `showNPCPortrait`).
- `setEncounterMode(isEncounter)` changes the layout for guard encounters.
- `hidePlayerPortrait`, `hideNPCPortrait`, `hideAllPortraits`, `cleanup`.

Portrait images are under `images/characters/`.

## The game-side glue (`gameDialogue.js`)

`SwitchGame` mixin methods (`showDialogueUI`, `showInteractionMenu`, `startDialogue`, `advanceDialogue`, `closeDialogue`) call the orchestrator and show or hide `#dialogueBox`, and the menu in `#interactionMenu`. `closeDialogue` sets `showingDialogue` back to false.

## Files

| File | What it does |
|------|--------------|
| `dialogue/DialogueOrchestrator.js` | `DialogueOrchestrator`: dialogue mode driver, encounter dialogue, menu, minigame results, events (`dialogueEnd`, `minigameRequested`). |
| `dialogue/dialogueLogic.js` | Classic script. `DialogueManager`: lines, typewriter, menus, switch flow, special conversations, quest and record updates. Defines `normalizeDialogue`. Exports `DIALOGUES` and `DialogueManager` through `module.exports` when run under Node. |
| `dialogue/dialoguePortraitLogic.js` | Classic script. `DialoguePortraitManager`: portrait slots, per-line portrait choice, encounter layout. |
| `gameDialogue.js` | `SwitchGame` mixin: dialogue UI show and hide, interaction menu, advance and close. |
| `orchestration/GameOrchestrator.js` | `switchToDialogueMode`, `switchToEncounterDialogueMode`, `onDialogueStarted`, `onDialogueEnded`, `onMinigameRequested`. |
| `map/mapInteractions.js` | Starts the interaction menu when Space is pressed near an NPC. |
| `css/switch-dialogue.css` | Dialogue box (bottom of the stage), name plate, portraits (`.sw-portrait`, shown with `.is-shown`, hidden when the image is missing) and the interaction menu (`.menu-option.is-selected`). The markup is `#dialogueName`, `#dialogueText`, `#dialoguePrompt`, filled by `showDialogueUI()` in `gameDialogue.js`. |
| `css/switch-base.css` | The switch and Nicholas yes/no prompts (shared `.sw-panel`). |
