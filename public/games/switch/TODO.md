# TODO List

## Section 1: Map Changes

1. Create map assets. Draw them out, replace AI generated versions of these assets
2. ~~Fill in map with puzzles, chests, and encounters~~ DONE: see map/mapData.js (check with `node map/checkMap.mjs`)
3. ~~fill in map with chests~~ DONE: see map/mapData.js (check with `node map/checkMap.mjs`)
4. ~~fill in map with encounters~~ DONE: see map/mapData.js (check with `node map/checkMap.mjs`)
   ~~5. create a failure ending, it should be the same as victors incomplete ending~~ DONE: a battle defeat now plays the Victor swap ending (battleController.js calls EndingManager.triggerFailureEnding) with a Start again button
5. ~~Fix up the map quests~~ DONE: every quest step is implemented and reachable (checkMap audits quest items and true needs); party plates work via the party system (ask to join in conversation, TAB)
6. ~~Implement map quest logic and checks~~ DONE: all checkTypes implemented; boss-entered, bullseye score and unlock-message gaps fixed
   ~~8. Implement alternative ending check~~ DONE: EndingManager.checkEndingType() returns 'complete' if read/2/1 was visited (progress:visited-series-1, written by reader.js)
7. ~~Fix bug when switching old character becomes a block~~ FIXED: ghost NPC sprite now uses sprites.characters[id] fallback so the starting character renders correctly instead of as a colored block
8. ~~Fix quests to be backward compatiable if you have already completed their prerequists but haven't progressed far enough to meet that prequesite.~~ FIXED
9. Seperate ending with incomplete ending, ending will play an animation .mp4 file, while incomplete ending will display what happens when you swap to victor. The check it will preform to see if you have the ability to do the complete ending is it'll see if you have been on read/2/1 yet. If yes it'll display the complete ending else the static victor swap ending will play. When you arrive to this page you'll be given an option to start the game again.

10. Map plan for the towers redesign lives in `docs/switch-map-plan/` (images + index.html). 1F and 2F are agreed; the tower floors (3F-5F) still need a planning pass before building.
11. ~~AI movement on the map can get stuck between corners causing soft locks as the player cannot move but the enemy doesn't get to them.~~ FIXED: a chasing guard walks a tile path around corners (`mapAI.js` `chaseStep`), and the encounter starts when it cannot get closer or the chase runs too long, so the frozen player is never left waiting.

## Section 1b: Quests, items and logic puzzles (decided, not built yet)

~~1. Opal's quest ends after her practice: once she has used all 5 strife moves in battle she is done and has to switch to a new character. Drop the later steps ("return to talk to Austine", "switch to another character") from her chain.~~ DONE: chain is now talk, defeat 1 enemy, use all 5 fraymotifs (the count is fraymotifs, not strife moves); old saves past step 3 are completed on load; completion shows "Talk to another dreamer to switch to them". 2. There's no speech dialogue on the map. The opening has its own short dialogue before the game starts.
~~3. Rename `queen_map` to the **Compass to the Queen**. Getting it is the final step of Austine's quest.~~ DONE: id stays `queen_map`, display name is "Compass to the Queen" (map/mapItems.js); it is already Austine's final step (skia chest).
~~4. Replace `austineMap` with the **Ability Amulet**. Austine auto-solves logic puzzles only after he has it. Before that, he solves them by hand like everyone else.~~ DONE: `ability_amulet` is in the east4 logic-puzzle chest (Austine only); auto-solve button needs it in his inventory.
~~5. Keep the logic-puzzle chests, open to every character. Make the puzzles much harder and more interesting, always solvable, with a turn limit that fails the attempt when it runs out.~~ DONE: 5x5 Lights-Out-style boards (plus, cross, diagonal, block, and a per-switch 'mixed' Chaos Lock), scrambled from the target by random valid moves and solved with a GF(2) solver; turn limit = optimal + 3 shown as "Moves left", failing closes the puzzle and re-rolls on retry; Austine's amulet auto-solve animates the optimal moves.
~~6. The remaining placeholder chest items (`puzzlePiece`, `shieldOfValor`, `heroicSword`, `healingTool`, `opalMap`) become grist. Items quests still need: `necessary_item`, the Compass to the Queen, `zillian_zillium`, `finalWeapon`, `guidebook`, the Ability Amulet.~~ DONE: all five are grist chests (puzzle chest kept for the opalMap one); `checkMap.mjs` now requires exactly one of each quest item and rejects any other non-grist item, and audits that each quest item is reachable. 7. The lost pet is a character on 2F, not an item. Rescuing it, not picking up `lost_pet`, completes Chloe's step.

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
20. ~~Fraymotif UI names much larger, hover over tooltip will convay everything.~~ FIXED: names drawn at 1.75x (was 0.6x); cost, type, power and description are in the hover tooltip
21. ~~Fraymotifs broken status effects not working, nor are special abilities from fraymotifs (ex: painsplit, fire vortex, ect)~~ FIXED: defenseDouble/regeneration/residualDamage now processed in handleEndOfTurn; vein_vibrato negativeStats now correctly targets enemy; blinding_bolero accuracyLowerAndFlinch now fires as secondary effect; Isabela endTurnHeal ability key casing fixed

