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

Axe pick path: Alexis's steal option on Isabela (`showStealWeaponDialogue`) sets `pendingAxePick`. When its lines end, `completeDialogue()` returns `{ action: 'axePick' }`. `DialogueOrchestrator.advanceDialogue()` ends the talk, then `openAxePick()` opens the "Which axe?" list (`map/mapAxePickUI.js`) over the map. While the list is open, `GameOrchestrator.update()` skips the map. Picking an axe calls `pickAxe(id, name)`, which runs `DialogueManager.startAxeGiftDialogue` and plays the two closing lines in the dialogue box (the map mode stays on). See the content doc for the lines.

Encounter path: when a guard spots the player, `GameOrchestrator.switchToEncounterDialogueMode(agent)` calls `DialogueOrchestrator.startEncounterDialogue(agent)`, which plays `AGENT_ENCOUNTER_DIALOGUES.spotted` (`dialogueEncounter.js`), then the battle starts.

Mini-game path: a line with `action: 'minigame'` starts the game. `handleMiniGameComplete(success, targetNpcId)` picks the result line (`showMinigameResultDialogue`), and then the dialogue continues or ends.

## DialogueManager (`dialogueLogic.js`)

A classic global. It holds the lines and the state. The main methods:

| Method | What it does |
|--------|--------------|
| `startDialogue(npcId)` | Finds the NPC (falls back to `CHARACTERS` for off-list NPCs), picks the lines for the current speaker, and starts the text crawl. |
| `startEncounterDialogue(enemyType)` | Starts the guard's spotted lines. |
| `startTextCrawl`, `updateTextCrawl(dt)`, `getVisibleText`, `completeTextInstantly` | Typewriter: reveals characters over time, and finishes the line on request. `startTextCrawl` runs the line through `window.BQClean.clean` (`public/js/cleanLanguage.js`) first: masking when "Remove foul language" is on, or extra swearing (`addFoul`) under the Rage theme with "Add extra foul language" on. See `docs/reader-js.md`. |
| `nextLine()`, `getCurrentLine()`, `getProgress()` | Moves forward through the lines. Returns an action object when the line has one. |
| `completeDialogue()` | Ends the conversation, completes switch steps, checks quests, records the conversation. |
| `cancelDialogue()` | Ends the conversation early. Called from `gameInput.js` (Escape) and `DialogueOrchestrator.endDialogue`. |
| `showInteractionMenu(npcId)`, `selectMenuOption`, `navigateMenu`, `confirmMenuSelection` | The option menu (for example talk or switch). Up and down move the selection; Space confirms. |
| `startSwitchDialogue(targetNpcId)`, `performSwitch(targetNpcId)` | The switch flow (see below). |
| `showHealingDialogue()`, `showStealWeaponDialogue()`, `showMiniGameChallengeDialogue()`, `showMinigameResultDialogue(npcId, success)` | Built-in special conversations that use the special lines (`dialogueSpecial.js`). `showStealWeaponDialogue` has its own branch for Isabela (the axe talk), which sets `pendingAxePick`. |
| `startAxeGiftDialogue(axeId, axeName)` | Gives the picked axe to Alexis (`gameState.giveAxeToAlexis`), does the first-time weapon bookkeeping, and sets the two closing lines from Isabela. |
| `handleMiniGameComplete(success, targetNpcId)` | Shows the result line and continues the switch or challenge flow. |

The class core (constructor, `startDialogue`, `startEncounterDialogue`, `cancelDialogue`, `isDialogueActive`, `getCurrentNPC`, `getProgress`) is in `dialogueLogic.js`. The other methods are grouped by topic into mixin scripts loaded right after it (`Object.assign(DialogueManager.prototype, ...)`, same pattern as the amulet and party scripts): `dialogueLines.js` (text crawl and line progress), `dialogueComplete.js` (`completeDialogue`, `checkAndCompleteQuests`), `dialogueMenu.js` (the interaction menu), `dialogueSwitch.js` (the switch flow and `handleMiniGameComplete`), `dialogueSpecialCases.js` (healing, mini-game challenge and result) and `dialogueWeapons.js` (the steal talk and the axe gift). The file map below lists them.

