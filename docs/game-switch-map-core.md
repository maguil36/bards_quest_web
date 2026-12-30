# Switch map: core, AI, floors and the checker

Covers the map's data pipeline (ASCII floors to a world), the map orchestrator, guard AI, stairs and floor loading, the stair walkers, map audio, and the map checker. The design of the towers (the ASCII format, `buildMap()` output contract, progression) is in `docs/game-switch-map-towers.md`. This doc does not repeat it.

## How the pieces connect

1. `map/floors/base.js`, `west.js`, `east.js` hold the hand-authored ASCII floors.
2. `map/mapData.js` `buildMap()` reads every floor and produces one world: `tiles`, `rooms`, `chests`, `agents` (guards), `stairs`, `plates`, `levers`, `signs`, `holes`, `boulders`, and more. `SPAWNS` and `SPAWN_FACING` are built from the same data. `FLOORS` is the ordered list.
3. `gameWorld.js` `initializeMap()` calls `buildMap()` and converts tile units to pixels. It sets `mapWidth`, `mapHeight`, `mapTiles`, `rooms`, `stairs`, and so on on the game. `saveMapState()` and `restoreChestStates()` persist changes.
4. Each frame, `GameOrchestrator` calls `MapOrchestrator.update()`. That calls the player movement, follower updates (`mapPet.js`, `mapParty.js`), guard AI (`mapAI.js`), the stair walkers (`mapWalkers.js`) and the spire sentries (`mapSentries.js`, updated first).
5. `gameStairs.js` detects stairs (`checkStairs`), runs the fade transition, and warps to the partner stair. Followers come along through `carryPetThroughStair` and `carryPartyThroughStair`.

Floor order (`FLOOR_ORDER`): `base1` (1F), `base2` (2F), `west3`-`west5`, `east3`, `east4`, `skia`. `game.rooms` stores each floor's rectangle in tile units, and `getFloorAt(px, py)` finds the floor the player is on.

## Map checker

`map/checkMap.mjs` checks that the towers can be completed. It is the CLI entry point; the work is split across modules:

