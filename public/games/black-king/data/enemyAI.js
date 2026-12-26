// enemyAI.js: timings and steering numbers for enemy brains and projectiles. Metres, seconds, m/s, m/s².
// Read at use time, so the debug panel can edit these objects live.
export const ENEMY_STUN = { flinch: 0.35, launchedLanding: 0.4, deadRemove: 2, wobbleSpeed: 10 };

export const PAWN_AI = {
  accel: 30,               // m/s² toward the wanted velocity
  trait: [0.9, 1.1],       // per-pawn speed factor range, so they do not move in step
  orbitSpeed: 0.7,         // rad/s while circling
  circleSpeedFactor: 0.8,  // circling speed relative to the pawn's speed
  arc: 110,                // full strike arc in degrees, centred on facing
  strikeHeight: 2.5,       // max height difference for a strike to connect
  hopSpeed: 4.5,           // startled hop, m/s up
  scaredTime: 0.4,         // s of startle before fleeing
  fleeTime: 3,             // s of fleeing before regrouping
  fleeLead: 8,             // m ahead of the pawn to aim a flight step
  allyPull: 0.6,           // how much a flight leans toward the allies
  aloneDrain: -6,          // morale per second with no ally within nearRadius (added to regen)
  loneDesperate: 6,        // s alone before a desperate attack
  regroupStop: 3,          // m from the group centre
  scatterMin: 18,          // m from her when scattering
  scatterMax: 22,
  scatterArrive: 1.5,      // m: a scatter point counts as reached
  scatterWait: 1.5,        // s to stand at a scatter point
  rallyTime: 0.4,          // s of shouting after a rally
  unreachTime: 1.5,        // s she must stay unreachable before pawns scatter
  unreachHeight: 4,        // m: above this she counts as out of reach
  unreachUp: 0.9           // her up.y below this counts as a wall or ceiling
};

// Ranged pawn movement. Spacing uses the enemy's own standoff (data/enemies.js).
export const RANGED_AI = {
  strafeOffset: 2,         // m of sideways drift in front of its spacing point, so it circles her
  strafeSpeed: 0.7,        // speed factor while strafing
  retreatSpeed: 1.25       // speed factor while backing off from a close target
};

export const PROJECTILE = {
  radius: 0.15,            // default shot radius, m
  life: 3,                 // default seconds of flight
  hitHeight: 0.9,          // height of the body centre above the feet, m
  reflectFactor: 2         // a parried shot does this much more damage going back
};
