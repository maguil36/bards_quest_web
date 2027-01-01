# Reference images

Pictures that nothing in the site or the games loads. They are kept as references for the art and code that grew out of
them. Git ignores every file in this folder except this list, so the pictures exist only on the computer that has them,
and they are never part of the website. Older commits still have them under "Came from".

To use one again, copy it back to the folder under "Came from".

## The comic page's sprites

| File | What it shows | Came from | What it led to |
|---|---|---|---|
| `strifeportfolio.jpg` | A green strife portfolio, open, with a pistol card and a rifle card | `public/images/rage/` | The portfolio of the rage sprite (`src/scripts/strifeSprite.js`), the Switch game's strife window (`map/mapStrifeFolio.js`) and Black King's (`ui/deckFolio.js`). Its parts were redrawn as `StrifeportfolioFrame.webp` and `Strifecard.webp` in the same folder. |
| `breath-placeholder.svg` | A blue square with the word BREATH | `public/images/breath/placeholder.svg` | The echeladder of the breath sprite (`src/scripts/breathSprite.js`), which stands in its place. |
| `rock-left.png`, `rock-right.png` | Not pictures: text files with the one word "placeholder" | `public/sprites/` | The sprites left and right of the page (`src/scripts/leftSprite.js`). Safe to delete. |

## The Switch game's battle

All from `public/games/switch/images/battleUI/`.

| File | What it shows | Came from | What it led to |
|---|---|---|---|
| `hero_test.png` | John from Homestuck, ready to fight | `battle_sprites/` | A stand-in for the player in the first battle screen. The characters' own pictures are `battle_sprites/<name>_idle_0.png`, drawn by `tools/character-art/`. |
| `imp_enemy_test.png` | A Homestuck imp in a jester hat | `battle_sprites/` | A stand-in for the enemy. The Derse enemies have pictures of their own in the same folder. |
| `acceded.png` | The button `>ACCEDE` | `strife_options/` | A strife command that no character has. The buttons in use are the other files in that folder. |

## The Switch game's sylladex

All from `public/games/switch/images/sylladex/`. The card and modus pictures are the art the sylladex was built from, one to
one (`docs/game-switch-map-sylladex.md`).

| File | What it shows | Came from | What it led to |
|---|---|---|---|
| `cookbook.png` | Jane's red cookbook | here | Isabela's cookbook, the recipe list on the back of her sylladex (`cookbookBack` in `map/sylladex/ui/binaryParts.js`) |
| `wallet.png` | A brown wallet | here | Part of the wallet modus; that modus is not in the game |
| `StackModus.png` | The stack modus: last in, first out | `modi/` | `cards/card-stack.png`, the doom sprite's usual card (`src/scripts/sylladexSprite.js`) |
| `ArrayQueueStackModus.png` | An array of queue stacks, in blue, orange and pink | `modi/` | `cards/card-queue.png`, and the idea that a character carries combined modi (array + binary + gate) |
| `TreeModus.png` | The tree modus: root, branches, leaves | `modi/` | `cards/card-tree.png` |
| `EncryptionModus.png` | A card that is turned into code | `modi/` | `cards/card-encryption.png`, and the lines of green code on a locked card (`glyphLines` in `map/sylladex/ui/kit.js`) |
| `MemoryModus.png` | The memory modus: cards face down | `modi/` | `cards/card-memory.png`, and the white face of a card that lies face down (`kit.js`) |
| `WalletModus.png` | A wallet with a row of brown cards | `modi/` | `cards/card-wallet.png` |
| `Pair_Modus.png` | A dark red card for the pair modus | `modi/` | `cards/card-pair.png` |
| `card-single.png`, `pair-joined.png` | Half a pair, and two cards joined like puzzle pieces | `pair/` | Isabela's pair modus, an idea the recipe modus took the place of |
| `lonely.png` | The word LONELY... in purple | `pair/` | The LONELY tag on a card without a partner (`lonelyTagEl` in `map/mapAlchemizerPages.js`), written as text |
| `MiracleModus.png` | The miracle modus: cards of every size and colour | `modi/` | The six cards below |
| `card-miracle-0.png` to `card-miracle-5.png` | An empty card in teal, yellow, red, orange, blue and light blue | `cards/` | Nothing. The miracle modus is not in the game. |

## The map plan

Screenshots of an early plan, when each floor was only divided into zones. From `docs/switch-map-plan/`.

| File | What it shows | What it led to |
|---|---|---|
| `base1-scaffold.png` | Main building 1F, Dreamer's Ground | The floor `base1` in `public/games/switch/map/floors/`, and `base1.png` in the plan folder |
| `base2-scaffold.png` | Main building 2F, Practice Concourse | The floor `base2`, and `base2.png` |
| `east4-scaffold.png` | East Spire 4F | The floor `east4`, and `east4.png` |

## Not in this folder, although nothing loads them yet

- The character poses `public/games/switch/images/characters/<name>/` (`angry_1`, `sad`, `thinking` and so on): art for
  dialogue that is still to be written. A dialogue line shows one by naming its file.
- The nine floor pictures in `docs/switch-map-plan/`: part of the map docs (`docs/game-switch-map-core.md`).
