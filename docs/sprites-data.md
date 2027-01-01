# Sprites Data

Each file in `src/sprites/` defines the config type and the factory function for one aspect sprite. `src/components/SpriteConfig.astro` imports the factories. The renderer of each aspect is in `src/scripts/`, one file per aspect (see `docs/sprites-system.md`).

---

## `src/sprites/blood.ts`: Grist Counter

A grist delta per page. The sprite adds up the POV's deltas up to the current page.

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
21 names, in the display order.

```ts
export const gristIconPaths: Record<GristType, string>
```
Maps each `GristType` to its icon under `/images/blood/`. Example: `'Build' → '/images/blood/Build.webp'`.

```ts
export interface GristDelta { [gristType: string]: number }

export interface BloodGristConfig {
  type: 'grist';
  character: string;
  pageNumber: number;
  deltas: GristDelta;
}

export function createBloodConfig(
  pageNumber: number,
  deltas: GristDelta,
  character?: string
): BloodGristConfig
```
- `character` defaults to `''`. The renderer then uses the page's `pov`.
- Positive `deltas` values add grist. Negative values subtract it.

The sums are made in `leftSprite.js` (`gristAt`) and in `src/pages/read/[id]/[page].astro` (the starting grist of the Switch game).

### Adding a new grist type

1. Add the name to the `GristType` union.
2. Add it to `gristOrder` at the desired position.
3. Add the icon path to `gristIconPaths`.
4. Place the icon file at the declared path under `public/images/blood/`.

### Icons

Icon files are in `public/images/blood/`. Zillium's icon is `Zillium.webp` (`/images/blood/Zillium.webp`).

---

## `src/sprites/rage.ts`: Strife Portfolio

The rage aspect's sprite: the POV character's strife portfolio, drawn by `src/scripts/strifeSprite.js` (`render`).

### Exports

```ts
export interface StrifeWeapon { id: string; name: string }        // art: /images/rage/weapons/<id>.webp
export interface StrifeCard { kind: string; weapons: StrifeWeapon[] }  // kind 'axe' shows as "axekind"
export interface RageStrifeConfig { type: 'strife'; cards?: StrifeCard[]; primary?: string }
export const kindIconPaths: Record<string, string>         // kind -> black silhouette, '/images/rage/<Kind>kind.webp'
export const characterStrife: Record<string, StrifeCard[]> // the portfolio of every comic character
export function createRageConfig(cards?: StrifeCard[], primary?: string): RageStrifeConfig
```

Two kinds of picture: a **kind icon** (black silhouette) fills a strife card's window, because a card stands for a kind. **Weapon art** (colour, `public/images/rage/weapons/<id>.webp`) shows one actual weapon. The eight Switch characters match the game's own weapons (Alexis whip and RPG, Austine crossbow, Chloe dual knife, Isabela axe, Nicholas rifle, Opal polearm, Tyson ball and chain, Victor glitch disc). The comic-only characters use sword (bladekind), hammer, spear (polearmkind), bow, axe, mace, staff and dagger (knifekind).

`createRageConfig()` with no arguments uses `characterStrife[pov]`. A page with no rage config gets `{ type: 'strife' }` from `leftSprite.js`.

### The sprite

Closed, it is only the PRIMARY weapon's strife card in the 72px corner. Hovering, focusing or tapping it opens the strife portfolio over the page (absolutely placed, nothing moves; scaled down when the window is too narrow).

The folio copies the reference `reference-images/strifeportfolio.jpg` at its size (474 x 328). `StrifeportfolioFrame.webp` is the empty frame: stacked green sheets, the dark stage with its dotted diagonal pocket stripes and stepped corners, the "strife portfolio" title and 16 strip slots. On it:

- **Strife cards**, one per kind, on the `Strifecard.webp` template: the kind silhouette in the window, up to three of the kind's weapons (colour art) in the side slots, and the kind word left of the printed "kind". Cards alternate between an upper and a lower row from left to right, so they run diagonally, and each is slid into a pocket: its lower-right corner is hidden along a stripe as a 7px staircase. The stage's stepped corners cut off any card that reaches them. Up to 4 cards use the reference size; more use smaller cards.
- **The strip**: every weapon's colour art, one per slot.

