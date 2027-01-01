# CLAUDE.md

This file is the index for Bards Quest. Read it first, then open the doc for your domain.

## Project

**Bards Quest** — a static Astro site hosting an MSPA-style webcomic with embedded HTML5 canvas games.

## Commands

```bash
npm run dev       # dev server
npm run build     # build to dist/
SITE_URL=https://example.org npm run build   # build with the public address: canonical links, sitemap, robots.txt line (docs/build-and-headers.md)
npm run preview   # preview production build
npm run test:switch -- <suite>   # Switch auto tests (smoke, fraymotifs, strife, enemy-moves, ai, map, endings, all); see docs/game-switch-debug.md
npm run test:king -- <suite>     # Black King simulation tests in Node, no browser; no suite runs all
```

> Always edit files in `public/`, never in `dist/`. Astro copies `public/` into `dist/` on build.

## Working with subagents

The main agent (Opus) supervises and makes the design decisions. It hands work to subagents and always passes `model` explicitly, because leaving it out runs the subagent on Opus:

- **Building** (writing code to a clear spec): a **Haiku** subagent.
- **Testing** (browser or Playwright runs, `test:switch`, the map checker, solvers, any verification) and code review: a **Sonnet** subagent. Never Haiku.
- **Opus** subagent: only when the subagent itself has to make design choices.

Split a mixed job into stages: the main agent decides, Haiku builds, Sonnet tests, and the main agent reviews everything that was built and tested before reporting or committing.

## Conventions

- **File size:** keep source files under about 1000 lines. Past that, split the file into a host class plus mixin modules that each export a method object, mixed in with `Object.assign(Host.prototype, ...)`. `this` and method names stay the same. Pattern and examples in `docs/game-switch.md`.
- **Map checker:** from `public/games/switch`, `node map/checkMap.mjs` (add `--fast` to skip the soft-lock search, `--traps` to list every soft-lock trap; traps are info, not failures). Run it after any edit to the map floors or `mapData.js`. See `docs/game-switch-map-core.md`.

## Architecture: How Everything Connects

```
COMIC STRUCTURE (content.js)
  └── PAGES (read/[id]/[page].astro)
        ├── Header / Footer / Nav       → docs/layouts.md
        ├── Theme system                → docs/theme-system.md
        ├── Styles                      → docs/styles.md
        ├── Sprites                     → docs/sprites-system.md + docs/sprites-data.md
        ├── Reader JS                   → docs/reader-js.md
        └── Centerpiece                 → docs/centerpiece.md
              ├── Still image
              ├── Video
              └── Game (iframe)
                    └── Switch game     → docs/game-switch.md
                          ├── Map       → docs/game-switch-map-core.md
                          │             → docs/game-switch-map-towers.md (format and design)
                          │             → docs/switch-map-plan/ (plan page, regenerate with render.mjs)
                          │             → docs/game-switch-map-renderer.md
                          │             → docs/game-switch-map-characters.md
                          │             → docs/game-switch-map-interactions.md
                          │             → docs/game-switch-map-quests.md
                          │             → docs/game-switch-map-minigames.md
                          │             → docs/game-switch-map-sylladex.md
                          ├── Battle    → docs/game-switch-battle-core.md
                          │             → docs/game-switch-battle-combat.md
                          │             → docs/game-switch-battle-fraymotifs.md
                          │             → docs/game-switch-battle-enemies.md
                          │             → docs/game-switch-battle-ui.md
                          │             → docs/game-switch-battle-animations.md
                          ├── Dialogue  → docs/game-switch-dialogue-core.md
                          │             → docs/game-switch-dialogue-content.md
                          └── Debug/tests → docs/game-switch-debug.md
```

## Doc Index

| Domain | Doc |
|--------|-----|
| Comic structure (Books/Chapters/Pages) | `docs/comic-structure.md` |
| Page anatomy (components per page) | `docs/page-anatomy.md` |
| Layouts (BaseLayout, MSPALayout) | `docs/layouts.md` |
| Theme system (priority, CSS vars, postMessage) | `docs/theme-system.md` |
| Styles (styles.css map) | `docs/styles.md` |
| Sprites system (SpriteConfig, leftSprite.js, sprites.js) | `docs/sprites-system.md` |
| Sprites data (src/sprites/*.ts) | `docs/sprites-data.md` |
| Centerpiece (all content types, GameEmbed) | `docs/centerpiece.md` |
| Reader JS (src/scripts/reader.js, options.js, resume.js) | `docs/reader-js.md` |
| Unused reference pictures (ignored by git), what each one shows and led to | `reference-images/README.md` |
| Build steps, SITE_URL, security headers (`public/_headers`), packages and `overrides` | `docs/build-and-headers.md` |
| Switch game overview, orchestration, file map for the whole game | `docs/game-switch.md` |
| Map: towers design and ASCII format (`buildMap()` contract) | `docs/game-switch-map-towers.md` |
| Map: floors, AI, audio, stairs, map checker (`map/checkMap*.mjs`) | `docs/game-switch-map-core.md` |
| Map: plan page (`docs/switch-map-plan/`, regenerate with `render.mjs`) | `docs/switch-map-plan/` |
| Map: canvas renderer, camera, bitmapFont | `docs/game-switch-map-renderer.md` |
| Map: characters, GameState, save/load | `docs/game-switch-map-characters.md` |
| Map: interactions, chests, triggers | `docs/game-switch-map-interactions.md` |
| Map: quest system (steps, checks, quest log) | `docs/game-switch-map-quests.md` |
| Map: mini-games, ending sequence | `docs/game-switch-map-minigames.md` |
| Map: sylladexes, fetch modi (array + binary + gate), floor items | `docs/game-switch-map-sylladex.md` |
| Battle: orchestrator, state, AI, audio | `docs/game-switch-battle-core.md` |
| Battle: combat engine, stats, turns | `docs/game-switch-battle-combat.md` |
| Battle: fraymotifs (all 35) | `docs/game-switch-battle-fraymotifs.md` |
| Battle: enemies and bosses (items, phases, AI, encounters) | `docs/game-switch-battle-enemies.md` |
| Battle: UI, input, text renderer | `docs/game-switch-battle-ui.md` |
| Battle: animations, effects CSS | `docs/game-switch-battle-animations.md` |
| Dialogue: orchestrator, engine, portraits | `docs/game-switch-dialogue-core.md` |
| Dialogue: talk, switch and encounter lines | `docs/game-switch-dialogue-content.md` |
| Fight the Black King (3D Alexis game, page 1-15): overview; feel (movement, timing, air, taunts, squads: wins over the others); combat rules; the board (hills, statues, pads), waves and the sylladex in the fight; animations; Skaia and Blender; module contracts and tests | `docs/game-black-king.md`, `docs/game-black-king-feel.md`, `docs/game-black-king-field.md`, `docs/game-black-king-rework.md`, `docs/game-black-king-animation.md`, `docs/game-black-king-skaia.md`, `docs/game-black-king-contracts.md` |
| Switch debug mode (`?debug=1`, `window.SwitchDebug`) and the `test:switch` auto tests | `docs/game-switch-debug.md` |
| Shared menus for both games (`public/games/shared/`): settings, controls, bindings, nav, fullscreen | `docs/game-shared-menu.md` |

## Adding a New Game

1. Create game files in `public/games/[name]/`
2. Add page entry to `src/utils/pageUtils.ts` → `getGameConfig()`
3. Create `src/pages/games/[name].astro` using `GameEmbed.astro`
4. Create `docs/game-[name].md` + subsystem docs
5. Add pointer row to the Doc Index table above
