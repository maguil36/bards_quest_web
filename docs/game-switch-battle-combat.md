# Switch battle: combat engine, stats, turns and data

The combat rules: how a turn is ordered, how damage and accuracy are worked out, the strife options each character has, what happens at the end of a turn, and the data tables that define characters, weapons and enemies. The engine is `PokemonCombatSystem`, a host class whose methods are split across `battleCombat*.js` mixins. This doc describes the engine. The orchestration around it is in `docs/game-switch-battle-core.md`, the Fraymotifs in `docs/game-switch-battle-fraymotifs.md`.

## How it connects

- `game.js` creates `this.combatSystem = new PokemonCombatSystem(gameState)`. `BattleController` calls it for every action.
- `PokemonCombatSystem.startCombat(enemy, player)` calls `initBattler` for each side (stats from `CHARACTER_STATS` and the chosen weapon from `WEAPON_DATABASE`), applies the player's ability on start (`applyAbilityOnStart`), and sets `inCombat`.
- Each turn: the player's action (`executeMove`, `executeStrifeOption`, `executeFraymotif`) and the enemy's move (`BattleAI.selectEnemyMove`, which calls `pickEnemyMoveIndex` in `battleAI.js`) are ordered by `planTurnOrder`, played in that order by the controller, and then `handleEndOfTurn()` runs the end-of-turn effects.
- Damage always goes through `calculateDamage` (`battleCombatDamage.js`), so every move, strife action and Fraymotif uses the same formula.

## Turn order

Each turn both sides pick an action; the order they act in is worked out first (`BattleController._commitTurn`, then `PokemonCombatSystem.planTurnOrder`, which uses `battleTurnOrder.js`):

