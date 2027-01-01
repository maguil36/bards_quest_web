# Fight the Black King: animations

Every move is code: a short list of keys in `public/games/black-king/anims/`. The clips play on the stick figures now and on Blender models later, because they only use bone names (see section 10 of `game-black-king.md`).

## 1. Where things are

| File | What is in it |
|---|---|
| `anims/choreo.js` | The tool. Turns keys like "hand here, lean this much" into full poses. Its header lists every field |
| `anims/vec.js` | Array vector maths (`add`, `sub`, `scl`, `dot`, `len`, `nrm`, `crs`) on `[x, y, z]` arrays. No DOM, so the clip worker can use it. |
| `anims/fk.js` | Where a hand, foot or bone of a clip is at time t, so one body can hold another |
| `anims/weapons/kits.js` | How each weapon is held: one hand, two, dual; the guard pose; how heavy it feels |
| `anims/weapons/<id>.js` | The attacks of one weapon |
| `anims/weapons/carry.js` | The rest of what she does with each weapon in hand: guard, deflect, jump, drift, hover, fall, land, hurt |
| `anims/abuses/stage.js`, `<id>.js`, `<id>2.js` | The Abuses: two bodies on one stage |
| `anims/weapons/gaits.js`, `running.js` | How she stands and walks; how she runs and sprints. The running legs are joint angles from real running (`swing`), not foot positions |
| `anims/weapons/blocks.js` | Two blocks and a parry for each weapon |
| `anims/weapons/taunts.js`, `skyA.js`, `skyB.js` | Her taunts, the rise and the flying attacks |
| `anims/weapons/fidgets.js` | `<weapon>_fidget`, `_fierceFidget` and `_drain`: what she does when nobody plays |
| `anims/weapons/fugue.js` | Her clips in the endings of Fury Fugue (`<weapon>_fugue*`) and the final slash (`axe_lastSlash`) |
| `anims/weapons/cards.js` | `<weapon>_cardTake`, `_cardThrow`, `_cardEat`: the free hand and her sylladex |
| `anims/weapons/swaps.js` | The stow (old weapon away, `<id>_stow`) and the draw (new one out, `<id>_draw`) of each weapon, 0.22 s and 0.28 s. Look at them with `tools/sheet.html?clips=axe_stow,axe_draw` |
| `render/weaponSwap.js` | Plays a swap on her upper body and moves the weapon: put away on her chest, then in her hand. A cut swap puts the new one in her hand at once |
| `anims/foesSquad.js` | Timid pawns, the lead pawn and its orders, shooters in cover |
| `anims/foes.js` | Enemy attacks, and enraged, dazed, beaten and dying rooks and bishops |
| `anims/foesActs.js` | Enemies on the whip, on a weapon, without a weapon, and their quirks |
| `anims/foesBody.js` | How enemies stand, run, get hit, fall, flee and die. Pawns have several versions of most of these |
| `anims/locomotion.js`, `flight.js` | Older clips. The dodge is a low dash with a clip for each way she goes (`dodge` left, `dodgeRight`, `dodgeAhead`, `dodgeBack`; `poser.js` `dodgeClip` picks it) |
| `anims/annihilate.js` | Blade mode. `annihilate_stance`: low on spread legs, the axe wound up at the end of the drawn line. Its time is that end's angle (0 up, 0.25 her left, 0.5 down, 0.75 her right), and `poser.js` turns it to the end the axe is nearer to (`bladeEnd`). `annihilate_cut_0` to `_7`: a cut from each eighth of the circle through to the other end, where she turns the axe over (`ahead` in `choreo.js`) and the stance goes on. When the axe is far from where a cut begins it swings round there first, in about 0.05 s (`bladeCut` in `actors.js`) |

Names: `<weapon>_<move>` (`axe_L1`), `<weapon>_<state>` (`bow_guard`), `abuse_<weapon>_<n>`, `<enemy>_<move>`. A number at the end of an enemy clip is a variant; `ENEMY_CLIPS` in `data/visuals.js` and `ENEMY_LOOK` in `data/enemyLook.js` say which state picks from which list.

## 2. Writing a clip

```js
const slash = choreo(PAWN, 1, [            // the kit, the length in seconds, the keys
  [0.2,  { az: -104, el: 46, lean: -8 }],  // time 0..1, and only the fields that change
  [0.49, { az: 14, el: -10, lean: 24, feet: 'lungeR' }]
]);
```

