# Switch battle: enemies and bosses

Built 2026-12-17. What every enemy does, the numbers it ships with, and where the code is. The numbers are balance
starting points; balance is a later pass (see "Balance" at the end).

## The rule every enemy follows: items, not moves

An enemy's turn is **using one of its items**.
- Most items are weapons. Some are tools: a radio, a magazine, a hat, a scope.
- Bosses also carry a **treat** that heals, with limited uses.
- The log says what was used: "Derse Agent uses Flashlight!", or in squad fights "... on Tyson". The Ability Amulet's
  NEXT line names the item.
- Enemy items never reuse the players' strife options.
- Bosses switch item sets by phase: each phase lists the items it can use.

## Regular enemies

### Derse Guard: Baton, Shield
| Item | What it does |
|---|---|
| **Baton** | Physical hit, power 90, accuracy 95. 30% chance the target **flinches** and loses its next action. |
| **Shield** | Priority 3, so it goes up **before the party acts** and catches that same round's attacks (the guards are meat shields). Lasts 2 rounds in a regular fight, 1 round in a boss fight. The guard takes 40% less damage. In squad fights, every single-target hit aimed at one of its allies is **redirected onto the guard** ("Derse Guard's Shield takes the hit!"). Badge: SHIELD. |

AI:
- With allies, the guard raises the Shield when an ally is below 60% HP, or 30% of the time on its first turn.
- Alone, it shields only below 40% HP.
- Never two Shields in a row.
- Otherwise Baton.

### Derse Agent: Pistol, Scope, Flashlight, Knife
| Item | What it does |
|---|---|
| **Pistol** | Ranged special hit, power 85, accuracy 95. |
| **Scope** | Takes aim: his next shot cannot miss and is a critical hit. |
| **Flashlight** | Shines it in your eyes: target accuracy -1 stage for 4 turns. |
| **Knife** | Fast stab: priority +1, power 55. 30% chance to cause **bleeding** (6% max HP a turn for 3 turns). |

AI:
- Opens with the Flashlight if the target's accuracy isn't lowered yet.
- A Scope is always followed by the Pistol.
- Knife when the target is below 35% HP: a finisher that goes first.
- Otherwise Pistol, with a Scope now and then.

### Derse High Agent: Tommy Gun, Smoke Grenade, Bastard Sword, Poison Gas
Players see "Derse High Agent", because the Archagent is Jack Noir. The internal id stays `derseArchagent`.

| Item | What it does |
|---|---|
| **Tommy Gun** | Special, 2-4 hits of power 40. |
| **Smoke Grenade** | Smoke for 3 turns: every party member's accuracy -1 stage. |
| **Bastard Sword** | Heavy physical hit, power 140, accuracy 85, raised critical chance. |
| **Poison Gas** | Poisons every party member: 6% max HP a turn for 4 turns. |

AI:
- Poison Gas once, within its first 3 turns, while nobody is poisoned.
- Smoke Grenade below 50% HP if no smoke is up.
- Bastard Sword against a healthy target (above 60% HP).
- Otherwise the Tommy Gun.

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

### Courtyard Droll: the Ability Amulet. Tyson alone. (the Battledrobe, stage 6)
- Only Tyson can fight him. With anyone else, he doesn't notice you and you walk past.
- No followers join. HP 600 (unchanged in stage 6; not re-tuned).
- A phase change swaps his whole loadout: five items out at a time. Log: "Courtyard Droll swaps out his loadout!"
  Uses carry across phases (Gummy Bears: 3 in all).

| Item | Effect |
|---|---|
| **Crook of Felony** | Power 95. On hit, resets all of the target's positive stat stages to 0. |
| **Billy club** | Power 60, 30% flinch. |
| **Baseball Bat** | Power 75, +1 critical stage. |
| **Golf Club** | Power 150. Afterwards he spends his next turn cooling off ("Courtyard Droll catches his breath."). |
| **BPC** | Power 10. The target's DEF and SP.DEF -1 for 4 turns. |
| **Umbrella** | "Does a funny little dance": the target's ATK and SP.ATK -1 for 4 turns. |
| **Backup Hat** | DEF and SP.DEF +1 (supercharged: +3 each). Unlimited: he always has another hat. |
| **Demolition C4** | Power 90, goes off at the end of the next round, cannot miss. |
| **Time Bomb** | Power 120. A countdown of 3 on one target (badge BOMB 3, then 2, 1), then it hits. |
| **Demolition TNT** | Power 90 on every party member, cannot miss. 10% of his max HP as recoil. |
| **Licorice Gummy Bears** | Heals 20%, priority 2, 3 uses. |

