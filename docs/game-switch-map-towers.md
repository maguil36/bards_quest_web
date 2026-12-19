# Switch map: the Derse towers

Design and contract for the Switch game's map. Everything lives in `public/games/switch/`.

## The shape of the world

Eight floors. Each floor is a separate area; stairs warp between them with a short fade, like stairs in a classic top-down RPG.

```
           WEST SPIRE                       EAST SPIRE
   west5  Withered Vault (5F)       skia   Skia Observatory (5F)
   west4  Collapsed Barracks (4F)   east4  Cipher Archive (4F)
   west3  Boulder Gallery (3F)      east3  Broken Span (3F)
              \                               /
   base2  Practice Concourse (2F)  - west stair up ... east stair up -
   base1  Dreamer's Ground (1F)    - one grand stair up to 2F -
```

| id | Label | Size (cols x rows, outer walls included) | Purpose |
|----|-------|------|---------|
| base1 | Dreamer's Ground · 1F | 64 x 32 | The explanation floor. Safe, no guards. Every obstacle and ability is on display with a sign: rubble, a mind seal, gates and levers, Opal's barred alcove, plates and a gap. Two chests (one only Isabela opens), a boulder lesson in the hall. All 8 dreamers spawn here. |
| base2 | Practice Concourse · 2F | 64 x 32 | The practice floor: one room per lesson, small optional rewards. Drill hall (NW: a drill plate and a seal gate), pet wing (top: boulders, holes, the pet's cell), Opal's warp room (top right: levers and bars), Tyson's room (wardens), strength vault (SW: Opal's boulder puzzle), and the dreamer rooms along the bottom. |
| west3 | West Spire · 3F | 42 x 32 | Boulder Gallery. Boulder puzzle for a shield. HB boss (Alexis can reach it alone). |
| west4 | West Spire · 4F | 42 x 32 | Collapsed Barracks. Alexis and party puzzles, Tyson lever. |
| west5 | West Spire · 5F | 42 x 32 | Withered Vault. Hedge maze, vault lever, Tyson's grist chest (700). CD boss, who holds the Ability Amulet (a drop for Tyson). |
| east3 | East Spire · 3F | 42 x 32 | Broken Span. Isabela and Nicholas. |
| east4 | East Spire · 4F | 42 x 32 | Cipher Archive. Nicholas, Austine, cross-tower gate. SS boss. |
| skia | East Spire · 5F | 42 x 32 | Skia Observatory. Austine with a party. DD boss. Victor's bonus. |

Floors 3 to 5 have only puzzles and enemies.

**Grist is typed.** There are 21 types, the comic's list in `map/mapGrist.js` (`GRIST_TYPES`, ids `build, amber, amethyst, artifact, caulk, chalk, cobalt, diamond, garnet, gold, iodine, marble, mercury, quartz, ruby, rust, shale, sulfur, tar, uranium, zillium`). A grist chest sets `gristType` (default `build`) and an `amount`. The chests use 11 of them, in amounts of 400 to 1,600, except the Zillium chest, which holds exactly `ZILLION` (1,000,000,000, shown as "a zillion"). The cap is `GRIST_CAP`, also a zillion. Build grist fills gaps and pays for alchemy (see `game-switch-map-interactions.md`).

## Map verbs

| Who | Verb |
|-----|------|
| Opal (Space) | Walks into a boulder to push it. Clicks to teleport (1F and 2F only): same floor, clear line of sight, and an open 2x2 landing. No distance limit beyond the screen. |
| Alexis (Rage) | SPACE smashes rubble `R`. |
| Isabela (Blood) | SPACE fills a gap `o` (costs 10 Build grist). Clicks to make 100 Build grist. |
| Anyone | SPACE at a mind seal `K` starts a hard logic puzzle (Chaos Lock, `mixed`); winning clears the seal and latches its signal. |
| Austine (Mind) | With the Ability Amulet, SPACE reads a seal at once (no puzzle) and puzzle chests solve instantly. Without it he solves by hand. |
| Chloe, Tyson | No map verb: not every character has an obstacle of their own (no vines in Derse, no miasma). Tyson holds 10 items. |
| Anyone | SPACE pulls a lever `L` (latches). Standing on a plate `P` holds it down (the player, a boulder, or a character standing still; a following party member and the lost pet are no weight). |

A following party member on the current floor lends their verb to whoever is playing (Opal's push, Alexis's smash, Isabela's gap, Austine's amulet read). See "Party abilities" in `docs/game-switch-map-interactions.md`. Opal's teleport, Isabela's Alchemizer and chest restrictions are not lent.

**Teleport.** Opal clicks a tile on screen (the click must be on the 640x480 canvas, so the reach is about 10 tiles across and 7 down from her). She lands with her 32x32 box centred on the click, and that box covers a 2x2 block of tiles (a click on the exact centre of a tile aligns the box to the grid and the 1px safety margin then checks a 3x3 block, so such a click is stricter than an off-centre one; the checker models the 2x2 case, which is the best Opal can do). Every tile of the block must be open: floor with nothing solid on it (no wall, boulder, sign, chest, lever, seal, rubble, closed gate, unfilled gap or hole). A 1-wide corridor or a nook can't be landed in. Line of sight is one Bresenham line from her tile to the clicked tile, checked the way `clearLine(from, to, { throughBars: true })` checks it: walls, rubble, seals, levers, chests, signs, lamps and boulders block it. A closed gate does not: she sees through its bars, so she can teleport past one (or out of a gated room) when there is a landing on the other side. Void `~`, gaps `o` and holes do not block sight, but you can't land on them.