- The clip starts and ends in the kit's guard pose unless `from` and `end` say otherwise.
- A field moves smoothly through the keys that name it. A key that leaves it out does not hold it still. In an Abuse every key does hold everything (`stage.js`).
- On the bow `{ hand: 'L', along }` runs along the arrow, not the stave. `we2: 62` lays the stave level (one end forward, like a cane); `we2: -88, cant2: 90` lays it across her with the string up (a seat).
- **Attacks:** 0 to 0.35 is the wind-up, 0.35 to 0.5 the blow, the rest recovery. The game stretches each part to the move's real timing, so the damage lands as the weapon passes through the enemy. The blow plays just before the damage; for a move marked `paced` in its data it fills the whole active phase instead (three turns, three slams).
- **What makes a move read:** a wind-up in the opposite direction, hips before chest before weapon, a hold at the end, feet that step. Two moves of the same weapon should not share an outline.
- **`slide`** on a clip: how far up the shaft she holds the weapon, in metres. Her hand glides there and back.
- **Loops** (`loop: true`) end where they start. `gait` makes step cycles; `speed` is the ground speed they are made for, and the game plays them faster or slower so the feet do not slide.

### Abuses

`scene(weapon, n, kit, make)` in `stage.js` makes one: `her` and `it` are the keys of both, **in seconds**. She stands at the origin facing +Z, the victim at Z 1.1; its `X Y Z` are in her space. `ride` hangs the victim on her weapon, `grab` puts her hand on the victim, `prop` puts something on it, `nock` lays an arrow on the string (third value `true`: only draws it). The two halves may each follow the other, but not at the same moment.

`data/abuses.js` has the length, the `hits` (moments of contact; `boom` marks an explosion) and the `loop` that mashing repeats. Both poses at the loop's start must be the ones at its end, or it jumps. An Abuse nobody mashes goes from the end of the loop to 0.3 s before the last hit, so that moment must read by itself.

The tone: play with it first, then far too much force. Slapstick, only with her weapon and what is on the stage.

## 3. Checking a clip

Always look at it. The sheet and the strip need the static server (`python3 -m http.server 8131 --directory public`).

1. `node tools/checkClips.mjs`: lists weapons and feet that go through the floor and joints that snap.
2. `tools/sheet.html?clips=axe_L1,axe_L2`: a contact sheet, one row per clip. Also `?weapon=axe`, `?weapon=axe&abuse=1`, `yaw`, `dist`, `cols`, and `fold` (frames per row, for long clips). It shows the clip's own time, not the game's.
   Without opening a browser: `tools/sheet.sh abuse_axe_1,axe_L1 out.png` (headless Chrome, about ten seconds).
3. `node tools/checkAbuse.mjs axe`: for each Abuse of a weapon the faults, the jump of the loop, and what touches what at every hit.
4. `tools/strip.js`: films the running game with scripted keys. This is the one that counts: camera, timing, effects and the enemy's reaction are all in it. In the browser console on the game page:

```js
const { strips } = await import('./tools/strip.js');
await strips([{ scene: 'weapon-axe', keys: [[0.2, 'tap', 'Mouse0'], [0.8, 'tap', 'Mouse0']], from: 0.2, to: 2 }], { n: 11, zoom: 1.4 });
```

## 4. How clips are chosen

- **Her:** `render/poser.js` picks a clip for the whole body, and one for the upper body on top when she does two things at once (guarding or charging while walking). `render/actors.js` plays attacks and reactions over that.
- **Enemies:** `render/actors.js`. Each new hit draws another flinch. A launched pawn tumbles until it lands, then rolls to its feet. A death plays to the end, the body lies there for a moment, then goes.
- **Weapons and the floor:** `render/floorGuard.js` tips a weapon up in the hand when a blend between two clips would push its point through the ground. A new long weapon needs its length in the `TIP` list there.
- **Bodies are reused:** `animator.reset()` clears the old pose, so a new enemy does not get up out of the last one's death.
- **Far figures:** out of the camera's view, a figure keeps its clock but is not posed; past 32 m it is posed on alternate frames. Its body drops to fewer sides past 15 m and 30 m; its ink outlines stay (`render/figureView.js`, `FIGURES` in `data/visuals.js`).
- **Loading:** `anims/clipWorker.js` compiles every clip on a second thread (her weapon's clips first, then the pawns', then the rest; it starts once Alexis's model has been asked for, so its 40 modules do not hold up the first picture) and `render/clipStore.js` keeps one compiled copy per clip for all animators. Keys are Float32. A clip nobody compiled yet compiles on first use.
