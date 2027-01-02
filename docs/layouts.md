# Layouts

There are two layouts in `src/layouts/`. `MSPALayout` wraps `BaseLayout` and is used for the comic reader and the MSPA-style pages.

---

## `BaseLayout.astro`

**File:** `src/layouts/BaseLayout.astro`

The outermost HTML shell. It sets up `<html>`, `<head>` (meta tags, the boot script, the stylesheet), the site header with nav links, and a default footer.

### Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `title` | `string` | `'Bards Quest'` | `<title>` and OG title |
| `description` | `string` | a short default sentence | `<meta name="description">` and OG description |
| `ogImage` | `string` | `'/placeholder/hero.svg'` | `<meta property="og:image">`, made absolute when `SITE_URL` is set |
| `canonical` | `string \| undefined` | `undefined` | Adds `<link rel="canonical">` only when provided |
| `showHeader` | `boolean` | `true` | Renders the `<header>` with site nav |
| `showFooter` | `boolean` | `true` | Renders the `<footer>` |
| `bodyClass` | `string` | `''` | CSS class applied to `<body>` |
| `pageThemeConfig` | `object \| undefined` | `undefined` | Written to `data-page-theme` on `<html>` as JSON. The boot script reads it. |

### Slot structure

| Slot name | Where | Purpose |
|-----------|-------|---------|
| `head` (named) | Inside `<head>`, after the stylesheet link | Extra `<link>`, `<meta>` or `<script>` tags |
| default | Between header and footer | Page body content |

### Nav links

Rendered inside `<header class="header">` → `<nav class="nav-links">`:

| Label | `href` |
|-------|--------|
| Home | `/` |
| Map | `/map` |
| Intro | `/watch/intro` |
| Games | `/games` |

To add a nav link, append an entry to the `links` array at the top of the frontmatter:
```js
const links = [
  { href: '/', label: 'Home' },
  { href: '/map', label: 'Map' },
  { href: '/watch/intro', label: 'Intro' },
  { href: '/games', label: 'Games' },
  // add here
];
```

### Boot script (in `<head>`)

This is the only inline script of the site. It runs before the first paint, so the saved options and the page's theme are in place at once. It reads `localStorage` and `data-page-theme`, and sets these on `<html>`:

| Source | Attribute or property | Notes |
|--------|-----------------------|-------|
| `data-page-theme` and `mspa:theme` | `data-theme` | A page theme is used when the page overrules, or when the reader has no theme chosen (or chose `default`). A page that changes theme starts in its `originalTheme`. `space`, `default` and no value leave the attribute off. |
| *(always)* | `data-transition="instant"` | Stops the transition on load. `src/scripts/reader.js` sets the page's own transition. |
| `mspa:ui:layout` | `data-layout="mobile"` or `"desktop"` | The layout (see below) |
| `mspa:text:contrast` | `data-contrast="high"` or `"normal"` | High-contrast text |
| `mspa:font-ui` | `data-font` (default `'system'`) | Site UI font. Set on `<html>`. |
| `mspa:text-size` | `--reader-text` CSS var (default `18px`) | Comic text size |

**Layout.** `mspa:ui:layout` is `auto` (or absent), `mobile` or `desktop`. Auto gives the mobile layout in a window up to 640px wide, and on a touch screen up to 979px wide and 500px high (a phone held sideways). It follows the window while the page is open. `desktop` also sets the viewport to 980px, so a phone shows the page as a computer does. The script puts this into `window.applyLayout()`, which the Options page calls after a choice. All rules of the mobile layout are in `public/styles/07-mobile.css`.

The build hashes every inline script of the site and puts the hashes into the Content-Security-Policy (see `docs/build-and-headers.md`). Every page gets the same boot script text, so it has one hash.

The other scripts of the site are bundled files from `src/scripts/`, not inline code. A game in a frame sends theme changes to the page. `src/scripts/theme.js` handles them (see `docs/theme-system.md`).

---

## `MSPALayout.astro`

**File:** `src/layouts/MSPALayout.astro`

The MSPA-style shell. It wraps `BaseLayout` with `showHeader={false} showFooter={false} bodyClass="mspa"`. It provides the top nav bar, the `.mspa-card` panel that holds the page content, the MSPA footer, and the two sprite containers.

### Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `title` | `string` | `'Bards Quest'` | Passed to `BaseLayout` |
| `description` | `string` | `'Portable archives.'` | Passed to `BaseLayout` |
| `canonical` | `string \| undefined` | `undefined` | Passed to `BaseLayout` |
| `page` | `number` | `0` | Page number. Above 0, the page gets its theme from `getDefaultTheme`. The sprite config is the page's own, or `defaultPageConfig` when it has none. |
| `chapterId` | `number` | `1` | The chapter the page is in. Used for the page theme lookup. |

### Slot structure

| Slot name | Where | Purpose |
|-----------|-------|---------|
| `head` (named) | Forwarded into `BaseLayout`'s `head` slot | Extra head elements from the page |
| default | Inside `.panel` within `.mspa-card` | Page content |

### Nav items

Rendered as `<nav class="mspa-nav">` at the top of `<main class="wrap">`. The links are in five colour groups (`navGroups` in the frontmatter, each `{ tone, items }`). Each group is a `<span class="mspa-nav-group tone-N">`. Links inside a group are separated by `<span class="sep">|</span>`. Groups are separated by a small inline SVG pencil (`<span class="mspa-nav-pencil">`). The styles are in `public/styles/06-mspa-nav-map.css`.

| Tone | Colour | Items (`href`, external?) |
|------|--------|---------------------------|
| 1 | red `#ff5a4f` | `BARDS QUEST` (`/`, no) |
| 2 | orange `#ff9f2e` | `NEWS` (`/news`, no), `WIKI` (`#`, yes), `OPTIONS` (`/options`, no) |
| 3 | yellow `#ffe14a` | `MAP` (`/map`, no), `LOG` (`/log`, no), `SEARCH` (`/search`, no) |
| 4 | green `#5be37a` | `MUSIC` (`#`, no), `GITHUB` (`https://github.com/maguil36/bards_quest_web`, yes) |
| 5 | purple `#c58bff` | `FORUM ▾` (dropdown, see below), `PATREON` (`https://patreon.com`, yes), `CREDITS` (`#`, no) |

The five colours go round the colour wheel and skip blue. Hover and focus states, and the dropdown border, use the group's colour. On wide screens the nav is one line at 12px text. Between 641px and 819px the text is smaller, so it stays on one line. At 640px and below the groups wrap as whole units.

External items get `target="_blank" rel="noopener noreferrer"`.

**Mobile layout.** The groups after the first are in `<div class="mspa-nav-more">`, which is `display: contents` in the desktop layout. In the mobile layout only the first group and the MENU button (`.mspa-nav-menu`) show. The button opens the other groups over the page (`.is-menu-open` on the nav, set by `src/scripts/navDrop.js`), so nothing moves. Escape and a tap outside close them. The links of the FORUM dropdown are in the open menu without their button. One group is drawn by `src/components/MSPANavGroup.astro`.

**Dropdown (`FORUM ▾`).** An item with `dropdown: 'forum'` and a `menu` array renders as `<span class="mspa-nav-drop">`. It holds a `<button class="mspa-nav-drop-btn" aria-haspopup="true" aria-expanded>` and a `<ul class="mspa-nav-drop-menu" role="menu">`. The menu items are `DISCORD` (`#`, external), `XTWITTER` (`https://x.com`, external) and `FORUM` (`#`, external). The menu is absolutely positioned under the button, so it never moves the page. It opens on hover (pointer devices only), on keyboard focus, and on click. `src/scripts/navDrop.js` handles the click toggle, Escape, outside clicks and touch, and keeps `aria-expanded` in step. The CSS classes are `.is-open` (opened by click) and `.is-closed` (closed on purpose, so hover and focus do not reopen it).

To add a nav link, append an entry to the `items` array of a group in the frontmatter:
```js
const navGroups = [
  ...
  { tone: 3, items: [
    ...
    { label: 'NEW ITEM', href: '/new-route' },          // internal
    { label: 'EXTERNAL', href: 'https://...', external: true }, // opens new tab
  ] },
];
```

### Sprite data

`MSPALayout` writes the data of the left sprite as JSON into `<script type="application/json" id="sprite-data">`:

```js
{ page, config, grist }
```

- `config` is `pageConfigs[page]` from `src/components/SpriteConfig.astro`, or `defaultPageConfig` when the page has no entry.
- `grist` is the grist of every page, `{ character: { pageNumber: deltas } }`. Pages with no deltas are left out.

`src/scripts/leftSprite.js` reads this block and draws the left sprite. It loads the code of each aspect when a page first shows it (see `docs/sprites-system.md`). The JSON is written with `<` escaped, so it cannot end the script early.

