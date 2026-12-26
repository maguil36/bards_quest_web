# Skaia landscape: how to build `models/skaia.glb` in Blender

The Skaia set is made in code (`render/skaia.js` and `render/skaia/*.js`). If `models/skaia.glb` exists, it replaces the
code-made battlefield, castles and giant pieces. The sky, the clouds, the walls and the petals always stay in code.
To see the code-made set alone: `index.html?scene=empty`, or `tools/skaia.html` (no sim, orbiting camera).

## What the file replaces

| Kept in code | Hidden when the glb loads |
|---|---|
| Sky dome, spirograph gate, sky banks, arena cloud sea and visions | Battlefield terrain, river, trees and pennants |
| Wall and ceiling panels, petals and motes | Castles and giant chess pieces |
| | Arena floor and kerb, only if the glb has a mesh named `floor` |

Everything else in the file is added as is. Its materials are converted to toon, keeping colour and texture.

## Units and layout

- 1 unit = 1 metre. +Y is up. Export glTF 2.0 (.glb) with Y up.
- The arena is 80 x 80 m, centred on the origin, floor top at y = 0. Walls go up to 24 m. Keep the inside of the arena empty.
- The battlefield runs out to about 230 m from the origin. Put hills from about 46 m out (6 m beyond the walls), up to 14 m high.
- Mist hides everything past about 225 m, so detail beyond that is wasted.
- Place the castles at about 170 m, -150 m (Prospit, gold and white) and -178 m, 128 m (Derse, purple and black). Gates face the arena.
- The river should stay clear of the arena and the castle sites.
- Name meshes by role: `floor` (replaces the arena floor), `terrain`, `river`, `trees`, `castle_prospit`, `castle_derse`, `piece_*`.

## Budget

- Triangles: 60k at most for the whole file.
- Textures: 2048 px at most each, 8 MB in total.
- The code-made set uses 14 draw calls and about 51k triangles. A glb replacement should stay within a similar count.

## Blender export checklist

1. Apply all transforms before export. Remove cameras and lights.
2. Triangulate if the export tool asks. Keep normals smooth on curved pieces, flat on boxes.
3. File > Export > glTF 2.0, format glTF Binary (.glb), +Y up, apply modifiers on.
4. Save as `models/skaia.glb` in the game folder. Reload with `ignoreCache`. A missing file is fine: the code-made set stays.
5. Check the browser console. A 404 on the HEAD check when the file is missing is expected.
