# Switch map: canvas renderer, camera and bitmap font

Covers how the map is drawn on the 640x480 canvas: the `GameRenderer` draw order, the camera that follows the player, and the pixel font used for in-canvas text. The renderer only draws. It reads `gameState` and the world; it never changes game state.

## How it connects

- `game.js` creates `this.renderer = new GameRenderer()` and calls it from `SwitchGame.render()`.
- `GameRenderer.render(ctx, gameState)` clears the frame, then draws in this order: background, Skaia orb, tiles, carpets, pads, plates, stairs, fillable chasms, holes, boulders, obstacles, lamps, chests, floor items, signs, NPCs, pet and party, guards, player, the seen-tile overlay (fog of memory, see below), name labels, interaction prompt, room HUD, floating texts, floor banner, and transition overlay (fade on stairs).
- Every object draw calls `onScreen(canvas, x, y)` and skips anything outside the view, so large floors stay cheap.
- The camera is `game.camera` (`x`, `y`, `width`, `height`). `MapOrchestrator.updateCamera()` delegates to `MapInteractions.updateCamera()`, which eases the camera toward `cameraTarget()` (the player). `snapCamera()` jumps it straight there, used when the view should not slide (floor changes).
- `inFloor(floor, pos, t)` tests whether a pixel position is inside a floor rectangle (tile-unit `game.rooms`).
- Battle text uses `bitmapFont.js` through `battle/battleTextRenderer.js`. The map draws its own text (floor banner, room HUD, mini-game labels) with canvas text calls.

## Drawing data

Each draw method reads one list from the world (`game.mapTiles`, `game.stairs`, `game.chests`, `game.holes`, and so on). Object shapes come from `map/mapData.js` `buildMap()`, documented in `docs/game-switch-map-towers.md`.

Characters are drawn from sprite sheets in `images/map/characters/<name>/`. A character without a sheet gets a generated figure in its colour (`gameWorld.js` `createHumanSpriteSheet(color)`), drawn by `drawHumanFrame`. Colours come from the CSS variables that `mapCharacters.js` reads (`--alexis`, `--opal`, and so on).

Skaia's orb (`drawSkaiaOrb`), the lamps and the carpets are drawn as scenery.

## Derse base-floor art (1F and 2F)

Floors `base1` and `base2` use illustrated art instead of the flat tile drawing; every other floor is unchanged. `GameRenderer.render` checks `DerseArt.applies(floor)` and then draws: backdrop (`DerseArt.drawBackground`), the floor image (`drawWorld`), then the usual pads, plates, stairs, holes, boulders and obstacles, then `DerseArt.drawLamps` and `DerseArt.drawLighting`, then chests, NPCs and the rest. All gameplay objects still draw above the art.

- The static art is one image per floor, `images/map/floors/<id>.png` (2496x1088 = floor rect plus a 6-tile margin on every side, aligned to the 32px grid), with `<id>.json` holding the floor-data signature. It is baked from the generator code (`buildLayer`): floor slabs, inlays, woven green carpet runners, wall tops, wall faces (green banners, crystal alcoves, sky windows, pilasters), ornate columns, and the exterior parapet/side faces/hanging base. The renderer blits only the camera window each frame.
- If the PNG is missing or its signature no longer matches the tiles (the map changed), the same art is generated live into a canvas, so the game never breaks. To re-bake after changing the generator or the map: open the game with `?debug=1`, teleport to the floor, run `DerseArt.exportLayer('base1')` (and `'base2'`), and save the returned `png` data URL and `json` text to `images/map/floors/`.
- The backdrop (`mapArtExterior.js`) is pre-rendered parallax strips: banded sky, twinkling stars, a crescent moon and a gold moon, two depths of spires, hanging chains and drifting rubble.
- Lighting (`mapArtLight.js`): a soft ambient darkness canvas (per-floor `ambient` in `THEMES`) has light pools cut out (destination-out) for lamps, crystal alcoves, windows, buttress slits and the Prospit pad, then a coloured additive glow. Lamps flicker (two sines plus rare brief dips), crystals and windows pulse slowly, window panes get a slow shimmer sweep, and gold trim glints. `prefers-reduced-motion` removes flicker and dips and keeps a gentle glow. Light sprites are pre-rendered radial gradients scaled with `drawImage`; texture variety uses `ArtUtil.hash(col,row,salt)`, never `Math.random`.
- Extend to another floor: add a theme to `DerseArt.THEMES` (colours, `ambient`, `drop`), bake its PNG, done. Art is purely visual; collision and map data are untouched.

