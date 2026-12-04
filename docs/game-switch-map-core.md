# Switch map: core, AI, floors and the checker

Covers the map's data pipeline (ASCII floors to a world), the map orchestrator, guard AI, stairs and floor loading, the stair walkers, map audio, and the map checker. The design of the towers (the ASCII format, `buildMap()` output contract, progression) is in `docs/game-switch-map-towers.md`. This doc does not repeat it.

## How the pieces connect

1. `map/floors/base.js`, `west.js`, `east.js` hold the hand-authored ASCII floors.
2. `map/mapData.js` `buildMap()` reads every floor and produces one world: `tiles`, `rooms`, `chests`, `agents` (guards), `stairs`, `plates`, `levers`, `targets`, `signs`, `holes`, `boulders`, and more. `SPAWNS` and `SPAWN_FACING` are built from the same data. `FLOORS` is the ordered list.
3. `gameWorld.js` `initializeMap()` calls `buildMap()` and converts tile units to pixels. It sets `mapWidth`, `mapHeight`, `mapTiles`, `rooms`, `stairs`, and so on on the game. `saveMapState()` and `restoreChestStates()` persist changes.
4. Each frame, `GameOrchestrator` calls `MapOrchestrator.update()`. That calls the player movement, follower updates (`mapPet.js`, `mapParty.js`), guard AI (`mapAI.js`), and the stair walkers (`mapWalkers.js`).
5. `gameStairs.js` detects stairs (`checkStairs`), runs the fade transition, and warps to the partner stair. Followers come along through `carryPetThroughStair` and `carryPartyThroughStair`.

Floor order (`FLOOR_ORDER`): `base1` (1F), `base2` (2F), `west3`-`west5`, `east3`, `east4`, `skia`. `game.rooms` stores each floor's rectangle in tile units, and `getFloorAt(px, py)` finds the floor the player is on.

## Map checker

`map/checkMap.mjs` checks that the towers can be completed. It is the CLI entry point; the work is split across modules:

| Module | Role |
|--------|------|
| `checkMap.mjs` | CLI. `main({ fast })` builds the world, solves boulder rooms and hole floors, runs every check, and prints `OK:` or the problems. Exits non-zero on a problem. |
| `checkMapModel.mjs` | Shared model: `fail`/`failureCount`, grid helpers, `indexWorld()`, and the reachability model (walking, teleporting, abilities, pushing). |
| `checkMapSolvers.mjs` | `analyseBoulderArea` (boulder rooms), `analyseHoleFloor` and `petWalk` (holes), `buildPuzzle`. |
| `checkMapSoftLock.mjs` | `analyseSoftLocks` and `checkSoftLocks`: every state Opal alone can reach on 1F and 2F. Slow. |
| `checkMapChecks.mjs` | The design checks: completability, requirements, quest items, Opal alone, pet, patrols, walker routes, signals, spawns, items. |

Run from `public/games/switch`:

```bash
node map/checkMap.mjs          # full check, including the soft-lock search
node map/checkMap.mjs --fast   # skips the soft-lock search (prints "soft-lock search skipped")
```

Run it after any edit to `floors/*.js` or `mapData.js`. The run prints `INFO` and `WARN` lines and then `OK: <floors> floors, <chests> chests, <guards> guards, <stair pairs> stair pairs` when it has no failures. `WARN` lines are design notes, not failures (at the time of writing: seals that open no gate, and one grist chest reachable by more than one route). A failure prints a problem line and ends with `N problem(s)`, and the process exits non-zero. The full run takes a few minutes because of the soft-lock search.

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

`MapOrchestrator` extends `BaseOrchestrator`. Its `update()` moves the player, updates the camera and animations, handles interactions (`checkForInteractions`, `tryInteract`, `tryInteractWithObjects`), updates followers (`updatePetFollowing`), party and walkers, and refreshes the UI. It emits `combatTriggered`, `dialogueRequested` and `questCompleted` to `GameOrchestrator`. `pause()` and `resume()` are used when a battle or dialogue takes over.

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

Floor-level objects live in `world` and are drawn by the renderer (`game-switch-map-renderer.md`). Their behaviour is in the interactions doc: Opal pushes boulders (`tryPushBoulder`), fillable chasms are handled by `handleChasmInteraction`, and `reset` obstacles restore stones. The checker solves each floor's boulder and hole puzzle so the towers stay completable.

## Map audio (`map/mapAudio.js`)

`AudioManager` (classic global) plays the map's background music and encounter music. Tracks are chosen per character (`playCharacterMusic`) and per encounter (`playEncounterMusic`, `getEncounterMusicConfig`). It fades out (`fadeOutAndStop`), handles mute and volume, and saves its settings under `switchAudioSettings`. The battle music is separate (`battle/BattleAudio.js`).

## Files

| File | What it does |
|------|--------------|
| `map/mapData.js` | Builds the towers world from the ASCII floors (`buildMap`), exports `TILE`, `MAP_VERSION` (6), `FLOOR_ORDER`, `FLOORS`, `SPAWNS`, `SPAWN_FACING`. Validates each floor's rows and mark counts. |
| `map/floors/base.js` | 1F (Dreamer's Ground) and 2F (Practice Concourse), 66x22 each. |
| `map/floors/west.js` | West Spire 3F-5F: Boulder Gallery, Collapsed Barracks, Withered Vault. |
| `map/floors/east.js` | East Spire 3F-5F (east3, east4, skia). |
| `map/MapOrchestrator.js` | Map-mode driver: player, camera, NPCs, agents, interactions, followers, walkers, events. |
| `map/mapAI.js` | Guard patrol, detection, chase, and persisted agent state. |
| `map/mapWalkers.js` | The two transient stair guards on 2F. |
| `map/mapAudio.js` | `AudioManager`: map and encounter music, volume, mute, saved settings. |
| `map/checkMap.mjs` | Map checker CLI (`--fast`). |
| `map/checkMapModel.mjs` | Checker shared model and reachability. |
| `map/checkMapSolvers.mjs` | Boulder and hole solvers, `buildPuzzle`, `petWalk`. |
| `map/checkMapSoftLock.mjs` | Soft-lock search. |
| `map/checkMapChecks.mjs` | Design checks. |
| `docs/switch-map-plan/render.mjs` | Regenerates the plan page. |
| `docs/switch-map-plan/notes.mjs` | Plan text and proposed overlays. |
| `docs/switch-map-plan/index.html` | Generated plan page. |
| `gameWorld.js` | `initializeMap`, map-state and chest persistence, floor lookup, signal latch and gate refresh. |
| `gameStairs.js` | Stair detection, floor transitions, warps, floor banner. |
