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
| base1 | Dreamer's Ground · 1F | 66 x 22 | Safe. All 8 characters wait here. No guards, chests or puzzles. |
| base2 | Practice Concourse · 2F | 66 x 22 | Intro. Teaches every mechanic with small optional rewards. Pet wing (NW). Strength vault (SW): Opal's boulder puzzle for a chest. |
| west3 | West Spire · 3F | 42 x 32 | Boulder Gallery. Boulder puzzle for a shield. HB boss (Alexis can reach it alone). |
| west4 | West Spire · 4F | 42 x 32 | Collapsed Barracks. Alexis and party puzzles, Tyson lever. |
| west5 | West Spire · 5F | 42 x 32 | Withered Vault. Chloe and Tyson. CD boss. |
| east3 | East Spire · 3F | 42 x 32 | Broken Span. Isabela and Nicholas. |
| east4 | East Spire · 4F | 42 x 32 | Cipher Archive. Nicholas, Austine, cross-tower gate. SS boss. |
| skia | East Spire · 5F | 42 x 32 | Skia Observatory. Austine with a party. DD boss. Victor's bonus. |

Floors 3 to 5 have only puzzles and enemies.

## Map verbs

| Who | Verb |
|-----|------|
| Opal (Space) | Walks into a boulder to push it. Clicks to teleport (1F and 2F only): same floor, clear line of sight, and an open 2x2 landing. No distance limit beyond the screen. |
| Alexis (Rage) | SPACE smashes rubble `R`. |
| Chloe (Life) | SPACE revives dead growth `V` (it clears). |
| Nicholas (Light) | SPACE shoots a target `T` when standing in the same row or column with a clear line (void and gaps don't block). Latches its signal. |
| Isabela (Blood) | SPACE fills a gap `o` (costs 10 grist). Clicks to make grist. |
| Austine (Mind) | SPACE opens a mind seal `K` (it clears and latches its signal). Solves puzzle chests instantly. |
| Tyson (Doom) | Walks through doom miasma `X`. Nobody else can. Holds 10 items. |
| Anyone | SPACE pulls a lever `L` (latches). Standing on a plate `P` holds it down. |

**Teleport.** Opal clicks a tile on screen (the click must be on the 640x480 canvas, so the reach is about 10 tiles across and 7 down from her). She lands with her 32x32 box centred on the click, and that box covers a 2x2 block of tiles (a click on the exact centre of a tile aligns the box to the grid and the 1px safety margin then checks a 3x3 block, so such a click is stricter than an off-centre one; the checker models the 2x2 case, which is the best Opal can do). Every tile of the block must be open: floor with nothing solid on it (no wall, boulder, sign, chest, lever, target, seal, rubble, growth, closed gate, unfilled gap or hole, or miasma). A 1-wide corridor or a nook can't be landed in. Line of sight is one Bresenham line from her tile to the clicked tile, checked the way `clearLine` checks it: walls, closed gates, rubble, growth, seals, levers, targets, chests, signs, lamps and boulders block it. Void `~`, gaps `o`, holes and miasma `X` do not block sight, but you can't land on them.

Opal teleports on 1F and 2F only (base1 and base2). Standing on a plate holds it down: while she stands on one, its gate is open, and she can teleport over that gate from that tile (walking off lets it shut).

### Signals and gates

Plates, levers, targets and seals each emit a named **signal**. Signal names are global, so a lever on one floor can open a gate on another. A gate `G` lists the signals it needs (`opens: ['a', 'b']`) and is open while all of them are on.

- Levers, targets and seals **latch**: once on, they stay on forever (saved).
- Plates are on only while something stands on them: the player, any other playable character, or a boulder.
- A gate never closes on someone standing in it.

### The party (multi-character play)

Switching by talking to a character (the story switch) still works as before. On top of that (`map/mapParty.js`, state on GameState as `party: { [id]: 'follow' | 'wait' }`, join order is TAB order):

- **F** beside a teammate you're allowed to switch to (`gameState.canJoinParty(id)`, never Victor): they join your party and follow you. Floating text "Alexis follows you". The prompt beside them reads "F: Bring Alexis along".
- **F** beside a party member toggles them between *follow* and *wait here*. Floating text "Alexis follows you" / "Alexis waits here". The prompt reads "F: Tell Alexis to wait" or "F: Tell Alexis to follow".
- **TAB** switches control to the next party member (join order, rotating), wherever they are. A member on another floor gets the stair fade first. The character you leave joins the party as *wait* and stays where they stand. With nobody in the party, TAB shows "No one is with you yet". TAB does not count as a story switch: no `characterSwitches`, no former-partner mapping, no Victor ending.
- Followers trail the player tile by tile (`map/mapFollow.js`, shared with the pet). They pass through each other, the player and each other's tiles, and never block anyone. Waiting members stand still (finishing a step they started) and hold plates down like anyone else. Guards only look for the player, so followers are never attacked.
- On stairs, a *follow* member on the same floor and within 4 tiles of the leader warps with them. Opal never warps up a tower stair, so she stays behind when the leader takes one. Teleports leave followers behind (they walk if a path exists).
- Only the player triggers encounters; a party member is never a guard target.
- **Story switch.** Talking to a character who becomes the player (`game.switchToCharacter`) removes that character from the party. The others stay in the party, and the character who was the player becomes an ordinary NPC (not a party member).

Typical plate puzzle: walk Opal onto the plate, TAB to Alexis, and walk Alexis through the open gate. Opal waits on the plate, so the gate stays open.

### Holes and the reset stone

- A **hole** `H` (`holes: [{ x, y, floor, filled }]`) is solid for walking and for guards, can't be a teleport landing, and does not block teleport sight. Opal pushes a boulder into it: the boulder is used up, the hole is filled (`filled: true`, saved) and becomes ordinary floor that boulders can roll over.
- The **reset stone** `Z` (an obstacle of `type: 'reset'`) is solid and never breaks. SPACE beside it (anyone) puts back the boulders whose `home` is inside its **resets rectangle** and re-opens the holes inside it. The rectangle is a floor-local inclusive `{ x0, y0, x1, y1 }` listed in the floor's `resets` list, one entry per `Z` in reading order (a `Z` with no entry fails `buildMap()`). Boulders and holes outside the rectangle are left alone. It is refused with "Something is standing in the way" while the player or any NPC (the pet included) stands on one of those starts or holes.
- A floor may have several stones that share one rectangle (the pet wing has two, the strength vault three). They are placed so that no pocket the boulders can seal, and no pocket Opal can teleport into, is without a stone she can still reach.
- **No soft locks.** `node map/checkMap.mjs` plays every state Opal alone can reach on 1F and 2F (her tile, boulders and holes of each resets area, latched levers and chests, plates held only while she stands on them) and fails if any of them cannot get back to the hall, by walking, teleporting, pushing or pressing a reachable stone. It reports the state, how she got there and why she cannot leave. The soft-lock search is the slow part of the check (about three minutes); `node map/checkMap.mjs --fast` skips it and says so. The checker is split into `checkMap.mjs` (CLI entry, re-exports the public functions), `checkMapModel.mjs` (constants, failure counter, world index, reachability), `checkMapSolvers.mjs` (boulder and hole solvers), `checkMapSoftLock.mjs` and `checkMapChecks.mjs`.
- Guards can't see across unfilled gaps, unfilled holes or miasma, so they can't spot you across a pit they can't cross.

### The lost pet

- The pet is an NPC (`id: 'pet'`) on base2, in a cell behind a gate. SPACE beside it frees it: it follows the player (`gameState.petFollowing`) and never asks anything.
- A following pet walks tile by tile (map/mapFollow.js, the same walker the party uses): a BFS over tiles it can cross, stepping in straight lines. It never crosses gaps, holes, miasma, boulders, closed gates, chests, signs, stairs or undefeated agents, and it waits in place when no path exists (other floors included). Characters don't block it, and it doesn't block them.
- On stairs it comes along when it is on the same floor as the stair you took and within 4 tiles. Opal's teleport never takes it.
- Talk to Chloe while it follows you and she takes it (`gameState.petGivenToChloe`, quest chloe_3 "Rescue the lost pet"). From then on it follows Chloe, or you when you play as her.

## ASCII format

Each floor is a full grid of rows, outer walls included, every row the same length.

```
.  floor              #  wall              ~  void (open sky, impassable)
=  carpet (floor)     *  lamp (solid wall with a violet flame)
o  gap      (Isabela) B  boulder (Opal)    R  rubble (Alexis)    V  dead growth (Chloe)
X  miasma   (Tyson)   K  mind seal (Austine)
T  target   (Nicholas)  L  lever   P  pressure plate   G  gate
C  chest    E  guard    S  sign
^  stairs up          v  stairs down
1-8  character spawns (base1 only): 1 opal 2 austine 3 alexis 4 tyson 5 chloe 6 isabela 7 nicholas 8 victor
p  lost pet spawn (exactly one, on base2)
H  hole (a boulder pushed in fills it)     Z  reset stone (SPACE: roll the boulders back)
```

Each marker type that needs data takes it from a list on the floor, **in reading order** (row by row, left to right):

```js
{
  id: 'west3', name: 'Boulder Gallery', label: 'West Spire · 3F',
  rows: [ '##########...', ... ],
  signs:   ['text', ...],                        // S
  chests:  [{ item, amount?, restrictedTo?, requiresPuzzle?, needs?, party? }],   // C
  guards:  [{ type, dir, range, patrol? }],      // E
  stairs:  [{ to: 'west4', needs?, party? }],    // ^ and v together, in reading order
  plates:  [{ signal, boulder? }],               // P
  levers:  [{ signal }],                         // L
  targets: [{ signal }],                         // T
  seals:   [{ signal }],                         // K
  gates:   [{ opens: ['signal', ...] }],         // G
}
```

- `guards[].type`: `derseGuard`, `derseAgent`, `derseArchagent`, or a boss `hb`, `ss`, `dd`, `cd`. `dir`: `up|down|left|right`. `range`: sight in tiles. `patrol`: waypoints as `[dx, dy]` offsets from the `E` tile, each leg a straight line over open floor. `mode`: `'pingpong'` (default) visits them in order then back again; `'loop'` goes from the last point back to the first. `checkMap.mjs` checks every leg, including the closing one of a loop.
- `needs` / `party` on chests and stairs are **design assertions** checked by `node map/checkMap.mjs`: every listed character must be truly required, and `party: true` means it must be impossible without a second body.
- `spawnPoints` (base1 only) gives where each dreamer starts: `{ austine: { x, y, facing }, ... }`. Use it instead of digits when the tile is carpet, since a digit there would hide the carpet. `facing` is `up|down|left|right`; idle NPCs and Opal start facing that way.
- `pads` (base1) lists Prospit transport pads as `{ x, y }` tile centres, e.g. `{ x: 60.5, y: 10.5 }` covers tiles (60-61, 10-11). They are decoration only: walkable, no interaction, drawn as a pulsing gold ring.
- `plates[].boulder: true` means a boulder on that floor is meant to be pushed onto it; the checker proves a push solution exists.
- A floor has at most one stair to any other floor, and stairs come in pairs (base1 `^` to base2 has a matching base2 `v` to base1).
- Floor data lives in `map/floors/base.js`, `map/floors/west.js`, `map/floors/east.js`, each exporting `export const FLOORS = [...]`.

## `buildMap()` output (the contract)

`map/mapData.js` exports `TILE = { FLOOR: 0, WALL: 1, VOID: 2 }`, `MAP_VERSION = 6`, `FLOOR_ORDER`, `SPAWNS` (pixel coords), `SPAWN_FACING` (`'up'|'down'|'left'|'right'` per character) and `buildMap()`.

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
  obstacles: [{ x, y, floor, type: 'rubble'|'growth'|'gate'|'target'|'lever'|'seal'|'reset',
                broken: false, signal?, opens? }],
  plates:    [{ x, y, floor, signal, boulder }],
  boulders:  [{ x, y, floor, home: { x, y } }],   // home = start tile (reset returns it there)
  holes:     [{ x, y, floor, filled: false }],
  chasms:    [{ x, y, floor, filled: false }],
  miasma:    [{ x, y, floor }],
  signs:     [{ x, y, floor, text }],
  decor:     [{ x, y, floor, type: 'carpet'|'lamp' }],
  pads:      [{ x, y, floor }],                                    // Prospit pads, tile units (centre)
  spawns:    { opal: {x, y, facing}, ..., victor: {x, y, facing}, pet: {x, y, facing} }     // tiles
}
```

`buildMap()` throws a clear error (floor id, row, marker) when a row has the wrong length, a marker list is too short or too long, or a stair has no partner.

## Opal's limits

- The stairs above the 2F concourse (any stair to or from west3, west4, west5, east3, east4, skia) refuse Opal. She stays on the stair tile and a floating text says "Opal can't climb the spires." (`stairRefusedFor` in `game.js`). base1 and base2 stairs work for her.
- Once her quest is complete (`gameState.hasFinishedQuest('opal')`) guards don't spot her while she's the current character (`checkAgentDetection` in `map/mapAI.js`).
- Opal's APPARATE (battle) ends the fight at once. She reappears on 1F at her spawn (9,10) and the guard goes back to its post (`apparateOut` in `battle/battleController.js`). Other characters' APPARATE only evades the next attack, as before.

## Progression (who unlocks when)

1. Start as Opal on base1. Talking to all six others unlocks Isabela.
2. base2 → west3: Opal and Isabela free the lost pet on base2 (Opal solves the pet wing, Isabela fills its door gap) and take it to Chloe (completing chloe_3 unlocks her). Alexis alone can reach HB on west3 (`checkMap.mjs` asserts it; Opal cannot climb the spires).
3. Nicholas unlocks from his mini-game.
4. Alexis smashes into the west3 stair, and with a party gets up through west4.
5. Isabela fills the east3 span and reaches east4. Nicholas gets the guidebook on east4.
6. Opal finishes her quests: Tyson unlocks. Tyson pulls the west4 miasma lever (opens the east4 stair gate), and with Chloe reaches the necessary item on west5. Delivering it unlocks Austine.
7. Austine opens the east4 seal next to the stair gate, climbs to the Skia Observatory and, with a party, gets the queen map.
8. Victor's bonus quest is to visit `skia`.

## Item placement

| Floor | Chest | needs | party |
|-------|-------|-------|-------|
| base2 | a few small grist chests behind rubble, growth, gaps, target and a two-plate gate | one character each; the two-plate one is party | |
| base2 | grist 30 at the end of the strength vault (SW), reached by Opal pushing boulders | | |
| base2 | grist 30 in the one-wide party closet at (54,2), opened from (54,3) | | party |
| west3 | shieldOfValor (boulder onto plate, `boulder: true`) | | |
| west3 | grist behind growth | chloe | |
| west4 | heroicSword | alexis | |
| west5 | necessary_item, restrictedTo tyson | alexis, chloe, tyson | |
| west5 | healingTool | chloe | |
| east3 | zillian_zillium, restrictedTo isabela | isabela, nicholas | |
| east4 | guidebook, restrictedTo nicholas | isabela, nicholas | |
| east4 | opalMap, austineMap (requiresPuzzle, restrictedTo opal + austine) | | |
| east4 | grist behind a seal | austine, isabela | |
| skia | queen_map, restrictedTo austine | austine, alexis, tyson, isabela | yes |
| skia | finalWeapon, restrictedTo isabela | austine, alexis, tyson, isabela | |

**Strength vault (base2, SW corner, rows 14-20, cols 0-22).** A boulder room with no holes and no plates. It is entered from the hall through the gap at (3,14). The reset stone `Z` at (4,15) rolls back only the boulders whose home is in the vault (its `resets` rectangle is `{ x0: 0, y0: 14, x1: 22, y1: 20 }`). The chest is at (14,17). A sign at (3,16) explains the stones. Opal alone solves it by pushing; nobody else can move a boulder. `checkMap.mjs` searches it (`analyseBoulderArea`, a port of the scratch solver): the chest must be unreachable with no pushes, and reachable after the search's shortest push sequence (15 pushes). The solved room is added to Opal's flood, so the chest counts as reachable for her.

**Party closet (base2, rows 2-4).** The closet at col 54 is one tile wide (cols 53 and 55 are walls), so no 2x2 landing exists beside the chest at (54,2). Opal can't teleport in, and the chest is opened from (54,3) facing up. The party plate `b2PartyPlate` (54,9) opens the gate (54,6) and the closet is only reachable with a second body.

**Pet wing (base2).** The lost pet is a character, not an item, so it has no chest. Its cell `p` (cols 20-21, rows 1-3) sits behind the gate `G` at (19,2), opened by a boulder on the plate `P` at (14,2). The way out runs past the guard `E` at (18,2), through the plate room, the two holes `H` at (10,3) and (11,3) (boulders fill them), the boulder room, and the door gap `o` at (5,5)-(5,6) (Isabela fills it). The reset stone `Z` at (2,5) puts the boulders and holes back (its `resets` rectangle is `{ x0: 0, y0: 1, x1: 22, y1: 6 }`). `checkMap.mjs` solves the boulder puzzle inside that rectangle with a search (`analyseHoleFloor`) and checks that the pet walks out only with Isabela and only once the holes are filled.

Stairs: base2 → west3 and base2 → east3 need nothing. west3 → west4 needs alexis. west4 → west5 needs alexis and a party. east3 → east4 needs isabela. east4 → skia needs austine, alexis, tyson and isabela (tyson via the west4 lever `westMiasmaLever`, which opens one of the gate's signals; austine via a seal next to the gate).

Bosses: `hb` on west3, `cd` on west5, `ss` on east4, `dd` on skia.

### Stair walkers (2F)

While Opal's quest is open (`questProgress.opal.completed` is not true), a Derse guard comes down each tower stair on base2 (`map/mapWalkers.js`). The west walker goes (0,10) to (1,10) to (1,9), east along row 9 to (64,9), then to the east stair (65,10). The east walker does the same in reverse along row 11. A closed gate (column 43, rows 9-11, opened by `b2EastLever`) turns a walker back toward its own stair, where it leaves. Walkers are `transient`: they are never saved as defeated, and their positions are not saved. They exist only while the player is on 2F. Beaten or gone walkers start a 15 s cooldown for their stair (counted while active). Walkers use `patrolMode: 'walk'`, which sets `walkDone` at either end. `MapWalkers` is updated from `MapOrchestrator.update`.

## Look and feel

Derse is a purple, gold-trimmed castle city in permanent night. Floors should feel like the inside of a tower:

- Symmetric architecture, long corridors with pillar rows, walls with 2-3 tile doorways, alcoves, balconies.
- Void `~` along an outer edge reads as an open balcony onto the night sky. Use it for broken bridges and observatory wells.
- Carpet `=` runners down main halls. Lamps `*` along walls and beside doors.
- Every area has a reason to exist: a puzzle, a guard, a reward or a view. No big empty fields.
- On 1F and 2F Opal can teleport across any gap, hole or void run if she can click a tile within about 10 tiles across and 7 down with a clear line and an open 2x2 landing on the far side. A locked reward or a gap run that guards something must have no such landing in reach (a wall or closed gate in the line is what stops her, not the gap's length). The checker models this (`teleportFrom` in `map/checkMapModel.mjs`).
