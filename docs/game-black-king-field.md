# Fight the Black King: the battlefield, and the sylladex on it

What stands on the board, what comes with each wave, and the cards of Alexis's sylladex in the fight. Numbers live in `data/field.js`, `data/waves.js` and `data/cards.js`.

## 1. The board

A black and white marble chessboard, 128 x 128 m (`TUNING.arena.half` 64) with walls 28 m high. The squares are 4 m (`FLOOR.tile`). The floor is at y 0; everything that stands on it adds height. The middle (`OPEN`, 21 m round the centre) and the strip along the walls stay flat.

**The one rule for height:** `groundAt(world, x, z)` in `sim/ground.js` is the height of the floor. The sim, the camera, effects and debris all ask it. `render/hills.js` has the same sums in GLSL: `drape(material)` lifts a flat mesh onto the hills (its own y is the height over the floor) and `syncHills(world)` hands the hills over once a frame. **Change one and change the other.** Anything flat on the floor (a ring, a shadow, a crack) needs `drape`, or it cuts into a hill.

| Thing | What it does |
|---|---|
| Hills (`HILLS`, 8) | Smooth mounds with a flat top, 2 to 4.2 m high. Each stands in some waves only (`up`): in the break before a wave some rise and others sink, so the board changes. No steeper than 0.4 x (foot - top), feet not overlapping |
| Statues (`STATUES`, 8) | Chess pieces of cracked marble. They stop bodies and shots, so they are cover, until 60 damage breaks them: her heavy blows, rockets, every blast that reaches them, thrown cards, somebody thrown into one, a charging rook (at once). A broken one drops a card, leaves blocks, and is back three waves later |
| Launch pads (`PADS`, 4) | Gold spirographs. Whoever runs onto one is thrown up at 17 m/s |

`sim/field.js`: `createField`, `layoutFor(world, n)` (the hills and statues of wave n), `updateField`, `keepOut` (pushes a body out of a statue), `statueHit(world, a, b, r)` (the first statue on a line), `hurtStatue`, `strikeStatues`, `standing(world)`. Drawn by `render/skaia/arena.js` (floor and hills) and `render/fieldFx.js` (statues, blocks, pads, dust). `render/viewLine.js` keeps the camera in front of hills and statues.

## 2. Waves

| Wave | Who |
|---|---|
| 1 to 3 | Pawns, from wave 2 with a lead pawn |
| 4, 5 | Shield pawns, then ranged pawns |
| 6, 7, 8 | A rook, a bishop, then all kinds at once |
| 9 | Two rooks and a lead pawn's squad |
| 10 | Two bishops behind three ranged pawns |
| 11 | 16: two squads, four shields, a rook, two ranged |
| 12 | 20: two rooks, two bishops and everybody else |

No more than 12 (`maxActive`) are on the board at once: in waves 11 and 12 the rest come in as the others fall.

## 3. The sylladex in the fight (a test)

Alexis's sylladex is the Switch game's: 18 slots in a ring under an XOR gate, two hands, and the Switch game's own rules (`switch/map/sylladex/binary.js`, pure functions, imported). A card comes out only while exactly one of the slots beside it is full. She starts with the Switch game's starting deck. Nothing is read from or written to a Switch save.

- **Cards on the board.** Three come down from the sky in the first wave and two in each later one, up to ten lying about; a broken statue drops one. They stand up over their place and turn, under a pink light, gold when she can take one.
- **Take one:** the Abuse button beside it (an Abuse, the axe and arrows come first). Into a free hand, else into the first empty slot.
- **The sylladex button** (G, LB): with a card in her hand, a tap eats it if it is food (the Switch game's `use.heal`, a share of her health) and throws it if not. With empty hands it fetches the next card the gate lets out. Held for 0.35 s it puts the card in her hand back.
- **Thrown cards** do 12 damage, times Rage, and lie there afterwards to be taken again. Some do more (`THROWN`): brass knuckles 34, a spare bomb explodes, spray paint confuses. A bomb and the paint are used up.
- **A jam:** when no card can come out, the deck bursts. Every card in the slots flies out onto the board and hits who it meets (18 each). The widget says JAMS! when the next fetch would do that. The starting deck jams on its first card: that is the XOR gate, not a bug.
- **Hard blows** shake cards loose: one from 20 damage, two from 34, one when her guard breaks. The one in her hand goes first.

State: `world.sylladex = { deck: { slots, prevBits, hand }, nextUid, cards: [{ id, item, pos, vel, landed, since }] }`. It has dice of its own (`sylladex.rng`), so cards change nothing about what enemies do. `sim/sylladex.js`: `createSylladex`, `updateSylladex` (last in the step, it reads that step's events), `rainCards(world, n)`, `cardNear`, `takeCard`, `nextFetch`, `fetchable`, `itemName`, `healOf`. A thrown card is a projectile with `item` and `onEnd`.

Drawn by `render/cardFx.js` (the Switch game's card art with the item's initials), `anims/weapons/cards.js` (her free hand: `<weapon>_cardTake`, `_cardThrow`, `_cardEat`) and `ui/sylladexHud.js` with `ui/sylladex.css` (bottom right: the slots, the hands, and what the button does now; away in an Abuse, in blade mode and in a fraymotif's ending). The menu's Sylladex page shows the fight's deck; an action there only answers which button does it in the fight.

Events: `cardLand {id, item, pos}` · `cardTaken {item, where, slot, pos}` · `cardFetched {item, slot}` · `cardStored {item, slot}` · `cardThrown {item}` · `cardEaten {item}` · `cardRefused {item, why: 'full' | 'empty'}` · `sylladexFull` · `sylladexJam {count, pos}` · `cardsLoose {count}`.

## 4. Trying it

`?scene=sylladex` (eight cards, three pawns), `?scene=wave-<n>` (its hills and statues too), `?scene=empty`. Tests: `npm run test:king -- field`, `-- sylladex`, `-- waves`.
