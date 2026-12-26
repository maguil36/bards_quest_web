# Switch map: characters, GameState, party, pet and save

Covers the eight playable characters and their data, `GameState` (the one object that holds progress), the party and the lost pet, inventory, character switching, and save and load. The quest steps themselves are in `docs/game-switch-map-quests.md`.

## How it connects

- `map/mapCharacters.js` exports `CHARACTERS` (eight playable characters, each with a colour, start position and quest unlock/completion criteria), `NPCS` (the people on the map), `CHAR_COLORS`, `CHARACTER_BASE_HP`, `refreshCharacterColors()` (reads the site CSS variables, see `public/styles/01-theme.css`, and updates `CHARACTERS` and `NPCS`), and `GameState`. Until the stylesheet is there, `getCSSVar` falls back to the same colours (`FALLBACK_COLORS`), so name tags and plates have the right colour from the first frame.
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
| Items | `inventory` (item ids, a mirror), `sylladexMeta` (each character's binary deck: slots, bits, hand), `floorItems` (cards on the map), `inventoryCapacity` (a getter over `SYLLADEX_CAPACITY`), `grist` (object, see below), `potions`, `alchemy` (blank and punched cards, and axes; see below), `stolenWeapons`, `itemsGiven` |
| Map state | `chestStates`, `defeatedAgents`, `alertedAgents`, `chasingAgents`, `pendingCombat`, `petFollowing`, `petGivenToChloe`, `petPocket`, `party`, `switchDialogueShown`, `alexisMetOpalAfterQuest`, `opalLeftAfterPart` |
| Battle | `characters` (per-character stats, fraymotif charge), `levels`, `xp`, `fraymotifsUsed`, `combatStats`, `miniGameScores`, `bossesDefeated`, `bossesEntered` |

Key methods:

- `canSwitchToCharacter(id)`: true for Opal unless she is waiting for Alexis (`opalWaitsForAlexis()`: left after her part, and Alexis has not talked to her yet; see `docs/game-switch-map-towers.md`, "Opal's lock"), otherwise the character's `unlockPlayable` quest step must be completed. Characters without a quest use `unlockedCharacters`.
- Quest helpers: `stepDone(quest, stepId)`, `opalPartDone()` (Opal's `opal_3` done), `noteCharacterLeft(id)` (called on a story switch and on TAB), `settleOpalLeft()` and `opalWaitsForAlexis()`. See `docs/game-switch-map-quests.md`.
- `unlockCharacter(id)`, `switchCharacter(id)`, `getCurrentCharacter()`, `isReadyToSwitch()`.
- `completeDialogue(characterId, npcId)`, `hasCompletedDialogue`, `hasCompletedAllDialogues`.
- Items: `addToInventory`, `removeFromInventory`, `hasInInventory`, `addWeapon`, and the sylladex (`captchalogue`, `sylladexAction`, `canFetch`, `canUseItem`). Each character's deck is a binary ring of `SYLLADEX_CAPACITY` slots under their gate (`SYLLADEX_GATE`); the two hands hold `HAND_SIZE` cards. See `docs/game-switch-map-sylladex.md`.
- Grist, potions and alchemy (`map/mapGrist.js`, `map/mapGristTransfers.js`, `map/mapAlchemy.js`, see below): `getGrist`, `totalGrist`, `gristRoom`, `addGrist`, `spendGrist`, `canAffordGrist`, `missingGrist`, `startGristTransfer`, `tickGristTransfers`, `getPotion`, `usePotion`, `broadcastGrist`, `punchableItems`, `punchCard`, `alchemyPreview`, `alchemizeCards`, `equipIsabelaWeapon`, `alexisAxeChoices`, `giveAxeToAlexis`, `getEquippedWeapon`, `getWeaponDeck`.
- Agents: `defeatAgent(x, y)` (keyed `x_y`), `defeatTransientAgent()`.
- Progress for the story switch: `getCompletedInteractionsTowardVictor`, `getRemainingInteractionsToFinishGame`.
- Party: `partyMode(id)`, `isInParty(id)`, `partyIds()`, `joinParty(id, mode)`, `leaveParty(id)`, `togglePartyMode(id)`. The team rule methods `partyJoinStatus(id, name)`, `canJoinParty(id)` and `sanitizeParty()` come from `map/mapTeams.js` (mixed in with `Object.assign`).

`migrateItemIds()` and `migrateDefeatedAgents()` run on load so old item and agent ids keep working.

## Save and load

- The save key is `localStorage['switchGameState']`. `save()` writes the fields above, plus `mapVersion: MAP_VERSION` and `fraymotifsUsed` (Sets turned into arrays). Each key in `HISTORY_KEYS` is also saved.
- `MAP_VERSION` is `6` in `map/mapData.js`. It must be bumped when the map layout changes (floors, spawn points, chest or guard positions).
- `load()` restores everything. When a save has a different `mapVersion`, it keeps the story progress (quests, dialogue, items, levels) but resets the layout-dependent state: positions go back to `SPAWNS`, the pet stops following, the party is cleared, and chest, defeated-agent, alerted, chasing and pending-combat state is reset.
- Saves from before the cleanup can still contain `lastNPCTalkedId`, `lastNonFinalNPCTalkedId` and `usedFraymotifs`. `load()` ignores them, and `save()` no longer writes them.
- New game: when the game loads with no `switchGameState` (a brand-new game, or after "Start again"), `game.js` init opens the Settings panel (its Controls list). Esc or the X closes it and play starts. Later loads with a save do not open it.
- The "Re-start game" button (`gameInput.js`) removes `switchGameState` and `switchAudioSettings`. The ending also clears the save (`EndingManager.restartGame`).
- `switchDialogueShown` (first-time switch lines already shown, keys `from->to`) is saved and loaded. Older saves without it load as `{}`.
- `alexisMetOpalAfterQuest` (Alexis, played, has talked to Opal since her part was done, so the spire sentries are gone; set by `MapSentries.noteTalk`, see `docs/game-switch-map-towers.md`, "Opal's limits") is saved and loaded, and kept on a map-version change. Older saves without it load as `false`; `reset()` clears it.
- `seenTiles` (the fog of memory, `map/mapSeen.js`: a bitset over the world grid, one bit per tile, shared by every character) is saved as a base64 string of the bytes, or `null` before any tile is seen. `load()` decodes it with `decodeSeen`; an old save without the field loads as `null`, and a map-version change clears it. `reset()` clears it. See `docs/game-switch-map-renderer.md`, "Seen tiles".
- `opalLeftAfterPart` (Opal's part is done and she has been left, so she is locked until `alexisMetOpalAfterQuest`) is saved and loaded the same way. Older saves without it load as `false`, and the quest sync sets it when the save needs it. `reset()` clears it.
- `load()` drops a saved `pendingCombat` when the player is at 0 HP (the snapshot or the character's saved HP), so a defeated fight never resumes. `reset()` clears `pendingCombat` too, so "Start again" is a fresh game. Restarting (settings `Restart game` in `gameInput.js`, or the ending's restart in `mapEnding.js`) stops the game, calls `reset()` and then `wipeSave()`, which deletes the save and sets `saveLocked` so `save()` does nothing until the page reloads. Without the lock, a frame run before the reload wrote the player's current position back (the map stores it every frame and saves on reaching an unvisited location), and the restart did not start at the spawn.
- `localStorage` errors are caught and logged; the game keeps running without saving.

## Characters and switching

`CHARACTERS` has the eight playable characters: Alexis, Austine, Chloe, Isabela, Nicholas, Opal, Tyson and Victor. Opal starts. Victor is the final character (`isFinalCharacter`); switching to him is the glitch ending (see `game-switch-map-minigames.md`).

Switching happens in `gameCharacters.js`. Talk-to dialogue starts a switch through `performSwitch` (see `game-switch-dialogue-core.md`):

1. `switchToCharacter(id)` sets `currentCharacter`, moves the player to the saved position, and calls `applyCharacterTheme()` (site theme colours, see `docs/theme-system.md`) and `updateCharacterUI()`.
2. Switching to Victor (the final character) is never a switch for now: `switchToCharacter`, and the Switch option in Victor's talk menu, call `startFinalEnding()` (deferred through `endingPending` while a dialogue is open), which breaks time and forces a restart, whatever is done. See `game-switch-map-minigames.md`.

Dialogue-driven switches go through `DialogueManager.startSwitchDialogue` (see `game-switch-dialogue-core.md`).

### Overlaps after a switch (`map/mapOverlap.js`)

After a switch the character you left stands exactly where you stood, and the new player stands where they stood. A follower walks tile by tile while the player moves pixel by pixel, so a follower right beside you shares part of your box (or all of it). Before, that left the new player stuck inside the old one: the old character became an ordinary NPC, which is solid, and every move still overlapped it, until you asked them to follow again. Two rules now make that impossible:

- **The one you left steps off.** `separateAfterSwitch(game, leavingId)` runs in `switchToCharacter` (story switch) and `swapControlTo` (TAB). When the character you left overlaps the new player, it moves to the nearest free floor tile on the same floor: a breadth-first search over tiles a character can stand on (`canStand` and `blockedTiles` from `map/mapFollow.js`: no walls, void, stairs, gaps, holes, boulders, closed gates, chests, signs or guards), trying the tile behind the new player first, then the sides, then the front. The tile is not a plate or a gate (so it holds nothing open) or a sentry's reserved stair, is clear of the player and every other character, and must not cut the player off from any tile they could walk to (in a one-tile corridor it does not end up in the way out; with no such tile it takes the nearest free one). It is snapped to the grid and saved in `characterPositions`.
- **Walk-out.** `isBlocked` (the player's collision, mixed into `MapInteractions`) lets a move through whenever it does not make the overlap with a box the player already overlaps bigger: other characters who block, guards and spire sentries, a sentry's reserved stair, solid objects (boulders, chests, gates, rubble and so on) and wall tiles. So the player can always walk out of anything they were put inside: a character switched in on top of a non-party NPC, onto a sentry's stair, onto a chest, or under a boulder Opal pushed onto them. A thing the player does not already overlap blocks as before.

## The party

Party members are teammates who trail the player. This is the multi-character play added on top of the story switch.

- `gameState.party` maps a character id to `'follow'` or `'wait'` (the save format is unchanged). The current character is never in the party.
- **Teams** (`map/mapTeams.js`, `TEAMS`): Prospit is Isabela, Opal, Alexis and Tyson; Derse is Isabela, Austine, Chloe and Nicholas. Isabela is on both. Victor is on neither, so he can never join or be asked. The party plus the current character must always fit inside one team (`fitInOneTeam`), so a team is at most 4 and the party at most `PARTY_MAX` = 3. Example: Isabela and Opal in the party make it Prospit, and Austine can no longer be asked.
- `partyJoinStatus(id, name)` returns `{ ok }` or `{ ok: false, code, reason }`. Codes, in order: `member` (already with you), `team` (Victor, or the party and current character do not fit one team with them), `full` (PARTY_MAX), `notReady` (`canSwitchToCharacter(id)` is false: a character joins only once you could switch to them). `canJoinParty(id)` is `partyJoinStatus(id).ok`. Whether the menu option is greyed is decided in `dialogue/dialogueParty.js` (greyed until you have talked to them).
- Joining and managing the party is done in the conversation menu, not with a key (`dialogue/dialogueParty.js`, see `docs/game-switch-dialogue-core.md`): "Ask to join you" calls `joinParty(id, 'follow')`; a following member offers only "Leave the team" (`leaveParty`): they stay where they stand, so there is no "Wait here". A waiting member (the character you left with TAB, `joinParty(id, 'wait')`) also offers "Follow me" (`togglePartyMode`). There is no F key and no prompt hint. Party members can be talked to with SPACE while they follow (anyone else in reach is preferred).
- `sanitizeParty()` keeps members in join order while they fit one team with the current character (max 3) and returns the ids dropped for not fitting. It also drops the current character, Victor, unknown ids and bad modes. It runs on load, so an old save with a cross-team party loads cleanly.
- The story switch (`switchToCharacter`, `gameCharacters.js`): the new player leaves the party, then `sanitizeParty()` drops anyone not on a team with them. Dropped members stay where they stand (their positions are saved just before the switch) and the player sees "<Names> stay(s) behind".
- `mapParty.js`: `TAB` passes control to the next party member (`tabSwitch`, `swapControlTo`), fading if they are on another floor. The character you leave joins as `wait` when they fit; `swapControlTo` also marks the new player as played.
- **Party battles.** When an encounter starts, every party member in mode `follow`, on the player's floor and within 6 tiles joins the fight (`pickBattleAllies`, `battle/battleSquad.js`; up to 4 allies in all). Members who wait, are farther or are on another floor stay out. You command all of them in the battle (`docs/game-switch-battle-core.md`, "Party and squad battles"). Their HP and Fraymotif charge are saved per character after the fight, and a flight (APPARATE, ABSCOND) puts the allies who fought beside the leader.
- `updateParty(game)` moves each following member with the shared walker. `carryPartyThroughStair` brings followers who are close enough through a stair (`STAIR_FOLLOW_TILES`).

## The lost pet

The pet is an NPC with id `pet`, placed on the map. Its story is in `map/mapPet.js`.

- Talking to it while it is not following frees it: `freePet()` sets `petFollowing = true` and saves.
- `updatePet(game)` walks it behind the player (`followStep`). `petIsFollowing(gameState)` tells the rest of the code whether it is following.
- Talking to Chloe while the pet follows calls `deliverPetToChloe()`. The pet is then hers (`petGivenToChloe`) and follows Chloe from then on.
- Sent through a pet flap, the pet is in a pocket (`petPocket`, saved) and stops following until it is called back. See `docs/game-switch-map-interactions.md`, "Chloe's pet and the flaps".
- Chloe's quest counts the rescue, not picking up an item (see the quest doc).

Characters do not block the pet and it does not block them. It walks on tiles it can cross (`mapFollow.js`).

## Shared follower walker (`mapFollow.js`)

Both the pet and the party use `followStep(game, npc, target, persist)`. It runs a 4-way BFS over tiles the follower can stand on (not gaps, holes, boulders, closed gates, chests, signs, stairs or undefeated agents), moves tile by tile, and runs when it falls more than `RUN_BEYOND_TILES` behind. `persistFollower` saves its position at most once a second. `placeNearLanding`, `closeEnoughToWarp` and `passesThrough` handle stairs and the interaction code.

## Inventory and items

- `addToInventory(characterId, item)` is `captchalogue(...).ok`: it puts the item into the first empty slot (or a free hand, by the getting-items rule), and drops it at the character's feet when the deck and hands are full. Isabela's pickups go to her AND deck. See `docs/game-switch-map-sylladex.md`.
- Ability Amulet (`ability_amulet`, name in `map/mapItems.js`): Tyson takes it from Courtyard Droll (West 5F) and gives it to Austine, who has it from then on. Chloe's map healing needs it (battle AMELIORATE does not), and so does Austine's enemy-move preview in battle. Austine and Chloe can hand it over through the dialogue menu (`dialogue/dialogueAmulet.js`). Each hand-over is a normal `addToInventory` and `removeFromInventory` pair, so it respects the receiver's capacity.
- `map/mapItems.js` gives display names (`ITEM_NAMES`, `itemName(id)`), the JUJU tag set (`JUJU_ITEMS`, `isJuju(id)`), and `weaponInfo(id)` (battle data, or Isabela's axe when battle data lacks the id).
- Grist (`gameState.grist`) is stored apart from the inventory: one cache per player (see the next section). Chests and battle drops add to the current character's cache (see `game-switch-map-interactions.md`).
- `gameUI.js` `updateInventoryUI()` draws the inventory HUD.

## Grist and potions (`map/mapGrist.js`)

Grist is typed and kept per player. `gameState.grist` holds one cache per player: `grist[charId][type]`, where `charId` is one of the eight players (`GRIST_PLAYERS`) and `type` is the lower-case id (`build`, `amethyst`, `zillium`, ...). `GRIST_TYPES` lists the 21 types in the comic's order (`src/sprites/blood.ts`), each `{ id, name, icon }`. `name` is the key the comic uses (the `SWITCH_GRIST` message and the `?grist=` parameter). `icon` is `images/blood/<Name>.webp` (`Diamond.PNG.webp` for Diamond). `GRIST_IDS` is the list of ids.

**Per-player caches (`GRIST_CACHES`, the tuning table).** Each player has `limit` (the most of each type their cache holds), an optional `limits` (per-type overrides, e.g. Isabela's Build and Zillium) and `speed` (grist per second they download). The values are in the table itself. `gristLimit(charId, type)` and `gristSpeed(charId)` read it (0 for an unknown player). `ALCHEMIST` is `'isabela'`: alchemy and chasm filling spend her cache.

- Who earns grist: chests and battle drops pay the current character's cache. Isabela's grist creation (+100 Build) pays hers.
- Who spends it: alchemy and filling chasms spend Isabela's cache. Quest grist checks and the comic's `SWITCH_GRIST` message use the party total (`totalGrist`).

- `GRIST_CAP` = `ZILLION` = 1,000,000,000 is the hard ceiling per type. Every add clamps to the player's limit, which is never above it.
- A new game gives Opal 50 Build plus the comic's grist, clamped to Opal's limits: `startingGrist()` reads `?grist=Ruby:15,Quartz:12` (`comicGrist()`, names in any case, unknown names skipped). The other players start empty. The standalone page has no parameter.
- Formatters: `formatGristAmount(n)` gives `1,500` (or `a zillion` for exactly `ZILLION`). `formatGristShort(n)` gives `950`, `12.5k`, `340k`, `4.2M` or `ZILLION`, for the tight icon grids and the HUD. `formatCost(cost)` gives `1,000 Build + 1,500 Ruby`.

Methods (mixed into `GameState` with `Object.assign`, so `this` is the GameState):

- `getGrist(type, charId?)`: one player's count (default: the current character); 0 for an unknown type.
- `totalGrist(type)`: the party total, the sum over all eight players.
- `gristRoom(charId, type)`: the limit minus what that player holds, never below 0.
- `addGrist(type, amount, charId?)`: clamps to that player's limit and returns the new amount held. It does not save; the caller saves.
- `spendGrist(costs, charId?)`: costs like
- `canAffordGrist(costs, charId?)` and `missingGrist(costs, charId?)`: the check on that player's cache, and the names of the types a cost is short of (e.g. `['Garnet']`).
- `broadcastGrist()`: sends the party totals (`totalGrist`). When a parent page exists (the game is in an iframe), it posts `{ type: 'SWITCH_GRIST', grist: { Build: n, Amber: n, ... } }` to the page's origin, keyed by the comic's grist names, so its blood sprite shows the counts live. It posts only when the totals changed. `save()` and `load()` call it.

**Downloads (`map/mapGristTransfers.js`).** Grist moves between players as downloads, and they are one-way: the receiver (`to`) is always the played character (`currentCharacter`), so a player pulls grist from the others into their own cache and never sends theirs out. `gristTransfers` is a list of `{ id, from, to, type, total, moved, carry, state, reason }`; `state` is `active`, `paused`, `done` or `stopped` (`reason` says why: `Cancelled`, `Cache full`, `Nothing left to send` or `Offline`). `gristTransferSeq` numbers them. A download already running keeps running after a character switch.

- `canTransferGrist(from, to, type)`: the checks, in order: unknown grist, `to` is not the played character (`You can only download to <Name>`), the same player, offline, the sender has none, the receiver's cache is full.
- `startGristTransfer(from, to, type, amount)`: checks `canTransferGrist(from, to, type)` first (the reasons are shown to the player), then clamps the amount to what the sender holds and what the receiver's cache can take (default: all the sender holds). A running or paused download of the same type between the same two players is topped up instead.
- `gristPeerOnline(charId)`: unlocked characters are online.
- `pauseGristTransfer(id)`, `resumeGristTransfer(id)`, `cancelGristTransfer(id)`, `removeGristTransfer(id)`, `clearFinishedGristTransfers()`. The list keeps the last 12 finished transfers.
- `gristTransferRate(t)`: the receiver's speed split evenly between its active downloads (0 unless active). `gristDownloadRate(charId)`, `gristUploadRate(charId)` and `gristPeerStatus(charId)` (`offline`, `leeching`, `seeding` or `idle`) sum or read these.
- `tickGristTransfers(ms)`: `game.js` calls it every frame with the real time passed (at most 250 ms counted, so a stalled tab does not dump grist). Rates are taken from the active set at the start of the tick. Grist moves in whole units (a fractional part is carried to the next tick). A download ends `done` when it reaches its total, else `stopped` when a side goes offline, the sender is empty, or the receiver's cache is full. It returns true when grist moved or a state changed, and the torrent window refreshes then.
- Downloads run while the windows are closed. Saves happen when a state changes and at most every 5 s while grist moves.

Potions are six entries in `POTIONS`, keyed by id (`POTION_IDS`). Each holds `id`, `name`, `stat` (text for the UI), `stage` (the battler stage key it raises, or `null` for heal), `heal` (only `heal`: the share of max HP, 0.5), `accent` (a grist colour name for the swatch), `ingredient` (the kit item that makes it, see the Alchemizer) and `cost`:

| id | Name | Stat | Cost | Made with (kit) |
|----|------|------|------|-----------------|
| `heal` | Garnet Restorative | HEAL 25% HP (`heal: 0.25`) | `{ build: 1000, garnet: 1000 }` | Bandage |
| `atk` | Ruby Draught | +1 ATK (`attack`) | `{ build: 1000, ruby: 1500 }` | Chainsaw |
| `def` | Shale Tonic | +1 DEF (`defense`) | `{ build: 1000, shale: 1500 }` | Turtle Shell |
| `spatk` | Amber Elixir | +1 SP.ATK (`specialAttack`) | `{ build: 1000, amber: 1500 }` | Blow Torch |
| `spdef` | Cobalt Philter | +1 SP.DEF (`specialDefense`) | `{ build: 1000, cobalt: 1500 }` | Hand Mirror |
| `speed` | Quartz Fizz | +1 SPEED (`speed`) | `{ build: 1000, quartz: 1500 }` | Roller Skate |

- `gameState.potions` holds the count per id, all zero at the start. Each potion kind holds at most `POTION_MAX` = 9 cards.
- `getPotion(id)` counts the potion cards in Isabela's sylladex (fetchable or locked). `usePotion(id)` drinks one fetchable potion card (`usePotionCard`), saves, and returns `false` when none is fetchable. Battle calls it.
- `POTION_MAX`, `POTIONS` and `POTION_IDS` are exported from `mapGrist.js`. Making a potion is a recipe in `mapAlchemy.js` (see the Alchemy section).

**Migration (`load()`).** A saved `grist` that is a number becomes Isabela's Build (she made it all). A saved `grist` with grist ids at the top level (the old shared pool) goes to Isabela too. A per-player `grist` is read as is. Every count is clamped to its player's limit. Missing keys default to 0, and a save with no `grist` gets the starting values. Saved transfers are kept only when well formed (both players, the type and the state are valid). `potions` missing from a save gives zeros. Older saves with a `zillian_zillium` item become a zillion Zillium, and a `finalWeapon` item becomes 1,500 Build, both into Isabela's cache (`mapCharacters.js`).

**Save.** `save()` writes `grist` (all caches), `gristTransfers`, `gristTransferSeq`, `potions` and `alchemy` with the rest of the state. `reset()` restores the starting grist, no transfers, zero potions and the starting alchemy.

## Alchemy (`map/mapAlchemy.js`)

Only Isabela alchemizes, Sburb style. **Punching**: an item is punched onto a blank card (the Punch Designix). The item is not used up (Homestuck reads its captcha code); one blank card is. **Alchemizing**: one or two punched cards go in the Alchemiter, joined by `&&` or `||`, and the result is made for a flat grist cost. Punched cards are never used up.

- **Save fields** (`gameState.alchemy`): `blankCards` (number, new game 1), `punched` (array of item tokens, new game `['card:blank']`: a card holding the Captchalogue Card token, so she can alchemize more blanks), plus `isabelaWeapons`, `isabelaEquipped`, `alexisAxe`, `alexisStart`. `normalizeAlchemy` gives old saves `blankCards: 1` and `punched: ['card:blank']`, drops unknown tokens and weapon cards for axes she does not own, and ignores the old `known` list.
- **Item tokens** are strings: `kit:<id>` (`KIT_ITEMS`: vial, bandage, chainsaw, turtleShell, blowTorch, handMirror, rollerSkate, and `diamond`, which uses the grist icon as its picture), `weapon:<id>` (one of Isabela's axes, `AXES`), `potion:<id>` (`POTIONS`), `item:<id>` (crafted and found items, `CRAFTED_ITEMS` and `FOUND_ITEMS`), `card:blank` (the Captchalogue Card) and `card:deck` (the Captchalogue Deck). `tokenName(token)` and `tokenPic(token)` give the name and picture (SVGs in `images/sburb/`, axes use `weaponIcon()`). The order of the two cards does not matter. Grist is no longer a slot token.
- **Inventory** (`punchableItems()`): the fetchable item tokens of her deck. Locked cards and the blank card are not punchable. Her deck's rules are in `docs/game-switch-map-sylladex.md`.
- **Recipes** (`RECIPES`): the six potions (Empty Vial with an ingredient, `&&`), four axes (`&&`, the last one needs the Zillium Santa Statue and a zillion Zillium) and nine crafted items (`||`). The full table with costs is in `docs/game-switch-map-sylladex.md` ("Alchemy: any fetchable combination"). A pair of cards with no recipe under its operator previews as a Perfectly Generic Object (`GENERIC_NAME`, picture `images/sburb/generic.svg`). It cannot be made.
- **One card** duplicates its item at that item's cost: a potion at its `POTIONS` cost; the Captchalogue Card for `BLANK_CARD_COST` (20 Build), which adds 1 to `blankCards`; a kit item at `KIT_COST` (100 Build). Blocked (the `blocked` pattern): axes she already owns ("Isabela already has ...") and a potion kind at `POTION_MAX`. A result or duplicate that adds a card when her deck and hands are full drops at her feet (nothing is lost).
- **Axes** (`AXES`, ids match `WEAPON_DATABASE` in `battle/battleCombatData.js`): `axe` (her starting weapon), `chainAxe`, `diamondAxe`, `flameAxe`, `zillyhooAxe`. `forAlexis` is true for the three made axes Isabela can hand to Alexis (not the plain Axe, not the Axe of Zillyhoo).
- A new axe is equipped when made. Making the Axe of Zillyhoo sets `weaponUpgrades.isabela` (the quest step "Upgrade weapon").

Methods (`alchemyMethods`):

- `punchableItems()`: the item tokens above.
- `punchCard(token)` returns `{ ok, message }` and saves on success. Refused: not a punchable item, already has a card for it, no blank cards.
- `alchemyPreview(a, b, op = '&&')`: `null` when both slots are empty (either slot may be `null` for a single card); else `{ kind: 'recipe' | 'duplicate' | 'generic', recipe, token, name, cost, costText, canAfford, missing, blocked }`. `token` is the result's item token (`'generic'` for the generic object). `blocked` is why it cannot be made even with grist, else `null`.
- `alchemizeCards(a, b, op = '&&')` returns `{ ok, message }` and saves on success. Both cards must be punched. Pays the cost and makes the result; cards are kept.
- `equipIsabelaWeapon(id)`: which axe Isabela holds (`alchemy.isabelaEquipped`).
- `setStartingWeapon(charId, weaponId)`: the weapon a character starts a strife with. For `isabela` it picks one of her axes (calls `equipIsabelaWeapon`). For `alexis` it picks any weapon in her deck (`alchemy.alexisStart`). Returns `false` for other characters or a weapon outside the deck. The character window's Strife Portfolio area calls it.
- `alexisAxeChoices()` and `giveAxeToAlexis(id)`: the axes Alexis can be handed; the one given replaces any earlier one.
- `STOLEN_WEAPONS` (exported): what Alexis gets from each character she steals from (`opal: 'inferiorPolearm'`, `nicholas: 'inferiorRifle'`, `austine: 'inferiorCrossbow'`, `chloe: 'inferiorDualKnife'`, `tyson: 'inferiorBallAndChain'`). `stolenWeaponName(ownerId)` gives its name for the steal dialogue.
- `getEquippedWeapon(charId)`: Isabela's equipped axe; for Alexis `alchemy.alexisStart` if it is in her deck, else `whip`; `null` for others (use `DEFAULT_WEAPONS` then).
- `getWeaponDeck(charId)`: Isabela: every axe she owns. Alexis: her own whip and RPG (`ALEXIS_OWN_WEAPONS`), one weapon per character in `stolenWeapons.stolen` (via `STOLEN_WEAPONS`, steal order), then the axe from Isabela. So Alexis has many strife cards with one weapon each, and Isabela has one axekind card with many axes. `null` for others.

State: `gameState.alchemy = { blankCards, punched: [item tokens], isabelaWeapons: [axe ids], isabelaEquipped, alexisAxe, alexisStart }`. `startingAlchemy()` gives `blankCards: 1`, `punched: ['card:blank']`, `isabelaWeapons: ['axe']`, `isabelaEquipped: 'axe'`, `alexisAxe: null`, `alexisStart: 'whip'`. `normalizeAlchemy(saved)` cleans a loaded value.

## The character window (E)

One window with six areas. The code: `map/mapCharacterStatsUI.js` (the host: header, portrait panel, party toolbar, area tabs), `map/mapStatsAreas.js` (a mixin: the six areas, their keys and the Stats area), the three area modules `map/mapStatsStrife.js` (Strife Options), `map/mapStatsFray.js` (Fraymotifs) and `map/mapStatsPortfolio.js` (Strife Portfolio, a wrapper around `strifePageEl`), `map/mapItemsPages.js` (the Sylladex and Strife Portfolio pages), `map/mapGristTorrent.js` (the gristTorrent view, shared with the Alchemizer). Markup `#characterStatsModal` in `index.html`. Styles: `css/switch-stats.css` (the window shell and the Stats area), plus one sheet per area so each can change on its own: `css/switch-stats-strife.css`, `css/switch-stats-fray.css` and `css/switch-stats-portfolio.css`. They load in that order after `switch-stats.css`. There is no separate Items window any more.

E opens it (not during dialogue or battle). It fills the 640x480 stage. The area tabs (`#statsTabs`, role tablist) sit directly under the header, in this order: Stats, Strife Options, Fraymotifs, Sylladex, Strife Portfolio, Grist. Keys 1 to 6 pick them in that same order. The shown tab is white with a blue bottom bar. The last area used is remembered while the game runs.

The left panel (`#statsPortraitSection`) holds the portrait with the level badge, HP and HEALTH VIAL, the XP row, the name, and under the name the Current Quest box (`#statsQuestBox`). Only the Stats area shows it. The other five areas hide it (`#statsModalBody.is-wide`), and the right panel (`#statsInfoSection`) takes the whole width.

- **Stats**: Battle Stats (three columns), Combat Ability (name and description from `ABILITIES`) and Map Abilities (`MAP_ABILITY_TEXTS`). The party line is not shown here, although the data is still in `map/mapAbilityTexts.js`. Everything fits without scrolling.
- **Strife Options** (`strifeAreaEl`, `map/mapStatsStrife.js`): each battle command in `STRIFE_OPTIONS` (`battle/battleCombatData.js`) as the battle's art button, in two columns. ANTHEM is clipped to the character's saved `fraymotifCharge`. A bottom bar shows the option's name, its category (`STRIFE_CATEGORIES`) and its tooltip while the option is hovered or focused. Otherwise it says "Hover an option to see what it does". "No strife options." when there are none.
- **Fraymotifs** (`fraymotifAreaEl`, `map/mapStatsFray.js`): mirrors the battle menu. The background is the character's own, with the same hidden partner-hexagon layers (`buildPartnerHexes`). Hovering or focusing a joint fraymotif colours in its partner's hexagon. Each fraymotif from `FRAYMOTIF_ABILITIES` is a battle-style button in its caster's aspect colours (`battle/fraymotifStyle.js`), with a joint one in its partner's outline and hover effect, in the same order (solo first). Each button has its own thin charge bar under it (`paintChargeBar`, one segment per contributor in their colour), with no shared meter. Out of battle the current character and the party stand in for "in the strife". A button is dimmed while its charge is short. A bottom bar shows its name, its partner, its charge (`Charge: 700 + Chloe 300 = 1000/1000`) and its description while it is hovered or focused. Victor has none: "No fraymotifs.".
- **Sylladex** (`sylladexPageEl`, `map/mapItemsPages.js`): one binary page for every character, `binaryPageEl` (`map/sylladex/ui/binaryPage.js`), picked by `sylladexPageFor(char.id)`. It shows the gate's slot grid, the two hands, FETCH / USE / DROP and CAPTCHALOGUE, and the modus card's back (pickup options and truth table). Isabela also has her cookbook and recipe back. See `docs/game-switch-map-sylladex.md` ("The page").
- **Strife Portfolio** (`strifePageEl`, through `portfolioAreaEl`): the portfolio art on the left, scaled to 330 px wide (`strifePortfolioEl`, picking as before), with the hint line under it. On the right, under a "Holding" heading: the Strife specibus box (the kind of the held start weapon, `strifeDeck(...).start`, and its ability: the one ability that all weapons of that kind share, or "Each weapon of this kind has its own ability."), then the Weapon box (its name and power). A JUJU box sits at the bottom of the right column only when the held weapon is a JUJU. Otherwise it is blank. The pick targets keep the `.strife-pick` class and `data-weapon`, which the Up/Down plus Space/Enter keys use.
- **Grist** (`gristTorrentEl`, `map/mapGristTorrent.js`): the gristTorrent view, filling the area in `.stats-grist`. The same view is the Alchemizer's Grist Cache page (see below).

The Current Quest box shows the quest name and the current step (`questStepText`, with progress), or "Quest complete!". It uses 11px text, wraps, and the left panel scrolls if it does not fit.

Keys while the window is open. One window-level capture listener in `gameInput.js` takes them, so the map never sees them. The keys are handled in `handleStatsKey` (`map/mapStatsAreas.js`), and stepping ignores key repeat.
- Left/Right or A/D: the previous or next character in the roster (you, then the party), on every area.
- 1 to 6: go to that area. `[` and `]`: the previous or next area (wraps).
- On the Strife Portfolio area only: Up/Down or W/S move the weapon focus ring, and Space or Enter picks the focused weapon for the shown character. `canChooseStart` still decides who can choose; for the others it is read-only.
- Space and Enter never reach the map while the window is open.
- Esc or E closes it.

Each open starts on the character you play now and on the area last used. Each open, and each character or area change, scrolls the right panel to the top.

## The strife portfolio and strife cards (`map/mapStrife.js`, `map/mapStrifeUI.js`)

`mapStrife.js` holds the data: each weapon's kind (`weaponKind`, the abstratus word, e.g. `axe`), its colour item art (`weaponIcon`: `public/images/rage/weapons/<weaponId>.webp`, used wherever a specific weapon is shown), the kind's black silhouette (`kindIcon`: `public/images/rage/<Kind>kind.webp`, used only in a strife card's window), `strifeDeck(gameState, charId)` (`{ deck, start }`), `strifeCards(gameState, charId)` (one card per kind the character holds: `{ kind, label, icon, weapons, active, isStart }`), and `captchaCode(itemId)` (a stable 8-character code). `STRIFE_CARD_IMAGE` is the card template.

`mapStrifeUI.js` builds the DOM for both windows (classes only, styles in `css/switch-strife.css`). The strife portfolio itself is built by `map/mapStrifeFolio.js`, a 1:1 copy of the website's open rage folio (`src/components/StrifeSprite.astro` plus `.strife-folio` and `.strife-card-*` in `public/styles/02-base-layout.css`): `StrifeportfolioFrame.webp` at 474 x 328, weapon cards slid diagonally into the pockets and clipped by the pocket staircase and the stage's stepped corners, the kind icons, and a strip of up to 16 weapon slots. It is always open, at the site's pixel scale. The geometry constants and `cardLayout`/`pocketClip`/`stageClip` are copied from the Astro file, so a change there must be mirrored. The classes are renamed `sf-*` (`.sf-folio`, `.sf-card`, ...) because the game page also loads the site's `styles.css`, which defines `.strife-folio` and `.strife-card` (hidden by default).

- Data mapping (same as `mapStrifeBridge.js`): `strifeCards(gameState, charId)` gives the kinds in deck order, each weapon becomes `{ id, name: weaponInfo(id).name }`, the primary weapon is `strifeDeck().start`. As on the site, the primary weapon's card goes first, with the primary weapon first within it. Kind icon is `kindIcon(kind)`, weapon art is `weaponIcon(id)`.
- `strifePortfolioEl(gameState, charId, { onPick })`: the `.sf-folio`. Weapons are pickable only when `canChooseStart(gameState, charId)` is true: the character has more than one weapon and is Isabela or Alexis. Strip slots carry `.strife-pick` and `data-weapon` (Up/Down focus in the character window's Strife Portfolio area walks them), one-weapon cards are clickable too. A pick calls `gameState.setStartingWeapon(charId, id)` and then `onPick()`, so the window re-renders. The starting weapon's slot has a gold outline (`.is-start`) and the keyboard focus a white one (`.is-focus`); the site has neither.

What the character holds: `getWeaponDeck('isabela')` is all her axes (the plain Axe and every axe she has made), and `getWeaponDeck('alexis')` is her whip and RPG, one weapon per character she has stolen from, and the axe from Isabela. The Alexis axe is given with `giveAxeToAlexis`.

`captchaCardEl({ label, iconSrc, name, code, juju, count, accent, empty })` is the captchalogue card: a light face with a 2-letter label or a picture, the name in tiny text, the JUJU tag, an `x<n>` badge, a coloured top band for a potion accent, and the 8-character code. `empty: true` is a card back. The root is one element, so callers attach drag and click handlers. A caller can set `data-tag` on a card to show a small tag (the Alchemizer marks the held axe `HELD`).

### The comic page's strife portfolio (`map/mapStrifeBridge.js`)

When the game runs inside the comic page, the page's rage sprite shows the playing character's strife portfolio (`src/components/StrifeSprite.astro`), and dragging a weapon onto its PRIMARY slot picks the weapon the character starts a strife with. `StrifeBridge` does the game's half. Both directions use the page's origin as targetOrigin, and the game only accepts messages from its parent window.

- game -> page `{ type: 'SWITCH_STRIFE', character, primary, canChoose, locked, cards: [{ kind, weapons: [{ id, name }] }] }`. `game.js` calls `strifeBridge.tick(time)` every frame; every 300 ms it sends the state if anything in it changed (character switch, strife start or end, a pick in the character window, a new axe, a steal). `locked` is true while a strife is on (`game.inCombat` or battle mode).
- page -> game `{ type: 'SWITCH_STRIFE_SET', weapon }`: `setPrimary` refuses during a strife (answers with `refused: 'combat'`) and for a character who can't choose or a weapon outside the deck (`refused: 'weapon'`). Otherwise it calls `gameState.setStartingWeapon` (which saves), redraws the character window if open, and answers with `changed`.
- page -> game `{ type: 'SWITCH_STRIFE_REQUEST' }`: sends the state now (and the deck and HP, below).
- game -> page `{ type: 'SWITCH_HEALTH', character, name, color, hp, maxHp }`: the playing character's HP as the stats window shows it (`maxHp` from `CHARACTER_STATS`). Sent with the other bridge messages, on change and on request. The life sprite draws it as the HEALTH VIAL.

## The Alchemizer

`map/mapAlchemizerUI.js` (state, keys, actions), `map/mapAlchemizerRender.js` (toolbar, tab, shared pieces, a mixin) and `map/mapAlchemizerPages.js` (the three pages, a mixin). Markup `#alchemizerModal` in `index.html` (header with `#alchemizerClose` and `#alchemizerToolbar`, then `#alchemizerPage`), styles `css/switch-alchemy.css`. The window fills the 640x480 stage and copies the Sburb client: a white frame, a grey tab (back arrow and the current tool's icon) curving into a white toolbar, and three rounded panels on light grey. All text uses `--sburb-font` (`Verdana, 'Trebuchet MS', Arial, sans-serif`, defined on `#alchemizerModal`), not the pixel font; the site's 2 s colour transition is switched off inside it. Item pictures (kit items, potions, the blank card, the Perfectly Generic Object) are hand-made SVGs in `images/sburb/` (flat, black outline, Sburb red `#e02020` and green `#3fc94b`, presentation attributes only, no `style`).

**Chrome assets (`images/sburb/ui/*.png`)** are cut from the reference image `crafting.png` (642x442, pixel boxes below, source x shifted by -1 so the window is 640 wide). `header-bg.png` (the tab and the toolbar white with its curve; arrow, icon and the 7 buttons erased) is the `#alchemizerHeader` background. `tab-arrow.png` (back arrow), `tab-alchemize.png` (the large tab icon, used while Alchemiter is active; other tools show their toolbar icon at the same 1:1 spot), `tool-btn.png` (plain button square), `tool-active.png` (green frame, drawn by `.sb-tool.is-active::after`) and `tool-<id>.png` (7 icons, transparent, 49x49, laid over `tool-btn.png`). `page-bg.png` (grey content background with the three panels erased) is the `#alchemizerPage` border-image (fill, stretched vertically to the taller window). `panel-1.png` (the top, `.sb-bench`) and `panel-2.png` (the other two; the third panel of the reference is identical) are 9-slice border-images (slice 10) so panels stretch to any height. `slot.png` is the light grey picture square (`.sb-square`, scaled down for the small inventory squares). `op-and.png` and `op-eq.png` are the blue glyphs cut with soft alpha. `op-or.png` (`||`) is `op-eq.png` turned 90 degrees with its middle rows repeated to the height of `&&`, and `op-plus.png` (`+`) is one bar of `op-eq.png` crossed with its turned copy, so both share its stroke and blue. The duck, hammer and combined-hammer pictures of the reference are not used. At 1:1 the header is pixel-identical to the reference. Source boxes (x, y, w, h): header-bg 1,0,640,69; tab-arrow 9,13,12,26; tab-alchemize 39,4,49,49; tool-btn and tool-select 178,4,49,49, then the other tools at x = 235, 292, 349, 406, 463, 520 (tool-active 520); page-bg 1,69,640,373; panel-1 25,82,597,109; panel-2 25,203,597,109; slot 282,91,90,90; op-and 225,121,46,30; op-eq 392,131,19,11.

- **Open**: G, or the HUD button `#alchemizerButton`, opens it while Isabela plays (on the Alchemiter page). For anyone else, G shows the floating text `Only Isabela can alchemize`. While open, `GameOrchestrator.update()` skips the map. Escape, G or the back arrow closes it. Opening clears the slots.
- **Toolbar** (`TOOLS`): Select, Revise, Deploy, Phernalia Registry (each shows "You can't use that right now." and opens nothing), then Grist Cache, Punch Designix and Alchemiter. The active tool has the green frame and its icon is in the tab. Each icon has a hover title.
- **Grist Cache**: the gristTorrent view in one panel (`.gt-panel`). A peer column per player (rosette, name, status and download speed), four to a page with a pager. Each column lists one tile per grist type the player holds or is moving: a grist icon, a bar of held over limit, and the amount. Downloads are one-way into the played character: its column is marked `you` (`is-you`, with a soft highlight). Click a tile in another player's column, or drag it onto your own column, to download it to the played character. Your own tiles are not draggable and do nothing on click (`is-own`, default cursor). A faint hint in the message line says what to click while it is empty. Filters (All, Downloading, Paused, Finished) and a table of transfers below, with pause, resume, cancel and remove. Downloads run in real time, also while windows are closed. Isabela's Alchemy and chasms spend her cache (see "Grist and potions"). Look: `css/switch-torrent.css`.
- **Punch Designix**: top panel `[blank card] + [item] = [punched card preview]` and PUNCH (pick the blank card, pick an item, press PUNCH); middle panel your cards (the blank stack with its count, then every punched card); bottom panel the inventory. A punched card shows its picture, its `captchaCode()` and a hole pattern read from the code.
- **Alchemiter**: top panel `[card 1] && [card 2] = [result]`. The operator is a big blue `&&` that toggles to `||` on click or Space. Middle panel the punched cards (click one to put it in the first free slot, click again or click the slot to take it out; a card sits in one slot at a time). Bottom panel the result's name, cost (grist icons, red when short), "Need more X" or the blocked note, the ALCHEMIZE button (disabled unless it can be made) and the message line (`#alchemizerMessage`, which is moved into the last panel of each page).
- **Drag and drop**: cards and inventory items are draggable onto the slots and bench.
- **Choosing the axe Isabela holds** is done in the character window's Strife Portfolio area, not here.
- **Keyboard**: arrows or WASD move a focus ring to the nearest button, slot, card or item in that direction (toolbar icons and the back arrow included). Space or Enter presses it. Backspace or Delete empties both Alchemiter slots. Escape or G closes.
- **Re-render**: every change re-renders the window from the game state.

Grist and potions live in the core modules (`mapGrist.js`, `mapAlchemy.js`); the window only calls their methods.

## Character window: stats and the HEALTH VIAL (`mapCharacterStatsUI.js`, `mapStatsAreas.js`)

`MapCharacterStatsUI.updateStatsModal()` fills the character window (`#characterStatsModal`, see "The character window (E)" above). It fills the portrait panel (level, XP to next level from `calculateXpForLevel`, base HP, the Current Quest box) and the shown area. The area contents are built in `map/mapStatsAreas.js` (`areaContentEl`, `statsHtml`, `renderQuestBox`), which hands the Fraymotifs, Strife Options and Strife Portfolio areas to `fraymotifAreaEl`, `strifeAreaEl` and `portfolioAreaEl`. Map Abilities come from `MAP_ABILITY_TEXTS` in `map/mapAbilityTexts.js`, keyed by character id (one line per real ability). The table still has a `lent` line (the party line, "In your party (following, same floor): ..."), but the window no longer shows it. Edit that table when an ability changes. Fraymotifs list the five in `FRAYMOTIF_ABILITIES`; Victor has none. All five are usable from the start: ANTHEM in battle opens them and each costs 1000 charge.

HP is shown as the battle HEALTH VIAL (`battle/battleVial.js`, see "HEALTH VIAL" in `game-switch-battle-ui.md`) over the portrait's bottom-right corner: `#statsVial` (in `#statsPortraitContainer`, `index.html`), drawn at 0.5x (80x17, no caption) 4 px in from the box's right and bottom edges, so the slid-off grey rod (up to 79 px) sticks out left over the portrait and stays inside the box. The stats vial's gel is the character's colour (`--vial-gel` set on `#statsVial` from `CHARACTERS[id].color`, with the `vial-hero` class that tints the capsule; the shared rules are in `css/switch-battle-vial.css`), pulsing toward white like the battle gel; the same colour rule applies in battle (see "HEALTH VIAL" in `game-switch-battle-ui.md`). `updateVial(frac)` rebuilds it on every render with `vialMarkup` and sets it with `setVial`: when the window is opening (`#characterStatsModal` not yet `display: block`) it snaps to the HP; when it is already open it passes the last fraction (`this.vialPrev`) so the rod slides. A 0 HP character shows an empty capsule with the whole rod out in grey: `css/switch-stats.css` keeps `.stats-vial .hp-vial` visible through `vial-gone` and turns off the pop, so battles are unchanged. Look: the window copies the Alchemizer's Sburb client (white window, the grey tab with the back arrow that closes it and the shown character's portrait as the tab icon, a toolbar, a grey page of rounded panels, Verdana); its styles are in `css/switch-stats.css` (values copied from `switch-alchemy.css`). Character colours are accents only (the underline under the header name via `--char-colour`, the quest box's left bar, the vial), never text colour, since some are very pale or very dark. Party browsing: the header toolbar (`#statsPartyNav`, `renderToolbar()`) has one tool button per roster character with their portrait; the shown one is active (the Alchemizer's active-tool overlay) and a click shows that character. A visually hidden `#statsPartyPos` holds the `n/total` text. The roster is the character you play now, then the party members in join order (`statsRoster()`, ids with both `CHARACTERS` and `CHARACTER_STATS` entries). Left/Right or A/D call `cycleStats(dir)`, which wraps and sets `viewId`; `shownId()` falls back to the character you play now if the viewed one leaves the roster. Each open calls `resetStatsView(area)`, so the window starts on the character you play now. The stats are for the shown character only; the play state is unchanged.

The portrait area carries the rest: the level badge (`#statsLevelBadge`, "LV n", top-left of the portrait), the HP numbers (`#statsHpText`, `currentHp / maxHp`, just above the vial), and the XP row (`#statsXpRow` under the portrait: the XP bar `#statsXpFill` plus `current/needed` in `#statsXpText`, `MAX` at level 100). The info panel no longer has a Vitality & Experience section. Test: `stats` suite (`tools/switch-test/lib/suitesStats.mjs`).

## Files

| File | What it does |
|------|--------------|
| `map/mapCharacters.js` | Host: `GameState` class (constructor and `inventoryCapacity`), mixes in the four `mapCharacter*.js` method objects, re-exports `renameRetiredItems`, and sets the `window` globals. |
| `map/mapCharacterDefs.js` | Data: `CHARACTERS`, `NPCS`, `CHAR_COLORS`, `CHARACTER_BASE_HP`, `refreshCharacterColors()`, the colour fallbacks (`getCSSVar`). |
| `map/mapCharacterSave.js` | `characterSaveMethods`: `save`, `load`, `wipeSave`, `reset`, the migrations (`migrateItemIds`, `migrateDefeatedAgents`), `renameRetiredItems`, `HISTORY_KEYS`. |
| `map/mapCharacterProgress.js` | `characterProgressMethods`: dialogue and switch progress, `canSwitchToCharacter`, quest checks, Victor counts, `switchCharacter`, party methods, Opal's lock. |
| `map/mapCharacterItems.js` | `characterItemMethods`: `hasInInventory`, `defeatAgent`, `dropGuardItem`, `defeatTransientAgent`, `battleGristDrop`, `addWeapon`, `levelUp`, `buildBridge`. |
| `map/mapParty.js` | TAB control passing (`tabSwitch`, `swapControlTo`), party walking, party stair carry. |
| `map/mapTeams.js` | `TEAMS`, `PARTY_MAX`, `teamsOf`, `fitInOneTeam`, and the GameState team-rule methods (`partyJoinStatus`, `canJoinParty`, `sanitizeParty`). |
| `map/mapFollow.js` | Shared follower walker: BFS, run, persist, stair landing and warp helpers. |
| `map/mapOverlap.js` | `separateAfterSwitch` (the character you leave steps off the new player) and the player's collision with the walk-out rule (`isBlocked`, `solidAt`, `someSolid`). |
| `map/mapPet.js` | Lost pet: freeing it, following, handing it to Chloe, stair carry. |
| `map/mapItems.js` | Item display names (`ITEM_NAMES`, `itemName`), the JUJU set (`JUJU_ITEMS`, `isJuju`) and `weaponInfo`. |
| `map/mapGrist.js` | `GRIST_TYPES` (21 types), `GRIST_CAP`, `ZILLION`, `GRIST_CACHES` (per-player limits and speeds), `GRIST_PLAYERS`, `ALCHEMIST`, `gristLimit`, `gristSpeed`, `POTIONS` (six), `POTION_MAX`, the formatters (`formatGristAmount`, `formatGristShort`, `formatCost`), `comicGrist()`, and `gristMethods` (per-player grist, potion and `broadcastGrist` methods on `GameState`). |
| `map/mapGristTransfers.js` | `gristTransferMethods` on `GameState`: grist downloads between players (start, pause, cancel, the per-tick move), their rates and peer status, and `normalizeGristTransfers` for loading. |
| `map/mapAlchemy.js` | `KIT_ITEMS`, `AXES`, `RECIPES`, item tokens (`tokenName`, `tokenPic`), and `alchemyMethods` (punch, preview, alchemize cards, axes, weapon decks) on `GameState`. |
| `map/mapStatsAreas.js` | Mixin for `MapCharacterStatsUI`: the six areas of the character window (Stats, Strife Options, Fraymotifs, Sylladex, Strife Portfolio, Grist), the area tabs, the keys and the strife portfolio's focus ring. See "The character window (E)". |
| `map/mapStatsStrife.js` | `strifeAreaEl`: the Strife Options area (battle art buttons in two columns, ANTHEM clipped to charge, the bottom description bar). Plain function, called from `mapStatsAreas.js`. |
| `map/mapStatsFray.js` | `fraymotifAreaEl`: the Fraymotifs area (battle background layers, battle-style buttons each with its charge bar, the bottom description bar). Plain function, called from `mapStatsAreas.js`. |
| `map/mapStatsPortfolio.js` | `portfolioAreaEl`: the Strife Portfolio area, a wrapper around `strifePageEl` (Holding column with the specibus, Weapon and JUJU boxes). |
| `map/mapItemsPages.js` | The Sylladex page host (`sylladexPageEl`) and `strifePageEl`, the Strife Portfolio page (portfolio art on the left, the Holding column on the right). |
| `map/mapStrife.js` | Strife data: each weapon's kind and picture, `strifeDeck`, `strifeCards`, `captchaCode`, `STRIFE_CARD_IMAGE`. Pure functions, no DOM. |
| `map/mapStrifeFolio.js` | The strife portfolio of the character window: a 1:1 copy of the site's open rage folio (`sf-*` classes). |
| `map/mapStrifeUI.js` | Shared DOM for the character window and the Alchemizer: `strifePortfolioEl`, `captchaCardEl`, `gristChipEl`, `canChooseStart`. |
| `map/mapStrifeBridge.js` | `StrifeBridge` (`game.strifeBridge`): sends the playing character's portfolio to the comic page around the game and takes its drag-and-drop pick of the primary weapon, refused while a strife is on. See "The comic page's strife portfolio" below. |
| `css/switch-strife.css` | Strife cards (on the template image), the strife portfolio, captcha cards and grist chips. |
| `css/switch-stats-strife.css` | The Strife Options area of the character window (battle button look, description bar). Scoped to `#characterStatsModal`. |
| `css/switch-stats-fray.css` | The Fraymotifs area of the character window (battle Fraymotif look, slot sizing for the buttons and their charge bars, description bar). Scoped to `#characterStatsModal`. |
| `css/switch-stats-portfolio.css` | The Strife Portfolio area of the character window (597 x 357 page, Holding column). Scoped to `#characterStatsModal`. |
| `map/mapAlchemizerUI.js` | `MapAlchemizerUI`: the Alchemizer window (open, close, keys, focus, slots, punch, alchemize). |
| `map/mapAlchemizerRender.js` | `alchemizerRenderMethods` and `TOOLS`: the toolbar, tab, keyboard registry and shared pieces. |
| `map/mapAlchemizerPages.js` | `alchemizerPageMethods`: the Grist Cache, Punch Designix and Alchemiter pages. |
| `map/mapAbilityTexts.js` | `MAP_ABILITY_TEXTS`: the map ability lines per character for the stats window. |
| `map/mapCharacterStatsUI.js` | `MapCharacterStatsUI`: the character window host (header, portrait panel, party toolbar, area tabs, the HEALTH VIAL). Areas and keys in `map/mapStatsAreas.js`. |
| `gameCharacters.js` | `SwitchGame` mixin: character switch flow, switch rules, Victor's ending trigger, theme and UI updates. |
| `gameUI.js` | `SwitchGame` mixin: floating text, inventory and quest HUD, settings and menu (see the overview doc). |

## Art: code-drawn sprites

The player sprites (battle idle, battle attack frames, map walk frames and dialogue portraits) are drawn by `tools/character-art/generate.mjs`, not stored as hand-made art. The spec table is `CHARACTERS` in that file; see `tools/character-art/README.md` for the outputs and how to rerun it (`node tools/character-art/generate.mjs` from the repo root). The attack frames are listed in `images/battleUI/battle_sprites/anim/manifest.json`.