The primary weapon's card is always first (top left) and the primary weapon is always the first strip slot; those two are PRIMARY. Dragging a weapon from the strip, or a card that holds one weapon, onto either makes it primary. Enter on a strip slot does the same. The drag uses pointer events, so it works with a mouse and on touch.

- **Pages with the Switch game:** the portfolio is the game's live one (`window.__switchGameStrife`, kept by `src/scripts/gameBridge.js`), for the character being played. A drop asks the game to change that character's start weapon. During a strife the folio says "locked: a strife is on", and a drop shows "can't switch weapons mid-strife!".
- **The Black King page (1-15):** the same messages, spoken by `public/games/black-king/ui/pageStrife.js`: all seven weapons, and the primary card is the one Alexis holds. Swapping in the game changes the card. A drop swaps her weapon and is remembered as the one she starts with (`mspa:strife-primary:alexis`, default whip).
- **Other pages:** `config.cards` or `characterStrife[pov]`. A drop is remembered per character in `localStorage` (`mspa:strife-primary:<character>`).

Styles: `.strife-sprite` and the rules below it in `public/styles/02-base-layout.css`.

### Adding a weapon or kind

1. Add the card to the character in `characterStrife` (`{ kind, weapons: [{ id, name }] }`).
2. Put the colour art at `public/images/rage/weapons/<id>.webp` (square, transparent).
3. For a new kind, add a black silhouette `public/images/rage/<Kind>kind.webp` and its entry in `kindIconPaths`.

---

## `src/sprites/light.ts`: Character Icon Tooltip

Shows the POV character's icon with a hover tooltip. It is drawn only when the active theme is `light`.

### Exports

```ts
export interface LightTooltipConfig {
  type: 'static';
  svg: string;
  tooltip?: string;
}

export const lightCharacterPaths: Record<string, string>
```
Maps 21 character names (lowercase) to SVG icons under `/images/light/`. Covered: `alexis`, `austine`, `chloe`, `isabela`, `nicholas`, `opal`, `tyson`, `victor`, `alice`, `audrey`, `clayton`, `irene`, `nix`, `nix2`, `octavian`, `trenton`, `vettia`, `okwos`, `gwenhas`, `dhesas`, `redacted`.

```ts
export function createLightConfig(tooltip?: string): LightTooltipConfig
```
The config has an empty `svg`. The renderer takes the character icon from `lightCharacterPaths[pov]`. You only specify the tooltip text.

### Adding a new character

1. Add an entry to `lightCharacterPaths` with the character name (lowercase) and icon path.
2. Place the SVG file at the declared path under `public/images/light/`.

---

## `src/sprites/breath.ts`: Echeladder

Character level and rank, with 50 named levels per character.

### Exports

```ts
export interface BreathConfig {
  type: 'breath';
  currentLevel: number;
  pov: string;
}

export function setCharacterLevel(character: string, level: number): void
```
Stores the level of a character (lowercased key) in a module-level record.

```ts
export function getCharacterLevel(character: string): number
```
Returns the stored level, or `1` if none is set.

```ts
export function getLevelName(character: string, level: number): string
```
Returns the level's name. It falls back to the `default` list, then to `"Level {level}"`.

```ts
export function createBreathConfig(levelOrPov: number | string, pov?: string): BreathConfig
```
Two call signatures:
- `createBreathConfig(5)`: an explicit level. `pov` is set from the second argument, or left `''`.
- `createBreathConfig('victor')`: a string POV. The level comes from `getCharacterLevel`.

A numeric level with a POV string also calls `setCharacterLevel(pov, level)`.

The level names are a list of 50 strings per character, in a module-level `characterLevelNames` record (not exported). It has lists for `alexis`, `austine`, `chloe`, `isabela`, `nicholas`, `opal`, `tyson`, `victor`, `nix`, `alice`, `audrey`, `clayton`, `irene`, `trenton`, `vettia`, `octavian`, `okwos`, `gwenhas`, `redacted`, `dhesas`, and `default` (generic "Level 1" to "Level 50").

### Adding level names for a new character

Add an entry to `characterLevelNames`, keyed to the character's lowercase name, with exactly 50 strings. The last entry should follow the pattern `CLASSPECT ASCENDANT`.

