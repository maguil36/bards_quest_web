**Entry file:** `public/styles.css` is an index of `@import` lines (no rules of its own). The rules live in `public/styles/` and are loaded in the order below. Pages load `/styles.css` (`src/layouts/BaseLayout.astro`, and `public/games/switch/index.html` as `../../styles.css`).

All styles are global — there is no CSS module system or scoped styling (Astro component `<style>` tags are used only in a few layout files). The bulk of site styling lives here.

**Cascade order matters.** The imports must stay in this order, and the files must not be reordered. Concatenating `public/styles/01-theme.css` through `public/styles/08-pass3-pesterlog-options-map.css` in order reproduces the original single-file stylesheet byte for byte, so the cascade is the same as before the split.

---

## Files and Load Order

| File | Lines | Original `styles.css` lines | Contents |
|------|-------|-------------------------------|----------|
| `styles/01-theme.css` | 332 | 1–332 | Theme Variables, Aspect Themes, Theme Transition Animations |
| `styles/02-base-layout.css` | 363 | 333–695 | Desktop & Accessibility, Global Reset & Utilities, Header & Footer, Bards Quest Layout |
| `styles/03-reader-pesterlog.css` | 329 | 696–1024 | Reader, Quest Log (Pesterlog) |
| `styles/04-options-map.css` | 173 | 1025–1197 | Options Page, Map Page |
| `styles/05-pass2-base-reader.css` | 315 | 1198–1512 | Second copy of Desktop & Accessibility through Reader |
| `styles/06-pass2-pesterlog-options-map.css` | 421 | 1513–1933 | Second copy of Quest Log (Pesterlog) through Map Page |
| `styles/07-pass3-base-reader.css` | 315 | 1934–2248 | Third copy of Desktop & Accessibility through Reader |
| `styles/08-pass3-pesterlog-options-map.css` | 430 | 2249–2678 | Third copy of Quest Log (Pesterlog) through Map Page |
| `styles/09-sylladex.css` | new | — | The doom aspect's sylladex sprite (`SylladexSprite.astro`). Not part of the original file. |
| `styles/10-mspa-nav-map.css` | new | — | The top nav colour bar (`.mspa-nav`, `.mspa-nav-group.tone-1`…`tone-5`, the pencil and separators), the `.sr-only` helper, the Adventure Map page (`.amap-*`), and the Adventure Log and Search pages (`.alog-*`, `.asrch-*`, sharing one frame). Loaded last, so it overrides the duplicated `.mspa-nav` rules in 02/05/07. Not part of the original file. |

The `pass2` and `pass3` files are repeated copies of the layout sections (see below). Their names only say which copy they are.

---

## Top-Level Section Map

The original file is divided into named sections using `/* ============================= */` banners. The line numbers in this table are from the **original single file**. Use the file table above to find the file that holds each range.

| Section | Original line range | File | Contents |
|---------|---------------------|------|---------|
| Theme Variables | 1–62 | `01-theme.css` | `:root` CSS custom properties: core surfaces, accent, dynamic scroll-transition aliases, reader sizing, character persona colors |
| Aspect Themes | 63–243 | `01-theme.css` | `html[data-theme="..."]` overrides for all 12 themes |
| Theme Transition Animations | 244–332 | `01-theme.css` | `html[data-transition="..."]` rules controlling CSS transition durations |
| Desktop & Accessibility | 333–351 | `02-base-layout.css` | `html[data-desktop="1"]` wide layout, `html[data-contrast="high"]` pesterlog overrides |
| Global Reset & Utilities | 352–390 | `02-base-layout.css` | `box-sizing`, `body` base styles, font variants, `.container`, utility classes |
| Header & Footer | 391–449 | `02-base-layout.css` | `.header`, `.navbar`, `.brand`, `.nav-links`, `.footer` |
| Bards Quest Layout | 450–695 | `02-base-layout.css` | `.wrap`, `.mspa-nav`, `.mspa-card`, `.panel`, `.ctas`, `.cta`, `.mspa-footer`, `.sprite`, grist counter UI |
| Reader | 696–777 | `03-reader-pesterlog.css` | `.reader .frame`, `.reader img.page`, `.mspa-pester-toggle`, `.mspa-utility`, `.mspa-command` |
| Quest Log (Pesterlog) | 778–1024 | `03-reader-pesterlog.css` | `.pesterlog`, `.pesterlog-content`, per-character color classes, high-contrast overrides, special animations |
| Options Page | 1025–1146 | `04-options-map.css` | `.opt-list`, `.opt-row`, `.opt-control`, `.check-line`, selects, range inputs, buttons |
| Map Page | 1147–1197 | `04-options-map.css` | `.mspa-chapter`, `.mspa-waypoints`, `.mspa-waypoint` |

### Repeated section copies

