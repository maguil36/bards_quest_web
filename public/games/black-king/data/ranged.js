// ranged.js: aiming and shooting numbers shared by the bow and the RPG. Metres, seconds, degrees.
// Read at use time, so the debug panel can edit this object live.
export const AIM = {
  hold: 0.2,        // s heavy must be held before aim mode starts. A shorter press is a normal H1
  walk: 0.4,        // walking speed factor while aiming
  chargeTime: 1.0,  // s of aim for a full charge (bow)
  chargeDamage: 3,  // damage factor at a full charge (bow)
  cone: 8,          // degrees either side of the look that a quick shot picks a target in
  reach: 45,        // m: quick shots lock on or pick targets up to this far
  maxRange: 80,     // m the camera ray is traced when nothing is under the crosshair
  muzzleUp: 1.3,    // m above her feet where shots start (chest height)
  largeBlast: 1.5   // blast factor on enemies with `large: true` in data/enemies.js
};

// Over-the-shoulder camera for aiming. The sim uses the same numbers to find the camera ray.
export const AIM_CAM = {
  dist: 3.2,   // m behind her head
  side: 0.7,   // m to her right
  fov: 38      // vertical field of view, degrees (the normal one is in data/visuals.js)
};