`normalizeDialogue(dialogue)` turns a plain array of strings into alternating `npc` and `player` lines, so short entries can be written as arrays. Entries with `speaker` set are used as they are.

## Switch flow

`startSwitchDialogue(targetNpcId)` uses `SWITCH_DIALOGUES[current][target]`, which has up to four branches:

- `firstTime`: the first time the switch is asked (remembered in `gameState.switchDialogueShown`, which is saved, so it does not replay after a reload).
- `preMinigame`: code path for a target that needs a mini-game first (`unlockCriteria === 'beatMiniGame'`). No entry in `SWITCH_DIALOGUES` defines it yet, so the branch is currently never used.
- `success`: shown when the switch is allowed (`gameState.canSwitchToCharacter`).
- `failure`: shown when it is not yet allowed.

If the switch is allowed, `performSwitch` calls `switchToCharacter` (`gameCharacters.js`) directly. There is no yes/no prompt. The switch quest step is completed in `completeDialogue`.

## Ability Amulet hand-over (`dialogueAmulet.js`)

A second classic script, loaded right after `dialogueLogic.js` in `index.html`. It adds `amuletMenuOption` and `startAmuletDialogue` to `DialogueManager.prototype`. `selectMenuOption` routes `giveAmulet` and `returnAmulet` to it. The item moves when the dialogue starts. The map's Chloe healing (`showHealingDialogue`) is gated on Chloe holding the amulet. The lines and the rules are in the content doc.

## Party options (`dialogueParty.js`)

A third classic script, loaded after `dialogueAmulet.js`. It adds `partyMenuOptions(npcId, name)` and `startPartyDialogue(optionId)` to `DialogueManager.prototype`. `showInteractionMenu` inserts the options right after "Switch character"; `selectMenuOption` routes `partyJoin`, `partyMode` and `partyLeave` to `startPartyDialogue`. It uses only GameState methods (`partyJoinStatus`, `joinParty`, `togglePartyMode`, `leaveParty`, from `map/mapTeams.js`) and `window.CHARACTERS`.

- A character who is not in the party gets "Ask to join you", and the label is always exactly that. Like "Switch character" it is greyed out (`enabled: false`, the existing `.is-disabled` style, not selectable) until the current character has finished a conversation with them (`hasCompletedDialogue`). After that it can always be chosen. They join only when `partyJoinStatus(id).ok`, that is once their switch criteria are met (`canSwitchToCharacter`); otherwise they answer with a short refusal picked by the status code: `notReady` ("Not yet. Do what I asked before we could switch, then ask me again."), `team` ("I'm not on your team...") or `full`. A refusal changes nothing and is not counted as a conversation. Victor gets no party option.
- A following party member gets only "Leave the team" instead: there is no "Wait here". Asking someone to stay means they leave the team and stay where they stand ("Stay here for now. I'll go on without you."). A waiting member (the character you left with TAB) also gets "Follow me".
- Choosing one runs the change at once, saves, shows floating text ("Alexis joins you", "Alexis waits here", "Alexis follows you", "Alexis leaves the team") and a two-line answer. The answer sets `isPartyDialogue`, which makes `completeDialogue` close without recording a conversation (no interaction count, no quest check).

## DialogueOrchestrator (`dialogue/DialogueOrchestrator.js`)

Extends `BaseOrchestrator`. It holds `dialogueManager`, the dialogue box and text elements from `game`, and a `DialoguePortraitManager` when that class is loaded. It is a thin layer:

- `startDialogue(npcId)`, `startEncounterDialogue(agent)`, `showMinigameResultDialogue`, `handleMiniGameComplete`.
- `openAxePick()` (creates `axePickUI`, a `MapAxePickUI`, on first use) and `pickAxe(axeId, axeName)` (the axe handover dialogue).
- `update(deltaTime)` advances the text crawl while a line is showing and refreshes the dialogue UI. `render(ctx)` draws nothing; dialogue is HTML, not canvas.
- `advanceDialogue()`, `endDialogue()`, `selectMenuOption`, `navigateMenu`, `confirmMenuSelection`.
- `getNearbyNPCs(position)`, `canInteractWithNPC(npcId)`, `hasCompletedDialogue`, `isDialogueActive`, `isShowingMenu`, `getCurrentNPC`, `getCurrentLine`.
- `pause()` and `resume()`: used when a battle starts.

