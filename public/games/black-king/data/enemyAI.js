// enemyAI.js: timings and steering numbers for enemy brains and projectiles. Metres, seconds, m/s, m/s².
// Read at use time, so the debug panel can edit these objects live.
export const ENEMY_STUN = { flinch: 0.35, launchedLanding: 0.4, deadRemove: 2, wobbleSpeed: 10, enraged: 0.9 };

export const PAWN_AI = {
  accel: 30,               // m/s² toward the wanted velocity
  trait: [0.9, 1.1],       // per-pawn speed factor range, so they do not move in step
  orbitSpeed: 0.7,         // rad/s while circling
  circleSpeedFactor: 0.8,  // circling speed relative to the pawn's speed
  arc: 110,                // full strike arc in degrees, centred on facing (default; moves may set their own)
  strikeHeight: 2.5,       // max height difference for a strike to connect
  hopSpeed: 4.5,           // startled hop, m/s up
  scaredTime: 0.4,         // s of startle before fleeing
  fleeTime: 5,             // s of fleeing at least
  fleeFar: 14,             // m from her it runs to before it stops (when the arena allows)
  fleeMax: 8,              // s of fleeing at most, even if it is still near her
  fleeLead: 8,             // m ahead of the pawn to aim a flight step
  allyPull: 0.6,           // how much a flight leans toward the allies
  frightRadius: 30,        // m: a leader's death scares the squad within this
  frightSpread: 0.35,      // s: each pawn is scared a little apart from the others
  frightDrop: 2,           // s: a fright not acted on by then is dropped
  regroupTime: [3, 4.5],   // s cowering at a distance after the flight (halved while a lead pawn lives)
  regroupWalk: 4,          // s walking back to the group before it rallies anyway
  leaderRegroupFactor: 0.5,
  groupSize: 3,            // pawns regrouping within groupReach of each other that rally at once
  groupReach: 7,           // m
  regroupStop: 3,          // m from the group centre
  scatterMin: 18,          // m from her when scattering
  scatterMax: 22,
  scatterArrive: 1.5,      // m: a scatter point counts as reached
  scatterWait: 1.5,        // s to stand at a scatter point
  rallyTime: 0.4,          // s of shouting after a rally
  unreachTime: 1.5,        // s she must stay unreachable before pawns scatter
  unreachHeight: 4,        // m: above this she counts as out of reach
  unreachUp: 0.9,          // her up.y below this counts as a wall or ceiling
  track: 6,                // rad/s a windup turns toward her (a move may set its own)
  trackStop: 0.12,         // s before the strike that the turn stops
  chaseSpeed: 9,           // m/s a winding-up pawn closes in on her (faster than her walk, so sideways is not enough)
  chaseHold: 0.75,         // it keeps this fraction of its reach from her while it winds up
  runDistance: 9,          // m: a circling pawn farther than this runs
  runFactor: 1.7           // speed factor while running
};

// Lead pawn orders. Seconds; distances in m.
export const LEAD_AI = {
  orderFirst: 4,           // s before its first order
  orderEvery: [5, 7],      // s between orders
  orderAt: 0.6,            // s into the order act when the order is given
  lineR: 8.5,              // m from her: where the lead pawn waits, behind its pawns
  orderTime: { surround: 4, rush: 3, cover: 5, hold: 3 },   // how long each order lasts, s
  holdR: 8,                // m: where everyone waits during a hold
  holdChance: 0.25         // chance an order is a hold
};

// Timid pawns (pawn, shieldPawn; not antagonized). Metres and seconds.
export const NERVE = {
  keep: [5.5, 7.5],        // m a pawn keeps from her while she faces it (drawn per pawn at spawn)
  backAt: 4.5,             // m: closer than this while she faces it, it backs away (walking speed, facing her)
  openAngle: 75,           // deg: she is "not minding" a pawn when her facing is this far off it
  creepTo: 3,              // m: it creeps in to this when she has an opening
  patience: [6, 9],        // s it waits for an opening before it attacks anyway (drawn per pawn at spawn)
  strafe: 0.35,            // rad/s it drifts round her while keeping its distance (slow)
  stopEvery: [2, 4],       // s between small stops while it drifts
  stop: [0.4, 0.9],        // s of a small stop
  surroundR: 5,            // m: the ring a surround order spreads the pawns on
  surroundCreep: 3.2,      // m: the pawn whose turn it is creeps in to this during a surround
  turn: 1                  // s between creep turns in a surround
};

