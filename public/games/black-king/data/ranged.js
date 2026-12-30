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
  holdFor: 0.3,          // s heavy is held before the axe's first chop turns into the throw
  toHand: 0.22,          // s after an empty weapon's last shot (or the throw) that her hands take over
  lost: 0.5,             // s the one she runs round does not turn to her
  knockLift: 4,          // lift (m/s) that knocks an enemy down (thrown, blast or sweep)
  dazeFactor: { rook: 0.5, bishop: 0.5 }   // how much of a move's daze the big ones take
};

// Ammo: shots she carries per limited weapon (weapons not listed have no limit). Bow arrows that lie in the arena count too.
export const AMMO = { rpg: 6, bow: 12 };

// Picking up an arrow: m from her chest or her feet.
export const PICKUP = { reach: 2.4 };

// The player's blast: the one that takes the damage is knocked hard, the others in radius less. Every enemy in the blast
// that is still standing and not broken staggers about (confused) for `confuse` s, or `confuseBig` s for rooks and bishops.
export const BLAST = { knock: 13, lift: 8, nearKnock: 10, nearLift: 6, confuse: 3.5, confuseBig: 1.4 };

// A confused enemy: a random heading that changes every `stepMin` to `stepMax` s, at `walk` of its walking speed, with
// stops (`stopChance`). Within `swingRange` m of another living enemy it swings at it once per `swingEvery` s.
export const CONFUSED = { stepMin: 0.4, stepMax: 0.9, walk: 0.4, stopChance: 0.3, swingRange: 1.8, swingEvery: 1.1, swingDamage: 8, swingKnock: 3 };
