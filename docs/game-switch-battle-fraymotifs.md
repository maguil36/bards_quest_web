# Switch battle: Fraymotifs

Fraymotifs are the special attacks. Each playable character has five. Every one costs 1000 charge, which the character builds up in battle through strife actions (`chargeGain`). This doc covers how the charge works, how a Fraymotif runs, the effect types, and the full list of all 35.

## How it connects

- **Data:** `battle/battleFraymotifData.js` defines `FRAYMOTIF_ABILITIES` (five per character, each with `id`, `name`, `description`, `category`, `cost`, `power`, `effect`) and `FRAYMOTIF_BACKGROUNDS` (the battle background per character). `getFraymotifAbilities(id)` returns a character's list and falls back to Opal's list for an unknown id. `getFraymotifBackground(id)` returns the background image path. In the caster's own background, only their own hexagon is coloured. `getFraymotifPartnerHexes(id)` lists the aspects of that character's joint partners, as `[{ aspect, path }]` with paths of the form `fraymotifs/hex/<aspect>.png`. `buildPartnerHexes` (`fraymotifStyle.js`) makes one hidden `.fm-hex.fm-hex-<aspect>` layer per aspect inside the element that shows the background. A partner's hexagon is coloured in only while a joint fraymotif with that partner is hovered or focused. That is pure CSS in `css/switch-fraymotif-hover.css`: `:has()` on `.battle-screen` or `.stats-area-fraymotifs`, matched by the button's `.fm-joint` and its layer's `data-fx`. So hovering Isabela's Crimson Cantata colours the rage hexagon beside her blood one, and a solo fraymotif adds nothing. Neighbouring hexagons overlap at their edges (mind and blood, space and mind, life and light), so the caster's own hexagon is laid last as `.fm-hex-own`, always shown: a partner's hexagon never cuts into the caster's icon (Scarlet Serenade's mind no longer clips Isabela's blood). Every background has the same hexagon banner. Each hex file is a full-size (1458 x 998) transparent image that holds only that aspect's coloured hexagon, cut from that aspect's own `fraymotif_<aspect>.png` and limited to its hexagon. With the same `background-size: cover` and position, it lands exactly on the banner.
- **Charge:** the player's charge lives on the battler (`fraymotifCharge`, capped at 1000). Strife damage and some strife actions add to it through `chargeGain` (`battleCombatShared.js`), which doubles for the god tiers (Opal, Victor, Alexis, Tyson). The charge is saved with the character (`gameState.characters[id].fraymotifCharge`) when a battle ends.
- **Menu:** `battleUIFraymotif.js` shows the Fraymotif selection menu and the background. ANTHEM opens it at any charge. The menu has no shared charge meter: each fraymotif has its own thin (3 px) charge bar under its button (`paintChargeBar` in `fraymotifStyle.js`, `.fraymotif-slot`, `.fraymotif-charge` and `.fraymotif-charge-part` in `css/switch-battle.css`). The bar has one segment per contributor in paying order (`chargeShares`: the caster, then each partner in the strife). Each segment is that character's share of the cost, in their own colour (`chargeColor`: their aspect's `fg`, the colour a joint button's outline uses, or the aspect colour when `fg` is too dark to see, as with doom). So Vein Vibrato at 700 + 300 is 70% blood red, then 30% life green. A fraymotif whose charge is short is refused in the menu (`Not enough charge (<pool>/<cost>)`) without using the turn. The list puts a character's solo fraymotifs first and the joint ones after them (sorted once in `battleFraymotifData.js`, so every index follows the menu order). The tooltips (`getFraymotifTooltip`, `describeFraymotifPower` in `battleUIBadges.js`) describe each one.
- **Use:** `BattleController.useFraymotif(index)` checks the charge, then `PokemonCombatSystem` runs `FraymotifExecutor.executeFraymotif(id, attacker, defender)` (`battleCombatFrayMotif.js`). The executor subtracts the cost, logs the use, and dispatches on the category and effect type. Stat changes from the result show as stat-change lines (`battleCombatTurns.js`).
- **Who can use them:** only the player, through the Fraymotif menu. Enemies choose from their item kits (`battleEnemyItems.js`, `battleBossData.js` for the bosses).

## Execution (`FraymotifExecutor`)

1. Look up the Fraymotif by id for the attacker's character. Fail if it is missing or the pooled charge (`pooledCharge`: the caster's, plus a joint fraymotif's partners') is below `cost`. (The joint-partner check runs before this, in `executeFraymotif` on the combat system; see "Joint fraymotifs" below.)
2. Take `cost` from the pool (`spendPooledCharge`: the caster first, then the partners) and add a log line, plus one per partner who paid.
3. Dispatch on `category`: `physical` and `special` go to `executeDamageMove`; `status` goes to `executeStatusMove`. Anything else does nothing.
   A `fixed` power is a power fed into the damage formula (attack/defence, stages, random factor), not a flat damage number, so the descriptions say "Fixed N power". Fraymotif accuracy checks ignore Light Destroyer; `alwaysHits` (a flag on Resonant Rise, the whole effect of Solar Sforzando) skips them.