## Section 4: Misc (added 2026-12-06)

1. ~~Check that every attack, for every character (strife options, weapon abilities, fraymotifs, enemy moves), does what its name and tooltip say.~~ DONE: audited all strife options, weapon and character abilities, 35 fraymotifs and enemy moves; mismatches fixed in code or text (see docs/game-switch-battle-combat.md). Still open: priority and speed don't change turn order in live battles (the player always acts first), so every priority/speed effect is inert.
2. ~~Change Alexis's ability: she gets +1 ATK whenever she raises or lowers an enemy's stats.~~ DONE: Opportunist (`attackOnEnemyStatChange`, battleCombatDamage.js `changeStats`), once per action; the enemy's own moves don't count. Replaces Adaptation.
3. ~~The played characters' name tags should always show their own colour, right away (no default colour first).~~ DONE: the player's map tag uses their colour (was white), colours fall back to the theme values before the CSS loads, NPC colours refresh too, and the dialogue plate looks the colour up by id.
4. ~~The Doom page theme gives the player a Sylladex abstraction (fetch modus).~~ DONE: the doom sprite is a sylladex (src/scripts/sylladexSprite.js, stack modus), live from the game on game pages (SWITCH_SYLLADEX). The sprite shows the binary deck now (see docs/sprites-data.md).
5. ~~Add an Options setting to turn the "remove foul language" filter on or off.~~ DONE: Options > Remove foul language (public/js/cleanLanguage.js), applied to comic pages and game dialogue.

## Section 5: Combat and team rework (added 2026-12-06)

