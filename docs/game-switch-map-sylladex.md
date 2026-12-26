# Switch: sylladexes (array + binary + logic gate fetch modi)

Every character's fetch modus is three modi combined: **array + binary + their gate**, so each carries three modus cards (array, binary, and the gate). Isabela carries her **cookbook** (the canon recipe modus, `RecipeModus.png`) in place of the array: **recipe + binary + AND**. Every playable character's captchalogue deck is a **binary ring**: a ring of slots, each with an item and one **bit**. A logic **gate** decides which slots can be **fetched**. Each character has their own gate (NOT, AND, OR, NOR, XOR, XNOR, NAND or BUFFER), and one engine runs them all. The old modi (array, stack, queuestack, tree, encryption, wallet, memory, miracle and the pair modus) are gone.

Design decisions (from the user):

- A slot's **bit is 1 when it holds a card and 0 when it is empty**. So the bits are always a map of which slots are full. A card's fetchability depends on its **neighbours' bits**, never on its own bit (the one exception is the grace, below). Bits change only as a side effect of a deck action (a captchalogue, a fetch, a swap). There is no free toggle.
- **Jams.** A player-made lock is not allowed: when a deck holds cards and none of them can be fetched, the sylladex **jams** and every card in it spills onto the floor at the character's feet (see "The jam").
- What a gate refuses to fetch is **locked**: it can't be given (quest `give_item` steps, the amulet hand-over), and its **passive power does not work** (the Ability Amulet only powers Austine's seal reading and Chloe's heal while it is in the holder's hand, not in a slot even if fetchable).
- Everyone **starts with a few items**, and can pick more up on the map, deliberately or by choice.
- Nothing is ever lost. A card that cannot fit in the deck or the hands **drops on the floor** at the character's feet, unless the action can simply be refused (a map pickup).

## Files

Engine (pure, no DOM, no GameState):

- `map/sylladex/modi.js`: the tables. `SYLLADEX_MODUS` (every character is `binary`), `SYLLADEX_GATE` (character to gate), `SYLLADEX_GRID` (each character's grid: `cols` and `rows`), `SYLLADEX_CAPACITY` (the ring length, cols x rows), `sylladexGrid(name)` (the grid of a name), `HAND_SIZE` (2), `SYLLADEX_PALETTES` (each gate's frame, shade and ink).
- `map/sylladex/binary.js`: the rules. The gates' truth tables (`RULES`), `slotCheck` (inputs, output, fetchable, reason; the grace), `fetchSlot`, `placeCard` (captchalogue and swap), `takeFromHand`, `captchalogueFromHand`, `pickup` (the getting-items rule), `seed` and `occupancyBits`, `startDeckOf` (a start deck from a start list), `isJammed` and `jamDeck` (the jam), `fetchChanges` (the unlock and lock lists), `logLine`.
- `map/sylladex/checkBinaryModus.mjs`: the checker (see "Checks").

State and the `GameState` side:

- `map/sylladex/sylladexState.js`: `sylladexMethods`, mixed into `GameState`: the decks (`sylladexMetaFor`, `deckOf`, `commitDeck`), `sylladexView`, `sylladexAction`, `sylladexPreview`, `captchalogue` (the getting-items rule), `canFetch`, `fetchBlockReason`, `canUseItem`, `takeCardOut`, `removeFromInventory`, the start decks, the save load and the old-save migration (`migrateDeck`, `restoreDeck`), and the drop and spill (`dropFloorItem`, `sylladexDropSpot`).
- `map/sylladex/items.js`: the item catalogue (names, descriptions, heal, JUJU) and each character's starting deck (`START_DECKS`: the slots by index, and the hand).
- `map/pairDeck.js`: Isabela's side (`pairDeckMethods`). Her tokens are the items of her binary deck. It keeps the method names the Alchemizer, potions, battle and the axe move call (`sylladexCards`, `isPaired`, `pairedCount`, `pairedTokens`, `lonelyItems`, `usablePotion`, `addSylladexCard`, `removeSylladexCard`, `usePotionCard`, `setPotionCount`, `usePairItem`, `moveAxeToSpecibus`, ...), reimplemented on the ring. `pairsView()` is `[]`.
- `map/mapAlchemy.js`: `KIT_ITEMS`, `CRAFTED_ITEMS`, `FOUND_ITEMS`, `RECIPES`, `findRecipe`, `tokenName`, `tokenPic`, the alchemy methods.
- `map/mapAlchemizerPages.js`: the Alchemizer window's pages (Punch Designix, Alchemiter) that use her fetchable cards.
- `map/mapFloorItems.js`: floor items: seeding, SPACE pickup, drop spot, the drawing.
- `map/floors/base.js`, `east.js`, `west.js`: the floors' `items` lists (the found cards' places).
- `map/checkMapChecks.mjs` (`checkFloorItems`): checks the floor item list; run by `checkMap.mjs`.
- `map/mapQuestLogic.js`, `dialogue/dialogueAmulet.js`: the give gating (`canFetch`).
- `map/mapStrifeBridge.js` (`sylladexSnapshot`): the deck as the website's sylladex sprite reads it (see "The page").

Page (the Sylladex area of the character window, E):

- `map/mapItemsPages.js`: the host; calls `sylladexPageFor(charId)`.
- `map/sylladex/ui/index.js`: `sylladexPageFor(charId)`. Every character gets `binaryPage.js`.
- `map/sylladex/ui/binaryPage.js`: the page (the scene, the deck, the hands, the status and log, the modus guide (`ui/modusGuide.js`, one page per modus card), the cookbook).
- `map/sylladex/ui/binaryParts.js`: the page's pieces: the slot and hand cards, the empty box, the gate line, the wire layer, the truth table, the backs.
- `map/sylladex/ui/kit.js`: the shared look: captchalogue cards (`captchaCard`), the page frame (`pageFrame`), the modus badges (`modusBadge`), pixel buttons (`pixelButton`) and the palettes (`PALETTES`). See "Look".
- `css/switch-sylladex-binary.css`: the page (class prefix `syl-bin-`). `css/switch-sylladex-kit.css`: the look (`syl-kit-`). Both are linked in `index.html`, kit first.