Opal teleports on 1F and 2F only (base1 and base2): on a spire floor a click shows "Can't teleport up here" (`TELEPORT_FLOORS` in `map/mapInteractions.js`). Before the spires opened to her this rule held by itself; now she can climb them (see "Opal's limits"), so the game enforces it and the checker's model stays right. Standing on a plate holds it down: while she stands on one, its gate is open, and she can teleport over that gate from that tile (walking off lets it shut).

### Signals and gates

Plates, levers, seals and rocks each emit a named **signal**. Signal names are global, so a lever on one floor can open a gate on another. A gate `G` is open by one rule (`map/mapObstacleRules.js`, `gateWanted`): every signal in `opens` is on and no signal in `closes` is on, or any signal in `alsoOpens` is on.

- Seals **latch**: once on, they stay on (saved).
- Levers **toggle**: SPACE flips them on and off (saved as a latched signal), unless `oneWay`, which only turns on.
- A plate is on while it is held, and for `timed` seconds after. A `latch` plate turns its lever on while held.
- A rock is on while it is whole (its signal goes off when it is smashed).
- A gate never closes on someone standing in it.

### The party (multi-character play)

Switching by talking to a character (the story switch) still works as before. On top of that (`map/mapParty.js`, state on GameState as `party: { [id]: 'follow' | 'wait' }`, join order is TAB order):

- The party is organised through the conversation menu, not a key. "Ask to join you" (next to Switch character) is greyed out until you have finished talking to that character; after that you can ask, and they join only once you could switch to them and they are on a team with you (Prospit: Isabela, Opal, Alexis, Tyson; Derse: Isabela, Austine, Chloe, Nicholas; Victor never). A following member offers only "Leave the team": they stay where they stand. A waiting member (left with TAB) also offers "Follow me". See `docs/game-switch-map-characters.md`, "The party".
- The party line (`map/mapLine.js`). The player leaves a trail of the tiles they walk off (`game.partyTrail`, most recent first, 12 long, recorded when a grid step starts in `tryStep`). Followers do not path to a tile next to the player. Each one walks to its place in the line: party members in `follow` mode on the player's floor, in join order, then the pet when it follows the player. They take trail tiles in order, skipping the player's tile, the tile the player steps into, tiles already taken and tiles another character (a waiting member, anyone not in the line) stands on. When the trail runs out, they take the nearest free tiles by a 4-way BFS from the last place (limited to the floor and about 40 tiles). A follower with no place (or an unreachable one) falls back to walking next to the player (`followStep` with `exactTile`, map/mapFollow.js). Followers still pass through characters, so the player is never blocked by a teammate. Walking back into the first follower swaps places with them, since their new place is the tile you just left. The trail is cleared by any move that is not a step: stairs (`warpToStair`), a party switch, Opal's teleport and a load. The line is computed once per frame in `MapOrchestrator.updatePetFollowing` and shared by the pet and the party. On stairs followers land on different tiles (`placeNearLanding` skips tiles already taken by this warp).
- **TAB** switches control to the next party member (join order, rotating), wherever they are. A member on another floor gets the stair fade first. The character you leave joins the party as *wait* and stays where they stand. With nobody in the party, TAB shows "No one is with you yet". TAB does not count as a story switch: no `characterSwitches`, no former-partner mapping, no Victor ending.
- Followers trail the player tile by tile (`map/mapFollow.js`, shared with the pet). They pass through each other, the player and each other's tiles, and never block anyone. Waiting members stand still (finishing a step they started) and hold plates and gates down. Followers do not: one walking off a plate behind you would shut its gate with you inside (`MapSignals.occupants()` in `map/mapSignals.js` skips `partyMode(id) === 'follow'`). A follower caught in a gate as it shuts can still walk out. Guards only look for the player, so followers are never attacked.
- On stairs, a *follow* member on the same floor and within 6 tiles of the leader warps with them, unless the stair refuses them (`stairRefusedFor`): Opal stays behind at a spire stair until Alexis has talked to her after her quest (see "Opal's limits"). Teleports leave followers behind (they walk if a path exists).
- Only the player triggers encounters; a party member is never a guard target.
- **Story switch.** Talking to a character who becomes the player (`game.switchToCharacter`) removes that character from the party. The others stay in the party, and the character who was the player becomes an ordinary NPC (not a party member).

Typical plate puzzle: walk Opal onto the plate, TAB to Alexis, and walk Alexis through the open gate. Opal waits on the plate, so the gate stays open.

### Holes and puzzle areas

