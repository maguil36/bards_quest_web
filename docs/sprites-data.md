# Sprites Data

Each file in `src/sprites/` defines the data model and factory function for one aspect sprite. All files export a default sprite constant and a `create*Config` factory.

---

## `src/sprites/blood.ts` — Grist Counter

Tracks cumulative item inventory across pages using page-based deltas.

### Exports

```ts
export type GristType =
  'Build' | 'Amber' | 'Amethyst' | 'Artifact' | 'Caulk' | 'Chalk' | 'Cobalt' |
  'Diamond' | 'Garnet' | 'Gold' | 'Iodine' | 'Marble' | 'Mercury' | 'Quartz' |
  'Ruby' | 'Rust' | 'Shale' | 'Sulfur' | 'Tar' | 'Uranium' | 'Zillium'
```

```ts
export const gristOrder: GristType[]
```
21-element array defining the canonical display order.

```ts
export const gristIconPaths: Record<GristType, string>
```
Maps each `GristType` to its icon path under `/images/blood/`. Example: `'Build' → '/images/blood/Build.webp'`.

```ts
export interface GristDelta { [gristType: string]: number }

export interface PageGristConfig {
  character: string;
  pageNumber: number;
  deltas: GristDelta;
}

export interface BloodGristConfig {
  type: 'grist';
  character: string;
  pageNumber: number;
  deltas: GristDelta;
}
```

```ts
export function setPageGrist(character: string, pageNumber: number, deltas: GristDelta): void
```
Registers the grist delta for one character on one page into a module-level `Map<string, Map<number, GristDelta>>`.

```ts
export function getCharacterGristAtPage(character: string, pageNumber: number): Record<GristType, number>
```
Accumulates all deltas for `character` up through and including `pageNumber`, returning the running totals.

```ts
export function createBloodConfig(
  pageNumber: number,
  deltas: GristDelta,
  character?: string
): BloodGristConfig
```
- `character` defaults to `''` (renderer will use the page `pov`).
- Positive `deltas` values add grist; negative values subtract.

```ts
export const bloodSprite: BloodGristConfig  // { type: 'grist', character: '', pageNumber: 0, deltas: {} }
```

### Adding a new grist type

1. Add the name to the `GristType` union.
2. Add it to `gristOrder` at the desired position.
3. Add the icon path to `gristIconPaths`.
4. Place the icon file at the declared path under `public/images/blood/`.

### Icons

Icon files are in `public/images/blood/`. Zillium's icon is `Zillium.webp` (`/images/blood/Zillium.webp`).

---

## `src/sprites/rage.ts` — Strife Portfolio

The rage aspect's sprite: the POV character's strife portfolio, rendered by `src/components/StrifeSprite.astro`.

### Exports

```ts
export interface StrifeWeapon { id: string; name: string }        // art: /images/rage/weapons/<id>.webp
export interface StrifeCard { kind: string; weapons: StrifeWeapon[] }  // kind 'axe' shows as "axekind"
export interface RageStrifeConfig { type: 'strife'; cards?: StrifeCard[]; primary?: string }
export const STRIFE_CARD_IMAGE   // '/images/rage/Strifecard.webp', the card template (296 x 376)
export const kindIconPaths: Record<string, string>      // kind -> black silhouette, '/images/rage/<Kind>kind.webp'
export const characterStrife: Record<string, StrifeCard[]>  // every comic character's portfolio
export const rageSprite: RageStrifeConfig               // { type: 'strife' }
export function createRageConfig(cards?: StrifeCard[], primary?: string): RageStrifeConfig
```

Two kinds of picture: a **kind icon** (black silhouette) fills a strife card's window, because a card stands for a kind; **weapon art** (colour, `public/images/rage/weapons/<id>.webp`) shows one actual weapon. The eight Switch characters match the game's own weapons (Alexis whip and RPG, Austine crossbow, Chloe dual knife, Isabela axe, Nicholas rifle, Opal polearm, Tyson ball and chain, Victor glitch disc). The comic-only characters use sword (bladekind), hammer, spear (polearmkind), bow, axe, mace, staff and dagger (knifekind).