## Floor items

`map/mapFloorItems.js` draws the captchalogue cards lying on the floor. `GameRenderer.render` calls `MapFloorItems.draw` right after the chests, so a card sits over the floor but under the characters. It draws only the cards on the current floor (`gameState.floorItems`, see `game-switch-map-sylladex.md`), each as a small white card with a green top band and two letters (the initials of the name). Cards that are off screen are skipped. The renderer only reads the list; SPACE pickups and drops are handled by `floorItemInteraction` in the same file.

## Pressure plates

`GameRenderer.drawPlates` draws each plate on the pads layer with a 32x32 sprite, drawn at the tile position (`Math.floor` to whole pixels, image smoothing off). A plate is **held** when `plate.pressed` is set, which `MapSignals.sync` does while the player, a waiting or following party member, or a boulder stands on it. A held plate uses the `*_held` sprite (it glows purple); otherwise the normal one.

- Standard plate (`plate_standard.png`, `plate_standard_held.png`) for every plate, boulder plates included.
- Chloe's large plate (`plate_chloe.png`, `plate_chloe_held.png`) when the plate's data has `only: 'chloe'`. `mapData.js` passes `only` through to `world.plates`. No map plate uses it yet.
- Images are read by `map/mapPlateSprites.js` at page load. If an image has not loaded, or fails to load, `drawPlates` draws the old rune plate instead.

## Seen tiles (fog of memory)

The game remembers every map tile the party has had in line of sight. A tile never seen is drawn with a black overlay at 0.22 alpha, so it is a little darker; a seen tile looks exactly as before. The record is shared by all characters and saved.

- **Record.** `gameState.seenTiles`, a bitset over the world grid (`game.mapTiles`, one bit per tile, row-major: bit `row * mapCols + col`). `null` until the first tile is seen. Only tiles on the player's floor are marked or drawn.
- **Marking (`updateSeen`, `map/mapSeen.js`).** From the player's tile: the tile and its 8 neighbours are always seen. Then every tile in the view (the camera now and where it is easing to, plus a 1-tile margin) is seen when `game.mapInteractions.clearLine(from, to, { throughBars: true })` is clear. `clearLine` does not test its end tile, so the wall that stops sight is seen too and room walls show. Tiles behind a wall stay unseen.
- **When it runs.** `trackSeen(game)` runs every frame from `MapOrchestrator.update()` but only does work when the player's tile or floor changed (a step, stairs, a teleport, a party switch, a load). Nothing else calls it. When new tiles are revealed it calls `gameState.save()`, so the record survives a reload.
- **Drawing (`MapSeen.drawUnseen`).** `GameRenderer.render` calls it after the player is drawn and before the labels, prompts and HUD, so the overlay is under the text. It fills one path (one `fill` call) with a rect per unseen on-screen floor tile, placed exactly as `drawMapTiles` places tiles (`Math.floor(col * t - camera.x)`). `mapSeen.js` sets `window.MapSeen` for the classic renderer, the same way `DerseArt` is shared.
- **Save format.** `seenTiles` in the save is the bitset as a base64 string (one character per byte). An old save without it loads as `null`, so it starts with what the player sees from the spawn. A map-version change clears it. Debug: `SwitchDebug.seenCount(floorId?)`, `isSeen(col, row)` (world tiles), `revealAll()`, `resetSeen()` (`debug/debugSeen.js`).
- **Cost.** Only the tiles not yet seen are tested, and the test runs only on a tile change, so a walk costs a few hundred `clearLine` calls per step at most.

## Bitmap font (`bitmapFont.js`)

