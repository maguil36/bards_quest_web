# Reader, Options and Resume Scripts

These scripts handle the interactive layer of the comic reader: the page theme, keyboard navigation, saving the read progress, the Options page, and the resume page. They live in `src/scripts/` and are bundled by Astro into the page. The swearing filter is the one script in `public/js/` (`cleanLanguage.js`), because the Switch game loads it too.

---

## reader.js

**Path:** `src/scripts/reader.js`

Runs on every comic reader page (`src/pages/read/[id]/[page].astro`). It works on the `#reader-root` element and reads the page's data from its `data-*` attributes.

### What it does

- Reads chapter and page metadata from `data-*` attributes on `#reader-root`.
- Resolves the page's theme (see the priority order in `theme-system.md`) and sets `data-theme` on `<html>`.
- Starts the scroll or crawl transition when the page has one (`themeScroll.js`).
- Saves and loads read progress in localStorage (`progress:series-1`) and in a cookie (`savegame`).
- Records each page the reader opens (`progress:visited-series-1`). The Switch game reads this list for its ending.
- Runs the swearing filter on the page text and the dialogue (`window.BQClean.cleanTree`), if `cleanLanguage.js` is loaded.
- Controls the dialogue box and the auto-log setting, and the keyboard keys when they are on.

### Key data attributes read from `#reader-root`

| Attribute | Value |
|-----------|-------|
| `data-chapter` | Current chapter ID (number) |
| `data-total` | Total pages in chapter (number) |
| `data-page` | Current page number |
| `data-default-theme` | Theme name from `getDefaultTheme()` |
| `data-original-theme` | `originalTheme` from `ThemeConfig` (for transitions) |
| `data-overrule-theme` | `'1'` if page forces its theme |
| `data-transition` | Transition type string |

### localStorage keys used

| Key | Purpose |
|-----|---------|
| `mspa:theme` | The reader's theme (read only) |
| `progress:series-1` | JSON `{ chapter, page, at }`: save and load progress |
| `progress:visited-series-1` | JSON array of `"chapter/page"` strings, appended on every reader page load. The Switch ending check reads it. |
| `autosave:series-1` | `'0'`/`'1'`: whether auto-log is on |
| `mspa:nav:keyboard` | `'0'`/`'1'`: whether keyboard navigation is on (read only) |
| `mspa:pesterlog:default` | `'0'`/`'1'`: whether the dialogue box opens on load (read only) |

### Saved game

`saveData(chapter, page)` writes `{ chapter, page, at }` to localStorage (`progress:series-1`) and to a `savegame` cookie (one year). `loadData()` reads the cookie first and falls back to localStorage. `deleteData()` clears both.

### Key functions

| Function | Description |
|----------|-------------|
| `setupScrollTransition(fromTheme, toTheme)` (`themeScroll.js`) | Blends the theme colours over the middle of the scroll (10% to 90%), and switches the theme at 50% |
| `setupCrawlTransition(fromTheme, toTheme)` (`themeScroll.js`) | Draws a crawling gradient band on `--bg`, `--card` and `--surface`, and switches the theme at 80% |
| `saveData(chapter, page)` | Writes the saved game to localStorage and the cookie |
| `loadData()` | Reads the cookie first, then localStorage |
| `deleteData()` | Clears the cookie and the localStorage key |
| `setAuto(on)` | Sets `autosave:series-1` and the label of `#link-auto` |
| `onKey(e)` | Keyboard handler (only when `mspa:nav:keyboard` is `1`): `ArrowRight` goes to the next page, `ArrowLeft` to the `link-back` href, `Space` shows or hides the dialogue. Keys with Alt, Ctrl or Cmd held are ignored. |

### Event listeners wired

| Element ID | Event | Action |
|-----------|-------|--------|
| `link-save` | click | `saveData(chapterId, cur)`, then an alert |
| `link-auto` | click | Toggle auto-log |
| `link-load` | click | Load the saved page, or an alert when there is none |
| `link-delete` | click | Confirm, then `deleteData()` |
| `cmd-next` | click | When auto-log is on, save the next page, then follow the href |
| `btn-toggle-log` | click | Show or hide `#pesterlog` |
| `document` | keydown | `onKey(e)` |

---

## options.js

**Path:** `src/scripts/options.js`

Runs on the Options page (`src/pages/options.astro`). Each control is saved to localStorage when it changes, and applied to the page at once.

### localStorage keys managed

The keys are in the `K` constant at the top of the file:

| Constant | Key | Type | Default | What it controls |
|----------|-----|------|---------|-----------------|
| `K.layout` | `mspa:ui:layout` | `'auto'`/`'mobile'`/`'desktop'` | absent (auto) | The layout: `window.applyLayout()` (`BaseLayout.astro`) sets `data-layout` on `<html>`. The Auto entry of the menu names the layout it gives. |
| `K.autologs` | `mspa:pesterlog:default` | `'0'`/`'1'` | `'0'` | Dialogue box opens on reader pages |
| `K.keyboard` | `mspa:nav:keyboard` | `'0'`/`'1'` | `'0'` | Keyboard navigation. Read by `reader.js`. |
| `K.theme` | `mspa:theme` | theme name / `'default'` | absent | Page colour theme |
| `K.pageFont` | `mspa:font-ui` | `'system'`/`'inter'`/`'comic'` | `'system'` | UI font: sets `data-font` on `<html>` |
| `K.textSize` | `mspa:text-size` | number string | `'18'` | Reader text size: sets `--reader-text` |
| `K.contrast` | `mspa:text:contrast` | `'0'`/`'1'` | `'0'` | High-contrast text: sets `data-contrast` on `<html>` |
| `K.cleanLanguage` | `mspa:clean-language` | `'0'`/`'1'` | `'0'` | Mask swearing (see below) |
| `K.extraFoul` | `mspa:extra-foul` | `'0'`/`'1'` | `'0'` | Added swearing, Rage theme only (see below) |

