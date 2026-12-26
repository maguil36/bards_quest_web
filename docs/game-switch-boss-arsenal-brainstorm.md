# Boss arsenal brainstorm (for review)

Draft, 2026-12-17. Nothing here is built yet. Mark each line keep / change / cut.

## The system

- Each boss has an **inventory** (its deck of cards) and **5 equipped items** at a time. It can only use the 5 it has
  out.
- **On a phase change the boss swaps its loadout.** The cut-in shows the cards flipping, and the log reads "Draconian
  Dignitary swaps out his loadout!". Then 5 new items are out.
- Optional extra (recommended): once per phase the boss can spend a turn on **"Swap"** to change one item. Example: DD
  ditches an empty AK for a fresh rifle. This makes "unlimited extras" mean something in a fight.
- Consumables, like ammo, bombs and treats, can run out. A spent item is swapped for a fresh one from the inventory on
  the boss's next turn. That is where DD's "unlimited suits and guns" shows.
- Every item keeps the current rule: an enemy turn is using one item, and the log names it.

Source tags:

- **[wiki]**: named on the MSPA wiki or in the comic.
- **[you]**: from your list.
- **[ours]**: my suggestion.

I could not open the Deck of cards wiki page itself; the site blocked automated access. The [wiki] items come from
search results and what I know of the comic. Some card numbers are uncertain and are marked (?). **If the page lists
items I've missed, paste them and I'll slot them in.**

Each crew member's deck has a name:

- Clubs Deuce: **Battledrobe**
- Diamonds Droog: **Brawlsoleum**
- Hearts Boxcars: **Wrathtub**
- Spades Slick: **War Chest** (?)

The four of diamonds and the ten of spades together make the crew's "10-4" radio.

---

## Courtyard Droll (Clubs Deuce): the Battledrobe

Character: childish, loves hats, blows things up, easily sidetracked. His fight is about the Ability Amulet's
supercharge.

| Item                 | Source        | What it does (recommendation)                                                    |
| -------------------- | ------------- | -------------------------------------------------------------------------------- |
| Crook of Felony      | [wiki]        | Power 95. Resets the stats of those he hits from all positive modifiers          |
| Billy club           | [wiki], [you] | Power 60. 30% flinch.                                                            |
| Baseball Bat         | [you]         | Power 75. +1 stage for critical hits.                                            |
| Golf Club            | [wiki]        | Power 150. Needs a turn to cool off after using.                                 |
| BPC                  | [wiki]        | Power 10. Lowers enemy DEF and SP.DEF by 1 stage for 4 turns.                    |
| Umbrella             | [wiki]        | Does a funny little dance. Lowers enemy atk and sp.atk by 1 stage for 4 turns.   |
| Backup Hat           | [wiki], [you] | DEF and SP.DEF +1. Unlimited: he always has another hat.                         |
| Demolition C4        | [wiki], [you] | Power 90. Bomb that goes off at the end of the next round. Can't miss.           |
| Time Bomb            | [you]         | Power 120. A visible countdown of 3 turns, damage hits.                          |
| Demolition TNT       | [you]         | Power 90. Thrown now: splash damage on everyone, including himself (10% recoil). |
| Licorice Gummy Bears | [wiki]        | Heals 20%, priority 2, only has 3                                                |

Recommended loadouts (5 each):

- **Phase 1, Playing around:** Crook, Billy club, Backup Hat, Baseball Bat, Umbrella. In phase 1 attacks super charge every 3 turns. Supercharged means his attacks x2 damage or stat effects.
- **Phase 2, The joke's on you:** Crook, BPC, Time Bomb, Demolition C4, Licorice Gummy Bears. In phase 2 his attacks super charge every 2 turns 50% of the time. Also in phase 2 his defences are doubled.
- **Phase 3, Overcharged:** Crook, BPC, C-4, Demolition TNT, Golf Club. Every attack is now supercharged, but he also takes 6% of his health at the end of every turn's attack. Double defence now stops.

In this battle CD is only going against Tyson and it should feel impossible to beat. CD's attacks need to feel oppressive once he jumps into phase 2 especially his bombs. His attack AI should feel a bit funny and random, but also a bit scary. Playing around he really should just be throwing things at the wall, but by the time he gets to jokes on you, he should be timing throwing his C4 and time bomb in such a way that ther eis a chance it'll blow up (and thus get the x2 damage) on the supercharged turn. He should also time in a smart way his gummy bears.

---

## Draconian Dignitary (Diamonds Droog): the Brawlsoleum

Character: cool, lazy, precise, sadistic, a gun man. His deck holds **unlimited extra suits and guns**, so his
gimmick is that he never runs out: empty weapons get swapped for fresh ones.

