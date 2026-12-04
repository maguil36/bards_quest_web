# Switch battle: combat engine, stats, turns and data

The combat rules: how a turn is ordered, how damage and accuracy are worked out, the strife options each character has, what happens at the end of a turn, and the data tables that define characters, weapons and enemies. The engine is `PokemonCombatSystem`, a host class whose methods are split across `battleCombat*.js` mixins. This doc describes the engine. The orchestration around it is in `docs/game-switch-battle-core.md`, the Fraymotifs in `docs/game-switch-battle-fraymotifs.md`.

## How it connects

- `game.js` creates `this.combatSystem = new PokemonCombatSystem(gameState)`. `BattleController` calls it for every action.
- `PokemonCombatSystem.startCombat(enemy, player)` calls `initBattler` for each side (stats from `CHARACTER_STATS` and the chosen weapon from `WEAPON_DATABASE`), applies the player's ability on start (`applyAbilityOnStart`), and sets `inCombat`.
- Each turn: the controller picks the player's action (`executeMove`, `executeStrifeOption`, `executeFraymotif`, or a queued strife action) and `determineActionOrder` decides who acts first. The enemy's action comes from `chooseEnemyMoveIndex()`, which calls `pickEnemyMoveIndex` (`battleAI.js`). After both, `handleEndOfTurn()` runs the end-of-turn effects.
- Damage always goes through `calculateDamage` (`battleCombatDamage.js`), so every move, strife action and Fraymotif uses the same formula.

## Turn order

`determineActionOrder(playerAction, enemyAction)`:

1. Priority first. `getPriority` gives +4 to `abjure` and `apparate` actions. A weapon with `ability === 'priority'` gets +1, and the +1 only applies against physical moves.
2. On a tie, effective speed decides (`speed` times the stage multiplier, with a special case for `adjudge`, which halves the player's speed).

Each side's chosen action is queued (`queueActionResult`) and resolved in that order (`battleCombatTurns.js`). A Fraymotif is resolved as one action with its own multi-step effects.

## Damage and accuracy (`battleCombatDamage.js`)

Stat stages change attack, defence, accuracy and evasion. The stage multiplier is `1 + stage/2` for positive stages and `1 / (1 + |stage|/2)` for negative ones, with stages clamped to -6..+6. Stage changes from strife actions last a set number of turns (`createStageModifier`, `decrementStageModifiers` in `battleCombatShared.js`).

Base damage (`calculateDamage`):

```
damage = floor( ((level * 2 / 5) + 2) * power * (attack / defense) / 50 )
damage = floor( damage * random(0.85 .. 1.00) )
if critical: damage = floor( damage * 1.5 )
```

- `attack` and `defense` use the physical or special pair from the move type (`move.type`).
- Stage multipliers apply to the attacker's attack and the defender's defence. A critical ignores the attacker's stages that would lower its own attack, and the defender's stages that would raise its defence.
- `defenseBoost` and `defenseDouble` statuses multiply defence.
- A move with no numeric power deals 0.

Accuracy (`checkAccuracy`): a move with 100 accuracy and neutral stages always hits. Otherwise accuracy and evasion stages are combined by `getAccuracyEvasionMultiplier`. Nicholas's Light Destroyer (`lowAccuracyHighDamage`) halves the accuracy of his moves.

Critical hits (`checkCritical`): the chance depends on the attacker's crit stage (0 to 3 steps). `noCrits` (Tyson's Doomed ability) blocks critical hits against him, and `nextAttackCrit` guarantees the next one.

## Strife

Strife is the character's action menu, separate from the basic move list. Each character has its own options in `STRIFE_OPTIONS` (`battleCombatData.js`). An option has an `id`, `name`, `category` (`damage`, `status`, `combat`, `item`, `abscond`, `fraymotif`) and a tooltip. The categories and colours are in `STRIFE_CATEGORIES`.

`executeStrifeOption` dispatches by option id:

- **Damage strife** (AGGRIEVE to AFFLICT, `battleCombatStrife.js`): weapon-based hits, multi-hit actions (for example ASSAIL and AVENGE) and actions that feed the Fraymotif charge.
- **Status and stat strife** (AGGRESS to ANTHEM, `battleCombatStrifeStatus.js`): stage changes such as ACCOST and ANTAGONIZE, status effects, weapon swaps (ALTERNATE), APPARATE and ABJURE (priority actions), and ANTHEM, which starts a Fraymotif (needs 1000 charge).
- **Bombs** (Tyson): bombs grow each turn they stay out (`BOMB_POWER_PER_TURN` 75 per turn), auto-detonate on the third turn, and abstain-charged bombs hit at `BOMB_CHARGED_POWER` (225).

