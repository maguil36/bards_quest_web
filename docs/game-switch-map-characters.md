# Switch map: characters, GameState, party, pet and save

Covers the eight playable characters and their data, `GameState` (the one object that holds progress), the party and the lost pet, inventory, character switching, and save and load. The quest steps themselves are in `docs/game-switch-map-quests.md`.

## How it connects

- `map/mapCharacters.js` exports `CHARACTERS` (eight playable characters, each with a colour, start position and quest unlock/completion criteria), `NPCS` (the people on the map), `CHAR_COLORS`, `CHARACTER_BASE_HP`, `refreshCharacterColors()` (reads the site CSS variables, see `public/styles/01-theme.css`), and `GameState`.
- `game.js` creates `this.gameState = new GameState()`. Every map module reads and writes that one object. `gameState.combatSystem` and `gameState.battleController` are attached to it at startup so battle code can reach them.
- Each frame `MapOrchestrator.update()` calls `updatePet()` (`mapPet.js`) and `updateParty()` (`mapParty.js`). Both use the shared walker in `mapFollow.js`.
- Progress is written by `GameState.save()` and read by `GameState.load()`. `GameOrchestrator.saveGame()` and `loadGame()` call them. Save is called on key changes, for example when the pet is freed.

## GameState

Fields, grouped:

| Group | Fields |
|-------|--------|
| Who and where | `currentCharacter`, `unlockedCharacters`, `characterPositions`, `formerSwapPartnerByCharacter` |
| Dialogue | `completedDialogues` (Set of `character:npc` keys), `dialogues`, `interactions` |
| Quests | `questProgress`, `completedQuests`, `buildProgress` |
| Items | `inventory`, `inventoryCapacity`, `grist`, `stolenWeapons`, `itemsGiven` |
| Map state | `chestStates`, `defeatedAgents`, `alertedAgents`, `chasingAgents`, `pendingCombat`, `petFollowing`, `petGivenToChloe`, `party`, `switchDialogueShown` |
| Battle | `characters` (per-character stats, fraymotif charge), `levels`, `xp`, `fraymotifsUsed`, `combatStats`, `miniGameScores`, `bossesDefeated`, `bossesEntered` |

Key methods:

- `canSwitchToCharacter(id)`: true for Opal (always), otherwise the character's `unlockPlayable` quest step must be completed. Characters without a quest use `unlockedCharacters`.
- `unlockCharacter(id)`, `switchCharacter(id)`, `getCurrentCharacter()`, `isReadyToSwitch()`.
- `completeDialogue(characterId, npcId)`, `hasCompletedDialogue`, `hasCompletedAllDialogues`.
- Items: `addToInventory`, `removeFromInventory`, `hasInInventory`, `addWeapon`. Capacity per character is in `inventoryCapacity`.
- Agents: `defeatAgent(x, y)` (keyed `x_y`), `defeatTransientAgent()`.
- Progress for the story switch: `getCompletedInteractionsTowardVictor`, `getRemainingInteractionsToFinishGame`.
- Party: `partyMode(id)`, `isInParty(id)`, `partyIds()`, `canJoinParty(id)`, `joinParty(id, mode)`, `leaveParty(id)`, `togglePartyMode(id)`, `sanitizeParty()`.

`migrateItemIds()` and `migrateDefeatedAgents()` run on load so old item and agent ids keep working.

## Save and load