| Item                          | Source        | What it does (recommendation)                                                                                                                       |
| ----------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Gray Ladies               | [wiki]        | Minions and self get ATK +1, all minion AI will coordinate this turn on as if in phase 2. On targeted enemy flinches.                               |
| Ten-Four Radio                | [wiki]        | Summons another minion and minions and self get SpAtk +1, all minion AI will coordinate this turn on as if in phase 2.                              |
| Spare Suit                    | [wiki]        | Changes into a fresh suit: clears his debuffs and statuses that are negative. Heals 10%.                                                            |
| Pistol                        | [you]         | Priority 1. Special, power 60,                                                                                                                      |
| Sniper Rifle                  | [you]         | Special Power 120. Takes a turn to charge. Cannot miss. +1 to critical hit.                                                                         |
| Assault Rifle                 | [you]         | 2-5 hits of special power 30. Accuracy 95%.                                                                                                         |
| Dual Wield Assault Rifle      | [you]         | Target 2 enemies, 2-5 hits each special power 30. Accuracy 80%.                                                                                     |
| Full-Auto Mounted Machine Gun | [you]         | Takes a turn to charge, afterwords 2 to 3 consecutive turns must use this. Special power 40. 5-15 hits, 90% accuracy. One time use start of phase 3 |
| Ultra-Violence Cuestick       | [ours]/[wiki] | Power 100. Ignores all defensive modifiers.                                                                                                         |
| Swedish Fish                  | [wiki]        | Heals 20%. Priority 2. Has 3.                                                                                                                       |

Loadouts:

- **Phase 1, Lazy:** Gray Ladies, Radio, Spare Suit, Cuestick, Pistol. Every turn a new enemy appears if there is an open spot, 60% chance its a guard, 30% chance its a agent, 10% chance its a high agent.
- **Phase 2, Analytical:** Sniper Rifle, Assault Rifle, Cuestick, Spare Suit, Swedish Fish. Every other turn a new enemy appears if an open spot is up. Start of every turn DD targets weakest enemy, but only Isabela/Alexis if she used abjourn/avenge last turn. All enemies will target that character starting then, and hitting that target will deal 1.2x damage.
- **Phase 3, All out:** Mounted Machine Gun, Dual Wield Assault Rifle, Cuestick, Pistol, Spare Suit. At the start of this phase if there are no allies to DD new ones spawn in till all slots are full. His first turn in phase 1 must be starts with mounted machine gun, moves on afterwords to other weapons. He is no longer coordinating at this point, and allies still spawn every other turn. All his attacks now get a 1.5x boost.
  In this battle you will struggle to get past the guards in time to hurt DD as he either coordinates or is attacking you. In this battle we need to get teh enemy AI right, as DD must have his own AI that makes extremely good choices on what move to use next, picking off weak enemies before they can hit him, calculating who is next, the order of who he can probably KO, and calculating how much damage he can deal. When he coordinates all the AI should work together to calculate who is the best target and how they can KO them. The other part we need to make sure we get right is that DD must also live long enough that he can use all his tricks. He needs to know when to time a new suite vs using swedish fish. We also need to get right having guards shield and thus soaking up the damage and hit from DD so that he can heal and coordinate, and DD needs to be able ot make the call when to use radio vs flinching high damage dealers eh can outspeed on phase 1. On phase 3 he just needs to pull out the big guns and have his allies soak up damage. Again the most import part is making sure guards coordinate with one another to be annoying.

---

## Hegemonic Brute (Hearts Boxcars): the Wrathtub

Character: huge, strong, not too bright, a safecracker, can unhinge his jaw, "ALWAYS ROLLS BOXCARS". His deck holds
**masses of axes, maces, war hammers and morning stars**. His gimmick: heavy weapons that **break**, and he pulls out
the next one.

| Item              | Source        | What it does (recommendation)                                     |
| ----------------- | ------------- | ----------------------------------------------------------------- |
| Spiked Club       | [wiki]        | Power 60. Accuracy 80. Lowers enemy def by 1 stage.               |
| TV Antenna        | [wiki]        | Power 90. Accuracy 95. Priority 1.                                |
| Battle Axe        | [wiki], [you] | Power 100. Accuracy 80. +1 critical hit ratio                     |
| Double Axe        | [you]         | Power 120. Accuracy 95. Takes 10% recoil damage.                  |
| Mace              | [wiki], [you] | Power 80. Accuracy 85. Lowers enemy Speed by 1 stage.             |
| War Hammer        | [wiki]        | Power 150. Accuracy 50. If the attack misses he takes 10% damage. |
| Morning Star      | [wiki]        | Power 80. Accuracy 85. Ignores enemy postive modifiers.           |
| Executioner's Axe | [ours]        | Accuracy 30. Instantly KO if enemy is hit.                        |
| Spare Hat         | [wiki]        | resets def stat and spdef stat                                    |
| WAX LIPS          | [wiki]        | Heals 20%, 3 uses. Priority 2.                                    |
| Red Cheeks        | [wiki]        | +1 to atk and +1 accuracy                                         |

