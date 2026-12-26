# Balance sheet: characters, weapons, strife options, fraymotifs

Generated 2026-12-20 from the game data: `battle/battleCombatData.js` (stats, abilities, weapons, strife options) and
`battle/battleFraymotifData.js` (fraymotifs). Edit any value, description or note in this file and hand it back;
I'll put your changes into the code. My recommendations are in "Claude's recommendations" at the end, and you can
cross out the ones you disagree with.

The damage formula is Pokemon-style: level 100, power x (ATK / DEF). A stat stage is x1.5 per stage up and x0.67 per
stage down. Every fraymotif costs 1000 charge; the god tiers (Opal, Alexis, Tyson, Victor) charge twice as fast.

## Character stats

| Character | HP  | ATK | DEF | SP.ATK | SP.DEF | SPD | Level | Ability                                                                                    | Weapon       |
| --------- | --- | --- | --- | ------ | ------ | --- | ----- | ------------------------------------------------------------------------------------------ | ------------ |
| opal      | 345 | 214 | 280 | 280    | 250    | 220 | 100   | Teleport: effect {type:innateEvasion,stages:+1,turns:battle}; note: enemy hit chance x0.67 | polearm      |
| alexis    | 358 | 439 | 270 | 279    | 202    | 306 | 100   | Opportunist: riders {type:onEnemyStatChange,self:{attack:+1}}                              | whip         |
| tyson     | 331 | 199 | 396 | 296    | 224    | 174 | 100   | Doomed: effect {type:noCrits}                                                              | ballAndChain |
| victor    | 265 | 136 | 195 | 413    | 213    | 399 | 100   | -                                                                                          | glitchDisc   |
| isabela   | 295 | 288 | 214 | 291    | 167    | 243 | 100   | Blood Alchemy: effect {type:endTurnHeal,fraction:1/24}                                     | axe          |
| austine   | 312 | 180 | 215 | 225    | 276    | 205 | 100   | Tactician: effect {type:statChangeMult,mult:2}                                             | crossbow     |
| chloe     | 342 | 222 | 244 | 237    | 250    | 172 | 98    | Animal Companion: effect {type:followUp,weapon:animalCompanion}                            | dualKnife    |
| nicholas  | 278 | 166 | 168 | 380    | 250    | 248 | 100   | Light Destroyer: effect {type:weaponBonus,weapon:rifle,damageMult:2,accuracyMult:0.5}      | rifle        |

### Enemies and bosses

| Enemy          | Name                | HP   | ATK | DEF | SP.ATK | SP.DEF | SPD | Level | Notes                                                                  |
| -------------- | ------------------- | ---- | --- | --- | ------ | ------ | --- | ----- | ---------------------------------------------------------------------- |
| derseGuard     | Derse Guard         | 450  | 280 | 200 | 144    | 150    | 87  | 50    | Minion. HP scales with squad size (squadHp).                           |
| derseAgent     | Derse Agent         | 600  | 300 | 181 | 125    | 170    | 144 | 70    | Minion. HP scales with squad size (squadHp).                           |
| derseArchagent | Derse High Agent    | 850  | 235 | 196 | 221    | 189    | 203 | 80    | Minion. HP scales with squad size (squadHp).                           |
| cd             | Courtyard Droll     | 600  | 203 | 273 | 266    | 290    | 134 | 97    | Boss. HP is the base stat, no party scaling. Phases at 66% and 33% HP. |
| dd             | Draconian Dignitary | 1100 | 213 | 210 | 275    | 229    | 298 | 99    | Boss. HP is the base stat, no party scaling. Phases at 66% and 33% HP. |
| hb             | Hegemonic Brute     | 1150 | 319 | 284 | 190    | 259    | 194 | 98    | Boss. HP is the base stat, no party scaling. Phases at 66% and 33% HP. |
| ss             | Jack Noir           | 750  | 339 | 236 | 276    | 213    | 306 | 100   | Boss. HP is the base stat, no party scaling. Phases at 66% and 33% HP. |

### Boss phases

| Boss                | Phase                | Items (5 per phase)                                          | Rules                                |
| ------------------- | -------------------- | ------------------------------------------------------------ | ------------------------------------ |
| Draconian Dignitary | 1. Lazy              | ladies, radio, spareSuit, cuestick, pistol                   | lazy                                 |
| Draconian Dignitary | 2. Analytical        | sniper, assault, cuestick, spareSuit, fish                   | mark, innateEvasion=1                |
| Draconian Dignitary | 3. All out           | machineGun, dualWield, cuestick, pistol, spareSuit           | innateEvasion=1, damageBoost=1.5     |
| Jack Noir           | 1. Surprise attack   | switchblade, wit, scotty                                     | speedBonus=1                         |
| Jack Noir           | 2. The counter       | razor, sword, scotty                                         | stance                               |
| Jack Noir           | 3. Escalation        | hitcher                                                      | strikes                              |
| Courtyard Droll     | 1. Playing around    | crook, billyClub, hat, bat, umbrella                         | amulet="cycle3"                      |
| Courtyard Droll     | 2. The joke's on you | crook, bpc, timeBomb, c4, gummy                              | amulet="random2", doubleDefense      |
| Courtyard Droll     | 3. Overcharged       | crook, bpc, c4, tnt, golf                                    | amulet="stuck", drain=6              |
| Hegemonic Brute     | 1. Tough             | antenna, spareHat, waxLips, mace, battleAxe                  | flatBlock=50, speedMult=0.75         |
| Hegemonic Brute     | 2. Enraged           | antenna, redCheeks, waxLips, doubleAxe, morningStar          | flatBlock=25, charge, chargeMult=2.5 |
| Hegemonic Brute     | 3. Berserk           | antenna, spikedClub, morningStar, warHammer, executionersAxe | escalate                             |