`createRageConfig()` with no arguments uses `characterStrife[pov]`. A page that sets no rage config gets `{ type: 'strife' }` (MSPALayout's `updateLeftSprite`).

### The sprite

Closed, it is only the PRIMARY weapon's strife card in the 72px corner. Hovering, focusing or tapping it opens the strife portfolio over the page (absolutely placed, nothing moves; scaled down when the window is too narrow).

The folio copies the reference `public/images/rage/strifeportfolio.jpg` at its size (474 x 328). `StrifeportfolioFrame.webp` is the empty frame: stacked green sheets, the dark stage with its dotted diagonal pocket stripes and stepped corners, the "strife portfolio" title and 16 strip slots. On it:

- **Strife cards**, one per kind, on the `Strifecard.webp` template: the kind silhouette in the window, up to three of the kind's weapons (colour art) in the side slots, and the kind word left of the printed "kind". Cards alternate between an upper and a lower row from left to right, so they run diagonally, and each is slid into a pocket: its lower-right corner is hidden along a stripe as a 7px staircase. The stage's stepped corners cut off any card that reaches them. Up to 4 cards use the reference size; more use smaller cards.
- **The strip**: every weapon's colour art, one per slot.

The primary weapon's card is always first (top left) and the primary weapon is always the first strip slot; those two are PRIMARY. Dragging a weapon from the strip, or a card that holds one weapon, onto either makes it primary; Enter on a strip slot does the same. The drag uses pointer events, so it works with a mouse and on touch.

- **Pages with the Switch game:** the portfolio is the game's live one (`window.__switchGameStrife`, kept by `GameStrifeBridge.astro`), for the character being played. A drop asks the game to change that character's start weapon. During a strife the folio says "locked: a strife is on", and a drop shows "can't switch weapons mid-strife!".
- **The Black King page (1-15):** the same messages, spoken by `public/games/black-king/ui/pageStrife.js`: all seven weapons, and the primary card is the one Alexis holds. Swapping in the game changes the card; a drop swaps her weapon and is remembered as the one she starts with (`mspa:strife-primary:alexis`, default whip).
- **Other pages:** `config.cards` or `characterStrife[pov]`. A drop is remembered per character in `localStorage` (`mspa:strife-primary:<character>`).

Styles: `.strife-sprite` and below in `public/styles/02-base-layout.css`.

### Adding a weapon or kind

1. Add the card to the character in `characterStrife` (`{ kind, weapons: [{ id, name }] }`).
2. Put the colour art at `public/images/rage/weapons/<id>.webp` (square, transparent).
3. For a new kind, add a black silhouette `public/images/rage/<Kind>kind.webp` and its entry in `kindIconPaths`.

---

## `src/sprites/light.ts` — Character Icon Tooltip

Shows the POV character's icon image with a hover tooltip. Only visible when the active theme is `light`.

### Exports

```ts
export interface LightTooltipConfig {
  type: 'static';
  svg: string;
  tooltip?: string;
}
```

```ts
export const lightCharacterPaths: Record<string, string>
```
Maps 21 character names (lowercase) to SVG icon paths under `/images/light/`. Covered: `alexis`, `austine`, `chloe`, `isabela`, `nicholas`, `opal`, `tyson`, `victor`, `alice`, `audrey`, `clayton`, `irene`, `nix`, `nix2`, `octavian`, `trenton`, `vettia`, `okwos`, `gwenhas`, `dhesas`, `redacted`.

```ts
export const lightSprite: LightTooltipConfig  // { type: 'static', svg: '', tooltip: '' }

export function createLightConfig(tooltip?: string): LightTooltipConfig
```
The renderer resolves the character image automatically from `lightCharacterPaths[pov]`. You only specify the tooltip text.

### Adding a new character

1. Add an entry to `lightCharacterPaths` with the character name (lowercase) and icon path.
2. Place the SVG file at the declared path under `public/images/light/`.

---

## `src/sprites/breath.ts` — Echeladder

Character level/rank progression system with 50 named tiers per character.

### Exports

```ts
export interface BreathConfig extends SpriteConfig {
  type: 'breath';
  currentLevel: number;
  pov: string;
}
```

```ts
export const characterLevelNames: Record<string, string[]>
```
Maps character names (lowercase) to a 50-element array of level title strings. Defined for: `alexis`, `austine`, `chloe`, `isabela`, `nicholas`, `opal`, `tyson`, `victor`, `nix`, `alice`, `audrey`, `clayton`, `irene`, `trenton`, `vettia`, `octavian`, `okwos`, `gwenhas`, `redacted`, `dhesas`, plus `default` (generic "Level 1" through "Level 50").

```ts
export function setCharacterLevel(character: string, level: number): void
```
Writes to a module-level `characterLevels` record (lowercased key).

```ts
export function getCharacterLevel(character: string): number
```
Returns stored level or `1` if not set.

```ts
export function getLevelName(character: string, level: number): string
```
Returns `characterLevelNames[character][level - 1]`, falling back to the `default` array or `"Level {level}"`.

```ts
export function createBreathConfig(levelOrPov: number | string, pov?: string): BreathConfig
```
Two call signatures:
- `createBreathConfig(5)` — explicit level, `pov` set via second arg or left `''`.
- `createBreathConfig('victor')` — string pov, level looked up from `getCharacterLevel`.

Calling with a numeric level and a pov string also calls `setCharacterLevel(pov, level)`.

```ts
export const breathSprite: (config: BreathConfig) => string  // returns ''
```

### Adding level names for a new character

Add an entry to `characterLevelNames` keyed to the character's lowercase name, with exactly 50 strings. The last entry should follow the pattern `CLASSPECT ASCENDANT`.

---

## `src/sprites/space.ts` — Planet Image

Displays a static planet or location SVG for the space aspect panel.

### Exports

```ts
export type SpaceImageName =
  'Derse' | 'Prospit' | 'Skaia' | 'Earth' |
  'LOXAY1' | 'LOXAY2' | 'LOXAY3' | 'LOXAY4' | 'LOXAY5' |
  'LOXAY6' | 'LOXAY7' | 'LOXAY8' | 'LOXAY9' | 'NaN'
```

```ts
export const spaceSprite: { type: 'static'; svg: string }
// Default black circle SVG
```

```ts
export interface PlanetData { name: string; description: string }

export const characterPlanets: Record<string, PlanetData>
```
Maps 20 named characters (lowercase) to their land name and lore description. Includes a `default` fallback key (not a named character).

```ts
export function createSpaceConfig(imageName: SpaceImageName): { type: 'static'; svg: string }
```
Returns a static config whose `svg` is an inline `<svg>` containing an `<image href="...">` pointing at `/images/space/{name}.svg`. Falls back to `NaN` (black circle) if the name is unknown.

### Adding a new location

1. Add the name to the `spaceImagePaths` record inside the file with its path.
2. Add the name to the `SpaceImageName` type.
3. Place the SVG at the declared path under `public/images/space/`.

---

## `src/sprites/time.ts` — Animated Clock

Defines the configuration schema for the time aspect clock widget.

### Exports

```ts
export type TimeValue = string   // 'HH:MM:SS' | 'random' | 'NaN' | '= X' | '+ X' | '> X' | '> random' | '> NaN'
export type DateValue = string   // 'YYYY:MM:DD' | 'random' | 'NaN' | '= X' | '+ X' | '> X' | '> random' | '> NaN'

export interface TimeClockConfig {
  type: 'clock';
  mode: 'default' | 'loop' | 'final';
  startTime?: TimeValue;
  startDate?: DateValue;
  middleTimes?: TimeValue[];
  middleDates?: DateValue[];
  endTime?: TimeValue;
  endDate?: DateValue;
  speed?: number;
  trigger?: 'automatic' | 'click' | 'game';
}
```

```ts
export const timeSprite: TimeClockConfig  // { type: 'clock', mode: 'default' }

export function createTimeConfig(
  mode: 'default' | 'loop' | 'final',
  startTime?: TimeValue,
  endTime?: TimeValue,
  options?: {
    startDate?: DateValue;
    middleTimes?: TimeValue[];
    middleDates?: DateValue[];
    endDate?: DateValue;
    speed?: number;
    trigger?: 'automatic' | 'click' | 'game';
  }
): TimeClockConfig
```

- `mode: 'default'` — live UTC clock; `startTime` and `endTime` are ignored.
- `mode: 'loop'` — cycles start → middles → end → start.
- `mode: 'final'` — plays once and stops at end.
- `speed` defaults to `1`; not stored if equal to `1`.
- `trigger` defaults to `'automatic'`; not stored if `'automatic'`.

---

## `src/sprites/mind.ts` — Mental State Tooltip

### Exports

```ts
export interface MindTooltipConfig { type: 'tooltip'; mentalState: string }

export const mindSprite  // { type: 'tooltip', mentalState: 'focused' }

export function createMindConfig(mentalState: string): MindTooltipConfig
```

`mentalState` should be 1–3 words (e.g., `'thinking...'`, `'confused'`, `'joyful'`).

---

## `src/sprites/doom.ts` — Sylladex (captchalogue deck)

### Exports

```ts
export interface DoomInventoryItem { name: string; code?: string }

export interface DoomInventoryConfig {
  type: 'inventory';
  items: DoomInventoryItem[];   // in captchalogue order: the last is the newest
  maxSlots?: number;            // deck size; empty slots show as card backs
  modus?: 'stack' | 'queue' | 'array';   // fetch modus, default 'stack'
  gate?: DoomGate;                       // a binary deck under this logic gate (overrides modus)
  bits?: (0 | 1)[];                      // a binary deck's slot bits in ring order (length = deck size)
}

export type DoomGate = 'not' | 'and' | 'or' | 'nor' | 'xor' | 'xnor' | 'nand' | 'buffer';

export const doomSprite  // { type: 'inventory', items: [], maxSlots: 8 }

export function createDoomConfig(
  items: DoomInventoryItem[],
  maxSlots: number = 8,
  modus?: 'stack' | 'queue' | 'array'
): DoomInventoryConfig
```

Pass an empty array for an empty deck. `code` is an optional captchalogue code (up to 8 characters); without one, the card gets the same kind of 8-character code the game makes.

**Binary decks.** With `gate` set, the deck is a ring of slots under that gate (the game's binary modi). `bits` gives each slot's bit in ring order (its length is the deck size; without it the bits are the occupancy: 1 on every slot that holds an item, 0 on the rest, over `maxSlots`, default 9). The items fill the first slots in ring order, and any beyond the deck size go to the hand. Fetchable is computed from the bits with the game's formulas (L = the left neighbour's bit, R = the right one's; the ring wraps): NOT `L == 0`, AND `L && R`, OR `L || R`, NOR `!L && !R`, XOR `L != R`, XNOR `L == R`, NAND `!(L && R)`, BUFFER reads the left neighbour's bit from the previous action, which a static config does not have, so it treats prev = current. Grace: while a deck holds no more cards than its grace (AND 2, every other gate 1), every card is fetchable; past that the gate decides. Empty slots are never fetchable.

```ts
{ type: 'inventory', items: [{ name: 'Axe' }, { name: 'Sanding Block' }], gate: 'and', bits: [1, 0, 1, 1, 0, 1, 0, 0, 1] }
```

### The sprite

Drawn by `src/components/SylladexSprite.astro` (`renderSylladexSprite`), styled by `public/styles/09-sylladex.css`. A doom page with no doom config gets an empty 8-card deck.

It is the Switch game's sylladex look (the example_sylladex reference): the game's card art (`/games/switch/images/sylladex/cards/card-<palette>.png`) in the fetch modus colours, copied from the game kit's `PALETTES` (`map/sylladex/ui/kit.js`). The modus picks the palette: queuestack and queue the pink and orange queue cards, stack pink, array blue, tree green, encryption grey, wallet brown, memory purple, pair crimson. The colours reach the CSS as `--syl-frame`, `--syl-shade`, `--syl-ink`, `--syl-band`, `--syl-deck`, set with CSSOM.

- **Closed:** the 72px corner holds the deck's two fetchable cards, framed, one behind and up-left of the other (initials and a short name on each): a stack's top two, a queuestack's queue end behind its stack end, a queue's oldest two, any other modus its first two. An empty deck shows one faint empty card. A binary deck with a gate shows its three modus cards instead, stacked: `ArrayModus.png` at the back, `BinaryModus.png` in the middle, `<Gate>Modus.png` on top; the tooltip gives the gate's rule.
- **Open** (hover, focus or tap): the sylladex bar pops up along the bottom of the window (`position: fixed`, over the page, nothing moves; three stepped frames, none under reduced motion): the strip `sylladex :: captchalogue deck` with the count, then every card in the inventory as the reference deck bar's white cards (the game's `card-face.png`, initials, name, JUJU tag), in the order the game's page lists them (a stack newest first, every other modus oldest first), then the potions after a `potions` rule with their `xN` counts. The bar is at most 45% of the window tall and scrolls. Leaving the corner and the bar folds it away after 250 ms, so crossing between them keeps it up. A **click** (on the corner or anywhere in the bar) pins it open: it stays up when the pointer leaves, until the corner is clicked again, a click lands outside the sprite, or Escape is pressed. A redraw of an open bar (after every action) does not replay the slide-up.

- **Binary deck (`gate` set, or a live binary deck):** the strip reads `sylladex :: captchalogue deck` like every deck. The bar holds only the deck: the slots in ring order, as many a row as the deck's grid has columns (3 when unknown). Each slot is a card with its number, its big bit (1 white face, 0 black face) and the item's name in grey; fetchable slots are lit (a frame in the gate colour), locked ones dimmed, empty slots show their bit as a dashed outline. Then a `hand` rule with the hand's items, then the potions. The corner shows the three modus cards (see Closed). Colours come from the game's `palette` (frame / shade / ink) or else the gate's own; the deck behind the cards is the shade. The gate's rule lines (`GATES` in the file) feed the corner's tooltip only.
- **Live play (the Switch game's page):** the binary deck is playable from the bar. Clicking a slot or a hand card selects it (a dashed outline); the column on the right shows its name and fetchability and its buttons: FETCH, USE (when the item can be eaten), DROP for a slot; CAPTCHALOGUE, USE, DROP for a hand card. CAPTCHALOGUE puts the hand card in captchalogue mode: every slot is a target (green outline), and clicking one sends the captchalogue (the engine decides empty vs swap); CANCEL leaves the mode. Each button posts `SWITCH_SYLLADEX_ACTION` through `window.__switchSylladexAction` (`GameStrifeBridge.astro`) to the game (`mapStrifeBridge.js`), which runs the real action and answers with the deck and a `result` (`ok`, `message`, `action`, `slot`, `hand`), kept once in `window.__switchSylladexResult`. The status line shows the answer; a refused fetch shakes its slot. Refused during a strife or while not on the map. Pages without the game stay display-only (no buttons, no roles).
- **Pages with the Switch game:** the deck is the game's live one (`window.__switchGameSylladex`, kept by `GameStrifeBridge.astro` from the game's `SWITCH_SYLLADEX` message): the playing character's modus, items and capacity, then their potions. A binary deck also carries `gate`, `palette`, `slots` (`{ name, code, juju, bit, fetchable, use }` or `{ bit, empty: true }`) and `hand` (`{ name, code, juju, use }`); `use` is true when the item can be eaten.
- **Other pages:** `config.items`, `config.maxSlots` and `config.modus`; with `config.gate`, the binary deck above.

---

## `src/sprites/life.ts` — Health Bar

### Exports

```ts
export interface LifeHealthConfig {
  type: 'healthbar';
  currentHealth: number;
  maxHealth: number;
  showNumbers?: boolean;
}

export const lifeSprite  // { type: 'healthbar', currentHealth: 100, maxHealth: 100, showNumbers: true }

export function createLifeConfig(
  currentHealth: number,
  maxHealth: number = 100,
  showNumbers: boolean = true
): LifeHealthConfig
```

### Drawing

The life sprite is the game's HEALTH VIAL, drawn by `renderHealthBarSprite` in `SpriteRenderers.astro` (the vial CSS is loaded by `MSPALayout.astro`). It shows the current HP and max HP above the vial, and the character's name below it, in the character's colour.

On the game page and every page after it, the vial shows the HP the player last had in the game. The game sends that as `SWITCH_HEALTH` (see `docs/game-switch-map-characters.md`); `GameStrifeBridge.astro` saves it in localStorage key `mspa:switch-health`, and the site's Reset clears it. Earlier pages use their own life config, as before.

---

## `src/sprites/hope.ts` — God Tier Symbol

### Exports

```ts
export interface HopeGodTierConfig {
  type: 'godtier';
  characterName: string;
  aspect: string;
  class: string;
}
```

```ts
export const characterAspects: Record<string, string>
```
Maps 21 character names (lowercase) to their aspect string. Note: this mapping reflects the hope.ts file's internal assignment and may differ from `CHARACTER_ASPECTS` in the game constants.

```ts
export const hopeSprite  // { type: 'godtier', characterName: 'Unknown', aspect: 'hope', class: 'page' }

export function createHopeConfig(pov?: string): HopeGodTierConfig
```
Looks up `characterAspects[pov.toLowerCase()]`; defaults to aspect `'hope'` and class `'page'`.

---

## `src/sprites/heart.ts` — Relationship Quadrant

### Exports

```ts
export type QuadrantType = 'heart' | 'diamond' | 'spade' | 'club' | 'none'

export interface HeartQuadrantConfig {
  type: 'static';
  svg: string;
  quadrant: QuadrantType;
  targetName?: string;
}

export const heartQuadrantPaths: Record<QuadrantType, string>
// '/images/heart/{quadrant}.svg' for each of the 5 types
```

```ts
export const heartSprite  // { type: 'static', svg: <heart SVG>, quadrant: 'heart' }

export async function createHeartConfig(
  quadrant: QuadrantType,
  targetName?: string
): Promise<HeartQuadrantConfig>
```
Async because it builds an inline SVG string. Throws if `quadrant` is not a valid key.

---

## `src/sprites/void.ts` — Hidden Metadata

### Exports

```ts
export interface VoidMetadataConfig {
  type: 'hidden';
  metadata: Record<string, any>;
  message?: string;
}

export const voidSprite  // { type: 'hidden', metadata: {}, message: undefined }

export function createVoidConfig(metadata: Record<string, any>, message?: string): VoidMetadataConfig
```

The `message` string is encoded with ROT13 before storage. Not rendered visibly; messages are logged to the browser console.

---

## `src/sprites/default.ts` — Fallback SVG

### Exports

```ts
export const defaultSprite: string
```

An inline SVG string: a 72×72 grey radial-gradient circle with three darker inner circles. Used when no config is found for a page/aspect combination.

---

## Summary table

| File | Default export | Factory | Config type field |
|------|---------------|---------|------------------|
| `blood.ts` | `bloodSprite` | `createBloodConfig` | `'grist'` |
| `rage.ts` | `rageSprite` | `createRageConfig` | `'strife'` |
| `light.ts` | `lightSprite` | `createLightConfig` | `'static'` |
| `breath.ts` | `breathSprite` (fn) | `createBreathConfig` | `'breath'` |
| `space.ts` | `spaceSprite` | `createSpaceConfig` | `'static'` |
| `time.ts` | `timeSprite` | `createTimeConfig` | `'clock'` |
| `mind.ts` | `mindSprite` | `createMindConfig` | `'tooltip'` |
| `doom.ts` | `doomSprite` | `createDoomConfig` | `'inventory'` |
| `life.ts` | `lifeSprite` | `createLifeConfig` | `'healthbar'` |
| `hope.ts` | `hopeSprite` | `createHopeConfig` | `'godtier'` |
| `heart.ts` | `heartSprite` | `createHeartConfig` (async) | `'static'` |
| `void.ts` | `voidSprite` | `createVoidConfig` | `'hidden'` |
| `default.ts` | `defaultSprite` (string) | — | — |