1. **Priority**, highest first. Sources (`getActionPriority`):
   - ABJURE, AVENGE and APPARATE: +3.
   - Tyson's ABSTAIN: -1 (`PRIORITY_MINUS_1_OPTION_IDS`), so even a slower enemy acts before he holds back.
   - A Fraymotif's own priority (`fraymotifPriority`): Tempest Tonic +2 (`priorityBoost`), Blinding Bolero +3 (`effect.priority`).
   - A move's `priority` field, if it has one (no enemy move does today).
   - The Polearm (`ability: 'priority'`): its weapon attacks (AGGRIEVE, ASSAULT, ASSAIL, ANNIHILATE and plain moves) get +1 when the opponent's chosen move is physical; the bonus is lost while `weaponAbilitiesDisabled` (Pulse Pizzicato). The Polearm is also a JUJU: on hit it lowers the enemy's SP. DEF by 2 stages (`onHit: { enemyStats: { specialDefense: -2 } }`, `jujuOnHit: true`, so the map shows that line under the JUJU tag and not as the weapon's own ability; see `jujuAbilityText` in `map/mapStrifeAbilities.js`).
   - AMBUSH (Chloe): +1 (`PRIORITY_1_OPTION_IDS`). Her animal companion follows inside the same action, so it goes at the same priority.
2. **Effective speed**, highest first (`getEffectiveSpeed`: base speed times the speed-stage multiplier). Every stage change counts: Whip and other `lowerSpeed` hits, ASSAULT, Lockdown, Raucous Ritardando, Cosmic Canon and so on.
3. **A random draw** for an exact tie.

The enemy picks its move at the start of the turn (`BattleAI.selectEnemyMove`, which consumes Austine's planned move), so its move type is known for the Polearm check. It does not see what the player's action does first. If the enemy is faster it acts first: its attack plays, then the player's chosen action plays (a player action is checked up front with `strifeBlockReason` and the potion rules so it cannot fail after the enemy has already acted). If the enemy faints before it acts, or the player faints before acting, the turn ends there.

`battleTurnOrder.js` is plain functions with no combat-system state, so it can order any number of combatants (a later 4 vs 4 battle): `resolveTurnOrder(entries, { getWeapon, getSpeed }, rng)` takes `[{ id, side, battler, action }]` and returns them in acting order; `firstToAct` and `PokemonCombatSystem.planTurnOrder(playerAction, enemyAction)` are the two-sided shortcuts. An action is `{ type, move?, priority? }`.

End-of-turn effects (`handleEndOfTurn`) run once after both sides have acted, not between the two actions. A stat change therefore ticks down at the end of the turn it was made in, whichever side made it.

## Damage and accuracy (`battleCombatDamage.js`)

Stat stages change attack, defence, accuracy and evasion. The stage multiplier is `1 + stage/2` for positive stages and `1 / (1 + |stage|/2)` for negative ones, with stages clamped to -6..+6. Stage changes from strife actions and Fraymotifs last a set number of turns, Pokemon style: each stat has one timer (`addTimedStage`, `decrementStageModifiers` in `battleCombatShared.js`). A new change to a stat adds to its timed total and restarts the timer, so +1 then +1 is +2 for a fresh 4 turns and then drops straight back. Potion stages (ALCHEMIZE) go through the same path, so they expire too. If the timed total comes back to 0 the timer is dropped. A change the -6..+6 cap stops still restarts that stat's timer in the same direction (`refreshTimedStage`), with a "won't go any higher / lower!" line: lowering an ATK already at -6 keeps it at -6 for a fresh 4 turns.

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

`ignorePositiveModifiers` (the attacker's weapon ability, used by the Axe of Zillyhoo and the enemy maces): the defender's positive defence stage counts as 0 in both `calculateDamage` and `calculateWeaponDamage`. Negative defence stages still apply.

Accuracy (`checkAccuracy`): a move with 100 accuracy and neutral stages always hits. Otherwise accuracy and evasion stages are combined by `getAccuracyEvasionMultiplier`. Nicholas's Light Destroyer (`lowAccuracyHighDamage`) halves the accuracy of his weapon strikes. Fraymotifs call `checkAccuracy(..., { ignoreAbility: true })`, so they are not affected.

Critical hits (`checkCritical`): the chance depends on the attacker's crit stage (0 to 3 steps: 1/24, 1/8, 1/2, always). A `critBoost` weapon adds one stage while it is wielded (no weapon uses it now; the axes gain +1 on hit instead); it is a constant bonus, not a stage that builds up. `noCrits` (Tyson's Doomed ability) blocks critical hits against him, and `nextAttackCrit` guarantees the next one.

## Weapons (player)

A weapon is a `WEAPON_DATABASE` entry. Four fields matter to the engine besides power and type:

- `ability`: a named ability read by the strife code (`priority` (see Turn order), `doubleHit`, `tripleHit`, `lowerSpeed`, `critBoost`, `sniper` (a critical hit deals an extra 1.5x, 2.25x in all), `hitsSpecialDef`, `ignorePositiveModifiers`, `windUp` (every ballandchainkind weapon; see "The ball and chain's wind-up" below) and so on). Fields with no effect: `awaitingCommand` and `non-leathal` are labels only, and a weapon's `accuracy` is not used (strife actions roll 100).
- Code reads a battler's weapon through `getWeapon(battler)` (`battleCombatDamage.js`), which strips `ability`, `onHit` and `protectStats` while the battler has `statusEffects.weaponAbilitiesDisabled` (Pulse Pizzicato, 3 turns).
- `onHit`: effects applied after a hit that dealt damage (see below).
- `protectStats`: stats the wielder cannot have lowered (see below).
- `juju: true`: the weapon carries the JUJU tag in the item lists (see `game-switch-battle-ui.md`).

`initBattler` (`battleCombat.js`) picks the player's weapon with `gameState.getEquippedWeapon(id)`, falling back to `DEFAULT_WEAPONS[id]`, then `'fist'`. The strife deck (the ALTERNATE menu lists it) comes from `gameState.getWeaponDeck(id)`, falling back to `[weapon]`. Isabela's deck is every axe she owns; she starts holding the one she chose. Alexis's deck is her whip and RPG, one weaker copy of each weapon she has stolen (`STOLEN_WEAPONS` in `map/mapAlchemy.js`), and the axe from Isabela once she has one; she starts with the one chosen in the strife portfolio (`setStartingWeapon`). Only Alexis's ALTERNATE reads the deck. A resumed fight (`pendingCombat`) takes the weapon the same way, so the snapshot does not store it.

### Weapon on-hit effects (`applyWeaponOnHit`, `battleCombatStrife.js`)

`applyWeaponOnHit(attacker, defender, weapon, results)` runs once per weapon action, after the hit landed and did damage. A multi-hit action (ASSAIL, the doubleHit weapons) passes its total damage, so the effect runs once, not per hit. It is called from AGGRIEVE, ASSAULT, ASSAIL, ANNIHILATE and AMBUSH, and from the AVENGE counter. An `onHit.enemyStats` change can carry `chance` (0 to 1, a roll) and `turns` (default 4): the RPG's 10% SP. DEF -1 for 4 turns. `onHit.critStage` is the axes' +1 crit stage on hit. The companion's follow-up does not call it (it is not a weapon hit).

| `onHit` key | Effect |
|-------------|--------|
| `enemyStats` | `changeStats(defender, enemyStats)`. The messages are added to the result. |
| `critStage` | Adds to the attacker's crit stage, capped at 3. |
| `maxHpDamage` | Extra damage of `max(1, floor(defender.maxHp * x))`, lowering the defender's HP (not below 0). It is added to `results.damage` and the message is `The <weapon> burns for N!`. |

The `lowerSpeed` ability (enemy SPEED -1) is handled by the same helper, so it applies on every weapon hit, not only on AGGRIEVE. `critBoost` is not an on-hit effect (see Critical hits).

Austine's crossbow has four bolt types, picked in the ALTERNATE menu: `crossbow` (red, special), `crossbowBlue` (physical), `crossbowGreen` (physical, `hitsSpecialDef`: Attack against the target's SP. DEF) and `crossbowYellow` (special, `hitsDef`: SP. ATK against the target's DEF). All four are power 80, accuracy 95.'s Sp. Defense). It stores the type as `player.weapon`.

### protectStats

`changeStats` (`battleCombatDamage.js`) skips a negative change to a stat in the target's weapon `protectStats`, and pushes `The <weapon> keeps ATK from dropping!`. Enemy moves and strife effects that lower the player's stats all go through `changeStats`, so the protection covers them. Diamond Axe protects `attack`. Positive changes and Fraymotif stat writes are not affected. Bloodborne Ballad (`statusEffects.regeneration.statProtection`) blocks stat drops through `changeStats` the same way.

## Strife

Strife is the character's action menu, separate from the basic move list. Each character has its own options in `STRIFE_OPTIONS` (`battleCombatData.js`). An option has an `id`, `name`, `category` (`damage`, `status`, `combat`, `item`, `abscond`, `fraymotif`) and a tooltip. The categories and colours are in `STRIFE_CATEGORIES`.

`executeStrifeOption` dispatches by option id:

- **Damage strife** (AGGRIEVE to AFFLICT, `battleCombatStrife.js`): weapon-based hits, multi-hit actions (for example ASSAIL) and actions that feed the Fraymotif charge. Each weapon hit ends with `applyWeaponOnHit` (see "Weapon on-hit effects" below).
- **Status and stat strife** (AGGRESS to ANTHEM, `battleCombatStrifeStatus.js`): stage changes such as ACCOST, status effects, weapon swaps (ALTERNATE), APPARATE, and ANTHEM, which opens the Fraymotif menu at any charge (each fraymotif needs 1000, pooled for a joint one).
- **Blocks and confusion** (ABJURE, AVENGE, ANTAGONIZE; `battleCombatBlocks.js`, `battleCombatConfusion.js`): see the next two sections.
- **Can it be used?** `strifeBlockReason(optionId)` (`battleCombatStrifeStatus.js`) says why an option cannot be used right now (a missing weapon, ALTERNATE with nothing to switch to) or returns `''`. The controller asks before it commits the turn, so a refused option never costs the turn and never fails after a faster enemy has already acted.
- **ALCHEMIZE** (Isabela, `strifeAlchemize`): returns `openPotions` and does nothing else. The potion menu is the UI's job (see `game-switch-battle-ui.md`, "Potion menu"); in a squad the menu then asks which living ally gets the potion. The drink itself is `drinkPotion(potionId, target)`, which takes the target battler (Isabela or an ally).Potion(potionId)` in `battleCombatStrifeStatus.js`:
  - **Heal potion** (`POTIONS.heal`, Garnet Restorative, `heal: 0.25`): heals `floor(maxHp * heal)` HP, capped at max HP. The result has `healAmount` and the message `Healed N HP!` (N is the HP actually gained). At full HP it returns `success: false` with `HP is already full!`, and the turn is kept.
  - **Stage potions** (Ruby, Shale, Amber, Cobalt, Quartz): take the potion's stage (`POTIONS[id].stage`, from `map/mapGrist.js`) up by +1, capped at `POTION_STAGE_MAX` (+6), and return `statChanges` `{ [stage]: 1 }` and `statTarget: 'self'` for the stat wave. The rise goes through `changeStats(this.player, { [stage]: 1 })`, so it gets a timed `stageModifiers` record (`addTimedStage`) and reverts after 4 turns, like the other +1 moves; `changeStats` also prints the "rose!" line. A capped stage returns `success: false` and the turn is kept. Heal potions are unchanged.

  The potion is spent by the controller (`GameState.usePotion`) only after `drinkPotion` succeeds.
- **Tyson**: AGGRIEVE is a plain swing of the Ball and Chain (physical, 95 power, damage dealt goes to his Fraymotif charge like everyone's). His menu is AGGRIEVE, ABJURE, ABSTAIN, APOLOGIZE, ABSCOND, ANTHEM. With the Ability Amulet each damaging strife option (AGGRIEVE, ASSAULT, ASSAIL, ANNIHILATE, AMBUSH) hits at 1.3x power (`strifePowerMult`, read in `calculateWeaponDamage`) and costs him 10% of his max HP (`applyAmuletStrife`; it can KO him). Never on fraymotifs. ABSTAIN (priority -1) skips his turn, and because it neither attacks nor changes a stat it winds the ball and chain up (below).
- **AMELIORATE** (Chloe, no amulet needed): clears every negative stat change on her team, each living ally in the battle, herself included (`clearNegativeStages`: a negative timed stage is taken off and the stat raised back by it, so a potion boost under it stays; any stage still below 0 goes to 0). It gives nothing else: no heal, no regeneration. The log names who was restored (`Lowered stats were restored: Chloe, Alexis!`, or `No one on the team has a lowered stat.`).
- **Ability Amulet, Chloe** (`applyAmuletStrife`): each damaging strife option (AGGRIEVE, ASSAULT, ASSAIL, ANNIHILATE, AMBUSH, companion follow-up included in the damage) heals her 25% of the damage it dealt (`results.damage`). The heal shows as a float. Only while the amulet is in her hand (`amuletPowerFor`); never on fraymotifs.
- **Ability Amulet, Austine** (squads, `battleControllerParty.js` `_planSquadAmulet`): at the start of each round every regular enemy plans its move and its target, and the target is locked for the round (`enemy.lockedTarget`). The lock is re-picked only if that ally is down before the enemy acts. The locked target shows as "→ Name" under the enemy (`syncTargetLabel` in `battleUIParty.js`, CSS `.sq-target-label`). Bosses keep their own rules. The 1 vs 1 NEXT / BEST panel is unchanged.
- **ANALYZE** (Isabela, Austine): +2 crit stages for 4 turns (`statusEffects.analyze`, taken back in `handleEndOfTurn`).
- **ALTERNATE**: opens a picker (it no longer cycles). Alexis chooses a weapon from her strife deck, Austine a bolt type (red, blue, green, yellow). `getAlternateChoices()` lists them (`{ id, name, detail, current }`); `executeStrifeOption('alternate', { choice })` makes the switch and uses the turn. A missing or invalid choice, or the weapon already in use, does nothing and keeps the turn. The picker is the UI's job (`game-switch-battle-ui.md`, "ALTERNATE picker").
- **AMBUSH** (Chloe, `strifeAmbush`): priority 1; two hits with her weapon at 1x power each (`calculateWeaponDamage`); then `companionFollowUp` in the same action: the companion's flat 100 damage (`WEAPON_DATABASE.animalCompanion.fixedDamage`), always hits, no fraymotif charge. While `statusEffects.animalCompanionDisabled` is set (Resonant Rise) the companion does not follow, and AMBUSH still hits. AMBUSH charges no fraymotif points.
- **Stat stage timer**: a stat change from a strife action lasts 4 turns counting the turn it was used, and any later change to that stat restarts the 4 turns for the whole timed stage (the timer ticks in `handleEndOfTurn`, which runs after the player's action).

Fraymotif charge: `chargeGain(battler, amount)` doubles charge for the "god tiers" (`GOD_TIERS`: Opal, Victor, Alexis, Tyson). The charge is the bar that unlocks Fraymotifs (see the Fraymotif doc).

## Blocks: ABJURE and AVENGE (`battleCombatBlocks.js`)

Both are priority 3, so they take effect before the enemy's attack, and both only last for the turn they are used in (`handleEndOfTurn` clears `statusEffects.abjure` and `statusEffects.avenge`).

- **ABJURE** (Isabela, Tyson): every attack on the user for the rest of the turn takes 25% less damage (`statusEffects.abjure = { reduction: 0.25 }`, `ABJURE_REDUCTION`), applied by `incomingDamageMultiplier` in the damage formulas. It never stops an attack; Case Closed breaks it. The block is not used up by the first hit, so in a squad battle every enemy's attack that round is blocked. `handleEndOfTurn` takes it down. Status moves are not blocked.
- **AVENGE** (Alexis, no longer a multi-hit attack): up to 50 damage (`AVENGE_BLOCK_MAX`) of the enemy's attack is absorbed in total, across all hits of a multi-hit move ("X's AVENGE absorbed N damage!", `results.blocked`). After the attack landed or was fully absorbed, if her effective speed is higher than the enemy's, she counters once with a 0.5x weapon-power attack (`AVENGE_COUNTER_MULTIPLIER`; "X struck back for N damage!", `results.counter`, weapon on-hit effects apply). A miss, a status move or a slower Alexis gets no counter. With a ball and chain AVENGE always blocks, never counters and winds up (see the wind-up section). The controller plays the counter as its own attack animation and HP change after the enemy's move.
- **Consecutive use** (every block move shares one count, `blockStreak`): the 1st use works, the 2nd consecutive use fails 75% of the time (`BLOCK_SECOND_USE_FAIL_CHANCE`; a roll of 0.75 or more works), the 3rd and later always fail. Using any other action resets the count: a strife option that was really used (not a refused one, not a menu opening), a Fraymotif, a potion, or the player's `executeMove`. A failed block logs "But ABJURE failed!" / "But AVENGE failed!", sets `results.blockFailed`, sets nothing up, and still costs the turn (the priority was already spent).

## The ball and chain's wind-up (`battleCombatWindUp.js`)

Every ballandchainkind weapon has `ability: 'windUp'` (Tyson's `ballAndChain`, the `inferiorBallAndChain` Alexis can steal). A turn the wielder spends neither attacking nor changing stats winds the chain up, and every hit the wielder lands on the next turn deals x3 (`WIND_UP_MULTIPLIER`). With the current move sets those turns are Tyson's ABSTAIN and Alexis's AVENGE (`WIND_UP_OPTION_IDS`); `noteWindUp` in `executeStrifeOption` sets it and logs `X winds up the Ball and Chain: next turn's damage is tripled!`.

- `statusEffects.windUp.phase`: `'winding'` the turn it was wound (no bonus, so AVENGE's own turn is not tripled), `'ready'` the next turn, then gone (`tickWindUp` in `handleEndOfTurn`), used or not. Winding again on the ready turn keeps it ready one more turn; it never stacks past x3.
- `windUpMultiplier(attacker, defender)` is applied at the end of `calculateDamage` and `calculateWeaponDamage`, so strife attacks, Fraymotifs and moves are all tripled; a confused self-hit is not. A tripled strife hit logs `The wound-up chain triples the damage!`.
- AVENGE with a ball and chain is a plain guard: it always blocks its 50 (the consecutive-use rule does not apply and the streak is reset), it does not counter (`statusEffects.avenge.noCounter`), and it winds up.

## Confusion and ANTAGONIZE (`battleCombatConfusion.js`)

ANTAGONIZE (Alexis) makes the enemy confused and gives it +1 ATK (a normal 4 turn stat change). Her old +2 ATK is gone: the +1 she gets comes from Opportunist, because the enemy's stat changed. A target that is already confused keeps its turns ("already confused!") but still gets the ATK.

Confusion is `statusEffects.confusion = { turnsLeft: 3 }` (it shows as a CONFUSION badge with its turns left). `executeMove` calls `rollConfusion` before a confused battler acts. It uses up one confused turn ("X is confused!"), and with 25% chance (`Math.random() < 0.25`) the battler hurts itself instead of acting: typeless, 40 power, physical, its own ATK against its own DEF with stages, no critical hit and no accuracy roll ("X hurt itself in its confusion!"; the result has `selfHit` and `selfDamage`, and the move does not happen). After the third confused turn the status ends ("X snapped out of confusion!"; in `result.confusionAfter`, or in the self-hit lines). The lines before the move are `result.confusionMessages`. The controller skips the attack animation when the enemy hurts itself or flinches, and a self-hit can win the fight.

## Party and squad battles (`battleCombatSquad.js`)

`allies` and `enemies` hold every combatant (`initBattler` builds allies the same way as the player: saved HP and charge, equipped weapon and deck, own stages and statuses). `player` and `enemy` stay the acting or targeted pair; `setActors(ally, enemy)` swaps them and carries the few per-character fields the engine keeps on itself (`blockStreak`, `playerLastMove`, `playerMoveUsageCount`). `startCombat(enemy, player, squad)` takes `{ allyIds, enemies }`; `applyAbilityOnStart` runs for every ally (enemy-wide effects reach every enemy). `livingAllies()`, `livingEnemies()`, `allEnemiesDown()`, `allAlliesDown()`, `handleEndOfTurnSquad()` (below), `persistAllies({ faintedTo1 })`. `resolveTurnOrder` entries may carry `foeId`. See `game-switch-battle-core.md`, "Party and squad battles".

## End of turn (`battleCombatEndTurn.js`)

`handleEndOfTurn(opts)` runs after both actions and returns the log lines. `opts.part` is `'ally'` (only the effects on `this.player`), `'enemy'` (only the enemy's residual damage and stage timers, and the delayed moves) or unset (both: the 1 vs 1 battle). A squad battle calls it once per living ally and once per living enemy (`handleEndOfTurnSquad`).

- Status effects tick down and expire.
- Stage modifiers expire (`decrementStageModifiers`).
- The ball and chain's wind-up moves from winding to ready, or wears off (`tickWindUp`).
- ANALYZE, `animalCompanionDisabled` and `weaponAbilitiesDisabled` tick down and end.
- Blood alchemy (Isabela's ability `endTurnHeal`) heals `maxHp / ENDTURN_HEAL_DIVISOR` (24) each turn.
- Other per-turn ability effects.

The enemy's HP is checked after the end-of-turn effects. If it reaches 0, `BattleController` plays the victory and ends the fight.

## Abilities

`ABILITIES` (`battleCombatData.js`, also `window.ABILITIES`) holds one passive per character:

| Character | Ability | Effect |
|-----------|---------|--------|
| Opal | Teleport | Starts each battle at +1 evasion. |
| Tyson | Doomed | No critical hits against him. |
| Nicholas | Light Destroyer | Doubles damage with a special weapon (the rifle) and halves its accuracy. Weapon strikes only, not Fraymotifs. |
| Alexis | Opportunist | Gains +1 ATK when her own action raises or lowers the enemy's stats (once per action, only if a stage really changed; the enemy's own moves don't count). `opportunistGain` in `battleCombatDamage.js`, called by `changeStats` and by the Fraymotif executor's `applyStatChanges`; `opportunistUsed` is cleared at the start of each player action (`executeStrifeOption`, `executeFraymotif`, `executeMove` for the player); `executeMove` sets `enemyActing` during enemy moves. |
| Isabela | Blood alchemy | Heals 1/24 of max HP at the end of each turn. |
| Chloe | Animal Companion | Her second attack is made by her animal companion. |
| Austine | Tactician (`raiseBonus`) | Every stat raise she gets is 1 stage bigger (+1 becomes +2, +2 becomes +3). Drops she causes or receives are not changed. Applied in `changeStats`. |

Victor has no entry in `ABILITIES` and gets `{ name: 'None', effect: 'none' }` (he no longer inherits Opal's Teleport). Abilities that act at the start of combat run from `applyAbilityOnStart()`.

## Data tables (`battleCombatData.js`)

| Export | What it holds |
|--------|---------------|
| `CHARACTER_STATS` | Base stats per playable character (HP, attack, defence, specials, speed, moves) for `opal`, `alexis`, `tyson`, `chloe`, `isabela`, `nicholas`, `austine` and `victor`. |
| `WEAPON_DATABASE` | Weapons, for example `fist`, `polearm`, `rifle`, `whip`, `ballAndChain` (Tyson; physical 95, `windUp`), `crossbow` (red), `crossbowBlue`, `crossbowGreen`, `crossbowYellow` (Austine's four bolts, all power 80), `dualKnife` (40), `glitchDisc` (Victor, disckind), `rpg` (Alexis, rpgkind), Isabela's axes (`axe`, `chainAxe`, `diamondAxe`, `flameAxe`, `zillyhooAxe`) and the weaker copies Alexis steals (`inferiorPolearm`, `inferiorRifle`, `inferiorCrossbow`, `inferiorDualKnife`, `inferiorBallAndChain`). Each has a power, type, and an optional `ability`, `onHit`, `protectStats`, `juju` and `jujuOnHit` (`onHit` is the JUJU's effect, not the weapon's own ability; set on the Polearm). |
| `DEFAULT_WEAPONS` | The starting weapon for each character and enemy type: Alexis `whip`, Chloe `dualKnife`, Isabela `axe`, Opal `polearm`, Nicholas `rifle`, Tyson `ballAndChain` (ballandchainkind), Austine `crossbow`, Victor `glitchDisc`. |
| `STRIFE_OPTIONS` | The strife menu per character. |
| `STRIFE_CATEGORIES` | Category names and colours (damage red, status yellow, other combat light blue, item dark blue, abscond pink, fraymotif purple). The option art in `images/battleUI/strife_options/` uses the same fills: ANALYZE, ANTAGONIZE, AMELIORATE and ALIGN are yellow (status), AVENGE and AVOID light blue (combat). |
| `ENEMY_TYPE_IDS` | Every enemy type with a move list: the regular kits (`ENEMY_ITEMS`) and the bosses (`BOSS_DEFS`). `enemyMoveList(id)` returns a kit (for a boss, every item it has, each tagged with `bossPhase`). The old `ENEMY_MOVES` table is gone (stage 3). |
| `ABILITIES` and `ABILITY_DESCRIPTIONS` | Passives and their text (`ABILITY_DESCRIPTIONS` is shown in the stats modal). |
| `getCombatantData(characterId)` | Builds a battler object for the playable character or enemy. Used by `BattleOrchestrator.startBattle`. |

Enemy weights and the rules that adjust them are in `battleAI.js` (see the core doc).

## Enemy items (`battleEnemyItems.js`, `battleCombatEnemyItems.js`, `battleEnemyAI.js`)

A regular enemy's turn is using one item from its kit (design: `game-switch-battle-enemies.md`). `enemyKitMoves(id)` turns the kit into the move list the battler carries: each move is the item's `action` (`type`, `power`, `accuracy`, `priority`, `effect`, `riders`, `critBonus`) plus `name`, `itemId`, `kind`, `aiWeight` and `uses`. The engine reads these fields like any move. Effects that only items use are in `battleCombatEnemyItems.js` (`handleItemStatus`, reached from `handleStatusMove`'s default case):

- **Shield** (`statusEffects.shield = { turnsLeft, reduction }`): `shieldMultiplier(defender)` (and ABJURE's `abjureMultiplier`, together in `incomingDamageMultiplier`) is applied at the end of `calculateDamage` and `calculateWeaponDamage`. In a squad, `shieldRedirect(target)` sends a player's targeted action aimed at another enemy onto the Shield holder (`battleControllerParty.js`, `_squadNext`).
- **Aim**: `nextAttackCrit` plus `statusEffects.aim`; `executeMoveCore` skips the accuracy roll for the next damaging move and clears the aim. No enemy item sets it any more (Scope Creep is a self accuracy stage now).
- **Stage changes on the party** (`partyStatChange`, Smoke and Mirrors): `changeStats` takes a `duration` (4 here) and every living party member gets `statusEffects.smoke`.
- **Poison on the party** (`poisonParty`) and **bleed** (a `riders` entry of a damage hit): both are `damagePerTurn` statuses, ticked by `tickDamageOverTime` at the end of the turn with `residualDamage` (fraymotif status). No enemy item uses them any more (Poison Gas and Knife were replaced; the code stays for later use).
- **Riders** (`applyItemRiders`): after a damage hit that landed, each rider rolls its chance. `flinch` sets `flinched` (the target loses its next action; a player's flinched action is skipped by `_commitTurn` / `_squadNext`).
- **Priority** (Letter of the Law): `move.priority` already counts in `getActionPriority`. **Crit stage** (Sword of Damocles): `move.critBonus` is the `bonusStage` of `checkCritical`. **Ignores evasion and breaks blocks** (Case Closed): `move.ignoresEvasion` is passed to `checkAccuracy` as `ignoreEvasion`, and `move.breaksBlock` runs `breakBlocks` (ABJURE, AVENGE and a Shield are taken down) before the hit. **Confuse the party** (Gaslighter, `confuseParty`): `applyConfusion` on every party member. **Multihit** (Tommy Gun): the existing `multihit` effect with min 2, max 4.
- The log: the move line reads `<Enemy> uses <Item>!` (`executeMoveCore`), then every result line (`_logEnemyResult`, item branch).
- `noteItemUse` counts each item on the battler (`itemUses`, `itemTotal`, `lastItem`); the item AI reads those counts and `uses` limits a treat.


## Bosses (`battleBossData.js`, `battleCombatBoss.js`, `battleBossAI.js`, `battleBossCutin.js`, `battleControllerBoss.js`)

A boss is an enemy with `bossPhase` (1-based) set by `initBoss` (from `attachEnemyGroup`, so every enemy the fight starts with and every squad member). Its `moves` are the items of its current phase (`bossMoveList`, `setBossMoves`). Design: `game-switch-battle-enemies.md`.

- **Phase change** (`battleControllerBoss.js`, `_bossGate`): `bossPhasePending()` finds a boss whose HP is at or below its next threshold (`BOSS_THRESHOLDS`, 66% and 33% of max HP). The gate runs at the start of each action (`_nextInTurn`, `_squadNext`) and before the next player turn (`_finishTurn`). It calls `bossAdvance` (phase +1, the amulet reset, the item list swapped), re-picks the boss's pending action (`_repickBossAction`: its 1 vs 1 `turn.enemyMoveIndex` or its queue entries), and plays the cut-in. The flow resumes in `then()` when the cut-in ends.
- **No threshold clamp** (`bossCap(battler, damage, tick)`): every damage site routes through it (the moves, strife, fraymotif, counter, confusion, and the damage-over-time tick). A hit always deals its full damage (after a block, HB's flatBlock). A hit that crosses a line leaves the boss below it, and the phase change runs after the action. A hit across both lines leaves the boss below both: the gate plays phase 2's cut-in, then phase 3's (the gate runs again at the next turn start), and the boss ends in phase 3's loadout. Only the phase 3 floor for ticks and drains (below) keeps HP at 1, and a KO is not stopped by a line.
- **HB block** (`flags.flatBlock`, phase 1): each damaging hit loses its first 50 damage in phase 1 (a flat 25 in phase 2; at least 1 left). The total is kept in `blockedRound` and printed once a round in `bossEndOfRound`: "<Boss> shrugs off N!".
- **CD doubled DEF and SP.DEF** (`flags.doubleDefense`, CD phase 2): `bossDoubleDefense` doubles his DEF and SP.DEF stat values for the phase and restores them when phase 3 starts.
- **Charge** (`move.charge`, HB phase 2): `bossBeginAction` makes the first use a windup (`move.windup` line, `results.charging`), with the target picked then (`charging.target`). The next use fires the same item at that target, retargeted by `bossTargetFor` when it is down. The squad controller calls `bossTargetFor` too, so the target line and the hit agree. The windup turn skips the attack animation (`_enemyPhase`).
- **Dice** (`move.dice`, HB phase 3): two dice; the power is scaled by the roll / 7, and a double six is BOXCARS (x2). The roll line is in the log.
- **Amulet** (`flags.amulet`, CD): `bossAmulet` runs at each action (`bossTurn` counts them). `cycle3` (phase 1): glow on the 2nd turn of every three, charged on the 3rd. `random2` (phase 2): glow on every even turn; the glow fires at once (50%) or is held, and a held charge is forced out on the next (odd) turn. `stuck` (phase 3): always charged. A charged item is supercharged (`bossSupercharge`: a damage item's power x the phase's `superMult` (x2 in every phase), a stat change x2 (2 stages), a lowering rider 2 stages, a bomb's power x mult). A bomb's blast on a charged round is x2 more (`bombCharged`). A treat is never supercharged: the charge stays armed for the next item. `amulet.glow` shows the AMULET badge.
- **Steal** (`riders: [{ type: 'steal', stages }]`, the Crook): applyItemRiders calls `bossSteal`, which takes the target's highest raised stage one step at a time through `changeStats` (the boss gains each one).
- **C-4** (`effect: { type: 'bomb', turns, power, damageType }`): `handleBossStatus` queues it in `delayedMoves` with `bomb: true`. `handleEndOfTurn` (enemy part) runs `detonateBomb` when its turns run out, which is the end of the round after the one it was planted in. `bombPending` drives the AI.
- **Drain** (`flags.drain`, CD phase 3): `bossAfterItem` (after each CD item, in `executeMove`) takes that percent of max HP ("The amulet burns <Boss>!"); ticks and the drain stop at 1 HP (`bossCap` with `tick`).
- **Safe Door** (`effect: { type: 'safeDoor', turns, heal, defense }`, HB phase 1): DEF up through `changeStats` (for `turns`), and `statusEffects.regeneration` ticked for the enemy in `bossEndOfRound` (the player's own tick is in `handleEndOfTurn`).
- **AI** (`battleBossAI.js`, `pickBossMoveIndex`, called from `pickKitMoveIndex`): a charged boss repeats its item; CD picks by phase (charged turns, the Hat's DEF limit, Candy Corn below 45%, C-4 alternation in phase 3) and HB by phase (Safe Door, Candy Hearts, the Antenna and Jaw weights, the Axe and Mace). The normal weights are the items' `aiWeight`. HB's phase 1 bands use the share of phase 1's band (100% to 66%), not of max HP.
- **Cut-in** (`battleBossCutin.js`): flash, dark band, boss name, phase name, the boss's line; about 1.2 s on a virtual clock, 3.5x after a key or click (the VS screen's rule). It uses DOM and CSSOM only. Styles in `css/switch-battle-boss.css`.
- **Badges** (`battleUIBadges.js`, `renderBattlerBadges`): `PHASE n` always on a boss, `AMULET` while the amulet glows, `CHARGING` during a windup, `MARKED` on the Dignitary's mark, `RAZOR` / `SWORD` while Jack's stance is up.
- **Draconian Dignitary** (`battleBossDD.js`, `battleBossDDBrain.js`, squad only): reinforcements (phase 1 every round, phases 2 and 3 every other round, and a refill of every empty slot at the end of the round phase 3 starts in (when any minion is gone)); the Ten-Four Radio summons one minion into a free slot and raises SP.ATK; the Gray Ladies raise ATK and flinch the focus; one focus per coordinated round (phase 2 the weakest member, skipping Isabela after ABJURE and Alexis after AVENGE) takes x1.2 from every enemy, and the minions are assigned to it without overkill (`planRound`, `planMinions`). The item is chosen by survival, then a KO (`koOptions`), then the phase's list (`ddItem`). Phase 3 attacks are x1.5 (`damageBoost`).
- **Jack Noir** (`battleBossJack.js`, one vs one only; the `solo` flag keeps followers out): phase 1 every item has priority 1 and the speed bonus (`bossDamageScale`: the `speedBonus` flag of phase 1, now 1.0, i.e. none; the line is once per fight when it applies). The Switchblade's `lower` rider (`bossLower`) lowers DEF one stage with a 4-turn timer and stops at -3 from it (the merged stage modifier). Phase 2: Occam's Razor and the Double-Edged Sword are priority 4 and set `stance` (`handleBossStatus`). The player's action is read first in 1 vs 1 (`_jackWrap`, battleControllerBoss.js; `resolveStance`): a Razor against a damage action parries (0 damage) and cuts back for 0.45x (`CUT_BACK`) the damage the action would have done (`estimateHit`); a Sword against a non-damage action cuts it off and strikes with power 30 (`SWORD_POWER`). A wrong guess lets the action run, and against a damage action sets `openForCrit` (the next hit is a critical, `checkCritical`; "Jack Noir is wide open!"). The read is `playerHistory` (the kind of each player action, the last three; `actionKind`: fraymotifs and power moves are damage, a strife option is damage only from `DAMAGE_STRIFE`). Phase 3: the Cast Iron Horse Hitcher is `multihit` with n + 1 hits on the n-th phase-3 turn (`p3Turns`), each strike rolling its own accuracy (`perStrikeAccuracy`) and crit (`perStrikeCrit`); the line "strikes N times!" comes before the hits.
- **Scotty Dogs** (`phaseLimit: 1`, `uses: 2`): at most one per phase (`dogPhase`), two in all.
- **Damage scale** (`bossDamageScale`, every boss hit): the boss's speed bonus, the phase's damageBoost (the Dignitary's phase 3 x1.5), and the x1.2 on the focused party member (every enemy's hit), multiplied, before the block.

## Files

| File | What it does |
|------|--------------|
| `battle/battleCombat.js` | `PokemonCombatSystem` core: constructor, `initBattler`, `startCombat`, `getPriority`, `planTurnOrder`, `determineActionOrder`, `applyAbilityOnStart`, `getEffectiveSpeed`, `endCombat`, `getMoves`, `getStrifeOptions`, `healCharacter`. Mixes in the other `battleCombat*.js` modules. |
| `battle/battleTurnOrder.js` | Who acts first: `getActionPriority`, `fraymotifPriority`, `resolveTurnOrder`, `firstToAct`. Pure functions, any number of combatants. |
| `battle/battleCombatBlocks.js` | ABJURE and AVENGE, the consecutive-use rule, the AVENGE absorb and counter (none with a ball and chain). |
| `battle/battleCombatConfusion.js` | Confusion (`applyConfusion`, `rollConfusion`) and ANTAGONIZE. |
| `battle/battleCombatDamage.js` | Stage multipliers, accuracy, critical checks, `calculateDamage`, weapon damage, stat-stage changes and `protectStats`. |
| `battle/battleCombatMoves.js` | `executeMove` and the status and damaging move handlers for player and enemy. |
| `battle/battleCombatStrife.js` | `executeStrifeOption` dispatch, the damage strife actions (AGGRIEVE to AFFLICT) and `applyWeaponOnHit`. |
| `battle/battleCombatStrifeStatus.js` | Strife actions that change stats, status or state (AGGRESS to ANTHEM), including ALCHEMIZE (`strifeAlchemize`) and the potion drink (`drinkPotion`). |
| `battle/battleCombatTurns.js` | `executeFraymotif` (the controller sequences the turn; see the core doc). |
| `battle/battleCombatEndTurn.js` | End-of-turn effects: statuses, stage decay, the wind-up tick, blood alchemy. |
| `battle/battleCombatWindUp.js` | The ball and chain's wind-up: `noteWindUp`, `windUpMultiplier`, `tickWindUp`, `hasWindUpWeapon`. |
| `battle/battleCombatSquad.js` | Party / squad battles: `addSquad`, `setActors`, living and down checks, `handleEndOfTurnSquad`, `persistAllies`. |
| `battle/battleCombatShared.js` | Shared constants (`ENDTURN_HEAL_DIVISOR`, `POTION_STAGE_MAX`, `GOD_TIERS`), `chargeGain`, `createStageModifier`, `decrementStageModifiers`. |
| `battle/battleCombatData.js` | Data tables listed above and `getCombatantData`. |
| `battle/battleAI.js` | Enemy move weights (summarised in the core doc). An item-kit enemy is handed to `battleEnemyAI.js`. |
| `battle/battleEnemyItems.js` | The item kits (`ENEMY_ITEMS`), `hasEnemyKit`, `enemyKitMoves`, `bossMoveList`, `bossAllMoves`. Imports the boss data only. |
| `battle/battleBossDD.js` | The Dignitary's squad tactics (`ddMethods`): reinforcements (`reinforce`, `reinforcementDue`, `fillSlotsIfEmpty`), the focus (`setFocus`), `ladiesBuff`, `radioBuff`, `forcedTargetFor` (the round's plan), `bossSweep`, `bossDualWield`, `bossSpray`. |
| `battle/battleBossDDBrain.js` | The Dignitary's decisions: `ddItem`, `koOptions`, `phaseTwoFocus`, `planMinions`, `planRound`; the scores `FOCUS_WEIGHTS` and `FLINCH_THRESHOLD`. |
| `battle/battleBossJack.js` | Stage 3: Jack Noir (`jackMethods`): `bossDamageScale`, `bossLower`, `actionKind`, `resolveStance`, `noteStanceRead`. |
| `battle/battleBossData.js` | Stage 2: the bosses' items (`BOSS_ITEMS`), phases and flags (`BOSS_DEFS`), `BOSS_THRESHOLDS`, `isBoss`. Pure data. |
| `battle/battleCombatBoss.js` | The boss phase engine (`bossMethods`): `initBoss`, `bossPhasePending`, `bossAdvance`, `bossCap`, `bossBeginAction`, `bossAmulet`, `bossSteal`, `handleBossStatus`, `detonateBomb`, `bossEndOfRound`. |
| `battle/battleBossAI.js` | Stage 2-3: `pickBossMoveIndex` (CD, HB, Dignitary and Jack rules), `cdChargeNext`. |
| `battle/battleBossCutin.js` | Stage 2: `playBossPhaseCutIn` (the phase cut-in). |
| `battle/battleControllerBoss.js` | Stage 2-3: `_bossGate` (the phase change in the flow), `_repickBossAction`, `_bossRoundSetup`, `_flushRoundNotes`, `_jackWrap`. |
| `css/switch-battle-boss.css` | Stage 2-3: the cut-in and the PHASE, AMULET, CHARGING, MARKED and stance chips. |
| `battle/battleEnemyAI.js` | The item choice rules of the regular enemies (`pickKitMoveIndex`), with a weighted fallback. |
| `battle/battleCombatEnemyItems.js` | Enemy item effects: Shield, aim, party stage changes, poison, riders, damage over time, item bookkeeping. |
| `battle/battleCombatFrayMotif.js` | Fraymotif execution engine (see the Fraymotif doc). |
| `battle/battleFraymotifData.js` | Fraymotif definitions (see the Fraymotif doc). |