## Ability Amulet (in battle)

The amulet's power works only while it's in the holder's sylladex hand. The Courtyard Droll drops it for Tyson, who
passes it on. Only Austine, Chloe and Tyson can hold it: if anyone else picks it up, time breaks.

| Holder  | In-battle power                                                                                                                                                                                                              |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| austine | effect {type:revealTargets}; note: every enemy's target for the round is shown at the start of the round, and enemies lock in their targets                                                                                  |
| chloe   | riders {type:lifesteal,percent:25,on:strifeAttacks,includes:animalCompanion}; note: heals 25% of the damage dealt by her strife-option attacks and her companion's follow-up; not fraymotifs                                 |
| tyson   | riders {type:powerMult,mult:1.3,on:strifeAttacks}; riders {type:selfDamage,percent:10,of:maxHp,on:strifeAttacks,canKO:true}; note: each attack costs 10% of his max HP (33) and hits 1.3x harder; the cost can knock him out |

## Weapons

| Id                   | Name                    | Type     | Power | Accuracy | Effect / note                                                                                                                                               |
| -------------------- | ----------------------- | -------- | ----- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| fist                 | Fist Kind               | physical | 25    | 95       | note: backup weapon                                                                                                                                         |
| dualKnife            | Dual Knife              | physical | 40    | 100      | effect {type:multihit,hits:2}                                                                                                                               |
| inferiorPolearm      | Inferior Polearm        | physical | 80    | 100      | note: inferior copy of Opal's polearm                                                                                                                       |
| polearm              | Polearm                 | physical | 140   | 100      | riders {type:priorityIf,priority:1,when:enemyUsesPhysical}; riders (JUJU) {type:lower,stat:specialDefense,stages:-2,chance:1}                               |
| inferiorRifle        | Inferior Rifle          | special  | 80    | 90       | note: inferior copy of Nicholas's rifle                                                                                                                     |
| rifle                | Rifle                   | special  | 90    | 100      | effect {type:critMult,mult:1.5}; note: 2.25x on a crit in all                                                                                               |
| inferiorWhip         | Inferior Whip           | physical | 45    | 95       | riders {type:lower,stat:speed,stages:-1,chance:1}                                                                                                           |
| whip                 | Whip                    | physical | 75    | 95       | riders {type:lower,stat:speed,stages:-1,chance:1}                                                                                                           |
| animalCompanion      | Animal Companion        | physical |       | 85       | effect {type:fixedDamage,damage:100}; effect {type:followUp,after:chloe,inheritsPriority:true}; alwaysHits; charge none                                     |
| axe                  | Axe                     | physical | 40    | 100      | riders {type:critStage,stages:+1}                                                                                                                           |
| chainAxe             | Chain Axe               | physical | 90    | 100      | riders {type:critStage,stages:+1}                                                                                                                           |
| diamondAxe           | Diamond Axe             | physical | 85    | 100      | riders {type:critStage,stages:+1}                                                                                                                           |
| flameAxe             | Flame Axe               | physical | 70    | 100      | riders {type:critStage,stages:+1}                                                                                                                           |
| zillyhooAxe          | The Axe of Zillyhoo     | physical | 120   | 100      | riders {type:critStage,stages:+1}                                                                                                                           |
| inferiorCrossbow     | Inferior Crossbow       | physical | 75    | 95       | note: inferior copy of Austine's crossbow                                                                                                                   |
| crossbow             | Crossbow (red bolts)    | special  | 80    | 95       | effect {type:bolt,color:red,damageClass:special}                                                                                                            |
| crossbowBlue         | Crossbow (blue bolts)   | physical | 80    | 95       | effect {type:bolt,color:blue,damageClass:physical}                                                                                                          |
| crossbowGreen        | Crossbow (green bolts)  | physical | 80    | 95       | effect {type:bolt,color:green,damageClass:physical,defenseStat:specialDefense}                                                                              |
| crossbowYellow       | Crossbow (yellow bolts) | special  | 80    | 95       | effect {type:bolt,color:yellow,damageClass:special,defenseStat:defense}                                                                                     |
| ballAndChain         | Ball and Chain          | physical | 95    | 100      | effect {type:windup,trigger:noAttackOrStatChange,nextTurnMult:3}                                                                                            |
| inferiorDualKnife    | Inferior Dual Knife     | physical | 30    | 100      | effect {type:multihit,hits:2}; note: inferior copy of Chloe's dual knife                                                                                    |
| inferiorBallAndChain | Inferior Ball and Chain | physical | 60    | 90       | effect {type:windup,trigger:noAttackOrStatChange,nextTurnMult:3}; with AVENGE: effect {type:block,amount:50}; note: inferior copy of Tyson's ball and chain |
| glitchDisc           | Glitch Disc             | special  | 80    | 100      | note: Victor's weapon (disckind)                                                                                                                            |
| rpg                  | RPG                     | special  | 110   | 85       | riders {type:lower,stat:specialDefense,stages:-1,chance:0.1}                                                                                                |

