# Switch battle: Fraymotifs

Fraymotifs are the special attacks. Each playable character has five. Every one costs 1000 charge, which the character builds up in battle through strife actions (`chargeGain`). This doc covers how the charge works, how a Fraymotif runs, and the full list of all 35 as built.

## How it connects

- **Data:** each character's entries live in `battle/fraymotifs/<character>.js` (see Registry below). `battle/battleFraymotifData.js` gathers them: `getFraymotifAbilities(id)` returns a character's list (five per character), and `FRAYMOTIF_BACKGROUNDS` holds the battle background per character. `getFraymotifAbilities(id)` falls back to Opal's list for an unknown id. `getFraymotifBackground(id)` returns the background image path. In the caster's own background, only their own hexagon is coloured. `getFraymotifPartnerHexes(id)` lists the aspects of that character's joint partners, as `[{ aspect, path }]` with paths of the form `fraymotifs/hex/<aspect>.png`. `buildPartnerHexes` (`fraymotifStyle.js`) makes one hidden `.fm-hex.fm-hex-<aspect>` layer per aspect inside the element that shows the background. A partner's hexagon is coloured in only while a joint fraymotif with that partner is hovered or focused. That is pure CSS in `css/switch-fraymotif-hover.css`: `:has()` on `.battle-screen` or `.stats-area-fraymotifs`, matched by the button's `.fm-joint` and its layer's `data-fx`. So hovering Isabela's Crimson Cantata colours the rage hexagon beside her blood one, and a solo fraymotif adds nothing. Neighbouring hexagons overlap at their edges (mind and blood, space and mind, life and light), so the caster's own hexagon is laid last as `.fm-hex-own`, always shown: a partner's hexagon never cuts into the caster's icon (Scarlet Serenade's mind does not clip Isabela's blood). Every background has the same hexagon banner. Each hex file is a full-size (1458 x 998) transparent image that holds only that aspect's coloured hexagon, cut from that aspect's own `fraymotif_<aspect>.webp` and limited to its hexagon. With the same `background-size: cover` and position, it lands exactly on the banner.
- **Charge:** the player's charge lives on the battler (`fraymotifCharge`, capped at 1000). Strife damage and some strife actions add to it through `chargeGain` (`battleCombatShared.js`), which doubles for the god tiers (Opal, Victor, Alexis, Tyson). The charge is saved with the character (`gameState.characters[id].fraymotifCharge`) when a battle ends.
- **Menu:** `battleUIFraymotif.js` shows the Fraymotif selection menu and the background. ANTHEM opens it at any charge. The menu has no shared charge meter: each fraymotif has its own thin (3 px) charge bar under its button (`paintChargeBar` in `fraymotifStyle.js`, `.fraymotif-slot`, `.fraymotif-charge` and `.fraymotif-charge-part` in `css/switch-battle.css`). The bar has one segment per contributor in paying order (`chargeShares`: the caster, then each partner in the strife). Each segment is that character's share of the cost, in their own colour (`chargeColor`: their aspect's `fg`, the colour a joint button's outline uses, or the aspect colour when `fg` is too dark to see, as with doom). So Vein Vibrato at 700 + 300 is 70% blood red, then 30% life green. A fraymotif whose charge is short is refused in the menu (`Not enough charge (<pool>/<cost>)`) without using the turn. The list puts a character's solo fraymotifs first and the joint ones after them (sorted once in `battleFraymotifData.js`, so every index follows the menu order). The tooltip (`getFraymotifTooltipHtml` in `battleUIBadges.js`) shows Who (Solo, With <partner>, Whole party), Does, If and Reward rows; If and Reward are left out when there is no condition. Its `{kind:text}` highlight tokens are coloured in `css/switch-battle.css` (`.fm-tok-*`).
- **Use:** `BattleController.useFraymotif(index)` checks the cast, then `PokemonCombatSystem` runs `FraymotifExecutor.executeFraymotif(id, attacker, defender, allies, picks)` (`battleCombatFrayMotif.js`). The executor pays the cost, then runs the entry's `run(ctx)`. Stat changes from the result show as stat-change lines (`battleCombatTurns.js`).
- **Who can use them:** only the player, through the Fraymotif menu. Enemies choose from their item kits (`battleEnemyItems.js`, `battleBossData.js` for the bosses).

## Execution (`FraymotifExecutor`)

