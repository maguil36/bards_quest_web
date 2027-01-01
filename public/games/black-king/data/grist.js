// grist.js: the grist a broken statue bursts into (sim/grist.js). Enemies never drop grist: only the statues do. The types,
// their icons and how much of each she can hold (5000) are the Switch game's (switch/map/mapGrist.js).
export const GRIST = {
  pull: 5,             // m from her: from here it flies to her by itself
  take: 0.6,           // m from her middle at which it is hers
  wait: 0.45,          // s before a piece that has just burst out can fly to her
  accel: 70, fastest: 45,   // m/s^2 and m/s of a piece on its way to her: past her fastest run
  burst: { out: [1.5, 4.5], up: [5, 8] },   // m/s: how a broken statue throws them
  gravity: 20, bounce: 0.4, lies: 0.3,   // m over the floor that it lies
  most: 140,           // with this many on the board a statue drops one piece of each type instead
  // Per statue kind (data/field.js STATUES.kinds): [type, amount, pieces].
  drops: {
    pawn: [['build', 60, 6], ['marble', 20, 2], ['chalk', 10, 1]],
    rook: [['build', 120, 8], ['marble', 40, 3], ['ruby', 15, 1]],
    bishop: [['build', 100, 7], ['marble', 30, 3], ['amethyst', 20, 2]],
    knight: [['build', 100, 7], ['marble', 30, 3], ['cobalt', 15, 1]]
  }
};