### Enemy and boss items

Every enemy turn uses one of these. Ids are the ones in `battleEnemyItems.js` (minions) and `battleBossData.js` (bosses).

| User           | Id                 | Name                    | Kind   | Type     | Power | Accuracy | Effect / riders                                                                                                         |
| -------------- | ------------------ | ----------------------- | ------ | -------- | ----- | -------- | ----------------------------------------------------------------------------------------------------------------------- |
| derseGuard     | beatStick          | Beat Stick              | weapon | physical | 60    | 95       | riders {type:flinch,chance:0.3}                                                                                         |
| derseGuard     | riotAct            | Riot Act                | tool   | status   |       | always   | priority 3; effect {type:shield,turns:2,reduction:0.5}                                                                  |
| derseAgent     | pieceOfMind        | Piece of Mind           | weapon | special  | 60    | 95       | note: plain shot, no extra effect                                                                                       |
| derseAgent     | scopeCreep         | Scope Creep             | tool   | status   |       | always   | effect {type:statChange,target:self,stats:{accuracy:+1}}                                                                |
| derseAgent     | lightInterrogation | Light Interrogation     | tool   | status   |       | 90       | effect {type:statChange,target:enemy,stats:{accuracy:-1},turns:4}                                                       |
| derseAgent     | letterOfTheLaw     | Letter of the Law       | weapon | physical | 55    | 100      | priority 1                                                                                                              |
| derseAgent     | redTape            | Red Tape                | tool   | status   |       | 95       | effect {type:statChange,target:enemy,stats:{speed:-1},turns:4}                                                          |
| derseArchagent | chicagoTypewriter  | Chicago Typewriter      | weapon | special  | 30    | 90       | effect {type:multihit,min:2,max:5}                                                                                      |
| derseArchagent | smokeAndMirrors    | Smoke and Mirrors       | tool   | status   |       | always   | effect {type:partyStatChange,stats:{accuracy:-1},turns:4}                                                               |
| derseArchagent | swordOfDamocles    | Sword of Damocles       | weapon | physical | 80    | 85       | critBonus 1                                                                                                             |
| derseArchagent | gaslighter         | Gaslighter              | tool   | status   |       | always   | effect {type:confuseParty,chance:1.0,turns:4};                                                                          |
| derseArchagent | caseClosed         | Case Closed             | weapon | physical | 100   | 95       | ignoresEvasion; riders {type:breakBlock}                                                                                |
| cd             | crook              | Crook of Felony         | weapon | physical | 95    | 95       | riders {type:resetPositive,chance:1}                                                                                    |
| cd             | billyClub          | Billy club              | weapon | physical | 60    | 95       | riders {type:flinch,chance:0.3}                                                                                         |
| cd             | bat                | Batty Bat               | weapon | physical | 75    | 95       | critBonus 1                                                                                                             |
| cd             | golf               | Fore-Gone Conclusion    | weapon | physical | 150   | 90       | cooldown true                                                                                                           |
| cd             | bpc                | BPC                     | tool   | physical | 10    | 95       | riders {type:lower,stat:defense,stages:-1,chance:1,turns:4} {type:lower,stat:specialDefense,stages:-1,chance:1,turns:4} |
| cd             | umbrella           | Rain Check              | tool   | status   |       | always   | effect {type:statChange,target:enemy,stats:{attack:-1,specialAttack:-1},line:does a funny little dance!}                |
| cd             | hat                | Backup Hat              | tool   | status   |       | always   | effect {type:statChange,target:self,stats:{defense:1,specialDefense:1}}                                                 |
| cd             | c4                 | Demolition C4           | tool   | status   |       | always   | effect {type:bomb,turns:2,power:90,damageType:physical}                                                                 |
| cd             | timeBomb           | Time Bomb               | tool   | status   |       | always   | effect {type:timeBomb,turns:4,power:120,damageType:physical}                                                            |
| cd             | tnt                | Demolition TNT          | weapon | physical | 90    | always   | sweep true; recoil 10                                                                                                   |
| cd             | gummy              | Licorice Gummy Bears    | treat  | status   |       | always   | priority 2; effect {type:heal,percent:20}                                                                               |
| dd             | ladies             | The Gray Ladies         | tool   | status   |       | always   | priority 1; effect {type:ladies}                                                                                        |
| dd             | radio              | the Ten-Four Radio      | tool   | status   |       | always   | effect {type:radio}                                                                                                     |
| dd             | spareSuit          | Spare Suit              | tool   | status   |       | always   | effect {type:resetStages,stats:negative,clearStatus:true,heal:10,line:changes into a fresh suit!}                       |
| dd             | pistol             | Shot in the Dark        | weapon | special  | 60    | 95       | priority 1                                                                                                              |
| dd             | sniper             | Long Shot               | weapon | special  | 120   | always   | windup; critBonus 1; charge true                                                                                        |
| dd             | assault            | Assault and Battery     | weapon | special  | 30    | 95       | effect {type:multihit,min:2,max:5}                                                                                      |
| dd             | dualWield          | Double Jeopardy         | weapon | special  | 30    | 80       | effect {type:dualWield,min:2,max:5}                                                                                     |
| dd             | machineGun         | Bullet Points           | weapon | special  | 40    | 90       | effect {type:spray,min:5,max:15,perStrikeAccuracy:true}; windup; charge true                                            |
| dd             | cuestick           | Ultra-Violence Cuestick | weapon | physical | 100   | always   | ignoresDefenseStages true                                                                                               |
| dd             | fish               | Swedish Fish            | treat  | status   |       | always   | priority 2; effect {type:heal,percent:20}                                                                               |
| ss             | switchblade        | Bait and Switchblade    | weapon | physical | 40    | 95       | priority 1; riders {type:lower,stat:defense,stages:-1,chance:1,turns:4,cap:3}                                           |
| ss             | wit                | Rapier Wit              | weapon | special  | 30    | 95       | priority 1; riders {type:lower,stat:specialDefense,stages:-1,chance:1,turns:4}                                          |
| ss             | scotty             | Licorice Scotty Dogs    | treat  | status   |       | always   | priority 1; effect {type:heal,percent:15}                                                                               |
| ss             | razor              | Occam's Razor           | tool   | status   |       | always   | priority 4; effect {type:stance,stance:razor,line:readies Occam's Razor.}                                               |
| ss             | sword              | Double-Edged Sword      | tool   | status   |       | always   | priority 4; effect {type:stance,stance:sword,line:readies the Double-Edged Sword.}                                      |
| ss             | hitcher            | Cast Iron Horse Hitcher | weapon | physical | 32    | 90       | priority 1                                                                                                              |
| hb             | antenna            | TV Antenna              | weapon | physical | 90    | 95       | priority 1; windup                                                                                                      |
| hb             | spikedClub         | Spiked Punch            | weapon | physical | 60    | 80       | riders {type:lower,stat:defense,stages:-1,chance:1,turns:4}                                                             |
| hb             | battleAxe          | Axe of Aggression       | weapon | physical | 100   | 80       | critBonus 1                                                                                                             |
| hb             | doubleAxe          | Double Cross            | weapon | physical | 120   | 95       | recoil 10                                                                                                               |
| hb             | mace               | In-Your-Face Mace       | weapon | physical | 80    | 85       | riders {type:lower,stat:speed,stages:-1,chance:1,turns:4}                                                               |
| hb             | warHammer          | Get Hammered            | weapon | physical | 150   | 50       | missRecoil 10                                                                                                           |
| hb             | morningStar        | Mourning Star           | weapon | physical | 80    | 85       | ignoresPositiveDefense true                                                                                             |
| hb             | executionersAxe    | Axe-ecutive Order       | weapon | physical | 0     | 30       | ko true                                                                                                                 |
| hb             | spareHat           | Spare Hat               | tool   | status   |       | always   | effect {type:resetStages,stats:[defense,specialDefense],line:puts on a spare hat!}                                      |
| hb             | waxLips            | Wax Lips                | treat  | status   |       | always   | priority 2; effect {type:heal,percent:20}                                                                               |
| hb             | redCheeks          | Red Cheeks              | tool   | status   |       | always   | effect {type:statChange,target:self,stats:{attack:1,accuracy:1}}                                                        |

