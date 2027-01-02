# Centerpiece

The centerpiece is the main content area of each comic page: the large panel between the sprite columns. It is either a static image or an embedded game, determined at build time by `pageUtils.ts`.

---

## Decision logic (`src/utils/pageUtils.ts`)

```ts
export function shouldShowGame(chapter: any, page: number): boolean
```
Returns `true` if `getGameConfig(chapter, page) !== null`.

```ts
export function getGameConfig(chapter: any, page: number): GameConfig | null
```
1. Reads `chapter.id` (must be a `number`; returns `null` if missing or non-numeric).
2. Builds key `"{chapterId}-{page}"`.
3. Looks up the key in `gamePages`.
4. Returns the `GameConfig` if found, `null` otherwise.

The page layout calls `shouldShowGame` first. If true it renders `<GameEmbed>` with the config from `getGameConfig`. If false it renders `<PageImage>`.

---

## The `gamePages` record

```ts
const gamePages: Record<string, GameConfig> = {
  '1-12': {
    gameType: 'switch',
    seed: 42,
    width: 800,
    height: 600,
  },
  '1-15': {
    gameType: 'black-king',
    seed: 15,
    width: 960,
    height: 600,
  },
};
```

The two entries are the Switch game on page 12 and the Black King fight on page 15 of chapter 1.

Key format: `"{chapterId}-{pageNumber}"` (e.g., `'1-12'` = chapter 1, page 12).

### `GameConfig` interface

```ts
export interface GameConfig {
  gameType: string;   // required: must match a key in GameEmbed's gameFiles map
  seed?: number;      // optional random seed passed as URL param
  width?: number;     // optional max iframe width (default: 650)
  height?: number;    // optional iframe height; with width, sets the aspect ratio (default: 450)
}
```

---

## Centerpiece content types

### Still image: `PageImage.astro`

`src/components/PageImage.astro`

**Props:**

| Prop | Type | Description |
|------|------|-------------|
| `page` | `number` | The page number |
| `title` | `string` | Alt text for the image |

**Rendered HTML:**

```html
<div class="frame mt-05" style="text-align:center">
  <img src="{imgSrc}" alt="{title}" class="page" loading="eager" />
</div>
```

`imgSrc` is computed by `getImageSrc(page)`:

```ts
export function getImageSrc(page: number): string {
  const idx = (((page - 1) % 3) + 3) % 3 + 1;
  return `/placeholder/page-${idx}.svg`;
}
```

This cycles through `/placeholder/page-1.svg`, `/placeholder/page-2.svg`, `/placeholder/page-3.svg`. Replace this function when real page assets exist.

**When used:** Default for all pages where `shouldShowGame` returns `false`.

---

### Game embed: `GameEmbed.astro`

`src/components/GameEmbed.astro`

**Props:**

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `gameType` | `string` | required | Must match a key in the internal `gameFiles` map |
| `seed` | `number` | `Math.floor(Math.random() * 1000000)` | Passed as `?seed=` URL param |
| `width` | `number` | `650` | Largest iframe width in pixels |
| `height` | `number` | `450` | iframe height at full width; `width / height` is the aspect ratio kept at any width |
| `chapter` | `any` | `undefined` | Passed as `?chapter=` (uses `chapter.id`) |
| `page` | `number` | `undefined` | Passed as `?page=` |
| `grist` | `Record<string, number>` | `{}` | Starting grist, keyed by the comic's grist names (`{ Ruby: 15, Quartz: 12 }`). Passed as `?grist=`; omitted when empty or when no amount is above 0 |

**`gameFiles` map (internal):**

```ts
const gameFiles: Record<string, string> = {
  'switch': '/games/switch/index.html',
  'black-king': '/games/black-king/index.html',
};
```

Throws `Error: Unknown game type: {gameType}` if the key is not present.

**iframe src pattern:**

The URL comes from the `gameFiles` map in `GameEmbed.astro`: it is not derived mechanically from `gameType`. The pattern `/games/{gameType}/index.html` happens to be correct for the `switch` entry, but custom entries in the map can use any path.

**Debug mode:** `?debug=1` on the comic page is passed on to the game in the frame, so `/read/1/15?debug=1` opens that game's debug mode.

```
{gameFiles[gameType]}?seed={seed}[&chapter={chapter.id}][&page={page}][&grist={name}:{n},{name}:{n}]
```

Example: `/games/switch/index.html?seed=42&chapter=1&page=12&grist=Quartz:12,Ruby:15,Rust:9,Shale:6,Sulfur:11`

**`grist` parameter:** the names are the comic's grist names (`src/sprites/blood.ts`), written as is (no escaping). The amounts are the POV character's totals for the page, which `src/pages/read/[id]/[page].astro` computes from the page configs (`blood.deltas` of every page up to the current one, for `blood.character || pov`, positive totals only, in `gristOrder`). The game uses them only for a new game. The game reads this in `map/mapGrist.js` (`comicGrist`).

**Live grist from the game:** the game posts `{ type: 'SWITCH_GRIST', grist: { Build: n, Amber: n, ... } }` to the parent on load and on every save (targetOrigin = the page origin). `src/scripts/gameBridge.js` (loaded by `GameEmbed.astro`) keeps the latest totals in `window.__switchGameGrist`, and the blood sprite then shows them instead of the authored totals (see `docs/sprites-system.md`).

**Live strife portfolio:** the game posts `{ type: 'SWITCH_STRIFE', ... }` with the playing character's strife cards whenever they change. `src/scripts/gameBridge.js` keeps them in `window.__switchGameStrife`, so the rage sprite shows the game's portfolio. Its `window.__switchStrifeSet(weaponId)` posts `SWITCH_STRIFE_SET` to the iframe when the reader drops a weapon on PRIMARY; the game refuses during a strife and the folio shows why. Messages are described in `docs/game-switch-map-characters.md`.

