# Fight the Black King: code contracts

Read `docs/game-black-king.md` (the spec) first. This file fixes the interfaces between modules. Change a contract here first, then in code.

## Rules
- `sim/` and `data/` never import three, the DOM, audio or timers, and never use `Math.random` or `Date`. They run in Node.
- Randomness: `world.rng.next()`, `.range(a, b)`, `.pick(list)`. Vectors: `sim/vec.js`, plain `{x,y,z}`. Metres, seconds, Y up; the arena floor is y = 0, walls at x/z = ±`TUNING.arena.half`, ceiling at `wallHeight`.
- Numbers go in `data/`, never inline. Read them at use time (the debug panel edits them live), so never copy them at import.
- render, ui and audio read the world and its events; they never change the world. Only `BlackKing.*` debug calls and `step()` do.
- Files stay under 1000 lines. Comments in plain, short sentences, only where the code is not obvious.

## World (sim/world.js, main agent)
`createWorld({ seed, scenario })`, `step(world, input)`, `emit(world, type, data)`, `emptyInput()`, `DT`.
Step order: see `step` in `sim/world.js`. `world.hitstop` freezes everything. Enemies and projectiles get `dt * enemyTimeScale`.

Player `state`: `free | attack | block | dodge | abuse | hurt | dead`. `stateTime` is seconds in the state; use `setState(p, state)` from `sim/player.js`.
Player `anthem` runs 0 to 100, not in damage points. Fraymotif ids are kebab-case: `fury-fugue tempest-tonic vengeful-vibrato raucous-ritardando discordant-crescendo`.
Player `attack`: `{ weapon, key, def, time, phase: 'startup'|'active'|'recovery', hitIds: [] }`, times already scaled by attack speed.
Enemy: `{ kind: 'enemy', id, type, pos, vel, up, facing, hp, maxHp, state, stateTime, grounded, quirk, antagonized, broken, confusedUntil, cooldown, hasToken, shield, targetId }`. `broken` stays true once an enemy breaks; `confusedUntil` (world time) is its reel, set once by `breakEnemy`. States are listed in spec section 8.

## Input (one object per step)
`{ move: {x,y}, look: {x,y,z}, pressed: {}, held: {} }`. Buttons: `light heavy jump ninja avenge abuse antagonize weapon1..weapon7 weaponNext weaponPrev anthem motif1..motif5 extend invincible lock heal pause deck`. `ninja` is held: RT, or on a keyboard a double-tapped direction (`input/keyboard.js` turns it into the button).
- `data/controls.js` is the default table; `input/bindings.js` holds the keys as they are now: `keysOf`, `padOf`, `rebind(id, slot, code)`, `rebindPad(id, index)` (a key in use swaps; `{ ok, swapped }`), `resetBindings`, `savedBindings` / `loadBindings` (only what differs), `onBindings(fn)`, `label(id, pad)`, `fill(text, pad)`. Texts never name a key: write `{abuse}` and pass it through `fill`.
- `input.setUi(on)`: menu mode. Only `pause`, `deck` and the controller's `menuUp menuDown menuLeft menuRight menuOk menuBack menuPrev menuNext` are pressed, and what is waiting is dropped both ways. `sample()` must go on being called.
- `input.capture(fn, box)`: the next key, mouse button or controller button goes to `fn({ code })` or `fn({ pad })` and nowhere else. Escape, or a mouse press outside `box`, gives `fn(null)`. Returns a silent cancel.