## Strife options

### opal

| Option   | Category  | What it does                                                                                                                  |
| -------- | --------- | ----------------------------------------------------------------------------------------------------------------------------- |
| AGGRIEVE | damage    | power 1x; charge damageDealt                                                                                                  |
| AGGRESS  | status    | effect {type:statChange,target:self,stats:{attack:+1},turns:4}; charge attackStat                                             |
| ACCOST   | status    | effect {type:statChange,target:enemy,stats:{attack:-1},turns:4}                                                               |
| ASSAIL   | damage    | power 0.5x; effect {type:multihit,min:2,max:5}; riders {type:selfLower,stat:defense,stages:-1,turns:4}                        |
| APPARATE | combat    | priority 3; effect {type:flee,returnTo:start}                                                                                 |
| ANTHEM   | fraymotif | effect {type:openMenu,menu:fraymotifs}; note: usable any time, each costs 1000 charge, a joint one pools its partner's charge |

### alexis

| Option     | Category  | What it does                                                                                                                                                                                                                                                 |
| ---------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AGGRIEVE   | damage    | power 1x; charge damageDealt                                                                                                                                                                                                                                 |
| ALTERNATE  | item      | effect {type:openMenu,menu:strifeDeck}; note: the turn is used only when a weapon is picked                                                                                                                                                                  |
| ANTAGONIZE | status    | effect {type:confuse,target:enemy,turns:3,selfHitChance:0.25}; effect {type:statChange,target:enemy,stats:{attack:+1},turns:4}; note: triggers Opportunist (+1 ATK)                                                                                          |
| ABUSE      | status    | effect {type:statChange,target:enemy,stats:{defense:-1},turns:4}                                                                                                                                                                                             |
| AVENGE     | combat    | priority 3; effect {type:block,amount:50,turns:1}; riders {type:counter,power:0.5x,when:fasterThanAttacker}; effect {type:repeatFail,second:0.75,third:1}; with ballAndChain: effect {type:block,amount:50}; effect {type:windup,nextTurnMult:3}; no counter |
| ANTHEM     | fraymotif | effect {type:openMenu,menu:fraymotifs}; note: usable any time, each costs 1000 charge, a joint one pools its partner's charge                                                                                                                                |