Accuracy for the items the brainstorm gives none: Billy club, Baseball Bat and BPC 95, Golf Club 90; Umbrella, Hat, C4,
Time Bomb, TNT and the Gummy Bears cannot miss. These are our picks, to be checked by hand.

**The amulet supercharges his next item** (phases 1 and 2 on the turns it fires; every item in phase 3).
- A damage item hits x2.5 (x1.8 in phase 3). A stat item (Umbrella, BPC, Hat) goes 3 stages instead of 1.
- Badge: AMULET while it is charged. Treats are never supercharged.

| Phase | Line (placeholder) | Loadout | What happens |
|---|---|---|---|
| 1, Playing around | "Heh. Let's play!" | Crook, Billy club, Backup Hat, Baseball Bat, Umbrella | The amulet charges **every 3rd turn**, telegraphed a turn before. |
| 2, The joke's on you | "You're not laughing!" | Crook, BPC, Time Bomb, C4, Gummy Bears | The amulet glows **every 2 turns** (fires at once 50%, or holds a turn, forced). Never more than one C4 and one Time Bomb pending. Gummy Bears below 45%. |
| 3, Overcharged | "It won't stop glowing!" | Crook, BPC, C4, TNT, Golf Club | **Every item is supercharged** (x1.8), and each one burns him for **7% of his max HP**, stopping at 1 HP, so **Tyson lands the final blow**. The Golf Club and TNT are weighted up. |

AI: Crook goes first when Tyson has a raised stage. Umbrella and BPC only while the target is not already lowered. The Hat
while his DEF is below +2. Gummy Bears below 45%.

After the fight:
- He drops the **Ability Amulet** on his tile, once.
- Tyson picks it up. He can carry it but not use it, and it causes no time break.
- Tyson gives it to Austine, and that unlocks Austine.

How Tyson wins:
- Keep a fraymotif for phase 3.
- Expect the Crook to reset anything you raised.

### Draconian Dignitary: the commander. Party fight. (the Brawlsoleum, stage 6)
Opens with 2 Derse Guards and 1 Derse Agent. He has an innate +1 evasion from phase 2 on (like Opal's innate evasion, a
stage that the stage drops do not take below +1).

| Item | Effect |
|---|---|
| **The Gray Ladies** | He and every minion get ATK +1 (up to +3 each from this). This round every minion uses its physical damage item, if it has one. |
| **Ten-Four Radio** | No longer summons. He and every minion get SP.ATK +1 (up to +3 each). This round the minions coordinate: every single-target damage item hits the same member (the called target, the weakest). |
| **Spare Suit** | Clears every negative stat stage and negative status, heals 10%. Used at 2 or more lowered stages, or with a negative status. |
| **Pistol** | Special, power 60, priority 1. |
| **Sniper Rifle** | Charge turn first ("takes aim!", badge CHARGING), then power 120, cannot miss, +1 critical stage. |
| **Assault Rifle** | 2 to 5 hits of power 30. |
| **Full-Auto Mounted Machine Gun** | One use. Charge turn first ("sets up the Mounted Machine Gun!"); then 2 or 3 turns in a row he fires it: each turn 5 to 15 hits of power 50, 80% accuracy each, each hit at a random living member. Then he moves on. |
| **Ultra-Violence Cuestick** | Power 70 on every party member, cannot miss. |
| **Swedish Fish** | Heals 20%, priority 2, 3 uses. |

| Phase | Line (placeholder) | Loadout | What happens |
|---|---|---|---|
| 1, Lazy | "Boys. Handle this." | Gray Ladies, Ten-Four Radio, Spare Suit, Cuestick, Swedish Fish | **A new enemy every round.** He mostly reads the Ladies and the Radio. The Cuestick every fourth turn, or when no minion is left. |
| 2, Analytical | "Fine. Let's see." | Sniper Rifle, Pistol, Cuestick, Spare Suit, Swedish Fish | **A new enemy every other round.** He **marks** the member most likely to fall (MARKED). His own shot goes at the mark, and every enemy's hit on the mark does x1.2. Innate +1 evasion. |
| 3, All out | "No more games." | Machine Gun, Assault Rifle, Cuestick, Pistol, Spare Suit | **A new enemy every other round.** The Machine Gun starts the phase, then the rest by weight, never the Cuestick twice running. **Every weapon of power 60 or less does x1.5** (Pistol, Assault Rifle per hit, Machine Gun per hit). **Every action has +1 priority.** Innate +1 evasion. |

