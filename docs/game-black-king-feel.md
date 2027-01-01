# Fight the Black King: feel (movement, timing, air, squads)

Rules added after the rework (`game-black-king-rework.md`). Where the two disagree, this file wins. Numbers live in `data/`.

## 1. HUD

The strife portfolio (frame art, seven cards in their pockets, the strip of chips) is the weapon display, bottom left. An
eighth card, her bare hands (key 8), is dealt only while a weapon is missing; the missing one is crossed out (all seven while a card is in her hands). It
shows the keys, the held weapon in gold, its name, and shots left for the bow and the RPG. It must read in the comic's
680 x 425 frame. Top left, small (at most 150 px wide): Rage, then Anthem (her health is the vial over her head); under them a thin guard meter (`p.guard`, 0 to 1), and the flow pips (`p.flow`, 0 to 5) by the weapon's name.
Top right: the gear (settings), then the wave, then a small panel while a fraymotif plays. Nothing of the sylladex: its row comes up from the bottom edge when a card goes in or out (`ui/sylladexHud.js`).
A button that does something new gets a **cue** (`motifCue`, `ui/hud.js`): its key and a verb, huge in the middle for 3 s when the fraymotif starts, then
small at the bottom, and pulsing when it is the moment (DODGE while anybody is attacking her, ANNIHILATE when it can be paid for). In a finale it names the last deed (`ARMED_TEXT`), and the Abuse prompt goes. Without the Rage for a dodge, pressing it says NO RAGE TO DODGE.

## 2. How she carries herself

Two moods (`anims/weapons/gaits.js`, `running.js`). Proud: upright, chin up, no leaning back, whatever she carries (the ball and
chain too). Above 50% Rage every idle, walk, run and sprint is replaced by an aggressive one (`fierce*` clips). It ends below 44%.

Two paces, in `anims/weapons/running.js`. The run is an ordinary run: upright, bent arms swinging, moderate knees. The sprint is a
track sprinter's: thigh up to level, heel to the seat, a full push off the toes, big arm swings. A sprint starts with 0.55 s of
`drive` (`DRIVE`, `render/poser.js`): low and pushing, like out of the blocks. In anger the run is already driven like a sprint and
the sprint stays leaned in. The weapon is carried at its balance (`slide`) and swings with that arm. A change of pace keeps the
step where it was (`sync`, `render/animator.js`).
**Standing about** (`IDLE` in `data/visuals.js`, `stand` in `render/poser.js`): after 6 s she fidgets with the weapon in her hand, one fidget for each
weapon and mood (`anims/weapons/fidgets.js`). When her Rage has begun to drain (10 s without hitting anyone) and she has stood still for 2 s, she slumps instead,
the weapon hanging, until she moves. Her storm thins out as the Rage goes.

Sprinting costs `TUNING.ninja.rage` a second and needs Rage. When it runs out the run ends, and it takes a fresh press to start again.

## 3. Walls and ceiling

- Sprint into a wall: she runs up it. Without sprinting: push toward it and press Space, or hold Space in the air.
- On a wall or ceiling she walks round every inside corner by herself: wall to ceiling, wall to wall, wall to floor.
- Space jumps off and comes back. Space held pushes off and drops her upright.
- **Normal gravity comes back by itself** once her feet are within 1.1 m of the floor and she is not on her way up (`homeGravity`, `sim/gravity.js`):
  walking along a wall just over the floor, or standing there, sets her down. No jump needed.
- Steering uses the view as it will be once it has rolled over, so "forward" keeps carrying her the way she was going.

## 4. Zero gravity

Double tap Space and hold: she keeps the speed she has. From a standing jump that is straight up. From a running jump it is
forward and up. Nothing is added. The same double tap again stops her.

Attacks there only turn her (`sim/attackMotion.js`): no lunge, no slipping behind. What does move her:

- **A rocket** throws her along its recoil at a sprinter's speed (`drift.rocket`, `driftRecoil`), whatever she was doing in that
  direction. The next one adds to it, up to `drift.maxSpeed`. No Rage is spent, and the picture shows it like a sprint (`rushes`).