### tyson

| Option    | Category  | What it does                                                                                                                                     |
| --------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| AGGRIEVE  | damage    | power 1x (ball and chain); charge damageDealt                                                                                                    |
| ABJURE    | combat    | priority 3; effect {type:block,target:allAttacks,reduction:0.25,turns:1}; effect {type:repeatFail,second:0.75,third:1}                           |
| ABSTAIN   | combat    | priority -1; effect {type:windup,nextTurnMult:3}; note: skips the turn                                                                           |
| APOLOGIZE | status    | effect {type:statChange,target:self,stats:{attack:-1},turns:4}; effect {type:statChange,target:enemy,stats:{attack:-1,specialAttack:-1},turns:4} |
| ABSCOND   | abscond   | effect {type:flee,returnTo:start}                                                                                                                |
| ANTHEM    | fraymotif | effect {type:openMenu,menu:fraymotifs}; note: usable any time, each costs 1000 charge, a joint one pools its partner's charge                    |

### victor

| Option   | Category  | What it does                                                                                                                  |
| -------- | --------- | ----------------------------------------------------------------------------------------------------------------------------- |
| AGGRIEVE | damage    | power 1x; charge damageDealt                                                                                                  |
| ACCUSE   | status    | effect {type:statChange,target:self,stats:{specialAttack:+1},turns:4}                                                         |
| AFFLICT  | status    | effect {type:statChange,target:enemy,stats:{specialDefense:-1},turns:4}                                                       |
| ANTHEM   | fraymotif | effect {type:openMenu,menu:fraymotifs}; note: usable any time, each costs 1000 charge, a joint one pools its partner's charge |

### isabela

| Option    | Category  | What it does                                                                                                                  |
| --------- | --------- | ----------------------------------------------------------------------------------------------------------------------------- |
| AGGRIEVE  | damage    | power 1x; charge damageDealt                                                                                                  |
| ABJURE    | combat    | priority 3; effect {type:block,target:allAttacks,reduction:0.25,turns:1}; effect {type:repeatFail,second:0.75,third:1}        |
| ALCHEMIZE | item      | effect {type:potion,target:selfOrAlly,options:[statChange +1 for 4 turns, heal]}; note: opens the Alchemizer                  |
| ANALYZE   | status    | effect {type:critStage,target:self,stages:+2,turns:4}                                                                         |
| ASSAULT   | damage    | power 1.5x; riders {type:selfLower,stat:speed,stages:-1,turns:4}                                                              |
| ANTHEM    | fraymotif | effect {type:openMenu,menu:fraymotifs}; note: usable any time, each costs 1000 charge, a joint one pools its partner's charge |

### austine

| Option    | Category  | What it does                                                                                                                                                                  |
| --------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AGGRIEVE  | damage    | power 1x; charge damageDealt                                                                                                                                                  |
| AGGRESS   | status    | effect {type:statChange,target:self,stats:{attack:+1},turns:4}; charge attackStat                                                                                             |
| ALTERNATE | item      | effect {type:openMenu,menu:boltType,options:[red special, blue physical, green physical vs SP.DEF, yellow special vs DEF]}; note: the turn is used only when a bolt is picked |
| ACCUSE    | status    | effect {type:statChange,target:self,stats:{specialAttack:+1},turns:4}                                                                                                         |
| ANALYZE   | status    | effect {type:critStage,target:self,stages:+2,turns:4}                                                                                                                         |
| ANTHEM    | fraymotif | effect {type:openMenu,menu:fraymotifs}; note: usable any time, each costs 1000 charge, a joint one pools its partner's charge                                                 |

### chloe

| Option     | Category  | What it does                                                                                                                  |
| ---------- | --------- | ----------------------------------------------------------------------------------------------------------------------------- |
| AGGRIEVE   | damage    | power 1x; charge damageDealt                                                                                                  |
| AGGRESS    | status    | effect {type:statChange,target:self,stats:{attack:+1},turns:4}; charge attackStat                                             |
| AMELIORATE | status    | effect {type:clearNegative,target:team}                                                                                       |
| AVOID      | combat    | effect {type:statChange,target:self,stats:{evasion:+1},turns:4}; note: enemy hit chance x0.67                                 |
| AMBUSH     | damage    | priority 1; power 1x; effect {type:multihit,hits:2}; charge none; note: the companion follows right after her at priority 1   |
| ANTHEM     | fraymotif | effect {type:openMenu,menu:fraymotifs}; note: usable any time, each costs 1000 charge, a joint one pools its partner's charge |

