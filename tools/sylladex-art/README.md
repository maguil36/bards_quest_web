# Sylladex art builder

`build.mjs` makes the art for the array + binary + logic gate fetch modi from the canon array art. Every character
carries three modus cards: the canon `modi/ArrayModus.png`, the binary card, and their gate's card.

- `public/games/switch/images/sylladex/modi/<Gate>Modus.png` (296 x 376), from `modi/ArrayModus.png`
- `public/games/switch/images/sylladex/modi/BinaryModus.png` (296 x 376): green, `1010` over `0101` in 7 x 11 cell digits
- `public/games/switch/images/sylladex/cards/card-<gate>.png` (325 x 412), from `cards/card-array.png`

The gates are not, and, or, nor, xor, xnor, nand, buffer. Colours come from the table in the modus spec
(frame / shade / ink).

## Rebuild

From the repo root (uses the repo's `sharp`):

    node tools/sylladex-art/build.mjs

Add `--sheet <out.png>` to also write a contact sheet (the binary card and the eight gate cards above the captchalogue cards,
about 2400 px wide). The build prints the band text colour and WCAG ratio chosen for each card, and where each word was
set.

## What it does

1. Erases the array icon: white page glyphs become the face colour.
2. Erases the word "array": the band's pixels become the backing grey.
3. Recolours the canon palette: face to the frame colour, shade to the shade colour, and the "fetch modus" text to the
   band text colour. Transparency and the white card face / black card outline are kept.
4. Draws the gate symbol (or, on the binary card, the digits 1010 / 0101) in white on a 44 x 28 grid of 4 px cells (vector shapes, then quantised to cells).
5. Writes the name in the grey band in a lowercase pixel font:
   - Canon letters are cut from the canon band words at native size: a, r, y from `ArrayModus.png` ("array"),
     e, c, i, p from `RecipeModus.png` ("recipe"). The cut boxes are in `CANON_CUTS`.
   - The letters the canon words do not contain (b d f n o t u x and +) are drawn on the same grid: 4 px cells,
     x-height 21 px (rows 4, 4, 5, 4, 4 px, as the canon letters are), one 4 px ascender row.
   - The word (the gate, or "binary") is at canon size on array's baseline (row 351); a word with a tall letter (the
     dot of the i in "binary") uses recipe's canon baseline (row 357). A word that fits neither is scaled to 0.75.
     Every ink pixel is checked to lie inside the band.
6. Band text colour: the higher WCAG contrast of frame or shade against the band grey (#a2a2a2). If both are under 2.0,
   the shade darkened 25% is used. OR and NAND use the darkened shade today.

The canon art has only a few exact colours, so the recolour is an exact colour map. The card build throws if it finds
an unmapped colour.
