# Theme System

The theme system controls the colour scheme of the site. Every comic page has a default theme. The reader can override it on the Options page. The embedded game can ask the parent page to change its theme with `postMessage`.

---

## Priority Order

The boot script in `BaseLayout.astro` (before the first paint) and `src/scripts/reader.js` (on comic pages) resolve the theme. The priority is (highest first):

1. **Page overrule**: if the page's `ThemeConfig` has `overrule: true`, its theme is used whatever the reader chose.
2. **Reader's choice**: a theme the reader picked on the Options page (not `default`) is used. `space` counts as a choice.
3. **Page default**: the theme `ThemeConfig` gives this chapter and page.
4. **Fallback**: `space`, the dark default, when no other theme applies.

Special cases:
- The reader picks `default`: the choice is removed, and the page defaults apply.
- The reader picks `space`: the dark theme is used on every page, unless the page overrules.
- When the reader has chosen a theme, the page's transitions are turned off (`instant`), unless the page overrules.

---

## ThemeConfig.astro

**Path:** `src/components/ThemeConfig.astro`

### Interface

```ts
export interface ThemeConfig {
  theme: string;
  originalTheme?: string;   // What theme to transition FROM (optional)
  overrule?: boolean;       // Defaults to false. true = ignore user prefs
  transition?: 'smooth' | 'instant' | 'fast' | 'slow' | 'fade' | 'scroll' | 'crawl';
}
```

### Main function

```ts
export function getDefaultTheme(chapterId: number, pageNumber: number): ThemeConfig | null
```

