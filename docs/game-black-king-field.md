# Fight the Black King: the battlefield, and the sylladex on it

What stands on the board, what comes with each wave, the cards of Alexis's sylladex in the fight, and the grist. Numbers live in `data/field.js`, `data/waves.js`, `data/cards.js` and `data/grist.js`.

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

## 3. The sylladex in the fight

Alexis's sylladex is the Switch game's: 18 slots in a ring under an XOR gate, two hands, and the Switch game's own rules (`switch/map/sylladex/binary.js`, pure functions, imported). A card comes out only while exactly one of the slots beside it is full. She starts with the Switch game's starting deck, but with free hands: the card it puts in them goes into a slot. Nothing is read from or written to a Switch save.

- **Cards on the board.** Three come down from the sky in the first wave and two in each later one, up to ten lying about; a broken statue drops one. They stand up over their place and turn, under a pink light, gold when she can take one.
- **Take one:** the Abuse button beside it (an Abuse, the axe and arrows come first; with a card in her hands the axe comes last, it can only be refused). Into the first empty slot, else into a free hand (the other way round when the modus guide on the Sylladex page is set so).
- **The row:** nothing of the sylladex is on the screen until a card goes into a slot or comes out of one. Then the row of that slot comes up from the bottom edge for 2 s, as the stats window draws it, and goes down again.
- **Full hands: fists only.** A weapon needs her hands. While a card is in them every weapon is crossed out and she fights with her bare hands (`handsFull` in `sim/hands.js`); her weapon comes back when they are empty (`CARDS.after`, or at once when she attacks). Reaching for a weapon, by key, by wheel, on the comic page or at the thrown axe, says why: HANDS FULL: FISTKIND ONLY, and how to put the card away. A blow she is still winding up or charging with a weapon is called off when a card comes into her hands, and Annihilate (the axe) is refused, though she can still Abuse a broken enemy. The two fraymotifs that are played with her weapons (Raucous Ritardando and Discordant Crescendo, `weapons` in `data/fraymotifs.js`) do not start, and cost no Anthem. Only a fraymotif's film at its end puts its weapon in her hand all the same.
- **The sylladex button** (G, LB): with a card in her hand, a tap eats it if it is food (the Switch game's `use.heal`, a share of her health) and throws it if not. With empty hands it fetches the next card the gate lets out. Held for 0.35 s it puts the card in her hand back, in a swing as soon as the swing is over, even if the button is let go by then. With no slot empty it says SYLLADEX FULL: she can only throw it, eat it or drop it.
- **Thrown cards** do 12 damage, times Rage, and lie there afterwards to be taken again. Some do more (`THROWN`): brass knuckles 34, a spare bomb explodes, spray paint confuses. A bomb and the paint are used up.
- **A jam:** when no card can come out, the deck bursts. Every card in the slots flies out onto the board and hits who it meets (18 each). That is the XOR gate, not a bug: the starting deck does it on the second fetch in a row. The Sylladex page marks what a fetch would lock before she does it.
- **The Sylladex page** (stats window) works on the same deck while the fight stands still: FETCH, USE, DROP and CAPTCHALOGUE, with the Switch game's words (`deckAction`). A dropped card lies at her feet; a jam bursts when the fight goes on.
- **No blow ever takes a card from her**, neither out of the slots nor out of her hand, and a broken guard takes none either. Whoever hits her, however hard: the cards stay where they are.

State: `world.sylladex = { deck: { slots, prevBits, hand }, nextUid, pickupTo, log, cards: [{ id, item, pos, vel, landed, since }] }`. It has dice of its own (`sylladex.rng`), so cards change nothing about what enemies do. `sim/sylladex.js`: `createSylladex`, `updateSylladex` (last in the step, it reads that step's events), `rainCards(world, n)`, `cardNear`, `takeCard`, `deckAction(world, action, args)` (its events wait for the next step, `betweenSteps` in `sim/common.js`), `nextFetch`, `fetchable`, `itemName`, `healOf`. A thrown card is a projectile with `item` and `onEnd`.

Drawn by `render/cardFx.js` (the Switch game's card art with the item's initials, also in her hand), `anims/weapons/cards.js` (her free hand: `<weapon>_cardTake`, `_cardThrow`, `_cardEat`) and `ui/sylladexHud.js` with `ui/sylladex.css` (the row; it uses the Switch page's own parts, `switch/map/sylladex/ui/binaryParts.js`, loaded when the first card lands). The page is `ui/pages/sylladex.js`.

Events: `cardLand {id, item, pos}` · `cardTaken {item, where, slot, pos}` · `cardFetched {item, slot}` · `cardStored {item, slot}` · `cardThrown {item}` · `cardEaten {item}` · `cardRefused {item, why: 'full' | 'empty'}` · `sylladexFull` · `sylladexJam {count, slots, pos}` (`slots`: what was in them) · `locked {weapon, why: 'hands' | 'missing'}` (`weapon` null: by the wheel).

## 4. Grist

Only what breaks drops grist, and on this board that is the statues; enemies never do. A broken statue bursts into Build and Marble, and each kind has a type of its own (`data/grist.js`, `sim/grist.js`): a pawn Chalk, a rook Ruby, a bishop Amethyst, a knight Cobalt. It bounces, lies there, and flies to her by itself once she is within 5 m. No button takes it, and nothing takes it from her. The types, their icons and the most she can hold (5000 of each) are the Switch game's (`switch/map/mapGrist.js`); a piece she has no room for stays where it is.

She starts with what the comic gives her at this page (`?grist=`) and 50 Build, as in the Switch game. What she holds outlives her death; RESET GAME starts over. It pays for nothing in this fight.

It shows in three places: for a moment at the bottom right when she takes some (`ui/gristHud.js`), on the Grist page, and in the comic page's grist counter (the blood theme's sprite, `ui/pageSprites.js`). The same file keeps the comic page's sylladex (the doom theme's sprite) at the deck she has in the fight, and that sprite's buttons work on it.

State: `world.grist = { held: { build, amber, ... }, pieces: [{ id, grist, amount, pos, vel, landed, since, speed }], nextPiece, rng }`; `speed` is null until a piece flies to her. It has dice of its own, as the sylladex has. Events: `gristDrop {pos, count}` · `gristTaken {grist, amount, held, pos}` (never a field called `type`: that is the event's own). Drawn by `render/gristFx.js`, one instanced mesh for each type.

## 5. Trying it

`?scene=sylladex` (eight cards, three pawns), `?scene=wave-<n>` (its hills and statues too), `?scene=grist` (what every kind of statue drops), `?scene=empty`. Tests: `npm run test:king -- field`, `-- sylladex`, `-- deck-page` (the page's buttons), `-- hands`, `-- waves`, `-- grist`, `-- page-sprites`.
