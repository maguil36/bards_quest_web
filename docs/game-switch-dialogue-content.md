# Switch dialogue: content and conversation data

The conversation text: who says what, to whom, and in which situation. The engine that plays these lines is in `docs/game-switch-dialogue-core.md`. Read that first for the keys and the flow. This doc says where each block of text lives and how to add or change a line.

Working notes kept alongside the dialogue files are not part of the game and are not documented here.

## Data shapes

Every file is a classic global object (loaded with a plain `<script>` in `index.html`). Each line is an object:

```js
{ speaker: 'npc' | 'player', text: "..." }
```

`speaker: 'player'` is the playable character who is talking, `'npc'` is the person being talked to. The engine colours and places them using `speaker` (see the portrait section of the core doc). A plain string array is also accepted: `normalizeDialogue` alternates `npc`, `player`, `npc`, and so on.

| Global | File | Keys |
|--------|------|------|
| `DIALOGUES` | `dialogueTalkTo.js` | `npcId -> { name, dialogues: { speakerId: lines[] } }` |
| `SWITCH_DIALOGUES` | `dialogueSwitchCharacter.js` | `fromId -> toId -> { firstTime, success, failure }` (`preMinigame` is read by the engine but no entry defines it) |
| `AGENT_ENCOUNTER_DIALOGUES` | `dialogueEncounter.js` | `spotted: lines[]` (guard spots the player) |
| `SPECIAL_DIALOGUES` | `dialogueSpecial.js` | `healing.chloe`, `weaponSteal.alexis`, `nicholasMinigame.success` and `.failure` |

## Talk-to dialogue (`dialogueTalkTo.js`)

`DIALOGUES` has one entry for each of the eight NPCs (`opal`, `alexis`, `austine`, `chloe`, `isabela`, `nicholas`, `tyson`, `victor`). Each has seven speaker entries, one for each playable character who might talk to them. That makes 56 conversations. When the current character talks to an NPC, the engine picks `DIALOGUES[npc].dialogues[current]`.

The outer key is the NPC and the inner key is the character doing the talking. To change what Alexis (the NPC) says when Opal talks to him, edit `DIALOGUES.alexis.dialogues.opal`.

## Switch dialogue (`dialogueSwitchCharacter.js`)

`SWITCH_DIALOGUES` covers the switch conversations, from the current character to the target. There are eight current characters, each with seven targets (56 pairs). Each pair has:

- `firstTime`: the first time the player asks to switch to that person.
- `success`: the switch is allowed (the target's unlock is complete).
- `failure`: the switch is not allowed yet.

The `preMinigame` branch the engine reads is not defined in any pair yet. The engine's switch flow is in the core doc.

## Encounter dialogue (`dialogueEncounter.js`)

`AGENT_ENCOUNTER_DIALOGUES.spotted` is the short exchange when a Derse guard spots the player, just before the battle starts. It is played by `DialogueOrchestrator.startEncounterDialogue`.

## Special dialogue (`dialogueSpecial.js`)

Used by the built-in conversations in `DialogueManager`:

- `healing.chloe`: Chloe heals the player (`showHealingDialogue`). The heal itself uses the character's max HP from `CHARACTER_STATS`. Without the Ability Amulet on Chloe, `showHealingDialogue` plays an inline explanation instead (Chloe needs something to focus her healing; ask Austine to lend the amulet) and nothing heals.
- `weaponSteal.alexis`: Alexis takes a weapon (`showStealWeaponDialogue`). Isabela has her own branch in that function (see the Isabela axe section below), so this entry is for the other NPCs.
- `nicholasMinigame.success` and `.failure`: the result lines after the Nicholas target game (`showMinigameResultDialogue`).

## Isabela's axes (`showStealWeaponDialogue` in `dialogueLogic.js`)

The steal option on Isabela (Alexis talking to her) is labelled "Ask for one of her axes" and always stays in the menu, so Alexis can ask again to swap. The lines are written inline in `dialogueLogic.js`, not in `SPECIAL_DIALOGUES`:

- No axe to give yet (`gameState.alexisAxeChoices()` is empty, so Isabela has not made Chain, Diamond or Flame Axe): Alexis asks for a spare axe, Isabela says she needs to alchemize something better first, and Alexis says he will come back. Nothing changes.
- Otherwise: Alexis asks for one of her axes and Isabela says "Fine. Pick one." If she owns the Axe of Zillyhoo, she adds that it stays with her. The "Which axe?" list opens after these lines (the core doc has the flow).
- The pick: Isabela says "Here. Try not to lose it.", then Alexis reads "<Axe name> acquired! ALTERNATE swaps it in during a strife." The first axe Alexis gets from Isabela also counts as a weapon collected (`stolenWeapons.stolen` and `weaponsCollected.alexis` get `isabela` once), and the same quest update runs as for the other steals. Later swaps do not add it again.

The pick list itself (`map/mapAxePickUI.js`) is not dialogue text. Its title is "Which axe?", each axe is a button with its name (the held axe is marked "(yours)"), and the last button is "Never mind". Its hint line is "Arrows choose, Space picks, Esc cancels".

## Ability Amulet hand-over (`dialogueAmulet.js`)

Menu options added by `showInteractionMenu` (before Cancel) through `amuletMenuOption`:

- `giveAmulet` (Give the Ability Amulet): Austine, talking to Chloe, while he holds `ability_amulet`.
- `returnAmulet` (Return the Ability Amulet): Chloe, talking to Austine, while she holds it.
- `askAmuletChloe` (Ask for the Ability Amulet): Austine, talking to Chloe, while she holds it.
- `askAmuletAustine` (Ask for the Ability Amulet): Chloe, talking to Austine, while he holds it.

Either way the holder must be able to fetch the amulet (`canFetch`), and it only moves when the receiver has room. Whoever holds it (fetchable in the deck or in a hand: `canUseItem`) gets its power: Austine auto-solves seals and puzzle cases, Chloe's healing is focused.

`startAmuletDialogue` adds the item to the receiver first, then removes it from the giver, and saves. If the receiver's inventory is full (`addToInventory` returns false), nothing moves and the "no room" lines play. A floating line (`<Name> received the Ability Amulet`) shows on a move. The dialogue lines use `player` for the current character and `npc` for the other one. Austine speaks plainly and practically. Chloe is warm and a little wistful, and thanks him for thinking of her.

## Adding a line

1. Find the right object: talk-to (`DIALOGUES`), switch (`SWITCH_DIALOGUES`), encounter, or special.
2. Add `{ speaker, text }` objects in the order they should be read.
3. Keep `text` a JavaScript string, with quotes escaped if needed.
4. Reload the game page; there is no build step. To check a conversation, play as that character and talk to the NPC.

## Files

| File | What it does |
|------|--------------|
| `dialogue/dialogueTalkTo.js` | `DIALOGUES`: talk-to lines for each NPC, per speaking character. |
| `dialogue/dialogueSwitchCharacter.js` | `SWITCH_DIALOGUES`: switch lines per current and target character (`firstTime`, `success`, `failure`). |
| `dialogue/dialogueEncounter.js` | `AGENT_ENCOUNTER_DIALOGUES`: guard-spotted lines. |
| `dialogue/dialogueSpecial.js` | `SPECIAL_DIALOGUES`: healing, weapon steal, and Nicholas mini-game results. |
| `dialogue/dialogueLogic.js` | Also holds the Isabela axe talk (inside `showStealWeaponDialogue`) and `startAxeGiftDialogue` (the closing lines). Lines are written inline. |
| `map/mapAxePickUI.js` | The "Which axe?" list shown after the Isabela axe talk. Its text is written in the code, not in a dialogue file. |
| `dialogue/dialogueParty.js` | Classic script after `dialogueAmulet.js`. The short party answers (`PARTY_LINES`: join, wait, follow, leave), the same for every character. |
| `dialogue/dialogueAmulet.js` | Classic script after `dialogueLogic.js`. Adds the Ability Amulet hand-over (`amuletMenuOption`, `startAmuletDialogue`) to `DialogueManager.prototype`. |