Returns the `ThemeConfig` of the given chapter and page, or `null` when the page has none (the page then uses `space`, or the reader's own choice). The body of the function holds the page list. It is the only place to edit.

The current list covers chapter 1, pages 1 to 20. `MSPALayout.astro` calls it for every comic page, and `src/pages/read/[id]/[page].astro` reads it for the reader's data attributes.

---

## Transition Types

`reader.js` sets the page's transition with the `data-transition` attribute on `<html>`. The CSS rules are in `public/styles/01-theme.css` (`smooth`, `instant`, `fast`, `slow`) and `public/styles/03-base-reader.css` (`fade`, `scroll`).

| Type | CSS duration | Notes |
|------|-------------|-------|
| `smooth` | 2s ease-in-out | Default when `transition` is omitted |
| `instant` | none | No animation at all |
| `fast` | 0.5s ease-in-out | Quick change |
| `slow` | 4s ease-in-out | Dramatic effect |
| `fade` | 2s ease-in-out, with opacity | Like `smooth`, and the opacity also changes |
| `scroll` | JS-driven | Colours blend as the reader scrolls. Needs `originalTheme`. |
| `crawl` | JS-driven | A gradient band crawls up from the bottom of the window as the reader scrolls. Needs `originalTheme`. |

### scroll transition details

`setupScrollTransition(fromTheme, toTheme)` in `src/scripts/themeScroll.js`. The colours blend over the middle of the page: the blend starts at 10% of the scroll and ends at 90%, with an eased curve. It sets the inline custom properties `--bg-color`, `--text-color`, `--accent-color`, `--panel-bg`, and the base vars `--bg`, `--text`, `--accent`, `--card`, `--surface`. `data-theme` changes to the target theme at 50% of the scroll. Scrolling back up returns to the first theme.

### crawl transition details

`setupCrawlTransition(fromTheme, toTheme)` in `src/scripts/themeScroll.js`. A gradient two windows tall crawls up the page at 1.25 times the scroll speed. It sets a `linear-gradient` on `--bg`, `--card` and `--surface`, with `background-attachment: fixed`. Text and accent colours are averaged over the scroll. `data-theme` changes to the target theme at 80% of the scroll.

---

## Available Themes

12 themes are defined in `public/styles/01-theme.css` as `html[data-theme="..."]` selectors:

| Theme name | Key color / style |
|------------|------------------|
| `space` | Dark (#0f1014 bg), blue accent (#4da3ff). The default. |
| `breath` | Light (#F3F4F9 bg), blue accent (#007eb4) |
| `light` | White bg, orange accent (#ff8000) |
| `time` | Dark with red tint, red accent (#ff4d4d) |
| `heart` | Dark with pink tint, pink accent (#ff4da6) |
| `mind` | Dark with teal tint, teal accent (#00c2a0) |
| `hope` | Near-white (color-mix #dddddd/gold 5%), gold accent (#df9f03) |
| `rage` | Dark with purple tint, cyan accent (#00ffff), magenta text |
| `life` | Mid-grey (#535353 bg), dark green accent (#043400), CSS `--text: #000000` (black). `THEME_COLORS` in `themeScroll.js` uses `text: '#ffffff'`, so the two disagree. |
| `doom` | Black bg, dark green accent (#204020), CSS `--text: #000000` (black). `THEME_COLORS` in `themeScroll.js` uses `text: '#888888'`, so the two disagree. |
| `blood` | Cream (#ffffee bg), dark red text (#800000), navy accent (#100068) |
| `void` | Dark with indigo tint, indigo accent (#4f46e5) |

The `space` theme is the no-colour fallback. When the effective theme is `space`, the code removes `data-theme` from `<html>` (`setTheme` in `theme.js`). A `html[data-theme="space"]` selector also exists.

### Character themes (8 playable characters)

The Switch game sets the theme of the playing character. These are the mappings in `CHARACTER_ASPECTS` (`public/games/switch/constants.js`):

| Character | Aspect theme |
|-----------|-------------|
| Opal | `space` |
| Nicholas | `light` |
| Isabela | `blood` |
| Austine | `mind` |
| Chloe | `life` |
| Alexis | `rage` |
| Tyson | `doom` |
| Victor | `time` |

---

## CSS `data-theme` Attribute

The `<html>` element carries `data-theme="<name>"`. Each theme overrides these CSS custom properties:

| Property | Purpose |
|----------|---------|
| `--accent` | Links, highlights, interactive elements |
| `--bg` | Page background |
| `--bg-soft` | Gradient background for `body` |
| `--text` | Primary text color |
| `--muted` | Secondary/dimmed text |
| `--card` | Card/panel background |
| `--surface` | Slightly different surface (navbar, inner panels) |
| `--border` | Border color |

The scroll and crawl transitions also set the dynamic aliases `--bg-color`, `--text-color`, `--accent-color` and `--panel-bg` as inline styles.

The `data-transition` attribute on `<html>` picks the CSS transition rule that applies to background, colour and border-colour changes.

---

## localStorage Keys

| Key | Type | Purpose |
|-----|------|---------|
| `mspa:theme` | string | The reader's theme. A theme name, `space`, `default`, or absent (the page defaults apply) |
| `mspa:ui:layout` | `'auto'` / `'mobile'` / `'desktop'` | The layout (see `docs/layouts.md`) |
| `mspa:nav:keyboard` | `'0'` / `'1'` | Arrow-key page navigation and Space for the dialog, on comic pages |
| `mspa:text:contrast` | `'0'` / `'1'` | High-contrast text |
| `mspa:text-size` | number string | Reader text size in px (default `'18'`) |
| `mspa:font-ui` | string | Site UI font: `'system'`, `'inter'`, `'comic'` |
| `mspa:pesterlog:default` | `'0'` / `'1'` | Show the dialogue box on page load |
| `mspa:clean-language` | `'0'` / `'1'` | Mask swearing in the comic and the Switch game |
| `mspa:extra-foul` | `'0'` / `'1'` | Added swearing, offered while the Rage theme is chosen |
| `progress:series-1` | JSON | Read progress: `{ chapter, page, at }` |
| `progress:visited-series-1` | JSON array | The `"chapter/page"` strings the reader has opened. The Switch game reads it for its ending. |
| `autosave:series-1` | `'0'` / `'1'` | Auto-log progress on each page turn |
| `mspa:strife-primary:<character>` | string | The primary weapon chosen on the strife portfolio |
| `mspa:switch-health` | JSON | The last HP the Switch game reported, with the page it came from |

---

## Game → Page postMessage Bridge

When the player switches character in the Switch game, the game asks the parent page to change the site theme.

**Sent from:** `public/games/switch/gameCharacters.js`, `applyCharacterTheme()`. It posts `{ type: 'GAME_THEME_CHANGE', theme: string }` to `window.parent`.

**Handler:** `listenForGameTheme()` in `src/scripts/theme.js`. `src/scripts/gameEmbed.js` calls it on every comic page with an embed.

**Handler logic:**
1. Accepts the message only from the page's own origin, and only when `theme` is one of the twelve theme names.
2. Ignores it when the reader has chosen a theme (`mspa:theme`), or when the page already shows that theme.
3. Otherwise it fades to the new theme with the `smooth` transition (`fadeTheme`).

---

## How to Add a New Theme

1. **Add CSS vars**: in `public/styles/01-theme.css`, after the `html[data-theme="void"]` block, add:
   ```css
   html[data-theme="yourtheme"] {
     --accent: #...;
     --bg: #...;
     --bg-soft: linear-gradient(...);
     --text: #...;
     --muted: #...;
     --card: #...;
     --surface: #...;
     --border: #...;
   }
   ```

2. **Add a colour entry for scroll and crawl**: in `THEME_COLORS` in `src/scripts/themeScroll.js`, add:
   ```js
   'yourtheme': { bg: '#...', text: '#...', accent: '#...', card: '#...', surface: '#...' }
   ```

3. **Assign it to pages**: in `src/components/ThemeConfig.astro`, inside `getDefaultTheme()`, add:
   ```ts
   if (chapterId === X && pageNumber === Y) return { theme: 'yourtheme' };
   ```

4. **Add it to Options**: add `<option value="yourtheme">Your Theme</option>` to the `#opt-theme` select in `src/pages/options.astro`.

5. **Add it to the theme list** in `src/scripts/theme.js` (`THEMES`), so a game can ask for it.