- A **hole** `H` (`holes: [{ x, y, floor, filled }]`) is solid for walking and for guards, can't be a teleport landing, and does not block teleport sight. Opal pushes a boulder into it: the boulder is used up, the hole is filled (`filled: true`, saved) and becomes ordinary floor that boulders can roll over.
- A **puzzle area** is a floor-local inclusive rectangle `{ x0, y0, x1, y1 }` in the floor's `puzzleAreas` list: one boulder room. `buildMap()` checks that it is non-empty and inside the floor, and puts it in `world.puzzleAreas` as `{ floor, x0, y0, x1, y1 }` (world tiles). A boulder whose `home` is inside an area goes back home when the whole area is out of the camera's view (or the player is on another floor), unless it sits on a plate. Nothing is announced. Boulders in a hole stay gone and holes are never reopened. The rule is in `map/mapPuzzleReset.js` (see `game-switch-map-interactions.md`). A `Z` marker or a `resets` list is an error.
- The puzzle areas: base1 has the boulder lesson `(18,5)-(27,9)`. base2 has seven: the drill hall `(2,2)-(13,9)`, the pet wing `(16,2)-(25,9)`, Opal's warp room `(36,1)-(55,9)` (its levers reset while the door lever is off), the strength vault `(0,21)-(19,30)`, and the dreamer rooms of Isabela `(20,22)-(25,30)`, Chloe `(27,22)-(32,30)` and Alexis `(41,22)-(46,30)`.
- **Soft locks a player causes are allowed.** If a player traps themselves (boulders pushed into a dead end), they restart; the checker does not fail on it. `node map/checkMap.mjs` still plays every state Opal alone can reach on 1F and 2F (her tile, the boulders of each puzzle area with the holes they have filled, latched levers and chests, plates held only while she stands on them) and reports, as `INFO` lines, how many of those states are traps (cannot get back to the hall by walking, teleporting, pushing, or walking out of view of a room, which rolls its loose boulders home), with one example (the state, how she got there and why she cannot leave). `node map/checkMap.mjs --traps` lists every trap. Search errors (cap reached, missing stair) still fail. The soft-lock search is the slow part of the check (about three minutes); `node map/checkMap.mjs --fast` skips it and says so. The checker is split into `checkMap.mjs` (CLI entry, re-exports the public functions), `checkMapModel.mjs` (constants, failure counter, world index, reachability), `checkMapSolvers.mjs` (boulder and hole solvers), `checkMapSoftLock.mjs` and `checkMapChecks.mjs`.
- Guards can't see across unfilled gaps, unfilled holes, so they can't spot you across a pit they can't cross.

### The lost pet

- The pet is an NPC (`id: 'pet'`) on base2, in a cell behind a gate. SPACE beside it frees it: it follows the player (`gameState.petFollowing`) and never asks anything.
- A following pet walks tile by tile (map/mapFollow.js, the same walker the party uses; it walks to its place in the party line, map/mapLine.js): a BFS over tiles it can cross, stepping in straight lines. It never crosses gaps, holes, boulders, closed gates, chests, signs, stairs or undefeated agents, and it waits in place when no path exists (other floors included). Characters don't block it, and it doesn't block them.
- On stairs it comes along when it is on the same floor as the stair you took and within 6 tiles. Opal's teleport never takes it.
- Talk to Chloe while it follows you and she takes it (`gameState.petGivenToChloe`, quest chloe_3 "Rescue the lost pet"). From then on it follows Chloe, or you when you play as her.

## ASCII format

Each floor is a full grid of rows, outer walls included, every row the same length.

```
.  floor              #  wall              ~  void (open sky, impassable)
=  carpet (floor)     *  lamp (solid wall with a violet flame)
o  gap      (Isabela) B  boulder (Opal)    R  rubble (Alexis)    K  mind seal (a logic puzzle; anyone)
L  lever   P  pressure plate   G  gate
C  chest    E  guard    S  sign
^  stairs up          v  stairs down
1-8  character spawns (base1 only): 1 opal 2 austine 3 alexis 4 tyson 5 chloe 6 isabela 7 nicholas 8 victor
p  lost pet spawn (exactly one, on base2)
H  hole (a boulder pushed in fills it)
|  fixed bars: see-through, not walkable (removed for good by a lever's opensFixedBars)
r  rock on a plate (rubble; Alexis smashes it; its plate's signal is on while the rock is whole)
x  fragile gap (a bridge; the lever brokenBy breaks it for good, filled or not)
y  bridge frame (open sky until the lever raisedBy turns on, then an unfilled gap)
O  deep gap (like o, but filling it costs 100 Build grist)
f  pet flap (a wall for everyone; the pet goes through it)
D  entrance door (a solid wall drawn as a door; no list)
```

Markers added for the round-3 floors (the parser accepts them now; the stage 2 and 3 floors use them):

