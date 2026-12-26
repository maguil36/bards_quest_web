# Character art generator

`generate.mjs` draws the player characters' sprites in headless Chromium canvas, from shape predicates (no image assets).

Run from the repo root:

    node tools/character-art/generate.mjs

Outputs:
- battle idle (held weapon): `public/games/switch/images/battleUI/battle_sprites/<id>_idle_0.png` (163x222)
- battle attack frames: `.../battle_sprites/anim/<id>/attack_<n>.png` (same size, 3 frames)
- manifest entries: `.../battle_sprites/anim/manifest.json` (merged per id, other ids kept)
- map frames: `public/games/switch/images/map/characters/<id>/<id>_{foward_still,foward_left,foward_right,back_left,back_right,side_still,side_walk}.png` (60x87)
- portraits: `public/games/switch/images/characters/<id>/{talk_1,talk_2,angry_1,angry_2,annoyed,facepalm,question,sad,thinking}.png` (240x447)
- `tools/character-art/preview.png`: a sheet of every character (battle, map frames, portraits)

Where things are in the file:
- `CHARACTERS`: the spec table (horns, hair, weapon, outfit). God tiers have a hood and cape and an aspect symbol; Derse dreamers have pajamas with a moon and a detail colour.
- `HORNS`, `HAIR`, `EXPR`, `VIEW`: shared shapes for horns, hair, expressions and views.
- `SYMBOL`: the eight aspect symbols.
- `ATK`: each weapon's held idle pose and its three attack frames (windup, strike, recoil).

Rules: deterministic (no randomness), no anti-aliasing (each pixel tested against the shapes at its centre), 1 px outline on the map and 2 px on battle and portrait sprites. Everything is drawn at native size because the sizes do not divide into a clean integer grid.
