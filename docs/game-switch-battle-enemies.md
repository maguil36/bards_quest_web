# Switch battle: enemies and bosses

Built 2026-12-17. What every enemy does, the numbers it ships with, and where the code is. The numbers are balance
starting points; balance is a later pass (see "Balance" at the end).

## The rule every enemy follows: items, not moves

An enemy's turn is **using one of its items**.
- Most items are weapons. Some are tools: a radio, a magazine, a hat, a scope.
- Bosses also carry a **treat** that heals, with limited uses.
- The log says what was used: "Derse Agent uses Light Interrogation!", or in squad fights "... on Tyson". The Ability Amulet's
  NEXT line names the item.
- Enemy items never reuse the players' strife options.
- Bosses switch item sets by phase: each phase lists the items it can use.

## Regular enemies

Each regular enemy has five items (the Derse Guard two). The numbers are the balance sheet's (`game-switch-balance-sheet.md`).

### Derse Guard: Beat Stick, Riot Act
| Item | What it does |
|---|---|
| **Beat Stick** | Physical hit, power 60, accuracy 95. 30% chance the target **flinches** and loses its next action. |
| **Riot Act** | Priority 3, so it goes up **before the party acts** and catches that same round's attacks (the guards are meat shields). Lasts 2 rounds in a regular fight, 1 round in a boss fight. The guard takes 50% less damage. In squad fights, every single-target hit aimed at one of its allies is **redirected onto the guard** ("Derse Guard's Shield takes the hit!"). Badge: SHIELD. |

AI:
- With allies, the guard raises Riot Act when an ally is below 60% HP, or 30% of the time on its first turn.
- Alone, it raises Riot Act only below 40% HP.
- Never two Riot Acts in a row.
- Otherwise Beat Stick.

### Derse Agent: Piece of Mind, Scope Creep, Light Interrogation, Letter of the Law, Red Tape
| Item | What it does |
|---|---|
| **Piece of Mind** | Ranged special hit, power 60, accuracy 95. No extra effect. |
| **Scope Creep** | The agent's own accuracy +1 stage for 4 turns. |
| **Light Interrogation** | Target accuracy -1 stage for 4 turns. Accuracy 90. |
| **Letter of the Law** | Fast physical hit: priority +1, power 55, accuracy 100. No bleed. |
| **Red Tape** | Target SPEED -1 stage for 4 turns. Accuracy 95. |

AI:
- Opens with Light Interrogation if the target's accuracy isn't lowered yet.
- Letter of the Law when the target is below 35% HP: a finisher that goes first.
- Otherwise Piece of Mind, with a Scope Creep now and then. Red Tape is picked by weight only (aiWeight 0.5).

### Derse High Agent: Chicago Typewriter, Smoke and Mirrors, Sword of Damocles, Gaslighter, Case Closed
Players see "Derse High Agent", because the Archagent is Jack Noir. The internal id stays `derseArchagent`.

