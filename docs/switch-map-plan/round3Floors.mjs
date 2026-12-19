// Round 3 proposals (not built yet): full floor specs in the game's floor format, drawn by render.mjs.
// Revised floors replace the built ones; new floors are added to the world. Tile coordinates are floor-local.
export const ROUND3_FLOORS = {
  "base1": {
    "id": "base1",
    "name": "Dreamer's Ground",
    "label": "Main building · 1F (64 x 32)",
    "rows": [
      "###############################^################################",
      "#####....####################..==..####################...L#####",
      "#####....########....########..==..########....########....#####",
      "#####....########....########..==..########....########....#####",
      "######R###########K##########..==..#########G###########G#######",
      "#.......S...........S.....................S...L.......S........#",
      "#....................S........S................................#",
      "#...................H..B.......................................#",
      "#..............................................................#",
      "#.....*.......*.......*.......*.......*.......*.......*........#",
      "#..............................................................#",
      "#..............................................................#",
      "#........S..........S.......................S...........S......#",
      "#..............................................................#",
      "#..............................................................#",
      "#==============================================================#",
      "#==============================================================#",
      "#..............................................................#",
      "#..............................................................#",
      "#..............................................................#",
      "#........S....................S.........................S......#",
      "#...................................S.C....C...................#",
      "#.....*.......*.......*.......*.......*.......*.......*........#",
      "#..............................................................#",
      "#..............................................................#",
      "#....S..P........S..P......................S..P................#",
      "#....................L.........................L.......S.......#",
      "######G###########G##########..==..#########G###########oo######",
      "#####....########....########..==..########....########....#####",
      "#####....########....########..==..########....########....#####",
      "#############################..==..#############################",
      "###############################DD###############################"
    ],
    "stairs": [
      {
        "to": "base2"
      }
    ],
    "levers": [
      {
        "signal": "t1OpalLever"
      },
      {
        "signal": "t1Lever"
      },
      {
        "signal": "t1PlateLever"
      },
      {
        "signal": "t1ChloeLever"
      }
    ],
    "seals": [
      {
        "signal": "t1Seal"
      }
    ],
    "gates": [
      {
        "opens": [
          "t1Lever"
        ]
      },
      {
        "opens": [
          "t1OpalLever"
        ]
      },
      {
        "opens": [
          "t1HoldPlate"
        ]
      },
      {
        "opens": [
          "t1PlateLever"
        ]
      },
      {
        "opens": [
          "t1ChloeLever"
        ]
      }
    ],
    "signs": [
      "Rubble blocks the way. Alexis smashes it with SPACE. If Alexis is following you, she smashes it for you.",
      "A mind seal. Press SPACE to solve it as a logic puzzle. Austine wearing the Ability Amulet reads it at once.",
      "A gate. Something nearby opens it. Pull a lever with SPACE: a pulled lever stays pulled.",
      "Barred, and nothing outside opens it. Opal can warp: click a spot she can see and she appears there, even through bars. Then pull the lever inside.",
      "Opal walks into a boulder to push it. Push one into a hole to fill it. Stuck? Press SPACE by the rune stone to put them back.",
      "The concourse above. The two spires rise from its far ends.",
      "Arrows or WASD move. Hold Ctrl or Shift to run. SPACE talks and acts. Q opens the quest log, E your stats.",
      "A teammate following you lends their ability: Opal pushes, Alexis smashes, Isabela fills, Austine reads seals.",
      "Guards see straight ahead. Step into their sight to fight, or slip past. None come down here.",
      "Nothing climbs down this far. This floor is safe.",
      "Talk to every dreamer here. Each one who wakes has something to say.",
      "Places you have not seen yet look a little darker.",
      "Talk to a teammate you have swapped to before and ask them to join you. TAB swaps who you control.",
      "Chests hold grist and items. Press SPACE to open one. Some only open for one dreamer.",
      "A hold plate. The gate is open only while someone stands on it. Ask a teammate to Wait here on it, then walk in.",
      "A lever plate. Step on it once and it flips its lever, which keeps the gate open. Pull the lever to shut it again.",
      "Chloe's plate, the big one. Only Chloe can hold it, with her pet beside her.",
      "A gap. Isabela fills it with SPACE (10 Build grist). Opal can warp straight across: click the island."
    ],
    "chests": [
      {
        "item": "grist",
        "gristType": "build",
        "amount": 100
      },
      {
        "item": "grist",
        "gristType": "build",
        "amount": 100,
        "restrictedTo": [
          "isabela"
        ]
      }
    ],
    "plates": [
      {
        "signal": "t1HoldPlate",
        "hold": true
      },
      {
        "signal": "t1LeverPlate",
        "latch": "t1PlateLever"
      },
      {
        "signal": "t1ChloePlate",
        "only": "chloe",
        "latch": "t1ChloeLever",
        "planNoLabel": true
      }
    ],
    "doors": [
      {
        "label": "entrance doors"
      },
      {
        "label": ""
      }
    ],
    "guards": [],
    "planLabels": [
      {
        "x": 6,
        "y": 7,
        "text": "rubble",
        "color": "#ffe27a"
      },
      {
        "x": 18,
        "y": 7,
        "text": "mind seal",
        "color": "#ffe27a"
      },
      {
        "x": 44,
        "y": 7,
        "text": "gate and lever",
        "color": "#ffe27a"
      },
      {
        "x": 56,
        "y": 7,
        "text": "Opal: warp through bars",
        "color": "#ffe27a"
      },
      {
        "x": 6,
        "y": 23,
        "text": "hold plate",
        "color": "#ffe27a"
      },
      {
        "x": 18,
        "y": 23,
        "text": "lever plate",
        "color": "#ffe27a"
      },
      {
        "x": 44,
        "y": 23,
        "text": "Chloe's plate",
        "color": "#ffe27a"
      },
      {
        "x": 56,
        "y": 24,
        "text": "gap and island",
        "color": "#ffe27a"
      },
      {
        "x": 23,
        "y": 9,
        "text": "boulder, hole, rune stone",
        "color": "#ffe27a"
      },
      {
        "x": 40,
        "y": 20,
        "text": "chests",
        "color": "#ffe27a"
      }
    ],
    "zones": [
      {
        "n": 1,
        "x0": 1,
        "y0": 5,
        "x1": 16,
        "y1": 26,
        "color": "#7dffb0",
        "badge": [
          1,
          17
        ]
      },
      {
        "n": 2,
        "x0": 17,
        "y0": 5,
        "x1": 46,
        "y1": 26,
        "color": "#ff8a8a",
        "badge": [
          17,
          17
        ]
      },
      {
        "n": 3,
        "x0": 47,
        "y0": 5,
        "x1": 62,
        "y1": 26,
        "color": "#ffd36b",
        "badge": [
          61,
          17
        ]
      }
    ],
    "spawnPoints": {
      "austine": {
        "x": 5,
        "y": 15,
        "facing": "right"
      },
      "opal": {
        "x": 9,
        "y": 15,
        "facing": "left"
      },
      "tyson": {
        "x": 9,
        "y": 16,
        "facing": "left"
      },
      "victor": {
        "x": 12,
        "y": 13,
        "facing": "left"
      },
      "chloe": {
        "x": 10,
        "y": 11,
        "facing": "left"
      },
      "isabela": {
        "x": 7,
        "y": 11,
        "facing": "down"
      },
      "nicholas": {
        "x": 5,
        "y": 6,
        "facing": "down"
      },
      "alexis": {
        "x": 13,
        "y": 18,
        "facing": "left"
      }
    },
    "puzzleAreas": [
      { "x0": 18, "y0": 5, "x1": 27, "y1": 9 }
    ],
    "pads": [
      {
        "x": 6.5,
        "y": 2.5
      }
    ]
  },
  "base2": {
    "id": "base2",
    "name": "Practice Concourse",
    "label": "Main building · 2F (64 x 32)",
    "rows": [
      "###############################v################################",
      "############################...==...##L###L###L###L##C##########",
      "###...#CC#....##..B...HEGp##...==...G...|...|...|...#.C#C....C##",
      "###...#..#..B.##H###########.S.==...#.G.|.G.|.G.|.G.G.C##.###.##",
      "##....#G##....##.#####..####...==...#...|...|...|...#.C#E.....##",
      "##............##.##..BB...##...==...#|||||||||||||||#.######.###",
      "##..........P.##H##...B..###...==...#|L|||L|||L|||L|#.##.....E##",
      "##.E..........##.P.......###...==...#...|...|...|...#..###.#####",
      "##...........###........####...==...#.G.|.G.|.G.|.G.G.L#E.....##",
      "##.....E....oK##..S.......##...==...#...|...|...|...#..#......##",
      "#######..###########oo######...==...##########G###########G#####",
      "#....E......E.............E....==....E......P.............P.L..#",
      "#.....*.......*.......*.......*==.....*.......*.......*...P....#",
      "#.....E........................==E.............................#",
      "#.........E....................==...E..........................#",
      "^=====E========================================================^",
      "#=========================================================E====#",
      "#..............................................................#",
      "#....E..............E..........................................#",
      "#.....*.......*...............*.......*.......*.......*........#",
      "#...................P.o....LP..P........E...P.......E..........#",
      "##*.*#######*#########o######G######G######R######K######G######",
      "##B.B.C...#.#.....##yy.~~~#......#......#r....r#......#P.....###",
      "##.B.B..B.B.###B#.##y~x~~~##G##f#######E##Gr#G####K#########.###",
      "##..B.##.B.B.BC...##y~x~~~#...#.##......##.##.C#EG.G.E#......###",
      "##BBB#..B..B..##..##y~..G.#...f.##E#######.##.##C#.#.C#.########",
      "##.......#.#.B...###y~~L~x#G#f#P##......#r.##.####K####......###",
      "#####H########B...##y~~~~x#.fP#.#######E##.##.##EG.G.E######.###",
      "##C..B#..#####C##.##.yyy..#..##.##......##.##.r#C#.#.C#......###",
      "##C...#HHHHH......##C~~~LC#...f.##E#######.G.#####K####G########",
      "##C....H######..####~~~~~~###GC###.....C####C#####C####.C#######",
      "################################################################"
    ],
    "stairs": [
      {
        "to": "base1"
      },
      {
        "to": "west3"
      },
      {
        "to": "east3"
      }
    ],
    "levers": [
      {
        "signal": "b2OpalLever7"
      },
      {
        "signal": "b2OpalLever8"
      },
      {
        "signal": "b2OpalLever9"
      },
      {
        "signal": "b2OpalLever10"
      },
      {
        "signal": "b2OpalLever2"
      },
      {
        "signal": "b2OpalLever3"
      },
      {
        "signal": "b2OpalLever4"
      },
      {
        "signal": "b2OpalLever5"
      },
      {
        "signal": "b2OpalDoorLever",
        "oneWay": true,
        "opensFixedBars": [
          35,
          1,
          55,
          9
        ]
      },
      {
        "signal": "b2TysonLever"
      },
      {
        "signal": "b2ChloeLever"
      },
      {
        "signal": "b2IsabelaL1",
        "planLabel": "L1",
        "planColor": "#ff7a7a"
      },
      {
        "signal": "b2IsabelaL2",
        "planLabel": "L2",
        "planColor": "#ff7a7a"
      }
    ],
    "signs": [
      "Practice Concourse. Eight doors, one for each dreamer: each room answers only to its own dreamer. The spires rise from the far ends of the hall.",
      "The pet's wing. Fill all three holes so the pet can walk out; a stone on the plate opens its cell."
    ],
    "gates": [
      {
        "opens": [
          "b2PetPlate"
        ]
      },
      {
        "opens": [],
        "closes": [
          "b2OpalLever7"
        ],
        "alsoOpens": [
          "b2OpalDoorLever"
        ],
        "shutter": true
      },
      {
        "opens": [],
        "closes": [
          "b2OpalLever7"
        ],
        "alsoOpens": [
          "b2OpalDoorLever"
        ]
      },
      {
        "opens": [
          "b2OpalLever10"
        ],
        "closes": [],
        "alsoOpens": [
          "b2OpalDoorLever"
        ]
      },
      {
        "opens": [
          "b2OpalLever3"
        ],
        "closes": [],
        "alsoOpens": [
          "b2OpalDoorLever"
        ]
      },
      {
        "opens": [
          "b2OpalLever9"
        ],
        "closes": [
          "b2OpalLever3"
        ],
        "alsoOpens": [
          "b2OpalDoorLever"
        ]
      },
      {
        "opens": [
          "b2OpalLever2"
        ],
        "closes": [],
        "alsoOpens": [
          "b2OpalDoorLever"
        ],
        "solid": true
      },
      {
        "opens": [
          "b2DrillPlate",
          "b2DrillSeal"
        ],
        "planLabel": "drill vault",
        "planColor": "#ffd36b"
      },
      {
        "opens": [
          "b2OpalLever8"
        ],
        "closes": [
          "b2OpalLever9"
        ],
        "alsoOpens": [
          "b2OpalDoorLever"
        ]
      },
      {
        "opens": [
          "b2OpalLever4"
        ],
        "closes": [
          "b2OpalLever8"
        ],
        "alsoOpens": [
          "b2OpalDoorLever"
        ]
      },
      {
        "opens": [
          "b2OpalLever7"
        ],
        "closes": [],
        "alsoOpens": [
          "b2OpalDoorLever"
        ]
      },
      {
        "opens": [],
        "closes": [
          "b2OpalLever7"
        ],
        "alsoOpens": [
          "b2OpalDoorLever"
        ]
      },
      {
        "opens": [
          "b2OpalLever7"
        ],
        "closes": [],
        "alsoOpens": [
          "b2OpalDoorLever"
        ],
        "solid": true
      },
      {
        "opens": [
          "b2OpalDoorLever"
        ],
        "solid": true
      },
      {
        "opens": [
          "b2TysonLever"
        ],
        "planLabel": "Tyson: 2 plates",
        "planColor": "#7aa83a"
      },
      {
        "opens": [
          "b2ChloeLever"
        ],
        "planLabel": "Chloe",
        "planColor": "#4ac925"
      },
      {
        "opens": [
          "b2NicholasPlate1",
          "b2NicholasPlate2",
          "b2NicholasPlate3"
        ],
        "planLabel": "Nicholas: 3 held",
        "planColor": "#f2a400"
      },
      {
        "opens": [
          "b2VictorDoorPlate"
        ],
        "planLabel": "Victor",
        "planColor": "#ff5050"
      },
      {
        "opens": [
          "b2ChloePetA"
        ]
      },
      {
        "opens": [],
        "closes": [
          "b2AlexisA"
        ]
      },
      {
        "opens": [
          "b2AlexisC"
        ],
        "closes": [
          "b2AlexisB"
        ]
      },
      {
        "opens": [
          "b2AustineK1Hand"
        ],
        "planLabel": "hand",
        "planColor": "#7dffb0"
      },
      {
        "opens": [
          "b2AustineK1Auto"
        ],
        "planLabel": "auto",
        "planColor": "#ff7a7a"
      },
      {
        "opens": [
          "b2IsabelaL1"
        ]
      },
      {
        "opens": [
          "b2ChloePetB"
        ]
      },
      {
        "opens": [
          "b2AustineK2Hand"
        ],
        "planLabel": "hand",
        "planColor": "#7dffb0"
      },
      {
        "opens": [
          "b2AustineK2Auto"
        ],
        "planLabel": "auto",
        "planColor": "#ff7a7a"
      },
      {
        "opens": [
          "b2AlexisE"
        ],
        "closes": [
          "b2AlexisC",
          "b2AlexisD"
        ]
      },
      {
        "opens": [
          "b2VictorTimed"
        ]
      },
      {
        "opens": [
          "b2ChloePetA"
        ]
      }
    ],
    "plates": [
      {
        "signal": "b2DrillPlate",
        "boulder": true
      },
      {
        "signal": "b2PetPlate",
        "boulder": true
      },
      {
        "signal": "b2NicholasPlate1",
        "hold": true
      },
      {
        "signal": "b2TysonPlate1",
        "latch": "b2TysonLever"
      },
      {
        "signal": "b2TysonPlate2",
        "latch": "b2TysonLever"
      },
      {
        "signal": "b2NicholasPlate2",
        "hold": true
      },
      {
        "signal": "b2ChloePlate",
        "only": "chloe",
        "planNoLabel": true,
        "latch": "b2ChloeLever"
      },
      {
        "signal": "b2NicholasPlate3",
        "hold": true
      },
      {
        "signal": "b2VictorDoorPlate",
        "timed": 1.2,
        "planLabel": "Victor door",
        "planColor": "#ff5050"
      },
      {
        "signal": "b2VictorTimed",
        "timed": 2,
        "planLabel": "timed 2 s",
        "planColor": "#9fe0ff"
      },
      {
        "signal": "b2ChloePetA",
        "hold": true,
        "petOnly": true,
        "planLabel": "A",
        "planColor": "#ff9ad5"
      },
      {
        "signal": "b2ChloePetB",
        "hold": true,
        "petOnly": true,
        "planLabel": "B",
        "planColor": "#ff9ad5"
      }
    ],
    "seals": [
      {
        "signal": "b2DrillSeal"
      },
      {
        "signal": "b2AustineSeal",
        "planLabel": "Austine",
        "planColor": "#00b35c"
      },
      {
        "signal": "b2AustineK1",
        "puzzleType": "neighbor",
        "only": "austine",
        "byHand": "b2AustineK1Hand",
        "auto": "b2AustineK1Auto"
      },
      {
        "signal": "b2AustineK2",
        "puzzleType": "rowcol",
        "only": "austine",
        "byHand": "b2AustineK2Hand",
        "auto": "b2AustineK2Auto"
      },
      {
        "signal": "b2AustineK3",
        "puzzleType": "diag",
        "only": "austine",
        "byHand": "b2AustineK3Hand",
        "auto": "b2AustineK3Auto"
      }
    ],
    "planLabels": [
      {
        "x": 22,
        "y": 19,
        "text": "Isabela",
        "color": "#e03030"
      },
      {
        "x": 43,
        "y": 21,
        "text": "Alexis",
        "color": "#b04ad0"
      },
      {
        "x": 14,
        "y": 26,
        "text": "quartz 1,600",
        "color": "#ffe27a"
      },
      {
        "x": 17,
        "y": 3,
        "text": "hole 1",
        "color": "#ff9ad5"
      },
      {
        "x": 17,
        "y": 6,
        "text": "hole 2",
        "color": "#ff9ad5"
      },
      {
        "x": 20,
        "y": 1,
        "text": "hole 3",
        "color": "#ff9ad5"
      },
      {
        "x": 17,
        "y": 7,
        "text": "plate",
        "color": "#ff9ad5"
      },
      {
        "x": 24,
        "y": 2,
        "text": "cell",
        "color": "#ff9ad5"
      },
      {
        "x": 20,
        "y": 8,
        "text": "warp in here",
        "color": "#e8e8e8"
      },
      {
        "x": 54,
        "y": 1,
        "text": "mercury 800",
        "color": "#ffe27a"
      },
      {
        "x": 39,
        "y": 4,
        "text": "7",
        "color": "#e8e8e8"
      },
      {
        "x": 43,
        "y": 4,
        "text": "8",
        "color": "#e8e8e8"
      },
      {
        "x": 47,
        "y": 4,
        "text": "9",
        "color": "#e8e8e8"
      },
      {
        "x": 51,
        "y": 4,
        "text": "10",
        "color": "#e8e8e8"
      },
      {
        "x": 53,
        "y": 4,
        "text": "11",
        "color": "#e8e8e8"
      },
      {
        "x": 39,
        "y": 9,
        "text": "2",
        "color": "#e8e8e8"
      },
      {
        "x": 43,
        "y": 9,
        "text": "3",
        "color": "#e8e8e8"
      },
      {
        "x": 47,
        "y": 9,
        "text": "4",
        "color": "#e8e8e8"
      },
      {
        "x": 51,
        "y": 9,
        "text": "5",
        "color": "#e8e8e8"
      },
      {
        "x": 53,
        "y": 9,
        "text": "6",
        "color": "#e8e8e8"
      },
      {
        "x": 44,
        "y": 1,
        "text": "lever = its cell",
        "color": "#e8e8e8"
      },
      {
        "x": 38,
        "y": 3,
        "text": "7 off",
        "color": "#ff7a7a"
      },
      {
        "x": 42,
        "y": 3,
        "text": "10 on",
        "color": "#9fe0ff"
      },
      {
        "x": 46,
        "y": 3,
        "text": "3 on",
        "color": "#9fe0ff"
      },
      {
        "x": 50,
        "y": 3,
        "text": "9 on",
        "color": "#9fe0ff"
      },
      {
        "x": 50,
        "y": 5,
        "text": "3 off",
        "color": "#ff7a7a"
      },
      {
        "x": 52,
        "y": 2,
        "text": "2 on",
        "color": "#9fe0ff"
      },
      {
        "x": 38,
        "y": 8,
        "text": "8 on",
        "color": "#9fe0ff"
      },
      {
        "x": 38,
        "y": 10,
        "text": "9 off",
        "color": "#ff7a7a"
      },
      {
        "x": 42,
        "y": 8,
        "text": "4 on",
        "color": "#9fe0ff"
      },
      {
        "x": 42,
        "y": 10,
        "text": "8 off",
        "color": "#ff7a7a"
      },
      {
        "x": 46,
        "y": 8,
        "text": "7 on",
        "color": "#9fe0ff"
      },
      {
        "x": 50,
        "y": 8,
        "text": "7 off",
        "color": "#ff7a7a"
      },
      {
        "x": 52,
        "y": 8,
        "text": "7 on",
        "color": "#9fe0ff"
      },
      {
        "x": 33,
        "y": 4,
        "text": "window: 7 off",
        "color": "#ff7a7a"
      },
      {
        "x": 32,
        "y": 5,
        "text": "warp in →",
        "color": "#e8e8e8"
      },
      {
        "x": 46,
        "y": 12,
        "text": "door lever: opens every bar",
        "color": "#e8e8e8"
      },
      {
        "x": 11,
        "y": 31,
        "text": "diamond 1,600",
        "color": "#ffe27a"
      },
      {
        "x": 7,
        "y": 22,
        "text": "rust 400",
        "color": "#ffe27a"
      },
      {
        "x": 2,
        "y": 28,
        "text": "800 x3",
        "color": "#ffe27a"
      }
    ],
    "chests": [
      {
        "item": "grist",
        "gristType": "mercury",
        "amount": 800,
        "needs": [
          "opal"
        ],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "amber",
        "amount": 800,
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "chalk",
        "amount": 800,
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "amethyst",
        "amount": 600,
        "needs": [
          "opal"
        ],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "uranium",
        "amount": 1200,
        "needs": [
          "tyson"
        ],
        "restrictedTo": ["tyson"],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "tar",
        "amount": 1200,
        "needs": [
          "tyson"
        ],
        "restrictedTo": ["tyson"],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "garnet",
        "amount": 600,
        "needs": [
          "opal"
        ],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "cobalt",
        "amount": 600,
        "needs": [
          "opal"
        ],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "rust",
        "amount": 400,
        "needs": [
          "opal"
        ],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "quartz",
        "amount": 1600,
        "needs": [
          "opal"
        ],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "caulk",
        "amount": 400,
        "needs": [
          "alexis"
        ],
        "restrictedTo": ["alexis"],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "iodine",
        "amount": 600,
        "needs": [
          "austine"
        ],
        "restrictedTo": ["austine"],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "iodine",
        "amount": 600,
        "needs": [
          "austine"
        ],
        "restrictedTo": ["austine"],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "sulfur",
        "amount": 800,
        "needs": [
          "opal"
        ],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "diamond",
        "amount": 1600,
        "needs": [
          "opal"
        ],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "chalk",
        "amount": 1000,
        "needs": [
          "austine"
        ],
        "restrictedTo": ["austine"],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "chalk",
        "amount": 1000,
        "needs": [
          "austine"
        ],
        "restrictedTo": ["austine"],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "shale",
        "amount": 800,
        "needs": [
          "opal"
        ],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "ruby",
        "amount": 800,
        "needs": [
          "isabela"
        ],
        "restrictedTo": ["isabela"],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "iodine",
        "amount": 800,
        "needs": [
          "isabela"
        ],
        "restrictedTo": ["isabela"],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "garnet",
        "amount": 800,
        "needs": [
          "opal"
        ],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "ruby",
        "amount": 1200,
        "needs": [
          "chloe"
        ],
        "restrictedTo": ["chloe"],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "gold",
        "amount": 1600,
        "needs": [
          "nicholas"
        ],
        "restrictedTo": ["nicholas"],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "marble",
        "amount": 1600,
        "needs": [
          "alexis"
        ],
        "restrictedTo": ["alexis"],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "mercury",
        "amount": 1600,
        "needs": [
          "austine"
        ],
        "restrictedTo": ["austine"],
        "noLabel": true
      },
      {
        "item": "grist",
        "gristType": "amethyst",
        "amount": 1200,
        "needs": [
          "victor"
        ],
        "restrictedTo": ["victor"],
        "noLabel": true
      }
    ],
    "guards": [
      {
        "type": "derseAgent",
        "dir": "left",
        "range": 5,
        "squad": [
          "derseGuard",
          "derseGuard"
        ],
        "squadHp": 0.4
      },
      {
        "type": "derseArchagent",
        "patrol": [
          [
            5,
            0
          ],
          [
            0,
            0
          ]
        ],
        "range": 3,
        "planLabel": "warden",
        "planColor": "#ff6a8a"
      },
      {
        "type": "derseArchagent",
        "patrol": [
          [
            -5,
            0
          ],
          [
            0,
            0
          ]
        ],
        "range": 3,
        "planLabel": "warden",
        "planColor": "#ff6a8a"
      },
      {
        "type": "derseGuard",
        "patrol": [
          [
            9,
            0
          ],
          [
            0,
            0
          ]
        ],
        "planLabel": "drill patrol",
        "planColor": "#ff8a8a"
      },
      {
        "type": "derseArchagent",
        "patrol": [
          [
            5,
            0
          ],
          [
            0,
            0
          ]
        ],
        "range": 3,
        "planLabel": "warden",
        "planColor": "#ff6a8a"
      },
      {
        "type": "derseGuard",
        "dir": "down",
        "range": 4,
        "planLabel": "sentry",
        "planColor": "#ff8a8a"
      },
      {
        "type": "derseGuard",
        "patrol": [
          [
            19,
            0
          ],
          [
            0,
            0
          ]
        ]
      },
      {
        "type": "derseGuard",
        "patrol": [
          [
            0,
            9
          ],
          [
            0,
            0
          ]
        ]
      },
      {
        "type": "derseGuard",
        "patrol": [
          [
            0,
            9
          ],
          [
            0,
            0
          ]
        ]
      },
      {
        "type": "derseGuard",
        "patrol": [
          [
            19,
            0
          ],
          [
            0,
            0
          ]
        ]
      },
      {
        "type": "derseGuard",
        "patrol": [
          [
            23,
            0
          ],
          [
            0,
            0
          ]
        ]
      },
      {
        "type": "derseGuard",
        "patrol": [
          [
            24,
            0
          ],
          [
            0,
            0
          ]
        ]
      },
      {
        "type": "derseGuard",
        "patrol": [
          [
            24,
            0
          ],
          [
            24,
            3
          ],
          [
            0,
            3
          ],
          [
            0,
            0
          ]
        ]
      },
      {
        "type": "derseGuard",
        "patrol": [
          [
            22,
            0
          ],
          [
            22,
            3
          ],
          [
            0,
            3
          ],
          [
            0,
            0
          ]
        ]
      },
      {
        "type": "derseGuard",
        "patrol": [
          [
            50,
            0
          ],
          [
            0,
            0
          ]
        ],
        "planNote": "carpet runner west"
      },
      {
        "type": "derseGuard",
        "patrol": [
          [
            -37,
            0
          ],
          [
            0,
            0
          ]
        ],
        "planLabel": "carpet runner",
        "planColor": "#ff8a8a"
      },
      {
        "type": "derseGuard",
        "patrol": [
          [
            13,
            0
          ],
          [
            0,
            0
          ]
        ]
      },
      {
        "type": "derseGuard",
        "patrol": [
          [
            38,
            0
          ],
          [
            0,
            0
          ]
        ]
      },
      {
        "type": "derseGuard",
        "patrol": [
          [
            0,
            -9
          ],
          [
            0,
            0
          ]
        ]
      },
      {
        "type": "derseGuard",
        "patrol": [
          [
            0,
            -9
          ],
          [
            0,
            0
          ]
        ]
      },
      {
        "type": "derseGuard",
        "dir": "up",
        "range": 2,
        "squad": [
          "derseGuard",
          "derseGuard",
          "derseGuard"
        ],
        "squadHp": 0.35,
        "leaderHp": 0.35,
        "planLabel": "x4",
        "planColor": "#ff8a8a"
      },
      {
        "type": "derseGuard",
        "dir": "right",
        "range": 1,
        "leaderHp": 0.5
      },
      {
        "type": "derseAgent",
        "dir": "left",
        "range": 1,
        "squad": [
          "derseGuard",
          "derseGuard"
        ]
      },
      {
        "type": "derseGuard",
        "dir": "up",
        "range": 2,
        "squad": [
          "derseGuard",
          "derseGuard",
          "derseGuard"
        ],
        "squadHp": 0.35,
        "leaderHp": 0.35,
        "planLabel": "x4",
        "planColor": "#ff8a8a"
      },
      {
        "type": "derseGuard",
        "dir": "up",
        "range": 2,
        "squad": [
          "derseGuard",
          "derseGuard",
          "derseGuard"
        ],
        "squadHp": 0.35,
        "leaderHp": 0.35,
        "planLabel": "x4",
        "planColor": "#ff8a8a"
      },
      {
        "type": "derseGuard",
        "dir": "right",
        "range": 1
      },
      {
        "type": "derseArchagent",
        "dir": "left",
        "range": 1,
        "squad": [
          "derseAgent",
          "derseAgent"
        ]
      },
      {
        "type": "derseGuard",
        "dir": "up",
        "range": 2,
        "squad": [
          "derseGuard",
          "derseGuard",
          "derseGuard"
        ],
        "squadHp": 0.35,
        "leaderHp": 0.35,
        "planLabel": "x4",
        "planColor": "#ff8a8a"
      }
    ],
    "zones": [
      {
        "n": 1,
        "x0": 28,
        "y0": 0,
        "x1": 35,
        "y1": 10,
        "color": "#7dffb0"
      },
      {
        "n": 2,
        "x0": 2,
        "y0": 2,
        "x1": 13,
        "y1": 10,
        "color": "#ffd36b"
      },
      {
        "n": 3,
        "x0": 16,
        "y0": 2,
        "x1": 25,
        "y1": 10,
        "color": "#ff9ad5"
      },
      {
        "n": 4,
        "x0": 38,
        "y0": 2,
        "x1": 61,
        "y1": 10,
        "color": "#c89bff",
        "badge": [
          36,
          1
        ]
      },
      {
        "n": 4,
        "x0": 20,
        "y0": 21,
        "x1": 61,
        "y1": 30,
        "color": "#c89bff"
      },
      {
        "n": 5,
        "x0": 2,
        "y0": 21,
        "x1": 17,
        "y1": 30,
        "color": "#9be37b"
      },
      {
        "n": 6,
        "x0": 4,
        "y0": 11,
        "x1": 59,
        "y1": 20,
        "color": "#ff8a8a"
      },
      {
        "n": 7,
        "x0": 0,
        "y0": 11,
        "x1": 3,
        "y1": 20,
        "color": "#e8e0ff"
      },
      {
        "n": 7,
        "x0": 60,
        "y0": 11,
        "x1": 63,
        "y1": 20,
        "color": "#e8e0ff",
        "badge": [
          61,
          19
        ]
      }
    ],
    "windows": false,
    "puzzleAreas": [
      {
        "x0": 2,
        "y0": 2,
        "x1": 13,
        "y1": 9,
        "resets": [
          "boulders"
        ]
      },
      {
        "x0": 16,
        "y0": 2,
        "x1": 25,
        "y1": 9,
        "resets": [
          "boulders"
        ]
      },
      {
        "x0": 36,
        "y0": 1,
        "x1": 55,
        "y1": 9,
        "resets": [
          "levers"
        ],
        "solvedBy": "b2OpalDoorLever"
      },
      {
        "x0": 0,
        "y0": 21,
        "x1": 19,
        "y1": 30,
        "resets": [
          "boulders"
        ]
      },
      {
        "x0": 20,
        "y0": 22,
        "x1": 25,
        "y1": 30,
        "resets": [
          "levers",
          "gaps"
        ],
        "solvedBy": "b2IsabelaL2"
      },
      {
        "x0": 27,
        "y0": 22,
        "x1": 32,
        "y1": 30,
        "resets": [
          "pet"
        ]
      },
      {
        "x0": 41,
        "y0": 22,
        "x1": 46,
        "y1": 30,
        "resets": [
          "rocks"
        ]
      }
    ],
    "rockPlates": [
      {
        "signal": "b2AlexisA",
        "planLabel": "A",
        "planColor": "#ffb070"
      },
      {
        "signal": "b2AlexisB",
        "planLabel": "B",
        "planColor": "#ffb070"
      },
      {
        "signal": "b2AlexisE",
        "planLabel": "E",
        "planColor": "#ffb070"
      },
      {
        "signal": "b2AlexisC",
        "planLabel": "C",
        "planColor": "#ffb070"
      },
      {
        "signal": "b2AlexisD",
        "planLabel": "D",
        "planColor": "#ffb070"
      }
    ],
    "fragileGaps": [
      {
        "brokenBy": "b2IsabelaL1"
      },
      {
        "brokenBy": "b2IsabelaL1"
      },
      {
        "brokenBy": "b2IsabelaL2"
      },
      {
        "brokenBy": "b2IsabelaL2"
      }
    ],
    "frames": [
      {
        "raisedBy": "b2IsabelaL2"
      },
      {
        "raisedBy": "b2IsabelaL2"
      },
      {
        "raisedBy": "b2IsabelaL2"
      },
      {
        "raisedBy": "b2IsabelaL2"
      },
      {
        "raisedBy": "b2IsabelaL2"
      },
      {
        "raisedBy": "b2IsabelaL2"
      },
      {
        "raisedBy": "b2IsabelaL2"
      },
      {
        "raisedBy": "b2IsabelaL2"
      },
      {
        "raisedBy": "b2IsabelaL2"
      },
      {
        "raisedBy": "b2IsabelaL2"
      }
    ],
    "sentries": [
      {
        "x": 0,
        "y": 15,
        "to": "west3"
      },
      {
        "x": 63,
        "y": 15,
        "to": "east3"
      }
    ],
    "dreamerRooms": [
      {
        "who": "tyson",
        "x0": 56,
        "y0": 2,
        "x1": 61,
        "y1": 9
      },
      {
        "who": "isabela",
        "x0": 20,
        "y0": 22,
        "x1": 25,
        "y1": 30
      },
      {
        "who": "chloe",
        "x0": 27,
        "y0": 22,
        "x1": 32,
        "y1": 30
      },
      {
        "who": "nicholas",
        "x0": 34,
        "y0": 22,
        "x1": 39,
        "y1": 30
      },
      {
        "who": "alexis",
        "x0": 41,
        "y0": 22,
        "x1": 46,
        "y1": 30
      },
      {
        "who": "austine",
        "x0": 48,
        "y0": 22,
        "x1": 53,
        "y1": 30
      },
      {
        "who": "victor",
        "x0": 55,
        "y0": 22,
        "x1": 60,
        "y1": 30
      }
    ],
    "items": [
      {
        "x": 8,
        "y": 13,
        "item": "coldPizza"
      },
      {
        "x": 50,
        "y": 13,
        "item": "rubberDuck"
      }
    ]
  },
  "east4": {
    "id": "east4",
    "name": "Cipher Archive",
    "label": "East Spire · 4F",
    "rows": [
      "################################",
      "#............#.==.#............#",
      "#............#.==.#............#",
      "#.....P........==...........P..#",
      "#............#.==.#............#",
      "#............#.==.#............#",
      "##############*==*##############",
      "#............#.==.#............#",
      "#............#.==.#............#",
      "#..............==..............#",
      "#............#.==.#............#",
      "#............#.==.#............#",
      "##############*==*##############",
      "#......#######.==.#####........#",
      "#..S...#######.==.#####.....C..#",
      "v..............==.G....E.......^",
      "#..............==.#####........#",
      "#......#######.==.#####.....L..#",
      "#......#######.==.G............#",
      "##############*==*##############",
      "#............#.==.#............#",
      "#............#.==.#............#",
      "#..............==..............#",
      "#............#.==.#............#",
      "#............#.==.#............#",
      "##############*==*##############",
      "#............#.==.#............#",
      "#............#.==.#............#",
      "#..............==..............#",
      "#............#.==.#............#",
      "#............#.==.#............#",
      "################################"
    ],
    "zones": [
      {
        "n": 1,
        "x0": 0,
        "y0": 13,
        "x1": 13,
        "y1": 18,
        "color": "#7dffb0",
        "badge": [
          2,
          17
        ]
      },
      {
        "n": 2,
        "x0": 14,
        "y0": 1,
        "x1": 17,
        "y1": 30,
        "color": "#ff8a8a",
        "badge": [
          14,
          2
        ]
      },
      {
        "n": 3,
        "x0": 1,
        "y0": 1,
        "x1": 13,
        "y1": 5,
        "color": "#7fd0ff"
      },
      {
        "n": 4,
        "x0": 18,
        "y0": 1,
        "x1": 30,
        "y1": 5,
        "color": "#c89bff"
      },
      {
        "n": 5,
        "x0": 18,
        "y0": 13,
        "x1": 31,
        "y1": 18,
        "color": "#ff5a7a",
        "badge": [
          25,
          17
        ]
      },
      {
        "n": 6,
        "x0": 1,
        "y0": 7,
        "x1": 13,
        "y1": 11,
        "color": "#ffd36b"
      },
      {
        "n": 7,
        "x0": 18,
        "y0": 7,
        "x1": 30,
        "y1": 11,
        "color": "#ffb86b"
      },
      {
        "n": 8,
        "x0": 1,
        "y0": 20,
        "x1": 13,
        "y1": 24,
        "color": "#9be37b"
      },
      {
        "n": 9,
        "x0": 1,
        "y0": 26,
        "x1": 13,
        "y1": 30,
        "color": "#6be3c8"
      },
      {
        "n": 10,
        "x0": 18,
        "y0": 20,
        "x1": 30,
        "y1": 24,
        "color": "#e8e0ff"
      },
      {
        "n": 11,
        "x0": 18,
        "y0": 26,
        "x1": 30,
        "y1": 30,
        "color": "#ff9ad5"
      }
    ],
    "plates": [
      {
        "signal": "e4ChloePlate",
        "only": "chloe"
      },
      {
        "signal": "e4Plate"
      }
    ],
    "signs": [
      "East Spire 4F (scaffolding: contents to come)."
    ],
    "chests": [
      {
        "item": "ability_amulet",
        "restrictedTo": [
          "tyson"
        ]
      }
    ],
    "stairs": [
      {
        "to": "east3"
      },
      {
        "to": "skia",
        "needs": [
          "alexis",
          "isabela"
        ]
      }
    ],
    "gates": [
      {
        "opens": [
          "e4ChloePlate",
          "e4Plate"
        ]
      },
      {
        "opens": [
          "e4VaultLever"
        ]
      }
    ],
    "guards": [
      {
        "type": "cd",
        "dir": "left",
        "range": 0,
        "onlyFights": "tyson"
      }
    ],
    "levers": [
      {
        "signal": "e4VaultLever"
      }
    ]
  },
  "skia": {
    "id": "skia",
    "name": "Skia Observatory",
    "label": "East Spire · 5F",
    "rows": [
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~########################~~",
      "~~~~~~~~~~~~~~~~#*........#...S...#....#~~",
      "~~~~~~~~~~~~~~~~#.........#.=====.#.==.#~~",
      "~~~~~~~~~~~~~~~~#......P..G.=====.K.=C.#~~",
      "~~~~~~~~~~~~~~~~#..E......#.=====.#.==.#~~",
      "~~~~~~~~~~~~~~~.#........*#.......#....#~~",
      "~~~~~~~~~~~~~~..#####.##################~~",
      "~~~~~~~~~~~~~..*...........*..~~~~~~~~~~~~",
      "~~~~~~~~~~~~~......~~~~~......~~~~~~~~~~~~",
      "~~########~~......~~~~~~~..E....~~~~~~~~~~",
      "~~#*.....#~~.*...~~~~~~~~~..............^~",
      "~~#......#~~....~~~~~~~~~~~....~~~~~~~~~~~",
      "~~#.ooo..#~~....~~~~~~~~~~~....~~~~~~~~~~~",
      "~~#.oCo..RR.....~~~~~~~~~~~..*..##########",
      "~~#.ooo..#~~....~~~~~~~~~~~....~#*....####",
      "~~#......#~~....~~~~~~~~~~~....~#.....#..#",
      "~~#.....*#~~.*...~~~~~~~~~.....~#.....#..#",
      "~~########~~......~~~~~~~.........B.P.G.C#",
      "~~~~~~~~~~~~~......~~~~~......~~#.....#..#",
      "~~~~~~~~~~~~~..*...........*..~~#.....#..#",
      "~~~~~~~~~~~~~~.........S.....~~~#....*####",
      "~~~~~~~~~~~~~~~..E..===.....~~~~##########",
      "~~~~~~~~~~~~~~~~~..*===*..~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~.===.~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~*===*~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~*...===...*~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~....===....~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~.S..===....~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~....===....~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~.....v.....~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~###########~~~~~~~~~~~~~~~"
    ],
    "signs": [
      "The Queen's chair is empty. Her study still keeps the map she never finished.",
      "Someone who keeps time should come back here one day.",
      "Skaia lies beneath the glass. Stand still long enough and its light reaches you."
    ],
    "chests": [
      {
        "item": "queen_map",
        "restrictedTo": [
          "austine"
        ],
        "needs": [
          "alexis",
          "isabela"
        ],
        "party": true
      },
      {
        "item": "grist",
        "gristType": "build",
        "amount": 1500,
        "restrictedTo": [
          "isabela"
        ],
        "needs": [
          "alexis",
          "isabela"
        ]
      },
      {
        "item": "grist",
        "gristType": "build",
        "amount": 1000,
        "needs": [
          "alexis",
          "isabela"
        ]
      }
    ],
    "guards": [
      {
        "type": "dd",
        "dir": "down",
        "range": 4,
        "patrol": [
          [
            -2,
            0
          ],
          [
            2,
            0
          ]
        ],
        "squad": [
          "derseAgent",
          "derseGuard"
        ]
      },
      {
        "type": "derseArchagent",
        "dir": "right",
        "range": 3,
        "patrol": [
          [
            -2,
            0
          ],
          [
            2,
            0
          ]
        ],
        "squad": [
          "derseAgent"
        ]
      },
      {
        "type": "derseArchagent",
        "dir": "left",
        "range": 3,
        "patrol": [
          [
            -2,
            0
          ],
          [
            3,
            0
          ]
        ],
        "squad": [
          "derseGuard",
          "derseGuard"
        ]
      }
    ],
    "stairs": [
      {
        "to": "skywalk",
        "needs": [
          "alexis",
          "isabela"
        ]
      },
      {
        "to": "east4",
        "needs": [
          "alexis",
          "isabela"
        ]
      }
    ],
    "plates": [
      {
        "signal": "skiaStudyPlate"
      },
      {
        "signal": "skiaGristPlate",
        "boulder": true
      }
    ],
    "seals": [
      {
        "signal": "skiaQueenSeal"
      }
    ],
    "gates": [
      {
        "opens": [
          "skiaStudyPlate"
        ]
      },
      {
        "opens": [
          "skiaGristPlate"
        ]
      }
    ]
  },
  "west5": {
    "id": "west5",
    "name": "Withered Vault",
    "label": "West Spire · 5F",
    "rows": [
      "##########################################",
      "##########################################",
      "##########.....#..........################",
      "###......#.....#..........################",
      "###C.....#.....#....C.....################",
      "###......#.....#..........################",
      "###............#..........################",
      "###......#.....#..........################",
      "###......#.....#..........################",
      "###......#.....#..........####L###########",
      "###########...######G#########.#########C~",
      "###..............S...........#.#.......#.~",
      "###............###########..S..........#.~",
      "###....................................#.~",
      "###...E..................................~",
      "###...............#######..............#.~",
      "###....................................#.~",
      "###...#######..............#######.....#.~",
      "###....................................#.~",
      "###......###...................###.....#.~",
      "###....................................#.~",
      "###...#######..............#######.....#.~",
      "#################........###############.~",
      "############..................############",
      "############..#....===....#...############",
      "############.......===........############",
      "############....S..===........############",
      "############.......===........############",
      "############..#....===....#...############",
      "############.......===........############",
      "####################v#####################",
      "##########################################"
    ],
    "signs": [
      "Only Tyson has pockets deep enough for what's inside.",
      "A lever sits at the end of that hedge path. It opens the vault door.",
      "The Queen's garden died in one night. Mind the hedges."
    ],
    "chests": [
      {
        "item": "grist",
        "gristType": "build",
        "amount": 500,
        "needs": [
          "alexis"
        ]
      },
      {
        "item": "grist",
        "gristType": "amethyst",
        "amount": 1200,
        "needs": [
          "alexis"
        ]
      },
      {
        "item": "grist",
        "gristType": "build",
        "amount": 600,
        "needs": [
          "alexis"
        ]
      }
    ],
    "guards": [
      {
        "type": "ss",
        "dir": "right",
        "range": 4,
        "patrol": [
          [
            0,
            0
          ],
          [
            28,
            0
          ]
        ],
        "squad": [
          "derseAgent"
        ]
      }
    ],
    "stairs": [
      {
        "to": "west4",
        "needs": [
          "alexis"
        ]
      }
    ],
    "levers": [
      {
        "signal": "w5VaultLever"
      }
    ],
    "gates": [
      {
        "opens": [
          "w5VaultLever"
        ]
      }
    ]
  },
  "skywalk": {
    "id": "skywalk",
    "name": "The Chainway",
    "label": "Outside · The Chainway",
    "rows": [
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~*...S...*~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~.........~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~.........~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~.~~~~~~~~~~~~~~~~~~*....*~",
      "~.......~~*~~~~~*~~~~~~~~~*~~~~~*~.~~~*~~~~~*~~~~~*~~......~",
      "~.S.................===....................................~",
      "v.......===================.=========================......^",
      "~...................===....................................~",
      "~.......~~*~~~~~*~~~~~~~~~*~~~~~*~~~~~*~~~~~*~.~~~*~~......~",
      "~.......~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~.~~~~~~......~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~.........~~*....*~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~.........~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~.........~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~*.......*~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~"
    ],
    "signs": [
      "The Chainway: a causeway hung on chains between the towers. Nothing below but stars.",
      "A lookout over Derse. (Scaffolding: contents to come.)"
    ],
    "chests": [],
    "guards": [],
    "stairs": [
      {
        "to": "skia"
      },
      {
        "to": "far2"
      }
    ]
  },
  "far2": {
    "id": "far2",
    "name": "Moon Gallery",
    "label": "Far Tower · 2F",
    "rows": [
      "##################################",
      "################^#################",
      "##*..........##...##........#...##",
      "##...........##...##........#...##",
      "##...........###.###........#...##",
      "##....#...#.....==.....#...##.####",
      "##..............==..............##",
      "##..............==..............##",
      "##....#...#.....==.....#...#....##",
      "##..............==..............##",
      "##..............==..............##",
      "v.=S============================##",
      "##..............==..............##",
      "##..............==..............##",
      "##....#...#.....==.....#...#....##",
      "##..............==..............##",
      "##..............==..............##",
      "##....#...#.....==.....#...#....##",
      "##..............==..............##",
      "##..............==..............##",
      "##..............==..............##",
      "##*............................*##",
      "################v#################",
      "##################################"
    ],
    "signs": [
      "Far Tower, 2F. (Scaffolding: contents to come.)"
    ],
    "chests": [],
    "guards": [],
    "stairs": [
      {
        "to": "far3"
      },
      {
        "to": "skywalk"
      },
      {
        "to": "far1"
      }
    ]
  },
  "far1": {
    "id": "far1",
    "name": "Undercroft",
    "label": "Far Tower · 1F",
    "rows": [
      "##################################",
      "################^#################",
      "##......................#.......##",
      "##.S....................#.......##",
      "##......................#.......##",
      "##..............................##",
      "##......................#.......##",
      "##......................#.......##",
      "##......................#.......##",
      "###############....###############",
      "##..............................##",
      "##..............................##",
      "##..............................##",
      "##....#....................#....##",
      "##....#....................#....##",
      "##....#...######..######...#....##",
      "##....#....................#....##",
      "##....#....................#....##",
      "##....#....................#....##",
      "##..............................##",
      "##..............................##",
      "##..............................##",
      "##################################",
      "##################################"
    ],
    "signs": [
      "Far Tower, 1F. (Scaffolding: contents to come.)"
    ],
    "chests": [],
    "guards": [],
    "stairs": [
      {
        "to": "far2"
      }
    ]
  },
  "far3": {
    "id": "far3",
    "name": "Bell Loft",
    "label": "Far Tower · 3F (roof)",
    "rows": [
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~....................~~~~~~~",
      "~~~~~~~....................~~~~~~~",
      "~~~~~~~....................~~~~~~~",
      "~~~............................~~~",
      "~~~............................~~~",
      "~~~........*##########*........~~~",
      "~~~........#..........#........~~~",
      "~~~........#..........#........~~~",
      "~~~........#==========#........~~~",
      "~~~........#==========#........~~~",
      "~~~........#..........#........~~~",
      "~~~........#..........#........~~~",
      "~~~........*####.#####*........~~~",
      "~~~............................~~~",
      "~~~............................~~~",
      "~~~.............S..............~~~",
      "~~~............................~~~",
      "~~~*............v.............*~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~"
    ],
    "signs": [
      "Far Tower roof. (Scaffolding: contents to come.)"
    ],
    "chests": [],
    "guards": [],
    "stairs": [
      {
        "to": "far2"
      }
    ]
  }
};