Art and tools:

- `images/sylladex/`: the sylladex art. See "Look".
- `tools/sylladex-art/build.mjs` (with its `README.md`): rebuilds the gate art from the canon array art.

Debug and tests:

- `debug/sylladex-kit-preview.html` (+ `sylladexKitPreview.js`): draws every card, palette and badge, and a sample binary page over a dummy deck. See "Look".
- `tools/switch-test/lib/suites.mjs`, suite `modus`: runs the checker. `tools/switch-test/lib/suitesAlchemy.mjs`, suite `alchemy`: Isabela's alchemy and her page's USE (see "Checks").

## Who has what

| Character | Gate | Classpect | Grid (cols x rows) | Deck (slots) | Frame / shade / ink |
|---|---|---|---|---|---|
| Opal | NOT | Knight of Space | 4 x 2 | 8 | `#0f8b8d` / `#0a5c5e` / `#ffffff` (deep teal) |
| Isabela | AND | Sylph of Blood | 7 x 4 | 28 | `#e0607a` / `#a8435a` / `#ffffff` (warm rose) |
| Tyson | OR | Page of Doom | 5 x 2 | 10 | `#f0aa38` / `#b47a22` / `#ffffff` (soft amber) |
| Chloe | NOR | Rogue of Life | 5 x 2 | 10 | `#8a6cb4` / `#5f4a80` / `#ffffff` (muted violet) |
| Alexis | XOR | Thief of Rage | 6 x 3 | 18 | `#ff1f5a` / `#a80f3c` / `#ffffff` (hot magenta-red) |
| Austine | XNOR | Mage of Mind | 7 x 4 | 28 | `#5878c2` / `#3c548a` / `#ffffff` (slate blue) |
| Nicholas | NAND | Prince of Light | 8 x 3 | 24 | `#e6d79a` / `#a8995c` / `#3d3415` (pale gold) |
| Victor | BUFFER | Bard of Time | 6 x 2 | 12 | `#8ea38a` / `#5f725c` / `#ffffff` (ash grey-green) |

The grid rule: **columns = the letters in the name; rows = the vowels in the name, counting a, e, i, o, u and y** (Y counts, so Tyson is 5 x 2). The deck size is columns x rows. `sylladexGrid(name)` computes it, and `SYLLADEX_GRID` holds the eight. The table is `SYLLADEX_GATE`, `SYLLADEX_CAPACITY`, `SYLLADEX_GRID` and `SYLLADEX_PALETTES` in `map/sylladex/modi.js`. The hand holds `HAND_SIZE` (2) cards for everyone.

## The rules

### The deck

A deck is a ring of `N` slots (`N` is the capacity: the grid's columns x rows). Each slot is `{ item, bit, uid, restrictedTo? }`: `item` is `null` when the slot is empty, `bit` is 0 or 1, and `uid` is the card's id. The bit belongs to the **slot**, not to the item.

- **Ring order** is the grid's reading order: left to right, row by row (the end of a row leads to the start of the next; the last slot wraps to slot 0). `left(i) = (i - 1 + N) % N`, `right(i) = (i + 1) % N`. The grid is only how it looks; neighbours are by ring position, and the ring wraps (slot 0's left neighbour is the last slot).
- **Prev bits.** Before every deck action the bits are copied into `prevBits`. Only BUFFER reads it.
- **Bit = occupancy.** Every slot's bit is 1 when it holds a card and 0 when it is empty. A new deck starts with 0 on every empty slot and 1 on every filled one. A save reload recomputes the bits from the occupancy (`restoreDeck`, `migrateDeck`).
- An empty slot is never fetchable, but its bit (0) still feeds its neighbours.
- **The grace.** There is no free slot: slot 0 follows its gate like any slot. Instead, while a deck holds no more cards than its **grace**, every card in it is fetchable, wherever it sits. `GATE_MIN_CARDS` (`binary.js`) is the fewest cards for which some arrangement lets a card pass its gate rule, found by brute force in the checker: NOT 1, AND 3, OR 2, NOR 1, XOR 2, XNOR 1, NAND 1, BUFFER 2. `graceOf(gate)` = `max(1, GATE_MIN_CARDS - 1)`: NOT, NOR, XNOR and NAND 1 card, OR, XOR and BUFFER 1, AND 2. Past the grace the gate decides, as always. A card's gate line says so while the grace holds: "free while the deck holds 1 card: NOT needs 1 to work."

### The deck actions

Every bit change is a side effect of one of these. Each sets the slot's bit from the occupancy and first snapshots `prevBits` (the bits before the action):

- **Captchalogue** `(item, i)` into an **empty** slot: the item goes in and the slot's bit becomes **1**.
- **Fetch** `(i)`: the slot must be occupied and fetchable. The item leaves the slot (into a hand, or straight out to be used, dropped or given) and the slot's bit becomes **0**.
- **Swap** `(item, i)`: only when the deck is **full**. The new item goes into slot `i` (any slot, fetchable or not), the slot's old item goes to a hand (or, when both hands are full, to the floor at the character's feet), and the bit **stays 1**. The action log says `bit stays 1`.

Hand actions are not deck actions: use, drop, give and taking a card out of a hand change no bit and do not touch `prevBits`.

### The gates

`L` is the bit of the left neighbour, `R` of the right neighbour. A one-input gate reads `L` only; BUFFER reads the left neighbour's bit from one action ago (`prevL`).