**Reinforcements** (a fight condition, not an item): phase 1 every round, phases 2 and 3 every other round (rounds 2, 4,
6...). The new enemy's type is rolled: 60% Derse Guard, 30% Derse Agent, 10% Derse High Agent. It takes a free slot (up to
4 enemies); when all four slots are full it is skipped. Log: "Reinforcements arrive: a Derse Guard!"

**The mark** (phase 2): at the start of each round every living party member is scored and the highest is marked. The
score (`MARK_WEIGHTS` in `battle/battleBossDD.js`, one weight per term, editable):
- `lowHp` 10: x (1 - HP fraction), so the lower the HP, the higher the score.
- `lowDefense` 1: per stage DEF and SP.DEF are below 0 (both added).
- `threat` 1: per stage ATK and SP.ATK are above 0 (both added).
- `blocking` -8: the member's action this round is ABJURE, APPARATE or AVENGE. The party's actions are chosen before the enemies
  act, so this is known, not guessed.

A charged-Fraymotif term was left out: the engine has no per-member Fraymotif charge bar to read.

### Hegemonic Brute: the brute. Party fight. (the Wrathtub, stage 6)
Comes with one Derse Guard. His loadout swaps each phase, five items out at a time. Log: "Hegemonic Brute swaps out his
loadout!"

| Item | Effect |
|---|---|
| **TV Antenna** | Power 90, accuracy 95, priority 1. |
| **Spiked Club** | Power 60, accuracy 80. The target's DEF -1 for 4 turns. |
| **Battle Axe** | Power 100, accuracy 80, +1 critical stage. |
| **Double Axe** | Power 120, accuracy 95. 10% of his max HP as recoil on a hit. |
| **Mace** | Power 80, accuracy 85. The target's SPD -1 for 4 turns. |
| **War Hammer** | Power 150, accuracy 50. A miss costs him 10% of his max HP. |
| **Morning Star** | Power 80, accuracy 85. Ignores the target's positive DEF and SP.DEF stages for the hit. |
| **Executioner's Axe** | Accuracy 30. A hit KOs the target outright. |
| **Spare Hat** | Resets his DEF and SP.DEF stages to 0. |
| **Wax Lips** | Heals 20%, priority 2, 3 uses. |
| **Red Cheeks** | His ATK +1 and accuracy +1. |

| Phase | Line (placeholder) | Loadout | What happens |
|---|---|---|---|
| 1, Armor | "..." | TV Antenna, Spare Hat, Wax Lips, Mace, Battle Axe | **Slower**: his speed is x0.75 for the phase. He **blocks the first 25 damage of every hit** ("shrugs off"). DEF and SP.DEF drops on him count **twice**. |
| 2, Enraged | "HNNNG." | TV Antenna, Red Cheeks, Wax Lips, Double Axe, Morning Star | **Every damage item charges first** ("readies the ...", badge CHARGING). The charged hit does **x1.5** damage. |
| 3, Berserk | "RAAAAGH!" | TV Antenna, Spiked Club, Morning Star, War Hammer, Executioner's Axe | **No charging.** Escalating strikes: on his n-th turn of the phase he strikes n + 1 times (turn 1: 2, turn 2: 3...), each strike a damage item from this loadout picked by weight, at normal damage. The Executioner's Axe comes up at most once per turn. No status items in this phase. |

AI: Spare Hat when his DEF or SP.DEF stage is -2 or lower (phase 1). Wax Lips below 45% (phases 1 and 2). Red Cheeks once
per phase (phase 2). Weights: TV Antenna 2 and the others 1 (their aiWeight).

## Guards defend the boss (stage 6)
In any fight with a boss, Derse Guards take turns shielding him. One guard's Shield is up at a time, one guard each round.
A lone guard alternates Shield and Baton. While a guard's Shield is up, every single-target hit aimed at the boss is
redirected onto that guard (`shieldRedirect`). In a boss fight the Shield lasts one round. The rotation is in
`battle/battleEnemyAI.js` (`guardTakesShield`).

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

