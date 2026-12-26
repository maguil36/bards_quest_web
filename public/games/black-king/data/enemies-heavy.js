// enemies-heavy.js: the rook and the bishop. Health, radius and height in metres or points; timings in seconds.
// Read at use time, so the debug panel can edit these objects live. data/enemies.js merges HEAVY_ENEMIES in.
export const HEAVY_ENEMIES = {
  rook: { hp: 400, radius: 0.9, height: 2.8, speed: 2, large: true, parry: 'counter', damage: 30, leader: true },
  bishop: { weight: 0.7, hp: 120, radius: 0.6, height: 2.5, speed: 6, parry: 'reflect', damage: 12, leader: true },
};

// Rook: large and slow. Not a squad member, but its death scares the pawns near it (leader). Heavy hits build stagger;
// a parry staggers it outright.
export const ROOK_AI = {
  walkSpeed: 2,            // m/s
  runSpeed: 5.5,           // m/s when enraged
  accel: 6,                // m/s² toward the wanted velocity
  runAccel: 14,            // m/s² when enraged
  turnRate: 1.2,           // rad/s facing turn
  runTurnRate: 3.5,        // rad/s facing turn when enraged
  windupTurnRate: 0.8,     // rad/s she may still turn while winding up
  strikeHeight: 3.2,       // m above or below its feet that a slam or sweep still reaches
  attackRange: 3.4,        // m: close enough to start a slam or sweep
  chargeMin: 7,            // m: a charge only starts beyond this distance
  chargeCooldown: [4, 6],  // s between charges
  slam: {
    windup: 1.0, strike: 0.15, recover: 0.8, damage: 30, reach: 2.4, arc: 120,
    shock: { radius: 2.5, damage: 10, time: 0.25, height: 0.9 }   // ground ring; she is safe above `height`
  },
  // Stomp: the slam with a longer telegraph. Its shock ring is the same.
  stomp: { windup: 0.7, strike: 0.15, recover: 0.8, damage: 30, reach: 2.4, arc: 120,
    shock: { radius: 2.5, damage: 10, time: 0.25, height: 0.9 } },
  sweep: { windup: 0.8, strike: 0.2, recover: 0.7, damage: 22, reach: 2.6, arc: 140 },
  // Backhand: the sweep, aimed at what is behind it.
  backhand: { windup: 0.6, strike: 0.2, recover: 0.7, damage: 22, reach: 2.6, arc: 140 },
  behindCos: -0.3,         // she is behind the rook below this cos of her bearing from its facing
  charge: { windup: 0.9, speed: 9, time: 0.5, damage: 24, reach: 0.8, recover: 1.0 },
  chainWindup: 0.6,        // enraged: the slam that follows a sweep winds up this fast
  kneel: 2,                // s kneeling at full stagger
  staggerMax: 100,
  staggerPerHeavy: 25,     // stagger per heavy hit
  staggerDecay: 15,        // stagger lost per second once quiet
  staggerQuiet: 2         // s without a heavy hit before stagger drains
};

// Bishop: stays in the backfield, floats, buffs allies and fires spells. Spells: bless, hex, bolt. Not a squad member,
// but its death scares the pawns near it (leader).
export const BISHOP_AI = {
  stationMin: 18,          // m from her, behind its allies
  stationMax: 24,
  behind: 3,               // m beyond the farthest ally
  bobAmp: 0.12,            // m
  bobSpeed: 1.6,           // rad/s
  hoverGain: 6,            // per second: how fast it corrects its height
  flyCd: [5, 8],           // s on the ground between flights
  flyFor: [3, 4],          // s circling over her
  flyHeight: [5, 7],       // m, height of the feet over the floor
  flyRadius: [4, 6],       // m from her while circling
  flySpeed: 7,             // m/s while circling
  flyTurn: 0.6,            // rad/s the circle turns
  takeoffTime: 0.5,        // s to climb
  landTime: 0.5,           // s to come down
  moveAccel: 8,            // m/s²
  moveSpeed: 6,            // m/s back to its station
  bearingRate: 0.5,        // rad/s the station bearing turns
  blinkRange: 5,           // m: she this close makes it blink away
  blinkTelegraph: 0.4,     // s
  blinkCooldown: 6,        // s
  blinkJitter: 0.4,        // rad: random change of bearing on a blink
  castGap: [1.6, 2.4],     // s between spells
  enragedRange: 8,         // m: an enraged bishop walks in to this distance
  enragedSpeed: 5,         // m/s
  enragedBoltGap: 0.9,     // s between bolts when enraged
  spells: {
    bless: { windup: 0.9, range: 12, count: 3, duration: 8, damage: 1.3 },
    hex: { windup: 0.7, speed: 7, turn: 2.0, life: 6, damage: 8, radius: 0.3, duration: 5, slow: 0.65, damageFactor: 0.75 },
    bolt: { windup: 0.6, enragedWindup: 0.4, speed: 16, damage: 12, life: 3, radius: 0.2 }
  }
};