| Item | What it does |
|---|---|
| **Chicago Typewriter** | Special, 2-5 hits of power 30, accuracy 90. |
| **Smoke and Mirrors** | Every party member's accuracy -1 stage for 4 turns. |
| **Sword of Damocles** | Physical hit, power 80, accuracy 85, +1 critical stage for the hit. |
| **Gaslighter** | Every party member is **confused** for 4 turns (chance 1.0). No poison. |
| **Case Closed** | Physical hit, power 100, accuracy 95. **Ignores evasion.** If the target is blocking (ABJURE, AVENGE, or a guard's Riot Act), the block is broken and the hit lands in full. |

AI:
- Gaslighter once early, while nobody is confused.
- Case Closed against a target that is blocking (ABJURE or AVENGE).
- Smoke and Mirrors below 50% HP while no smoke is up.
- Sword of Damocles against a healthy target (above 60% HP).
- Otherwise the Chicago Typewriter.

## Bosses

How every boss works:
- **Three phases.** Phase 2 starts at 66% HP, phase 3 at 33%.
- A hit always deals its full damage. If it crosses a line, the phase changes after the action; a hit across both lines plays both cut-ins in order and the boss ends in the later phase.
- A phase change plays a cut-in, about 1.2 s; a key speeds it up. It shows a flash, the boss name, the phase name in
  big type and one line from the boss.
- A large banner at the top centre, under the battle log, shows the phase for the whole fight: "PHASE 2 · ANALYTICAL". It updates after the cut-in. (`renderBossPhaseBanner` in `battle/battleUIBadges.js`, `_syncBossBanner` in `battle/battleControllerBoss.js`.)
- Every boss fight opens with the VS screen.

Weapons follow the bosses' Midnight Crew counterparts:

| Boss | Counterpart |
|---|---|
| Courtyard Droll | Clubs Deuce |
| Draconian Dignitary | Diamonds Droog |
| Hegemonic Brute | Hearts Boxcars |
| Jack Noir | Spades Slick |

Treats marked *(ours)* are our own picks where the comic names none.

**The phase lines are placeholders for you to rewrite.** They live in `battle/battleBossData.js`, `BOSS_DEFS`.

### Courtyard Droll: the Ability Amulet. Tyson alone. (the Battledrobe, stage 6, revised stage 7)
- Only Tyson can fight him. With anyone else, he doesn't notice you and you walk past.
- No followers join. HP 600 (not re-tuned).
- A phase change swaps his whole loadout: five items out at a time. Log: "Courtyard Droll swaps out his loadout!"
  Uses carry across phases (Gummy Bears: 3 in all).

| Item | Effect |
|---|---|
| **Crook of Felony** | Power 95. On hit, resets all of the target's positive stat stages to 0. |
| **Billy club** | Power 60, 30% flinch. |
| **Batty Bat** | Power 75, +1 critical stage. |
| **Fore-Gone Conclusion** | Power 150. Afterwards he spends his next turn cooling off ("Courtyard Droll catches his breath."). |
| **BPC** | Power 10. The target's DEF and SP.DEF -1 for 4 turns. |
| **Umbrella** | "Does a funny little dance": the target's ATK and SP.ATK -1 for 4 turns. |
| **Backup Hat** | DEF and SP.DEF +1. Unlimited: he always has another hat. |
| **Demolition C4** | Power 90, goes off at the end of the next round, cannot miss. |
| **Time Bomb** | Power 120. A countdown of 3 on one target (badge BOMB 3, then 2, 1), then it hits. |
| **Demolition TNT** | Power 90 on every party member, cannot miss. 10% of his max HP as recoil. |
| **Licorice Gummy Bears** | Heals 20%, priority 2, 3 uses. |

Accuracy for the items the brainstorm gives none: Billy club, Batty Bat and BPC 95, Fore-Gone Conclusion 90; Umbrella, Hat, C4,
Time Bomb, TNT and the Gummy Bears cannot miss. These are our picks, to be checked by hand.

**The amulet supercharges his next item** (phases 1 and 2 on the turns it fires; every item in phase 3).
- A damage item hits **x2** (stage 7; it was x2.5, and x1.8 in phase 3). A stat item (Umbrella, BPC, Hat) goes **2 stages**
  instead of 1.
- Badge: AMULET while it is charged. Treats are never supercharged.
- **A bomb that goes off on a charged round does x2**, whenever it was planted (`bombCharged` in `battle/battleCombatBoss.js`).
  In phase 3 every round is charged (the amulet is stuck on).

| Phase | Line (placeholder) | Loadout | What happens |
|---|---|---|---|
| 1, Playing around | "Heh. Let's play!" | Crook, Billy club, Backup Hat, Batty Bat, Umbrella | The amulet charges **every 3rd turn**, telegraphed a turn before. Items are picked **close to uniform** (random and goofy). |
| 2, The joke's on you | "You're not laughing!" | Crook, BPC, Time Bomb, C4, Gummy Bears | The amulet glows **every 2 turns** (fires at once 50%, or holds a turn, forced). **His DEF and SP.DEF stat values are doubled** for the phase. Smart (see AI). |
| 3, Overcharged | "It won't stop glowing!" | Crook, BPC, C4, TNT, Fore-Gone Conclusion | **Every item is supercharged**. Each item he uses costs him **6% of his max HP**, stopping at 1 HP, so **Tyson lands the final blow**. The DEF doubling stops (it is restored). |

AI (`cdItem` in `battle/battleBossAI.js`):
- Phase 1 and 3: every item of the loadout weighs the same.
- Phase 2, Gummy Bears: when HP is under 40%, or when his next hit (a rough estimate at power 60) would take him under 25%.
  Never above 70% (a heal at 70% or more is never chosen).
- Phase 2, bombs: **only on a plant turn**. His turn count is even when he plants (`bossTurn + 1` even), so the detonation falls on
  the odd turn. The amulet fires on that odd turn when the even turn did not fire, so the blast is charged about half the time.
  The 50% roll on the even turn is the amulet's own; the AI cannot see it. Never more than one C4 and one Time Bomb pending.

After the fight:
- He drops the **Ability Amulet** on his tile, once.
- Tyson picks it up. He can carry it but not use it, and it causes no time break.
- Tyson gives it to Austine, and that unlocks Austine.

How Tyson wins:
- Keep a fraymotif for phase 3.
- Expect the Crook to reset anything you raised.

### Draconian Dignitary: the commander. Party fight. (the Brawlsoleum, stage 6, revised stage 7)
Opens with 2 Derse Guards and 1 Derse Agent. He has an innate +1 evasion from phase 2 on (like Opal's innate evasion, a
stage that the stage drops do not take below +1).

| Item | Effect |
|---|---|
| **The Gray Ladies** | Priority 1. He and every minion get ATK +1 (up to +3 each from this). The round is coordinated (see below), and the focus **flinches** if it has not acted yet this round. |
| **Ten-Four Radio** | Summons one minion into a free slot (60% Derse Guard, 30% Derse Agent, 10% Derse High Agent). He and every minion get SP.ATK +1 (up to +3 each). The round is coordinated. |
| **Spare Suit** | Clears every negative stat stage and negative status, heals 10%. Used at 2 or more lowered stages, or with a negative status. |
| **Pistol** | Special, power 60, priority 1, accuracy 95. |
| **Long Shot** | Charge turn first ("takes aim!", badge CHARGING), then special, power 120, cannot miss, +1 critical stage. |
| **Assault and Battery** | Special, power 30, accuracy 95, 2 to 5 hits. |
| **Double Jeopardy** | Special, power 30, accuracy 80. Picks **two different** living party members and hits each 2 to 5 times (one target if only one is left). |
| **Bullet Points** | One use. Charge turn first ("sets up the Mounted Machine Gun!"); then 2 or 3 turns in a row he fires it: each turn 5 to 15 hits of special power 40, accuracy 90 each, each hit at a random living member. Then he moves on. |
| **Ultra-Violence Cuestick** | Power 100, **single target**, ignores the target's defensive stage modifiers (DEF and SP.DEF stages count as 0). |
| **Swedish Fish** | Heals 20%, priority 2, 3 uses. **Phase 2 only.** |

| Phase | Line (placeholder) | Loadout | What happens |
|---|---|---|---|
| 1, Lazy | "Boys. Handle this." | Gray Ladies, Ten-Four Radio, Spare Suit, Cuestick, Pistol | **A new enemy every round.** The Ladies or the Radio (see AI); the Cuestick every fourth turn. |
| 2, Analytical | "Fine. Let's see." | Long Shot, Assault and Battery, Cuestick, Spare Suit, Swedish Fish | **A new enemy every other round.** Every turn he picks the **weakest** party member as the focus (see below). Innate +1 evasion. |
| 3, All out | "No more games." | Machine Gun, Double Jeopardy, Cuestick, Pistol, Spare Suit | **A new enemy every other round. At the phase start, every empty slot is refilled at the round's end (see Reinforcements).** The Machine Gun is the **first turn**; then the rest by weight, never the Cuestick twice running. **No coordination** (each attack is its own choice). **Every attack he makes does x1.5.** Innate +1 evasion. |

**Avoidance** (`avoidsAlly`, `enemyTargetPool` in `battle/battleBossDD.js`): in the Dignitary's fight every enemy avoids Isabela
unless she used ABJURE last round, and Alexis unless she used AVENGE last round. The round after the block she is a valid target and may
be preferred. If they are the only living party members they are targeted normally. The pool is used by the phase 2 focus, the Gray
Ladies and Radio focus, the brain's KO options, the minions' normal target, and the Sniper's lock (`bossTargetFor`).

**Coordinated rounds** (`planRound` in `battle/battleBossDDBrain.js`): phase 2 (the focus), the Gray Ladies and the Radio. One
focus per round is hit by every enemy's damage at **x1.2** (`MARKED_SCALE`). **Only phase 2 marks**: the Ladies and the Radio focus
for their round alone (no MARKED chip, no persistent mark, no "marks X!" line). Phase 3 has no mark and no coordination. The minions are assigned to it in turn, and once its
expected damage covers its HP (no overkill) the next minion goes to the next weakest member.

**The focus**:
- Phase 2: the weakest living member at the start of every turn, and every enemy (him included) targets it. Isabela is skipped if
  she used ABJURE last round, and Alexis if she used AVENGE last round (they are the normal candidates otherwise).
- Gray Ladies: a member he outspeeds that threatens him (expected hit at least 12% of his max HP, `FLINCH_THRESHOLD`) if there is one;
  otherwise the best focus score. The Ladies' focus flinches if it has not acted yet this round (`flinchFocus`).
- Radio: the best focus score.

**Arrivals come in at the round's end.** Reinforcements and Radio summons are queued (`queueArrival`) and arrive in `flushArrivals`, after
every action and end-of-turn effect, so the new enemy is on the field when the player picks targets for the next round.

**Reinforcements** (a fight condition, not an item): phase 1 every round, phases 2 and 3 every other round (rounds 2, 4,
6...), and at the start of phase 3 every empty slot is refilled, at the round's end, if any minion is gone (nothing spawns with no free slot). The new enemy's type is rolled: 60% Derse Guard, 30% Derse Agent,
10% Derse High Agent. It takes a free slot (up to 4 enemies); when all four slots are full it is skipped. Log: "Reinforcements
arrive: a Derse Guard!"

**His item** (`ddItem` in `battle/battleBossDDBrain.js`, plus the Machine Gun's first turn in `battle/battleBossAI.js`):
1. Phase 3 opens with the Machine Gun and keeps firing for its turns.
2. Survival: a Spare Suit at 2 or more lowered stages or a negative status; Swedish Fish under 45% HP.
3. A KO: each damage item against each living member, at the engine's damage at the average roll and the hit chance. A member the
   item KOs is a target; the one that acts first is taken (`koOptions`).
4. Phase 1: a dangerous member he outspeeds gets the Gray Ladies (the flinch); otherwise the Radio if a slot is free, else the
   Ladies. The Cuestick every fourth turn.
5. Phases 2 and 3: Sniper 2 : Assault 2 : Cuestick 1 (phase 2); Dual Wield 2 : Pistol 1 : Cuestick 1, never the Cuestick twice
   running (phase 3).

**Scoring tables** (one table each, editable): `FOCUS_WEIGHTS` in `battle/battleBossDDBrain.js` (the focus score: `lowHp` 10
times the missing HP fraction, `koable` 30, `threat` 40 times the member's threat as a fraction of his max HP, `actsFirst` 2).
`FLINCH_THRESHOLD` 0.12 is the flinch rule's threshold (a rule number, not tuned).

### Hegemonic Brute: the brute. Party fight. (the Wrathtub, stage 6, revised stage 7)
Comes with one Derse Guard. His loadout swaps each phase, five items out at a time. Log: "Hegemonic Brute swaps out his
loadout!"

| Item | Effect |
|---|---|
| **TV Antenna** | Power 90, accuracy 95, priority 1. |
| **Spiked Punch** | Power 60, accuracy 80. The target's DEF -1 for 4 turns. |
| **Axe of Aggression** | Power 100, accuracy 80, +1 critical stage. |
| **Double Cross** | Power 120, accuracy 95. 10% of his max HP as recoil on a hit. |
| **Mace** | Power 80, accuracy 85. The target's SPD -1 for 4 turns. |
| **Get Hammered** | Power 150, accuracy 50. A miss costs him 10% of his max HP. |
| **Mourning Star** | Power 80, accuracy 85. Ignores the target's positive DEF and SP.DEF stages for the hit. |
| **Axe-ecutive Order** | Accuracy 30. A hit KOs the target outright. |
| **Spare Hat** | Resets his DEF and SP.DEF stages to 0. |
| **Wax Lips** | Heals 20%, priority 2, 3 uses. |
| **Red Cheeks** | His ATK +1 and accuracy +1. |

| Phase | Line (placeholder) | Loadout | What happens |
|---|---|---|---|
| 1, Tough | "..." | TV Antenna, Spare Hat, Wax Lips, Mace, Axe of Aggression | **Slower**: his speed is x0.75 for the phase. He **blocks the first 50 damage of every hit**. |
| 2, Enraged | "HNNNG." | TV Antenna, Red Cheeks, Wax Lips, Double Cross, Mourning Star | **Every attack charges a turn first** (badge CHARGING), then hits at **x2.5** damage, with a **flat 25 block** on every hit. |
| 3, Berserk | "RAAAAGH!" | TV Antenna, Spiked Punch, Mourning Star, Get Hammered, Axe-ecutive Order | **No charging.** Escalating strikes: on his n-th turn of the phase he strikes n + 1 times (turn 1: 2, turn 2: 3...). **Every strike of a turn uses the same item**, chosen for that turn. **From his third turn of the phase he spams the Axe-ecutive Order.** |

AI (`hbItem` in `battle/battleBossAI.js`, plain if-statements, no damage math):
- Every phase: **Wax Lips on the fight's first turn** (the opening), and Wax Lips whenever HP is under 45% (uses left).
- Phase 1: Spare Hat when his DEF or SP.DEF stage is lowered. A member under 30% HP: the TV Antenna if it acts before him, else
  his strongest item (Axe of Aggression). Otherwise TV Antenna 2 : Mace 1 : Axe of Aggression 1.
- Phase 2: Red Cheeks once per phase. A member under 30%: the TV Antenna if it acts first, else the Double Cross. Otherwise
  TV Antenna 2 : Double Cross 1 : Mourning Star 1.
- Phase 3: the Axe-ecutive Order from the third turn of the phase; before that the turn's item by weight (TV Antenna 2, Spiked
  Club 1, Mourning Star 1, Get Hammered 1, no Axe).

## Guards defend the boss (stage 6, rotation stage 8)
In a boss fight **exactly one Derse Guard raises its Riot Act (Shield) each round**, with no randomness and no "when exposed" condition
(`assignGuardDuty` in `battle/battleBossDD.js`; `guardTakesShield` in `battle/battleEnemyAI.js`). The duty passes to the next living
guard in slot order every round, so two guards alternate A, B, A, B. With one guard it alternates Riot Act and Beat Stick (Riot Act on odd
rounds). A guard that is flinched keeps the duty for the next round. If the duty guard dies, the next living guard takes it the same
round. A Shield lasts its round only (turnsLeft 1 in a boss fight), so shields never stack. While a Shield is up, every single-target
hit aimed at the boss is redirected onto that guard (`shieldRedirect`).

### Jack Noir: the Archagent, final boss. One-on-one.
- Whoever faces him fights alone. No followers join.
- HP 750.

| Item | What it does |
|---|---|
| **Bait and Switchblade** | A fast stab, power 40. Each hit lowers your DEF 1 stage (4 turns), at most -3 from him. |
| **Rapier Wit** | A cutting special, power 30. SP.DEF -1. |
| **Licorice Scotty Dogs** *(treat, from his backup hat)* | Heals 15%. 2 uses, at most one per phase. |
| **Occam's Razor** | Counter stance against attacks (phase 2). |
| **Double-Edged Sword** | Counter stance against everything else (phase 2). |
| **Cast Iron Horse Hitcher** | His weapon of choice, the Ace of Spades. The escalating strikes of phase 3, power 32 a strike. |

**Phase 1, Surprise attack.** Line (placeholder): "Didn't see me, did you."
- Switchblade and Wit.
- **Priority +1: he always acts first.**
- One Scotty Dog below 70%.

**Phase 2, The counter.** Line (placeholder): "I know what you're gonna do."
- The 3 Walls, his gang, see what you're doing. He reads your **last 3 actions** and predicts whether you lean on
  attacks or on other moves.
- He follows his read 70% of the time. Badge: RAZOR or SWORD.
- **Razor**, against an attack: he parries it and cuts back for 0.45x the damage it would have done.
- **Sword**, against anything else: your move is cut off and he strikes (power 30).
- **A wrong guess leaves him wide open**: your attack is a guaranteed critical hit.
- Vary your moves.
- One Scotty Dog below 45%.

**Phase 3, Escalation.** Line (placeholder): "Enough."
- The Horse Hitcher. He still acts first.
- Every turn escalates: on his n-th phase-3 turn he strikes **n + 1 times** (2, then 3, then 4...).
- You have about 4 turns from full HP, so take him out fast.
- Saving a fraymotif for phase 3 is the winning play.

## Encounters

| Boss | Where | Fight |
|---|---|---|
| Courtyard Droll | west floor (`west5`) | Tyson only, alone. Drops the Ability Amulet once |
| Hegemonic Brute | west floor | party, with one Derse Guard |
| Draconian Dignitary | east floor | party, opens with 3 minions |
| Jack Noir | east floor | alone, whoever faces him |

A boss's HP is its base stat in `battleCombatData.js` (Hegemonic Brute 1150, Draconian Dignitary 1100, Courtyard Droll 600). Minions use the squad scale.

Map and story changes that came with this:
- The Courtyard Droll's Derse Agent was removed.
- Jack's guard was removed.
- The west5 vault chest that held the Necessary Item is now Tyson-only grist (700 Build).
- The east4 logic-puzzle chest that held the amulet is now grist (1200 Build); the puzzle is kept.
- The Ability Amulet's holders are Austine, Chloe and Tyson.

## Not built (decided against or still open)
- DD absorbing his own minions for power: rejected.
- The Bull Penis Cane (Clubs Deuce's other club): left out.
- All enemies still share one placeholder sprite (`images/battleUI/battle_sprites/*_idle_0.png`, one file per id).

## Balance

Not re-measured after stage 6. The loadouts and effects follow the brainstorm doc; the numbers that the doc gives (powers,
accuracies, recoil, heals, uses) are used as written. The HP values (CD 600, DD and HB party scales) are unchanged, and the
user will set the values by testing. The win-rate tables from earlier stages were for the old loadouts and are removed.

Open:
- The Gray Ladies and the Radio buffs (+1 each, +3 cap), the focus scores (`FOCUS_WEIGHTS`), the flinch threshold (`FLINCH_THRESHOLD`), the x1.2 focus and the x1.5 phase 3 attacks are our picks.
- The Assault and Battery's accuracy (95) and the Machine Gun's count (5 to 15 per turn) are our picks.

## Code map

| File | What is there |
|------|---------------|
| `battle/battleEnemyItems.js` | `ENEMY_ITEMS` (the three regular kits), `enemyKitMoves`, `bossMoveList(id, phase)`, `bossAllMoves`. |
| `battle/battleEnemyAI.js` | `pickKitMoveIndex`: the regular enemies' rules; the Gray Ladies round (physical items); `guardRule` and `guardTakesShield` (boss-fight rotation). Bosses go to `pickBossMoveIndex`. |
| `battle/battleCombatEnemyItems.js` | Item effects: Shield (Riot Act; one round in a boss fight; redirect only of hits on the boss), riders (flinch, reset positive stages, DEF drop), confuseParty (Gaslighter), ignoresEvasion and breaksBlock (Case Closed), smoke (Smoke and Mirrors), poison and damage-over-time ticks (no enemy uses poison any more). |
| `battle/battleBossData.js` | `BOSS_ITEMS`, `BOSS_DEFS` (phases with their loadouts, lines, flags: amulet, drain, flatBlock, doubleDefense, speedMult, charge, chargeMult, escalate, lazy, mark), `BOSS_THRESHOLDS`, `BOSS_PARTY_HP` / `bossPartyScale`. |
| `battle/battleBossAI.js` | `pickBossMoveIndex`: the per-phase rules of all four bosses; `pickStrikeItem` (HB phase 3 strikes). |
| `battle/battleCombatBoss.js` | Phase engine (no threshold clamp, phase change, loadout swap), HB block, CD doubled DEF, charge turns (HB x2.5 on the charged hit), CD amulet and burn, Time Bomb, C-4, Fore-Gone Conclusion cool-off, Safe Door, `bossEscalate` (HB phase 3 strikes) and Jack's escalating strikes. |
| `battle/battleBossDD.js` | The Dignitary's squad tactics (`ddMethods`): reinforcements (`reinforce`, `reinforcementDue`, `fillSlotsIfEmpty`), the focus (`setFocus`), `ladiesBuff`, `radioBuff` (summons), `forcedTargetFor` (the round's plan), `bossSweep`, `bossDualWield`, `bossSpray`. |
| `battle/battleBossDDBrain.js` | The Dignitary's decisions: `ddItem`, `koOptions`, `phaseTwoFocus`, `planMinions`, `planRound`; `FOCUS_WEIGHTS`, `FLINCH_THRESHOLD`. |
| `battle/battleBossJack.js` | Jack: stance read and resolution (`CUT_BACK`, `SWORD_POWER`), capped DEF drop. |
| `battle/battleBossCutin.js`, `css/switch-battle-boss.css` | The phase cut-in, the phase banner (`.boss-phase-banner`), and the AMULET / CHARGING / MARKED / BOMB / RAZOR / SWORD chips. |
| `battle/battleVsScreen.js`, `css/switch-battle-vs.css` | The boss VS screen. |
| `battle/battleControllerBoss.js` | Phase gate between actions, round setup (last round's actions, reinforcements, the Dignitary's move, `planRound`), Jack's stance wrap. |
| `battle/battleCombatData.js` | Enemy stats (`cd` HP 600, `ss` HP 750), `ENEMY_DISPLAY_NAMES`, `ENEMY_TYPE_IDS`. |
| `map/floors/west.js`, `map/floors/east.js` | Boss guards: `solo`, `onlyFor`, `drops`, squads (a boss takes no `leaderHp`). |
| `map/mapCharacters.js` | `dropGuardItem`, `renameRetiredItems` (save migration). Near 1000 lines: split it before adding more. |
| `map/mapAI.js`, `map/mapOverlap.js` | A guard with `onlyFor` ignores everyone else. |
| `orchestration/GameOrchestrator.js` | No followers for solo guards, the drop line. Bosses start at their base HP (`squadFightData`). |
| `debug/debugBattle.js`, `debug/debugAI.js` | `SwitchDebug.battle({..., phase})`; the enemy-moves and ai test scenarios. |

Tests: `npm run test:switch -- enemy-moves ai` covers every item of every enemy and the AI rules.
