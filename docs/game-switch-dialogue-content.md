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

- `healing.chloe`: Chloe heals the player (`showHealingDialogue`). The heal itself uses the character's max HP from `CHARACTER_STATS`.
- `weaponSteal.alexis`: Alexis takes a weapon (`showStealWeaponDialogue`).
- `nicholasMinigame.success` and `.failure`: the result lines after the Nicholas click game (`showMinigameResultDialogue`).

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