### nicholas

| Option     | Category  | What it does                                                                                                                  |
| ---------- | --------- | ----------------------------------------------------------------------------------------------------------------------------- |
| AGGRIEVE   | damage    | power 1x; charge damageDealt                                                                                                  |
| ALIGN      | status    | effect {type:statChange,target:self,stats:{accuracy:+1},turns:4}                                                              |
| ACCUSE     | status    | effect {type:statChange,target:self,stats:{specialAttack:+1},turns:4}                                                         |
| AFFLICT    | status    | effect {type:statChange,target:enemy,stats:{specialDefense:-1},turns:4}                                                       |
| ANNIHILATE | damage    | power 2x; riders {type:selfLower,stats:{specialAttack:-1,accuracy:-1},turns:4}                                                |
| ANTHEM     | fraymotif | effect {type:openMenu,menu:fraymotifs}; note: usable any time, each costs 1000 charge, a joint one pools its partner's charge |

## Fraymotifs

### alexis

| Fraymotif            | Category | Cost | What it does                                                                                                                                                                                                      |
| -------------------- | -------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fury Fugue           | physical | 1000 | Confuses all enemies, raising their atk by 1 stage for 4 turns. Hits all enemies for .5x power. Alexis gets ATK +2 (once, any number of enemies). If you deal 500+ damage also lowers all enemies def by 1 stage. |
| Tempest Tonic        | physical | 1000 | Raises evasion 2 stages. Till the end of this turn every enemy that misses you hit with a 1.5x power atk. If you deal 500+ damage raise speed 2 stages.                                                           |
| Vengeful Vibrato     | status   | 1000 | You reduce enemy damage by 50 this turn. Each time an enemy attacks you hit back x1 power. If you deal 500+ the enemy that hits you pushing you over the threshold gets hit by a x2 power.                        |
| Raucous Ritardando   | status   | 1000 | Hit one enemy with x2 power atk, that enemy lowers their defa. If the atk does 500+ damage hit all additional enemies with a x1 power atk. Lower accuracy and atk and spatk by 1 stage.                           |
| Discordant Crescendo | physical | 1000 | Atk that randomly hits all enemies for each weapon you have in your strife deck. If you deal 1000+ damage you get +1 stage in all stats for 4 turns.                                                              |

### tyson

| Fraymotif          | Category | Cost | What it does                                                                                                                                                                 |
| ------------------ | -------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dire Dissonance    | status   | 1000 | Solo. -1 priority. Lower one enemy by 1 stage for each stat. For every 10% damage he has taken this turn the enemy further loses 1 to all stats.                             |
| Final Fugato       | special  | 1000 | Solo. Take Tyson's HP he has lost as the attacks power to a single enemy. If Tyson KOs the enemy then all enemies of a similar enemy type also are KOed.                     |
| Sombre Syncopation | status   | 1000 | Solo. Tyson takes 33% of his health, all enemies are doomed and lose 100 health each turn for 4 turns. Each doomed enemy KOed resets the doomed status on the other enemies. |
| Oblivion Oratorio  | special  | 1000 | With Opal. Deals damage equal to Tyson's and Opal's combined missing HP to one enemy. If Tyson KOs an enemy Opal and Tyson both get +1 atk and +1 SpAtk.                     |
| Crisis Chaconne    | physical | 1000 | With Alexis. Alexis hits Tyson x.5power atk. Whatever amount of damage Tyson takes Alexis uses /100 as power deals to all enemies. Each enemy KOed gives Alexis +1 speed.    |

### chloe

| Fraymotif               | Category | Cost | What it does                                                                                                                                                                  |
| ----------------------- | -------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lush Legato             | status   | 1000 | Solo. Remove stat changes from one enemy or ally. Now all allies obtain that stat change set instead.                                                                         |
| Rejuvenating Recitative | heal     | 1000 | Solo. Chloe loses 20% health, heal an ally by 50%. If the healing effect causes the healed target to max out on their hp, add +2 to their def and spdef.                      |
| Vital Variation         | heal     | 1000 | With Austine. Take the HP total of Austine + Chloe. Then take an enemy's HP and sum up all their HP and split it 25% chloe, 25% Austine, and 50% the enemy of the total pool. |
| Breathless Beat         | special  | 1000 | With Isabela. Deal 250 flat damage to one enemy. If that enemy after the attack is under half health further reduce its speed, atk, and def by 1 stage.                       |
| Resonant Rise           | special  | 1000 | With Nicholas. Choose who Nicholas deals an extra shot at one enemy at x2 damage. If the enemy is KOed Chloe and Nicholas both obtain +1 speed and +1 atk and +1 spatk.       |

### isabela

