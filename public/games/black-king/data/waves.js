// waves.js: the demo's waves. Each wave is a list of { type, count }. Each new enemy type arrives on its own first.
// A leadPawn is a sword pawn with a crown and more health: when it dies, its squad may panic (sim/squad.js).
export const WAVES = [
  [{ type: 'pawn', count: 3 }],
  [{ type: 'leadPawn', count: 1 }, { type: 'pawn', count: 4 }],
  [{ type: 'leadPawn', count: 1 }, { type: 'pawn', count: 7 }],
  [{ type: 'shieldPawn', count: 2 }, { type: 'leadPawn', count: 1 }, { type: 'pawn', count: 3 }],
  [{ type: 'rangedPawn', count: 2 }, { type: 'leadPawn', count: 1 }, { type: 'pawn', count: 4 }],
  [{ type: 'rook', count: 1 }, { type: 'pawn', count: 5 }],
  [{ type: 'bishop', count: 1 }, { type: 'shieldPawn', count: 2 }, { type: 'pawn', count: 5 }],
  [{ type: 'rook', count: 1 }, { type: 'bishop', count: 1 }, { type: 'shieldPawn', count: 2 }, { type: 'rangedPawn', count: 2 }, { type: 'pawn', count: 6 }]
];

export const WAVE_TIMING = {
  maxActive: 12,       // enemies alive at once; the rest wait in the queue
  spawnGap: 0.3,       // s between two spawns in a wave
  spawnMin: 12,        // m from her, ring inner radius
  spawnMax: 18,        // m from her, ring outer radius
  breakTime: 6,        // s between waves
  restartDelay: 2.5    // s after her death before the wave restarts
};

// Scenario data: abuse clips per weapon (the pool size in spec section 4) and the sizes of the test groups.
export const SCENARIO_ABUSE_CLIPS = 10;
export const SCENARIO_GROUP = { weapon: 3, rage: 3, panic: 6, distance: 6 };