### Page theme

`applyTheme()` reads the theme dropdown `#opt-theme`:

- `'default'`: removes `data-theme` and deletes the stored key, so the page defaults apply.
- `'space'`: removes `data-theme` and stores `'space'`.
- Any other value: sets `data-theme` and stores the value.

It also sets `data-transition="smooth"` when no transition is set, and runs `applyFoulRows()`.

### Remove foul language

`#opt-clean-language` stores `mspa:clean-language` (`'1'` on). The filter is `public/js/cleanLanguage.js`, which sets `window.BQClean`:

| Member | Purpose |
|--------|---------|
| `enabled()` | The masking option is on, and Rage is not chosen |
| `rage()` | The Rage theme is chosen (`mspa:theme` is `rage`) |
| `spicy()` | Rage is chosen and the extra option is on |
| `clean(text)` | Returns the text as the options say: added swearing when spicy, masked when enabled, otherwise unchanged |
| `cleanTree(root)` | Does the same to each text node under `root`. A `WeakSet` keeps it from processing a node twice. |
| `addFoul(text)` | The added swearing. Deterministic, case-preserving, whole words only. |
| `KEY`, `EXTRA_KEY` | The localStorage keys of the two options |

Masking keeps the first letter and the length (`fucking` becomes `f******`). "hell" and "crap" are left alone, and whole-word lists keep words like "class" and "Dickens" safe.

- Comic pages: `read/[id]/[page].astro` loads it before `reader.js`. `reader.js` runs `BQClean.cleanTree` on `#reader-root` (page text and chat logs).
- Switch game: `index.html` loads it before `dialogue/dialogueLogic.js`. `startTextCrawl` cleans each line before the typewriter starts. Masking keeps the length, so a half-typed word is never shown unmasked. Added swearing is applied to the whole line before the typewriter starts.

### Add extra foul language (Rage theme only)

`#opt-extra-foul` stores `mspa:extra-foul` (`'1'` on). Its row (`#opt-row-extra`) is shown only while the theme dropdown is `rage`. While Rage is chosen, the "Remove foul language" row (`#opt-row-clean`) is hidden instead. `applyFoulRows()` does the switch, and it runs whenever the theme changes.

`addFoul` works in these rules, in order: (a) whole-word swaps (very → fucking, really → really fucking, awful → shitty, stupid → fucking stupid, strange/weird → fucked-up, darn/dang → damn, heck → hell); (b) a question starting with What, Where, Who, Why or How gets "the fuck" after the first word; (c) sentence-start interjections (Oh, Wow, Hey, Huh, Well, Man); (d) "the/this/that" followed by a lowercase word of 4 or more letters (not on the stop list) gets "goddamn " when a character-code sum is divisible by 3; (e) an "!" sentence whose character-code sum is divisible by 4 gets " Fuck!" after it. A newline also ends a sentence.

---

## resume.js

**Path:** `src/scripts/resume.js`

Runs on the `/resume` page (`src/pages/resume.astro`). It redirects the browser at once, with no UI:

1. If `progress:series-1` holds a `{ chapter, page }`, it goes to `/read/{chapter}/{page}`.
2. Otherwise it goes to `/read/1/1`.
3. If reading the storage fails, it goes to `/map`.

The script only reads `progress:series-1`. The reader writes it (see `reader.js`).

---

## How to Add a New User Preference

Follow the pattern in `src/scripts/options.js`:

1. **Choose a localStorage key** with the `mspa:` prefix, for example `mspa:my-feature`.

2. **Add it to the `K` constant** in `options.js`:
   ```js
   const K = {
     // ... existing keys ...
     myFeature: 'mspa:my-feature',
   };
   ```

3. **Write an apply function** that reads the stored value and sets a DOM attribute or CSS property:
   ```js
   const cbMyFeature = $('#opt-my-feature');
   function applyMyFeature() {
     const on = get(K.myFeature, '0') === '1';
     document.documentElement.setAttribute('data-my-feature', on ? '1' : '0');
     if (cbMyFeature) cbMyFeature.checked = on;
   }
   cbMyFeature && cbMyFeature.addEventListener('change', () => {
     set(K.myFeature, cbMyFeature.checked ? '1' : '0');
     applyMyFeature();
   });
   applyMyFeature();
   ```

4. **Add the HTML control** (checkbox, select or range) to `src/pages/options.astro`, with the id `#opt-my-feature`.

5. **Read the key** in any other script that needs it, with the same `mspa:my-feature` key. The boot script in `BaseLayout.astro` sets the attributes before the first paint, so a setting that changes the first paint must be added there too.