1. `executeFraymotif` (`battleCombatFrayMotif.js`) looks the entry up for the attacker's character. It fails when a joint partner is missing, the pooled charge (`pooledCharge`: the caster's, plus a joint fraymotif's partners') is below `cost`, or `usable(ctx)` returns a reason. The ctx is built before the check, so `usable` sees the picks.
2. The cost comes out of the pool (`spendPooledCharge`: the caster first, then the partners), with a log line for each payer. Fraymotif damage never gives charge.
3. `executeEffect` looks up the runner by id (`getFraymotifRunner`, `battle/fraymotifs/registry.js`) and calls `run(ctx)`. The ctx (`battleFraymotifCtx.js`) carries the helpers: `hit` (damage through the combat formula), `stat` (changeStats: caps at +-6, Tactician's bonus, timers that give back only what changed), `heal`, `selfDamage`, `flinch`, `confuse`, `expectedDamage`, and the round hooks (`onRoundEnd`, `onAllyHit`, `onAllyAttack`, `onKO`, `onTurnStart`; `battleCombatRoundHooks.js`). The result is the ctx summary (damage, hits, hitResults) plus anything `run` returns.
4. The menu, the controller and the combat system all run the same checks before the turn is committed (`fraymotifBlockReason`), so a refused cast returns to the menu and costs nothing.

Targets come from the `targeting` kind (`battleControllerFraymotifTargets.js`): `none`, `enemy`, `ally`, `any`, `ordered3`, `bolts4`, `blast`, `potionThenEnemy`.

## Palettes and the button look

`ASPECT_PALETTES` (`constants.js`) holds the two colours of each aspect's emblem (`public/images/aspects/*.svg`): `bg` is the disc, `fg` the symbol. `getCharacterPalette(id)` returns a character's pair. The fraymotif buttons use them (`battle/fraymotifStyle.js`, `paintFraymotifButton`). `ASPECT_COLORS` is unchanged and still drives the animations.

A button shows its name on the caster's disc colour, with the name in `fg`. It is one `.fm-layer` whose `.fm-aspect-<aspect>` class picks the hover effect (`css/switch-fraymotif-hover.css`). For a solo fraymotif that is the caster's aspect. A joint one stays in the caster's colours but takes the partner's hover effect and outline, both in the partner's `fg` (`--fm-fx`, which the border also reads), so a shared fraymotif shows its partner at a glance. So Tyson's Oblivion Oratorio is Doom green with Opal's stars, and his Crisis Chaconne has Alexis's rage lightning. Rage's effect is lightning: six jagged bolts (`buildLightning`) strike from the top edge down in two volleys, one every 0.6 s. As each volley lands, the box flashes lilac (under the name) and shakes hard with a slight twist, then sits still until the next. Not ready (charge short, or a partner missing) dims the layers to 0.45 opacity. Ready is full opacity, with no gold frame. The same painter is used by the battle menu and the character window's Fraymotifs area (`map/mapStatsFray.js`).

## Joint fraymotifs

An ability may carry `partners: ['alexis']`: the other characters who must be in the same strife and alive (hp > 0) for the caster to use it. It is listed under the caster. The cost comes out of the **pooled charge** of the caster and those partners: the caster's charge first, then each partner's in order. Example: Isabela has 700 and Chloe 300, so together they reach the 1000 for Vein Vibrato; Isabela pays her 700 and Chloe the other 300. With Isabela at 1000 Chloe pays nothing. Only the partners named on the ability lend charge, not every ally.

The thirteen joint fraymotifs (caster, then partner; Bloodborne Ballad takes the whole party):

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
| Isabela | Bloodborne Ballad | Every living ally |

Every pair is on one team (Derse: Isabela, Austine, Chloe, Nicholas; Prospit: Isabela, Opal, Alexis, Tyson), so each can be fought together. A partner comes into the strife as a following party member (`pickBattleAllies`). The other 22 (all of Alexis's, Opal's and Nicholas's, Austine's Intellectual Interval and Cognitive Cadence, Chloe's Lush Legato and Rejuvenating Recitative, Tyson's Dire Dissonance, Final Fugato and Sombre Syncopation) stay solo.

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

## The 35 Fraymotifs

Every Fraymotif costs 1000 charge. Priority is the turn order (higher acts first). Targeting is what the player picks before the cast. Base is what the cast does, Condition is the extra it needs, and Bonus is what it gives when the condition is met. Each line is the entry's own text (`base`, `condition`, `bonus` in the module). Victor has no Fraymotifs.

| Character | Fraymotif | Partners | Priority | Targeting | Base | Condition | Bonus |
|-----------|-----------|----------|----------|-----------|------|-----------|-------|
| Alexis | Fury Fugue | Solo | +0 | None | Every enemy is confused and gets ATK +1 for 4 turns, then takes a 0.5x hit. Alexis gets ATK +2 once, and Opportunist does not also fire. | The hits deal 500+ in total. | Every enemy gets DEF -1 for 4 turns. |
| Alexis | Tempest Tonic | Solo | +3 | None | Alexis gets EVASION +2 for 4 turns. Until round end, each enemy whose attack on her misses takes a 1.5x counter that always hits. | The counters total 500+ by round end. | Alexis gets SPEED +2 for 4 turns. |
| Alexis | Vengeful Vibrato | Solo | +3 | None | This round, every enemy hit on Alexis deals 50 less damage. This does not stack with AVENGE. Each enemy that attacks her takes a 1x counter that always hits. | The counter total crosses 500. | The enemy whose counter crossed 500 immediately takes an extra 2x hit. |
| Alexis | Raucous Ritardando | Solo | +0 | One enemy | A 2x hit on the chosen enemy, then that enemy gets DEF -1 for 4 turns. | That hit dealt 500+ damage. | Every other enemy takes a 1x hit. Then all enemies get ACCURACY -1, ATK -1 and SP.ATK -1 for 4 turns. Opportunist gives Alexis ATK +1 once. |
| Alexis | Discordant Crescendo | Solo | +0 | None | One hit for each weapon in Alexis's strife deck. Each hit goes to a random living enemy and uses that weapon's power and damage type at 1x. | The total damage is 1000 or more. | Alexis gets +1 to every stat for 4 turns. |
| Austine | Intellectual Interval | Solo | +0 | None | Raises every one of the user's stats by 1 for 4 turns. Tactician makes it +2. | Two or more different enemies hit the user this round. | At round end the user heals 50% of max HP. |
| Austine | Cognitive Cadence | Solo | +1 | One enemy | Lowers every one of the target's stats by 1 for 4 turns. | The target's planned move deals the most damage of all enemies this round. | The target flinches and loses its turn. |
| Austine | Cerebral Coda | Isabela | +0 | A potion, then one enemy | Isabela gives the user the chosen potion for free, so no potion is spent. A stat potion raises its stat by 2 for 4 turns, and Tactician makes it +3. A heal potion heals its normal amount. Then the user attacks the chosen enemy with a 1x hit. | Defense, Sp. Defense or heal potion: the user is targeted by more enemy attacks this round than any other ally. Attack, Sp. Attack or Speed potion: the chosen enemy is the one the user could deal the most damage to. | Isabela gets the same potion effect: +2 to that stat for 4 turns, or the heal. |
| Austine | Perceptive Pizzicato | Nicholas | +0 | One enemy | The user fires its loaded bolt at 1x at the target. Then Nicholas fires one shot at 2x rifle power that cannot miss. | The user's bolt would deal at least as much damage to the target as to any other enemy. | Nicholas's shot crits and ignores the target's raised stats. The user and Nicholas each gain their Attack stat as fraymotif charge. |
| Austine | Harmonic Hypothesis | Chloe | +0 | Four bolts, one enemy each | The user fires 4 bolts at once, red, yellow, green and blue, each at its own picked enemy, at 1x using that bolt's damage rules. Chloe does not attack. | Each bolt is optimal if its picked enemy would take the most damage from that bolt colour of all enemies. | The user and Chloe each get +1 for 4 turns for each optimal bolt: red Attack, yellow Defense, green Sp. Attack, blue Sp. Defense. |
| Chloe | Lush Legato | Solo | +0 | One enemy or ally | Take every stat stage (positive and negative) off the chosen enemy or ally. Then every ally gets that same set of stages for 4 turns. | None | None |
| Chloe | Rejuvenating Recitative | Solo | +0 | One ally (caster included) | Chloe pays 20% of her max HP (stops at 1). The chosen ally heals 50% of their max HP. | The heal reaches that ally's full HP. | That ally gets DEF +2 and SP.DEF +2 for 4 turns. |
| Chloe | Vital Variation | Austine | +0 | One enemy | Pool the HP of Chloe, Austine and the enemy. Chloe gets 25% of the pool, Austine 25% and the enemy 50%. Each is capped at its max HP, and the extra is lost. | None | None |
| Chloe | Breathless Beat | Isabela | +0 | One enemy | Deal 250 flat damage to one enemy. | The enemy is under 50% HP after the attack. | The enemy gets SPEED -1, ATK -1 and DEF -1 for 4 turns. |
| Chloe | Resonant Rise | Nicholas | +0 | One enemy | Nicholas fires an extra shot at the target at 2x his weapon power. | It KOs the target. | Chloe and Nicholas each get SPEED +1, ATK +1 and SP.ATK +1 for 4 turns. |
| Isabela | Bloodborne Ballad | Every living ally | +3 | None | Isabela blocks all damage this round, so no ally takes any. Every ally whose action this round was not a fraymotif makes one extra 1x weapon attack on the same enemy, right after its action. An ally that did not attack an enemy attacks Isabela's chosen enemy at the end of the round. | The battle ends this round, every enemy down. | Every ally heals 25% of max HP. |
| Isabela | Crimson Cantata | Alexis | +0 | One enemy | Alexis and Isabela each hit the target at 1.5x their own weapon power. | The target takes more than 500 damage from this fraymotif in total. | Both Alexis and Isabela get ATK +1 and SPEED +1 for 4 turns. |
| Isabela | Vein Vibrato | Chloe | +0 | None | Each ally except Chloe and Isabela gets +1 to each stat Isabela has a stat potion for, for 4 turns. If she has a heal potion, each of them also heals 50% of max HP. One of each potion used is spent. | Chloe and Isabela are both at full HP. | No potion is spent. |
| Isabela | Pulse Pizzicato | Nicholas | +0 | One enemy | Nicholas fires an extra shot at the target at 2x his weapon power. The shot always crits. | The shot KOs the target. | Nicholas gets ACCURACY +2 and Isabela gets ATK +2 for 4 turns. |
| Isabela | Scarlet Serenade | Austine | +0 | None | Austine's HP and stat stages go back to what they were at the start of the previous round. | At least one stat stage changed by the reset. | Every stage the reset restores lasts 8 turns instead of 4. |
| Nicholas | Blinding Bolero | Solo | +2 | None | Every enemy gets ACCURACY -2 for 4 turns. | Nicholas's speed is higher than every enemy's. | Every enemy flinches. |
| Nicholas | Lucid Lament | Solo | +3 | One enemy | A 1x hit that always hits and always crits. | Nicholas has missed at least once this battle. | x2 damage. |
| Nicholas | Radiant Rhapsody | Solo | +0 | None | Every enemy takes a 0.5x hit. Nicholas SP.ATK +2 for 4 turns. | Nicholas is faster than that enemy, checked per enemy. | That enemy takes 1x instead. |
| Nicholas | Solar Sforzando | Solo | +0 | One enemy | Fixed 400 power, always hits. Nicholas must recharge: he loses his next turn. | It KOs the target before the target acted this round. | No recharge. |
| Nicholas | Flare Fugue | Solo | +0 | None | 10 shots at 0.3x. Each goes to a random living enemy and rolls its own accuracy. | All 10 land. | Every enemy that was hit gets ACCURACY -1 for 4 turns. |
| Opal | Celestial Cadenza | Solo | +0 | Three enemies in order | Three hits in the chosen order: 1.5x, then 1x, then 0.5x weapon power. | None | None |
| Opal | Spatial Sonata | Solo | +3 | One enemy | Opal's DEF and Sp. DEF count double for damage taken for 5 turns. The chosen enemy is the anchor. | Another ally attacks the anchor enemy. | The Sonata, with its remaining turns, moves to that ally. |
| Opal | Vortex Valse | Solo | +0 | One enemy | Fixed 100 power special attack. The target gets Vortex for 4 turns: it loses 6% of max HP at each round end. | Opal hits another enemy while the Vortex lasts. | That enemy also gets Vortex for the remaining turns. |
| Opal | Quantum Quasi | Solo | +1 | One enemy | A 1.5x hit using the lower of the target's DEF and Sp. DEF. The target gets ATK -1 and DEF -1 for 4 turns. | It dealt 400+ damage. | The same strike hits a second random enemy, or the same enemy again in a 1v1. |
| Opal | Cosmic Canon | Solo | +0 | One enemy, with splash | Flat 300 damage to the target. Enemies 1 slot away take 100, and enemies 2 slots away take 50. Enemies 3 or more slots away take nothing. | None | None |
| Tyson | Dire Dissonance | Solo | -1 | One enemy | The enemy gets -1 to every stat for 4 turns. | Tyson took damage this round before acting. | For each full 10% of Tyson's max HP he lost this round, the enemy gets a further -1 to every stat for 4 turns. |
| Tyson | Final Fugato | Solo | +0 | One enemy | A special hit with fixed power equal to the HP Tyson has lost, at least 1. | It KOs the target. | Every other living enemy of the same kind is KO'd too. |
| Tyson | Sombre Syncopation | Solo | +0 | None | Tyson pays 33% of his max HP. Every enemy is Doomed for 4 turns and loses 100 HP at each round end. | A Doomed enemy is KO'd. | Every other Doomed enemy has its Doom reset to 4 turns. |
| Tyson | Oblivion Oratorio | Opal | +0 | One enemy | Flat damage equal to Tyson's missing HP plus Opal's missing HP. | It KOs the target. | Tyson and Opal each get ATK +1 and SP.ATK +1 for 4 turns. |
| Tyson | Crisis Chaconne | Alexis | +0 | None | Alexis hits Tyson for 0.5x her weapon power, stopping at 1 HP. The damage Tyson takes is D. Then Alexis hits every enemy for (1 + D/100)x her weapon power. | An enemy is KO'd by it. | Alexis gets SPEED +1 for 4 turns for each enemy KO'd. |

Victor has no Fraymotifs in the data, so `getFraymotifAbilities('victor')` returns Opal's list.

## Files

| File | What it does |
|------|--------------|
| `battle/fraymotifs/<character>.js` | The entries of one character (`FRAYMOTIFS`: data fields, `usable`, `run`). Seven modules, 35 entries. |
| `battle/fraymotifs/registry.js` | `registerFraymotifs`, `getFraymotifRunner(id)`, `fraymotifTextTokens`, `fraymotifPlainText`. |
| `battle/fraymotifs/README.md` | The entry format, the ctx API, the targeting kinds, the round hooks, and the test notes. |
| `battle/battleFraymotifData.js` | `getFraymotifAbilities`, `getFraymotifBackground`, the partner helpers (`pooledCharge`, `spendPooledCharge`, `missingPartners`, `fraymotifCast`, `partnerNames`). Also sets `window.getFraymotifAbilities` and `window.getFraymotifBackground`. |
| `battle/battleCombatFrayMotif.js` | `FraymotifExecutor`: cast checks, payment, the ctx, the runner. |
| `battle/battleFraymotifCtx.js` | `createFraymotifCtx`: the ctx helpers used by `run(ctx)`. |
| `battle/battleCombatRoundHooks.js` | Round bookkeeping and the hook registration (`beginRound`, `fireRoundEnd`, `trackAction`). |
| `battle/battleControllerFraymotifTargets.js` | The target steps for each targeting kind. |
| `battle/battleCombatTurns.js` | `executeFraymotif` on the combat system: checks partners and charge, runs the executor, shows stat lines. |
| `battle/battleCombatShared.js` | `chargeGain` (the god-tier doubling). |
| `battle/battleUIFraymotif.js` | Fraymotif menu (each fraymotif with its own charge bar), background layers, selection handling, `fraymotifReady`. |
| `battle/fraymotifStyle.js` | `paintFraymotifButton`: the aspect-coloured button (one layer; a joint one takes its partner's hover effect). Also used by `map/mapStatsFray.js`. |
| `battle/battleUIBadges.js` | Fraymotif tooltip text (`getFraymotifTooltip`). |
| `battle/battleUIHandlers.js` | Event handling for the battle menus, including the Fraymotif list (uses `getFraymotifAbilities`). |
| `images/battleUI/fraymotifs/` | Background art (seven images, one per character). |

## Registry

Each character's fraymotifs are in `battle/fraymotifs/<character>.js`, which exports `FRAYMOTIFS`, entries with `id`, `name`, `cost`, `partners`, `category`, `priority`, `targeting`, `base`, `condition`, `bonus`, optional `usable(ctx)`, and `run(ctx)`. There is no legacy interpreter. The full API (the ctx helpers, the targeting kinds, the round hooks and an example) is `battle/fraymotifs/README.md`.

Bloodborne Ballad's block is a flag, `statusEffects.bloodborneShield`, set on every living ally at cast. Every enemy hit on a party battler goes through `bloodborneBlock` (`battleCombatBlocks.js`, used by `absorbWithAvenge`, the boss sweep, spray and dual wield, bombs and Jack's stance). A shielded hit does 0 and logs `<name> is shielded by Isabela's blood!`. The flag is removed at round end.