| Mark | Meaning | List (reading order) | Entry fields |
|------|---------|------|------|
| `\|` | fixed bars | none | none |
| `r` | rock on a plate | `rockPlates` | `{ signal }` (on while the rock is whole) |
| `x` | fragile gap | `fragileGaps` | `{ brokenBy }` (a lever's signal) |
| `y` | bridge frame | `frames` | `{ raisedBy }` (a lever's signal) |
| `O` | deep gap | none | none |
| `f` | pet flap | none | recorded in `world.flaps` for the pet |
| `D` | entrance door | `doors` (not read) | none |

The parser ignores plan-only keys (`planLabels`, `zones`, `windows`, `sentries`, `doors`, and any object key starting `plan` such as `planLabel`, `planColor`, `planNote`, `planNoLabel`). `buildMap()` throws on a count mismatch between markers and a list, as before.

Each marker type that needs data takes it from a list on the floor, **in reading order** (row by row, left to right):

```js
{
  id: 'west3', name: 'Boulder Gallery', label: 'West Spire · 3F',
  rows: [ '##########...', ... ],
  signs:   ['text', ...],                        // S
  chests:  [{ item, amount?, gristType?, restrictedTo?, requiresPuzzle?, needs?, party? }],   // C
  guards:  [{ type, dir, range, patrol?, squad?, squadHp? }],      // E
  stairs:  [{ to: 'west4', needs?, party? }],    // ^ and v together, in reading order
  plates:  [{ signal, boulder?, only?, petOnly?, timed?, latch? }],   // P
  levers:  [{ signal, oneWay?, opensFixedBars? }],   // L
  seals:   [{ signal, puzzleType?, only?, byHand?, auto? }],   // K (puzzleType default 'mixed')
  gates:   [{ opens: [...], closes?, alsoOpens?, solid?, shutter? }],   // G
  puzzleAreas: [{ x0, y0, x1, y1, resets?, solvedBy? }, ...],   // floor-local, inclusive
  dreamerRooms: [{ who, x0, y0, x1, y1 }, ...],   // floor-local: only `who`'s verbs work inside (played, or lent while following)
  rockPlates: [{ signal }],                      // r
  fragileGaps: [{ brokenBy }],                   // x
  frames: [{ raisedBy }],                        // y
}
```

Field tables (all optional unless marked):

| List | Field | Meaning |
|------|-------|---------|
| `levers` | `oneWay` | Only turns on: a second SPACE does nothing. Without it SPACE flips the lever on and off. |
| `levers` | `opensFixedBars` | `[x0, y0, x1, y1]` floor-local rectangle. When the lever turns on, every `\|` in it is removed for good. Stored as world tiles. |
| `gates` | `opens` (required, may be `[]`) | Signals that must all be on. |
| `gates` | `closes` | Signals that must all be off. |
| `gates` | `alsoOpens` | Any one of these on opens the gate outright. |
| `gates` | `solid` | Blocks sight (and teleport lines, and guard sight) while shut. |
| `gates` | `shutter` | A window: see-through while open, never walkable, a wall to sight while shut. `solid` and `shutter` together is an error. |
| `plates` | `boulder` | Only a boulder holds it. |
| `plates` | `only` | Only this character holds it (`'chloe'`). |
| `plates` | `petOnly` | Only Chloe's pet holds it (pet flaps, stage 2). |
| `plates` | `timed` | Seconds (above 0) its signal stays on after it is let go. A quarter of that speed while Victor is the character played. |
| `plates` | `latch` | A lever signal this plate turns on while it is held (the lever stays on when the plate is let go). |
| `seals` | `only` | Only this character may open it. |
| `seals` | `byHand`, `auto` | Signal names latched too when the seal is solved by hand, or auto-solved with the amulet. A seal with either one is always a puzzle, even for Austine with the amulet. |
| `guards` | `leaderHp` | HP fraction of the guard itself (0 to 1, default 1). Used by fights with squads (stage 2). |
| `puzzleAreas` | `resets` | What is put back when the area is out of view: `boulders` (default), `rocks`, `levers`, `gaps`, `pet`. |
| `puzzleAreas` | `solvedBy` | A signal name: while it is on, the area does not reset. |

- `guards[].type`: `derseGuard`, `derseAgent`, `derseArchagent`, or a boss `hb`, `ss`, `dd`, `cd`. `dir`: `up|down|left|right`. `range`: sight in tiles. `patrol`: waypoints as `[dx, dy]` offsets from the `E` tile, each leg a straight line over open floor. `mode`: `'pingpong'` (default) visits them in order then back again; `'loop'` goes from the last point back to the first. `checkMap.mjs` checks every leg, including the closing one of a loop.
- `needs` / `party` on chests and stairs are **design assertions** checked by `node map/checkMap.mjs`: every listed character must be truly required, and `party: true` means it must be impossible without a second body.
- `spawnPoints` (base1 only) gives where each dreamer starts: `{ austine: { x, y, facing }, ... }`. Use it instead of digits when the tile is carpet, since a digit there would hide the carpet. `facing` is `up|down|left|right`; idle NPCs and Opal start facing that way.
- `pads` (base1) lists Prospit transport pads as `{ x, y }` tile centres, e.g. `{ x: 60.5, y: 10.5 }` covers tiles (60-61, 10-11). They are decoration only: walkable, no interaction, drawn as a pulsing gold ring.
- `plates[].boulder: true` means a boulder on that floor is meant to be pushed onto it; the checker proves a push solution exists.
- A floor has at most one stair to any other floor, and stairs come in pairs (base1 `^` to base2 has a matching base2 `v` to base1).
- Floor data lives in `map/floors/base.js`, `map/floors/west.js`, `map/floors/east.js`, each exporting `export const FLOORS = [...]`.

## `buildMap()` output (the contract)

`map/mapData.js` exports `TILE = { FLOOR: 0, WALL: 1, VOID: 2 }`, `MAP_VERSION = 8`, `FLOOR_ORDER`, `SPAWNS` (pixel coords), `SPAWN_FACING` (`'up'|'down'|'left'|'right'` per character) and `buildMap()`.

Floors are placed left to right in `FLOOR_ORDER` (`base1, base2, west3, west4, west5, east3, east4, skia`), each in a slot 100 tiles wide, with origin `(8 + i * 100, 8)`. They are separated by void, so the camera (clamped to the current floor) never shows two floors.

`buildMap()` returns tile coordinates:

```
{
  cols, rows,                       // world size in tiles
  tiles,                            // rows x cols of TILE; ~ VOID, # * WALL, everything else FLOOR
  floors: [{ id, name, label, x, y, width, height }],
  rooms,                            // same array as floors (old code reads rooms)
  stairs:    [{ x, y, dir: 'up'|'down', floor, to, link, arrive: {x, y} }],
              // link = index in stairs of the paired stair; arrive = the first FLOOR tile beside
              // this stair (checking down, up, right, left) with nothing solid on it: where you
              // land when you come in through this stair.
  chests:    [{ x, y, floor, opened: false, item, ... }],
  agents:    [{ x, y, floor, type, direction, detectionRange, patrolPath: [[x, y], ...],
                patrolIndex: 0, patrolReverse: false, patrolMode: 'pingpong' | 'loop' | 'walk',
                speed: 1, animationFrame: 0, animationTimer: 0 }],
  obstacles: [{ x, y, floor, type: 'rubble'|'gate'|'lever'|'seal',
                broken: false, signal?, opens? }],
  plates:    [{ x, y, floor, signal, boulder }],
  boulders:  [{ x, y, floor, home: { x, y } }],   // home = start tile (a puzzle area returns it there)
  holes:     [{ x, y, floor, filled: false }],
  chasms:    [{ x, y, floor, filled: false }],
  signs:     [{ x, y, floor, text }],
  decor:     [{ x, y, floor, type: 'carpet'|'lamp' }],
  pads:      [{ x, y, floor }],                                    // Prospit pads, tile units (centre)
  spawns:    { opal: {x, y, facing}, ..., victor: {x, y, facing}, pet: {x, y, facing} }     // tiles
}
```

`buildMap()` throws a clear error (floor id, row, marker) when a row has the wrong length, a marker list is too short or too long, or a stair has no partner.

## Opal's limits

The spire stairs (any stair to or from west3, west4, west5, east3, east4, skia) open in three stages. `spireState(gameState)` in `map/mapSentries.js` decides which:

| State | When | Spire sentries on 2F | Stairs refused (`stairRefusedFor`) |
|-------|------|----------------------|------------------------------------|
| A `closed` | Opal's part is not done (`gameState.opalPartDone()` false: her steps 1 to 3, see `docs/game-switch-map-quests.md`) | for every character you play | everyone, on the base2 stairs up into the spires (a stair down from a spire still works, so someone already up there in an old save can come down) |
| B `opalBarred` | her part is done, and Alexis has not talked to her since | only while you play Opal | Opal, on every stair to or from a spire floor |
| C `open` | her part is done and Alexis, played, has talked to Opal since | none | none |

- In A nobody goes up: a sentry always stands on each spire stair of base2 (see "Spire sentries" below). Beaten sentries are replaced at once, whoever you play.
- In B Opal still can't go up, and as a follower she is left behind at a spire stair (`carryPartyThroughStair` asks `stairRefusedFor` with her id). Everyone else climbs.
- In C the sentries are gone even for Opal, and every Opal-only restriction on the spires is lifted: she takes the spire stairs as the player and as a follower, and can push the spire boulders (the west3 closet and shield plate, the skia plate). Her teleport still works only on 1F and 2F.
- **The flag.** `gameState.alexisMetOpalAfterQuest` (saved; an old save without it loads as `false`). It is set by `MapSentries.noteTalk`, called from `DialogueManager.selectMenuOption` (`dialogue/dialogueLogic.js`) when the player picks any option but "Stop talking to them" in the conversation menu, the current character is Alexis, the NPC is Opal and her part is done. "Switch character" counts too (the flag is set before the switch). The same call completes her quest's last step (`opal_5`, see "Opal's lock"). Talking before her part is done does nothing, and so does anyone else talking to her. The map shows "The spire guards stand down" when it is set.
- **Opal's lock.** Once her part is done and she has been left (`gameState.opalLeftAfterPart`, saved; set by `GameState.noteCharacterLeft` on a story switch in `switchToCharacter` and on TAB in `swapControlTo`, `map/mapParty.js`), Opal cannot be played until Alexis has talked to her: `canSwitchToCharacter('opal')` is false (`opalWaitsForAlexis`). That covers TAB, the party (she can't join, so she is never a follower) and the conversation menu. In that menu "Switch character" with Opal stays a normal option, but picking it as anyone but Alexis does not switch: Opal answers in the dialogue box ("Not right now. I need to talk to Alexis first. Have them come find me.", `startSwitchDialogue` in `dialogue/dialogueLogic.js`, shown like any other refusal line) and the conversation ends (Alexis's talk sets the flag first, so Alexis's switch works). Leaving her is quest step `opal_4`; Alexis's talk is `opal_5`. Opal is playable again from the moment of that talk. Opal being the current character when her part finishes is not locked: the lock starts when she is left. An old save where her part is done and someone else is playing, or Alexis has talked to her, is settled on load (`GameState.settleOpalLeft`, through the quest sync).
- **Opal stays reachable.** When the lock starts (she is left after her part: a story switch, TAB, or an old save settled on load), `ensureOpalReachable` in `map/mapOpalLock.js` checks that a walker can reach her. Walking is the follower rules (`blockedTiles` and `canStand` in `map/mapFollow.js`: boulders, unfilled gaps and holes, closed gates, chests, signs, stairs and undefeated agents block; no teleport). If she is on the player's floor, the search starts at the player's tile. If she is on another floor, it starts at the arrival tile of every stair on her floor, and reaching her from any of them counts. If she is reachable, she stays where she is. If not, she goes to her base1 spawn (`SPAWNS.opal`), or the nearest free tile there, and the floating text "Opal heads back to the Dreamer's Ground" shows by the player. It is called after `noteCharacterLeft` in `switchToCharacter` (`gameCharacters.js`) and in `swapControlTo` (`map/mapParty.js`), once the player stands on the new tile, and after the load's quest sync (`game.js` `init`). Tests: `opal-lock` suite (a pocket goes back to the spawn; the open hall keeps her).
- There is no message at a spire stair: the sentries keep the player off. `stairRefusedFor` in `gameStairs.js` stays as a silent backstop (the player would stand on the stair and nothing happens). base1 and base2 stairs work for everyone.
- Once her part is done (`gameState.opalPartDone()`) guards don't spot her while she's the current character (`checkAgentDetection` in `map/mapAI.js`). That holds on the spire floors too once she can go there.
- Opal's APPARATE (battle) ends the fight at once. She reappears on 1F at her spawn (9,10) and the guard goes back to its post (`apparateOut` in `battle/battleController.js`). Other characters' APPARATE only evades the next attack, as before.

## Progression (who unlocks when)

`node map/checkMap.mjs` checks these stages (`map/checkMapProgress.mjs`, see `docs/game-switch-map-core.md`).

1. Start as Opal on base1. Talking to all six others unlocks Isabela. Opal asking Tyson to switch is Tyson's step 2.
2. While Opal's quest is open (state A) the spire stairs are guarded for everyone, so all of this happens on 1F and 2F:
   - Opal's quest: talk to Austine (base1), win a fight, use all five of her fraymotifs. Fights on 2F: the stair walkers (they come down the spire stairs every 15 s while her quest is open, and walk to her), the base2 guards and the pet wing squad. A win counts for step 2 against anything but a sentry. Fraymotif charge comes from damage dealt in any fight (twice as fast for Opal, a god tier) and is kept between fights, and fraymotifs used in any fight count for step 3, so the sentries, which can be fought again and again, are a sure source of charge.
   - Opal and Isabela free the lost pet on base2 (Opal solves the pet wing, Isabela fills its door gap) and take it to Chloe (completing chloe_3 unlocks her).
   - Nicholas unlocks from his mini-game.
3. Opal finishes her part (state B): Tyson unlocks (`tyson_3`, a step check on `opal_3`), and everyone but Opal climbs. Then she is left (`opal_4`), and she cannot be played again until step 4. Alexis unlocks when anyone beats a boss (alexis_3), so someone unlocked without him must beat one first: HB on west3 is in reach of Isabela, Chloe, Nicholas and Tyson alone, and SS on east4 of Isabela (the checker asserts a boss is in reach of those four). The squads are tuned so each of them wins HB + Guard at least about half the time alone ("Squads" below).
4. Alexis, played, talks to Opal (state C): the sentries are gone, Opal climbs too, and her quest is complete (`opal_5`). Only now is `hasFinishedQuest('opal')` true, which Victor's "every quest" step needs.
5. Alexis smashes into the west3 stair, and with a party gets up through west4. (Alexis alone can reach HB on west3; `checkMap.mjs` asserts it.)
6. Isabela fills the east3 span and reaches east4. Nicholas gets the guidebook on east4.
7. Anyone can pull the west4 far lever `w4FarLever` (it opens one of the east4 stair gate's two signals). Tyson beats Courtyard Droll on west5 (he spots only Tyson; solo), takes the Ability Amulet from the drop, and gives it to Austine, which unlocks him.
8. Anyone breaks the east4 seal next to the stair gate (a logic puzzle; Austine with the amulet reads it at once), climbs to the Skia Observatory and, with a party, gets the queen map (restrictedTo Austine).
9. Victor's bonus quest is to visit `skia`.

Steps 5 to 9 used to be possible before Opal finished her quest; now they all wait for it (stage B). Nothing that unlocks a character needs the spires before then: Isabela, Chloe, Nicholas and Tyson unlock on 1F and 2F, Alexis needs a boss (stage B), Austine needs Tyson and Alexis, Victor needs every quest. The west3 diamond chest (`needs: ['opal']`) is only reachable in state C, the first time Opal can climb.

## Item placement

| Floor | Chest (x,y) | needs | party |
|-------|-------|-------|-------|
| base1 | (38,21) build 100 | | |
| base1 | (43,21) build 100, only Isabela | | |
| base2 | (7,2) amber 800, drill vault | | |
| base2 | (8,2) chalk 800, drill vault | | |
| base2 | (53,1) mercury 800, warp room corridor | opal | |
| base2 | (54,2) amethyst 600, warp room corridor | opal | |
| base2 | (54,3) garnet 600, warp room corridor | opal | |
| base2 | (54,4) cobalt 600, warp room corridor | opal | |
| base2 | (56,2) uranium 1,200, Tyson's room | tyson | |
| base2 | (61,2) tar 1,200, Tyson's room | tyson | |
| base2 | (6,22) rust 400, strength vault | opal | |
| base2 | (14,24) quartz 1,600, strength vault | opal | |
| base2 | (14,28) diamond 1,600, strength vault | opal | |
| base2 | (2,28) sulfur 800, strength vault | opal | |
| base2 | (2,29) shale 800, strength vault | opal | |
| base2 | (2,30) garnet 800, strength vault | opal | |
| base2 | (20,29) ruby 800, Isabela's room | isabela | |
| base2 | (25,29) iodine 800, Isabela's room | isabela | |
| base2 | (46,24) caulk 400, Alexis's room | alexis | |
| base2 | (48,25) iodine 600, Austine's room | austine | |
| base2 | (53,25) iodine 600, Austine's room | austine | |
| base2 | (48,28) chalk 1,000, Austine's room | austine | |
| base2 | (53,28) chalk 1,000, Austine's room | austine | |
| base2 | (30,30) ruby 1,200, Chloe's room | chloe | |
| base2 | (39,30) gold 1,600, Nicholas's room | nicholas | |
| base2 | (44,30) marble 1,600, Alexis's room | alexis | |
| base2 | (50,30) mercury 1,600, Austine's room | austine | |
| base2 | (56,30) amethyst 1,200, Victor's room | victor | |

The quest items are `guidebook`, `queen_map` and `ability_amulet`. Each is in exactly one place: a chest, or a guard's `drops` (the amulet is Courtyard Droll's). Every other chest is grist (`checkMapModel.mjs` `REQUIRED_ITEMS`). The Zillium is grist (its chest holds a zillion). Isabela's axes are made in the Alchemiter from punched cards and grist. Her three found items (the Zillium Santa Statue, the Zillium Sanding Block and The Ace of Zillyhoo) are floor items, not chests (see below).

### Floor items

Floor items are captchalogue cards lying on open floor (`map/mapFloorItems.js`, `docs/game-switch-map-sylladex.md`). Each floor's `items` list places them: `{ x, y, item, restrictedTo? }` in floor-local tile coords. `mapData.js` turns each into a world entry in `world.floorItems` (`{ id: 'place:<floor>:<x>:<y>', floor, x, y, item, restrictedTo? }`, world tile coords). They never block movement. `checkFloorItems` (in `map/checkMapChecks.mjs`, run by `checkMap.mjs`) checks each one: a known id, on floor, not on a boulder's home or inside a puzzle area, one per tile, and reachable by everyone. The three Isabela items must each appear once, restricted to her, and be reachable by her.

| Floor | Item | x,y (floor-local) | restrictedTo |
|-------|------|-------|--------------|
| base2 | coldPizza | 8,12 | |
| base2 | rubberDuck | 50,13 | |
| east3 | yoyo | 27,14 | |
| east4 | zilliumSantaStatue | 20,16 | isabela |
| skia | lostMitten | 5,12 | |
| skia | aceOfZillyhoo | 19,2 | isabela |
| west3 | glowStick | 4,3 | |
| west3 | zilliumSandingBlock | 17,20 | isabela |
| west4 | bottleCap | 12,21 | |

**Strength vault (base2, SW, cols 0-19, rows 21-30).** Opal's boulder puzzle, with holes: `checkMap.mjs` solves the holes inside the area with `analyseHoleFloor`. Six chests: rust 400 at (6,22) (the warm-up), quartz 1,600 at (14,24), diamond 1,600 at (14,28), and sulfur, shale and garnet 800 at (2,28), (2,29) and (2,30).

**Dreamer rooms (base2).** Each one answers only to its dreamer (`dreamerRooms`): inside, a following dreamer's borrowed verbs do nothing, and its chests carry `needs: [who]`. Tyson (56-61, 2-9: wardens), Isabela (20-25, 22-30: bridges), Chloe (27-32, 22-30: pet pockets), Nicholas (34-39, 22-30: four fights), Alexis (41-46, 22-30: rocks), Austine (48-53, 22-30: seals) and Victor (55-60, 22-30: a timed plate at (55,22)). Victor's door is the timed plate at (44,20) in the hall (1.2 s; see the plan notes).

**Pet wing (base2).** The lost pet `p` sits in its cell at (25,2), behind the gate at (24,2), opened by a boulder on the plate at (17,7). The way out runs past the agent at (23,2) (an agent and two guards at 40% HP), over the holes at (22,2), (16,3) and (16,6), and out through the gaps at (20,10) and (21,10) (Isabela fills them). The pet wing is the puzzle area `(16,2)-(25,9)`: its loose boulders roll back home when it is out of view.

## Squads (party battles)

A guard may list `squad: [type, ...]`: extra enemies that fight beside it (the map still shows only the guard; total enemies at most 4, known types: `derseGuard`, `derseAgent`, `derseArchagent`, `hb`, `ss`, `dd`, `cd`). `squadHp` (optional, 0.1 to 1.5) multiplies the HP of every enemy of that fight on top of the fight-size scale (`SQUAD_HP_SCALE` in `battle/battleSquad.js`: 2 enemies 0.6, 3 enemies 0.3, 4 enemies 0.25; a lone guard keeps its base HP). The checker (`checkSquads`) validates both, and that floors base1 and base2 stay 1 vs 1 except the pet wing guard (base2 (18,2), the first `E` on base2): a `derseAgent` with squad `derseGuard, derseGuard`.

| Floor | Guard (reading order) | Fight |
|-------|----------------------|-------|
| base2 | pet wing agent | Agent + 2 Guards (squadHp 0.4: solo Isabela with the plain axe ~96%, Opal 100%) |
| west3 | hb / agent / agent | hb + Guard (0.6) / Agent + Guard / Agent + Guard |
| west4 | agent / archagent / agent | Agent + Guard + Agent / Archagent + Agent / Agent + Guard |
| west5 | cd | cd + Agent |
| east3 | guard / agent | Guard + Guard / Agent + Guard |
| east4 | archagent / ss / archagent | Archagent + Guard (0.7) / ss + Guard (0.5) / Archagent + 2 Guards (0.7) |
| skia | dd / archagent / archagent | dd + Agent + Guard / Archagent + Agent / Archagent + 2 Guards |

The party is optional, so each squad is tuned (with the headless sim `tools/switch-test/lib/squadSim.mjs`, 400 fights per cell, a plain "strongest damage option" player, Isabela with a chain axe) so that the characters who can reach it alone win at least about half the time, and a team of four wins nearly always. `node tools/switch-test/lib/squadSim.mjs [trials]` prints the table (`*` marks a character who reaches the guard alone). Solo rates of the reaching characters: pet wing Opal 87%, Isabela 91%; west3 hb + Guard Alexis 100, Tyson 97, Nicholas 57, Austine 97, Chloe 91, Isabela 76; west3 agents 60 to 100; west4 Alexis 99 to 100; east3 60 to 100; east4 Isabela 54 (Archagent + Guard), 75 (ss + Guard), 64 (Archagent + 2 Guards). Teams of four (Prospit or Derse): 100% everywhere.

Stairs: base2 → west3 and base2 → east3 need nothing. west3 → west4 needs alexis. west4 → west5 needs alexis and a party. east3 → east4 needs isabela. east4 → skia needs alexis and isabela. The gate before it waits for the west4 lever `w4FarLever` and the east4 seal `e4StairSeal`; anyone can pull the lever and solve the seal, so neither adds a `needs` entry.

Bosses: `hb` on west3, `cd` on west5, `ss` on east4, `dd` on skia.

### Stair walkers (2F)

While Opal's part is not done (`gameState.opalPartDone()` is false), a Derse guard comes down each tower stair on base2 (`map/mapWalkers.js`). The west walker goes from the west stair (0,15) along row 14 to the east stair (63,15). The east walker does the same in reverse. A closed gate turns a walker back toward its own stair, where it leaves. Walkers are `transient`: they are never saved as defeated, and their positions are not saved. They exist only while the player is on 2F. Beaten or gone walkers start a 15 s cooldown for their stair (counted while active). Walkers use `patrolMode: 'walk'`, which sets `walkDone` at either end. `MapWalkers` is updated from `MapOrchestrator.update`. `stairIsClear` ignores the spire sentries that stand on the same stairs, and walkers and sentries never block each other (`sentryAndWalker` in `map/mapSentries.js`, used by `checkCollision`).

### Spire sentries (2F)

While the player is on base2 and the character you play is barred from the spires (`barredFromSpires`: everyone in state A, Opal in state B; see "Opal's limits"), `MapSentries` (`map/mapSentries.js`, built in `game.js`, updated first in `MapOrchestrator.update`) keeps one guard on each spire stair: floor-local (0,15) facing east and (63,15) facing west. In state C there are none.

- A sentry is a `derseGuard` agent with `transient: true`, `sentry: true`. `mapAI.updateAgents` skips it: it never patrols, spots, alerts, freezes the player or chases. It is solid (`isBlocked` and `checkCollision` treat it like any guard), so the player can't step on its stair, from any side or diagonal. The renderer draws no vision cone for it.
- SPACE while close to it and facing it (a diagonal one counts when the player faces toward it) starts the normal encounter: `handleSentryInteraction` in `map/mapInteractions.js` calls `startEncounterDialogue`, then the usual battle with followers joining. The prompt reads "SPACE: Fight".
- When one is beaten, `MapSentries.update` removes it and spawns a replacement at floor-local (-1,15) or (64,15) (void tiles beside the floor). It walks in at `SENTRY_SPEED` 3 (the player walks at 2) and stands on the stair. While it is walking in, `reservedStairs()` makes the stair tile blocked for the player (`isBlocked`), so nobody can get there first. Leaving the floor, or a switch or state change that stops the barring, removes sentries; they are reposted on return.
- No farming: a sentry fight pays no XP, no grist, no `enemiesDefeatedBy` and no `agentsDefeated` (`game.battleVsSentry`, set in `switchToBattleMode`, read in `onCombatEnded`, `endCombat` and the victory panel), so a sentry win does not count for Opal's "win a battle" step. Fraymotif charge gained in the fight is kept, and fraymotifs Opal uses in it count for her quest. A defeat goes through the normal defeat flow.
- Never saved: no `defeatedAgents`, no alert state, and no `pendingCombat` for a sentry fight, so a reload mid-fight does not resume it (the sentry is just reposted).

## Look and feel

Derse is a purple, gold-trimmed castle city in permanent night. Floors should feel like the inside of a tower:

- Symmetric architecture, long corridors with pillar rows, walls with 2-3 tile doorways, alcoves, balconies.
- Void `~` along an outer edge reads as an open balcony onto the night sky. Use it for broken bridges and observatory wells.
- Carpet `=` runners down main halls. Lamps `*` along walls and beside doors.
- Every area has a reason to exist: a puzzle, a guard, a reward or a view. No big empty fields.
- On 1F and 2F Opal can teleport across any gap, hole or void run if she can click a tile within about 10 tiles across and 7 down with a clear line and an open 2x2 landing on the far side. A locked reward or a gap run that guards something must have no such landing in reach (a wall or another sight blocker in the line is what stops her, not the gap's length; a closed gate does not stop her sight). The checker models this (`teleportFrom` in `map/checkMapModel.mjs`).
