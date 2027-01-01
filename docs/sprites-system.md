# Sprites System

Sprites are the small 72×72 decorative panels beside the comic panel. The left sprite shows the aspect config of the page's current theme. The right sprite shows the aspect symbol of that theme.

---

## Files

| File | Role |
|------|------|
| `src/components/SpriteConfig.astro` | `pageConfigs` (the data for each page) and `defaultPageConfig` |
| `src/sprites/*.ts` | One file per aspect: its config type and factory function (see `docs/sprites-data.md`) |
| `src/layouts/MSPALayout.astro` | Writes the page's sprite data into `<script id="sprite-data">` |
| `src/scripts/leftSprite.js` | Reads that data, picks the config of the current theme, draws it, and redraws on theme changes. Draws the static and god tier sprites, and loads the code of the others. Exposes `window.updateLeftSprite`. |
| `src/scripts/clockSprite.js` | The time aspect's clock. `startClock` runs the hands. |
| `src/scripts/breathSprite.js` | The breath aspect's echeladder |
| `src/scripts/healthSprite.js` | The life aspect's health vial |
| `src/scripts/gristSprite.js` | The blood aspect's grist counter |
| `src/scripts/strifeSprite.js` | The rage aspect's strife portfolio |
| `src/scripts/sylladexSprite.js` | The doom aspect's sylladex |
| `src/scripts/gameBridge.js` | Receives the live data from the Switch and Black King games |

---

## Which Sprite Shows

`leftSprite.js` takes the config of the theme on `<html data-theme>` (the `space` config when no theme is set), and draws it with the renderer for its `type`.

| Aspect (theme) | Config `type` | Renderer | Notes |
|----------------|---------------|----------|-------|
| time | `clock` | `render` in `clockSprite.js` | Animated clock, with dates above it |
| space | `static` | `renderStatic` | An SVG picture of a planet or location |
| breath | `breath` | `render` in `breathSprite.js` | Echeladder of 50 named levels, for the POV character |
| light | `static` | `renderStatic` | Character icon with a tooltip. Only on the light theme, and only when the POV has an icon. |
| heart | `static` | `renderStatic` | A relationship quadrant picture |
| mind | `tooltip` | none | No renderer takes this type: the page's space sprite stands in |
| hope | `godtier` | `renderGodTier` | God tier symbol of the POV character |
| rage | `strife` | `render` in `strifeSprite.js` | The POV's strife portfolio (closed: the primary weapon's card) |
| life | `healthbar` | `render` in `healthSprite.js` | The game's health vial |
| doom | `inventory` | `render` in `sylladexSprite.js` | The POV's sylladex |
| blood | `grist` | `render` in `gristSprite.js` | Grist counter |
| void | `hidden` | none | Nothing is drawn. The message is logged to the console once. |

The right sprite (`#aspect-sprite`) shows `/images/aspects/<theme>.svg`.

---

## Page Data

`MSPALayout.astro` writes this JSON into the page:

```js
{ page, config, grist }
```

- `config`: `pageConfigs[page]` from `SpriteConfig.astro`, or `defaultPageConfig` when the page has no entry. The whole page entry is passed, not one aspect at a time.
- `grist`: every page's grist deltas, `{ character: { pageNumber: deltas } }`.

When a page has no config for the current theme, `leftSprite.js` uses these defaults:

| Theme | Default when the page has no config for it |
|-------|--------------------------------------------|
| breath | `{ type: 'breath', pov }`, at the POV's last known level (`getCharacterLevel`) |
| rage | `{ type: 'strife' }` (the POV's own portfolio) |
| doom | An empty deck of 8 slots |
| any other | Nothing is drawn |

The POV is `config.pov`, or `'alexis'` when the page has none.

### `pageConfigs` (SpriteConfig.astro)

```ts
export const pageConfigs: Record<number, Record<string, any>>
```

The key is the page number. The value has a `pov` field (the lowercase character name) and one entry per aspect. The file has entries for pages 1 to 20. Example:

```ts
1: {
  pov: 'victor',
  time: createTimeConfig('loop', '12:30:50', '+ 0', { startDate: '2026:01:01', middleTimes: ['+ 5', '= 5', '+ 0', '+ 5'] }),
  space: createSpaceConfig('Earth'),
  breath: createBreathConfig(1),
  light: createLightConfig('Alexis appears'),
  heart: await createHeartConfig('heart'),
  mind: createMindConfig('observing'),
  doom: createDoomConfig([{ name: 'Trophy' }]),
  blood: createBloodConfig(20, { 'Build': 50, 'Amethyst': 10 }),
  void: createVoidConfig({ page: 1 }, 'The journey begins in silence.'),
},
```

| Field | Factory (in `src/sprites/`) | Config `type` |
|-------|-----------------------------|---------------|
| `time` | `createTimeConfig(mode, startTime?, endTime?, options?)` | `clock` |
| `space` | `createSpaceConfig(name)` | `static` |
| `breath` | `createBreathConfig(levelOrPov, pov?)` | `breath` |
| `light` | `createLightConfig(tooltip?)` | `static` |
| `heart` | `await createHeartConfig(quadrant, targetName?)` | `static` |
| `mind` | `createMindConfig(mentalState)` | `tooltip` |
| `hope` | `createHopeConfig(pov?)` | `godtier` |
| `rage` | `createRageConfig(cards?, primary?)` | `strife` |
| `life` | `createLifeConfig(currentHealth, maxHealth?, showNumbers?)` | `healthbar` |
| `doom` | `createDoomConfig(items, maxSlots?, modus?)` | `inventory` |
| `blood` | `createBloodConfig(pageNumber, deltas, character?)` | `grist` |
| `void` | `createVoidConfig(metadata, message?)` | `hidden` |

Any aspect a page leaves out is not drawn, unless `leftSprite.js` has a default for it (see the table above).

### Breath levels

`SpriteConfig.astro` sets the levels after the page list is built, in two passes:

- **Pass 1**: every page with a `breath` config sets the level of its POV (`setCharacterLevel`).
- **Pass 2**: every page with a `pov` but no `breath` config gets the POV's last known level.

So a `breath` config is only needed where the level changes.

### `defaultPageConfig`

The config of a page that has no entry in `pageConfigs`. Its `pov` is `'redacted'`, and it has an entry for each aspect at a safe default (the space picture `Earth`, a `none` quadrant, a full health bar, an empty deck).

---

## Loading

`leftSprite.js` loads the code of each aspect only when a page shows it:

- Each file with code of its own (the `*Sprite.js` files above) exports one function, `render(container, config, pov)`. The grist counter also takes the `inventory`.
- `LOAD` in `leftSprite.js` maps each config `type` to its file. The import is made the first time the type is shown. Until the code arrives, the sprite that was there stays. Then it is drawn, unless a newer update has started in the meantime. A failed import leaves the sprite as it was.
- On a page with a game (`iframe.game-iframe`), the theme can change at any time. Once the window has loaded, the code of every aspect loads while the browser is idle (`requestIdleCallback`, or after 1.5 s where that is missing). This only fills the loaded code. It does not draw anything.
- At build time, a page whose `data-page-theme` names a theme (its `theme` or `originalTheme`) gets a `<link rel="modulepreload">` for the file of that theme's sprite (`preloadSprites` in `tools/site/buildSteps.mjs`). The code starts loading with the page.

The static and god tier sprites are small, so they are in `leftSprite.js` and always load with it.

---

## Renderers

### Clock (`render` in `clockSprite.js`)

Fills the container with a `#clock-canvas` (72×72) and a `#clock-date` label above it, then starts the hands with `startClock(canvas, label, config)`.

The clock sleeps between changes. After each frame it works out how many real seconds pass until what it draws can change: the next second for a live clock, the end of a pause, the next step of a time, or the next click for a clock that waits for one. It then waits that long, and does not draw or run frames in between. A clock that will not change again stops. A wait longer than an hour ends after an hour, and the clock then works out the wait again.

### Static (`renderStatic` in `leftSprite.js`)

Sets `container.innerHTML` to `config.svg`. On the light theme, with a character icon for the POV and a `tooltip` in the config, it draws the icon with the tooltip instead.

### Breath (`render` in `breathSprite.js`)

The current level is `config.currentLevel`, then `config.level`, then the POV's last known level (`getCharacterLevel`). A scrollable echeladder of 50 levels, with the level names of the POV (`getLevelName`). The rungs have colours from a seeded random palette per character. It has up and down buttons, a draggable thumb and wheel scrolling. It scrolls to the current level when drawn. Its styles are in `public/styles/02-base-layout.css`.

### God tier (`renderGodTier` in `leftSprite.js`)

An image of `/images/aspects/<aspect>.svg` at 72×72, with a title such as `Alexis - page of time`.

### Health bar (`render` in `healthSprite.js`)

The game's HEALTH VIAL, scaled into the 72×72 box. It shows the current and maximum HP above the vial (unless `showNumbers` is false), and the character's name below it. The vial's styles are in the Switch game's `switch-battle-vial.css`, loaded by `public/styles.css`.

On the game page and on every page after it, the vial shows the HP the player last had in the game. Earlier pages use their own life config.

### Grist (`render` in `gristSprite.js`)

The grist counter. Its totals come from:

- the Switch game, while the game has sent totals: `window.__switchGameGrist` (all 21 types, zeros hidden). The game's totals replace the page's own.
- otherwise the comic: the sum of the POV's deltas on every page up to this one (`gristAt` in `leftSprite.js`).

Only grist types above zero are shown. Each amount is shown as `1,600`, `12.5k`, `340k`, `4.2M`, or `ZILLION` from a billion. Longer amounts get the `grist-amount-wide` class. Hovering cycles through the types with the wheel. `window.__gristShown` keeps the type the reader scrolled to, across redraws.

### Strife and sylladex

`render` in `strifeSprite.js` and `render` in `sylladexSprite.js` are described in `docs/sprites-data.md`, with the config they read.

---

## Game Data

The Switch and Black King games send their state to the page with `postMessage`. `src/scripts/gameBridge.js` accepts these messages only from the page's own origin. Some messages are also checked against the game's frame. The data is kept on `window`, and the sprites read it from there.

| Message from the game | Kept in | Used by |
|-----------------------|---------|---------|
| `SWITCH_GRIST` | `window.__switchGameGrist` | grist counter |
| `SWITCH_STRIFE` | `window.__switchGameStrife` | strife portfolio |
| `SWITCH_SYLLADEX` | `window.__switchGameSylladex` | sylladex |
| `SWITCH_HEALTH` | `window.__switchGameHealth` and localStorage `mspa:switch-health` | health vial |

The page sends these to the game:

| Page call | Message to the game |
|-----------|---------------------|
| `window.__switchStrifeSet(weaponId)` | `SWITCH_STRIFE_SET` |
| `window.__switchSylladexAction(action, args)` | `SWITCH_SYLLADEX_ACTION` |

The Switch game sends `SWITCH_GRIST` from `map/mapGrist.js` (`broadcastGrist`). Each amount is a number. A negative value is set to 0, and a non-number is dropped. The Black King game sends the same message for the grist Alexis holds in the fight (`ui/pageSprites.js`), at most every 300 ms.

Each game message is described in `docs/game-switch-map-characters.md` and `docs/game-black-king-contracts.md`.

---

## How to configure sprites for a new page

1. Open `src/components/SpriteConfig.astro`.
2. Add a new entry to the `configs` object in `pageConfigs`:

```ts
42: {
  pov: 'opal',                                          // required
  time: createTimeConfig('default'),                    // UTC clock
  space: createSpaceConfig('LOXAY3'),                   // specific planet
  breath: createBreathConfig(12),                       // set level (optional if unchanged)
  light: createLightConfig('Victor appears'),           // tooltip text
  heart: await createHeartConfig('diamond', 'Victor'),  // quadrant + target
  life: createLifeConfig(80, 100),                      // current/max HP
  doom: createDoomConfig([{ name: 'Key', code: 'KEY1' }]),
  blood: createBloodConfig(42, { 'Build': 5, 'Gold': 3 }),
  void: createVoidConfig({ page: 42 }, 'Optional console message.'),
},
```

3. An aspect that is left out is not drawn, unless `leftSprite.js` has a default for it (see "Which Sprite Shows").
4. `breath` can be omitted. Pass 2 uses the last level set for that `pov`.
5. `heart` needs `await` because its factory is async.