`BitmapFontRenderer` (classic global) draws text in the game's own pixel font, the lettering of the strife option art (`images/battleUI/strife_options/*.png`). `BITMAP_GLYPHS` holds one 8-row bitmap per character: 2-unit stems, 1-unit serifs. Letters found in the strife art are copied from it at one unit per 3 art pixels; H, K, M, Q, W, X, the digits and the punctuation are drawn to match. A unit is 1 canvas pixel up to font size 20 (`unitFor`), with 2 units of space above and below each glyph and 1 unit between letters. Text is upper-cased, and a character with no glyph draws as a space. `generateBitmapFont(dilate, size)` builds and caches one canvas per character (`dilate` makes the strokes one unit bolder), `clearCache` empties the cache, and `renderText(text, color, bgColor, shadowColor, shadowOffset, scale, dilate, size)` tints and joins them into a canvas whose CSS size is its pixel size times `scale`. Old options such as `fontFamily` and `opacityThreshold` are accepted and ignored. `battleTextRenderer.js` owns one instance for the battle log, the typed messages and the fraymotif menu; `map/mapStatsFray.js` uses one for the fraymotif names in the character window.

## Files

| File | What it does |
|------|--------------|
| `map/mapRendererHud.js` | Classic script mixed into `GameRenderer.prototype`: pixel-font name labels in each character's colour, the player's included (`queueLabel` then `drawLabels`, which nudges overlapping labels upward), `drawInteractionPrompt`, `drawRoomHud` (grist, plaque text; no floor label on screen), `drawFloatingTexts`, `drawFloorBanner` (the floor name card shown on arrival: the game start, a stair warp, a swap to another floor). Canvas text uses the self-hosted Press Start 2P and plain ASCII only (`swClean`). |
| `map/mapArtUtil.js` | `DerseArt` host object, `ArtUtil` (hash, colour mix, pixel stamps, arch rows, light sprites, reduced-motion check). |
| `map/mapArtFloor.js` | Floor slabs, inlays, carpet runners, wall shadows. |
| `map/mapArtWalls.js` | Wall tops, wall faces, windows, alcoves, banners, columns. |
| `map/mapArtExterior.js` | Exterior facade pieces and the parallax sky backdrop. |
| `map/mapArtLight.js` | Animated lamps, light pools, window shimmer, glints. |
| `map/mapArtDerse.js` | `DerseArt` layer build/cache, PNG loading, blit, `exportLayer`. |
| `map/mapSeen.js` | Seen tiles (fog of memory): `updateSeen`, `trackSeen` (per-frame, on tile change), `isSeen`, `seenCount`, `revealAll`, `resetSeen`, base64 `encodeSeen`/`decodeSeen` for the save, and `drawUnseen` (exposed as `window.MapSeen`). See "Seen tiles" above. |
| `map/mapPlateSprites.js` | Classic script. `PlateSprites`: loads the four pressure plate PNGs (`images/map/plate_standard*.png`, `plate_chloe*.png`) once; `pick(plate, held)` returns the image for a plate (Chloe's set when `only: 'chloe'`, else standard; the held one when pressed) or null until it has loaded. See "Pressure plates". |
| `map/mapRendererMechanics.js` | Classic script mixed into `MapRenderer.prototype`: `drawMechanicObstacle` (fixed bars, rocks on plates, solid gates, shutters) and `drawGapVariant` (fragile, deep and raised-frame gaps). `drawObstacles` and `drawFillableChasms` call them first. |
| `map/mapRenderer.js` | Classic script. `GameRenderer` with `render()` and one `draw*` method per map object (tiles, stairs, plates, holes, boulders, obstacles, chests, signs, NPCs, pet, guards, player, prompts, floating text, floor banner, transition). Also `inFloor()` and `onScreen()`. |
| `bitmapFont.js` | Classic script. `BitmapFontRenderer`: the hand-made pixel font in the strife option art's style (`BITMAP_GLYPHS`), cached per size, drawn with `renderText()`. Used by the battle text renderer and the character window's Fraymotifs area. |
| `map/MapOrchestrator.js` | Calls `updateCamera()` and `updateAnimations()` each frame and passes the state to `render()`. |
| `map/mapInteractions.js` | Owns `cameraTarget()`, `snapCamera()` and `updateCamera()` (the camera logic shared with the orchestrator). |
| `game.js` | Creates the renderer, sets `camera.width/height` from the canvas, and calls `render()` each frame. |

For the character sprite sheets and sprite data, see `docs/sprites-system.md` (site sprites). The Switch game keeps its own images under `public/games/switch/images/`.