- The save key is `localStorage['switchGameState']`. `save()` writes the fields above, plus `mapVersion: MAP_VERSION` and `fraymotifsUsed` (Sets turned into arrays). Each key in `HISTORY_KEYS` is also saved.
- `MAP_VERSION` is `6` in `map/mapData.js`. It must be bumped when the map layout changes (floors, spawn points, chest or guard positions).
- `load()` restores everything. When a save has a different `mapVersion`, it keeps the story progress (quests, dialogue, items, levels) but resets the layout-dependent state: positions go back to `SPAWNS`, the pet stops following, the party is cleared, and chest, defeated-agent, alerted, chasing and pending-combat state is reset.
- Saves from before the cleanup can still contain `lastNPCTalkedId`, `lastNonFinalNPCTalkedId` and `usedFraymotifs`. `load()` ignores them, and `save()` no longer writes them.
- The "Re-start game" button (`gameInput.js`) removes `switchGameState` and `switchAudioSettings`. The ending also clears the save (`EndingManager.restartGame`).
- `switchDialogueShown` (first-time switch lines already shown, keys `from->to`) is saved and loaded. Older saves without it load as `{}`.
- `load()` drops a saved `pendingCombat` when the player is at 0 HP (the snapshot or the character's saved HP), so a defeated fight never resumes. `reset()` clears `pendingCombat` too, so "Start again" is a fresh game.
- `localStorage` errors are caught and logged; the game keeps running without saving.

## Characters and switching

`CHARACTERS` has the eight playable characters: Alexis, Austine, Chloe, Isabela, Nicholas, Opal, Tyson and Victor. Opal starts. Victor is the final character (`isFinalCharacter`); switching to him is the glitch ending (see `game-switch-map-minigames.md`).

Switching happens in `gameCharacters.js`. Talk-to dialogue starts a switch through `performSwitch` (see `game-switch-dialogue-core.md`):

1. `switchToCharacter(id)` sets `currentCharacter`, moves the player to the saved position, and calls `applyCharacterTheme()` (site theme colours, see `docs/theme-system.md`) and `updateCharacterUI()`.
2. Switching to Victor (the final character) with every other interaction done is not a switch: `switchToCharacter` calls `startFinalEnding()` (or defers it to `endingPending` while a dialogue is open). See `game-switch-map-minigames.md`.

Dialogue-driven switches go through `DialogueManager.startSwitchDialogue` (see `game-switch-dialogue-core.md`).

## The party

Party members are teammates who trail the player. This is the multi-character play added on top of the story switch.

- `gameState.party` maps a character id to `'follow'` or `'wait'`. The current character is never in the party, and Victor cannot join (`sanitizeParty` drops anything the party must not hold).
- `mapParty.js` handles the keys: `F` beside a teammate you may switch to makes them join (`joinParty`) and follow; `F` beside a party member toggles follow and wait (`toggleTeammate`). `TAB` passes control to the next party member (`tabSwitch`, `swapControlTo`), fading if they are on another floor.
- `updateParty(game)` moves each following member with the shared walker. `carryPartyThroughStair` brings followers who are close enough through a stair (`STAIR_FOLLOW_TILES`).
- `partyPromptLabel(game, npc)` and `teammateInReach(game)` decide what the interaction prompt says.

## The lost pet

The pet is an NPC with id `pet`, placed on the map. Its story is in `map/mapPet.js`.

- Talking to it while it is not following frees it: `freePet()` sets `petFollowing = true` and saves.
- `updatePet(game)` walks it behind the player (`followStep`). `petIsFollowing(gameState)` tells the rest of the code whether it is following.
- Talking to Chloe while the pet follows calls `deliverPetToChloe()`. The pet is then hers (`petGivenToChloe`) and follows Chloe from then on.
- Chloe's quest counts the rescue, not picking up an item (see the quest doc).

Characters do not block the pet and it does not block them. It walks on tiles it can cross (`mapFollow.js`).

## Shared follower walker (`mapFollow.js`)

Both the pet and the party use `followStep(game, npc, target, persist)`. It runs a 4-way BFS over tiles the follower can stand on (not gaps, holes, miasma, boulders, closed gates, chests, signs, stairs or undefeated agents), moves tile by tile, and runs when it falls more than `RUN_BEYOND_TILES` behind. `persistFollower` saves its position at most once a second. `placeNearLanding`, `closeEnoughToWarp` and `passesThrough` handle stairs and the interaction code.

## Inventory and items

- `addToInventory(characterId, item)` checks `inventoryCapacity` and returns false when full.
- `map/mapItems.js` gives display names (`ITEM_NAMES`, `itemName(id)`). An id without a name shows as its id.
- Grist (`gameState.grist`) is stored apart from the inventory. Grist chests add to it (see `game-switch-map-interactions.md`).
- `gameUI.js` `updateInventoryUI()` draws the inventory HUD.

## Character stats modal (`mapCharacterStatsUI.js`)

`MapCharacterStatsUI.updateStatsModal()` fills the full-screen stats modal (`#characterStatsModal`, styled by `css/switch-stats.css`). It shows level, XP to next level (`calculateXpForLevel`), base HP, stats, the equipped and owned weapons (`WEAPON_DATABASE`, `DEFAULT_WEAPONS`, from `battle/battleCombatData.js`), and the ability descriptions (`ABILITY_DESCRIPTIONS`).

## Files

| File | What it does |
|------|--------------|
| `map/mapCharacters.js` | `CHARACTERS`, `NPCS`, `CHAR_COLORS`, `CHARACTER_BASE_HP`, `refreshCharacterColors()`, and `GameState` (state, save, load, migration, switching rules, inventory, party methods). |
| `map/mapParty.js` | Party keys (F, TAB), follow and wait, party walking, party stair carry, prompt labels. |
| `map/mapFollow.js` | Shared follower walker: BFS, run, persist, stair landing and warp helpers. |
| `map/mapPet.js` | Lost pet: freeing it, following, handing it to Chloe, stair carry. |
| `map/mapItems.js` | Item display names (`ITEM_NAMES`, `itemName`). |
| `map/mapCharacterStatsUI.js` | Character stats modal content. |
| `gameCharacters.js` | `SwitchGame` mixin: character switch flow, switch rules, Victor's ending trigger, theme and UI updates. |
| `gameUI.js` | `SwitchGame` mixin: floating text, inventory and quest HUD, settings and menu (see the overview doc). |
