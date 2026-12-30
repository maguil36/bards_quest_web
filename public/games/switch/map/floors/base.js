// Derse tower floors 1F and 2F (64 x 32 each). Layout reference: docs/game-switch-map-towers.md.
// Ported from docs/switch-map-plan/round3Floors.mjs (ROUND3_FLOORS.base1 and base2).
export const FLOORS = [
  // Dreamer's Ground (1F): the explanation floor. Every obstacle and ability is on display here, each with a sign beside it.
  // 2F is where you use them. One large hall with eight alcoves, the grand stair at the back and the entrance doors at the front (D). Safe: no guards.
  {
    id: 'base1',
    name: "Dreamer's Ground",
    label: 'Main building · 1F',
    // Back-wall alcoves: rubble (6,4), mind seal (18,4), gate and lever (44,4), Opal's barred alcove (56,4).
    // Front-wall alcoves: hold plate (6,27), lever plate (18,27), Chloe's plate (44,27), gap and island (56,27).
    // The boulder lesson (23,7) and its hole (20,7) sit in the hall's north part. Chests and a Prospit pad are in the middle and east.
    rows: [
      '###############################^################################',
      '#####....####################..==..####################...L#####',
      '#####....########....########..==..########....########....#####',
      '#####....########....########..==..########....########....#####',
      '######R###########K##########..==..#########G###########G#######',
      '#.......S...........S.....................S...L.......S........#',
      '#....................S........S................................#',
      '#...................H..B.......................................#',
      '#..............................................................#',
      '#.....*.......*.......*.......*.......*.......*.......*........#',
      '#..............................................................#',
      '#..............................................................#',
      '#........S..........S.......................S...........S......#',
      '#..............................................................#',
      '#..............................................................#',
      '#==============================================================#',
      '#==============================================================#',
      '#..............................................................#',
      '#..............................................................#',
      '#..............................................................#',
      '#........S....................S.........................S......#',
      '#...................................S.C....C...................#',
      '#.....*.......*.......*.......*.......*.......*.......*........#',
      '#..............................................................#',
      '#..............................................................#',
      '#....S..P........S..P......................S..P................#',
      '#....................L.........................L.......S.......#',
      '######G###########G##########..==..#########G###########oo######',
      '#####....########....########..==..########....########....#####',
      '#####....########....########..==..########....########....#####',
      '#############################..==..#############################',
      '###############################DD###############################',
    ],
    // The grand stair up to 2F (31,0).
    stairs: [
      { to: 'base2' },
    ],
    // Levers, in reading order: Opal's barred alcove (58,1), the gate and lever alcove (46,5), the lever plate's lever (21,26) and Chloe's lever (47,26).
    levers: [
      // Opal's barred alcove: the lever inside is at (58,1).
      { signal: 't1OpalLever' },
      { signal: 't1Lever' },
      { signal: 't1PlateLever' },
      { signal: 't1ChloeLever' },
    ],
    // The mind seal (18,4): anyone solves it by hand; Austine with the Ability Amulet reads it at once.
    seals: [
      { signal: 't1Seal' },
    ],
    // Gates, in reading order (the same order as the alcoves above).
    gates: [
      // Gate and lever alcove (44,4): pull the lever at (46,5) inside to open it.
      { opens: ['t1Lever'] },
      // Opal's barred alcove (56,4): shut to everyone else. Opal warps through the bars, then pulls the lever at (58,1).
      { opens: ['t1OpalLever'] },
      // Hold plate alcove (6,27): open only while someone stands on the plate.
      { opens: ['t1HoldPlate'] },
      // Lever plate alcove (18,27): the plate turns its lever (21,26) on, and the gate stays open.
      { opens: ['t1PlateLever'] },
      // Chloe's alcove (44,27): her big plate turns her lever (47,26) on, and the gate stays open.
      { opens: ['t1ChloeLever'] },
    ],
    signs: [
      'Rubble blocks the way. Alexis smashes it with {interact}. If Alexis is following you, she smashes it for you.',
      'A mind seal. Press {interact} to solve it as a logic puzzle. Austine wearing the Ability Amulet reads it at once.',
      'A gate. Something nearby opens it. Pull a lever with {interact}. Pull it again to put it back.',
      'Barred, and nothing outside opens it. Opal can warp: click a spot she can see and she appears there, even through bars. Then pull the lever inside.',
      'Opal walks into a boulder to push it. Push one into a hole to fill it. Walk away and loose boulders roll back where they started.',
      'The concourse above. The two spires rise from its far ends.',
      '{move} move. Hold {run} to run. {interact} talks and acts. {quests} opens the quest log, {stats} your stats. Your cards are in {stats}, Sylladex: click a modus card there to learn how it works.',
      'A teammate following you lends their ability: Opal pushes, Alexis smashes, Isabela fills, Austine reads seals.',
      'Guards see straight ahead. Step into their sight to fight, or slip past. None come down here.',
      'Nothing climbs down this far. This floor is safe.',
      'Talk to every dreamer here. Each one who wakes has something to say.',
      'Places you have not seen yet look a little darker.',
      'Talk to a teammate you have swapped to before and ask them to join you. {party} swaps who you control.',
      'Chests hold grist and items. Press {interact} to open one. Some only open for one dreamer.',
      'A hold plate. The gate is open only while someone stands on it. Ask a teammate to Wait here on it, then walk in.',
      'A lever plate. Step on it once and it flips its lever, which keeps the gate open. Pull the lever with {interact} to shut it again.',
      "Chloe's plate, the big one. Only Chloe can hold it, with her pet beside her.",
      'A gap. Isabela fills it with {interact} (10 Build grist). Opal can warp straight across: click the island.',
    ],
    // Two chests in the hall: one anyone opens (38,21), one only Isabela opens (43,21).
    chests: [
      { item: 'grist', gristType: 'build', amount: 100 },
      // Only Isabela opens this one.
      { item: 'grist', gristType: 'build', amount: 100, restrictedTo: ['isabela'], needs: ['isabela'] },
    ],
    // Plates, in reading order: the hold plate (8,25), the lever plate (20,25) and Chloe's big plate (46,25).
    plates: [
      // Hold plate: open only while held.
      { signal: 't1HoldPlate', hold: true },
      // Lever plate: one step turns its lever on for good (pull the lever to shut it again).
      { signal: 't1LeverPlate', latch: 't1PlateLever' },
      // Chloe's plate: only Chloe holds it, and it turns her lever on for good.
      { signal: 't1ChloePlate', only: 'chloe', latch: 't1ChloeLever' },
    ],
    // Where the dreamers stand when a new game starts (the old 1F plan's opening scene): Austine at the west end of the carpet giving
    // his speech; Opal and Tyson shoulder to shoulder in front of him; Victor a step further out; Chloe and Isabela on the north side;
    // Nicholas off by the upper-left alcove; Alexis across on the south side. All face Austine. Opal is the player.
    spawnPoints: {
      austine: { x: 5, y: 15, facing: 'right' },
      opal: { x: 9, y: 15, facing: 'left' },
      tyson: { x: 9, y: 16, facing: 'left' },
      victor: { x: 12, y: 13, facing: 'left' },
      chloe: { x: 10, y: 11, facing: 'left' },
      isabela: { x: 7, y: 11, facing: 'down' },
      nicholas: { x: 5, y: 6, facing: 'down' },
      alexis: { x: 13, y: 18, facing: 'left' },
    },
    // Prospit transport pad at the east end (decoration).
    pads: [
      { x: 6.5, y: 2.5 },
    ],
    // The boulder lesson's room: when it is out of view, loose boulders roll back where they started (the old rune stone is gone).
    puzzleAreas: [
      { x0: 18, y0: 5, x1: 27, y1: 9 },
    ],
  },
  // Practice Concourse (2F): the practice floor. Every lesson from 1F is used here, one room at a time, each with a small optional reward.
  // The main hall runs across the middle (carpet down row 15). Puzzle rooms open off it: the drill hall (top left, a plate and a seal), the pet wing (top, middle),
  // Opal's warp room (top right, locked until solved), Tyson's room (far top right), the strength vault (bottom left) and the dreamer rooms along the bottom.
  // The spires: the west stair (0,15) and the east stair (63,15). The grand stair down to 1F is at (31,0).
  {
    id: 'base2',
    name: 'Practice Concourse',
    label: 'Main building · 2F',
    rows: [
      '###############################v################################',
      '############################...==...##L###L###L###L##C##########',
      '###...#CC#....##..B...HEGp##...==...G...|...|...|...#.C#C....C##',
      '###...#..#..B.##H###########.S.==...#.G.|.G.|.G.|.G.G.C##.###.##',
      '##....#G##....##.#####..####...==...#...|...|...|...#.C#E.....##',
      '##............##.##..BB...##...==...#|||||||||||||||#.######.###',
      '##..........P.##H##...B..###...==...#|L|||L|||L|||L|#.##.....E##',
      '##.E..........##.P.......###...==...#...|...|...|...#..###.#####',
      '##...........###........####...==...#.G.|.G.|.G.|.G.G.L#E.....##',
      '##.....E....oK##..S.......##...==...#...|...|...|...#..#......##',
      '#######..###########oo######...==...##########G###########G#####',
      '#....E......E.............E....==....E......P.............P.L..#',
      '#.....*.......*.......*.......*==.....*.......*.......*...P....#',
      '#.....E........................==E.............................#',
      '#.........E....................==...E..........................#',
      '^=====E========================================================^',
      '#=========================================================E====#',
      '#..............................................................#',
      '#....E..............E..........................................#',
      '#.....*.......*...............*.......*.......*.......*........#',
      '#...................P.o....LP..P........E...P.......E..........#',
      '##*.*#######*#########o######G######G######R######K######G######',
      '##B.B.C...#.#.....##yy.~~~#......#......#r....r#......#P.....###',
      '##.B.B..B.B.###B#.##y~x~~~##G##f#######E##Gr#G####K#########.###',
      '##..B.##.B.B.BC...##y~x~~~#...#.##......##.##.C#EG.G.E#......###',
      '##BBB#..B..B..##..##y~..G.#...f.##E#######.##.##C#.#.C#.########',
      '##.......#.#.B...###y~~L~x#G#f#P##......#r.##.####K####......###',
      '#####H########B...##y~~~~x#.fP#.#######E##.##.##EG.G.E######.###',
      '##C..B#..#####C##.##.yyy..#..##.##......##.##.r#C#.#.C#......###',
      '##C...#HHHHH......##C~~~LC#...f.##E#######.G.#####K####G########',
      '##C....H######..####~~~~~~###GC###.....C####C#####C####.C#######',
      '################################################################',
    ],
    // The grand stair down to 1F (31,0), the west spire stair (0,15) and the east spire stair (63,15). The spire stairs are the sentries' posts (map/mapSentries.js).
    stairs: [
      { to: 'base1' },
      { to: 'west3' },
      { to: 'east3' },
    ],
    // Levers, in reading order. The warp room's levers (38,1) to (50,6) and the door lever (54,8) are first.
    levers: [
      // Warp room, one lever per cell (over its top middle tile). Levers toggle. Lever 7 (38,1) shuts you in and opens the X bars.
      { signal: 'b2OpalLever7' },
      { signal: 'b2OpalLever8' },
      { signal: 'b2OpalLever9' },
      { signal: 'b2OpalLever10' },
      { signal: 'b2OpalLever2' },
      { signal: 'b2OpalLever3' },
      { signal: 'b2OpalLever4' },
      { signal: 'b2OpalLever5' },
      // The door lever in the corridor (54,8): one way only. It opens the door and every bar in the warp room for good.
      { signal: 'b2OpalDoorLever', oneWay: true, opensFixedBars: [35, 1, 55, 9] },
      // Tyson's lever (60,11): his two plates latch it on.
      { signal: 'b2TysonLever' },
      // Chloe's lever (27,20): her large plate latches it on, which opens her door.
      { signal: 'b2ChloeLever' },
      // Isabela's lever 1 (23,26): breaks the bridges at (22,23) and (22,24) for good, and opens the gate at (24,25).
      { signal: 'b2IsabelaL1' },
      // Isabela's lever 2 (24,29): breaks the bridges at (25,26) and (25,27), and lowers the frames.
      { signal: 'b2IsabelaL2' },
    ],
    // Two signs. The first is the floor's scaffolding text; the second is by the pet wing.
    signs: [
      'Practice Concourse. Eight doors, one for each dreamer: each room answers only to its own dreamer. The spires rise from the far ends of the hall.',
      "The pet's wing. Fill all three holes so the pet can walk out; a stone on the plate opens its cell.",
    ],
    // Gates, in reading order. Gate 0 is the pet's cell; the warp room's bars and shutter follow, then the drill vault, Tyson, Chloe, Nicholas, Alexis, Austine, Isabela, Victor and the pockets.
    gates: [
      // The pet's cell (24,2): opens while a boulder holds the plate at (17,7).
      { opens: ['b2PetPlate'] },
      // The warp room's shutter window (36,2): see-through but not walkable. It shuts when lever 7 is on.
      { opens: [], closes: ['b2OpalLever7'], alsoOpens: ['b2OpalDoorLever'], shutter: true },
      // Warp room bars (38,3): cell 7's own bars, shut by lever 7. The rest of the bars open or shut by the levers they name.
      { opens: [], closes: ['b2OpalLever7'], alsoOpens: ['b2OpalDoorLever'] },
      { opens: ['b2OpalLever10'], closes: [], alsoOpens: ['b2OpalDoorLever'] },
      { opens: ['b2OpalLever3'], closes: [], alsoOpens: ['b2OpalDoorLever'] },
      { opens: ['b2OpalLever9'], closes: ['b2OpalLever3'], alsoOpens: ['b2OpalDoorLever'] },
      { opens: ['b2OpalLever2'], closes: [], alsoOpens: ['b2OpalDoorLever'], solid: true },
      // The drill vault gate (7,4): opens when the plate and the seal are both done.
      { opens: ['b2DrillPlate', 'b2DrillSeal'] },
      { opens: ['b2OpalLever8'], closes: ['b2OpalLever9'], alsoOpens: ['b2OpalDoorLever'] },
      { opens: ['b2OpalLever4'], closes: ['b2OpalLever8'], alsoOpens: ['b2OpalDoorLever'] },
      { opens: ['b2OpalLever7'], closes: [], alsoOpens: ['b2OpalDoorLever'] },
      { opens: [], closes: ['b2OpalLever7'], alsoOpens: ['b2OpalDoorLever'] },
      { opens: ['b2OpalLever7'], closes: [], alsoOpens: ['b2OpalDoorLever'], solid: true },
      // The warp room's solid door (46,10): nobody sees or warps through it until the door lever is pulled.
      { opens: ['b2OpalDoorLever'], solid: true },
      // Tyson's door (58,10): opens while his lever is on.
      { opens: ['b2TysonLever'] },
      // Chloe's door (29,21): opens while her lever is on.
      { opens: ['b2ChloeLever'] },
      // Nicholas's door (36,21): opens only while all three of his hold plates are held.
      { opens: ['b2NicholasPlate1', 'b2NicholasPlate2', 'b2NicholasPlate3'] },
      // Victor's door (57,21): opens while the timed plate at (44,20) is held or within its 1.2 seconds. Victor walks it on the quarter-speed timer.
      { opens: ['b2VictorDoorPlate'] },
      // Chloe's pocket A gate (28,23): opened by plate A (31,26) with the pet on it.
      { opens: ['b2ChloePetA'] },
      // Alexis's left wing (42,23): open once rock A (41,22) is smashed.
      { opens: [], closes: ['b2AlexisA'] },
      // Alexis's right wing (45,23): needs rock B smashed and rock C still whole.
      { opens: ['b2AlexisC'], closes: ['b2AlexisB'] },
      // Austine's hand door (49,24): opens when a seal was solved by hand.
      { opens: ['b2AustineK1Hand'] },
      // Austine's auto door (51,24): opens when a seal was auto-solved with the amulet.
      { opens: ['b2AustineK1Auto'] },
      // Isabela's gate (24,25): opens after lever 1.
      { opens: ['b2IsabelaL1'] },
      // Chloe's pocket B gate (27,26): opened by plate B (29,27) with the pet on it.
      { opens: ['b2ChloePetB'] },
      { opens: ['b2AustineK2Hand'] },
      { opens: ['b2AustineK2Auto'] },
      // Alexis's prize gate (43,29): opens when rocks C and D are gone and E is still whole.
      { opens: ['b2AlexisE'], closes: ['b2AlexisC', 'b2AlexisD'] },
      // Victor's timed gate (55,29): the plate at (55,22) keeps it open for 2 seconds after you step off.
      { opens: ['b2VictorTimed'] },
      // The chest room's gate (29,30): plate A opens it too.
      { opens: ['b2ChloePetA'] },
    ],
    // Plates, in reading order.
    plates: [
      // The drill hall's boulder plate (12,6): part of the vault gate.
      { signal: 'b2DrillPlate', boulder: true },
      // The pet wing's boulder plate (17,7): a boulder on it opens the pet's cell.
      { signal: 'b2PetPlate', boulder: true },
      // Nicholas's three hold plates: (44,11), (20,20) and (31,20). All three must be held at once.
      { signal: 'b2NicholasPlate1', hold: true },
      // Tyson's two plates (58,11) and (58,12): both held latch his lever on.
      { signal: 'b2TysonPlate1', latch: 'b2TysonLever' },
      { signal: 'b2TysonPlate2', latch: 'b2TysonLever' },
      { signal: 'b2NicholasPlate2', hold: true },
      // Chloe's large plate (28,20): only Chloe holds it, and it latches her lever on.
      { signal: 'b2ChloePlate', only: 'chloe', latch: 'b2ChloeLever' },
      { signal: 'b2NicholasPlate3', hold: true },
      // Victor's timed plate (55,22): its gate stays open 2 seconds after you step off.
      // Victor's door plate (44,20): a timed plate. Victor can walk from it to the door in time, nobody else running can.
      { signal: 'b2VictorDoorPlate', timed: 1.2 },
      { signal: 'b2VictorTimed', timed: 2 },
      // Pocket A's plate (31,26): holds the pet down. Opens the gates at (28,23) and (29,30).
      { signal: 'b2ChloePetA', hold: true, petOnly: true },
      // Pocket B's plate (29,27): holds the pet down. Opens the gate at (27,26).
      { signal: 'b2ChloePetB', hold: true, petOnly: true },
    ],
    // Seals, in reading order: the drill hall's seal, the entrance to Austine's room, then his three locks.
    seals: [
      // The drill vault's seal (13,9): the third station. Austine reads it with the amulet.
      { signal: 'b2DrillSeal' },
      // The entrance to Austine's room (50,21): a mixed puzzle anyone can solve.
      { signal: 'b2AustineSeal' },
      // Austine's first lock (50,23): easy by hand. Solved by hand opens the left door, auto-solved the right.
      { signal: 'b2AustineK1', puzzleType: 'neighbor', only: 'austine', byHand: 'b2AustineK1Hand', auto: 'b2AustineK1Auto' },
      { signal: 'b2AustineK2', puzzleType: 'rowcol', only: 'austine', byHand: 'b2AustineK2Hand', auto: 'b2AustineK2Auto' },
      // Austine's last lock (50,29): the last seal opens the mercury chest at (50,30).
      { signal: 'b2AustineK3', puzzleType: 'diag', only: 'austine', byHand: 'b2AustineK3Hand', auto: 'b2AustineK3Auto' },
    ],
    // Chests, in reading order: the warp room corridor, the drill vault, Tyson's room, the strength vault, the dreamer rooms.
    chests: [
      // The warp room corridor (53,1): mercury 800. The four corridor chests open once the door lever is pulled.
      { item: 'grist', gristType: 'mercury', amount: 800, needs: ['opal'] },
      // The drill vault (behind the gate at (7,4)): amber 800.
      { item: 'grist', gristType: 'amber', amount: 800 },
      // The drill vault: chalk 800.
      { item: 'grist', gristType: 'chalk', amount: 800 },
      { item: 'grist', gristType: 'amethyst', amount: 600, needs: ['opal'] },
      // Tyson's room: uranium 1,200 and tar 1,200 (see below), for Tyson only.
      { item: 'grist', gristType: 'uranium', amount: 1200, needs: ['tyson'], restrictedTo: ['tyson'] },
      { item: 'grist', gristType: 'tar', amount: 1200, needs: ['tyson'], restrictedTo: ['tyson'] },
      { item: 'grist', gristType: 'garnet', amount: 600, needs: ['opal'] },
      { item: 'grist', gristType: 'cobalt', amount: 600, needs: ['opal'] },
      // The strength vault (Opal's boulder puzzle): six chests. Rust 400 at (6,22) is the warm-up, then quartz, diamond, sulfur, shale and garnet.
      { item: 'grist', gristType: 'rust', amount: 400, needs: ['opal'] },
      { item: 'grist', gristType: 'quartz', amount: 1600, needs: ['opal'] },
      // Alexis's room: caulk 400, on the way down the right wing after rock D.
      { item: 'grist', gristType: 'caulk', amount: 400, needs: ['alexis'], restrictedTo: ['alexis'] },
      { item: 'grist', gristType: 'iodine', amount: 600, needs: ['austine'], restrictedTo: ['austine'] },
      { item: 'grist', gristType: 'iodine', amount: 600, needs: ['austine'], restrictedTo: ['austine'] },
      { item: 'grist', gristType: 'sulfur', amount: 800, needs: ['opal'] },
      { item: 'grist', gristType: 'diamond', amount: 1600, needs: ['opal'] },
      // Austine's side rooms: chalk 1,000 at (48,28) and (53,28), one per door.
      { item: 'grist', gristType: 'chalk', amount: 1000, needs: ['austine'], restrictedTo: ['austine'] },
      { item: 'grist', gristType: 'chalk', amount: 1000, needs: ['austine'], restrictedTo: ['austine'] },
      { item: 'grist', gristType: 'shale', amount: 800, needs: ['opal'] },
      // Isabela's room: ruby 800 at (20,29) and iodine 800 at (25,29), after the bridges.
      { item: 'grist', gristType: 'ruby', amount: 800, needs: ['isabela'], restrictedTo: ['isabela'] },
      { item: 'grist', gristType: 'iodine', amount: 800, needs: ['isabela'], restrictedTo: ['isabela'] },
      { item: 'grist', gristType: 'garnet', amount: 800, needs: ['opal'] },
      // Chloe's chest room (30,30): ruby 1,200, opened by pocket A's plate.
      { item: 'grist', gristType: 'ruby', amount: 1200, needs: ['chloe'], restrictedTo: ['chloe'] },
      // Nicholas's room (39,30): gold 1,600 after his four fights.
      { item: 'grist', gristType: 'gold', amount: 1600, needs: ['nicholas'], restrictedTo: ['nicholas'] },
      // Alexis's prize (44,30): marble 1,600.
      { item: 'grist', gristType: 'marble', amount: 1600, needs: ['alexis'], restrictedTo: ['alexis'] },
      // Austine's last lock (50,30): mercury 1,600.
      { item: 'grist', gristType: 'mercury', amount: 1600, needs: ['austine'], restrictedTo: ['austine'] },
      // Victor's chest (56,30): amethyst 1,200.
      { item: 'grist', gristType: 'amethyst', amount: 1200, needs: ['victor'], restrictedTo: ['victor'] },
    ],
    // Guards, in reading order. Patrol offsets are from the guard. Squads of four are the Nicholas and Austine fights.
    guards: [
      // The pet wing agent (23,2): an agent and two guards at 40% HP. It cannot be skipped.
      { type: 'derseAgent', dir: 'left', range: 5, squad: ['derseGuard', 'derseGuard'], squadHp: 0.4 },
      // Tyson's wardens: three archagents (56,4), (61,6) and (56,8). They are not meant to be fought: wait in a side gap and cross behind them.
      { type: 'derseArchagent', patrol: [[5, 0], [0, 0]], range: 3 },
      { type: 'derseArchagent', patrol: [[-5, 0], [0, 0]], range: 3 },
      // The drill patrol (3,7): walks the drill hall's row.
      { type: 'derseGuard', patrol: [[9, 0], [0, 0]] },
      { type: 'derseArchagent', patrol: [[5, 0], [0, 0]], range: 3 },
      // The drill hall sentry (7,9): looks down at the doorway.
      { type: 'derseGuard', dir: 'down', range: 4 },
      // The west door patrol (5,11): row L, past the drill hall's door.
      { type: 'derseGuard', patrol: [[19, 0], [0, 0]] },
      // The far-west sweeper (12,11): column 12.
      { type: 'derseGuard', patrol: [[0, 9], [0, 0]] },
      // The west sweeper (26,11): column 26.
      { type: 'derseGuard', patrol: [[0, 9], [0, 0]] },
      // The east door patrol (37,11): row L, past Opal's door and Nicholas's plate.
      { type: 'derseGuard', patrol: [[19, 0], [0, 0]] },
      // The north lane (6,13): row N.
      { type: 'derseGuard', patrol: [[23, 0], [0, 0]] },
      // The north lane east (33,13): picks up where the north lane stops.
      { type: 'derseGuard', patrol: [[24, 0], [0, 0]] },
      // The west carpet loop (10,14): round the carpet's west half.
      { type: 'derseGuard', patrol: [[24, 0], [24, 3], [0, 3], [0, 0]] },
      // The east carpet loop (36,14): round the carpet's east half.
      { type: 'derseGuard', patrol: [[22, 0], [22, 3], [0, 3], [0, 0]] },
      // The carpet runner west (6,15): row P.
      { type: 'derseGuard', patrol: [[50, 0], [0, 0]] },
      // The carpet runner (58,16): row Q, the hall's main timing problem.
      { type: 'derseGuard', patrol: [[-37, 0], [0, 0]] },
      // The south lane west (5,18): row S, 5S to 18S.
      { type: 'derseGuard', patrol: [[13, 0], [0, 0]] },
      // The south lane (20,18): row S, past every dreamer door.
      { type: 'derseGuard', patrol: [[38, 0], [0, 0]] },
      // The middle sweeper (40,20): column 40.
      { type: 'derseGuard', patrol: [[0, -9], [0, 0]] },
      // The east sweeper (52,20): column 52.
      { type: 'derseGuard', patrol: [[0, -9], [0, 0]] },
      // Nicholas's first fight (39,23): four guards, in the gap of the switchback.
      { type: 'derseGuard', dir: 'up', range: 2, squad: ['derseGuard', 'derseGuard', 'derseGuard'], squadHp: 0.35, leaderHp: 0.35 },
      // Austine's hand room, first fight (48,24): one guard at half HP.
      { type: 'derseGuard', dir: 'right', range: 1, leaderHp: 0.5 },
      // Austine's auto room, first fight (53,24): an agent and two guards.
      { type: 'derseAgent', dir: 'left', range: 1, squad: ['derseGuard', 'derseGuard'] },
      // Nicholas's second fight (34,25): four guards.
      { type: 'derseGuard', dir: 'up', range: 2, squad: ['derseGuard', 'derseGuard', 'derseGuard'], squadHp: 0.35, leaderHp: 0.35 },
      // Nicholas's third fight (39,27): four guards.
      { type: 'derseGuard', dir: 'up', range: 2, squad: ['derseGuard', 'derseGuard', 'derseGuard'], squadHp: 0.35, leaderHp: 0.35 },
      // Austine's hand room, second fight (48,27): one guard.
      { type: 'derseGuard', dir: 'right', range: 1 },
      // Austine's auto room, second fight (53,27): an archagent with two agents.
      { type: 'derseArchagent', dir: 'left', range: 1, squad: ['derseAgent', 'derseAgent'] },
      // Nicholas's last fight (34,29): four guards.
      { type: 'derseGuard', dir: 'up', range: 2, squad: ['derseGuard', 'derseGuard', 'derseGuard'], squadHp: 0.35, leaderHp: 0.35 },
    ],
    // Puzzle areas (floor-local, inclusive). When one is out of view (or you are on another floor), it puts back the things in its resets list.
    puzzleAreas: [
      // The drill hall: loose boulders roll back when the room is out of view.
      { x0: 2, y0: 2, x1: 13, y1: 9, resets: ['boulders'] },
      // The pet wing: boulders roll back, the holes stay filled.
      { x0: 16, y0: 2, x1: 25, y1: 9, resets: ['boulders'] },
      // Opal's warp room: its levers reset while the door lever is off (solvedBy the door lever).
      { x0: 36, y0: 1, x1: 55, y1: 9, resets: ['levers'], solvedBy: 'b2OpalDoorLever' },
      // The strength vault: boulders roll back (the holes stay filled).
      { x0: 0, y0: 21, x1: 19, y1: 30, resets: ['boulders'] },
      // Isabela's room: levers and gaps reset while lever 2 is off.
      { x0: 20, y0: 22, x1: 25, y1: 30, resets: ['levers', 'gaps'], solvedBy: 'b2IsabelaL2' },
      // Chloe's room: a pet in a pocket comes back to Chloe.
      { x0: 27, y0: 22, x1: 32, y1: 30, resets: ['pet'] },
      // Alexis's room: the rocks re-form while it is out of view.
      { x0: 41, y0: 22, x1: 46, y1: 30, resets: ['rocks'] },
    ],
    // Rock plates in reading order: A (41,22), B (46,22), E (43,23), C (41,26), D (46,28). Smash them in Alexis's room.
    rockPlates: [
      { signal: 'b2AlexisA' },
      { signal: 'b2AlexisB' },
      { signal: 'b2AlexisE' },
      { signal: 'b2AlexisC' },
      { signal: 'b2AlexisD' },
    ],
    // Isabela's bridges over the sky (22,23), (22,24), (25,26), (25,27): lever 1 or lever 2 breaks them for good.
    fragileGaps: [
      { brokenBy: 'b2IsabelaL1' },
      { brokenBy: 'b2IsabelaL1' },
      { brokenBy: 'b2IsabelaL2' },
      { brokenBy: 'b2IsabelaL2' },
    ],
    // Bridge frames (20,22) to (23,28): lever 2 lowers them into gaps Isabela can fill.
    frames: [
      { raisedBy: 'b2IsabelaL2' },
      { raisedBy: 'b2IsabelaL2' },
      { raisedBy: 'b2IsabelaL2' },
      { raisedBy: 'b2IsabelaL2' },
      { raisedBy: 'b2IsabelaL2' },
      { raisedBy: 'b2IsabelaL2' },
      { raisedBy: 'b2IsabelaL2' },
      { raisedBy: 'b2IsabelaL2' },
      { raisedBy: 'b2IsabelaL2' },
      { raisedBy: 'b2IsabelaL2' },
    ],
    // Dreamer rooms: inside one, only its owner's verbs work: the owner is played, or follows and lends it. Nobody else's does.
    dreamerRooms: [
      // Tyson's room (the wardens' patrol). Tyson's verbs only: played by Tyson, or lent while Tyson follows.
      { who: 'tyson', x0: 56, y0: 2, x1: 61, y1: 9 },
      // Isabela's room (the bridges). Isabela's verbs only: played by Isabela, or lent while Isabela follows.
      { who: 'isabela', x0: 20, y0: 22, x1: 25, y1: 30 },
      // Chloe's room (the pet's pockets). Chloe's verbs only: played by Chloe, or lent while Chloe follows.
      { who: 'chloe', x0: 27, y0: 22, x1: 32, y1: 30 },
      // Nicholas's room (the firing line). Nicholas's verbs only: played by Nicholas, or lent while Nicholas follows.
      { who: 'nicholas', x0: 34, y0: 22, x1: 39, y1: 30 },
      // Alexis's room (the rocks). Alexis's verbs only: played by Alexis, or lent while Alexis follows.
      { who: 'alexis', x0: 41, y0: 22, x1: 46, y1: 30 },
      // Austine's room (the seals). Austine's verbs only: played by Austine, or lent while Austine follows.
      { who: 'austine', x0: 48, y0: 22, x1: 53, y1: 30 },
      // Victor's room (the timed plate). Victor's verbs only: played by Victor, or lent while Victor follows.
      { who: 'victor', x0: 55, y0: 22, x1: 60, y1: 30 },
    ],
    // Floor items: a cold pizza (8,13) and a rubber duck (50,13).
    items: [
      { x: 8, y: 13, item: 'coldPizza' },
      { x: 50, y: 13, item: 'rubberDuck' },
    ],
  },
];