---

## `src/sprites/space.ts`: Planet Image

A static planet or location picture for the space aspect.

### Exports

```ts
export type SpaceImageName = keyof typeof spaceImagePaths;
// 'Derse' | 'Prospit' | 'Skaia' | 'Earth' | 'LOXAY1' ... 'LOXAY9' | 'NaN'

export interface PlanetData { name: string; description: string }

export const characterPlanets: Record<string, PlanetData>
```
`characterPlanets` maps 20 named characters (lowercase) to their land name and description. It has a `default` entry too, which is not a character.

```ts
export function createSpaceConfig(imageName: SpaceImageName): { type: 'static'; svg: string }
```
Returns a static config. Its `svg` is an inline `<svg>` with an `<image>` of `/images/space/<name>.svg`. An unknown name falls back to `NaN` (a black circle).

### Adding a new location

1. Add the name and its path to `spaceImagePaths` in the file. The name becomes a valid `SpaceImageName`.
2. Place the SVG at the declared path under `public/images/space/`.

---

## `src/sprites/time.ts`: Animated Clock

The configuration of the time aspect's clock. `src/scripts/clockSprite.js` draws it.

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

- `mode: 'default'`: a live UTC clock. `startTime` and `endTime` are not stored.
- `mode: 'loop'`: cycles start, middles, end, and starts again.
- `mode: 'final'`: plays once and stops at the end.
- `speed` is stored only when it is not 1.
- `trigger` is stored only when it is not `'automatic'`. `clockSprite.js` reads `'click'`. `'game'` is accepted by the type but `clockSprite.js` does not read it.

---

## `src/sprites/mind.ts`: Mental State Tooltip

### Exports

```ts
export interface MindTooltipConfig { type: 'tooltip'; mentalState: string }

export function createMindConfig(mentalState: string): MindTooltipConfig
```

`mentalState` should be 1–3 words (e.g., `'thinking...'`, `'confused'`, `'joyful'`). No renderer draws the `tooltip` type: the page's space sprite stands in (see `docs/sprites-system.md`).

---

## `src/sprites/doom.ts`: Sylladex (captchalogue deck)

### Exports

```ts
export interface DoomInventoryItem { name: string; code?: string }

export interface DoomInventoryConfig {
  type: 'inventory';
  items: DoomInventoryItem[];   // in captchalogue order: the last is the newest (the top of a stack)
  maxSlots?: number;            // deck size; empty slots show as card backs
  modus?: 'stack' | 'queue' | 'array';   // fetch modus, default 'stack'
  gate?: DoomGate;                       // a binary deck under this logic gate (overrides modus)
  bits?: (0 | 1)[];                      // a binary deck's slot bits in ring order (length = deck size)
}

export type DoomGate = 'not' | 'and' | 'or' | 'nor' | 'xor' | 'xnor' | 'nand' | 'buffer';

export function createDoomConfig(
  items: DoomInventoryItem[],
  maxSlots: number = 8,
  modus?: 'stack' | 'queue' | 'array'
): DoomInventoryConfig
```

Pass an empty array for an empty deck. `code` is an optional captchalogue code (up to 8 characters). Without one, the card gets the same kind of 8-character code the game makes.