1. Speed and priority decide turn order in live battles (the enemy acts first when it is faster).
2. ALTERNATE opens a picker so the player chooses the weapon (Alexis) or bolt (Austine).
3. ANTAGONIZE: the enemy is confused for 3 turns (25% chance each turn to hurt itself) and gets +1 ATK, so Alexis gets +1 ATK from Opportunist.
4. AVENGE: priority 3, blocks up to 50 damage, and counters at 0.5x power if Alexis is faster once she's hit. For every block move (AVENGE, ABJURE), a 2nd consecutive use fails 75% of the time and a 3rd always fails.
5. Strife option tooltips appear after 2 seconds of hover or focus, while a shine sweeps the button left to right.
6. Teams: Prospit (Isabela, Opal, Alexis, Tyson) and Derse (Isabela, Austine, Chloe, Nicholas). "Ask to join you" sits next to "Swap to". The label is always just "Ask to join you"; it is greyed until you have talked to that character, then askable, and they join only once their switch criteria are met (otherwise they refuse). Other teams can't be asked. Removes the F party key and its tooltip.
7. Party battles: following party members who are nearby join encounters, and the player controls all of them (attacks and targets). Up to 4 v 4. Floors 1 and 2 stay 1 v 1, except the guard at the lost pet: 2 guards and 1 agent. Some encounters on higher floors get more enemies. DONE: followers within 6 tiles join (max 4 v 4), you pick each ally's action and target, squads on floors 3+ and the pet wing (docs/game-switch-battle-core.md, 'Party and squad battles'; tests: party-battle suite).
8. ~~Bug: clicking "Stop talking to them" (or any option that ends the conversation) with the mouse left the game stuck: no movement, no menu.~~ DONE: a click now goes through the same path as SPACE (`confirmInteractionMenu` in gameUI.js), which ends the dialogue in the orchestrator and returns to map mode. Test: party suite.
9. ~~Pressure plates and the party: a follower standing on a plate held its gate open, then walked off after you and shut you in (soft lock).~~ DONE: a following party member is no weight (map/mapSignals.js `occupants`); a member told to "Wait here", a character you've left, the player and boulders still are. Opal now sees through closed gate bars, so she can teleport out of (or past) a gated room (`clearLine(..., { throughBars: true })`); Nicholas's shot still stops at bars. The map checker models both. Tests: party suite.
10. ~~Restart game didn't always send you back to the spawn.~~ DONE: frames run between the wipe and the reload wrote the current position back into the save. `GameState.wipeSave()` now locks saving until the reload. Tests: smoke suite.
11. ~~Opal at a spire stair showed "Opal can't climb the spires."~~ DONE: instead a Derse sentry always stands on each spire stair of base2 while Opal is the character (`map/mapSentries.js`). It never spots or chases; it is solid, and SPACE facing it (prompt "SPACE: Fight") starts the normal encounter and fight. When it is beaten a replacement walks in from off the map (speed 3 vs the player's 2) and the stair tile is reserved until it arrives, so she can't slip through. Beating one gives no XP, grist, quest count or `agentsDefeated`. Sentries are never saved and a sentry fight is not resumed on reload. `stairRefusedFor` stays as a silent backstop. Tested by `npm run test:switch -- sentry`.
12. ~~Bug: on a new speaker the name plate and border faded from the last speaker's colour to theirs.~~ DONE: the site stylesheet's 2s colour transition on every element is turned off in `#dialogueBox` and `#interactionMenu` (css/switch-dialogue.css). Dialogue portraits now fill the window's height top to bottom; the box keeps text and plate clear of them (`--sw-clear`). Test: smoke suite.
13. ~~Alchemizer rebuilt as a Sburb crafting screen.~~ DONE: the G window (Isabela) is now the Sburb client from the reference picture: a tab with a back arrow and the tool icon, a toolbar of seven icons (Select, Revise, Deploy, Phernalia Registry: error line "You can't use that right now."; Grist Cache, Punch Designix, Alchemiter work) and three panels per page. Punch Designix: punch an item (kit, owned axes, held potions) onto a blank card (the item is not used up; one blank is; a card for an item you already have is refused). Alchemiter: `[card] && [card] = [result]`; the operator toggles `&&`/`||` (click or Space); a recipe pair with `&&` makes the recipe, anything else previews a Perfectly Generic Object that cannot be made; one card duplicates its item (potions at their cost, a Captchalogue Card for 20 Build, kit and owned axes blocked). Punched cards are never used up. New save fields `alchemy.blankCards` (starts 1) and `alchemy.punched` (starts `['card:blank']`); the old `known` list and grist slot tokens are gone (Diamond is a kit item `kit:diamond`; Zillium is grist, and the Axe of Zillyhoo is Axe && Zillium Santa Statue). Pictures are SVGs in `images/sburb/`; the window uses system sans-serif fonts (`--sburb-font`), not the pixel font. Code: `map/mapAlchemy.js`, `mapAlchemizerUI.js`, `mapAlchemizerRender.js`, `mapAlchemizerPages.js`, `css/switch-alchemy.css`. Test: `alchemy` suite. The window chrome (tab, arrow, toolbar icons and buttons, page background, panels, picture squares and the `&&` `=` glyphs) is now cut from the reference image into `images/sburb/ui/*.png` instead of recreated; `||` and `+` are built from the `=` cut-out.
14. ~~No "talk to" icon over a following teammate.~~ DONE: `npcPrompt` (map/mapInteractions.js) draws nothing when the nearest talkable has `partyMode` `follow`; SPACE still talks to them, waiting members and NPCs keep the icon. Test: `polish` suite.
15. ~~No strife tooltip while a turn's animations play.~~ DONE: `BattleUI.currentPhase` is now an accessor; entering `animating` or `intro` hides the tooltip and cancels the 2 s timer and shine, and `showTooltipForButton` only starts one in the `selecting` phase. Test: `polish` suite.
16. ~~Stat stages decayed one step at a time: +1 then +1 went back to +1 after 3 turns and to 0 a turn later.~~ DONE: Pokemon style, one timer per stat (`addTimedStage` in battle/battleCombatShared.js, used by `changeStats` and the Fraymotif `applyStatChanges`). A new change restarts the 4 turns for the whole timed stage, which then drops straight back; potion stages stay. Test: `turns` suite ("stages: ...").
17. ~~Squad battles looked unlike the game: the stage showed one ally and one enemy and a row of small cards for the rest.~~ DONE: a squad battle is now the 1 vs 1 stage zoomed out, with every ally (lower left) and every enemy (lower right, mirrored, the map guard in front) standing on it at once at 9/16 of the 1 vs 1 sprite size in a staggered two-row formation, each with a compact HP pill, name and stat/status chips in the 1 vs 1 style. The commanded ally has a gold arrow and ring, the targeted enemy a red one; fainted battlers stay on the stage, grey. The card row is gone. The acting pair carries the 1 vs 1 sprite classes, so lunges, projectiles, numbers, stat waves and the Fraymotif animations play from the actor's real place to the target's (`squadLungeVector` in battleAnimations.js). Target step keys: Right/Down/D/S next enemy, Left/Up/A/W previous, a click on an enemy sprite picks it. 1 vs 1 is unchanged. Docs: game-switch-battle-ui.md, game-switch-battle-animations.md. Tests: `party-battle` suite ("stage: ...").
18. ~~Battle HP bars and strife movement didn't match Homestuck.~~ DONE, measured from the strife flashes (pages 2293 and 2300, 25 fps). Every HP gauge is now the HEALTH VIAL: the glass capsule and caption are cut from the flash, the white rod's end marks HP, the gel inside flickers between two pinks, damage slides the rod in 3 frames with no lost segment, and at 0 HP the capsule pops and vanishes (`battle/battleVial.js`, `css/switch-battle-vial.css`). Motion (`css/switch-battle-motion.css`, `battleAnimations.js`): a stepped idle (the imp's twitch for enemies, a near-still hold for the kids), and a melee of wind-up, a 2-frame dash onto the target (1 vs 1 too), a white impact flash, knockback and a hop back. No sylladex card fan (the user's choice). Tests: `polish` suite (`suitesVial.mjs`), `party-battle`.
19. ~~A stat change stopped by the -6 / +6 cap did not restart the stat's 4 turn timer.~~ DONE: `refreshTimedStage` in battle/battleCombatShared.js (used by `changeStats` and the Fraymotif `applyStatChanges`) restarts the timer of a stage in the same direction and logs "won't go any higher / lower!". Test: `turns` suite ("stages: a drop stopped at -6 ...").
20. ~~The HEALTH VIAL's rod shrank instead of sliding; the vials were beside the feet; the stat raise / lower effect was faint zigzags and a glow box.~~ DONE: the rod is always 156 px, fills the capsule at full HP and slides left out through its left wall, the slid-off part sticking out left of the capsule in grey (a second, grey rod clipped to the left of the wall) with the gel shrinking in step (battle/battleVial.js); every vial floats over its battler's head (1 vs 1 at 0.8x placed by `placeSoloPanels`, the strife menu 16 px higher; squad `.sq-hp` first in the slot); the stat effect is battle/battleStatFx.js + css/switch-battle-statfx.css (stepped silhouette flash, chevron band, coloured outline, hop or squash) with a popping label and chip. Tests: `polish` suite (`vial:` and `stat fx:`).
21. ~~Give each strife option a unique animation sequence.~~ DONE: every strife option (all 23 ids since ACTIVATE was removed, ANTHEM excepted) plays its own short strife-flash sequence before its result (damage numbers, the HEALTH VIAL, the stat raise / lower effect), in 1 vs 1 and on the squad stage: AGGRIEVE a dash with speed lines and a slash (Tyson: a bomb arcing to the target's feet), ASSAULT a crouch and heavy charge with a shockwave, ASSAIL a blink and one slash per hit, ANNIHILATE an orb wind-up and beam, ADJUDGE the companion pouncing with claw marks, ACTIVATE a detonator click and every bomb blowing in turn, AGGRESS a flex with rays and flames, ACCOST a lean-in with shout lines, ABUSE armour plates shattering, AVOID cyan afterimages, ALIGN a reticle locking on, ANALYZE scan lines and a weak point, AMELIORATE a rising green column (on every healed ally), ANTAGONIZE swirling stars and anger veins, APOLOGIZE a bow and both sides deflating, ABSTAIN fuse sparks and charge rings, ACCUSE a pointing hand and a magenta aura, AFFLICT a sickly fog and drip, AVENGE a parry "ting" and counter flash (its counter attack a red X cut), ABJURE a wall of blue blocks (failed blocks crack), APPARATE a warp-out, ABSCOND a dash off-screen, ALTERNATE a card flip to the new weapon, ALCHEMIZE drinking the potion. Code: `battle/strifeAnims/` and `css/switch-battle-strife-fx.css`; stepped 40 ms frames, CSSOM only, reduced motion a still frame, `done` always runs once. Docs: game-switch-battle-animations.md ("Strife option animations"). Tests: `polish` suite (`suitesStrifeFx.mjs`) and the `strife` suite.
22. ~~The character stats window (E) showed HP as a plain green "Health Vital" bar.~~ DONE: it now uses the battle HEALTH VIAL (`battle/battleVial.js`, unchanged) at 0.5x with no caption, over the bottom-right corner of the portrait box (`#statsVial` in `#statsPortraitContainer`, set by `MapCharacterStatsUI.updateVial`, styled in css/switch-stats.css), so the slid-off grey rod sticks out left over the portrait. It snaps to the HP on open and slides when re-rendered while open; at 0 HP it is an empty capsule (no pop, not hidden). The "Health Vital" label and `currentHp / maxHp` stay in the info section; the green bar is gone. Docs: game-switch-map-characters.md ("Character stats modal"), game-switch-battle-ui.md ("HEALTH VIAL"). Test: `stats` suite (`tools/switch-test/lib/suitesStats.mjs`).
23. ~~The spire guards should stay until Opal completes her quest, not only while you play as her.~~ DONE: three states (`spireState` in `map/mapSentries.js`). A, Opal's quest not complete: the sentries stand on both base2 spire stairs whoever you play, and nobody goes up (beaten ones are still replaced at once; a stair down from a spire still works for old saves). B, complete but Alexis has not talked to her since: sentries only while you play Opal, and she is left behind as a follower. C, complete and Alexis (played) has talked to Opal since: no sentries, and Opal takes the spire stairs as the player and as a follower. New saved flag `alexisMetOpalAfterQuest` (old saves load as not yet), set by `MapSentries.noteTalk` from the conversation menu ("The spire guards stand down"). Her teleport is now enforced as 1F/2F only, as documented. Her whole quest is doable on 1F/2F (Austine, the stair walkers, sentries for charge); `node map/checkMap.mjs` checks the three stages (`map/checkMapProgress.mjs`). Docs: game-switch-map-towers.md ("Opal's limits", "Progression", "Spire sentries"). Tests: `sentry` suite.
24. ~~Switching to a follower who was too close left you stuck inside the character you left (until you asked them to follow again).~~ DONE: the character you leave now steps to the nearest free tile off the new player, behind you first and never into the only way out (`separateAfterSwitch`, `map/mapOverlap.js`, on the story switch and TAB), and as a safety net the player can always walk out of a character, guard or object they already overlap (`isBlocked` only blocks moves that make an overlap bigger). Docs: game-switch-map-characters.md ("Overlaps after a switch"). Tests: `overlap` suite.
25. Grid movement, party boulder pushing and stats refresh. Movement is tile by tile (`map/mapGridMove.js`): one step per tile at the old speed, turn-on-tap (a tap turns you, a 6-frame hold steps), the most recent key wins (`game.dirOrder`), and steps always finish. Boulders are only pushed by Opal, or by Opal following in the party on the same floor (`canPushBoulders`), and never into an NPC. Opal's teleport lands on the clicked tile. The Character Stats window refreshes when the character changes. Needs the `smoke map party stats` suites run and reviewed: older tests that walk with held keys may need updating. Party abilities: a follower on the current floor lends Opal's push, Alexis's smash, Isabela's gap, Nicholas's shot and Austine's seal read (`hasAbilityOf` in `map/mapParty.js`); the SPACE prompts follow the same rule. Teleport, the Alchemizer and chest restrictions are not lent.
26. Party line: followers no longer pile onto the tile next to the player. Each follower (party members in follow mode, then the pet) walks to its own place in a line behind the player, taken from the trail of tiles the player left (`map/mapLine.js`, 12 tiles; BFS for the rest). Walking back into the first follower swaps places. Stairs place followers on different tiles. SPACE talks to the NPC directly in front of the player first (party members included), so you can pick a member of the line; a following member shows the 'SPACE: Talk' prompt only when you face them. Docs: game-switch-map-towers.md ("The party"), game-switch-map-interactions.md (talking). Tests: `smoke party overlap grid abilities` suites pass (50/50).
27. Running. Hold Ctrl or Shift with a direction to run: the player moves 4 px a frame instead of 2 (still exact tiles), followers run with the player (their 1.5x catch-up stacks on top), and the walk animation runs twice as fast (`map/mapGridMove.js` `moveSpeed`, `map/mapFollow.js`, `map/MapOrchestrator.js`). Shift is the second key because on macOS Ctrl+arrow switches desktops and on Windows Ctrl+W closes the tab. On the map, Ctrl+W/A/S/D and Ctrl+arrow are prevented so the browser does not act on them (`gameInput.js` `isMapMovementShortcut`). Held keys clear on window blur and when the tab is hidden. The controls text (`index.html`, `map/floors/base.js` sign) says "hold Ctrl or Shift to run".
28. ~~Opal's quest should not end when she has done her part: she should be left, and only Alexis talking to her should let her be played again.~~ DONE: Opal's quest has five steps. `opal_3` (her fraymotifs) is "Opal's part" (`gameState.opalPartDone()`, `stepDone`): it still shows the notice, opens the spires for everyone else (state B), unlocks Tyson (`tyson_3` is now a `step_done` check) and stops the guards from spotting her. `opal_4` "Switch to another dreamer" is done when the player story-switches or TAB-switches away from her after her part (`opalLeftAfterPart`, `noteCharacterLeft`, `switched_away`). From then on Opal is locked (`opalWaitsForAlexis`: TAB, the party and the switch menu refuse her; picking "Switch character" with her shows her line "Not right now. I need to talk to Alexis first. Have them come find me." and does not switch, for everyone but Alexis). `opal_5` "Alexis talks to Opal" is done by Alexis's talk (`alexis_met_opal`), which also unlocks her. Old saves: a completed quest with steps left is reopened (`repairQuestProgress`), and `settleOpalLeft` settles `opal_4` on load. Docs: game-switch-map-quests.md, game-switch-map-towers.md ("Opal's limits", "Progression"), game-switch-map-characters.md. Checks: `node map/checkMap.mjs` OK, 0 soft-lock traps. Tests: `smoke party stats endings` pass; `sentry` "Opal as a follower" fails in state B (a base2 guard stands in the corridor the test walks down; not resolved yet). Opal is kept reachable: when her lock starts, if no walker from the player's tile (or from the stairs on her floor, when she is on another floor) can reach her, she goes back to her base1 spawn with the message "Opal heads back to the Dreamer's Ground" (`map/mapOpalLock.js` `ensureOpalReachable`, called from `switchToCharacter`, `swapControlTo` and `init`; docs game-switch-map-towers.md, "Opal's limits"). Tests: `opal-lock` suite (pocket and open hall).
29. ~~No fog of memory: the map showed every tile the same, including places the party had never had in sight.~~ DONE: every tile the party has had in line of sight is remembered (`gameState.seenTiles`, a bitset over the world grid, shared by every character and saved as base64). Tiles never seen are drawn with a 0.22 black overlay after the world and characters, before the labels and HUD (`map/mapSeen.js`, `GameRenderer.render`). Marking uses `clearLine` with `throughBars`, so walls that stop sight are seen; it runs only when the player's tile or floor changes. Debug: `SwitchDebug.seenCount`, `isSeen`, `revealAll`, `resetSeen`. Docs: game-switch-map-renderer.md ("Seen tiles"). Tests: `seen` suite.
30. ~~Pressure plates still used the drawn rune square.~~ DONE: plates are drawn with the approved sprites in `images/map/` (`plate_standard.png` and `_held`, Chloe's large `plate_chloe.png` and `_held`, used when a plate has `only: 'chloe'`). A held plate (pressed by a character or boulder) shows the purple glow. Loaded by `map/mapPlateSprites.js`; the old drawing is the fallback until the images load. Docs: game-switch-map-renderer.md ("Pressure plates"). Tests: `smoke polish party` suites.
31. ~~Isabela's sylladex: PAIR modus.~~ REPLACED: every character, Isabela included, now has the binary + logic gate fetch modus (NOT, AND, OR, NOR, XOR, XNOR, NAND, BUFFER; see docs/game-switch-map-sylladex.md). Isabela's AND deck holds her alchemy tokens (28 slots, 7 x 4); "paired" is now "fetchable". Engine `map/sylladex/binary.js`, page `map/sylladex/ui/binaryPage.js`, proof `node map/sylladex/checkBinaryModus.mjs` (the `modus` suite). Still to do: her found items (the Zillium Santa Statue, the Zillium Sanding Block, The Ace of Zillyhoo) are placed in chests on the map (`node map/checkMap.mjs` checks the floor items).

## Section 6: Playthrough review (2026-12-17)

Approved and being built on 2026-12-17: auto-focus the game in the comic embed; battle intro cut to ~2 s (any key
speeds it up); amulet intel box moved to the right; a new game opens in Settings; floor label line dropped (the
banner shows only the floor's name, only when changing floors); victory panel needs a fresh key press; item hover
tooltips with a `use` line (amulet and Compass filled in); potion menu layout; one battle log line per action,
coloured by who acts; keyboard shortcuts in the stats window; XP shows MAX at level 100; display names for raw ids
(Lost Pet, Derse Agent); favicon (the console 404); dialogueLogic.js split.

Deferred (decided later, not now):
1. Item hover descriptions for every other item (fill in when the items get their pass; the `use` field exists).
2. Quest log direction (where to go next): will come from dialogue and in-game content, not the log.
3. Greyed-out talk options: no reason line; dialogue will hint at them later.
4. What grist is for: explain later.
5. Normal-fight balance by character (mashing AGGRIEVE: Alexis wins an agent in 2 rounds, Chloe/Isabela/Austine can
   lose to one archagent). Rebalance later; it may stay deliberately unbalanced.
6. Per-character battle sprites (same as Section 3 item 4): every party member uses Opal's sprite in battle.

Not decided (raised in the review, no answer yet):
7. End card after a lost battle or a time break is a lone "Start again" button, live about 1 s in; maybe a title line
   ("Defeated" / "Time has broken") and showing the button once the effect settles.
8. Tab with no party members does nothing and says nothing.
9. Enter does not dismiss "Press SPACE to continue..." (it confirms menus elsewhere).
10. Overlaps: map notices such as "Only Isabela can alchemize" sit on name labels; the player's name tag can overlap a
    neighbour's at spawn.
11. Time break: should Nicholas be one of the central characters the cycle rotates through?
12. Amulet hand-over: should a handed-over amulet land in the receiver's hand (where its power works) or in a deck
    slot (they fetch it themselves)? It lands in a slot now.

Rejected: a mute button (the volume slider stays), a low-HP warning or HP display on the map.

## Section 7: Bosses and enemy moves (added 2026-12-17)

**Built 2026-12-17.** Everything below is implemented; the final design and numbers are in `docs/game-switch-battle-enemies.md`. Still open: the phase lines are placeholders (dialogue pass), boss art (all enemies share one placeholder sprite), Jack Noir is very hard 1 v 1 for Nicholas and Austine, balance pass.

Done or being built 2026-12-17: boss names (dd Draconian Dignitary, cd Courtyard Droll, hb Hegemonic Brute,
ss Jack Noir; the regular "Archagent" enemy is now "High Agent" for players, because the Archagent is Jack Noir) and a
Pokemon-style VS screen before every boss battle.

To do (design together first):
1. Enemy move sets that differ from the players' strife options (each enemy type and each boss its own moves).
2. Every boss fight has three phases (HP thresholds about 66% and 33%), each with its own rules and move set.
   Phase changes get a short cut-in (style to decide: VS-screen flash, or a flash and one line).

### Courtyard Droll (CD): the Ability Amulet (agreed 2026-12-17)
Tyson fights him alone or nearly alone: the fight tests the player and Tyson's kit (AGGRIEVE, AGGRESS, ABSTAIN wind-up
x3, APOLOGIZE -1 own ATK / -1 enemy ATK and SP.ATK, ABSCOND, fraymotifs; Tyson has no block move).
- Phase 1, "Playing around" (100-66%): the amulet charges on a fixed rhythm, every 3 turns, always telegraphed the
  turn before ("The amulet begins to glow..."). On the charged turn: a damage move hits about 2.5x; a status move goes
  from normal to drastic, 3 stages instead of 1.
- Phase 2, "The joke's on you" (66-33%): the amulet glows every 2 turns, but whether he uses the charge is random: he
  may release it, or hold it and release it later with no new warning. Cagey, defensive play becomes very hard.
- Phase 3, "Overcharged" (33-0%): the amulet is stuck on: every move is supercharged, and every move he uses drains
  his own HP (visible, about 6-8% of max) to show the cost. The amulet does NOT break.
- Phase 3's self-drain stops at 1 HP: Tyson must land the final blow (agreed).
- After he is defeated he drops the amulet; Tyson picks it up and presents it to Austine, which unlocks Austine.
- Tyson may hold the amulet but cannot use its power: he has to hand it off to Austine. So Tyson picking it up must
  NOT trigger the time break (add him as a holder without power; agreed).
- Still to resolve: the amulet currently sits in the east4 logic-puzzle chest (Austine only): remove or replace it;
  Austine's unlock condition becomes "receive the amulet from Tyson".

### Draconian Dignitary (DD): the commander (agreed concept 2026-12-17, details open)
A party fight (not one-on-one).
- Phase 1, "Lazy": he barely fights himself. He opens with 3 minions and keeps calling more (a replacement whenever a
  slot frees up, plus a new call every couple of turns while the squad cap of 4 allows), and spends his turns buffing
  minions and calling the shots (ordering a focused attack). The player has to prioritise DD.
- Phase 2, "Analytical": he gets serious and gets a new move set. His AI starts prioritising: he marks one party member
  (visible mark), the whole enemy side focuses them, and his own moves get a bonus (damage and accuracy) against the
  marked member, to knock your team members out one by one. When the marked one falls he marks the next.
  Option (undecided): he reads you, and a move you repeat twice in a row gets countered.
- Phase 3, "All out": like CD's phase 3, a new move set that hits everything (spread attacks on the whole party) for as
  much damage as he can. (Rejected: absorbing his own minions for power; it feels arbitrary.)
- Engineering: enemy spread attacks (hit every party member) and mid-battle summons into free squad slots may not
  exist in the squad battle code yet.

### Hegemonic Brute (HB): the brute (agreed 2026-12-17)
No meters or bars: each phase is a move set plus an ability.
- Phase 1, "Tough": he blocks damage and heals very well. Ability: the first ~25 damage of every hit is blocked
  (flat reduction, so many small hits do little), and his move set has strong heals / regeneration. Counter: anything
  that lowers his DEF lowers it twice as much.
- Phase 2, "Enraged": a damage increase he telegraphs: every attack needs a charge turn first (visible), then deals
  huge damage. The charge turns are the player's windows.
- Phase 3, "Berserk": not a glass cannon. His once well thought-out attacks now flail (no charging, poor accuracy,
  maybe random targets) but deal massive damage.
- Open: who fights him (party or one-on-one).

### Jack Noir (SS): the Archagent, final boss (agreed 2026-12-17, phase 2 details open)
A one-on-one fight, like CD.
- Phase 1, "Surprise attack": priority +1 (he always acts first), and every hit he lands lowers your DEF by a stage.
  Suggestion: the DEF drops wear off on the usual timers (or cap at -3), so phase 1 doesn't decide phase 3 alone.
- Phase 2, "The counter": he goes from fast to countering you, like Alexis's AVENGE: his AI reads what moves the
  player uses and plans around them (a counter stance against the kind of move you lean on). Open: the user mentioned
  "his 3 walls" being involved; to clarify.
- Phase 3, "Escalation": a Jack Noir berserk where every turn escalates: phase-3 turn n he attacks n+1 times (turn 1
  twice, turn 2 three times, turn 3 four times...), so he has to be taken out as fast as possible. Tuning: per-hit
  damage set so about 3-4 phase-3 turns is the budget; saving a fraymotif for phase 3 should be the winning play.
- Open: which character fights him.

## Section 8: Art and animation (added 2026-12-20)

Code-drawn pixel art from `tools/character-art/`, written straight over the game's placeholder files (user approved;
the old art is in git). One builder per part, working in parallel.

Done:
- [x] Boss rework stages 6-8: loadouts, HB phases, DD spawns/mark/brain, guard rotation, Isabela/Alexis avoidance,
      round-end arrivals, phase 3 refill, no threshold clamp, no party-size HP (bosses use base HP).

In progress:
- [~] STOPPED 2026-12-20 (user: the code-drawn art looked bad; the original art is restored). Player characters: battle idle, 7 map frames, 9 portraits each. Trolls; god tiers (Opal, Alexis, Tyson,
      Victor) in class/aspect outfits; Derse dream selves (Isabela, Austine, Chloe, Nicholas) in Derse pajamas.
- [~] STOPPED (same reason). Player weapon attack frames, one weapon each (polearm, whip and RPG, ball and chain, axe, dual knives,
      crossbow, rifle, glitch disc). The idle holds the weapon.
- [~] STOPPED (same reason). Enemy sprites (guard, agent, high agent, CD, DD, HB, Jack): black and green Dersite carapacians.
      Battle idle, map sprites in 4 directions x 2 frames (wired into drawGuard), and attack frames per item.
- [ ] Battle frame-animation player: manifest, frame swapping on attack, hit timed to the strike frame, players and
      enemies, squads.
- [ ] Enemy item effects: melee, shot, burst, throw (bombs, TNT, smoke, gas), buffs, statuses. Boss specials:
      amulet glow, supercharge lightning, HB wind-up and strike count, Executioner KO, DD tripod, reinforcement puff.
- [ ] Final test pass (Sonnet): the full suite, screenshots, frame captures.

## Section 9: Balance pass: fraymotifs, weapons, characters, strife options (added 2026-12-20)

**The full sheet to edit is `docs/game-switch-balance-sheet.md`**: every character's stats, every weapon, every strife
option and every fraymotif, plus my recommendations. Edit it and hand it back.

Some fraymotifs, weapons and strife options are too strong right now, and others need fixing. The user sets the
values. Claude builds tools and fixes bugs, and doesn't tune for win rates unless asked.

- [ ] Fraymotifs: review all 35 (docs/game-switch-battle-fraymotifs.md). Mark the ones that are too strong, too weak
      or broken, then fix the broken ones and adjust the numbers the user picks.
- [ ] Weapons: review WEAPON_DATABASE (battle/battleCombatData.js): power, accuracy and the on-hit effects of each
      character's weapons, their inferior copies and the stolen versions.
- [ ] Characters: review CHARACTER_STATS (same file), the base stats per character. Known: Nicholas is the weakest
      1v1 (HP 278, low ATK and DEF, and his rifle halves accuracy); Austine can't charge a damage fraymotif inside one
      fight; Isabela has the lowest SP.DEF.
- [ ] Strife options: review STRIFE_OPTIONS per character (power, effects, cooldowns, priority). List the ones that
      are too good and the ones that need fixing.
- [ ] Bosses: set HP and item numbers after playtesting (docs/game-switch-battle-enemies.md). Bosses use their base
      HP, with no party scaling.
- [ ] Tooling: the simulator runs again (`node tools/switch-test/lib/squadSim.mjs <trials>` from public/games/switch)
      and can produce a stats table to help the review.
