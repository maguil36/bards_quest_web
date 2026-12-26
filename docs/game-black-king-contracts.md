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
Step order: motifs, rage, avenge, abuse, combat, player, squad, enemies, projectiles, waves. `world.hitstop` freezes everything. Enemies and projectiles get `dt * enemyTimeScale`.

Player `state`: `free | attack | block | dodge | abuse | hurt | dead`. `stateTime` is seconds in the state; use `setState(p, state)` from `sim/player.js`.
Player `anthem` runs 0 to 100, not in damage points. Fraymotif ids are kebab-case: `fury-fugue tempest-tonic vengeful-vibrato raucous-ritardando discordant-crescendo`.
Player `attack`: `{ weapon, key, def, time, phase: 'startup'|'active'|'recovery', hitIds: [] }`, times already scaled by attack speed.
Enemy: `{ kind: 'enemy', id, type, pos, vel, up, facing, hp, maxHp, state, stateTime, grounded, morale, antagonized, broken, cooldown, hasToken, shield, targetId }`. States are listed in spec section 8.

## Input (one object per step)
`{ move: {x,y}, look: {x,y,z}, pressed: {}, held: {} }`. Buttons: `light heavy jump gravity avenge abuse antagonize weapon1..weapon7 weaponNext weaponPrev anthem motif1..motif5 extend invincible lock heal pause`.

## Sim functions
| File | Exports |
|---|---|
| `player.js` | `updatePlayer(world, input, dt)`, `setState(p, state)`, `moveBasis(p, look)` -> `{ forward, right }` in the plane of `p.up` |
| `gravity.js` | `integrate(world, actor, dt)` (gravity along `-up`, floor/wall/ceiling collision, sets `grounded`; returns landing speed or 0), `pressGravity(world)` |
| `combat.js` | `updateCombat`, `startMove(world, moveKey, weapon?)`, `cancelAttack(p)`, `swapWeapon(world, id)`, `damageEnemy(world, enemy, { amount, kind, knock, lift, from, hitstop, canKill })`, `hurtPlayer(world, { amount, from, sourceId, projectile })` -> `'hit' \| 'blocked' \| 'parried' \| 'dodged' \| 'immune'`, `playerDamageFactor(world)`, `attackSpeed(world)` |
| `avenge.js` | `updateAvenge`, `judgeHit(world, hit)` -> same strings (called first by `hurtPlayer`) |
| `abuse.js` | `updateAbuse`, `startAbuse(world, enemy, { forced })`, `findBroken(world)`, `isBroken(enemy)` |
| `rage.js` | `updateRage`, `addRage(world, n)`, `spendRage(world, n)` -> bool, `antagonize(world, enemy)`, `inEncounter(world)` |
| `squad.js` | `updateSquad` (morale, attack tokens), `noteDeath(world, enemy, abused)` |
| `enemies/index.js` | `updateEnemies`, `spawnEnemy(world, type, pos)`, `BRAINS` (type -> `update(world, enemy, dt)`) |
| `projectiles.js` | `updateProjectiles`, `spawnProjectile(world, { owner, pos, vel, radius, damage, blast, life, type })` |
| `motifs/index.js` | `updateMotifs`, `startMotif(world, id)`, `motifHook(world, name, data)` |
| `waves.js` | `updateWaves`, `startWave(world, n)`, `restartWave(world)` |
| `scenarios.js` | `applyScenario(world, name)`, `SCENARIOS` |

Hit test: an enemy is hit when it is within `reach` + its radius of the player and inside `arc` around `facing`, measured in the plane of `up`, and within 2.5 m along `up`. Each move hits an enemy once unless it has `hits: n`.
Damage dealt = move damage x rage factor. It charges `player.anthem` (`100 * damage / TUNING.anthem.full`). `damageEnemy` clamps nothing: a broken enemy dies to a normal hit.

## Events
`swing {weapon, move, clip, duration}` · `hit {enemyId, amount, pos, weapon, heavy, hitstop}` · `enemyDied {enemyId, abused, pos}` · `enemyBroken {enemyId}` · `playerHurt {amount}` · `blocked {pos}` · `parry {enemyId, pos}` · `dodge {perfect}` · `abuseStart {enemyId, clip, duration}` · `abuseHit {enemyId, pos}` · `abuseEnd {enemyId}` · `weaponSwap {from, to}` · `jump {air}` · `land {speed, soft}` · `surface {up}` · `fallCancel` · `antagonized {enemyId}` · `scared {enemyId}` · `rally {enemyId}` · `windup {enemyId, duration}` · `enemySwing {enemyId}` · `invincible {on}` · `heal {amount}` · `rageFull` · `anthemFull` · `motifStart/motifArmed/motifEnding/motifEnd {id}` · `shot {shotType, pos}` · `explosion {pos, radius}` · `waveStart/waveClear {n}` · `playerDied` · `gameWon`

## Animation
- `render/rig.js`: `createStickFigure({ color, scale, height })` -> `{ root, bones, setColor }`, `loadCharacter(name)` (uses `models/<name>.glb` if present, else the stick figure), `exportRig(name)`.
- Bones (T-pose, facing +Z, left hand on +X): `hips spine chest neck head shoulder.L/R upperArm.L/R foreArm.L/R hand.L/R thigh.L/R shin.L/R foot.L/R weapon.L/R`.
- Clip: `{ duration, loop, keys: [{ t, ease, hips: [x, y, z], pose: { bone: [rx, ry, rz] } }] }`. `t` is 0..1. Angles are degrees, XYZ order, in character space relative to the T-pose. `hips` is an offset in metres. A bone missing from a key keeps its last value.
- Playback on any skeleton: `local = inverse(parentRestWorld) * delta * restWorld`, rest rotations measured in character space.
- Optional tip track for the whip and the ball and chain: `ball: [x, y, z]` on pose keys, or a separate `balls: [{ t, ball }]` list on the clip. Character space, metres. `rig.update(dt, animator)` flies the end of the chain along it; without a track the end falls and drags.
- Attack clips stretch to `startup + active + recovery`; `t` 0.35 is the start of contact and 0.5 its end, and the animator maps the real phases onto those marks. Actors play the contact part over the last 28% of the start-up, so the blade meets the enemy on the first active step, where damage and hit-stop land.
- Abuse clips are pairs: `{ duration, attacker, victim, offset: [x, y, z], hits: [t, ...] }`.
- `render/animator.js`: `createAnimator(rig)` -> `{ play(clip, { duration, fade, phases }), update(dt), current }`. `anims/index.js` exports `CLIPS` (name -> clip).

## Tests
`npm run test:king -- <suite>` runs `tests/<suite>.test.mjs`; no name runs all. Each file uses `import { test, eq, ok, near, run } from './kit.mjs'`; `run(world, seconds, inputFnOrObject)` steps the world and returns every event emitted.
