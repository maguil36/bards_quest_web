// waves.js: the demo's pawn waves. Each wave is a list of { type, count }.
export const WAVES = [
  [{ type: 'pawn', count: 3 }],
  [{ type: 'pawn', count: 5 }],
  [{ type: 'pawn', count: 8 }],
  [{ type: 'pawn', count: 10 }],
  [{ type: 'pawn', count: 12 }]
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
export const SCENARIO_ABUSE_CLIPS = 3;
export const SCENARIO_GROUP = { weapon: 3, rage: 3, panic: 6, distance: 6 };