## Portraits (`dialoguePortraitLogic.js`)

`DialoguePortraitManager` (classic global) shows the speaking character's portrait. The layout is intentional: the dialogue covers the whole window, not just the scaled stage: portraits the full height of the window (top to bottom, at the art's 239x449 proportions) slide in from the window's sides over a large dialogue box in the middle of the window, the player on the right and the NPC on the left (`placePortrait` keeps those sides). Only the speaker's portrait is shown. The box keeps its text, name plate and prompt clear of the portrait with `--sw-clear` (the portrait's width minus the gap between the window edge and the box, `css/switch-dialogue.css`). Encounter lines use a short box at the bottom with no portraits. The site stylesheet gives every element a 2s colour transition for theme changes; `#dialogueBox` and `#interactionMenu` turn it off, so a new speaker's colour shows at once.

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
| `map/mapAxePickUI.js` | `MapAxePickUI`: the "Which axe?" list over the stage (built in JS, appended to `#gameStage`). Arrows or WASD move, Space or Enter picks, Escape cancels, and mouse click works. It takes the keys while open and the map is paused. Opened by `DialogueOrchestrator.openAxePick()`. Styles in `css/switch-menus.css`. |
| `dialogue/dialogueLogic.js` | Classic script. `DialogueManager` class core: constructor, start and cancel, active and progress getters. Defines `normalizeDialogue`. Exports `DIALOGUES` and `DialogueManager` through `module.exports` when run under Node. |
| `dialogue/dialogueLines.js` | Classic script after `dialogueLogic.js`. Mixin: `getCurrentLine`, `startTextCrawl`, `updateTextCrawl`, `getVisibleText`, `completeTextInstantly`, `nextLine`. |
| `dialogue/dialogueComplete.js` | Classic script. Mixin: `completeDialogue` (switch, mini-game and axe-pick hand-offs, the record of the talk) and `checkAndCompleteQuests`. |
| `dialogue/dialogueMenu.js` | Classic script. Mixin: `showInteractionMenu`, `selectMenuOption`, `navigateMenu`, `confirmMenuSelection`. |
| `dialogue/dialogueSwitch.js` | Classic script. Mixin: `startSwitchDialogue`, `performSwitch`, `handleMiniGameComplete`. |
| `dialogue/dialogueSpecialCases.js` | Classic script. Mixin: `showHealingDialogue` (Chloe), `showMiniGameChallengeDialogue`, `showMinigameResultDialogue`. Not the same as the authored `dialogueSpecial.js` lines. |
| `dialogue/dialogueWeapons.js` | Classic script. Mixin: `showStealWeaponDialogue` (Alexis and Isabela's axe, Victor), `startAxeGiftDialogue`. |
| `dialogue/dialogueParty.js` | Classic script after `dialogueAmulet.js`. Adds the party menu options and answers (`partyMenuOptions`, `startPartyDialogue`). |
| `dialogue/dialogueAmulet.js` | Classic script. Adds the Ability Amulet hand-over (`amuletMenuOption`, `startAmuletDialogue`) to `DialogueManager.prototype`. |
| `dialogue/dialoguePortraitLogic.js` | Classic script. `DialoguePortraitManager`: portrait slots, per-line portrait choice, encounter layout. |
| `gameDialogue.js` | `SwitchGame` mixin: dialogue UI show and hide, interaction menu, advance and close. |
| `orchestration/GameOrchestrator.js` | `switchToDialogueMode`, `switchToEncounterDialogueMode`, `onDialogueStarted`, `onDialogueEnded`, `onMinigameRequested`. |
| `map/mapInteractions.js` | Starts the interaction menu when Space is pressed near an NPC. |
| `css/switch-dialogue.css` | Dialogue box (a child of `<body>`, fixed and centred in the window; `speaker-player` and `speaker-npc` pad the text away from the portrait; `encounter-mode` moves it to the bottom), name plate (on the speaker's side: left for the NPC, right for the player), portraits (`.sw-portrait`, shown with `.is-shown`, hidden when the image is missing) and the interaction menu (`.menu-option.is-selected`). The markup is `#dialogueName`, `#dialogueText`, `#dialoguePrompt`, filled by `showDialogueUI()` in `gameDialogue.js`. |
