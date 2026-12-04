# TODO List

## Section 1: Map Changes
1. Create map assets. Draw them out, replace AI generated versions of these assets
2. ~~Fill in map with puzzles, chests, and encounters~~ DONE: see map/mapData.js (check with `node map/checkMap.mjs`)
3. ~~fill in map with chests~~ DONE: see map/mapData.js (check with `node map/checkMap.mjs`)
4. ~~fill in map with encounters~~ DONE: see map/mapData.js (check with `node map/checkMap.mjs`)
~~5. create a failure ending, it should be the same as victors incomplete ending~~ DONE: a battle defeat now plays the Victor swap ending (battleController.js calls EndingManager.triggerFailureEnding) with a Start again button
6. ~~Fix up the map quests~~ DONE: every quest step is implemented and reachable (checkMap audits quest items and true needs); party plates work via the party system (F/TAB)
7. ~~Implement map quest logic and checks~~ DONE: all checkTypes implemented; boss-entered, bullseye score and unlock-message gaps fixed
~~8. Implement alternative ending check~~ DONE: EndingManager.checkEndingType() returns 'complete' if read/2/1 was visited (progress:visited-series-1, written by reader.js)
9. ~~Fix bug when switching old character becomes a block~~ FIXED: ghost NPC sprite now uses sprites.characters[id] fallback so the starting character renders correctly instead of as a colored block
10. ~~Fix quests to be backward compatiable if you have already completed their prerequists but haven't progressed far enough to meet that prequesite.~~ FIXED
11. Seperate ending with incomplete ending, ending will play an animation .mp4 file, while incomplete ending will display what happens when you swap to victor. The check it will preform to see if you have the ability to do the complete ending is it'll see if you have been on read/2/1 yet. If yes it'll display the complete ending else the static victor swap ending will play. When you arrive to this page you'll be given an option to start the game again.

12. Map plan for the towers redesign lives in `docs/switch-map-plan/` (images + index.html). 1F and 2F are agreed; the tower floors (3F-5F) still need a planning pass before building.

## Section 1b: Quests, items and logic puzzles (decided, not built yet)
~~1. Opal's quest ends after her practice: once she has used all 5 strife moves in battle she is done and has to switch to a new character. Drop the later steps ("return to talk to Austine", "switch to another character") from her chain.~~ DONE: chain is now talk, defeat 1 enemy, use all 5 fraymotifs (the count is fraymotifs, not strife moves); old saves past step 3 are completed on load; completion shows "Talk to another dreamer to switch to them".
2. There's no speech dialogue on the map. The opening has its own short dialogue before the game starts.
~~3. Rename `queen_map` to the **Compass to the Queen**. Getting it is the final step of Austine's quest.~~ DONE: id stays `queen_map`, display name is "Compass to the Queen" (map/mapItems.js); it is already Austine's final step (skia chest).
~~4. Replace `austineMap` with the **Ability Amulet**. Austine auto-solves logic puzzles only after he has it. Before that, he solves them by hand like everyone else.~~ DONE: `ability_amulet` is in the east4 logic-puzzle chest (Austine only); auto-solve button needs it in his inventory.
~~5. Keep the logic-puzzle chests, open to every character. Make the puzzles much harder and more interesting, always solvable, with a turn limit that fails the attempt when it runs out.~~ DONE: 5x5 Lights-Out-style boards (plus, cross, diagonal, block, and a per-switch 'mixed' Chaos Lock), scrambled from the target by random valid moves and solved with a GF(2) solver; turn limit = optimal + 3 shown as "Moves left", failing closes the puzzle and re-rolls on retry; Austine's amulet auto-solve animates the optimal moves.
~~6. The remaining placeholder chest items (`puzzlePiece`, `shieldOfValor`, `heroicSword`, `healingTool`, `opalMap`) become grist. Items quests still need: `necessary_item`, the Compass to the Queen, `zillian_zillium`, `finalWeapon`, `guidebook`, the Ability Amulet.~~ DONE: all five are grist chests (puzzle chest kept for the opalMap one); `checkMap.mjs` now requires exactly one of each quest item and rejects any other non-grist item, and audits that each quest item is reachable.
7. The lost pet is a character on 2F, not an item. Rescuing it, not picking up `lost_pet`, completes Chloe's step.

