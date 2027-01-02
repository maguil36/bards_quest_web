**Entry file:** `public/styles.css` is an index of `@import` lines (no rules of its own). The rules live in `public/styles/` and are loaded in the order below. Pages load `/styles.css` (`src/layouts/BaseLayout.astro`). The build (`tools/site/buildSteps.mjs`) joins the imported files into one `styles.css`.

All styles are global. There is no CSS module system or scoped styling. The Astro components have only small `<style>` blocks (for example `src/components/GameEmbed.astro`).

**Cascade order matters.** Keep the imports in this order. Later rules override earlier ones.

---

## Files and Load Order

| File | Contents |
|------|----------|
| `styles/01-theme.css` | Theme variables (`:root`), the aspect themes (`html[data-theme="..."]`), the transition durations (`html[data-transition="..."]`) |
| `styles/02-base-layout.css` | The sprite styles: light tooltip, grist counter, strife portfolio (`.strife-sprite`), echeladder (breath) |
| `styles/03-base-reader.css` | Accessibility, global reset and utilities (`.container`), header and footer, the site layout (`.wrap`, `.mspa-card`, `.sprite`), the reader (`.reader`, `.mspa-utility`, `.mspa-command`, `.mspa-pester-toggle`), the fade and scroll transitions |
| `styles/04-pesterlog-options-map.css` | Quest log (`.pesterlog`, persona colours, high contrast, special animations), the Options page (`.opt-*`), and the Map page rules (`.mspa-chapter`, `.mspa-waypoint`) that no page uses |
| `styles/05-sylladex.css` | The doom aspect's sylladex sprite and its bar (`sylladexSprite.js`) |
| `styles/06-mspa-nav-map.css` | The top nav colour bar and its FORUM dropdown, `.sr-only`, the Adventure Map (`.amap-*`), the Adventure Log and Search pages (`.alog-*`, `.asrch-*`) |
| `styles/07-mobile.css` | The mobile layout, every rule under `html[data-layout="mobile"]` |

`public/styles.css` also imports `/games/switch/css/switch-battle-vial.css` last. The Switch game's health vial is drawn by the life sprite with it.

---

## Section Map

Each file starts with one or more `/* ============================= */` banners. Use the banner titles to find a rule.

| File | Banner titles |
|------|---------------|
| `01-theme.css` | Theme Variables, Aspect Themes, Theme Transition Animations |
| `02-base-layout.css` | Bards Quest Layout (the sprite blocks) |
| `03-base-reader.css` | Accessibility, Global Reset & Utilities, Header & Footer, Bards Quest Layout, Reader |
| `04-pesterlog-options-map.css` | Quest Log (Pesterlog), Options Page, Map Page |
| `05-sylladex.css` | (one comment block per part: the corner, the bar, the binary deck, live play) |
| `06-mspa-nav-map.css` | Top nav, Top nav dropdown, Screen reader only helper, Adventure Map page, Adventure Log and Search pages |
| `07-mobile.css` | The page, Top nav, Comic page, Options, Map, Map log and search frames, The header of the other pages |

---

## Theme Color CSS Vars

### Pattern

```css
html[data-theme="<name>"] {
  --accent: ...;
  --bg: ...;
  --bg-soft: ...;
  --text: ...;
  --muted: ...;
  --card: ...;
  --surface: ...;
  --border: ...;
}
```

The `<html>` element's `data-theme` attribute is set before the first paint by the inline script in `BaseLayout.astro`. It is changed by `src/scripts/theme.js` and `src/scripts/reader.js`, and by `src/scripts/options.js` on the Options page. Removing the attribute reverts to the `:root` defaults (the `space` values).

### What each var does

| Var | Used on |
|-----|---------|
| `--accent` | Links, interactive elements, slider thumbs, cta text |
| `--bg` | `body.mspa` background, `.wrap` descendants |
| `--bg-soft` | `body` background gradient (non-mspa pages) |
| `--text` | Body text, headings, card text |
| `--muted` | Nav links, metadata, secondary labels |
| `--card` | `.mspa-card` background, `.opt-list` background |
| `--surface` | `.header`, `.mspa-nav`, `.mspa-card .panel`, `.mspa-pester-toggle` |
| `--border` | Borders throughout, separator lines |

### Dynamic scroll-transition aliases

These are set as inline `style` properties by `src/scripts/themeScroll.js` during the `scroll` and `crawl` transitions. They override the theme vars:

- `--bg-color` (falls back to `var(--bg)`)
- `--text-color` (falls back to `var(--text)`)
- `--accent-color` (falls back to `var(--accent)`)
- `--panel-bg` (falls back to `var(--card)`)

### Character persona colors (`:root` only, not theme-dependent)

Used in `.pesterlog` for per-character dialogue text colors:

```
--alexis: #6600ff    --austine: #5db473    --chloe: #9cff86
--isabela: #d85221   --nicholas: #fa8e00   --opal: #d5ffe6
--tyson: #434c00     --victor: #ff8eb4
```

Plus alpha kids (`--alice`, `--audrey`, `--clayton`, `--irene`, `--nix`, `--nix2`, `--octavian`, `--trenton`, `--vettia`) and cryptids (`--okwos`, `--gwenhas`, `--dhesas`, `--redacted`).

