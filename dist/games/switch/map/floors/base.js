// Derse tower floors 1F and 2F (66 x 22 each). Layout reference: docs/game-switch-map-towers.md.
export const FLOORS = [
  {
    id: 'base1',
    name: "Dreamer's Ground",
    label: "Dreamer's Ground · 1F",
    rows: [
      '##########*###########*##########^##########*###########*#########',
      '####....##########....#########*===*########....##########....####',
      '####....##########....#########*===*########....##########....####',
      '####....##########....##########===#########....##########....####',
      '#...............................===..............................#',
      '#.............S...............S.===.................S............#',
      '*...............................===..............................*',
      '#...#....#....#....#....#....#..===...#....#....#....#....#....#.#',
      '#...............................===..............................#',
      '#...............................===..............................#',
      '#================================================================#',
      '#================================================================#',
      '#................................................................#',
      '#................................................................#',
      '#.....#....#....#....#....#....#....#....#....#....#....#....#...#',
      '*...............S.................................S..............*',
      '#................................................................#',
      '#................................................................#',
      '#########....###########....##########....##########*..*##########',
      '#########....###########....##########....##########....##########',
      '#########....###########....##########....##########....##########',
      '#######*######~~##############~~~##############~~~###~~###########',
    ],
    signs: [
      'Arrows or WASD move. Hold Ctrl or Shift to run. SPACE talks and acts. Q opens the quest log, E your stats.',
      'The concourse above. The two spires rise from its far ends.',
      'Talk to every dreamer here. Each one who wakes has something to say.',
      'Nothing climbs down this far. This floor is safe.',
      'Talk to a teammate you have swapped to before and ask them to join you. TAB swaps who you control.',
    ],
    stairs: [
      { to: 'base2' },
    ],
    // Where the dreamers stand when a new game starts: a group at the west end, all facing Austine
    // (the 4-way direction that points most toward (5,10); ties go horizontal). Carpet tiles can't
    // hold a digit, so the spawns are listed here. Opal is the player.
    spawnPoints: {
      austine: { x: 5, y: 10, facing: 'right' },   // giving the speech
      opal: { x: 9, y: 10, facing: 'left' },
      tyson: { x: 9, y: 11, facing: 'left' },
      victor: { x: 12, y: 8, facing: 'left' },
      chloe: { x: 10, y: 6, facing: 'left' },
      isabela: { x: 7, y: 6, facing: 'down' },
      nicholas: { x: 5, y: 2, facing: 'down' },    // upper-left alcove
      alexis: { x: 13, y: 13, facing: 'left' },
    },
    // Prospit transport pad: decoration only, walkable, centred on tiles (60-61, 10-11).
    pads: [{ x: 60.5, y: 10.5 }],
  },
  {
    id: 'base2',
    items: [
      { x: 8, y: 12, item: 'coldPizza' },
      { x: 50, y: 13, item: 'rubberDuck' },
    ],
    name: "Practice Concourse",
    label: "Practice Concourse · 2F",
    rows: [
      '##~~~######################~~~#######~~~#####################~~~##',
      '#......B..##....##################################################',
      '#........B##..P...EG.p#.........===........##.C.#.C.##C##.C.######',
      '#B..B...B.HH....######*.E.......===........*#...#...##.##...######',
      '#.........##....#######...#...#.===.#...#..##...#...##.##...######',
      '#####o#SS##############.........===........###R###.##...#...######',
      '##*S#o##############*##.........===........###R###.###G###K###*###',
      '#...............................===......S.#.E...................#',
      '#..E............................===.......L#...S...S...S...S.....#',
      '*...............................===........G..........P..........*',
      '^==========================================G=====================^',
      '*...............................===........G.....................*',
      '#..........S....................===........#........S...S...S....#',
      '#...............................===........#.....................#',
      '##*.*#######*##########.........===........##.#######G###o###.*###',
      '##..##..#.#.###########.........===........#...####.....#o###.####',
      '##.S....#.B..##.#######...#...#.===.#...#..#...~~~#.....#o###.####',
      '##..B.###B.B..C...####*.........===........*...~~~T.....#o###.####',
      '##BBB#.B....#.##..#####.....S...===........#...~~~#.....#o###.####',
      '##......#####...BB#####.........===........#...####...C.#o###.####',
      '################################*v*######################oC##.C###',
      '####~~~#######~~~###################################~~~###~~~#####',
    ],
    signs: [
      'Opal: walk into a boulder to push it. Weight on a plate opens its gate.',
      'Push stones into the holes to bridge them. Walk away and the stones roll back where they started. Stones in a pit or on a plate stay put.',
      "The pet's wing. Opal can teleport over the gap; the pet will need Isabela to fill it.",
      'Pull a lever with SPACE. Pull it again to put it back.',
      'Rubble bars this closet. Only Alexis can smash her way through.',
      'A narrow closet. Nothing bars it, but nothing is easy here either.',
      'One of you stands on the plate, the other walks in. (Ask a teammate to join you, TAB to swap.)',
      'A mind seal bars this closet. Anyone can work the lock out as a logic puzzle; Austine with the Ability Amulet reads it at once.',
      'Guards see straight ahead. Step into their sight to fight, or slip past.',
      'A gate bars this closet. Only Nicholas can shoot the target across the pit to open it.',
      'Gaps split this corridor. Only Isabela can fill them, one at a time.',
      'A dim corridor along the gaps. Every step of it is free.',
      'Stones sealed this vault. Walk out of view and the loose stones roll back where they started.',
      'Every lesson on this floor is optional. The West Spire is to the left, the East Spire to the right.',
    ],
    chests: [
      { item: 'grist', gristType: 'garnet', amount: 1200, needs: ['alexis'] },
      { item: 'grist', gristType: 'shale', amount: 1600 },
      { item: 'grist', gristType: 'build', amount: 1500, party: true },
      { item: 'grist', gristType: 'rust', amount: 400 },
      { item: 'grist', gristType: 'quartz', amount: 1600, needs: ['opal'] },
      // The target room: Nicholas shoots its target, or Opal teleports in through the closed gate's bars.
      { item: 'grist', gristType: 'build', amount: 800 },
      { item: 'grist', gristType: 'build', amount: 800, needs: ['isabela'] },
      { item: 'grist', gristType: 'garnet', amount: 800 },
    ],
    // Markers in reading order. Patrol offsets are from the marker; `mode: 'loop'` returns to the
    // first point after the last, and the default ('pingpong') walks back and forth.
    guards: [
      // The pet wing's guard (18,2): the only squad on 1F and 2F, an agent with two guards. squadHp 0.4 keeps it winnable solo for Isabela with her starting plain axe (~96% in squadSim; 1% at 1). Everything else here stays 1 vs 1.
      { type: 'derseAgent', dir: 'left', range: 5, squad: ['derseGuard', 'derseGuard'], squadHp: 0.4 },
      // Plaza loop: (24,3) (24,17) (39,17) (39,3).
      { type: 'derseGuard', dir: 'down', range: 3, patrol: [[0, 14], [15, 14], [15, 0]], mode: 'loop' },
      // East hall loop, behind the lever gates: (45,7) (64,7) (64,13) (45,13).
      { type: 'derseGuard', dir: 'right', range: 3, patrol: [[19, 0], [19, 6], [0, 6]], mode: 'loop' },
      // West hall loop, clockwise: (3,8) (20,8) (20,13) (3,13).
      { type: 'derseGuard', dir: 'right', range: 3, patrol: [[17, 0], [17, 5], [0, 5]], mode: 'loop' },
    ],
    stairs: [
      { to: 'west3' },
      { to: 'east3' },
      { to: 'base1' },
    ],
    plates: [
      { signal: 'b2PetPlate', boulder: true },
      { signal: 'b2PartyPlate' },
    ],
    levers: [
      { signal: 'b2EastLever' },
    ],
    targets: [
      { signal: 'b2Target' },
    ],
    seals: [
      { signal: 'b2Seal' },
    ],
    gates: [
      { opens: ['b2PetPlate'] },
      { opens: ['b2PartyPlate'] },
      { opens: ['b2EastLever'] },
      { opens: ['b2EastLever'] },
      { opens: ['b2EastLever'] },
      { opens: ['b2Target'] },
    ],
    // Puzzle areas (floor-local, inclusive): the boulder rooms. When a puzzle area is out of view (or
    // the player is on another floor), its loose boulders roll back to where they started, unless they
    // sit on a plate. Boulders in a hole stay put. Rule: map/mapPuzzleReset.js.
    // The pet wing is one area (rows 1-6); the strength vault is the other (rows 14-20).
    puzzleAreas: [
      { x0: 0, y0: 1, x1: 22, y1: 6 },
      { x0: 0, y0: 14, x1: 22, y1: 20 },
    ],
  },
];
