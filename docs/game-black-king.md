# Fight the Black King: game spec

Status: **in progress on branch `black-king`.** A 3D third-person hack and slash played as Alexis on Skaia. Feel target: Bayonetta, Devil May Cry and Metal Gear Rising. This demo is eight waves of enemies on comic page 1-15; the map, its encounters and the Black King come later.

Combat rules, controls and enemy moves in detail: [`game-black-king-rework.md`](game-black-king-rework.md). Animations: [`game-black-king-animation.md`](game-black-king-animation.md). Module contracts: [`game-black-king-contracts.md`](game-black-king-contracts.md). Landscape and Blender: [`game-black-king-skaia.md`](game-black-king-skaia.md).

All numbers here are starting values. They live in `data/`, and the user tunes them. "Default" marks a choice the user has not made explicitly.

## 1. Decisions

| Topic | Decision |
|---|---|
| Page | Chapter 1, page 15, "Fight the Black King". `gameType: 'black-king'` |
| Location | `public/games/black-king/`, plain ES modules, no build step |
| Engine | Three.js (WebGL2), vendored into `vendor/`. Its addons import three by relative path, so no import map is needed |
| Characters | Stick figures for now. The user makes the models; we make the animations |
| Weapons | Always all 7: whip, polearm, dual knife, RPG, bow, ball and chain, axe. The Switch game is linear, so nothing is read from its save |
| Music and sound | Dummy files at final paths; the user replaces them |
| Input | Keyboard and mouse, and controller. No touch controls |
| Dodge | Only during Tempest Tonic |
| Invincibility | The Rage perk makes her invincible (cannot be damaged). She is not invisible and enemies still see her |
| Losing | Restart the current wave (default) |
| Healing | Outside waves only, by spending Rage: a full bar restores half her health. No free heal between waves. Each Abuse also heals 3 (default) |
| Winning | After the last wave, post `gameComplete` to the comic page |

## 2. Controls

| Action | Keyboard and mouse | Controller |
|---|---|---|
| Move / camera | WASD / mouse | Left stick / right stick |
| Ninja run | Double-tap a direction and keep holding it | Hold RT |
| Light / heavy (Aggrieve); hold to charge or aim | Left click / right click | X / Y |
| Jump | Space | A |
| Zero gravity | Double-tap Space and hold; the same double tap again stops her | Double-tap A and hold |
| Avenge (dodge in Tempest Tonic); in the air: stop falling | Hold Shift; attack after a block to counter | Hold RB |
| Abuse (annihilate in Raucous Ritardando) | F, then mash light and heavy | B, then mash X and Y |
| Antagonize | E | D-pad up |
| Alternate | 1-7, or wheel | Hold LT + right stick; tap LT for next |
| Strife deck, combos and links (pauses) | I | Back |
| Anthem | Hold R, then 1-5 | D-pad left, then pick |
| Extend fraymotif (costs Rage) | X | D-pad right |
| Invincibility (costs Rage) | V | D-pad down |
| Lock on | Middle click or Tab | Right stick click |
| Heal (between waves, costs Rage) | Hold F | Hold B |
| Pause | Esc | Start |

Never bind Ctrl: Ctrl+W closes the tab. Inputs are buffered for 0.15 s.

## 3. Movement and gravity

- One jump, from the ground.
- **Zero gravity: double-tap Space and hold.** She keeps going the way she was going, at that speed. It does not lift her and she cannot steer or speed up. The same double tap while drifting stops her dead; letting go gives gravity back.
- **The whip in zero gravity** is how she gets about: a hook pulls something small to her and pulls her to something big, and swinging round it flings her on (`sim/tow.js`). Weights are in `data/enemies.js`.
- **Holding Shift in the air** stops the fall: she sinks slowly with her guard up and lands without damage.
- **Walls and ceiling:** drifting into one makes it her "down", and she walks and fights on it. Holding Space for 0.25 s pushes off, back to normal gravity.
- Surfaces are flat, in the six axis directions. The camera eases to her new up over 0.35 s.
- **Ninja run:** 1.9x run speed. Shots from the front are knocked aside for free.
- The demo arena is closed: its walls and ceiling are solid. Open edges come with the real map.
- Falling off the arena returns her to the last safe ground with fall damage.