4. The damage path works out power (`calculatePower`, from the weapon, a fixed value, or HP-based scaling), the number of hits (`calculateHits`, fixed, or HP-based), the damage with stage modifiers (`calculateDamageWithModifiers`), and then `applySecondaryEffects` and `applyStatChanges`.

Effect types (`effect.type` values found in the data): `multiHit`, `damageScaling`, `fixed`, `weapon`, `physical`, `special`, `statBoost`, `statLower`, `dualStatChange`, `complexStatChange`, `statSwap`, `defenseDouble`, `heal`, `hpEqualize`, `regeneration`, `residualDamage`, `accuracyLowerAndFlinch`, `temporaryAccuracyCrit`, `animalCompanion`, `status`.

Each Fraymotif sets its own power in its `power` field, for example `{ type: 'weapon', multiplier: 0.8 }` (a multiple of the weapon's power) or a fixed value in its description.

## Palettes and the button look

`ASPECT_PALETTES` (`constants.js`) holds the two colours of each aspect's emblem (`public/images/aspects/*.svg`): `bg` is the disc, `fg` the symbol. `getCharacterPalette(id)` returns a character's pair. The fraymotif buttons use them (`battle/fraymotifStyle.js`, `paintFraymotifButton`). `ASPECT_COLORS` is unchanged and still drives the animations.

A button shows its name on the caster's disc colour, with the name in `fg`. It is one `.fm-layer` whose `.fm-aspect-<aspect>` class picks the hover effect (`css/switch-fraymotif-hover.css`). For a solo fraymotif that is the caster's aspect. A joint one stays in the caster's colours but takes the partner's hover effect and outline, both in the partner's `fg` (`--fm-fx`, which the border also reads), so a shared fraymotif shows its partner at a glance. So Tyson's Oblivion Oratorio is Doom green with Opal's stars, and his Crisis Chaconne has Alexis's rage lightning. Rage's effect is lightning: six jagged bolts (`buildLightning`) strike from the top edge down in two volleys, one every 0.6 s. As each volley lands, the box flashes lilac (under the name) and shakes hard with a slight twist, then sits still until the next. Not ready (charge short, or a partner missing) dims the layers to 0.45 opacity. Ready is full opacity, with no gold frame. The same painter is used by the battle menu and the character window's Fraymotifs area (`map/mapStatsFray.js`).

## Joint fraymotifs

An ability may carry `partners: ['alexis']`: the other characters who must be in the same strife and alive (hp > 0) for the caster to use it. It is listed under the caster. The cost comes out of the **pooled charge** of the caster and those partners: the caster's charge first, then each partner's in order. Example: Isabela has 700 and Chloe 300, so together they reach the 1000 for Vein Vibrato; Isabela pays her 700 and Chloe the other 300. With Isabela at 1000 Chloe pays nothing. Only the partners named on the ability lend charge, not every ally.

The twelve joint fraymotifs (caster, then partner):

| Caster | Fraymotif | Partner |
|---|---|---|
| Isabela | Vein Vibrato | Chloe |
| Isabela | Pulse Pizzicato | Nicholas |
| Isabela | Crimson Cantata | Alexis |
| Isabela | Scarlet Serenade | Austine |
| Austine | Cerebral Coda | Isabela |
| Austine | Perceptive Pizzicato | Nicholas |
| Austine | Harmonic Hypothesis | Chloe |
| Chloe | Vital Variation | Austine |
| Chloe | Breathless Beat | Isabela |
| Chloe | Resonant Rise | Nicholas |
| Tyson | Oblivion Oratorio | Opal |
| Tyson | Crisis Chaconne | Alexis |

Every pair is on one team (Derse: Isabela, Austine, Chloe, Nicholas; Prospit: Isabela, Opal, Alexis, Tyson), so each can be fought together. A partner comes into the strife as a following party member (`pickBattleAllies`). The other fraymotifs (Isabela's Bloodborne Ballad, Austine's Intellectual Interval and Cognitive Cadence, Chloe's Lush Legato and Rejuvenating Recitative, Tyson's Dire Dissonance, Final Fugato and Sombre Syncopation, and all of Opal's, Alexis's and Nicholas's) stay solo.

The helpers in `battleFraymotifData.js`:

- `fraymotifCast(ability, casterId)`: `[casterId, ...partners]`, deduped. The button painter takes its colours from the first and its hover effect from the second.
- `missingPartners(ability, allies)`: the partner ids not among `allies` (battlers with `.id` and `.hp`) with hp > 0. Empty when the fraymotif is usable.
- `pooledCharge(ability, casterCharge, allies)`: the caster's charge plus each living partner's in `allies`. Just the caster's for a solo fraymotif.
- `spendPooledCharge(ability, caster, allies)`: takes the cost from the caster, then the partners, and returns `[{ id, paid }]`. The executor logs `<Partner> added <n> charge!` for each partner who paid.
- `partnerNames(ids)`: "Alexis", "Alexis and Tyson", "A, B and C".

A joint fraymotif is ready only when `missingPartners` is empty and the pooled charge >= `cost`. The partner check comes first everywhere, so a missing partner is the reason given even when the caster's own charge is short. Where that is checked:

- ANTHEM (`strifeBlockReason('anthem')`, `strifeAnthem`): always opens the menu, at any charge. The checks below are per fraymotif.
- Menu (`battleUIHandlers.js`, click on a button): a missing partner sets `fraymotifNotice` to `Needs <names> in the strife!`, a short pool to `Not enough charge (<pool>/<cost>)`. Nothing is selected.
- Ready look and tooltip (`battleUIFraymotif.js` `fraymotifReady`, `battleUIBadges.js` `getFraymotifTooltip`): the tooltip has a `With <names>: needs them in the strife, pools their charge` line and, with the partners present, `Charge: 700 + Chloe 300 = 1000`. It says `Needs <names> in the strife` or `Need <n> more charge` instead of "Ready to use".
- Controller (`battleController.js` `useFraymotif`): checked before the turn is committed, so a missing partner or a short pool returns to the menu and does not cost the turn.
- Combat system (`battleCombatTurns.js` `executeFraymotif`): the same checks, returning `success: false`; it passes `this.allies` to the executor, which spends the pool.
- Allies: `BattleUI` reads `gameState.combatSystem.allies` (`strifeAllies()`); the controller and combat system read `this.allies` (solo: the player; squad: every ally). Each ally's charge is saved when the battle ends (`persistAllies`, `BattleOrchestrator.endBattle`), so a partner's spent charge stays spent.
- Character window (`map/mapStatsFray.js`): out of battle the current character and the party stand in for "in the strife". A joint fraymotif shows ready when its partners are with you and the saved charges add up; the description says whether they are with you now and the pooled total.
- Animation: a joint fraymotif uses its id's own animation, or the generic fallback (`fraymotifAnims/index.js`).

Crescendo's lock (`_crescendoLockIndex`) waives the charge only. The partner check still applies to a locked cast.

## The 35 Fraymotifs

Every Fraymotif costs 1000 charge. Power is "weapon" unless shown as fixed.

| Character | Fraymotif | Category | What it does |
|-----------|-----------|----------|--------------|
| Alexis | Fury Fugue | physical | Multi-hit (2 to 5 hits, more when low on HP, +1 with a double-hit weapon), 0.8x weapon power. |
| Alexis | Tempest Tonic | physical | High-priority attack, 1.25x weapon power, +2 priority (acts before a faster enemy). |
| Alexis | Vengeful Vibrato | status | +2 Attack and Sp. Attack for 4 turns. |
| Alexis | Raucous Ritardando | status | Lowers enemy Defense, Sp. Defense and Speed by 1 stage for 4 turns. |
| Alexis | Discordant Crescendo | physical | Escalating attack over 3 turns (1x, 2x, 4x weapon power). After the first cast `statusEffects.crescendoLocked` is set and `attacker.crescendoTurn` counts the stage; `BattleController` turns whatever Alexis picks on the next two turns (strife, move, potion or Fraymotif) into a free cast of it (`_crescendoLockIndex`), then the lock ends. Only the first cast costs charge. |
| Tyson | Oblivion Oratorio | special | Damage is 1.25x his missing HP (at least 1), ignoring defence. |
| Tyson | Dire Dissonance | status | Lowers enemy Defense and Sp. Defense by 2 stages for 4 turns. |
| Tyson | Final Fugato | special | Fixed 200 power, lowers enemy Defense by 1 stage for 4 turns. |
| Tyson | Sombre Syncopation | status | Lowers enemy Attack and Sp. Attack by 2 stages for 4 turns. |
| Tyson | Crisis Chaconne | physical | Multi-hit (2 plus 1 per enemy debuff), 0.8x weapon power per hit. |
| Chloe | Vital Variation | status | Averages the HP of Chloe and the enemy. |
| Chloe | Lush Legato | status | Lowers enemy Attack and Sp. Attack by 1, raises her Defense and Sp. Defense by 1. |
| Chloe | Rejuvenating Recitative | special | Fixed 100 power, heals her for 50% of damage dealt. |
| Chloe | Breathless Beat | special | Fixed 200 power, scaled by the share of HP she has lost (10% minimum, so full damage near death). |
| Chloe | Resonant Rise | physical | Animal companion attack, 3x the companion's 200 power (`WEAPON_DATABASE.animalCompanion`), always hits, ADJUDGE disabled for 4 turns (`animalCompanionDisabled`). |
| Isabela | Crimson Cantata | special | Fixed 150 power, doubles stat stages for the damage calculation. |
| Isabela | Vein Vibrato | status | Does both (there is no choice menu): lowers enemy Defense and Sp. Defense by 2 and raises her Attack and Sp. Attack by 2 and Speed by 1. |
| Isabela | Pulse Pizzicato | physical | Three hits, 1.2x weapon power, then her weapon's abilities are disabled for 3 turns (`weaponAbilitiesDisabled`, read through `getWeapon`). |
| Isabela | Scarlet Serenade | status | Heals her for 50% of max HP (always the user). |
| Isabela | Bloodborne Ballad | status | Regenerates 12.5% HP per turn for 5 turns; stat drops are blocked while it lasts (`changeStats`). |
| Opal | Celestial Cadenza | special | Fixed 130 power, raises her Sp. Attack and Sp. Defense by 1 for 4 turns. |
| Opal | Spatial Sonata | status | Doubles Defense and Sp. Defense for damage calculations for 5 turns. |
| Opal | Vortex Valse | special | Fixed 90 power, 6.25% residual damage per turn for 5 turns. |
| Opal | Quantum Quasi | physical | 1.5x weapon power, lowers enemy Attack and Defense by 1 for 4 turns. |
| Opal | Cosmic Canon | physical | Fixed 250 power, lowers enemy Speed by 1 for 4 turns. |
| Nicholas | Blinding Bolero | special | Fixed 30 power, lowers enemy Accuracy by 3 for 4 turns and makes it flinch (it loses its next move; `flinched`). Its +3 priority makes it act before the enemy, so the flinch costs the enemy this turn's move (see the combat doc, Turn order). |
| Nicholas | Lucid Lament | special | 1x weapon power, raises her Accuracy by 2 and guarantees a critical hit. |
| Nicholas | Radiant Rhapsody | special | 1x weapon power, raises her Sp. Attack by 3 stages for 4 turns. |
| Nicholas | Solar Sforzando | special | Fixed 300 power, always hits. |
| Nicholas | Flare Fugue | special | Ten hits at 0.25x weapon power each, each hit with its own accuracy check. |
| Austine | Cerebral Coda | special | 1.5x weapon power, uses her Sp. Defense in place of Sp. Attack (against the target's Sp. Defense). Like Perceptive Pizzicato it skips stat stages and the random factor and has a built-in x1.5 and +2 on damage. |
| Austine | Perceptive Pizzicato | physical | Three hits, 0.75x weapon power, uses Defense in place of Attack. |
| Austine | Intellectual Interval | status | Raises all five battle stats by 1 for 4 turns. |
| Austine | Cognitive Cadence | status | Swaps Defense and Sp. Defense between user and enemy. |
| Austine | Harmonic Hypothesis | status | Swaps Attack and Sp. Attack between user and enemy. |

Stat changes made by Fraymotifs go through `applyStatChanges`: they record only the stages that really changed, so the expiry gives back exactly that, and a change to the enemy triggers Alexis's Opportunist (once per action).

Victor has no Fraymotifs in the data, so `getFraymotifAbilities('victor')` returns Opal's list.

## Files

| File | What it does |
|------|--------------|
| `battle/battleFraymotifData.js` | `FRAYMOTIF_ABILITIES` (35 entries), `FRAYMOTIF_BACKGROUNDS`, `getFraymotifAbilities`, `getFraymotifBackground`. Also sets `window.getFraymotifAbilities` and `window.getFraymotifBackground`. |
| `battle/battleCombatFrayMotif.js` | `FraymotifExecutor` and `createFraymotifExecutor`: charge check and cost, dispatch by category and effect, power, hits, secondary effects, stat changes. |
| `battle/battleCombatTurns.js` | `executeFraymotif` on the combat system: checks charge and joint partners, runs the executor, shows stat lines. |
| `battle/battleCombatShared.js` | `chargeGain` (the god-tier doubling). |
| `battle/battleUIFraymotif.js` | Fraymotif menu (each fraymotif with its own charge bar), background layers, selection handling, `fraymotifReady`. |
| `battle/fraymotifStyle.js` | `paintFraymotifButton`: the aspect-coloured button (one layer; a joint one takes its partner's hover effect). Also used by `map/mapStatsFray.js`. |
| `battle/battleUIBadges.js` | Fraymotif tooltip text (`getFraymotifTooltip`, `describeFraymotifPower`). |
| `battle/battleUIHandlers.js` | Event handling for the battle menus, including the Fraymotif list (uses `getFraymotifAbilities`). |
| `images/battleUI/fraymotifs/` | Background art (seven images, one per character). |