The two sprite elements are:
```html
<div id="left-sprite-container" class="sprite left"></div>
<img src="/images/aspects/space.svg" alt="aspect symbol" class="sprite right" id="aspect-sprite" />
```

The right sprite (`#aspect-sprite`) shows the page's aspect symbol. `leftSprite.js` changes its `src` when `data-theme` on `<html>` changes (a `MutationObserver`), and redraws the left sprite at the same time.

### Page theme

`MSPALayout` gets the page's `ThemeConfig` (`getDefaultTheme(chapterId, page)`) and passes it to `BaseLayout` as `pageThemeConfig`. The boot script applies it (see above). The theme changes that happen while the reader scrolls, and the change of theme on a page, are done by `src/scripts/reader.js` and `src/scripts/themeScroll.js`, not by this layout.

---

## When to use which layout

| Layout | Use when |
|--------|----------|
| `MSPALayout` | The comic reader (`/read/[id]/[page]`), and the pages with the MSPA nav: home, map, news, log, search, options, legal, privacy, 404 |
| `BaseLayout` | Pages with the standard site header and footer: resume, watch, the games index, and the Switch game page (which turns the header and footer off) |

`MSPALayout` always turns the `BaseLayout` header and footer off, so the two are never shown together.

---

## Other routes and project files

These pages and files are not covered by the sections above. Each is a small static page or a config file.

| File | Route | Layout | What it does |
|------|-------|--------|--------------|
| `src/pages/index.astro` | `/` | `MSPALayout` | Home page: a short intro, and links to `/read/1/1` and `/map`. |
| `src/pages/404.astro` | `/404` | `MSPALayout` | Not-found page with links home and to the map. |
| `src/pages/map.astro` | `/map` | `MSPALayout` | "Browse adventures": lists every book and chapter from `src/content.js`, with a thumbnail link to the start, middle and end of each chapter (`/read/{chapter}/{page}`). |
| `src/pages/news.astro` | `/news` | `MSPALayout` | News index linking to the two updates. |
| `src/pages/news/update-1.astro` | `/news/update-1` | `MSPALayout` | Launch update text. |
| `src/pages/news/update-2.astro` | `/news/update-2` | `MSPALayout` | First chapter release update text. |
| `src/pages/log.astro` | `/log` | `MSPALayout` | Adventure Log: every page of every chapter, newest first (`allPages()` in `src/utils/pageText.ts`). |
| `src/pages/search.astro` | `/search` | `MSPALayout` | Search over the same page index, which is written into the page as JSON. |
| `src/pages/options.astro` | `/options` | `MSPALayout` | The Options page. `src/scripts/options.js` runs it. |
| `src/pages/legal.astro` | `/legal` | `MSPALayout` | Legal notice about the source material. |
| `src/pages/privacy.astro` | `/privacy` | `MSPALayout` | Privacy text. |
| `src/pages/resume.astro` | `/resume` | `BaseLayout` | Runs `src/scripts/resume.js`, which sends the reader to the saved page, or to `/read/1/1`. |
| `src/pages/watch/intro.astro` | `/watch/intro` | `BaseLayout` | Embeds an intro video from YouTube (no-cookie embed). |
| `src/pages/games/index.astro` | `/games` | `BaseLayout` | Embeds the Switch game (`/games/switch/index.html`) in a sandboxed frame. |
| `src/pages/games/character-switch.astro` | `/games/character-switch` | `BaseLayout` (header and footer off) | Full-page frame for the Switch game at `/games/switch/index.html?seed=<n>`. `src/scripts/characterSwitch.js` listens for `gameComplete` and opens `/read/1/2`. |
| `src/env.d.ts` | (types) | none | Pulls in Astro's generated types (`.astro/types.d.ts`). |
| `astro.config.mjs` | (build) | none | Sets `site` from the `SITE_URL` environment variable, `output: 'static'`, the sitemap integration and the build steps (`tools/site/buildSteps.mjs`). See `docs/build-and-headers.md`. |
| `package.json` | (build) | none | Scripts `dev`, `build`, `preview`, `test:switch` and `test:king`. Depends on `astro` and `@astrojs/sitemap`; dev-depends on `typescript`. |
| `tsconfig.json` | (types) | none | Type-checking config for `src/**` (`.astro`, `.ts`, `.js`). `checkJs` is off and `noEmit` is on. |