| Fraymotif         | Category    | Cost | What it does                                                                                                                                                                                       |
| ----------------- | ----------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bloodborne Ballad | status/heal | 1000 | The entire team. Priority 3 Isabela blocks all damage. Everyone gets one additional attack on the same target if its not a fraymotif. If the combat ends after this round all characters heal 25%. |
| Crimson Cantata   | physical    | 1000 | With Alexis. Alexis and Isabela both hit the same target at x1.5 power. If the enemy takes more than 500 damage both gain +1 atk and +1 speed.                                                     |
| Vein Vibrato      | status/heal | 1000 | With Chloe. All allies besides Chloe and Isabela gain +1 to all status all 50% HP that Isabela has a potion for. 1 of each potion is spent. If Chloe and Isabela are at full HP no potion is used. |
| Pulse Pizzicato   | special     | 1000 | With Nicholas. Nicholas' fires an additional shot at x2 power and it always crits. If he KOs the enemy he gets +2 accuracy and Isabela gets +2 atk.                                                |
| Scarlet Serenade  | status/heal | 1000 | With Austine. Austine's HP, and stat modifers are reset to the last turns. Any of his stats that were reset from the last turn instead of lasting 4 turns like normal last 8 turns.                |

### opal

| Fraymotif         | Category | Cost | What it does                                                                                                                                                                                                                                        |
| ----------------- | -------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Celestial Cadenza | physical | 1000 | Solo. Hit 3 enemies with variable x power. Choose the order that you hit them in. First you deal x1.5 power, then x1, then x.5, and lastly.                                                                                                         |
| Spatial Sonata    | status   | 1000 | Solo. +3 priority. For 5 turns Opal's def and spdef count double. If another character attacks the same enemy the spacial sonata moves to them instead.                                                                                             |
| Vortex Valse      | special  | 1000 | Solo. Hit one enemy with 100 power, and they take 6% of their max HP each turn for 4 turns. Every enemy you hit there after with Opal also fall into the vortex for the remaining turns and also gains the vortex condition.                        |
| Quantum Quasi     | physical | 1000 | Solo. +1 priority. Hit one enemy with 1.5x power, using whichever of its def and spdef is lower, and lower its atk and def by 1 stage for 4 turns. If you deal 400+ damage, the same strike hits a second enemy (or the same enemy again in a 1v1). |
| Cosmic Canon      | special  | 1000 | Solo. Target one enemy it takes 300 damage. Depending on the position of all other enemies they take 100 if close or 50 if 2 slots over, or none if 3 slots over. (note highlight the enemies in the blast radious when choosing who to attack.)    |

### nicholas

| Fraymotif        | Category | Cost | What it does                                                                                                                                                                  |
| ---------------- | -------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Blinding Bolero  | status   | 1000 | Solo. +2 priority, no damage. Lowers all enemies' accuracy by 2 stages for 4 turns. If Nicholas is faster than every enemy, every enemy flinches.                             |
| Lucid Lament     | special  | 1000 | Solo. +3 priority hit one enemy for 1x power. It always hits and always crits. If he has missed this battle, it does x2 damage.                                               |
| Radiant Rhapsody | special  | 1000 | Solo. Hit all enemies with .5x power and gain +2spAtk. Enemies your faster than take x1 power instead.                                                                        |
| Solar Sforzando  | special  | 1000 | Solo. Hit one enemy for 400 power. It always hits. Nicholas has to recharge and loses his next turn. If the hit KOs the enemy before it attacks, he doesn't have to recharge. |
| Flare Fugue      | special  | 1000 | Solo. 10 shots at 0.3x power, each at a random enemy and each rolling its own accuracy. If all land, every enemy hit loses 1 accuracy stage.                                  |

### austine

| Fraymotif             | Category | Cost | What it does                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------- | -------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Intellectual Interval | status   | 1000 | Solo. Raise every one of Austine's stats by 1 stage for 4 turns. If 2 or more enemies hit Austine this round, he also heals 50% of his max HP.                                                                                                                                                                                                                                                                                    |
| Cognitive Cadence     | status   | 1000 | Solo. +1 priority. Lower every stat of one enemy by 1 stage for 4 turns. If that enemy is the one that would deal the most damage this round, it also flinches and loses its turn.                                                                                                                                                                                                                                                |
| Cerebral Coda         | status   | 1000 | With Isabela. Isabela gives Austine a free potion of your choice for +2 to that stat for 4 turns, and Austine picks an enemy to attack this round. Defensive or HP potion: if Austine is targeted by more enemies than any other ally this round, Isabela also gets the same +2. Attack, special attack or speed potion: if the enemy Austine attacks is the one he could deal the most damage to, Isabela also gets the same +2. |
| Perceptive Pizzicato  | special  | 1000 | With Nicholas. Austine fires his loaded bolt at 1x at one enemy, then Nicholas fires one shot at 2x rifle power that can't miss. If Austine's bolt dealt more damage to that enemy than it would have to any other enemy, Nicholas's shot crits and ignores the enemy's raised stats, and both gain their atk stat as fraymotif points.                                                                                           |
| Harmonic Hypothesis   | special  | 1000 | With Chloe. Austine fires 4 bolts at once, one of each colour, and you pick a target for each; the menu shows which bolt you are aiming. For each bolt that hits the enemy it would deal the most damage to, Austine and Chloe both gain +1 for 4 turns: red gives atk, yellow gives def, green gives spatk, blue gives spdef. All 4 optimal gives +1 to all four stats.                                                          |

Notes for Austine:

- Tactician (proposed change): every stat raise Austine gets is 1 stage higher. So +1 becomes +2 and +2 becomes +3. The code currently doubles stat changes instead.
- Ability Amulet (see the Ability Amulet section): while Austine holds it in battle, every enemy's target for the round is shown at the start of the round. Enemies lock in their targets when the round starts.

## Claude's recommendations

The fraymotif recommendations are now written into the Fraymotifs tables above, in the same style as Alexis's (the old effects are in `docs/game-switch-fraymotif-redesign.md`). Full specs
(type, target, priority, accuracy, when each condition is checked) are in `docs/game-switch-fraymotif-redesign.md`.
Alexis's five are agreed, at 1000 each. Points 16-20 below are covered by the new designs.

### Stats

1. **Alexis ATK 439 is far above everyone else.** The next highest is Isabela's 288. On top of that, Opportunist adds
   +1 ATK every time she changes an enemy stat, and her whip lowers enemy speed on every hit. She's the strongest
   physical attacker by a wide margin. Suggest ATK 340-360.
2. **Chloe is level 98; everyone else is 100.** Probably a typo. Suggest 100.
3. **Victor has the highest SP.ATK (413) and SPD (399), but no ability, no fraymotifs, and only 4 strife options.**
   He also has the lowest HP (265). If he's meant to be playable later, he needs a kit. If not, leave him alone.
4. **Nicholas is the weakest overall**: HP 278, DEF 168. See Light Destroyer under Abilities.
5. **Isabela has the lowest SP.DEF (167)**, and her starting axe is power 40. Everyone else's starting weapon is
   110-170. She's very weak until her axe upgrades. Suggest axe power 60-70, or SP.DEF ~200.

### Abilities

6. **Light Destroyer (Nicholas) is all-or-nothing.** It doubles damage and halves accuracy, so his hits land about
   half the time. When they do land, they do 2x with a rifle that already crits for 2.25x, and with ANNIHILATE it's
   4x. Suggest x1.5 damage and x0.75 accuracy: same identity, much less swingy.
7. **Animal Companion (Chloe) is very strong.** It's a free second attack of power 200 every turn. That's more power
   than most main weapons. Suggest companion power 100-120, or the companion attacks every other turn.
8. **Tactician (Austine) doubles stat changes**, so Intellectual Interval gives +2 to every stat. Fine as a support
   identity, but watch it together with the swap fraymotifs (below).

### Weapons

9. **Unused enemy weapon entries are leftovers**: guardBaton (named "Crossbow"), agentPistol/agentKnife/
   archAgentKnife/archAgentTommyGun (named "Mace"), ssKnife, hbMace, ddSpear and cdBomb. Enemies use items now.
   Suggest deleting them.
10. **The polearm is strong**: power 120, +1 priority against physical attackers, and with JUJU, SP.DEF -2 on every
    hit. Fine for a god tier; just watch the JUJU part.
11. **Rifle 165 and crossbow 170 sit well above the others (78-120).** That's fine for ranged characters. They're
    only a problem combined with Light Destroyer (see 6).

### Strife options

12. **Escapes are inconsistent.**
    - Opal has APPARATE (priority 3) and Tyson has ABSCOND.
    - Isabela, Austine, Chloe, Nicholas and Alexis have no way to flee.

    Decide whether everyone gets one.

13. **AMBUSH (Chloe)**: the companion attack, now AMBUSH (priority +1, 1x damage, like a quick attack). Decided 2026-12-22.
14. **ANNIHILATE (Nicholas)** is 2x, then 4x with Light Destroyer. See 6.
15. **Victor's four options** (AGGRIEVE, ACCUSE, AFFLICT, ANTHEM) are all generic. See 3.

### Fraymotifs

16. **Every fraymotif costs 1000, but their strength varies hugely.**
    - Clear winners: Vital Variation, Cognitive Cadence, Harmonic Hypothesis, Scarlet Serenade, Vein Vibrato, Spatial
      Sonata, Oblivion Oratorio.
    - Clear duds: Blinding Bolero (30 power), Vortex Valse, Lucid Lament.

    Suggest varying the cost from 600 to 1500 by strength, or buffing the weak ones.

17. **Swap and equalise fraymotifs break boss fights.**
    - Vital Variation (Chloe) averages her HP with the boss's. Against a 1150-HP boss it heals her to ~750 and
      takes ~400 off the boss.
    - Cognitive Cadence and Harmonic Hypothesis (Austine) swap stats with the boss.

    Suggest bosses are immune, or the effect is halved against bosses.

18. **Spatial Sonata (Opal)** doubles both defences for 5 turns, plus her innate evasion. She becomes nearly
    unkillable. Suggest 3 turns.
19. **Scarlet Serenade (Isabela)** is a 50% heal on top of her blood alchemy regeneration. Suggest 35%.
20. **Blinding Bolero (Nicholas)**: 30 power is a waste, though the -3 accuracy and flinch are good. Suggest making it
    status-only (no damage), or raising the power to 80.
21. **Oblivion Oratorio (Tyson)** ignores defence and scales with missing HP, which fits a Page of Doom. It's very
    strong at low HP. Fine if intended.
