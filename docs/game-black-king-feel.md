# Fight the Black King: feel (movement, timing, air, squads)

Rules added after the rework (`game-black-king-rework.md`). Where the two disagree, this file wins. Numbers live in `data/`.

## 1. HUD

The strife portfolio (frame art, seven cards in their pockets, the strip of chips) is the weapon display, bottom left. It
shows the keys 1 to 7, the held weapon in gold, its name, and shots left for the bow and the RPG. It must read in the comic's
680 x 425 frame. Top left, small (at most 150 px wide): Rage, then Anthem (her health is the vial over her head); under them a thin guard meter (`p.guard`, 0 to 1), and the flow pips (`p.flow`, 0 to 5) by the weapon's name.
Top right: the gear (settings), then the wave, then a small panel while a fraymotif plays.

## 2. How she carries herself

Two moods (`anims/weapons/gaits.js`, `running.js`). Proud: upright, chin up, no leaning back, whatever she carries (the ball and
chain too). Above 50% Rage every idle, walk, run and sprint is replaced by an aggressive one (`fierce*` clips). It ends below 44%.

Two paces, in `anims/weapons/running.js`. The run is an ordinary run: upright, bent arms swinging, moderate knees. The sprint is a
track sprinter's: thigh up to level, heel to the seat, a full push off the toes, big arm swings. A sprint starts with 0.55 s of
`drive` (`DRIVE`, `render/poser.js`): low and pushing, like out of the blocks. In anger the run is already driven like a sprint and
the sprint stays leaned in. The weapon is carried at its balance (`slide`) and swings with that arm. A change of pace keeps the
step where it was (`sync`, `render/animator.js`).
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
(`TUNING.aim`). In the air the lunge goes up and down too.

## 6. Timing

**The guard, as in Metal Gear Rising** (numbers in `TUNING.parry`). Push the stick toward an attacker and
click light once it has glinted red. She stops what she is doing, turns to it and stands ready until the blow is due.

- Clicked within `avenge.parryWindow` of the blow: a parry. It fills the meter. A pawn goes into its Abuse, a rook kneels (and its
  slam sends out no ring), a shot flies back.
- Clicked earlier: only a block. No damage, but no counter either, and it wears the meter (`block`, `big`, `shot`). Empty, the guard
  breaks and she reels, and it stays down until the meter is back at `TUNING.guard.back`.
- One click answers one blow, and she covers only the front (`arc`). Before the glint, or with the stick elsewhere, a click attacks.
- Shift does nothing on the ground. In the air it still stops a fall, and in Tempest Tonic it still dodges.

- **Flow.** One press as the blow lands or after it is clean: `p.flow` +1 (at most 5), more damage for each, and the next move
  comes at once. A press before the blow lands, or two presses for one blow, is mashing: flow drops to 0, the next move waits
  longer and does `TUNING.flow.sloppy` of its damage. Event `flow { n, clean }`.

Every weapon has two blocks, which take turns, and a parry of its own (`anims/weapons/blocks.js`). A small enemy's blow bounces off a block: its lunge ends there and it is thrown back (`ai.bounced`). On a small enemy the parry move plays for `TUNING.avenge.parryTime` before its Abuse starts: nothing reaches her meanwhile (`p.parrying`).

## 7. Weapons

A switch puts the old weapon away and draws the new one (`render/weaponSwap.js`, about 0.5 s; Rage makes it up to twice as fast). An attack, a hit or a dodge cuts it short and the new weapon is in her hand at once.

| Weapon | Role |
|---|---|
| Whip | The leash. One enemy at a time, from 7 m: hooks pull it in, drag it about, swing it into others and take its weapon. It knocks out like any weapon, but breaks them earlier than the others do: small ones at 45% health, big ones at 30% (`breaksAt`). Abuse reaches 7 m with it: the lash drags them in. |
| Polearm | The crowd weapon. 0.55 damage against rooks and bishops. |
| Axe | The feller. Swings are not stopped by small enemies (she takes half damage). Splits shields. **Clean Cut:** when a blow kills, fells or splits a shield, a press goes off at once, the next swing starts in half the time and reaches 3 m further (`TUNING.cleanCut`). Every heavy, late or finishing chop cuts a notch (`e.notches`). The third fells: a small one is thrown, a rook or bishop comes down for 3 s and takes 1.5 damage. 1.35 damage against big enemies. Moves no other weapon has: Clear Cut (`L L L H`, knocks over everyone round the blow), Home Run (`H H L`, bats a small one through its friends), Hatchet Job (`H L H`, throws the axe out and back, `sim/toss.js`), Undercut (sprint, then `H`). Its lunges cover 0.85 of the usual (`lunge` in `data/weapons/axe.js`). |
| Dual knife | The fastest, at arm's length: long strings on one enemy, slips behind it, and most of what it does best is in the air. |
| Ball and chain | Only by charging, one enemy, the hardest single blows. Each throw in a string charges faster, a shield breaks on any of them, and in zero gravity it takes her along, forward and down. |
| RPG | Six rockets. A blast throws hard; who lives is confused: it staggers about and swings at its own side. In zero gravity each shot is a boost. |
| Bow | Twelve arrows. Each stays where it hit, in the enemy or the wall; the dead drop theirs. F takes all within 2.4 m (`takeArrows`); an Abuse on the same button goes first. |

Rockets refill at the start of a wave. Arrows do not: she has twelve and must fetch them (a restart after her death refills both).
Fraymotifs do not use shots up.

**Shields** (`sim/shield.js`, 6 points, front only, down during its own attacks):

| Weapon | Against a raised shield |
|---|---|
| Axe | Any blow splits it and goes on into the body at full damage |
| Ball and chain | Any throw breaks it; the blow is spent |
| Whip | Lashes do nothing. Any grab (come here, hogtie, disarm, grapple) tears it off; the next one grabs the enemy |
| Dual knife | Nothing does anything, except Fan Dance (`L H L H`), which breaks it |
| Polearm | Half a point a blow, one for a heavy. Pole Vault breaks it |
| Bow, RPG | Half a point an arrow, 3 points a rocket |

**Air.** Hold heavy on a launcher and she goes up with it (`RS`). Light in the air with the stick forward is a flying attack
(`AD`): straight at the target, up or down. An attack out of a sprint leaps (`FL`). Every weapon has all three.
The ball's heavy is a charge, so there only Space held does the rise. A blow in the air holds both of them up (`TUNING.air.juggle`).

## 8. Antagonize

R plays a taunt at the locked or nearest enemy, and only when it is over does that enemy lose its temper. 13 taunts for each
weapon (`data/taunts.js`): some for any mood, some proud, some fierce (over half Rage), one for the air, two of the weapon's own. None comes
back within four. A blow on her, or any other action, breaks it off, and then nobody is angry. While it plays the calm
pawns only stare: no new attack starts (a blow already on its way still lands).

She stands still for it, also when she was running, and in zero gravity she drifts on. With nobody in range she taunts all the same,
and nobody is angry. Pressed during a swing it waits up to `TAUNT.wait` for her to be free, unless she goes on to something else.

## 9. Abuse

Ten for each weapon (`data/abuses.js`, clips in `anims/abuses/<weapon>.js` and `<weapon>2.js`); none comes back within five.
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
