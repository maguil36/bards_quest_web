# Switch map: canvas renderer, camera and bitmap font

Covers how the map is drawn on the 640x480 canvas: the `GameRenderer` draw order, the camera that follows the player, and the pixel font used for in-canvas text. The renderer only draws. It reads `gameState` and the world; it never changes game state.

## How it connects

- `game.js` creates `this.renderer = new GameRenderer()` and calls it from `SwitchGame.render()`.
- `GameRenderer.render(ctx, gameState)` clears the frame, then draws in this order: background, Skaia orb, tiles, carpets, pads, miasma, plates, stairs, fillable chasms, holes, boulders, obstacles, lamps, chests, signs, NPCs, pet and party, guards, player, interaction prompt, room HUD, floating texts, floor banner, and transition overlay (fade on stairs).
- Every object draw calls `onScreen(canvas, x, y)` and skips anything outside the view, so large floors stay cheap.
- The camera is `game.camera` (`x`, `y`, `width`, `height`). `MapOrchestrator.updateCamera()` delegates to `MapInteractions.updateCamera()`, which eases the camera toward `cameraTarget()` (the player). `snapCamera()` jumps it straight there, used when the view should not slide (floor changes).
- `inFloor(floor, pos, t)` tests whether a pixel position is inside a floor rectangle (tile-unit `game.rooms`).
- Battle text uses `bitmapFont.js` through `battle/battleTextRenderer.js`. The map draws its own text (floor banner, room HUD, mini-game labels) with canvas text calls.

## Drawing data

Each draw method reads one list from the world (`game.mapTiles`, `game.stairs`, `game.chests`, `game.holes`, and so on). Object shapes come from `map/mapData.js` `buildMap()`, documented in `docs/game-switch-map-towers.md`.

Characters are drawn from sprite sheets in `images/map/characters/<name>/`. A character without a sheet gets a generated figure in its colour (`gameWorld.js` `createHumanSpriteSheet(color)`), drawn by `drawHumanFrame`. Colours come from the CSS variables that `mapCharacters.js` reads (`--alexis`, `--opal`, and so on).

Skaia's orb (`drawSkaiaOrb`), the lamps and the carpets are drawn as scenery.

## Bitmap font (`bitmapFont.js`)

`BitmapFontRenderer` (classic global) draws text as pixel art. It renders a glyph set to an offscreen canvas once (`generateBitmapFont(dilate, size)`), caches it (`clearCache`), and then draws with `renderText(text, color, bgColor, shadowColor, shadowOffset, scale, dilate, ...)`. The pixel look is kept by `imageSmoothingEnabled = false` on the game context. `battleTextRenderer.js` owns one instance, and the battle log and typed messages use it.

## Files

| File | What it does |
|------|--------------|
| `map/mapRendererHud.js` | Classic script mixed into `GameRenderer.prototype`: pixel-font name labels (`queueLabel` then `drawLabels`, which nudges overlapping labels upward), `drawInteractionPrompt`, `drawRoomHud` (floor label, grist, plaque text), `drawFloatingTexts`, `drawFloorBanner`. Canvas text uses the self-hosted Press Start 2P and plain ASCII only (`swClean`). |
| `map/mapRenderer.js` | Classic script. `GameRenderer` with `render()` and one `draw*` method per map object (tiles, stairs, plates, holes, boulders, obstacles, chests, signs, NPCs, pet, guards, player, prompts, floating text, floor banner, transition). Also `inFloor()` and `onScreen()`. |
| `bitmapFont.js` | Classic script. `BitmapFontRenderer`: pixel font generated to canvas, cached, drawn with `renderText()`. Used by the battle text renderer. |
| `map/MapOrchestrator.js` | Calls `updateCamera()` and `updateAnimations()` each frame and passes the state to `render()`. |
| `map/mapInteractions.js` | Owns `cameraTarget()`, `snapCamera()` and `updateCamera()` (the camera logic shared with the orchestrator). |
| `game.js` | Creates the renderer, sets `camera.width/height` from the canvas, and calls `render()` each frame. |

For the character sprite sheets and sprite data, see `docs/sprites-system.md` (site sprites). The Switch game keeps its own images under `public/games/switch/images/`.