Recommended loadouts:

- **Phase 1, Tough:** TV Antenna, Spare hat, Waxed Lips, Mace, battle axe. Plus his 50-damage block.
- **Phase 2, Enraged:** TV Antenna, red cheeks, waxed lips, double axe, morning star. Every attack charges first so he doesn't attack for a turn and does x2.5. Plus a 25-damage block.
- **Phase 3, Berserk:** TV Antenna, Spiked Club, Morning Star, War Hammer, Executioner's Axe. Escalating strikes: turn 1 he attacks 2 times (always the same attack), turn 2 he attacks 3 times, and so on.

HB should feel like a tank, everything about him should just make him feel like he can take on your entire group together. His AI shouldn't be as calculated at DD, but should be able to time his heals well, and make good calls on what weapons to use. He should always start with waxed lips on opening, and if he thinks he can KO someone he should use the best weapon to do so, keeping in mind their turn order. On other other hand unlike DD he shouldn't do the math on the damage range, and instead should just have some if statements that allow him to eyeball the conditions. When he gets to phase 3 if he get to turn 3 of phase 3 he should just start spaming the Executioner's Axe.

---

## Jack Noir (Spades Slick): the War Chest (?)

Character: violent, resentful, smart, hates clocks; the leader. Many of his weapons are **puns**.

| Item                                     | Source                   | What it does (recommendation)                                                                                                           |
| ---------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Cast Iron Horse Hitcher (Ace of Spades)  | [wiki]                   | His weapon of choice. Phase 3: n+1 strikes.                                                                                             |
| Occam's Razor (King of Spades?)          | [wiki]                   | Cuts through plans. Phase 2 stance: parries an attack and cuts back.                                                                    |
| Bait and Switchblade                     | [wiki]                   | Pun. Fast stab, DEF -1. Recommendation: the "switch" part also **swaps one of your stat raises onto him**.                              |
| Double-Edged Sword                       | [wiki]                   | Pun. Phase 2 stance against non-attacks. Recommendation: it also costs **him** 5% HP each use (it cuts both ways).                      |
| Rapier Wit                               | [wiki]                   | Pun. A cutting special with SP.DEF -1. Recommendation: it also **taunts**, so your next move must be an attack. That sets up his Razor. |
| Butterfly Effect Knife                   | [wiki]                   | Pun. A tiny hit (power 20) that **grows**: each later hit in the fight does +10% more, stacking. Small cause, big effect.               |
| Licorice Scotty Dogs (in his backup hat) | [wiki]                   | His candy. Heals 15%, once per phase.                                                                                                   |
| Backup Hat                               | [wiki]                   | Hides a Scotty Dog. Or: one free dodge of the next hit.                                                                                 |
| Heist Map                                | [wiki]                   | Reveals your next move. For one turn he acts as if he guessed right. A once-per-fight phase 2 trump card.                               |
| Vendetta Itinerary                       | [wiki]                   | Picks a target he holds a grudge against: the last one who hit him the hardest. +30% damage against them for the rest of the phase.     |
| Clock (smashed)                          | [ours] (he hates clocks) | Phase 3 flavour: he smashes a clock, and both sides' stat stages reset to 0. It wipes your setup and his debuffs.                       |

Recommended loadouts:

- **Phase 1, Surprise attack:** Bait and Switchblade, Rapier Wit, Butterfly Effect Knife, Backup Hat, Scotty Dogs.
- **Phase 2, The counter:** Occam's Razor, Double-Edged Sword, Heist Map, Vendetta Itinerary, Scotty Dogs.
- **Phase 3, Escalation:** Cast Iron Horse Hitcher, Butterfly Effect Knife (by now huge), Clock, Switchblade, Vendetta
  Itinerary.

---

## Questions for you

1. Should "Swap" be a boss action (one per phase), or should swaps happen only at phase changes and when an item
   breaks or empties?
2. Should we show the boss's 5 equipped items on screen, for example as 5 small cards under his HP bar? Recommended:
   it makes "loadout" readable and fits the deck-of-cards theme.
3. The regular enemies' kits (guard, agent, high agent): stay as they are, or also move to a deck of swappable items?
4. Any items on the wiki page I missed? Please paste the list or a screenshot of the Battledrobe section.