| Module | Role |
|--------|------|
| `checkMap.mjs` | CLI. `main({ fast })` builds the world, solves boulder rooms and hole floors, runs every check, and prints `OK:` or the problems. Exits non-zero on a problem. |
| `checkMapModel.mjs` | Shared model: `fail`/`failureCount`, grid helpers, `indexWorld()`, and the reachability model (walking, teleporting, abilities, pushing). Mechanics (stage 2): fixed bars are see-through and open with their lever; a rock is on while whole and Alexis smashes it; gaps: fragile (broken by a lever, a crossing before it counts), frame (raised by a lever), deep; gates: solid and shutter block sight and teleport lines while shut, a shutter is never walkable; a `closes` condition on a toggling lever counts as met while it is on (optimistic); seals: `only`, `byHand`, `auto`; plates: a boulder plate only by a pushed boulder, a `petOnly` plate once Chloe can send the pet (`pocketSendable`), a `latch` turns its lever on while held; `timed` plates count as held (their seconds are not modelled). Reach is the union over the rounds of the fixed point, so a tile reached once still counts after a bridge breaks or a gate shuts. Added for 2F: a rubble that Alexis reaches stops blocking sight (a teleport line); a verb done inside a dreamer room (`world.dreamerRooms`: smash, fill) counts only for its dreamer (`canVerb`), never lent; each rock a gate waits on is a smash choice, so `reachOn` searches the sets of smashed rocks (BFS, cap 512 states, each state keeps what it latched on the way) and the reach is the union; a petOnly plate is held when Chloe can send the pet (`pocketSendable`); the reach of one character set is memoised per index (`m.reachMemo`). A lever room (a puzzle area holding a fragile bridge or a frame) is not flooded from the outside: `checkMapRooms.mjs` searches it as states. |
| `checkMapRooms.mjs` | Lever rooms (puzzle areas holding a fragile bridge or a frame, e.g. Isabela's room on 2F): `leverRoomsOf` finds them, `searchLeverRoom` walks one as a state search (the levers on and ever on, the filled gaps, the component the player stands in; filling is greedy, since it only helps). A room holding anything else the search does not model is a problem. |
| `checkMapSolvers.mjs` | `analyseBoulderArea` (boulder rooms), `analyseHoleFloor` and `petWalk` (holes), `buildPuzzle`. |
| `checkMapSoftLock.mjs` | `analyseSoftLocks` and `checkSoftLocks`: every state Opal alone can reach on 1F and 2F, traps reported as INFO (not failures). Slow. |
| `checkMapProgress.mjs` | `checkProgression`: the spire stairs in their three stages (`map/mapSentries.js` `spireState`). Stage A (spires closed, reach option `{ spires: 'closed' }`): nothing on a spire floor is reachable, Opal alone reaches Austine, a fight (the stair walker routes or a base guard) and a sentry post (repeatable fights for fraymotif charge), every other character to talk to, and Opal and Isabela reach the lost pet. Stage B: a boss is in reach of Isabela, Chloe, Nicholas and Tyson (Alexis unlocks on a boss win). Stage C: Alexis alone reaches Opal. Prints one `INFO` line per stage. |
| `checkMapChecks.mjs` | The design checks: completability, requirements, quest items, Opal alone, pet, patrols, walker routes, signals, spawns, items, squads (`checkSquads`: known enemy types, at most 4 enemies per fight, `squadHp` range, only the pet wing guard has a squad on base1 and base2). |

Run from `public/games/switch`:

```bash
node map/checkMap.mjs          # full check, including the soft-lock search
node map/checkMap.mjs --fast   # skips the soft-lock search (prints "soft-lock search skipped")
node map/checkMap.mjs --traps  # full check, and lists every soft-lock trap (INFO lines) instead of one example
```

Memory cap: each puzzle area's soft-lock search stops at 250,000 configurations and prints `INFO: ... soft-lock search stopped at the cap (N configs): not exhaustive` (no traps are listed for that area; the full run finishes). Soft-lock model (`checkMapSoftLock.mjs`): a config keeps the boulders of the puzzle area by identity. Entry i is the tile of boulder i (its home is `startBoulders[i]`), or -1 once it has fallen into a hole. A push moves one entry, and a push into a hole sets -1 and fills the hole. Walking out of view of the room is a move too, from any piece that reaches the hall: each loose boulder (not on a plate, not in a hole) goes back home, unless a boulder that stays on a plate holds that home. It is emitted once per component that contains the hall, and only when it changes the config. A trap report lists the boulders still in the room and how many are in holes. Traps are player-caused soft locks, which are allowed by design (the player restarts), so they are INFO lines and never fail the run; only search errors (cap reached, missing stair) and unmodelled objects inside a puzzle area do.

2F rooms (the approximations the room analysis and the soft-lock search make): a seal and a rubble inside a boulder room or a soft-lock area are latched (already solved): the signals of this floor's seals are on for the whole analysis, and a seal and a rubble are open floor there. The reach model does the sealing and the smashing, so the room analysis is not the place to check them. A gate inside a boulder room is dynamic (`gateWanted` with the latched signals and the boulder plates a boulder holds), a gap is a wall for Opal, and a teleport line through a closed gate is blocked. The design checks never report a pet pocket's tiles or a shutter gate as cut off (the pet walks the pockets, and a shutter is never walkable). Not modelled in a lever room (`checkMapRooms.mjs`): the grist cost of a fill, the out-of-view reset of the area (the player is assumed to stay in view), and Opal's teleport landing in the room (she walks in and out only).
Run it after any edit to `floors/*.js` or `mapData.js`. The reach model (`reach(m, chars, party, opts)`) is the last spire stage: anyone, Opal alone included, takes the spire stairs; `{ spires: 'closed' }` refuses the base stairs up into the spires. Opal's teleport is modelled on base1 and base2 only, as in the game. The soft-lock search still treats the spire stairs as walls (a sentry stands there until state C, and after that they are only one more way out). Guard drops count as item sources: `ability_amulet` is Courtyard Droll's drop (`drops` on the guard), reachable only if the guard is `solo` and `onlyFor` includes someone who can reach his patrol (`dropReachable` in `checkMapChecks.mjs`). `REQUIRED_ITEMS` (`checkMapModel.mjs`) is `guidebook`, `queen_map` and `ability_amulet`; `checkMapMechanics.mjs` (133 checks) covers the model itself, including the amulet's source. Both `checkMapMechanics.mjs` and `checkMap.mjs --fast` must pass after an edit. The run prints `INFO` and `WARN` lines and then `OK: <floors> floors, <chests> chests, <guards> guards, <stair pairs> stair pairs` when it has no failures. `WARN` lines are design notes, not failures (at the time of writing: seals that open no gate, and one grist chest reachable by more than one route). The checker also validates `gristType` on chests (grist chests only; one of the 21 grist ids in `GRIST_IDS`, `map/mapGrist.js`). Its quest item list is `REQUIRED_ITEMS` in `checkMapModel.mjs`: `necessary_item, guidebook, queen_map, ability_amulet`, each in exactly one chest. The grist cap and the Build costs are not part of the checker. Seals are breakable by anyone beside them, and there is no miasma or growth in the model, so a `needs` list only names characters for rubble, gaps and boulders (and party plates). A failure prints a problem line and ends with `N problem(s)`, and the process exits non-zero. Soft-lock traps print as `INFO` lines (per area: the counts, plus one example, or all of them with `--traps`). The full run takes a few minutes because of the soft-lock search.

## Map plan (`docs/switch-map-plan/`)

The plan is a static page showing each floor with its planned changes.

| File | What it does |
|------|--------------|
| `index.html` | The generated plan page. Do not hand-edit; regenerate it. |
| `render.mjs` | Reads `floors/*.js` and `notes.mjs`, and writes `index.html`. Chests named in `PLACEHOLDERS` are marked as placeholders to be replaced with grist. |
| `notes.mjs` | Plan text: `INTRO`, `NOTES` per floor, and `PROPOSED` overlays (people, bosses, planned changes). Edit this to change the plan. |
| `overview.png`, `base1.png`, `base2.png`, `west3.png`, `west4.png`, `west5.png`, `east3.png`, `east4.png`, `skia.png` | Reference images of each floor. They are not referenced by `render.mjs` or `index.html`. |

To regenerate the page after editing `notes.mjs` or a floor file, run from the repo root:

```bash
node docs/switch-map-plan/render.mjs
```

This overwrites `docs/switch-map-plan/index.html` only. The map format and the tile legend are in `docs/game-switch-map-towers.md`.

## Map orchestrator (`map/MapOrchestrator.js`)

`MapOrchestrator` extends `BaseOrchestrator`. Its `update()` moves the player, updates the camera and animations, handles interactions (`checkForInteractions`), updates followers (`updatePetFollowing`), party and walkers, and refreshes the UI. It emits `combatTriggered`, `dialogueRequested` and `questCompleted` to `GameOrchestrator`. `pause()` and `resume()` are used when a battle or dialogue takes over.

## Guard AI (`map/mapAI.js`)

`MapAI` runs the Derse guards (`world.agents`). Each agent has a patrol route and a detection rule:

- `updateAgents()` moves each agent along its patrol (`updateAgentPatrol`, `_advancePatrol`).
- `checkAgentDetection(agent)` uses `canSee()`, which respects sight blockers. A guard that sees the player becomes alerted (the player is frozen) and, after one second, chases.
- `chaseStep(agent)` walks a chasing guard along a tile path from `_findChasePath` (a BFS over tiles that `checkCollision` allows, re-planned every `CHASE_REPATH_TICKS`). It keeps the guard on the tile grid and moves one axis at a time, so it does not clip wall corners. With no path it walks straight at the player.
- The encounter starts when the guard is within 1.5 tiles, or when the chase gives up (`_chaseGaveUp`: no progress for `CHASE_STUCK_TICKS`, or more than `CHASE_MAX_TICKS` in all). The player is frozen during a chase, so a stuck guard must never leave them waiting. `resetAgentsOn` releases the freeze when no guard is still alerted or chasing.
- `resetAgentsOn` and `_persistAgentState` keep defeated and chasing state in `GameState` (`defeatedAgents`, `alertedAgents`, `chasingAgents`).

Agents keyed by spawn point (`${spawnX}_${spawnY}`) are how defeat is remembered between visits.

## Stair walkers (`map/mapWalkers.js`)

Two Derse guards walk the length of 2F while Opal's quest is open. `MapWalkers` spawns them on `WALKER_FLOOR = 'base2'` along `WALKER_ROUTES`. They are normal guards with `transient: true`, so they are never saved. They exist only while the player is on 2F. A walker that leaves a route waits `WALKER_RESPAWN_MS` (15 s) before it can respawn. A closed gate turns them back toward the stair they came from (`turnAtClosedGate`). Their route rules are checked by `checkWalkerRoutes`.

## Floors, holes and boulders

Floor-level objects live in `world` and are drawn by the renderer (`game-switch-map-renderer.md`). Their behaviour is in the interactions doc: Opal pushes boulders (`tryPushBoulder`), fillable chasms are handled by `handleChasmInteraction`, and puzzle areas roll their loose boulders home when they are out of view (`map/mapPuzzleReset.js`). The checker solves each floor's boulder and hole puzzle so the towers stay completable.

## Map audio (`map/mapAudio.js`)

`AudioManager` (classic global) plays the map's background music and encounter music. Tracks are chosen per character (`playCharacterMusic`) and per encounter (`playEncounterMusic`, `getEncounterMusicConfig`). It fades out (`fadeOutAndStop`), handles mute and volume, and saves its settings under `switchAudioSettings`. Two sliders: the music (`setVolume`, every music track) and the sound effects (`setSfxVolume`, the victory jingle and the time-break static; `previewSfx` plays a short sound while the slider moves). Listeners of `onVolumeChange` get `(volume, muted, sfxVolume)`. The battle music is separate (`battle/BattleAudio.js`).

## Files

| File | What it does |
|------|--------------|
| `map/mapData.js` | Builds the towers world from the ASCII floors (`buildMap`), exports `TILE`, `MAP_VERSION` (8), `FLOOR_ORDER`, `FLOORS`, `SPAWNS`, `SPAWN_FACING`. Validates each floor's rows and mark counts. |
| `map/floors/base.js` | 1F (Dreamer's Ground) and 2F (Practice Concourse), 64x32 each (round 3). |
| `map/floors/west.js` | West Spire 3F-5F: Boulder Gallery, Collapsed Barracks, Withered Vault. |
| `map/floors/east.js` | East Spire 3F-5F (east3, east4, skia). |
| `map/MapOrchestrator.js` | Map-mode driver: player, camera, NPCs, agents, interactions, followers, walkers, events. |
| `map/mapAI.js` | Guard patrol, detection, chase, and persisted agent state. |
| `map/mapWalkers.js` | The two transient stair guards on 2F. |
| `map/mapSentries.js` | The spire states (`spireState`, `barredFromSpires`, `spireStairRefused`, `SPIRE_FLOORS`) and the two spire sentries on 2F: stair guards while the character you play is barred, SPACE to fight, respawn from off the map, `noteTalk` sets the Alexis-talked-to-Opal flag (see the towers doc, "Opal's limits"). |
| `map/mapOverlap.js` | The player's collision (`isBlocked`, `solidAt`, `someSolid`, mixed into `MapInteractions`) with the walk-out rule, and `separateAfterSwitch` (see `docs/game-switch-map-characters.md`). |
| `map/mapAudio.js` | `AudioManager`: map and encounter music, volume, mute, saved settings. |
| `map/checkMap.mjs` | Map checker CLI (`--fast`, `--traps`). |
| `map/checkMapModel.mjs` | Checker shared model and reachability. |
| `map/checkMapSolvers.mjs` | Boulder and hole solvers, `buildPuzzle`, `petWalk`. |
| `map/checkMapSoftLock.mjs` | Soft-lock search. |
| `map/checkMapChecks.mjs` | Design checks. |
| `map/checkMapProgress.mjs` | The three spire stages of progression. |
| `docs/switch-map-plan/render.mjs` | Regenerates the plan page. |
| `docs/switch-map-plan/notes.mjs` | Plan text and proposed overlays. |
| `docs/switch-map-plan/index.html` | Generated plan page. |
| `gameWorld.js` | `initializeMap`, map-state and chest persistence, floor lookup, signal latch and gate refresh. |
| `gameStairs.js` | Stair detection, floor transitions, warps, floor banner (the floor's name only; shown when the party moves to another floor, never on load). Party switches onto another floor set the same banner (`map/mapParty.js`). | `stairRefusedFor` asks `spireStairRefused` (`map/mapSentries.js`). |