| Gate | Fetchable when | Truth (L, R -> out) | Reason text when locked |
|---|---|---|---|
| NOT | `L == 0` | `L`: 0 -> 1, 1 -> 0 | "NOT needs the slot before it empty: [3] holds a card." |
| AND | `L == 1 && R == 1` | 11 -> 1, else 0 | "AND needs both neighbours to hold cards: [1] is empty, [2] holds a card." |
| OR | `L == 1 \|\| R == 1` | 00 -> 0, else 1 | "OR needs a neighbour that holds a card: [1] is empty, [2] is empty." |
| NOR | `L == 0 && R == 0` | 00 -> 1, else 0 | "NOR needs both neighbours empty: [1] is empty, [2] holds a card." |
| XOR | `L != R` | 01, 10 -> 1 | "XOR needs one neighbour full and the other empty: ..." |
| XNOR | `L == R` | 00, 11 -> 1 | "XNOR needs both neighbours full or both empty: ..." |
| NAND | `!(L == 1 && R == 1)` | 11 -> 0, else 1 | "NAND needs a neighbour that is empty: ..." |
| BUFFER | `prevL == 1` | the left neighbour's bit one action ago | "BUFFER needs [n] to have held a card one action ago: it did not." |

The player-facing rules, in full words (`GATE_RULE` in `ui/binaryParts.js`, and the website's `GATES`): NOT "a card can be fetched when the slot before it is empty"; AND "... when both neighbours hold cards"; OR "... when a neighbour holds a card"; NOR "... when both neighbours are empty"; XOR "... when one neighbour is full and the other empty"; XNOR "... when both neighbours are full or both are empty"; NAND "... unless both neighbours hold cards"; BUFFER "... when the slot before it held a card one action ago". The grace is the exception: while the deck holds no more cards than its grace, every card is fetchable.

A slot's own bit never decides its own fetchability. `gs.sylladexView` gives each slot its `inputs`, `output`, `fetchable` and `reason`; `fetchBlockReason(char, item)` gives the reason for the item's first holder.

### The hand

The hand holds `HAND_SIZE` (2) cards. A fetched card goes to a free hand. A fetch is refused when both hands are full: "Both hands are full. Use, drop or captchalogue something first." From the hand a card can be:

- **Used**, if the item has a use (snacks heal the holder on the map). Healing is `use.heal` times the holder's max HP, capped at max.
- **Dropped** onto the floor at the character's feet.
- **Given**, by talking to the recipient (`give_item` quest steps, the amulet hand-over).
- **Captchalogued** back into a chosen slot: an empty slot, or any slot when the deck is full (a swap; the old card goes back to a hand).

### Getting items

Map pickups (SPACE), chests, quest rewards and alchemy results enter the deck by the **getting-items rule** (`pickup` in `binary.js`, `captchalogue` in `sylladexState.js`):

1. Into the **first empty slot** in ring order (a captchalogue: its bit becomes 1). This is the default. The character's modus card can switch it to a free hand first (`pickupTo: 'hand'`, saved).
2. Else into a free hand.
3. Else: a map pickup is refused ("Sylladex and hands are full."). Anything that cannot be refused (a chest, a quest reward, an alchemy result) drops onto the floor at the character's feet (`dropPosition`, else the character's own tile, else the party leader's tile). Nothing is lost.

### The jam

The jam rule (`isJammed`, `jamDeck` in `binary.js`; `jamCheck`, `jamCheckAll` in `sylladexState.js`): a deck **jams** when its slots hold at least one card and none of them is fetchable under the gate. The hands do not count.

- It is checked after **every change** to a deck: every action (captchalogue, fetch, use, drop, swap), a map pickup, a chest, a quest or alchemy result that enters the deck, and at the start of a new game and after a load (`setupFloorItems`, once the floors exist). It is one check, in `commitDeck`, and the start and the load call `jamCheckAll`.
- A jam **spills** every slot card onto the floor, in ring order, at the character's feet (`dropFloorItem`, keeping `restrictedTo`, as DROP does). Each slot is emptied and every bit becomes 0. The hands are not touched. A character who is not the current one drops at her own tile when she has one.
- The action's message gets ` Your sylladex jammed! Nothing could get past {LABEL}, so every card spilled out at your feet.` (the status line shows it; a map pickup or a chest shows it as floating text). The log says `jammed: spilled {n} cards`.
- A deck jams only when it holds cards and none of them is fetchable. The jam line reads "If none of your cards can be fetched, the sylladex jams and drops every card in it at your feet." A deck with no more cards than its grace never jams. From an empty deck one pickup never jams, and for AND one or two placements never jam. Without a floor to spill onto, a deck cannot jam (nothing is lost).

### Fetchable, usable, given

- `canFetch(char, item)`: the item is in a hand, or in an occupied slot whose gate output is 1.
- `canUseItem(char, item)`: the item is in the character's hand (`deck.hand`), not in a slot. Only the Ability Amulet's power uses it (Austine's seal reading, Chloe's heal and Tyson's strife cost); a fetchable slot does not count.
- Quest `give_item` steps and the amulet hand-over use `canFetch`. Giving from a fetchable slot fetches the card first (its bit becomes 0) and then gives it from the hand; giving from a hand just gives it.
- Quest `item` steps that only ask whether a character holds an item still use `hasInInventory`.

### Saves and migration

`gameState.sylladexMeta[char]` is `{ slots, prevBits, hand, pickupTo, log, nextUid }`. `gameState.inventory[char]` is a mirror (the slots' items in ring order, then the hand), rewritten by `syncSylladexInventory` after every change, for the quest checks.

- An old save (no `slots`, with the old card lists): the old cards go into the slots in their old order (slots 0..N-1), then the hands, then the rest drop on the floor at the character's position (or the party leader's, when the character is not on the map). Then the bits are seeded (`migrateDeck`). Isabela's old `alchemy.sylladex` (`{ cards, pairs }`) migrates the same way, through `pairLegacyTokens`.
- A saved deck of the current shape is made valid for this build by `restoreDeck`: the slot count is the capacity (any extra card drops on the floor), bits are 0 or 1, the hand is at most `HAND_SIZE`, and `nextUid` stays above every saved uid.

## The page

One page for every character (`map/sylladex/ui/binaryPage.js`). It reads `gs.sylladexView(char)`, `gs.sylladexPreview(char, action, args)` and `gs.sylladexAction(char, action, args)`. The page keeps its selection, its captchalogue mode, the open back and the last message per character (module-level state, so a re-render keeps them). Looks: `css/switch-sylladex-binary.css`.

- **Frame.** The compact kit frame: the scene (selected card, detail, the three modus cards) on top, then the status line, the action log line, and the deck bar. The deck bar's title is `sylladex :: array + binary + <gate> modus` and its count `n/N` is on the right. The deck area scrolls if the grid is taller than it; the page itself never grows.
- **Grid.** The N slots in ring order, as many per row as the character's grid has columns (`cols`; 4 to 8, rows 2 to 4). Each cell has its index `[n]`. Behind the cards an SVG of wires joins the slot centres in ring order, and a dashed wire runs from the last slot round the bottom of the grid back to slot 0 (the wrap).
- **Card per slot.** The item card (size sm) in the gate's palette, with a big pixel bit in its top-left corner. Bit 1: the white face with the item's colour. Bit 0: a black face with greyscale art and a white `0`. A fetchable card glows (`is-fetchable`); a locked one is dimmed (`is-locked`). An empty slot is a dashed outline that still shows its bit.
- **Selected card and detail.** The selected card (md) and its detail: the name, the description, the gate line (`L 1  R 0  AND -> 0 (locked)`; BUFFER shows `prev L 1  BUFFER -> 1`), and the buttons **FETCH** (into a hand), **USE** (fetch and use, when the item has a use) and **DROP** (fetch and drop). Isabela also has **RECIPE**.
- **Locked.** A fetch, use or drop of a locked card is refused by the engine: the selected card shakes (`is-shake`, no animation under reduced motion) and the status line gives the reason.
- **Hands.** Two places in a column beside the grid. A card in a hand has **USE** (if it has a use), **DROP** and **CAPTCHALOGUE**. CAPTCHALOGUE puts the page in captchalogue mode (the target cells are marked); click a slot to put the card in. An empty slot takes it; any slot takes it when the deck is full (a swap). CANCEL leaves the mode.
- **Hover previews.** Hovering FETCH, or a slot while a hand card is captchalogued, marks every slot whose fetchability would change: a green up-arrow for an unlock, a red down-arrow for a lock (from `gs.sylladexPreview`, which runs the real engine on a copy).
- **Action log.** The last action, the bit change, and the slots it unlocked and locked, in `logLine` form: `fetched [2] Telescope: bit 1->0; unlocked [3]; locked [4]`. A swap reads `bit stays 1`. A jam adds `jammed: spilled 3 cards`. Before any action: "No action yet.".
- **Modus cards.** The top right corner holds the three modus cards side by side: array (`images/sylladex/modi/ArrayModus.png`), binary (`BinaryModus.png`) and the gate (`<Gate>Modus.png`, e.g. `NotModus.png`); `modusStack(gate)` in the kit lists them. Each card is its own button and opens the **modus guide** (`ui/modusGuide.js`) on its own page: the array (Isabela's: the recipe), the binary, or the gate. The guide covers the whole sylladex page, with tabs for the three pages and CLOSE; Escape closes it (the window's Escape is handled by `window.SylladexGuide.escape`, see `gameInput.js`). The gate page holds the rule in full words, the grace sentence, the truth table, and **Pickups go to** (the first empty slot / a hand first; saved as `pickupTo`).
- **Isabela.** The same page, with a **COOKBOOK** button in the deck bar and a **RECIPE** button in the detail. RECIPE flips the selected card to its recipe back: what its two ring neighbours make together (`findRecipe` for the left and right neighbour tokens, under `&&` and `||`), or "nothing". It is information only. COOKBOOK lists every recipe with a fetchable ingredient, each ingredient tagged `ready` (fetchable), `held` (in her deck, locked) or `not held`.
- **Website sprite.** `sylladexSnapshot()` in `map/mapStrifeBridge.js` sends the deck to the website's sylladex sprite: `modus: 'binary'`, `gate`, `palette` (frame, shade, ink), `capacity`, `slots` (`{ id, name, code, juju, bit, fetchable, use }` or `{ bit, empty: true }`), `hand` (`{ id, name, code, juju, use }`), and the old `items` and `potions` for old readers. `use` is true when the item can be eaten. The page can act on the deck: `SWITCH_SYLLADEX_ACTION` `{ action: 'fetch' | 'use' | 'drop' | 'captchalogue', slot?, hand? }` runs the engine's `sylladexAction` (refused mid-strife and outside the map), and the answer is the same snapshot with `result: { ok, message, action, slot?, hand? }`.

## Look

Every sylladex page is built from one shared look, from the user's reference images. The kit's parts are the captchalogue card, the page frame, the modus badges and the pixel buttons. The markup and palettes are in `map/sylladex/ui/kit.js`, the layout in `css/switch-sylladex-kit.css`. The binary page adds its own parts (`binaryParts.js`, `switch-sylladex-binary.css`). The rules and the `gs.sylladexView` / `gs.sylladexAction` calls are the engine's.

### Reference images and art

The user requires a 1-for-1 conversion of the reference images, so the game ships them as the art. The originals are in `/Users/ma/Desktop/sylledex/` (WebP, outside the repo). The game's copies are in `public/games/switch/images/sylladex/`:

| Path | What it is |
|---|---|
| `modi/ArrayModus.png` | The canon array modus card, the first of every character's three. |
| `modi/BinaryModus.png` | The binary modus card (296 x 376), the second of the three: green (#39b54a / #267a32), the seed bits `1010` over `0101` in white, "binary" in the band. Built from `ArrayModus.png` like the gate cards. |
| `modi/<Gate>Modus.png` | The eight gate modus cards (296 x 376), the third of the three: `NotModus.png`, `AndModus.png`, `OrModus.png`, `NorModus.png`, `XorModus.png`, `XnorModus.png`, `NandModus.png`, `BufferModus.png`. Built from the canon `modi/ArrayModus.png` (the stepped grey backing, the coloured face, "fetch modus" on top) with the gate's colours, the gate symbol as a white pixel silhouette, and the gate word at the bottom. |
| `cards/card-<gate>.png` | The captchalogue card (325 x 412) for each gate, recoloured from `cards/card-array.png`. |
| `cards/card-array.png`, `cards/card-recipe.png`, `cards/card-face.png`, `cookbook.png` | The canon array card (the default palette), the recipe card (the alchemizer's punched cards), the bare white face (`card-face.png`), and Jane's red cookbook (Isabela's cookbook reference). |

The other canon modus cards (`modi/` stack, queuestack, tree, encryption, wallet, memory, miracle, pair, and their card art) are unused. They stay in the folder; nothing references them.

The art is rebuilt by `tools/sylladex-art/build.mjs` (see `tools/sylladex-art/README.md`): `node tools/sylladex-art/build.mjs`, from the repo root, with the repo's `sharp`. Add `--sheet <out.png>` for a contact sheet. The build throws on any colour it does not map, so a changed palette or canon file fails loudly.

### The palettes

`PALETTES` in `kit.js` has the array card (the default: frame `#06b6ff`), the recipe card (`#ff0000`) and the eight gates (the colours in "Who has what"). Each has `frame`, `shade`, `ink` and `img` (`cards/card-<key>.png`). A gate's palette key is the gate name: `not`, `and`, `or`, `nor`, `xor`, `xnor`, `nand`, `buffer`. `SYLLADEX_PALETTES` in `modi.js` holds the same colours for the engine's view (`colours`) and the website sprite.

### Kit API

One line per export in `map/sylladex/ui/kit.js`:

- `PALETTES`: the palette table above, by key.
- `resolvePalette(palette)`: a key or an object (`frame`, `shade`, `ink`) to a palette with its `img`. Unknown keys fall back to array.
- `captchaCard(opts)`: the captchalogue card. Options: `initials`, `pic`, `name`, `palette`, `size` (`sm`, `md`, `lg`), `count`, `band`, `dot`, `scrambled`, `onClick`, and the flags `selected`, `bare`, `white`, `dim`, `locked`, `facedown`, `encrypted`, `punched`, `placeholder`. A card with `onClick` is a button.
- `placeholderCard(palette)`: the faint empty card for an empty selection (lg).
- `pageFrame(opts)`: the page frame. Options: `palette`, `modusTitle`, `count`, `capacity`, `badges` (badge keys), `compact`. Returns `root`, `selectedSlot`, `detailSlot`, `badgeSlot`, `statusLine` and `deckArea`.
- `modusBadge(key)`: one fetch modus badge (`array`, `binary`, or a gate `not` ... `buffer`; a plain label box for an unknown key).
- `modusStack(gate, charId)`: the three badge keys a character carries, left to right: `['array', 'binary', gate]` (Isabela: `['recipe', 'binary', 'and']`). `modusTitle(gate, charId)` joins them with ` + `.
- `pixelButton(label, opts)`: a flat pixel button. Options: `onClick`, `disabled`, `palette` (its own colours; without it the button takes the page's).

`binaryParts.js` adds `itemCard`, `emptyCard`, `gateLine`, `makeWireLayer`, `drawWires`, `truthTable`, `recipeBack`, `cookbookBack`, and `GATE_RULE` (the one-line rule of each gate, for the back).

### Preview page

`public/games/switch/debug/sylladex-kit-preview.html` (its script is `debug/sylladexKitPreview.js`) draws the kit for a visual check: every card palette (array, recipe, the eight gates) in every size and variant, the palette swatches, the modus badges (array, binary and the eight gates), the pixel buttons, and a sample binary page (the real `binaryPageEl`) over a dummy deck with a small stand-in for the game state. The game never loads it. See `docs/game-switch-debug.md`.

## Checks

### `checkBinaryModus.mjs`

Run from `public/games/switch`: `node map/sylladex/checkBinaryModus.mjs` (options `--runs=2000`, `--steps=40`). It imports the real engine (`binary.js`, `modi.js`), so it checks the game's code, not a copy. It checks:

- (a) every gate's output over every input combination matches its truth table (written out in the checker).
- (b) the cases: AND on a fixed occupancy (seven cards, so no grace); XOR full deck and empty deck fetch nothing; XNOR full deck fetches every slot; a captchalogue into an empty slot always sets its bit to 1; NOT (slot 1 fetchable, after fetching it slot 2 is); the BUFFER delay; the AND wrap; the grace under every gate (a deck with no more cards than its grace fetches every card).
- (c) the bit rule: random play per gate and per real deck size (fetch, use or drop, captchalogue from a hand, swap, pickup, hand actions): after every action the bits equal the occupancy; into an empty slot 0 to 1, out of a slot 1 to 0, a swap stays 1, a hand action changes nothing; prevBits is the bits before a deck action.
- (d) the starting decks: the fetchable slots at the start (exact per character), the seeded bits, the grids, the items, the start counts (all eight differ).
- (e) the jam rule: `isJammed` and `jamDeck` on made decks; random play at every real size with the jam applied after every action (no deck is left stuck); a deck with no more cards than its grace never jams and all its cards are fetchable; `GATE_MIN_CARDS` is brute-forced; from an empty deck one pickup never jams, and two AND placements never jam.
- (f) the grids (columns = letters, rows = vowels with y) and the ring.
- (g) information only: random play per gate (fetchable slots, how often an action jams).

Exit code 1 on any failure. The `modus` suite runs it: `npm run test:switch -- modus` (`tools/switch-test/lib/suites.mjs`).

### The `alchemy` suite

`npm run test:switch -- alchemy` (`tools/switch-test/lib/suitesAlchemy.mjs`). Isabela's test setup calls the debug override `SwitchDebug.lightDeck('isabela')` (every bit 1, so under AND every occupied slot is fetchable: the usable cards; not a reachable state, see `debugCore.js`). A test that needs a locked card empties a neighbour with `SwitchDebug.emptySlot` (its card goes to the floor). The page checks: USE is shown on a fetchable snack; on a locked one it is shown too, the engine refuses it, the card shakes, and the status line gives the reason (nothing is eaten or healed).

## Fetching

From the Sylladex page, a fetchable card can be:

- **Fetched** into a hand (FETCH), **used** straight out of its slot (USE), or **dropped** straight out (DROP). A fetch empties the slot (its bit becomes 0). Taking a card out of a hand changes no bit.
- **Given**, by talking to the recipient as before (`give_item` quest steps, the amulet hand-over). This needs the card fetchable (`canFetch`). If not, the talk says why, using `fetchBlockReason`.

A fetch that the gate refuses returns its reason and changes nothing.

## Items

The catalogue is `map/sylladex/items.js`: `{ id, name, use?, description, juju? }`. `use: { heal: f }` restores `f` of the holder's max HP on the map. `juju: true` marks the JUJU items.

Starting decks (`START_DECKS` in `items.js`). Each item sits at its slot index (reading order, from 0); the hand lists the cards in the two hands. Each deck is designed to its grid:

| Character | Layout | Starts with (slot: item; hand) |
|---|---|---|
| Opal (4 x 2) | neat, every other card, all in reach | 0 Star Chart, 2 Telescope, 4 Moon Rock, 6 Comet Candy; hand empty |
| Tyson (5 x 2) | crammed and messy, one slot free | 0 Hot Sauce, 1 Duct Tape, 2 Spare Bomb, 3 Gum Wrapper, 4 Fuse Spool, 5 Bent Fork, 6 Matchbook, 7 Copper Wire, 8 Spark Plug; hand empty |
| Chloe (5 x 2) | a checkerboard garden: the seeds planted with room between | 0 Seed Packet, 2 Hand Trowel, 4 Pressed Flower, 6 Pet Treat, 8 Herbal Tea; hand empty |
| Victor (6 x 2) | around midnight on his clock: a few minutes fast, like his watch | 11 Pocket Watch, 0 Hourglass, 1 Cough Drop; hand empty |
| Alexis (6 x 3) | a jagged lightning bolt, two cards side by side in the middle | 0 Spray Paint, 4 Sidewalk Chalk, 7 Brass Knuckles, 8 Bus Ticket, 14 Safety Pin; hand: Jawbreaker |
| Austine (7 x 4) | the first eight slots, alphabetical by name | 0 Chess Knight, 1 Eraser, 2 Index Cards, 3 Magnifying Glass, 4 Notebook, 5 Pencil, 6 Puzzle Cube, 7 Trail Mix; hand empty |
| Nicholas (8 x 3) | scattered, one card buried in a pile | 2 Sunglasses, 5 Crumpled Note, 10 Flashlight, 11 Headphones, 12 Keychain, 20 Energy Bar, 23 Loose Change; hand empty |
| Isabela (7 x 4) | her PAIR_START_TOKENS (see below) | slots 0 to 10 (her kit and tokens); hand empty |

The new starting items (one line each, in `items.js`): Bent Fork, Spark Plug, Gum Wrapper, Copper Wire, Pet Treat, Hand Trowel, Safety Pin, Bus Ticket, Sidewalk Chalk, Chess Knight, Eraser, Index Cards, Magnifying Glass, Headphones, Crumpled Note, Loose Change, Keychain. Their heals, if any, are none (they are not eaten).

Found on the map (anyone, unless restricted): Cold Pizza (heal 0.3), Glow Stick, Rubber Duck, Yo-yo, Bottle Cap, Lost Mitten.

Quest items (names as in `map/mapItems.js`): Guidebook, Compass to the Queen and Ability Amulet (both JUJU). The Ability Amulet is Courtyard Droll's drop on West 5F (Tyson takes it), then Austine's, and it passes to Chloe later. The old Necessary Item is gone (an older save's copy becomes the amulet on load, `renameRetiredItems`).

Isabela's found items are in `map/mapAlchemy.js` (`FOUND_ITEMS`), not here. See "Isabela" below.


## Floor items

Floor items are captchalogue cards lying on a map tile. Data: `gameState.floorItems`, a saved list of `{ id, floor, x, y, item, restrictedTo? }` in world tile coordinates. Drops and spills use ids `drop:<n>`; floor placements use `place:<floor>:<x>:<y>`.

- **Where they come from.** Drops (the Use / Drop buttons, and a fetched card the player drops), alchemy results and chest or quest items that cannot fit in the deck and hands, and the map. Each floor's `items` list places the found ones (see "Floor items" in `docs/game-switch-map-towers.md`).
- **Seeding.** `setupFloorItems(game)` (in `mapFloorItems.js`) copies the floors' lists into `gameState.floorItems` when a save has none (a new game, or an old save). A saved list is kept as it is, so taken items stay gone.
- **They never block movement.** A character can walk over a floor item.
- **Pickup.** SPACE, while standing on an item or facing one, captchalogues it into the holder's deck (the getting-items rule). A `restrictedTo` item can only be taken by a character on its list; anyone else sees "Only Isabela can take that". On success the item leaves the floor. A pickup goes by the getting-items rule (see "Getting items" above): when the deck and both hands are full, it is refused, the item stays where it is, and the floating text says so.
- **Amulet power in hand.** The Ability Amulet's power works only while it is in its holder's hand. A card in a slot does nothing, even a fetchable one, so the player must fetch it into a hand first. The give, ask and return talks (`dialogue/dialogueAmulet.js`) still work from a fetchable slot or a hand.
- **Story items.** `ITEM_HOLDERS` (`map/sylladex/items.js`) names who may ever hold an item: the Ability Amulet (`ability_amulet`) is Tyson's (he takes it from Courtyard Droll), Austine's and Chloe's, the Compass to the Queen (`queen_map`) Austine's. `captchalogue` refuses it for anyone else (chests, rewards, hand-overs), and a dropped or spilled card of one is stamped with its holders. A non-holder pressing SPACE on one on the floor breaks time (`game.startTimeBreak('item')`, see `docs/game-switch-map-minigames.md`).
- **Drop and spill.** The card goes to `gameState.dropPosition()`: the player's tile when it is free, else the nearest free floor tile within six steps. A dropped card that has a `restrictedTo` keeps it and adds the character who dropped it. A card spilled from a deck or hand keeps its own `restrictedTo`.
- **Drawing.** `map/mapFloorItems.js` draws each card on its tile, after the chests (see `docs/game-switch-map-renderer.md`).
- **Checker.** `checkFloorItems` (in `checkMapChecks.mjs`, run by `node map/checkMap.mjs`) checks every placed item: a known id, on open floor, not on a boulder's home, not inside a puzzle area, one per tile, and reachable by the whole party. Isabela's three found items must each appear once, be restricted to her, and be reachable by her alone (or with Alexis, with a warning).

## Isabela: the AND deck and recipes

Isabela's deck is the binary ring with the AND gate and **28 slots** (7 x 4). Her cards hold her **tokens**; a card is fetchable when both its neighbours hold cards (or while she holds no more than two cards, the AND grace). The old pair modus is gone. "Paired" in the code now means **fetchable**: a card in her hand, or in a slot the AND gate lets out. A "lonely" card is a locked one. Her side is `map/pairDeck.js` (over the binary deck); the recipes are in `map/mapAlchemy.js`.

### Tokens

A card holds one token:

- `kit:<id>`: the kit (Empty Vial, Bandage, Chainsaw, Turtle Shell, Blow Torch, Hand Mirror, Roller Skate, Diamond).
- `weapon:<id>`: one of her axes (Axe, Chain Axe, Diamond Axe, Flame Axe, The Axe of Zillyhoo).
- `potion:<id>`: a potion. Potions are cards too.
- `item:<id>`: a crafted item (from a recipe) or a found item (Zillium Santa Statue, Zillium Sanding Block, The Ace of Zillyhoo).
- `card:blank`: the Captchalogue Card. It is used to punch.
- `card:deck`: the Captchalogue Deck.

### Start

Her start tokens (`PAIR_START_TOKENS` in `pairDeck.js`) are the Captchalogue Card, the Captchalogue Deck, her Axe, and the eight kit items, captchalogued into slots 0 to 10 (the bits follow the occupancy). Slot `i` is fetchable when the slots either side of it hold cards, so slots 1 to 9 are fetchable at the start (slot 0 has an empty slot 27 to its left, slot 10 an empty slot 11 to its right). Slots 11 to 27 are empty.

### Usable only when fetchable

Only fetchable cards can be used. A locked card is refused:

- Punching a card onto a blank (the item must be fetchable, and so must the Captchalogue Card).
- Alchemizing: either card in a slot must be fetchable.
- Duplicating a card.
- Drinking a potion (the newest fetchable card of that kind leaves the deck). A locked potion can't be drunk in battle.
- Moving an axe to her specibus (the newest fetchable card of that axe leaves the deck).
- Eating a snack (USE on the page, or `usePairItem`).

A pickup enters by the getting-items rule (the first empty slot, else a hand, else the floor). A locked card stays where it is until a neighbour changes. The Alchemizer's lock message says "is locked: fetch it first". Potions are counted with `getPotion` (every potion card, fetchable or not). Battle uses only the fetchable ones (`usablePotion`).

### Alchemy: any fetchable combination

Once two cards are fetchable and punched, she can put them in the Alchemiter with either operator, `&&` or `||`. The result is made only when a recipe matches the two cards and the operator. Otherwise the preview is a Perfectly Generic Object, which cannot be made. A single card duplicates its item.

Recipes (`RECIPES` in `mapAlchemy.js`):

Recipes (`RECIPES` in `mapAlchemy.js`):

| Operator | Cards | Result | Cost |
|---|---|---|---|
| `&&` | Empty Vial + Bandage | Garnet Restorative (potion) | 1,000 Build, 1,000 Garnet |
| `&&` | Empty Vial + Chainsaw | Ruby Draught (potion) | 1,000 Build, 1,500 Ruby |
| `&&` | Empty Vial + Turtle Shell | Shale Tonic (potion) | 1,000 Build, 1,500 Shale |
| `&&` | Empty Vial + Blow Torch | Amber Elixir (potion) | 1,000 Build, 1,500 Amber |
| `&&` | Empty Vial + Hand Mirror | Cobalt Philter (potion) | 1,000 Build, 1,500 Cobalt |
| `&&` | Empty Vial + Roller Skate | Quartz Fizz (potion) | 1,000 Build, 1,500 Quartz |
| `&&` | Axe + Chainsaw | Chain Axe | 300 Build, 200 Rust |
| `&&` | Axe + Diamond | Diamond Axe | 400 Build, 800 Diamond |
| `&&` | Axe + Blow Torch | Flame Axe | 300 Build, 500 Sulfur |
| `&&` | Axe + Zillium Santa Statue | The Axe of Zillyhoo | a zillion Zillium (1,000,000,000 grist) |
| `\|\|` | Blow Torch + Roller Skate | Rocket Skate | 300 Build, 200 Sulfur |
| `\|\|` | Blow Torch + Hand Mirror | Heliograph | 250 Build, 200 Amber |
| `\|\|` | Turtle Shell + Hand Mirror | Shell Compact | 200 Build, 200 Shale |
| `\|\|` | Bandage + Turtle Shell | Shell Cast | 200 Build, 150 Garnet, 150 Shale |
| `\|\|` | Bandage + Roller Skate | Knee Pad | 150 Build, 150 Quartz |
| `\|\|` | Diamond + Hand Mirror | Prism Mirror | 300 Build, 300 Diamond |
| `\|\|` | Chainsaw + Turtle Shell | Shell Saw | 300 Build, 200 Rust |
| `\|\|` | Zillium Santa Statue + Roller Skate | Zilly Skate | 600 Build, 300 Quartz |
| `\|\|` | Diamond + Bandage | Jeweled Bandage | 200 Build, 200 Diamond |

The order of the two cards does not matter. The potion recipes are `&&` with the Empty Vial. The Axe of Zillyhoo is the only axe that needs the found statue, and it is the weapon upgrade for Isabela's quest (step `isabela_5`). A made axe goes to her sylladex; when the deck and hands are full it drops at her feet.

### Found items

Three items are found on the map, all restricted to her (`dupCost` in `mapAlchemy.js`; each has tag MISC):

- **Zillium Santa Statue** (east4, floor item). Duplicate: 300 Build. The `&&` partner of the Axe for The Axe of Zillyhoo.
- **Zillium Sanding Block** (west3). Duplicate: 300 Build. No recipe uses it yet; it is an ordinary card in her deck.
- **The Ace of Zillyhoo** (skia). Duplicate: 300 Build. No recipe uses it yet.

### Limits

- **28 slots, and two hands.** A pickup is refused when the deck and both hands are full ("Sylladex and hands are full."). An alchemy result, a duplicate or a quest reward that cannot fit drops at her feet.
- **Potions.** Each kind holds at most `POTION_MAX` (9) cards. An alchemy duplicate or result at 9 is blocked.
- **Axes.** She can't make an axe she already holds (in her specibus or in her deck).
- **Blank cards.** She starts with one blank card (`blankCards`). Each punch uses one. A duplicate of the blank costs 20 Build and adds one.

### Duplicate costs

| Token | Cost to duplicate one card |
|---|---|
| Kit item | 100 Build (`KIT_COST`) |
| Axe | 500 Build (`AXE_COPY_COST`) |
| Potion | its recipe cost |
| Crafted item | its recipe cost |
| Found Zillium or Ace | 300 Build (`dupCost`) |
| Generic map find | 100 Build |
| Captchalogue Card | 20 Build |
| Captchalogue Deck | not allowed |


### Pair solver

The old pair solver (`checkPairModus.mjs`) is gone. Isabela's deck is covered by `checkBinaryModus.mjs` (the AND rows) and the `alchemy` suite (see "Checks").

## Item tooltips and keyboard selection (stats window)

- **Hover tooltip** (`map/sylladex/ui/itemTip.js`): every sylladex card (the grid cells and the hand cards, on the Sylladex area of the stats window) gets `setItemTip(node, info)`. Hovering or keyboard-focusing it shows one floating box with the item's name, its `description`, and the `howTo` line under it when the item has one. Items without `howTo` show the name and description only. Styles: `.syl-item-tip` in `css/switch-sylladex-binary.css`.
- **`howTo`** (`map/sylladex/items.js`) is the item's short "what it does and what to do with it" line. (`use` is already taken: it holds the heal effect `{ heal }` that USE reads.) Filled now for `ability_amulet` and `queen_map`; the rest are added later.
- **Website bar**: `map/mapStrifeBridge.js` sends each slot and hand card's `desc` and `how`; `src/components/GameStrifeBridge.astro` keeps them (capped at 240 characters); `src/components/SylladexSprite.astro` `setTip` puts them in `data-tip` and one fixed box (`.syl-tip` in `public/styles/09-sylladex.css`) shows them on hover or focus. A fixed box, not CSS, because the bar clips and scrolls.
- **Keyboard selection** (`map/mapStatsAreas.js`): on the Sylladex, Strife Portfolio and Grist areas the arrows move a visible ring (`.is-kbd`) over the targets (`KBD_TARGETS`: the cells and hand cards, the detail buttons and modus badges; the `.strife-pick` weapons; the Grist tiles, filters, pager, peer heads and Clear). The first arrow starts on the first target (on the Portfolio, the equipped weapon). Enter or Space clicks the target, so it does what a click does. The selection stays on the same position across re-renders. On these areas A and D step the character (the arrows do not), and the arrows are left alone inside a `[data-syl-arrows]` dial.
- **Key hint**: `#statsKeyHint` (index.html) at the bottom of the window shows the keys of the open area (`KEY_HINTS`, `renderKeyHint`). It is absolutely positioned, so the layout does not move.
- **Area tabs**: each tab shows its number key (1 Stats ... 6 Grist, `.stats-tab-key`).