Lines 1198–2678 of the original file repeat the layout sections (Desktop & Accessibility through Map Page) two more times, as `05`–`08`. The copies are **not identical**: they differ in several rules. For example, the `html[data-transition="fade"]` rules appear in some copies and not others, and the `metallic-shine` and `shine-sweep` keyframes and the final `h1`–`h6` / `.brand-title` `font-size: revert` rules exist only in `08-pass3-pesterlog-options-map.css`. Because later rules override earlier ones, the copies are not interchangeable. They were kept as they are so the cascade does not change. Removing or merging a copy needs a visual check of every page.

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

The `<html>` element's `data-theme` attribute is set by `reader.js` and `options.js`. Removing the attribute reverts to `:root` defaults (the `space`/dark theme values).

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

These are set as inline `style` properties by JS during `scroll`/`crawl` transitions and cascade-override the theme vars:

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

General-purpose centered container. Used on non-MSPA pages (landing, options, watch).

### `.wrap`

```css
.wrap { width: min(920px, 100%); margin: 0 auto; padding: 0 1rem 4rem; }
```

The MSPA reader column. Narrower than `.container` to match webcomic proportions. When `html[data-desktop="1"]` is set, expands to `min(1100px, 100%)`.

### `.mspa-nav`

```css
.mspa-nav { display: flex; align-items: center; justify-content: center; gap: .5rem;
            background: var(--surface); border: 1px solid var(--border); }
```

The horizontal navigation bar inside the reader (Previous / page indicator / Next). Links use `var(--accent)`.

### `.reader`

A wrapper around the comic page frame. Key child rules:
- `.reader .frame` — `background: var(--surface)`, no border-radius, `overflow: hidden`
- `.reader img.page` — `display: block; width: 100%; height: auto` (full-width responsive image)

### `.header`

```css
.header { position: sticky; top: 0; z-index: 10; background: var(--surface); border-bottom: 1px solid var(--border); }
```

Site-wide sticky top navbar. Contains `.navbar` (flex row), `.brand`, `.brand-logo`, `.brand-title`, `.nav-links`.

### `.footer`

```css
.footer { border-top: 1px solid var(--border); margin-top: 2rem; padding: 1rem 0; color: var(--muted); }
```

Site-wide bottom footer.

---

## Component-Specific Style Blocks

| Component | Section | Key classes |
|-----------|---------|-------------|
| Comic reader | Reader (`03-reader-pesterlog.css`) | `.reader`, `.reader .frame`, `.mspa-utility`, `.mspa-command`, `.mspa-pester-toggle` |
| Pesterlog / dialogue | Quest Log (`03-reader-pesterlog.css`) | `.pesterlog`, `.pesterlog-content`, `.pesterlog .line`, `.pesterlog .<character>` |
| Options page | Options Page (`04-options-map.css`) | `.opt-list`, `.opt-row`, `.opt-control`, `.opt-title`, `.opt-desc`, `.check-line`, `.range-val` |
| Map/chapter index | Adventure Map (`10-mspa-nav-map.css`) | `.amap`, `.amap-head`, `.amap-book`, `.amap-rail`, `.amap-tab`, `.amap-act`, `.amap-card`, `.amap-pages`, `.amap-page` (the old `.mspa-chapter`/`.mspa-waypoint` rules in 04/06/08 are no longer used by the map) |
| MSPA layout chrome | Bards Quest Layout (`02-base-layout.css`) | `.mspa-card`, `.mspa-card .panel`, `.ctas`, `.cta`, `.mspa-footer`, `.sprite` |
| Grist counter (game HUD) | Bards Quest Layout (`02-base-layout.css`) | `.grist-counter`, `.grist-list`, `.grist-item`, `.grist-icon`, `.grist-amount` |
| Accessibility / desktop | Desktop & Accessibility (`02-base-layout.css`) | `[data-desktop="1"]`, `[data-contrast="high"]`, `[data-kbd]` |

---

## Naming Conventions

- Site-global layout: `.container`, `.wrap`, `.header`, `.footer`, `.navbar`
- MSPA/comic-specific: `.mspa-*` prefix (e.g., `.mspa-nav`, `.mspa-card`, `.mspa-footer`, `.mspa-waypoint`)
- Options page: `.opt-*` prefix (e.g., `.opt-list`, `.opt-row`, `.opt-control`)
- Pesterlog characters: class name matches the lowercase character name (`.alexis`, `.opal`, etc.)
- State/attribute selectors: `html[data-theme="..."]`, `html[data-transition="..."]`, `html[data-desktop="1"]`, `html[data-contrast="high"]`, `body[data-font="..."]`

---

## How to Add Styles for a New Component

1. Pick a section to insert near. Use the nearest existing section as a guide (e.g., a new page component goes near "Map Page").
2. Add a named section banner:
   ```css
   /* =============================
      Your Component Name
      ============================= */
   ```
3. Use `.mspa-` prefix for anything inside the MSPA reader layout; plain names for site-global elements.
4. Use CSS custom properties (`var(--bg)`, `var(--text)`, etc.) for all colors so the element respects the active theme automatically.
5. Do not hardcode dark/light colors — they will break under theme switches.
6. If the component needs to react to desktop mode, add a rule under `html[data-desktop="1"] .your-class`.