**Binary decks.** With `gate` set, the deck is a ring of slots under that gate (the game's binary modi). `bits` gives each slot's bit in ring order (its length is the deck size). Without `bits`, the bits are the occupancy: 1 on every slot that holds an item, 0 on the rest, over `maxSlots` (default 9). The items fill the first slots in ring order, and any beyond the deck size go to the hand. Fetchable is computed from the bits with the game's formulas (L = the left neighbour's bit, R = the right one's; the ring wraps): NOT `L == 0`, AND `L && R`, OR `L || R`, NOR `!L && !R`, XOR `L != R`, XNOR `L == R`, NAND `!(L && R)`. BUFFER reads the left neighbour's bit from the previous action, which a static config does not have, so it treats prev = current. Grace: while a deck holds no more cards than its grace (AND 2, every other gate 1), every card is fetchable; past that the gate decides. Empty slots are never fetchable.

```ts
{ type: 'inventory', items: [{ name: 'Axe' }, { name: 'Sanding Block' }], gate: 'and', bits: [1, 0, 1, 1, 0, 1, 0, 0, 1] }
```

### The sprite

Drawn by `src/scripts/sylladexSprite.js` (`render`), styled by `public/styles/05-sylladex.css`. A doom page with no doom config gets an empty 8-card deck.

It is the Switch game's sylladex look (the example_sylladex reference): the game's card art (`/games/switch/images/sylladex/cards/card-<palette>.png`) in the fetch modus colours, copied from the game kit's `PALETTES` (`map/sylladex/ui/kit.js`). The modus picks the palette: queuestack and queue the pink and orange queue cards, stack pink, array blue, tree green, encryption grey, wallet brown, memory purple, pair crimson. The colours reach the CSS as `--syl-frame`, `--syl-shade`, `--syl-ink`, `--syl-band`, `--syl-deck`, set with CSSOM.

- **Closed:** the 72px corner holds the deck's two fetchable cards, framed, one behind and up-left of the other (initials and a short name on each): a stack's top two, a queuestack's queue end behind its stack end, a queue's oldest two, any other modus its first two. An empty deck shows one faint empty card. A binary deck with a gate shows its three modus cards instead, stacked: `ArrayModus.png` at the back, `BinaryModus.png` in the middle, `<Gate>Modus.png` on top. The tooltip gives the gate's rule.
- **Open** (hover, focus or tap): the sylladex bar pops up along the bottom of the window (`position: fixed`, over the page, nothing moves; three stepped frames, none under reduced motion). It shows the strip `sylladex :: captchalogue deck` with the count, then every card in the inventory as the reference deck bar's white cards (the game's `card-face.png`, initials, name, JUJU tag), in the order the game's page lists them (a stack newest first, every other modus oldest first), then the potions after a `potions` rule with their `xN` counts. The bar is at most 45% of the window tall and scrolls. Leaving the corner and the bar folds it away after 250 ms, so crossing between them keeps it up. A **click** (on the corner or anywhere in the bar) pins it open. It stays up when the pointer leaves, until the corner is clicked again, a click lands outside the sprite, or Escape is pressed. A redraw of an open bar (after every action) does not replay the slide-up.
- **Binary deck (`gate` set, or a live binary deck):** the strip reads `sylladex :: captchalogue deck` like every deck. The bar holds only the deck: the slots in ring order, as many a row as the deck's grid has columns (3 when unknown). Each slot is a card with its number, its big bit (1 white face, 0 black face) and the item's name in grey. Fetchable slots are lit (a frame in the gate colour), locked ones dimmed, and empty slots show their bit as a dashed outline. Then a `hand` rule with the hand's items, then the potions. The corner shows the three modus cards (see Closed). Colours come from the game's `palette` (frame / shade / ink) or else the gate's own. The deck behind the cards is the shade. The gate's rule lines (`GATES` in the file) feed the corner's tooltip only.
- **Live play (the Switch game's page):** the binary deck is playable from the bar. Clicking a slot or a hand card selects it (a dashed outline). The column on the right shows its name and fetchability and its buttons: FETCH, USE (when the item can be eaten), DROP for a slot; CAPTCHALOGUE, USE, DROP for a hand card. CAPTCHALOGUE puts the hand card in captchalogue mode: every slot is a target (green outline), and clicking one sends the captchalogue (the engine decides empty vs swap). CANCEL leaves the mode. Each button posts `SWITCH_SYLLADEX_ACTION` through `window.__switchSylladexAction` (`src/scripts/gameBridge.js`) to the game (`map/mapStrifeBridge.js`). The game runs the real action and answers with the deck and a `result` (`ok`, `message`, `action`, `slot`, `hand`), kept once in `window.__switchSylladexResult`. The status line shows the answer, and a refused fetch shakes its slot. Refused during a strife or while not on the map. Pages without the game stay display-only (no buttons, no roles).
- **Pages with the Switch game:** the deck is the game's live one (`window.__switchGameSylladex`, kept by `src/scripts/gameBridge.js` from the game's `SWITCH_SYLLADEX` message): the playing character's modus, items and capacity, then their potions. A binary deck also carries `gate`, `palette`, `slots` (`{ name, code, juju, bit, fetchable, use }` or `{ bit, empty: true }`) and `hand` (`{ name, code, juju, use }`). `use` is true when the item can be eaten.
- **Other pages:** `config.items`, `config.maxSlots` and `config.modus`. With `config.gate`, the binary deck above.