Fraymotif charge: `chargeGain(battler, amount)` doubles charge for the "god tiers" (`GOD_TIERS`: Opal, Victor, Alexis, Tyson). The charge is the bar that unlocks Fraymotifs (see the Fraymotif doc).

## End of turn (`battleCombatEndTurn.js`)

`handleEndOfTurn()` runs after both actions and returns the log lines:

- Status effects tick down and expire.
- Stage modifiers expire (`decrementStageModifiers`).
- Bombs detonate or grow.
- Blood alchemy (Isabela's ability `endTurnHeal`) heals `maxHp / ENDTURN_HEAL_DIVISOR` (24) each turn.
- Other per-turn ability effects.

The enemy's HP is checked after the end-of-turn effects. If it reaches 0, `BattleController` plays the victory and ends the fight.

## Abilities

`ABILITIES` (`battleCombatData.js`, also `window.ABILITIES`) holds one passive per character:

| Character | Ability | Effect |
|-----------|---------|--------|
| Opal | Teleport | Starts each battle at +1 evasion. |
| Tyson | Doomed | No critical hits against him. |
| Nicholas | Light Destroyer | Doubles rifle damage, with lower accuracy. |
| Alexis | Adaptation | Gains defence each time he is hit by a physical move. |
| Isabela | Blood alchemy | Heals 1/24 of max HP at the end of each turn. |
| Chloe | Animal Companion | Her second attack is made by her animal companion. |
| Austine | Tactician | Doubles the effect of stat changes. |

Victor has no entry in `ABILITIES`. Abilities that act at the start of combat run from `applyAbilityOnStart()`.

## Data tables (`battleCombatData.js`)

| Export | What it holds |
|--------|---------------|
| `CHARACTER_STATS` | Base stats per playable character (HP, attack, defence, specials, speed, moves) for `opal`, `alexis`, `tyson`, `chloe`, `isabela`, `nicholas`, `austine` and `victor`. |
| `WEAPON_DATABASE` | Weapons, for example `fist`, `polearm`, `rifle`, `whip`, `bomb`, `hatchet`, `crossbow`, `dualKnife` and `glitchLance`. Each has a power, type, and an optional `ability` (such as `priority`). |
| `DEFAULT_WEAPONS` | The starting weapon for each character and enemy type. |
| `STRIFE_OPTIONS` | The strife menu per character. |
| `STRIFE_CATEGORIES` | Category names and colours. |
| `ENEMY_MOVES` | Moves per enemy type (`derseGuard`, `derseAgent`, `derseArchagent`, and the bosses `dd`, `cd`, `hb`, `ss`), each with `power`, `accuracy`, `type` and `aiWeight`. |
| `ABILITIES` and `ABILITY_DESCRIPTIONS` | Passives and their text (`ABILITY_DESCRIPTIONS` is shown in the stats modal). |
| `getCombatantData(characterId)` | Builds a battler object for the playable character or enemy. Used by `BattleOrchestrator.startBattle`. |

Enemy weights and the rules that adjust them are in `battleAI.js` (see the core doc).

## Files

| File | What it does |
|------|--------------|
| `battle/battleCombat.js` | `PokemonCombatSystem` core: constructor, `initBattler`, `startCombat`, `getPriority`, `determineActionOrder`, `applyAbilityOnStart`, `getEffectiveSpeed`, `endCombat`, `getMoves`, `getStrifeOptions`, `healCharacter`, action queue. Mixes in the other `battleCombat*.js` modules. |
| `battle/battleCombatDamage.js` | Stage multipliers, accuracy, critical checks, `calculateDamage`, weapon damage, stat-stage changes. |
| `battle/battleCombatMoves.js` | `executeMove` and the status and damaging move handlers for player and enemy. |
| `battle/battleCombatStrife.js` | `executeStrifeOption` dispatch and the damage strife actions (AGGRIEVE to AFFLICT). |
| `battle/battleCombatStrifeStatus.js` | Strife actions that change stats, status or state (AGGRESS to ANTHEM). |
| `battle/battleCombatTurns.js` | Turn resolution: player and enemy strife, attacks, Fraymotif execution, queued results. |
| `battle/battleCombatEndTurn.js` | End-of-turn effects: statuses, stage decay, bombs, blood alchemy. |
| `battle/battleCombatShared.js` | Shared constants (`ENDTURN_HEAL_DIVISOR`, bomb values, `GOD_TIERS`), `chargeGain`, `createStageModifier`, `decrementStageModifiers`. |
| `battle/battleCombatData.js` | Data tables listed above and `getCombatantData`. |
| `battle/battleAI.js` | Enemy move weights (summarised in the core doc). |
| `battle/battleCombatFrayMotif.js` | Fraymotif execution engine (see the Fraymotif doc). |
| `battle/battleFraymotifData.js` | Fraymotif definitions (see the Fraymotif doc). |
