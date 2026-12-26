# Fight the Black King: animations

Every move is code: a short list of keys in `public/games/black-king/anims/`. The clips play on the stick figures now and on Blender models later, because they only use bone names (see section 10 of `game-black-king.md`).

## 1. Where things are

| File | What is in it |
|---|---|
| `anims/choreo.js` | The tool. Turns keys like "hand here, lean this much" into full poses. Its header lists every field |
| `anims/fk.js` | Where a hand, foot or bone of a clip is at time t, so one body can hold another |
| `anims/weapons/kits.js` | How each weapon is held: one hand, two, dual; the guard pose; how heavy it feels |
| `anims/weapons/<id>.js` | The attacks of one weapon |
| `anims/weapons/carry.js` | Everything else she does with each weapon in hand: idle, walk, run, ninja run, guard, block, deflect, jump, rise, hover, fall, land, hurt, taunts |
| `anims/abuses/stage.js`, `<id>.js` | The Abuses: two bodies on one stage |
| `anims/foes.js` | Enemy attacks, and enraged, dazed, beaten and dying rooks and bishops |
| `anims/foesBody.js` | How enemies stand, run, get hit, fall, flee and die. Pawns have several versions of most of these |
| `anims/locomotion.js`, `flight.js`, `annihilate.js` | Older clips, and the ones for the fraymotifs |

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
- **Attacks:** 0 to 0.35 is the wind-up, 0.35 to 0.5 the blow, the rest recovery. The game stretches each part to the move's real timing, so the damage lands as the weapon passes through the enemy.
- **What makes a move read:** a wind-up in the opposite direction, hips before chest before weapon, a hold at the end, feet that step. Two moves of the same weapon should not share an outline.
- **Loops** (`loop: true`) end where they start. `gait` makes walk and run cycles; `speed` is the ground speed they are made for, and the game plays them faster or slower so the feet do not slide.

### Abuses

`victim(...)` and `choreo(...)` make the two halves, `pair(...)` joins them. The victim's `X Y Z` are in her space. `ride` hangs the victim on her weapon, `grab` puts her hand on the victim. `hits` in `data/abuses.js` must match the moments of contact, and `boom` marks the hit that is an explosion.

## 3. Checking a clip

Always look at it. All three tools need the static server (`python3 -m http.server 8131 --directory public`).

1. `node tools/checkClips.mjs`: lists weapons and feet that go through the floor and joints that snap.
2. `tools/sheet.html?clips=axe_L1,axe_L2`: a contact sheet, one row per clip. Also `?weapon=axe`, `?weapon=axe&abuse=1`, `yaw`, `dist`, `cols`.
3. `tools/strip.js`: films the running game with scripted keys. This is the one that counts: camera, timing, effects and the enemy's reaction are all in it. In the browser console on the game page:

```js
const { strips } = await import('./tools/strip.js');
await strips([{ scene: 'weapon-axe', keys: [[0.2, 'tap', 'Mouse0'], [0.8, 'tap', 'Mouse0']], from: 0.2, to: 2 }], { n: 11, zoom: 1.4 });
```

## 4. How clips are chosen

- **Her:** `render/poser.js` picks a clip for the whole body, and one for the upper body on top when she does two things at once (guarding or charging while walking). `render/actors.js` plays attacks and reactions over that.
- **Enemies:** `render/actors.js`. Each new hit draws another flinch. A launched pawn tumbles until it lands, then rolls to its feet. A death plays to the end, the body lies there for a moment, then goes.
- **Weapons and the floor:** `render/floorGuard.js` tips a weapon up in the hand when a blend between two clips would push its point through the ground. A new long weapon needs its length in the `TIP` list there.
- **Bodies are reused:** `animator.reset()` clears the old pose, so a new enemy does not get up out of the last one's death.
- **Loading:** clips are worked out on first use. `warmClips` does the rest a little each frame, so nothing is left for the middle of a fight.
