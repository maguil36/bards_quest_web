# Skaia landscape: how to build `models/skaia.glb` in Blender

The Skaia set is made in code (`render/skaia.js` and `render/skaia/*.js`). If `models/skaia.glb` exists, it replaces the
code-made battlefield, castles and giant pieces. The sky, the clouds, the walls and the petals always stay in code.
To see the code-made set alone: `index.html?scene=empty`, or `tools/skaia.html` (no sim, orbiting camera).

## How the code-made landscape is drawn

The landscape is items, each with up to three levels of detail (`lods`, finest first) and bounds (`centre`, `radius`,
`top`, `footprint`), built in `battlefield.js` and `islands.js`:

- Terrain: the grid is cut into 10 x 10 tiles (46 m square, 100 items) of one level. A coarser level would never be used:
  with half the grid lines the hills are off by more than 3 pixels at any distance the player can have. Cells wholly under
  the arena floor are left out. A tile has `parts`, 25 blocks with a top each, for the horizon.
- Props: each tree cluster (1 to 3 trees) and each pennant is one item, one level.
- Landmarks: each castle, standing piece and fallen piece is one item. Lower levels use fewer segments (castles 12/8/6 and
  8/6/5, pieces 26/14/8). Each item has a `solid` cylinder inside it (the keep, the stem), used for hiding.

`createSkaia` is async: it builds the landmarks one at a time and rests every 25 ms, because the comic page shares its thread.

`scenerySet.js` draws each group with one `BatchedMesh` (terrain, props), which leaves out what is not in the camera's view.
An item gets the coarsest level whose error, in pixels at its distance, is under `SCENERY.maxError` (1.5). Going coarser
needs 0.8 of that, so there is no flicker. Pieces reach level 1 about 80 m away.

`horizon.js` finds what hills and solids hide. A 200 x 200 height grid of the land is walked from the eye in 256
directions, from the arena's edge to the edge of the land. An item is hidden when every direction it covers has a blocker,
nearer than the item, that rises above its top. A tile is hidden when all its parts are. The walk is redone every 0.75 m of
eye movement (0.2 ms); the levels are looked at again at the same moment. Items nearer than 10 m are never hidden.

`impostors.js` draws castles and giant pieces as pictures (impostors) past 100 m, and in 3D again under 92 m. Each picture
is rendered from the eye it was taken from, into one cell of a 2048 x 2048 atlas (castles 512 x 1024, standing 256 x 512,
fallen 512 x 256), and shown on a quad square to that line, at the size the frustum has there. It is taken again when the
eye has moved so far that it is off by more than `SCENERY.pictureError` (1.5 px), at most one a frame, the worst first, only
for items in view. A picture that is off by more than 4 x that is not shown; the item is drawn in 3D that frame. What makes
a picture look like the 3D item:

- The atlas holds the colours the canvas would have, mist included, times the share of each pixel the item covers. The quad
  is blended over what is behind it, so thin spires and edges stay smooth. Quads are drawn far to near, over the far cloud
  banks and under the arena's clouds.
- The ground and trees around the item are in place (depth only) when the picture is taken, so the item is cut by the ground
  where it should be. The quad's depth is that of the item's front.
- The mist on props goes by distance from the eye, as on the terrain, not by depth. A castle does not clear up at the edge
  of the screen, and its picture stays right when the camera turns.

`prepare(renderer, camera)` does the horizon, the levels and the pictures; `main.js` and `tools/skaia.js` call it before the
render. `stats()` returns `{ items, inUse, hidden, pictures, taken, levels, tiles, tilesHidden }`: `levels` counts the
items at each level, `taken` the pictures taken so far. The numbers live in `data/visuals.js` as `SCENERY`.

Level 0 is the full model: terrain about 19,500 triangles, props 5,626 and landmarks 31,673 (levels 1 and 2: 13,381 and 7,261).

## What the file replaces

| Kept in code | Hidden when the glb loads |
|---|---|
| Sky dome, spirograph gate, sky banks, arena cloud sea and visions | Battlefield terrain, river, trees and pennants |
| Wall and ceiling panels, petals and motes | Castles and giant chess pieces, and their pictures |
| | Arena floor and kerb, only if the glb has a mesh named `floor` |

Everything else in the file is added as is. Its materials are converted to toon, keeping colour and texture.

## Units and layout

- 1 unit = 1 metre. +Y is up. Export glTF 2.0 (.glb) with Y up.
- The arena is 128 x 128 m, centred on the origin, floor top at y = 0. Walls go up to 28 m. Keep the inside of the arena empty: its floor, hills, statues and pads are the game's (`game-black-king-field.md`). A mesh named `floor` would hide the hills she runs on, so leave it out for now.
- The battlefield runs out to about 230 m from the origin. Put hills from about 70 m out (6 m beyond the walls), up to 14 m high.
- Mist hides everything past about 225 m, so detail beyond that is wasted.
- Place the castles at about 170 m, -150 m (Prospit, gold and white) and -178 m, 128 m (Derse, purple and black). Gates face the arena.
- The river should stay clear of the arena and the castle sites.
- Name meshes by role: `floor` (replaces the arena floor), `terrain`, `river`, `trees`, `castle_prospit`, `castle_derse`, `piece_*`.

## Budget

- Triangles: 60k at most for the whole file.
- Textures: 2048 px at most each, 8 MB in total.
- The code-made set has the landscape in three draw calls (terrain, props, pictures). With everything in view at level 0 it is
  about 57k triangles, 7k to 17k in play, since hidden items and pictures are off. A glb replacement should stay within 60k.

## Blender export checklist

1. Apply all transforms before export. Remove cameras and lights.
2. Triangulate if the export tool asks. Keep normals smooth on curved pieces, flat on boxes.
3. File > Export > glTF 2.0, format glTF Binary (.glb), +Y up, apply modifiers on.
4. Save as `models/skaia.glb` in the game folder. Reload with `ignoreCache`. A missing file is fine: the code-made set stays.
5. Check the browser console. A 404 on the HEAD check when the file is missing is expected.