**Live sylladex:** the same bridge (`map/mapStrifeBridge.js` in the game) also posts `{ type: 'SWITCH_SYLLADEX', character, modus, capacity, items, potions }`, the playing character's captchalogue deck, whenever it changes. `src/scripts/gameBridge.js` keeps it in `window.__switchGameSylladex`, so the doom sprite (`src/scripts/sylladexSprite.js`) shows the game's deck in that character's modus colours (the modus is kept when it is a short lowercase word, else `stack`; the capacity is capped at 200).

**The Black King game** sends both too (`public/games/black-king/ui/pageSprites.js`): her deck and the grist she holds in the fight, on load, when they change (at most every 300 ms) and as the answer to `SWITCH_STRIFE_REQUEST`. It also answers `SWITCH_SYLLADEX_ACTION`, so the sprite's FETCH, USE, DROP and CAPTCHALOGUE work on the fight's deck.

**Live health:** the same bridge also posts `{ type: 'SWITCH_HEALTH', character, name, color, hp, maxHp }`, the playing character's HP, on change and on request. `src/scripts/gameBridge.js` keeps it in `window.__switchGameHealth` and in localStorage `mspa:switch-health`, and the life sprite (`docs/sprites-data.md`) draws it as the HEALTH VIAL.

**Rendered HTML:**

```html
<div class="game-embed-container" data-game-type="{gameType}">
  <iframe
    data-src="{fullGameUrl}"
    width="{width}"
    height="{height}"
    class="game-iframe"
    title="{gameType} game"
    style="max-width: {width}px; aspect-ratio: {width} / {height};"
  ></iframe>
</div>
```

The address is in `data-src`, not `src`, and the frame has no `loading` attribute. The frame stays blank until `gameEmbed.js` sets `src` from `data-src`, and that only happens off touch devices (see below). So a phone never loads the game in the hidden frame, and never runs it or writes its save. Anything that reads the frame (`gameBridge.js`, `leftSprite.js`) finds it by `iframe.game-iframe` and does not need `src`. Its `contentWindow` is blank until the game loads, and the bridge posts nothing to a blank frame.

**Sizing:** the iframe is `width: 100%` of the reader column, capped at `width` px, with its height set by the aspect ratio. The reader column is at most 920px wide (640px in the mobile layout), and the container has `overflow: hidden`, so a fixed-size iframe would be cut off. Games must scale themselves to fit their iframe window. Switch does this in `public/games/switch/stageFit.js`.

**Game completion handler:**

`src/scripts/gameEmbed.js` listens for `message` events from the page's own origin. On `gameComplete` it navigates to the `data-next` address of the embed, which is `/read/{chapter}/{page + 1}`. The Black King game posts it after its last wave. The Switch game has the function (`swGameComplete`, in `touchControls.js`), but nothing calls it yet (see `docs/game-switch.md`).

**Tap to play (touch devices):**

On a device with a coarse pointer, `gameEmbed.js` hides the iframe (too small for the game's controls), never sets its `src`, so the game is not loaded there, and shows a "Tap to play" button (`.game-touch-play`, rendered with `hidden` and shown by the script). Tapping it navigates this tab to the game's `data-src` URL (plus `&debug=1` when the comic page has `debug=1`) with `&touch=1&return=<this comic URL>&next=/read/{chapter}/{page+1}`, so the game runs on its own page with its on-screen controls and a "Back to comic" pill. `?touch=1` on the comic page forces the button for desktop testing; `?touch=0` turns it off. A game without on-screen controls (`touchControls` in `GameEmbed.astro`) also shows a line that it needs a keyboard or a controller (`.game-touch-note`). Desktop without `touch=1` is unchanged: the iframe shows, with no button.

**Debug mode:** on the comic page, `?debug=1` adds `&debug=1` to the frame's `src` (set by `gameEmbed.js` from `data-src`).

**Keyboard focus (desktop):** `gameEmbed.js` focuses the iframe when it loads (and again on each load, and once when it sets `src`), so arrows and Space reach the game, not the comic page. It skips this while the reader is typing in a field on the page, and on touch devices. The game swallows the scroll keys (arrows, Space, Page Up/Down) while no text field has focus (`gameInput.js`, `SCROLL_KEYS`), so the iframe never chains a scroll to the page. The game's `.game-iframe:focus` has no outline.

---

## How to assign a game to a specific page

1. Open `src/utils/pageUtils.ts`.
2. Add an entry to `gamePages` inside `getGameConfig`:

```ts
'2-5': {
  gameType: 'switch',
  seed: 99,
  width: 800,
  height: 600,
},
```

3. The page route will automatically render `<GameEmbed>` for that chapter/page combination.

---

## How to add an image to a page

By default every page without a `gamePages` entry shows an image from `getImageSrc`. To use a real asset:

1. Place the image file in `public/`, under a path of your choice.
2. Update `getImageSrc(page)` in `src/utils/pageUtils.ts` to return the correct path for that page number, or refactor the function to accept `chapter` and return a path based on both.

---

## How to wire in a new game type

1. Create the game as a standalone HTML file in `public/games/{name}/index.html`.
2. Add an entry to the `gameFiles` map in `src/components/GameEmbed.astro`:

```ts
'my-game': '/games/my-game/index.html',
```

3. Add a `GameConfig` entry to `gamePages` in `src/utils/pageUtils.ts`:

```ts
'1-20': {
  gameType: 'my-game',
  seed: 7,
  width: 640,
  height: 480,
},
```

4. Inside the game HTML, post `window.parent.postMessage('gameComplete', '*')` when the player finishes, to trigger automatic navigation to the next page.
