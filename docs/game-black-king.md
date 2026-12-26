# Fight the Black King: game spec

Status: **in progress on branch `black-king`.** A 3D third-person hack and slash played as Alexis on Skaia. Feel target: Bayonetta, Devil May Cry and Metal Gear Rising. This demo is eight waves of enemies on comic page 1-15; the map, its encounters and the Black King come later.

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
| Light / heavy (Aggrieve) | Left click / right click | X / Y |
| Jump (unlimited in air) | Space | A |
| Gravity | C | LB |
| Avenge (dodge in Tempest Tonic) | Shift | RB |
| Abuse (annihilate in Raucous Ritardando) | F | B |
| Antagonize | E | D-pad up |
| Alternate | 1-7, or wheel | Hold LT + right stick; tap LT for next |
| Anthem | Hold R, then 1-5 | D-pad left, then pick |
| Extend fraymotif (costs Rage) | X | D-pad right |
| Invincibility (costs Rage) | V | D-pad down |
| Lock on | Middle click or Tab | Right stick click |
| Heal (between waves, costs Rage) | Hold F | Hold B |
| Pause | Esc | Start |

Never bind Ctrl: Ctrl+W closes the tab. Inputs are buffered for 0.15 s. Bow and RPG: tap light for a quick shot, hold heavy to aim.

## 3. Movement and gravity

- Jumps are unlimited. She cannot fly outside Discordant Crescendo.
- **Gravity button in the air:** cancels fall speed. Pressed within 0.25 s before landing, it prevents fall damage.
- **Gravity button near a wall or ceiling:** that surface becomes her "down", and she can walk and fight on it. Pressed again, normal gravity returns.
- Surfaces are flat, in the six axis directions. The camera eases to her new up over 0.35 s.
- Normal momentum, knockback and falling apply otherwise.
- The demo arena is closed: its walls and ceiling are solid. Open edges come with the real map.
- Falling off the arena returns her to the last safe ground with fall damage.

## 4. Strife options

**Aggrieve.** Light and heavy attacks chain into combos. Every weapon has: a 4-hit light string, two light-to-heavy enders, a 2-hit heavy string, a launcher (back + heavy), an air string, an air slam, and a swap attack.

**Alternate.** Swapping mid-combo plays the new weapon's swap attack and keeps the combo going. Swapping can cancel the recovery of any attack.

**Avenge.** Hold to block (80% less damage, front only). Pressed within 0.2 s before a hit, it parries. A parry on a pawn goes straight into an Abuse. For later enemies it opens a counter dealing 2x damage.

**Antagonize.** Targets the locked or nearest enemy: 1.3x speed, 1.5x damage, no fear, attacks more often. Abusing an antagonized enemy gives double Rage.

**Abuse.** Works on a **broken** enemy (20% health or less, shown by a stagger and a purple outline). A normal hit still kills a broken enemy but gives no Rage. Each Abuse is a custom paired animation picked at random from a pool for the held weapon: 3 per weapon, 21 in total, never the same one twice in a row. Alexis is invincible during it. Pools are plain lists, so adding one means adding a clip and a line of data.

**Anthem.** Charges from damage dealt (1,500 fills it). When full, she can play any fraymotif.

## 5. Weapons

| Weapon | Purpose | Feel | Light damage | Notes |
|---|---|---|---|---|
| Whip | Control enemies | Long, flowing | 8 | Heavy grabs: pull the enemy in, or throw them where she aims |
| Polearm | Crowd control | Wide sweeps | 10 | Hits all around her; pushes groups back |
| Dual knife | Close and fast | Rapid, sticky | 5 per hit, 2 hits | Fastest swings; short dash to the target |
| Axe | Strong and solid | Weighty | 16 | Long hit-stop; breaks blocks |
| Ball and chain | Slow, huge | Wind-up, then crush | 30 | Heavy charges; she cannot turn quickly mid-swing |
| Bow | Precise on small targets | Calm, exact | 12 | Aimed weak-spot hits deal 3x. No area damage |
| RPG | Area damage, large targets | Loud, clumsy | 10 direct, 35 blast | Shots drift, so it is poor on single small targets. Knocks everyone back |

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

One sword, 100 health, 12 damage per hit. Every attack has a clear 0.5 s wind-up. At most 2 attack at once; the rest circle.

States: `idle, advance, circle, windup, strike, recover, flinch, launched, scared, flee, regroup, rally, broken, abused, dead`.

Halo grunt behavior comes from **morale** (0 to 100):
- Drops when an ally dies nearby, more for an Abuse, and when the pawn is hurt or alone.
- Rises near allies and over time.
- Below 30: panics, flees, and heads for other pawns.
- When 3 or more regroup, or morale passes 60, one rallies and they attack together.
- Antagonized pawns ignore morale.
- Pawns cannot reach her on walls or ceilings: they scatter, take cover and regroup.

Demo waves start with 3, 5 and 8 sword pawns, then mix in the enemies below: shield pawns (wave 4), ranged pawns (5), a rook (6), a bishop (7) and all of them (8). The list is `data/waves.js`. No more than 12 are active at once. In the comic page the fight waits for a click (`#start-btn`).

### Other enemies (after the pawn feels right; stick figures too)

| Enemy | Health | Behavior | Countering it | Enraged (antagonized) |
|---|---|---|---|---|
| Ranged pawn | 70 | Blaster, 8 damage. Keeps 10-16 m away, repositions, panics like a pawn. Can shoot her on walls and ceilings | A parry sends the shot back | Closes in and fires faster |
| Shield pawn | 100 | Sword pawn that blocks from the front. Shield breaks after 6 hits (a heavy counts as 2, ball and chain 3) | A parry gets around the shield: instant Abuse | Charges behind the shield |
| Rook | 400 | Large and slow. Club slams, 30 damage with a small shockwave. No panic, no flinch from lights | A parry staggers it and opens a 2x counter | Loses its slowness: runs and chains slams |
| Bishop | 120 | Stays in the backfield. Buffs allies (damage, morale), weakens her (slow, less damage), fires spell bolts | A parry sends the bolt back | Stops buffing and spams shots |

Only the sword pawn and shield pawn give an instant Abuse from a parry. All of them can be Abused when broken.

## 9. Look and performance

- Skaia: checkerboard battlefield, floating islands, blue sky, clouds, golden light.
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
  index.html  main.js          start-up and frame loop
  data/       tuning, weapons, abuses, fraymotifs, pawn, waves
  sim/        world, player, gravity, combat, avenge, abuse, rage, anthem, motifs/<id>, pawn, squad, projectiles
  render/     scene, camera, skaia, toon, rig, animator, trails, effects, slicer
  anims/      locomotion, pawn, weapons/<id>, abuses/<id>
  input/      keyboard and mouse, gamepad, buffer
  ui/         hud, menus, debug panel
  audio/      loader, music/<fraymotif>.mp3, sfx/
  models/     user models
  vendor/     three
  tests/      Node tests
```

Contracts, written by the main agent before any builder starts:
- `sim/world.js`: `createWorld({ seed, scenario })`, `step(world, input)`, `world.events`.
- `input`: one plain object per step (`move`, `look`, `pressed`, `held`). Tests and controllers produce the same object.
- `data/`: field names and units for every table.
- Files stay under about 1,000 lines, and each builder owns separate files.

## 12. Testing anything instantly

- **Scenarios:** `index.html?scene=<name>` starts directly in any situation: `sandbox`, `weapon-<id>`, `abuse-<id>-<n>`, `motif-<id>`, `motif-<id>-ending`, `gravity`, `parry`, `pawn-panic`, `wave-<n>`.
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