---

## `src/sprites/life.ts`: Health Bar

### Exports

```ts
export interface LifeHealthConfig {
  type: 'healthbar';
  currentHealth: number;
  maxHealth: number;
  showNumbers?: boolean;
}

export function createLifeConfig(
  currentHealth: number,
  maxHealth: number = 100,
  showNumbers: boolean = true
): LifeHealthConfig
```

### Drawing

The life sprite is the game's HEALTH VIAL, drawn by `render` in `src/scripts/healthSprite.js`. The vial's styles are in the Switch game's `switch-battle-vial.css`, which `public/styles.css` loads. It shows the current HP and max HP above the vial, and the character's name below it, in the character's colour.

On the game page and every page after it, the vial shows the HP the player last had in the game. The game sends that as `SWITCH_HEALTH` (see `docs/game-switch-map-characters.md`). `src/scripts/gameBridge.js` saves it in the localStorage key `mspa:switch-health`. Nothing on the site clears that key. Earlier pages use their own life config.

---

## `src/sprites/hope.ts`: God Tier Symbol

### Exports

```ts
export interface HopeGodTierConfig {
  type: 'godtier';
  characterName: string;
  aspect: string;
  class: string;
}

export function createHopeConfig(pov?: string): HopeGodTierConfig
```
Looks up the POV's aspect in `characterAspects` (a module-level record of 21 names, not exported). It defaults to aspect `'hope'` and class `'page'`.

`characterAspects` is not the same mapping as `CHARACTER_ASPECTS` in `public/games/switch/constants.js`. For example, it gives Alexis `time` where the game gives her `rage`.

---

## `src/sprites/heart.ts`: Relationship Quadrant

### Exports

```ts
export type QuadrantType = 'heart' | 'diamond' | 'spade' | 'club' | 'none'

export interface HeartQuadrantConfig {
  type: 'static';
  svg: string;
  quadrant: QuadrantType;
  targetName?: string;
}

export async function createHeartConfig(
  quadrant: QuadrantType,
  targetName?: string
): Promise<HeartQuadrantConfig>
```
Async because it builds the inline SVG string. Its picture is `/images/heart/<quadrant>.svg`. It throws if `quadrant` is not one of the five names.

---

## `src/sprites/void.ts`: Hidden Metadata

### Exports

```ts
export interface VoidMetadataConfig {
  type: 'hidden';
  metadata: Record<string, any>;
  message?: string;
}

export function createVoidConfig(metadata: Record<string, any>, message?: string): VoidMetadataConfig
```

Nothing is drawn. The `message` is stored ROT13-encoded. `leftSprite.js` logs the stored text to the browser console once, when the void theme is shown.

---

## Summary table

| File | Exported factory | Config `type` | Config interface |
|------|------------------|---------------|------------------|
| `blood.ts` | `createBloodConfig` | `'grist'` | `BloodGristConfig` |
| `rage.ts` | `createRageConfig` | `'strife'` | `RageStrifeConfig` |
| `light.ts` | `createLightConfig` | `'static'` | `LightTooltipConfig` |
| `breath.ts` | `createBreathConfig` | `'breath'` | `BreathConfig` |
| `space.ts` | `createSpaceConfig` | `'static'` | (returns `{ type, svg }`) |
| `time.ts` | `createTimeConfig` | `'clock'` | `TimeClockConfig` |
| `mind.ts` | `createMindConfig` | `'tooltip'` | `MindTooltipConfig` |
| `doom.ts` | `createDoomConfig` | `'inventory'` | `DoomInventoryConfig` |
| `life.ts` | `createLifeConfig` | `'healthbar'` | `LifeHealthConfig` |
| `hope.ts` | `createHopeConfig` | `'godtier'` | `HopeGodTierConfig` |
| `heart.ts` | `createHeartConfig` (async) | `'static'` | `HeartQuadrantConfig` |
| `void.ts` | `createVoidConfig` | `'hidden'` | `VoidMetadataConfig` |