## 4. Strife options

**Aggrieve.** Light and heavy attacks chain. Every weapon has its own tree and its own named combos (`data/combos.js`), some of them with a pause: the weapon twinkles when it is time for the late press. **Links** (`data/links.js`): one weapon opens an enemy (launched, dazed, flung, pulled in), another cashes it in.

**Alternate.** Swapping mid-combo carries the string on: after two hits with the whip, the axe goes on with its third (`sim/strings.js`). Past the end of a string it plays the weapon's swap attack. Swapping can cancel the recovery of any attack.

**Avenge.** Hold to guard: she turns to the nearest threat and takes no damage, but every blow wears the guard meter down, and an empty meter breaks the guard. A tap just before the blow lands (the red glint) is a parry: a pawn goes straight into an Abuse, a shot goes back to its shooter, a big enemy is open to 2x damage. It also breaks out of a held charge. Tapping without a blow to parry shuts the window for a moment, so mashing does not work. **Counter:** a click right after the block is that weapon's own counter (`CO`), aimed at whoever struck. Every weapon has its own block, and its own way to turn a shot aside.

**Antagonize.** She plays a taunt; when it is over, the locked or nearest enemy loses its temper: 1.3x speed, 1.5x damage, no fear, attacks more often. Abusing an antagonized enemy gives double Rage.

**Abuse.** Works on a **broken** enemy (20% health or less, shown by a stagger and a purple outline). A normal hit still kills a broken enemy but gives no Rage. Each Abuse is a custom paired animation picked at random from a pool for the held weapon: 10 per weapon, 70 in total, none again within five. Nobody attacks during it: the others look on. They play with the enemy first and finish it with far too much force: slapstick, with only the weapon and what is on the stage, no magic. **Mashing light and heavy** repeats the middle up to 4 times and drives up an OVERKILL number (for show) that ends in a title card. Pools are plain lists, so adding one means adding a clip and a line of data.

**Anthem.** Charges from damage dealt (1,500 fills it). When full, she can play any fraymotif.

## 5. Weapons

**Only the polearm damages more than one enemy per attack.** Damage and timing are in `data/weapons/<id>.js`.

| Weapon | Purpose | How it attacks |
|---|---|---|
| Whip | Controls one enemy at long range | Clicks. Lashes pressed on the beat hit harder; hooks pull it in, drag it about, take its weapon or boot it away |
| Polearm | Crowds | Clicks. Wide sweeps through everyone in reach |
| Dual knife | Close and fast | Clicks, the fastest. Sticks to one target |
| Axe | Strong and solid | Clicks, as quick as the polearm. The biggest clicked hits, breaks blocks |
| Ball and chain | One huge blow | Only by holding: swing it round, let go. A tap does nothing |
| Bow | Precise | Hold to draw, let go to shoot. Weak spots take 3x |
| RPG | Large targets | Hold to aim, let go to fire. Rockets wander off course. The blast hurts one and knocks the others down |

## 6. Rage (0 to 100)

- Abuse gives 12, or 24 on an antagonized enemy.
- As it fills, she scales up to 1.5x damage, 1.3x attack speed and 2x swap speed.
- After 6 s without fighting it drains 1 per second.
- **Extend (25 Rage):** adds 5 s to a fraymotif countdown, or 3 s to its ending ability.
- **Heal:** only when no wave or encounter is active. Hold to convert Rage to health: 100 Rage restores 50% of max health, over 2 s for a full bar. Release to stop.
- **Invincibility:** drains 15 Rage per second while on. She can still attack.

## 7. Fraymotifs

Shared flow: music starts, the countdown runs, a condition is tracked on screen, and the ending happens if it is met. The countdown is the track's length unless `data/fraymotifs.js` sets a number. Dummy tracks are 30 s.