---

## Key Layout Classes

### `.container`

```css
.container { width: min(1200px, 100%); margin: 0 auto; padding: 0 1rem; }
```

General-purpose centered container. Used on the pages that use `BaseLayout` (for example the watch and games pages).

### `.wrap`

```css
.wrap { width: min(920px, 100%); margin: 0 auto; padding: 0 1rem 4rem; }
```

The column of the comic layout. It is `min(920px, 100%)` wide, and `min(640px, 100%)` in the mobile layout.

### `.mspa-nav`

The top colour bar of `MSPALayout.astro`. Its five tone groups and the pencil separators are styled in `styles/06-mspa-nav-map.css`.

### `.reader`

A wrapper around the comic page. Key child rules:
- `.reader .frame`: `background: var(--surface)`, no border radius, `overflow: hidden`
- `.reader img.page`: `display: block; width: 100%; height: auto` (full-width responsive image)

### `.header`

```css
.header { position: sticky; top: 0; z-index: 10; background: var(--surface); border-bottom: 1px solid var(--border); }
```

The site header of `BaseLayout.astro`. It holds `.navbar`, `.brand`, `.brand-logo`, `.brand-title` and `.nav-links`.

### `.footer`

```css
.footer { border-top: 1px solid var(--border); margin-top: 2rem; padding: 1rem 0; color: var(--muted); }
```

The site footer of `BaseLayout.astro`.

---

## Component-Specific Style Blocks

| Component | File | Key classes |
|-----------|------|-------------|
| Comic reader | `03-base-reader.css` | `.reader`, `.reader .frame`, `.mspa-utility`, `.mspa-command`, `.mspa-pester-toggle` |
| Pesterlog / dialogue | `04-pesterlog-options-map.css` | `.pesterlog`, `.pesterlog-content`, `.pesterlog .line`, `.pesterlog .<character>` |
| Options page | `04-pesterlog-options-map.css` | `.opt-list`, `.opt-row`, `.opt-control`, `.opt-title`, `.opt-desc`, `.check-line`, `.range-val` |
| Adventure Map | `06-mspa-nav-map.css` | `.amap`, `.amap-head`, `.amap-book`, `.amap-rail`, `.amap-tab`, `.amap-act`, `.amap-card`, `.amap-pages`, `.amap-page` |
| Adventure Log and Search | `06-mspa-nav-map.css` | `.alog-*`, `.asrch-*` (one shared frame, `.mspa-card` inside) |
| MSPA layout chrome | `03-base-reader.css` | `.mspa-card`, `.mspa-card .panel`, `.ctas`, `.cta`, `.mspa-footer`, `.sprite` |
| Top nav | `06-mspa-nav-map.css` | `.mspa-nav`, `.mspa-nav-group.tone-1` to `tone-5`, `.mspa-nav-drop` |
| Grist counter (left sprite) | `02-base-layout.css` | `.grist-counter`, `.grist-list`, `.grist-item`, `.grist-icon`, `.grist-amount` |
| Strife portfolio (rage sprite) | `02-base-layout.css` | `.strife-sprite`, `.strife-card`, `.strife-card-window`, `.strife-card-side` |
| Echeladder (breath sprite) | `02-base-layout.css` | `.echeladder-*` |
| Sylladex (doom sprite) | `05-sylladex.css` | the corner, the bar, the binary deck and the live-play column |
| Accessibility | `03-base-reader.css` | `[data-contrast="high"]`, `[data-font]` |
| Mobile layout | `07-mobile.css` | `html[data-layout="mobile"] …` |

---

## Naming Conventions

- Site-global layout: `.container`, `.wrap`, `.header`, `.footer`, `.navbar`
- MSPA and comic-specific: `.mspa-*` prefix (e.g., `.mspa-nav`, `.mspa-card`, `.mspa-footer`)
- Adventure Map, Log and Search: `.amap-*`, `.alog-*`, `.asrch-*`
- Options page: `.opt-*` prefix (e.g., `.opt-list`, `.opt-row`, `.opt-control`)
- Pesterlog characters: class name matches the lowercase character name (`.alexis`, `.opal`, etc.)
- State and attribute selectors: `html[data-theme="..."]`, `html[data-transition="..."]`, `html[data-layout="mobile"]`, `html[data-contrast="high"]`, `html[data-font="..."]`

---

## How to Add Styles for a New Component

1. Pick the file and section nearest to the new component. A new page component goes near its page's section (for example the Map Page rules in `06-mspa-nav-map.css`).
2. Add a named section banner:
   ```css
   /* =============================
      Your Component Name
      ============================= */
   ```
3. Use the `.mspa-` prefix for anything inside the comic layout. Use plain names for site-global elements.
4. Use CSS custom properties (`var(--bg)`, `var(--text)`, etc.) for all colors, so the element follows the active theme.
5. Do not hardcode dark or light colors. They will break under theme switches.
6. Rules for small screens go in `07-mobile.css`, as `html[data-layout="mobile"] .your-class`. Do not use a width media query: the reader can choose the layout in Options. Tap targets are at least 44px high.
7. Run `npm run build` after a change to a style file. The build fails if a `url()` in the joined file is relative.