The party bosses scale their HP by the number of people who start the fight:

| People | Hegemonic Brute | Draconian Dignitary |
|---|---|---|
| 2 | x0.8 | x0.8 |
| 3 | x1, about 2,900 HP | x1, about 1,500 HP |
| 4 | x1.3, about 3,800 HP | x1.8, about 2,700 HP |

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
- The Gray Ladies and the Radio buffs (+1 each, +3 cap), the mark's weights (`MARK_WEIGHTS`), the x1.2 mark and the x1.5 phase 3 weapons are our picks.
- The Assault Rifle's accuracy (95) and the Machine Gun's count (5 to 15 per turn) are our picks.
- The 2-person party scale (x0.8) is not measured.

## Code map

| File | What is there |
|------|---------------|
| `battle/battleEnemyItems.js` | `ENEMY_ITEMS` (the three regular kits), `enemyKitMoves`, `bossMoveList(id, phase)`, `bossAllMoves`. |
| `battle/battleEnemyAI.js` | `pickKitMoveIndex`: the regular enemies' rules; the Gray Ladies round (physical items); `guardRule` and `guardTakesShield` (boss-fight rotation). Bosses go to `pickBossMoveIndex`. |
| `battle/battleCombatEnemyItems.js` | Item effects: Shield (one round in a boss fight; redirect only of hits on the boss), riders (flinch, bleed, reset positive stages, DEF drop), aim, smoke, poison, damage-over-time ticks. |
| `battle/battleBossData.js` | `BOSS_ITEMS`, `BOSS_DEFS` (phases with their loadouts, lines, flags: amulet, drain, flatBlock, doubleDefDrop, speedMult, charge, chargeMult, escalate, lazy, mark), `BOSS_THRESHOLDS`, `BOSS_PARTY_HP` / `bossPartyScale`. |
| `battle/battleBossAI.js` | `pickBossMoveIndex`: the per-phase rules of all four bosses; `pickStrikeItem` (HB phase 3 strikes). |
| `battle/battleCombatBoss.js` | Phase engine (no threshold clamp, phase change, loadout swap), HB block and doubled drops, charge turns (HB x1.5 on the charged hit), CD amulet and burn, Time Bomb, C-4, Golf Club cool-off, Safe Door, `bossEscalate` (HB phase 3 strikes) and Jack's escalating strikes. |
| `battle/battleBossDD.js` | The Dignitary: reinforcements (type roll; every round in phase 1, every other round after), the mark score (`MARK_WEIGHTS`), Gray Ladies and Radio buffs, the called target, the phase 3 weapon scale (`ddPowerScale`), the Cuestick sweep, the Machine Gun spray. |
| `battle/battleBossJack.js` | Jack: stance read and resolution (`CUT_BACK`, `SWORD_POWER`), capped DEF drop. |
| `battle/battleBossCutin.js`, `css/switch-battle-boss.css` | The phase cut-in, the phase banner (`.boss-phase-banner`), and the AMULET / CHARGING / MARKED / BOMB / RAZOR / SWORD chips. |
| `battle/battleVsScreen.js`, `css/switch-battle-vs.css` | The boss VS screen. |
| `battle/battleControllerBoss.js` | Phase gate between actions, round setup (marks, called shots), Jack's stance wrap. |
| `battle/battleCombatData.js` | Enemy stats (`cd` HP 600, `ss` HP 750), `ENEMY_DISPLAY_NAMES`, `ENEMY_TYPE_IDS`. |
| `map/floors/west.js`, `map/floors/east.js` | Boss guards: `solo`, `onlyFor`, `drops`, `leaderHp`, squads. |
| `map/mapCharacters.js` | `dropGuardItem`, `renameRetiredItems` (save migration). Near 1000 lines: split it before adding more. |
| `map/mapAI.js`, `map/mapOverlap.js` | A guard with `onlyFor` ignores everyone else. |
| `orchestration/GameOrchestrator.js` | Party-size HP on boss fights, no followers for solo guards, the drop line. |
| `debug/debugBattle.js`, `debug/debugAI.js` | `SwitchDebug.battle({..., phase})`; the enemy-moves and ai test scenarios. |

Tests: `npm run test:switch -- enemy-moves ai` covers every item of every enemy and the AI rules.