## Section 2: Dialogue Changes
1. Write up dialogue
2. Draw character assets for images of characters during dialogue with one another
3. Alexis steal weapon special dialogue for isabela
4. ~~moving character potraits into the stat page area~~ DONE: the stats page (E) shows the current character's portrait
5. 

## Section 3: Combat Changes
~~Fix `isabelaUpgrade` wrong questProgress key: `battleCombat.js` read `questProgress.isabelaUpgrade` (always `undefined`) instead of `questProgress['isabela']?.completed` — Isabela's weapon upgrade condition could never activate~~ FIXED
~~Fix single-waypoint patrol crash: `updateAgentPatrol` computed `patrolIndex = patrolPath.length - 2 = -1` for a 1-waypoint path, causing `patrolPath[-1]` (undefined) on the next tick and silently breaking that agent's patrol permanently. One agent in `mapData.js` has `patrolPath: [[120, 80]]`. Fixed by returning early for paths shorter than 2 waypoints~~ FIXED
~~Fix `encounterStarted` never cleared: set to `true` when a chasing agent reaches the player but never reset — after escaping (Tyson reset) the agent would keep chasing but the encounter could never fire again. Now cleared in `BattleController.endCombat` on both victory and escape~~ FIXED
~~Fix fraymotif charge not saved in `PokemonCombatSystem.endCombat`: only `currentHp` was persisted — charge was silently dropped on any combat path that doesn't go through `BattleOrchestrator.endBattle` (e.g. `playerStrifeAction`, `executeFraymotif`). Now saves charge alongside HP~~ FIXED
~~Fix `upgradedPower` mutating shared move object: `executeMove` was writing `move.power = move.upgradedPower` directly onto the `STRIFE_OPTIONS` entry, permanently upgrading the power for all future battles even after the quest check. Fixed by spreading a local copy~~ FIXED
~~Fix strife stat changes never expiring: `changeStats` applied stage changes but never pushed to `stageModifiers`, so `decrementStageModifiers` had nothing to expire — all strife buffs/debuffs (ABUSE, ACCOST, AGGRESS, etc.) were permanent. Now pushes a 4-turn modifier record for each net stage change~~ FIXED
~~Fix `lowAccuracyHighDamage` (Nicholas / Light Destroyer) accuracy penalty never applied: ability doubled special damage but never halved accuracy — `checkAccuracy` ignored it entirely. Now halves `moveAccuracy` before stage multipliers are applied~~ FIXED
~~Fix `customEnemy` path in `initBattler` missing fields: named boss enemies were created without `stageModifiers`, `critStage`, or `weapon` — stage expiry was silently skipped, crit stage defaulted via `|| 0` masking the bug, and weapon-dependent logic had no weapon. Also switched `||` to `??` so a legitimate stat value of `0` is not replaced by base stats~~ FIXED
~~Fix Tactician ability quadrupling enemy debuffs: `changeStats` had two branches both multiplying stat changes for Austine — the `doubleStatChanges` check (×2) and a redundant `Tactician` check (×2 again) stacked to ×4 on enemy debuffs. Removed the redundant second branch~~ FIXED
~~Fix `nextAttackCrit` flag never consumed: set by `lucid_lament` fraymotif (`temporaryAccuracyCrit` effect) but never read — the guaranteed crit never fired. Fixed by checking and clearing `attacker.nextAttackCrit` at the top of `checkCritical`~~ FIXED
~~Fix `decrementStageModifiers` never called: stat stage changes from moves and fraymotifs were permanent — the function was defined but never invoked. Fixed by reworking it to revert expired stages back onto `battler.stages` and calling it for both player and enemy in `handleEndOfTurn`~~ FIXED
~~Fix `flinched` flag never consumed: `defender.flinched` was set by `blinding_bolero` fraymotif but never checked — the enemy always attacked even when flinched. Now `executeMove` checks and clears `attacker.flinched` at the top, skipping the move if true~~ FIXED
~~Fix unimplemented weapon abilities `tripleHit`, `critBoost`, and `sniper`: `tripleHit` weapons now hit 3 times in AGGRIEVE, `critBoost` weapons now raise player crit stage +1 on AGGRIEVE, `sniper` weapons now apply an additional 1.5× multiplier on crits in `calculateWeaponDamage`~~ FIXED
~~Fix `accuracyLowerAndFlinch` double-application in `battleCombatFrayMotif.js`: stat change and flinch were applied once in `executeStatusMove` and again in `applySecondaryEffects`, halving enemy accuracy twice~~ FIXED
~~Fix key casing mismatch: `STRIFE_OPTIONS.derseArchAgent` renamed to `derseArchagent` to match `CHARACTER_STATS`/`DEFAULT_WEAPONS`/audio keys (archagents were silently falling back to derseAgent moves)~~ FIXED
~~Fix `CHARACTER_BASE_HP` mismatches in `mapCharacters.js`: tyson was 311 (correct: 331), isabela was 282 (correct: 295)~~ FIXED
~~Fix `strifeAnnihilate` missing SP.ATK drop: tooltip said `-1 SP.ATK and -1 accuracy` but code only applied `-1 accuracy`~~ FIXED
~~Fix enemies unable to damage the player: enemy `moves` were player STRIFE_OPTIONS with no power/accuracy, so every enemy attack missed or produced NaN. Added `ENEMY_MOVES` (battleCombatData.js) for derseGuard, derseAgent, derseArchagent, dd, cd, hb, ss; `initBattler` uses them and takes the enemy level from CHARACTER_STATS (was always 50). Damage now guards non-numeric power/stats and never returns NaN~~ FIXED
~~Fix useFraymotif ending the turn when the fraymotif failed: a fraymotif without enough charge went straight to the enemy turn. Now it shows the message and reopens the fraymotif menu~~ FIXED
~~Fix enemy attacking twice on a fraymotif turn: `PokemonCombatSystem.executeFraymotif` ran an enemy attack and then the controller ran `executeEnemyTurn`; the first attack was never shown on screen. Now only the controller runs the enemy turn~~ FIXED
~~Fix `useCombatMove` and `useFraymotif` reading `combatSystem.player` with no guard (threw when no fight had started). Same early return as `useStrifeAction`~~ FIXED
~~Fix end-of-turn effects never running in live battles: `handleEndOfTurn` (stat-stage expiry, regeneration, residual damage) was only called from unused code paths, so stat changes from strife and fraymotifs never wore off. `executeEnemyTurn` now runs it once per round before the enemy acts~~ FIXED
~~Fix fraymotif stat effects giving no feedback: a stat fraymotif logged to the internal battle log only, so the player saw no change. Now shows the stat line (ATK +2 etc.) like strife status moves; verified every stat fraymotif changes the stage it names~~ FIXED
1. ~~Re-balance current combat~~ FIXED: weapon, enemy HP/heal and bomb tuning so every character beats guards (100%), agents (89-100%), archagents (~70-99%) and bosses land ~45-75% (headless sim, scratchpad `combat/sim2.mjs`); also fixed Light Destroyer never doubling damage, Chloe's heal never running, no-charge ANTHEM ending the turn
2. ~~Add in more animations for combat~~ FIXED: new `battleUIEffects.js` + `css/switch-battle-fx.css` add floating damage/heal numbers, CRIT and MISS (dodge), hit recoil and shake scaled by damage, stat arrows on the chips, status flash, enemy faint and player defeat, fraymotif flourish in the aspect colour, and a one-shot ANTHEM pulse; all non-blocking and reduced-motion aware
3. ~~Fraymotif bar for within fraymotif UI~~ FIXED: fraymotif menu shows the real charge bar (current/1000) from battleUI.js renderFragmotifMeter
4. Draw sprites to fight one another
5. ~~Add in victory sound, and add in victory text~~ FIXED
6. ~~Fix the text display for battling~~ FIXED: battle log types out at the map dialogue speed (40 chars/sec), wraps to the log width, SPACE or a click finishes the line (battleTextRenderer.js typeTick/finishTyping)
7. Draw additional strife option boxes
8. Alchamy UI for Isabela
9. ~~Fix bug for shinning effect~~ FIXED: shine was measuring .actions bounding rect while mid-animation (fired at 3200ms, slide-in finishes at 3300ms); now fires at 3400ms, uses #combatUI containerRect.left+20 and hardcoded 227px button width
10. ~~Fix sequence for multi attack attacks~~ FIXED: each hit now shows "Hit for X damage!" (white), then summary "MOVENAME hit N times for X damage!" (green), matching Pokemon style; HP bar now stays at pre-attack value on initial message then drops incrementally per hit via updateCombatData snapshot before addLogMessage
11. ~~Add tool tips for each strife option~~ FIXED: hover and keyboard focus show the option tooltip (battleUI.js showTooltipForButton, battleUIInput.js updateButtonFocus); AVENGE and Opal and Isabela ANTHEM text corrected in battleCombatData.js
12. ~~Clean up Fraymotif UI~~ FIXED: menu is a left panel that fits the battle box, locked moves are dimmed with a visible not-enough-charge notice, duplicate dead background method removed
13. ~~AI for enemies~~ FIXED: `battleAI.js` `pickEnemyMoveIndex` picks by weighted random (`aiWeight` per move); damage moves get stronger when the player is under 35% HP, stat moves are skipped once a stat is raised or lowered two stages, heals fire when low (bosses heal earlier), and all enemy turns route through it
14. ~~Give enemies attacks/balance them~~ FIXED: each enemy type has a 3-4 move set (`ENEMY_MOVES`); tuned with item 1's rebalance (see scratchpad sim results)
15. ~~Additional fixes for combat bugs (ex fraymotifs not increasing stats)~~ FIXED: stat fraymotifs were changing stages correctly but never expired and never showed a message; both fixed (see entries above)
16. ~~perminate method to see stat changes, status effects~~ FIXED: stat stage and status badges with turns left sit beside both sides (battleUI.js renderBattlerBadges), visible even when the player HP bar is hidden
17. ~~Fix battle text so that it scrolls like regular text~~ FIXED: same typewriter as item 6; log scrolls to the newest line as it types and battle timers still auto-advance
18. ~~Godtiers obtain fraymotifs x2 faster~~ FIXED: Opal, Victor, Alexis and Tyson (GOD_TIERS in battleCombat.js) gain fraymotif charge at double rate
19. ~~Fraymotif UI broken?~~ FIXED: fraymotif menu no longer overflows the battle box, and an ability can no longer be clicked with no visible result (see item 12)
20. ~~Fraymotif UI names much larger, hover over tooltip will convay  everything.~~ FIXED: names drawn at 1.75x (was 0.6x); cost, type, power and description are in the hover tooltip
21. ~~Fraymotifs broken status effects not working, nor are special abilities from fraymotifs (ex: painsplit, fire vortex, ect)~~ FIXED: defenseDouble/regeneration/residualDamage now processed in handleEndOfTurn; vein_vibrato negativeStats now correctly targets enemy; blinding_bolero accuracyLowerAndFlinch now fires as secondary effect; Isabela endTurnHeal ability key casing fixed
