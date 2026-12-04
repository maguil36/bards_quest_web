# Switch battle: Fraymotifs

Fraymotifs are the special attacks. Each playable character has five. Every one costs 1000 charge, which the character builds up in battle through strife actions (`chargeGain`). This doc covers how the charge works, how a Fraymotif runs, the effect types, and the full list of all 35.

## How it connects

- **Data:** `battle/battleFraymotifData.js` defines `FRAYMOTIF_ABILITIES` (five per character, each with `id`, `name`, `description`, `category`, `cost`, `power`, `effect`) and `FRAYMOTIF_BACKGROUNDS` (the battle background per character). `getFraymotifAbilities(id)` returns a character's list and falls back to Opal's list for an unknown id. `getFraymotifBackground(id)` returns the background image path.
- **Charge:** the player's charge lives on the battler (`fraymotifCharge`, capped at 1000). Strife damage and some strife actions add to it through `chargeGain` (`battleCombatShared.js`), which doubles for the god tiers (Opal, Victor, Alexis, Tyson). The charge is saved with the character (`gameState.characters[id].fraymotifCharge`) when a battle ends.
- **Menu:** `battleUIFraymotif.js` shows the charge meter, the Fraymotif selection menu and the background. The tooltips (`getFraymotifTooltip`, `describeFraymotifPower` in `battleUIBadges.js`) describe each one.
- **Use:** `BattleController.useFraymotif(index)` checks the charge, then `PokemonCombatSystem` runs `FraymotifExecutor.executeFraymotif(id, attacker, defender)` (`battleCombatFrayMotif.js`). The executor subtracts the cost, logs the use, and dispatches on the category and effect type. Stat changes from the result show as stat-change lines (`battleCombatTurns.js`).
- **Who can use them:** only the player, through the Fraymotif menu. Enemies choose from `ENEMY_MOVES`.

## Execution (`FraymotifExecutor`)

1. Look up the Fraymotif by id for the attacker's character. Fail if it is missing or the charge is below `cost`.
2. Subtract `cost` from the charge and add a log line.
3. Dispatch on `category`: `physical` and `special` go to `executeDamageMove`; `status` goes to `executeStatusMove`. Anything else does nothing.
4. The damage path works out power (`calculatePower`, from the weapon, a fixed value, or HP-based scaling), the number of hits (`calculateHits`, fixed, or HP-based), the damage with stage modifiers (`calculateDamageWithModifiers`), and then `applySecondaryEffects` and `applyStatChanges`.

Effect types (`effect.type` values found in the data): `multiHit`, `damageScaling`, `fixed`, `weapon`, `physical`, `special`, `statBoost`, `statLower`, `dualStatChange`, `complexStatChange`, `statSwap`, `defenseDouble`, `heal`, `hpEqualize`, `regeneration`, `residualDamage`, `accuracyLowerAndFlinch`, `temporaryAccuracyCrit`, `animalCompanion`, `status`.