## Menu (ui/menu.js, ui/controlsPanel.js, ui/window.js)
- One view at a time: `settings`, `controls`, `confirm` (Reset game?) or `window`. Controls and confirm only come from settings and only go back there; the window goes back to where it was opened from. `onReset()`: the player chose a new fight.
- `main.js` owns the pause: `setPaused(flag, page)` opens and closes the menu. The menu gets every pressed name through `menu.press(name)` and reports `onResume(byClick)`.
- A page is `ui/pages/<id>.js` with `draw(ctx)` (returns its element) and maybe `leave()`. `ctx`: `world weapon held pad pick(w) redraw()`. Its texts and numbers come from `ui/pageData.js`.
- Mark-up for `ui/nav.js`: buttons, inputs and `[tabindex="0"]` can take the focus. `data-nav` is a stable name (the focus survives a redraw), `data-pick` is clicked when it gets the focus, `data-on` is the picked one of a group (coming in from outside lands on it, so nothing is picked by passing through), `data-scroll="<name>"` marks a list: it keeps its place over a redraw under the same name, and one without buttons takes the focus itself, so up and down scroll it.
- `ui/switchPages.js` loads the Switch game's modules when the menu first opens. The fraymotif buttons, the sylladex and the grist are drawn by the Switch game's code, with its CSS (scoped to `#characterStatsModal`, which the page's root carries). **Its `GameState` is a stand-in: save, load, reset, wipe and the grist broadcast do nothing. Nothing in this game may read or write `switchGameState`, the player's Switch save.**
- `audio`: `setMusicVolume`, `setSfxVolume`, `musicVolume`, `sfxVolume`. `previewMusic()` lets the paused music sound for 0.9 s after the last call, then puts it back where it was; `previewSfx()` plays a hit while paused.

## Sim functions
| File | Exports |
|---|---|
| `player.js` | `updatePlayer(world, input, dt)`, `setState(p, state)`, `moveBasis(p, look)` -> `{ forward, right }` in the plane of `p.up` |
| `gravity.js` | `integrate(world, actor, dt)` (gravity along `-up`, floor/wall/ceiling collision, sets `grounded`; returns landing speed or 0) |
| `ninja.js` | the ninja run: start, stop, speed, free deflects. `player.ninja` is true while it runs |
| `ranged.js` | charging, aiming and firing the bow and RPG. `player.attack.charging`, `.charge` (0..1), `.aiming` |
| `links.js` | `enemy.opening`, the daze, and the bonus when another weapon cashes it in |
| `combat.js` | `updateCombat`, `startMove(world, moveKey, weapon?)`, `cancelAttack(p)`, `swapWeapon(world, id)`, `damageEnemy(world, enemy, { amount, kind, knock, lift, from, hitstop, canKill })` (a `kind: 'confused'` blow is not hers: no idle reset, Anthem, stats or motif hook), `breakEnemy(world, enemy)` (sets `broken`, `confusedUntil = max(current, time + abuse.reel)`, emits `enemyBroken` once; a second call does nothing), `hurtPlayer(world, { amount, from, sourceId, projectile })` -> `'hit' \| 'blocked' \| 'parried' \| 'dodged' \| 'immune'`, `playerDamageFactor(world, weapon?)`, `attackSpeed(world, weapon?)` |
| `avenge.js` | `updateAvenge`, `judgeHit(world, hit)` -> same strings (called first by `hurtPlayer`). Dodge: 0.15 s recovery (`dodge.recover`), one perfect per dodge |
| `abuse.js` | `updateAbuse`, `startAbuse(world, enemy, { forced })`, `findBroken(world)`, `isBroken(enemy)` |
| `tow.js` | the whip's hold: dragging, hooks and swings in zero gravity, slings. `player.tow` |
| `carry.js` | moves that take an enemy along on the weapon (`player.carry`, enemy state `towed`), and lit rockets (`enemy.fuse`) |
| `strings.js` | `carryKey`: which move a string goes on with after a swap |
| `taunt.js` | `updateTaunt`, `startTaunt(world, target)`: the taunt before `antagonize`. `player.taunt` while it plays |
| `flow.js`, `feller.js`, `toss.js`, `shield.js`, `targeting.js`, `ammo.js`, `arrows.js` | clean timing, the axe's notches with its Clean Cut and quake, the thrown axe, what a blow does to a shield, whom a press goes for, shots left, arrows that stay where they hit |
| `autoTarget.js` | `autoTarget(world)`: the enemy her next attack would go for, for the health vial over its head (`ui/vials.js`). Reads only |
| `rage.js` | `updateRage`, `addRage(world, n, enemy?)` (a calm `enemy` gives `rage.calm` of `n`; no enemy gives all of it), `spendRage(world, n)` -> bool, `antagonize(world, enemy)`, `inEncounter(world)`. `player.rageFading` is true while the idle drain takes Rage away |
| `squad.js` | `updateSquad` (attack tokens, who dares), a leader's death scares its squad, `noteDeath(world, enemy, abused)` |
| `enemies/index.js` | `updateEnemies`, `spawnEnemy(world, type, pos)`, `BRAINS` (type -> `update(world, enemy, dt)`) |
| `projectiles.js` | `updateProjectiles`, `spawnProjectile(world, { owner, pos, vel, radius, damage, blast, life, type })` |
| `motifs/index.js` | `updateMotifs`, `startMotif(world, id)`, `motifHook(world, name, data)`, `abortMotif(world)`, `MOTIFS` (registry) |
| `motifs/flow.js` | `arm`, `disarm`, `beginEnding(world, seconds)`, `endMotif(world, success)` (for modules) |
| `waves.js` | `updateWaves`, `startWave(world, n)`, `restartWave(world)` |
| `scenarios.js` | `applyScenario(world, name)`, `SCENARIOS` |

Hit test: an enemy is hit when it is within `reach` + its radius of the player and inside `arc` around `facing`, measured in the plane of `up`, and within 2.5 m along `up`. Each move hits an enemy once unless it has `hits: n`.
Damage dealt = move damage x `TUNING.weapon.base` (0.5) x weapon `power` x rage factor (none for a weapon with `rage: false`), x the counter window and motif factors (`playerDamageFactor`). It charges `player.anthem` (`100 * damage / TUNING.anthem.full`). `damageEnemy` clamps nothing: a broken enemy dies to a normal hit. Any blow of hers that connects (a shield's or a whip's floor's included) resets `player.idleTime`.
The parry (`avenge.js`): `player.stance` = `{ until, spent }` while she stands ready (state `block`), else null. `enemy.ai.told` and `ai.blowAt` (world time the blow is due) are set by `tellWhenDue` (`enemies/pawnMoves.js`); every melee attack must call it.

## Events
`swing {weapon, move, clip, duration}` · `hit {enemyId, amount, pos, weapon, heavy, hitstop}` (on a raised shield: `amount: 0, shielded: true, shield: 'split' / 'break' / 'take' / 'wear' / 'dull', from`) · `shieldTaken {enemyId, pos, dir}` · `cleanCut {enemyId, pos}` · `quake {pos, radius}` · `toss {pos}` · `tossCatch {pos}` · `enemyDied {enemyId, abused, pos}` · `enemyBroken {enemyId}` · `playerHurt {amount}` · `blocked {pos}` · `parry {enemyId, pos}` · `dodge {perfect, sourceId}` · `abuseStart {enemyId, clip, duration}` · `abuseHit {enemyId, pos, boom}` (`boom`: this hit is an explosion) · `abuseEnd {enemyId}` · `abuseMash`, `abuseLoop {time, back}` (the middle plays again) · `counter`, `disarm`, `rearm`, `tow`, `sling`, `drift` · `leaderDied`, `order {enemyId, order}`, `act` · `fuse {enemyId, seconds}`, `explosion {pos, radius}` · `weaponSwap {from, to}` · `jump {air}` · `land {speed, soft}` · `surface {up}` · `fallCancel` · `antagonized {enemyId}` · `scared {enemyId}` · `rally {enemyId}` · `windup {enemyId, duration, attack \| spell}` · `enemySwing {enemyId, attack}` · `invincible {on}` · `heal {amount}` · `rageFull` · `anthemFull` · `motifStart {id}` · `motifArmed {id}` · `motifEnding {id}` · `motifExtend {id, seconds}` · `motifCounter {amount, total}` · `motifWeapon {weapon, count}` · `motifEnd {id, success}` · `cut {origin, normal, enemyIds, killed, heavy, final, freeze?}` · `shot {shotType, pos}` · `explosion {pos, radius}` · `waveStart/waveClear {n}` · `playerDied` · `gameWon` · `chargeStart/chargeReady/chargeFull/chargeCancel {weapon}` · `beat {weapon}` · `combo {id}` · `link {name, enemyId, from, to}` · `deflect {mode: 'guard' \| 'run', weapon, pos}` · `ninja {on}` · `rise {on}` · `taunt {key, clip, duration, enemyId}`, `tauntEnd {done, enemyId}` · `flow {n, clean}` · `guardBreak`, `tooEarly` · `notch {enemyId, n}`, `felled {enemyId, big}` · `confused {enemyId}` · `ammo`, `dry {weapon}`, `arrowPickup {pos}`

## Animation
How to write and check clips: `docs/game-black-king-animation.md`. This part is the format and the playback.
- `render/rig.js`: `createStickFigure({ color, scale, height })` -> `{ root, bones, setColor }`, `loadCharacter(name)` (uses `models/<name>.glb` if present, else the stick figure), `exportRig(name)`.
- Bones (T-pose, facing +Z, left hand on +X): `hips spine chest neck head shoulder.L/R upperArm.L/R foreArm.L/R hand.L/R thigh.L/R shin.L/R foot.L/R weapon.L/R`.
- Clip: `{ duration, loop, keys: [{ t, ease, hips: [x, y, z], pose: { bone: [rx, ry, rz] } }] }`. `t` is 0..1. Angles are degrees, XYZ order, in character space relative to the T-pose. `hips` is an offset in metres. A bone missing from a key keeps its last value.
- Playback on any skeleton: `local = inverse(parentRestWorld) * delta * restWorld`, rest rotations measured in character space.
- Optional tip track for the whip and the ball and chain: `ball: [x, y, z]` on pose keys, or a separate `balls: [{ t, ball }]` list on the clip. Character space, metres. `rig.update(dt, animator)` flies the end of the chain along it; without a track the end falls and drags.
- Attack clips stretch to `startup + active + recovery`; `t` 0.35 is the start of contact and 0.5 its end, and the animator maps the real phases onto those marks. Actors play the contact part over the last 28% of the start-up, so the blade meets the enemy on the first active step, where damage and hit-stop land.
- Abuse clips are pairs: `{ duration, attacker, victim, offset: [x, y, z], hits: [t, ...] }`.
- `render/poser.js`: which of her clips plays: a base for the legs and body, and one for the upper body on top of it. `render/actors.js`: the same for enemies (`data/enemyLook.js`), attacks, reactions, deaths. `render/props.js`: arrows, chains and shells a clip puts on a body.
- `render/animator.js`: `createAnimator(rig)` -> `{ play(clip, { duration, fade, phases }), jump(seconds, fade), update(dt), current }`. `jump` goes to another time of the same clip and blends from the pose on screen. `anims/index.js` exports `CLIPS` (name -> clip).

## Fraymotifs (sim/motifs/, data/fraymotifs.js)
- `data/fraymotifs.js`: `FRAYMOTIFS` (kebab-case id -> `{ name, duration, goal, ... }`; `duration: null` means the track's length, else `DEFAULT_DURATION` = 30), `EXTEND = { cost: 25, countdown: 5, ending: 3 }`. Tempest also has `lastWindow: 5, slow: 0.2, endingTime: 10`.
- `world.motif` = `null` or `{ id, time, duration, progress, goal, armed, ending, endingTime, endingDuration, data: {} }`. Countdown: `duration - time` left. Ending: `endingTime` left of `endingDuration`. `data` belongs to the module.
- `world.motifDurations`: id -> track seconds, set by `createWorld({ motifDurations })` and refreshed by main.js while no motif runs. The sim only reads it.
- Start: `startMotif(world, id)` needs Anthem at 100, no motif running, a living player and a built module. It sets Anthem to 0 and emits `motifStart`. Unbuilt ids do nothing and spend nothing.
- Each step (`updateMotifs`, first in `step`): start on `pressed.motif1..5`; Extend (`pressed.extend`, needs 25 Rage, else no effect): +5 s to the countdown, or +3 s to the ending once it begins, emits `motifExtend`; then the clock; then the module; then the expiry: countdown runs out -> `endMotif(false)`, ending runs out -> `endMotif(true)`.
- Death (`hurtPlayer`) and the win (`waves.js`) call `endMotif(world, false)` where they happen; `updateMotifs` checks again as a safety net. `abortMotif(world)` is for restart.
- Anthem does not charge while a motif runs (`damageEnemy`).
- Module interface (all optional, in `sim/motifs/<id>.js`, default export, registered in `motifs/index.js` `MOTIFS`):
  - `start(world, m)`: set up `m.data`.
  - `update(world, m, input, dt)`: each countdown step.
  - `updateEnding(world, m, input, dt)`: each ending step.
  - `hook(world, m, name, data)`: `'damage'` `{ enemy, amount, weapon, counter }` from `damageEnemy` (`counter` = counter window open, `amount` = damage to health); `'dodge'` `{ perfect, sourceId }` from `judgeHit`; `'judge'` `{ hit, front }` before `judgeHit` decides (answer `'immune' | 'parried' | 'dodged' | 'blocked' | 'hit'` to decide the hit yourself, or nothing); `'abusePress'` `{ input }` when a buffered Abuse press could start (answer `true` to use it up); `'abuse'` `{ enemy }` after a finished Abuse.
  - `beginEnding(world, m)`: the ending starts (after `m.ending` is set, before `motifEnding`).
  - `finish(world, m)`: runs exactly once, after `world.motif` is cleared and before `motifEnd`. Undo everything the motif changed here.
- Helpers (`motifs/flow.js`): `arm(world)` (emits `motifArmed` once per arming), `disarm(world)` (no event), `beginEnding(world, seconds)` (emits `motifEnding`), `endMotif(world, success)`. Modules import these only, so there is no import cycle.
- Raucous Ritardando (`motifs/raucous-ritardando.js`, numbers in `data/fraymotifs.js` `RITARDANDO`): Abuse is blade mode while held (`data.blade = { time, angle, cuts, cutReady, weapon, prevScale, look }`), with `enemyTimeScale` 0.08, the countdown clock at 0.35, immunity through the `judge` hook, and a 1.5 s cooldown. `cut` lists the bodies in reach whose capsule crosses the plane; `final` is the slash after arming, with `freeze` 0.35 s and a 1.2 s ending. Render: `render/ritardandoFx.js` (plane, flash, wash, cut bodies; it reads `actors.visual(id)` and calls `actors.markCut`). Bodies are cut per bone, because a posed rigid body is open at its joints.
- Tempest Tonic (`motifs/tempest-tonic.js`): the countdown arms in the last 5 s and disarms again if Extend pushes the time left above 5 s. A hit during a dodge opens the counter window (1 s). Damage dealt while it is open goes into `data.counterDamage` and emits `motifCounter`. A perfect dodge while armed sets progress to 1 and begins the ending: `world.enemyTimeScale = 0.2` for 10 s, she stays at full speed; `finish` sets it back to 1.
- `ui/vials.js` (CSS in `ui/vials.css`): health vials over heads, as in the Switch game. Hers always (hidden while dead), and one for the enemy her next attack goes for (`autoTarget`). `vialTarget` holds the last target for 0.6 s. `createVials(doc)` -> `{ el, update(world, dt), place(world, project), reset() }`; `main.js` feeds it through `hud.setHeadProjector(fn)` (the drawn head, smoothed) and `hud.place(world, dt)` once per drawn frame. `vialClear` keeps the two apart and turns hers see-through over the enemy's body.
- `render/tempestFx.js`: rain and wind streaks (one `LineSegments`), three afterimages per dodge. Shown only while `world.motif.id === 'tempest-tonic'`; drops hang almost still in the ending. `ui/hud.js`: the blue wash (`.bk-tint`), the counter line, and the ready list (`readyList(gamepad)`, shown when Anthem is full and no motif runs; built motifs only).
- Scenarios: `motif-tempest-tonic` (Anthem full, motif starts at once, three pawns), `motif-tempest-ending` (starts 4 s before the end, so it is armed).
- Discordant Crescendo (`motifs/discordant-crescendo.js`): sets `player.canFly` and `player.instantSwap` (the swap move's start-up scale, `null` = off) at start, and clears them in `finish`. Flight is `player.flying` (`startFlight`/`endFlight` in player.js); touching the floor ends it, and a motif end in the air leaves `player.safeFall` set until the next landing. `player.motifDamage` (x damage dealt) and `player.motifTaken` (x damage taken) are 1 by default and set by Rage Mode. Each weapon's damage goes into `data.byWeapon`; `data.done` lists completed weapons and drives the HUD stripe. Shots with no weapon are credited to the held weapon.
- Rig form: `rig.setForm('normal' | 'rage')` on stick figures swaps the body geometry (same bones and weapon); glb rigs get a tint. `render/crescendoFx.js` drives it through `actors.visual('player').rig`.
- Fury Fugue (`motifs/fury-fugue.js`): the countdown antagonizes living enemies within `radius` (12 m) and adds Rage per second (`rageBase` + `rageEach` per enemy near), with no idle drain. Each finished Abuse adds 1 progress (`hook 'abuse'`); the goal arms it. Armed, an Abuse press (`abusePress`) with an enemy in the radius starts the mass Abuse as the ending (`beginEnding(abuseTime)`), otherwise it does nothing and stays armed. Targets are held in state `abused`; `finish` releases them.
- Vengeful Vibrato (`motifs/vengeful-vibrato.js`): `judge` answers 'immune' for every hit that is not a block from the front, and 'parried' for a block (counts `hit.amount` in full, then starts a forced Abuse on a pawn, or staggers a rook or bishop, or sends a shot back). Armed, a block on a pawn or an Abuse press on a broken enemy starts the special as the ending (`beginEnding(swingTime)`): the victim is held in state `abused` and swung round `radius`; 300 damage at the end, 60 once and a launch for each enemy it touches. `finish` releases the victim.
- `p.motifHold` (set by a motif's own ability, cleared by its `finish`): `updateAbuse` does nothing while it is set, so the motif owns the player's `abuse` state.
- `render/fugueFx.js` (ring, heat tint, whip arcs) and `render/vibratoFx.js` (shell, ripple, trail): three meshes each, shown only for their motif, `reset()` on restart.
- Scenarios: `motif-fury-fugue` (Anthem full, starts at once, five pawns, two broken), `motif-fury-armed` (progress 5, armed, five pawns and a rook), `motif-vengeful-vibrato` (starts at once, five pawns), `motif-vibrato-armed` (progress 150, armed, three pawns and one broken in reach).

## Tests
`npm run test:king -- <suite>` runs `tests/<suite>.test.mjs`; no name runs all. Each file uses `import { test, eq, ok, near, run } from './kit.mjs'`; `run(world, seconds, inputFnOrObject)` steps the world and returns every event emitted.