- **The ball and chain** takes her along with every throw, always forward and down (`haul` in
  `data/weapons/ballAndChain.js`: 8 m/s after a quick charge, 14 after a full one, at least 30 degrees under level). She dives
  straight at an enemy further below, and stops in front of it. A throw always costs height, so she cannot stay up on it.
- **The whip** hooks and swings (`sim/tow.js`). Slams (a negative `lift`) and hops still move her as well.

## 5. Targeting

A press turns her at once, all the way round if need be. Order: the lock; the enemy the stick points at (camera-relative);
the one she is already on; the nearest. She keeps turning to it during the start-up, and lunges further if it is out of reach
(`TUNING.aim`). In the air the lunge goes up and down too. She stops at three quarters of the move's reach, or at `near` metres from
the body when a weapon or a move has it: fists, knees and elbows must touch.

## 6. Timing

**The guard, as in Metal Gear Rising** (numbers in `TUNING.parry`). Push the stick toward an attacker and
click light once it has glinted red. She stops what she is doing, turns to it and stands ready until the blow is due.

- Clicked within the weapon's own window of the blow (`guard.window`, section 7): a parry. It fills the meter. A pawn goes into its Abuse, a rook kneels (and its
  slam sends out no ring), a shot flies back.
- Clicked earlier: only a block. No damage, but no counter either, and it wears the meter: the weapon's `guard.cost`, more for a big enemy's blow, little for a shot (`TUNING.parry`). Empty, the guard
  breaks and she reels, and it stays down until the meter is back at `TUNING.guard.back`.
- One click answers one blow, and she covers only the front (`arc`). Before the glint, or with the stick elsewhere, a click attacks.
- In Tempest Tonic, and only there, Shift (or B) dodges, on the ground and in the air, at any time and out of anything, and gets her out of the way of every attack under way, whichever way she faces (3 Rage; with less she cannot, and the HUD says NO RAGE TO DODGE; free in debug mode). In the air holding it slows the fall, in every fight.

- **Flow.** One press as the blow lands or after it is clean: `p.flow` +1 (at most 5), more damage for each, and the next move
  comes at once. A press before the blow lands, or two presses for one blow, is mashing: flow drops to 0, the next move waits
  longer and does `TUNING.flow.sloppy` of its damage. Event `flow { n, clean }`.

Every weapon has two blocks, which take turns, and a parry of its own (`anims/weapons/blocks.js`). A small enemy's blow bounces off a block: its lunge ends there and it is thrown back (`ai.bounced`). On a small enemy the parry move plays for `TUNING.avenge.parryTime` before its Abuse starts: nothing reaches her meanwhile (`p.parrying`).

## 7. Weapons

A switch puts the old weapon away and draws the new one (`render/weaponSwap.js`, about 0.5 s; Rage makes it up to twice as fast). An attack, a hit or a dodge cuts it short and the new weapon is in her hand at once.

117 named combos (`data/combos.js`). One job for each weapon:

| Weapon | Combos | Role |
|---|---|---|
| Whip | 18 | The leash. One enemy at a time, from 7 m: hooks pull it in, drag it about, swing it into others and take its weapon. It knocks out like any weapon, but breaks them earlier than the others do: small ones at 45% health, big ones at 30% (`breaksAt`). Abuse reaches 7 m with it: the lash drags them in. |
| Polearm | 16 | The crowd weapon: Round Up drags them all in, Pogo goes up with them. 0.55 damage against rooks and bishops. |
| Axe | 17 | The feller. The hardest hits, and every combo wounds (below). Splits shields. Poor at closing in: its lunges cover half of the usual (`lunge`), so she throws it instead. **Clean Cut:** when a blow kills, fells or splits a shield, a press goes off at once, the next swing starts in half the time and reaches 3 m further (`TUNING.cleanCut`). |
| Dual knife | 16 | The fastest, at arm's length: long strings on one enemy, slips behind it (and round its shield). Lifts nobody and drops nobody (`keeps`): a blow stops whoever is in the air where it is (`TUNING.air.keep`), until another weapon pushes it; rooks and bishops are left alone. She stays up too, so another weapon does the launching. Back + heavy and Elevator take only her up. Tall Order runs up a rook, Hitchhiker holds on in zero gravity. |
| Ball and chain | 15 | Only by charging, one enemy, the hardest single blows. At full charge the only weapon that can knock out an unbroken enemy in one. Each throw in a string charges faster, and in zero gravity it takes her along, forward and down. Short Leash and Swing By bring her and the enemy together. |
| RPG | 10 | Six rockets, and only rockets. A blast throws hard; who lives is confused: it staggers about and swings at its own side. In zero gravity each shot is a boost. Like the bow it never holds her up in the air (`falls`). |
| Bow | 10 | Twelve arrows, and only arrows. It never holds her up in the air (`falls`): she drops as always while she draws and shoots, and only zero gravity keeps her there. Each stays where it hit, in the enemy or the wall; the dead drop theirs. F takes all within 2.4 m (`takeArrows`); an Abuse on the same button goes first. |
| Bare hands | 14 | What is left when a weapon is missing (below). The weakest of all. |

Rockets refill at the start of a wave. Arrows do not: she has twelve and must fetch them (a restart after her death refills both).
Fraymotifs do not use shots up. Heavy on the bow and the RPG is one quick, weak bash (`H1`), good for making room; a shot after it is
Point Blank or Danger Close.

**Bare hands** (`sim/hands.js`, `HAND` in `data/weapons.js`; `WEAPON_ORDER` stays the seven she can choose). When she throws the axe,
or lets go of the last arrow or rocket, the string goes on with her hands. The missing weapon is locked (event `locked`) until she has
ammo or the axe again; then she holds it again by herself, once a string is over. Her other weapons can be chosen all the while.
With a card of her sylladex in her hands no weapon can be chosen at all ([`game-black-king-field.md`](game-black-king-field.md) section 3).
No launcher of its own: only Uppercut (`L L L`, wait, `H`) lifts, and whom she hits in the air drops sooner (`float`).

**The thrown axe** (`sim/throwAxe.js`, `world.axe`). Axe Me Anything: hold heavy and let go. It flies 18 m, sticks in the first enemy
it hits and stays there; off a dead one, or after a miss, it lies on the floor. The Abuse button beside it takes it back, and out
of a living enemy that is a blow: Give It Back. Light beside the stuck axe hammers it in: Nail It, which starts all its wounds over.
A fraymotif calls it back to her hand, and so does a restart after her death. On the floor a gold ring lies round it; in someone, a
glint shows at the end of the handle.

**Wounds** (`sim/feller.js`, `TUNING.wounds`), 10 s, rooks and bishops too. Three marks over the head show them.

| Wound | From | What it does |
|---|---|---|
| Legs | light strings and sprints | half speed, no leaps or charges |
| Arms | light into heavy | half damage |
| Armour | heavy strings | takes 1.5x from every weapon |

All three at once: it comes down for 3 s and takes 1.5x (`felled`).

**Stuns** (`daze`): four combos of the axe and one of every other weapon. A rook or a bishop is stunned half as long (`MOVES.dazeFactor`).

| Weapon | Stuns |
|---|---|
| Axe | Stump 2.2 s, Splitting Headache 1.6 s, Deadfall 1.4 s, Shoulder Check 1.2 s |
| Others | Hogtie 1.8, Anchor 1.8, Pincushion 1.6, Hold This 1.5, Quick Nock 1.4, Headbutt 1.2, Pole Vault 1 |

The other moves only open for a Link. **Confusion** comes from two things: breaking an enemy, and a rocket.

**Guard of each weapon** (`guard` in `data/weapons/<id>.js`): the parry window before the blow, and what a block takes off the meter.

| Weapon | Window | Block costs |
|---|---|---|
| Dual knife, axe | 0.18 s | 30% |
| Whip, polearm | 0.16 s | 35% |
| Bow, RPG | 0.13 s | 40% |
| Ball and chain | 0.10 s | 50% |
| Bare hands | 0.08 s | 60% |