| Fraymotif | During the countdown | Condition | Ending |
|---|---|---|---|
| Fury Fugue | Enemies in the radius are antagonized. Rage fills passively, faster with more enemies in the radius | 5 Abuses | The next Abuse before time runs out becomes a whip Abuse on every enemy in the radius. Kills pawns |
| Tempest Tonic | Avenge becomes a dodge. An enemy that misses her opens a counter. Counter damage is shown | Perfect dodge in the last 5 s | Time slows for 10 s for everyone but her |
| Vengeful Vibrato | She takes no damage. Blocking a hit instantly Abuses. Blocked damage is counted | Block 150 damage | The next Abuse before time runs out whips the enemy into the others: massive damage to it, and damage to everyone it hits |
| Raucous Ritardando | Abuse becomes Annihilate: slow-motion free-aim axe cutting. Damage is counted | Deal 600 damage | The next Annihilate before time runs out is one slash that annihilates every enemy within a very large radius |
| Discordant Crescendo | Instant weapon swaps, and flight | Deal at least 60 damage with each of the 7 weapons | When time runs out she enters Rage Mode for 15 s: new avatar, 2x damage, half damage taken |

**Annihilate cutting:** the enemy's current pose is frozen into a plain mesh and cut along the aimed plane, with the cut face filled. Models must be closed (watertight) for the fill to work.

## 8. Pawn

One sword, 100 health. Six attacks (`slash, thrust, combo, spin, leap, feint`), each with its own wind-up to read. At most 2 attack at once; the rest take places around her, and one tries to get behind.

States: `idle, advance, circle, windup, strike, recover, flinch, launched, dazed, enraged, scared, flee, regroup, rally, act, towed, disarmed, broken, abused, dead`.

**Fear:** pawns hold their nerve until a leader dies near them: a rook, a bishop or a **lead pawn** (crown, more health, gives orders). Then some of the squad panic, flee, regroup and come back together. Antagonized pawns are never scared. The rules are in `sim/squad.js`.

**Quirks** (`data/quirks.js`): every pawn is one of six characters (show-off, lazy, hothead, dancer, polite, clumsy) with a costume, an idle act, small habits, and its own way to watch an Abuse. Rooks and bishops have a few acts too.

**Without a weapon** (the whip takes it, `sim/enemies/disarmed.js`): it stares at its hands, runs after the weapon and picks it up.

- Pawns cannot reach her on walls or ceilings: they scatter, take cover and regroup.

Demo waves start with sword pawns and, from wave 2, a lead pawn, then mix in the enemies below: shield pawns (wave 4), ranged pawns (5), a rook (6), a bishop (7) and all of them (8). The list is `data/waves.js`. No more than 12 are active at once. In the comic page the fight waits for a click (`#start-btn`).

### Other enemies (after the pawn feels right; stick figures too)

| Enemy | Health | Behavior | Countering it | Enraged (antagonized) |
|---|---|---|---|---|
| Ranged pawn | 70 | Blaster, 8 damage. Keeps 10-16 m away, repositions, can be scared like a pawn. Can shoot her on walls and ceilings | A parry sends the shot back | Closes in and fires faster |
| Shield pawn | 100 | Sword pawn that blocks from the front. Shield breaks after 6 hits (a heavy counts as 2, ball and chain 3) | A parry gets around the shield: instant Abuse | Charges behind the shield |
| Rook | 400 | Large and slow. Slams, sweeps, stomps, a backhand and a charge. No panic, no flinch from lights | A parry staggers it and opens a 2x counter | Loses its slowness: runs and chains slams |
| Bishop | 120 | A little smaller than the rook. Walks in the backfield, blinks away, and now and then flies circles over her head. Buffs allies (damage), weakens her (slow, less damage), fires spell bolts | A parry sends the bolt back | Stops buffing and spams shots |

Only the sword pawn and shield pawn give an instant Abuse from a parry. All of them can be Abused when broken.

## 9. Look and performance

- Skaia: a chequered battlefield with hills, giant chess pieces and both castles, a blue sky full of painted clouds that show visions, golden light.
- Cel shading with ink outlines, colored slash trails, hit-stop, small camera shake.
- Target: 60 fps on integrated graphics at 720p. Under 100 draw calls and 150k triangles.
- One small shadow map or blob shadows, no post-processing passes, pooled effects, no per-frame allocations. Resolution scales between 50% and 100% to hold frame rate.
- The game has its own fullscreen button. The iframe needs `allow="fullscreen; gamepad"`.

## 10. Models and animations