// Pawn melee moves. Read at use time. Seconds and metres.
// windup: telegraph before the first hit (at least 0.4). strike: the live part, hits are checked during it.
// recover: after the last strike. lunge: metres she is carried forward over the strike. track: rad/s the turn
// toward her during windup. hits: strikes per use; combo has `gap` between them. feintAt: the turn stops here and the
// windup holds on to `windup`. leap: [min, max] metres, a jump that comes down on her; hitFrom: when its hit can land.
// knock: m/s pushed onto her when a bash lands.
export const PAWN_MOVES = {
  slash:  { windup: 0.5,  strike: 0.2,  recover: 0.6, damage: 12, reach: 1.9, arc: 110, lunge: 0.6, track: 6, hits: 1, gap: 0 },
  thrust: { windup: 0.6,  strike: 0.25, recover: 0.7, damage: 14, reach: 2.4, arc: 40,  lunge: 2.6, track: 6, hits: 1, gap: 0 },
  combo:  { windup: 0.45, strike: 0.15, recover: 0.6, damage: 8,  reach: 1.9, arc: 110, lunge: 0.4, track: 6, hits: 2, gap: 0.25 },
  spin:   { windup: 0.7,  strike: 0.25, recover: 0.6, damage: 12, reach: 2.0, arc: 360, lunge: 0,   track: 3, hits: 1, gap: 0 },
  leap:   { windup: 0.75, strike: 0.6,  recover: 0.7, damage: 16, reach: 1.9, arc: 360, lunge: 0,   track: 6, hits: 1, gap: 0, leap: [4, 7], hitFrom: 0.45 },
  feint:  { windup: 0.85, feintAt: 0.5, strike: 0.2, recover: 0.6, damage: 12, reach: 1.9, arc: 110, lunge: 0.6, track: 6, hits: 1, gap: 0 },
  bash:   { windup: 0.4,  strike: 0.2,  recover: 0.6, damage: 10, reach: 1.9, arc: 110, lunge: 0.4, track: 6, hits: 1, gap: 0, knock: 5 }
};

// Which moves each pawn type uses.
export const PAWN_MOVE_SETS = {
  pawn: ['slash', 'thrust', 'combo', 'spin', 'leap', 'feint'],
  shieldPawn: ['bash', 'slash']
};

// The move picker. Distances in m; angles by how far she is off the pawn's facing (cos: 1 in front, -1 behind).
export const PAWN_PICK = {
  jitter: 0.4,             // weights vary by up to this fraction, from world.rng
  asideCos: 0.5,           // she is beside the pawn below this cos (about 60 degrees off its front)
  behindCos: -0.3,         // and behind it below this one
  slashClose: 2.6,         // slash is favoured inside this distance
  thrustMin: 1.6,          // thrust range
  thrustMax: 3.6,
  comboMax: 2.4,           // combo inside this distance
  feintMax: 3,             // feint inside this distance
  leapMin: 4,              // leap range (also the leap move's own distances)
  leapMax: 7,
  spinAside: 4,            // spin weight when she is beside the pawn
  spinBehind: 6,           // and behind it
  spinFront: 0.25,         // spin weight in front
  weightHigh: 2,           // the favoured move's weight
  weightLow: 0.3,          // a move that does not suit the distance
  flankChance: 0.33,       // a token holder becomes the flanker, if there is none yet
  backoffChance: 0.7,      // pawns back off for a charged ball or RPG, with this chance each
  backoffTime: 0.6,        // s of backing off
  backoffRange: 9,         // m: pawns this close back off
  backoffSpeed: 4.5,       // m/s while backing off
  strikeGap: [0.25, 0.6],  // s between two strikes from different pawns
  whiffRecovery: 0.45      // her finisher counts as a whiff when its recovery is longer than this and it hit nothing
};

// Ranged pawn movement. Spacing uses the enemy's own standoff (data/enemies.js).
// Used by the enraged ring only (its old spacing).
export const RANGED_AI = {
  strafeOffset: 2,         // m of sideways drift in front of its spacing point, so it circles her
  strafeSpeed: 0.7,        // speed factor while strafing
  retreatSpeed: 1.25,      // speed factor while backing off from a close target
  // Cover (a calm shooter): a new spot every coverEvery s, 2.2 m behind an ally as seen from her.
  coverEvery: 0.6,
  behind: 2.2,             // m behind the ally
  coverMin: 7.5,           // m from her: the spot must be this far to count
  coverMax: 18,
  fallbackR: 15.5,         // m: with no ally, the spot is this far from her (14 to 17)
  fallbackArc: 100,        // deg: the spot is picked within this arc of where it stands, the farthest from her facing
  coverSpeed: 0.8,         // speed factor walking to a spot
  coverHere: 1.5,          // m: it counts as in cover this close to its spot
  sideStep: 1,             // m sideways out of cover when its ally is in the line of fire
  sideLine: 0.7,           // m: an ally this close to the line from it to her blocks the shot
  sideWait: 2,             // s before it may step aside again
  huntFace: 20,            // deg: she faces it this closely...
  huntClose: 2,            // m/s: ...and closes in faster than this (or she is within huntNear)
  huntNear: 7,             // m
  aimFace: 12,             // deg: she is aiming and faces it this closely
  noShot: 1                // s after being hunted before it may shoot
};

export const PROJECTILE = {
  radius: 0.15,            // default shot radius, m
  life: 3,                 // default seconds of flight
  hitHeight: 0.9,          // height of the body centre above the feet, m
  reflectFactor: 2         // a parried shot does this much more damage going back
};