**One move breaks, the next one knocks out** (`damageEnemy` in `sim/combat.js`). Whatever Rage, Timing, wounds and Links make of it, no
single move takes an enemy from unbroken to dead: it breaks it, leaves it a tenth of its health (`TUNING.abuse.spare`) and so opens it
for an Abuse. That holds for all blows of the move, its throw, its shots and its blast. Two exceptions: the ball and chain at
**full** charge (`crush`), which may crush an unbroken enemy, and the fraymotifs. `tests/spare.test.mjs` tries every move on every enemy at x4.

**Shields** (`sim/shield.js`, 6 points, front only, down during its own attacks):

| Weapon | Against a raised shield |
|---|---|
| Axe | Any blow splits it and goes on into the body at full damage |
| Ball and chain | Two throws |
| Whip | Lashes and a single heavy do nothing. Six combos tear it off (Come Here is the shortest); the next grab gets the enemy |
| Dual knife | Nothing does anything, except Fan Dance (`L H L H`), which breaks it. Or Backstab: she slips round it |
| Polearm | Half a point a blow, one for a heavy. Pole Vault breaks it |
| Bow, RPG | Half a point an arrow, 3 points a rocket. Point Blank and Danger Close break it |
| Bare hands | Blows do nothing. Give Me That (`L H L H`) tears it off |

**Air.** Hold heavy on a launcher and she goes up with it (`RS`; not with the bow, the RPG and the knives). Light in the air with the stick
forward is a flying attack (`AD`): straight at the target, up or down. An attack out of a sprint leaps (`FL`), and heavy out of a
sprint is a move of its own (`X1` or the like). The ball's heavy is a charge, so there only Space held does the rise. A blow in the
air holds both of them up (`TUNING.air.juggle`). The knives have no slam and never bring her down, but for the flying attack. **A slam falls until it lands**, from any height, never counts as a fall, and
light after it carries on into the ground string.

## 8. Antagonize

R plays a taunt at the locked or nearest enemy, and only when it is over does that enemy lose its temper. 13 taunts for each
weapon (`data/taunts.js`): some for any mood, some proud, some fierce (over half Rage), one for the air, two of the weapon's own. None comes
back within four. A blow on her, or any other action, breaks it off, and then nobody is angry. While it plays the calm
pawns only stare: no new attack starts (a blow already on its way still lands).

She stands still for it, also when she was running, and in zero gravity she drifts on. With nobody in range she taunts all the same,
and nobody is angry. Pressed during a swing it waits up to `TAUNT.wait` for her to be free, unless she goes on to something else.

## 9. Abuse

Ten for each weapon, five for her bare hands (`data/abuses.js`, clips in `anims/abuses/<weapon>.js` and `<weapon>2.js`); none comes back within five.
**Nobody attacks during an Abuse.** Every enemy on its feet drops what it is doing, also in mid wind-up, and looks on; for a
moment after it nobody strikes either (`ACTS.afterWatch`).

## 10. The squad

- **Fear** lasts longer: flight 5 s, then 3 to 4.5 s cowering at a distance. A living leader halves it. Only the death of a rook,
  bishop or lead pawn causes it.
- **Pawns** are timid. Faced, they back off and circle. They creep in when she is turned away, in the middle of an attack on
  someone else, or in an Abuse. They strike when they have an opening, when ordered, or after waiting a long time.
- **Ranged pawns** look for cover: a big ally, a shield, or simply a body between them and her. They shoot from it. When she
  looks at them and comes closer, or aims at them, they run for the next cover.
- **Lead pawns** stay behind the line and call orders, each with a gesture: *surround*, *rush* (two or three together),
  *cover* (shields in front of the shooters) and *hold*. Without a leader nobody gives any.

What it feels shows (`e.mood`, clips in `anims/foesSquad.js`): *wary* at a distance, *sneak* when creeping in, *duck* in cover, *scurry* when hunted.