- Animations are keyframe data in `anims/`, written against a fixed skeleton in T-pose: `hips, spine, chest, neck, head, shoulder.L/R, upperArm.L/R, foreArm.L/R, hand.L/R, thigh.L/R, shin.L/R, foot.L/R`, plus the attachment points `weapon.R` and `weapon.L`.
- Rotations are stored relative to the T-pose in character space and converted at load, so the bones' own axes in Blender do not matter.
- The debug panel exports the stick-figure rig as `.glb`. The user imports it in Blender, skins a model to it, and saves as `models/alexis.glb` or `models/pawn.glb`. If the file exists it is used; if not, the stick figure is.
- Model rules: T-pose, facing +Z on export, 1 unit = 1 metre, the bone names above, watertight meshes, under 8k triangles for Alexis and 2k for a pawn.
- Weapons are separate files: `models/weapons/<id>.glb`, with the origin at the grip.

## 11. Code structure

The simulation never imports rendering, audio or the page, so it runs in Node. It advances in fixed 1/60 s steps with a seeded random generator. It reports what happened as events; rendering, sound and UI only listen.

```
black-king/
  index.html  main.js   start-up and frame loop
  data/       tuning, weapons/<id>, combos, links, abuses, fraymotifs, enemies, enemyAI, enemyLook, waves, visuals
  sim/        world, player, gravity, ninja, combat, ranged, links, avenge, abuse, rage, motifs/<id>, squad, projectiles, enemies/<type>
  anims/      choreo and fk (the tools), weapons/<id>, weapons/carry, abuses/<id>, foes, foesBody, locomotion, flight
  render/     scene, camera, rig, props, animator, poser, actors, trails, ribbon, effects, fireball, guardFx, <motif>Fx, slicer, skaia/
  input/      keyboard and mouse, gamepad
  ui/         hud, strifeDeck (the seven cards), deckWindow (I), crosshair, debug panel
  audio/      audio.js, music/<fraymotif>.mp3, sfx/
  models/     user models
  tools/      sheet, strip, checkClips, preview, skaia (see the animation doc)
  vendor/     three
  tests/      Node tests
```

Contracts, written by the main agent before any builder starts:
- `sim/world.js`: `createWorld({ seed, scenario })`, `step(world, input)`, `world.events`.
- `input`: one plain object per step (`move`, `look`, `pressed`, `held`). Tests and controllers produce the same object.
- `data/`: field names and units for every table.
- Files stay under about 1,000 lines, and each builder owns separate files.

## 12. Testing anything instantly

- **Scenarios:** `index.html?scene=<name>` starts directly in any situation: `sandbox`, `weapon-<id>`, `abuse-<id>-<n>`, `motif-<id>`, `enemy-<move>`, `spawn-<type>`, `pawn-panic`, `wave-<n>`. The full list is `sim/scenarios.js`.
- **Film strip:** `tools/strip.js` films the running game, with scripted keys, into one picture.
- **Debug panel (`?debug=1`):** spawn pawns, fill Rage or Anthem, god mode, freeze AI, slow motion, step one frame, show hitboxes and AI states, play any animation, live tuning sliders with copy to clipboard.
- **Console:** `window.BlackKing` exposes the same controls to browser tests.
- **Node tests:** `npm run test:king -- <suite>` runs the simulation without a browser. Suites follow the `sim/` modules.
- **Replays:** inputs and seed can be recorded and replayed to reproduce a bug exactly.

## 13. Build stages

The main agent writes contracts and reviews all code. Haiku agents build, in parallel, on separate files. Sonnet agents test. A stage is finished only when its tests pass and the main agent has reviewed it.

1. **Foundation:** contracts, world loop, scenarios, debug panel, rig and animator, input, test runner.
2. **Core feel:** movement, gravity, camera, pawn AI, whip and axe with their Abuses, Avenge, basic HUD. Playable, but work continues without stopping; the user plays and gives notes whenever they like.
3. **Arsenal:** the other five weapons, their Abuses, and Alternate.
4. **Rage:** Antagonize, Rage scaling, invincibility.
5. **Fraymotifs:** the shared flow, then all five.
6. **Other enemies:** shield pawn, ranged pawn, rook, bishop, each with a `spawn` scenario and tests.
7. **Demo:** waves, Skaia art, dummy audio, comic page hookup, performance pass, docs.

The loop after stage 7: test, tune, optimize, repeat, until the user says stop.
