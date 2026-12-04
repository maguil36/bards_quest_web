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
      'Arrows or WASD move. SPACE talks and acts. Q opens the quest log, E your stats.',
      'The concourse above. The two spires rise from its far ends.',
      'Talk to every dreamer here. Each one who wakes has something to say.',
      'Nothing climbs down this far. This floor is safe.',
      'F beside a teammate you can switch to brings them along. TAB swaps who you control. F again tells them to wait.',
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
    name: "Practice Concourse",
    label: "Practice Concourse · 2F",
    rows: [
      '##~~~######################~~~#######~~~#####################~~~##',
      '#......B..##....##################################################',
      '#........B##..P...EG.p#.........===........##.C.#.C.##C##.C.######',
      '#B..B...B.HH....######*.E.......===........*#...#...##.##...######',
      '#.........##....#######...#...#.===.#...#..##...#...##.##...######',
      '##Z##o#SS####Z#########.........===........###R###V##...#...######',
      '##*S#o##############*##.........===........###R###V###G###K###*###',
      '#...............................===......S.#.E...................#',
      '#..E............................===.......L#...S...S...S...S.....#',
      '*...............................===........G..........P..........*',
      '^==========================================G=====================^',
      '*...............................===........G.....................*',
      '#..........S....................===........#........S...S...S....#',
      '#...............................===........#.....................#',
      '##*.*##Z####*##########.........===........##.#######G###o###X*###',
      '##..Z#..#.#.###########.........===........#...####.....#o###X####',
      '##.S....#.B..##.#######...#...#.===.#...#..#...~~~#.....#o###X####',
      '##..B.###B.B..C...####*.........===........*...~~~T.....#o###X####',
      '##BBB#.B....Z.##..#####.....S...===........#...~~~#.....#o###X####',
      '##......#####...BB#####.........===........#...####...C.#o###X####',
      '################################*v*######################oC##XC###',
      '####~~~#######~~~###################################~~~###~~~#####',
    ],
    signs: [
      'Opal: walk into a boulder to push it. Weight on a plate opens its gate.',
      'Push stones into the holes to bridge them. Stuck? Stand by a rune stone and press SPACE to reset them.',
      "The pet's wing. Opal can teleport over the gap; the pet will need Isabela to fill it.",
      'Levers stay pulled.',
      'Rubble bars this closet. Only Alexis can smash her way through.',
      'Dead growth chokes this closet. Only Chloe can revive it.',
      'One of you stands on the plate, the other walks in. (F to bring a teammate, TAB to swap.)',
      'A mind seal bars this closet. Only Austine can open it.',
      'Guards see straight ahead. Step into their sight to fight, or slip past.',
      'A gate bars this closet. Only Nicholas can shoot the target across the pit to open it.',
      'Gaps split this corridor. Only Isabela can fill them, one at a time.',
      'Doom miasma fills this corridor. Only Tyson can walk through it.',
      'Stones sealed this vault. A stone pushed into a corner stays there for good, and one jammed against another cannot be moved. Stuck? Stand by a rune stone and press SPACE.',
      'Every lesson on this floor is optional. The West Spire is to the left, the East Spire to the right.',
    ],
    chests: [
      { item: 'grist', amount: 15, needs: ['alexis'] },
      { item: 'grist', amount: 15, needs: ['chloe'] },
      { item: 'grist', amount: 30, party: true },
      { item: 'grist', amount: 15, needs: ['austine'] },
      { item: 'grist', amount: 30, needs: ['opal'] },
      { item: 'grist', amount: 15, needs: ['nicholas'] },
      { item: 'grist', amount: 15, needs: ['isabela'] },
      { item: 'grist', amount: 15, needs: ['tyson'] },
    ],
    // Markers in reading order. Patrol offsets are from the marker; `mode: 'loop'` returns to the
    // first point after the last, and the default ('pingpong') walks back and forth.
    guards: [
      { type: 'derseAgent', dir: 'left', range: 5 },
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
    // Reset stones in reading order (floor-local, inclusive). Each one restores only the boulders and
    // holes inside its rectangle. The pet wing has two stones (2,5) and (13,5; behind the holes, so crossing them
    // by teleport is never a one-way trip). The strength vault has three: (7,14) and (4,15) in the west part,
    // (12,18) in the middle room, so no pocket the boulders can seal is without one. node map/checkMap.mjs proves it.
    resets: [
      { x0: 0, y0: 1, x1: 22, y1: 6 },
      { x0: 0, y0: 1, x1: 22, y1: 6 },
      { x0: 0, y0: 14, x1: 22, y1: 20 },
      { x0: 0, y0: 14, x1: 22, y1: 20 },
      { x0: 0, y0: 14, x1: 22, y1: 20 },
    ],
  },
];
