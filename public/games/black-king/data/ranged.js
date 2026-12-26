// ranged.js: aiming, charging and chaining numbers. Metres, seconds, degrees.
// Read at use time, so the debug panel can edit these objects live.
export const AIM = {
  cone: 8,          // degrees either side of the look that a quick shot picks a target in
  reach: 45,        // m: quick shots lock on or pick targets up to this far
  maxRange: 80,     // m the camera ray is traced when nothing is under the crosshair
  assistReach: 14,  // m a follow-up shot looks for an enemy in the air (`assist` in data/weapons/bow.js)
  muzzleUp: 1.3,    // m above her feet where shots start (chest height)
  largeBlast: 1.5   // blast factor on enemies with `large: true` in data/enemies.js
};

// Over-the-shoulder camera for aiming. The sim uses the same numbers to find the camera ray.
export const AIM_CAM = {
  dist: 3.2,   // m behind her head
  side: 0.7,   // m to her right
  fov: 38      // vertical field of view, degrees (the normal one is in data/visuals.js)
};

// Charging. Weapon charge numbers are in data/weapons/*.js (move.charge).
export const CHARGE = {
  turnRate: 4,   // how fast a charging ball turns to its target (blend per second)
  airSink: 3     // m/s the ball's air charge falls at most
};

// Moves and chains.
export const MOVES = {
  chainOpen: 0.35,       // s after a recovery that a chain press still counts
  carryOpen: 0.7,        // s after a swap in the middle of a string that the string can go on
  carryStartup: 0.55,    // start-up factor of the first move after such a swap
  behindGap: 0.9,        // m beyond the target's radius where a `behind` move puts her
  knockLift: 4,          // lift (m/s) that knocks an enemy down (thrown, blast or sweep)
  dazeFactor: { rook: 0.5 }   // daze time factor by enemy type (rooks take half)
};