Each Fraymotif sets its own power in its `power` field, for example `{ type: 'weapon', multiplier: 0.8 }` (a multiple of the weapon's power) or a fixed value in its description.

## The 35 Fraymotifs

Every Fraymotif costs 1000 charge. Power is "weapon" unless shown as fixed.

| Character | Fraymotif | Category | What it does |
|-----------|-----------|----------|--------------|
| Alexis | Fury Fugue | physical | Multi-hit (2 to 5 hits, more when low on HP). |
| Alexis | Tempest Tonic | physical | High-priority attack, 1.25x weapon power, +2 priority. |
| Alexis | Vengeful Vibrato | status | +2 Attack and Sp. Attack for 4 turns. |
| Alexis | Raucous Ritardando | status | Lowers enemy Defense, Sp. Defense and Speed by 1 stage for 4 turns. |
| Alexis | Discordant Crescendo | physical | Escalating attack over 3 turns (1x, 2x, 4x power), locks the user in. |
| Tyson | Oblivion Oratorio | special | Damage grows with missing HP, 1.25x. |
| Tyson | Dire Dissonance | status | Lowers enemy Defense and Sp. Defense by 2 stages for 4 turns. |
| Tyson | Final Fugato | special | Fixed 200 damage, lowers enemy Defense by 1 stage for 4 turns. |
| Tyson | Sombre Syncopation | status | Lowers enemy Attack and Sp. Attack by 2 stages for 4 turns. |
| Tyson | Crisis Chaconne | physical | Multi-hit (2 plus 1 per enemy debuff), 0.8x weapon power per hit. |
| Chloe | Vital Variation | status | Averages the HP of Chloe and the enemy. |
| Chloe | Lush Legato | status | Lowers enemy Attack and Sp. Attack by 1, raises her Defense and Sp. Defense by 1. |
| Chloe | Rejuvenating Recitative | special | Fixed 100 damage, heals her for 50% of damage dealt. |
| Chloe | Breathless Beat | special | Fixed 200 damage, scales with missing HP (10% minimum). |
| Chloe | Resonant Rise | physical | Animal companion attack, 3x power, always hits, companion disabled for 4 turns. |
| Isabela | Crimson Cantata | special | Fixed 150 damage, doubles stat stages for the damage calculation. |
| Isabela | Vein Vibrato | status | Choose: lower enemy Defense and Sp. Defense by 2, or raise her Attack and Sp. Attack by 2 and Speed by 1. |
| Isabela | Pulse Pizzicato | physical | Three hits, 1.2x weapon power, disables weapon abilities. |
| Isabela | Scarlet Serenade | status | Choose: heal self or enemy for 50% of max HP. |
| Isabela | Bloodborne Ballad | status | Regenerates 12.5% HP per turn for 5 turns, protects from stat changes. |
| Opal | Celestial Cadenza | special | Fixed 130 damage, raises her Sp. Attack and Sp. Defense by 1 for 4 turns. |
| Opal | Spatial Sonata | status | Doubles Defense and Sp. Defense for damage calculations for 5 turns. |
| Opal | Vortex Valse | special | Fixed 90 damage, 6.25% residual damage per turn for 5 turns. |
| Opal | Quantum Quasi | physical | 1.5x weapon power, lowers enemy Attack and Defense by 1 for 4 turns. |
| Opal | Cosmic Canon | physical | Fixed 250 damage, lowers enemy Speed by 1 for 4 turns. |
| Nicholas | Blinding Bolero | special | Fixed 30 damage, +3 priority, lowers enemy Accuracy by 3 and causes flinch for 4 turns. |
| Nicholas | Lucid Lament | special | 1x weapon power, raises her Accuracy by 2 and guarantees a critical hit. |
| Nicholas | Radiant Rhapsody | special | 1x weapon power, raises her Sp. Attack by 3 stages for 4 turns. |
| Nicholas | Solar Sforzando | special | Fixed 300 damage, always hits. |
| Nicholas | Flare Fugue | special | Ten hits at 0.25x weapon power each, each hit with its own accuracy check. |
| Austine | Cerebral Coda | special | 1.5x weapon power, uses Defense in place of Sp. Attack. |
| Austine | Perceptive Pizzicato | physical | Three hits, 0.75x weapon power, uses Defense in place of Attack. |
| Austine | Intellectual Interval | status | Raises all five battle stats by 1 for 4 turns. |
| Austine | Cognitive Cadence | status | Swaps Defense and Sp. Defense between user and enemy. |
| Austine | Harmonic Hypothesis | status | Swaps Attack and Sp. Attack between user and enemy. |

Victor has no Fraymotifs in the data, so `getFraymotifAbilities('victor')` returns Opal's list.

## Files

| File | What it does |
|------|--------------|
| `battle/battleFraymotifData.js` | `FRAYMOTIF_ABILITIES` (35 entries), `FRAYMOTIF_BACKGROUNDS`, `getFraymotifAbilities`, `getFraymotifBackground`. Also sets `window.getFraymotifAbilities` and `window.getFraymotifBackground`. |
| `battle/battleCombatFrayMotif.js` | `FraymotifExecutor` and `createFraymotifExecutor`: charge check and cost, dispatch by category and effect, power, hits, secondary effects, stat changes. |
| `battle/battleCombatTurns.js` | `executeFraymotif` on the combat system: checks charge, runs the executor, shows stat lines. |
| `battle/battleCombatShared.js` | `chargeGain` (the god-tier doubling). |
| `battle/battleUIFraymotif.js` | Charge meter, Fraymotif menu, background and selection handling. |
| `battle/battleUIBadges.js` | Fraymotif tooltip text (`getFraymotifTooltip`, `describeFraymotifPower`). |
| `battle/battleUIHandlers.js` | Event handling for the battle menus, including the Fraymotif list (uses `getFraymotifAbilities`). |
| `images/battleUI/fraymotifs/` | Background art (seven images, one per character). |
