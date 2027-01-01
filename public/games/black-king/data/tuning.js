// tuning.js: every global number. Metres, seconds, health points. The debug panel edits this object live.
export const TUNING = {
  player: {
    hp: 358,   // her health in the Switch game (CHARACTER_STATS.alexis in switch/battle/battleCombatData.js)
    radius: 0.4, height: 1.7, runSpeed: 7.5, accel: 60, airAccel: 25, turnRate: 14,
    jumpSpeed: 9, gravity: 24, maxFall: 40, fallDamageSpeed: 20, fallDamagePerSpeed: 2.5, softLandWindow: 0.25,
    surfaceTouch: 0.35, surfaceTurnTime: 0.28, wallTowards: 0.3, wallPushTime: 0.25, wallPush: 5,
    cornerTouch: 0.06, cornerWait: 0.12,   // m from a wall at which she walks up it; s before she can turn the next corner
    homeReach: 1.1, homeWait: 0.3, homeRise: 0.5,   // normal gravity comes back near the floor: m of her feet over it, s after a turn, m/s up at most
    glideSpeed: 2,
    blockWalk: 0.35, flySpeed: 11, hurtTime: 0.35, hurtInvuln: 0.5
  },
  input: { buffer: 0.15, doubleTap: 0.25 },
  // Zero gravity: tap = seconds between the two taps; the same double tap within stopWithin of a drift stops her.
  // level: a fall slower than this drifts level. kick: m/s off a wall or ceiling. catchSpeed: m/s toward a wall that makes her land on it.
  // rocket: how hard a rocket's recoil throws her back, as a share of her sprinting speed.
  drift: { tap: 0.3, stopWithin: 0.6, maxSpeed: 24, catchSpeed: 0.5, kick: 12, level: 4, rocket: 1 },
  // The whip's hold (sim/tow.js). Weights are in data/enemies.js; one without a weight cannot be moved. m, s, m/s.
  // yank: how fast it and she close on each other. trail: rope left to something small. swing: least rope round something big.
  // passBy: gap at which she flies past it. skim: she does not go lower than this while she hangs on.
  tow: {
    hookRange: 16, hookCone: 0.5, hookNear: 6, yank: 16, anchorPull: 18, trail: 2.6, swing: 4, passBy: 1.4, skim: 0.8, reelSpeed: 9, reelTime: 0.22, reelGap: 1.1,
    bowl: 9, flight: 1.2, scrapeSpeed: 3, scrapeEvery: 0.3, scrapeDamage: 4
  },
  disarm: { toss: 9, up: 8, stare: 0.55, pick: 0.45, speed: 1.35 },
  // The guard (sim/avenge.js). How long before a blow a click parries is each weapon's own (`guard` in data/weapons). parryTime: s the parry move
  // plays before the Abuse of a small enemy starts; parryStop: s of hit-stop on a parry. riposteRange: m within which a counter's
  // target must be. tell: s before a melee blow that the enemy glints red.
  avenge: {
    blockPush: 3, recoil: 4,
    parryTime: 0.3, parryStop: 0.05,
    counterFactor: 2, counterTime: 1.2, riposteRange: 6,
    tell: 0.4
  },
  // The guard meter (p.guard, 0 to 1). What a block, a rook's or bishop's blow and a shot take off it is in `parry`; what comes back a
  // second, `wait` s after the last. Empty, it breaks: she reels for `reel` s, and it stays down until the meter is at `back`.
  // counter: what a counter gives back; a parry fills it.
  guard: { regen: 0.3, wait: 0.7, reel: 0.9, back: 0.45, counter: 0.25 },
  // The guard: push toward the attacker and click light once it glints. She stands ready until the blow is due (`slack` s more).
  // Clicked within the weapon's guard.window of the blow it is a parry. Earlier it only blocks, which takes block, big (a rook's or bishop's
  // blow) or shot off the guard meter; the weapon's guard.cost takes the place of `block`, and the other two follow it. cone: degrees either side of the stick an attacker may be. arc: degrees she covers.
  // range: m. recover: s she stands there after the blow. shotLead: s before it arrives a shot can be answered.
  parry: { cone: 70, arc: 200, range: 9, slack: 0.15, recover: 0.22, shotLead: 0.4, block: 0.3, big: 0.5, shot: 0.1 },
  ninja: { speed: 1.9, accel: 1.5, turnRate: 30, arc: 240, rage: 2.5 },   // rage: what a second of it costs
  // Whom an attack goes for (sim/targeting.js) and how it closes in (sim/attackMotion.js). stick: how far the stick must be
  // pushed to point at someone, cone: degrees round it. extra: m past a move's reach it still finds one. keep: m past the
  // reach within which she stays on the same one. height, airHeight: m above or below her. turnCost: what someone behind her costs.
  // lunge: factor on every lunge. chase: m more to one out of reach,
  // less for a long weapon (reach and chase together stay under chaseTo). airRise, flyHeight: m up or down an air attack closes.
  aim: { stick: 0.35, cone: 65, extra: 4.5, keep: 1.5, height: 3.5, airHeight: 9, heightCost: 0.8, turnCost: 0.25, lunge: 1.3, chase: 2.6, chaseTo: 6, airRise: 2.5, flyHeight: 8 },
  // Timing (sim/flow.js). damage: more for each clean blow in a row, up to max. sloppy: a mashed move's damage. quick: factor on the wait
  // after a clean press. wait: s more after a mashed one. fade: s without an attack until it is gone.
  flow: { max: 5, damage: 0.06, sloppy: 0.65, quick: 0.4, wait: 0.16, fade: 2.5 },
  // Someone struck in the air by her in the air: s it hangs there, its share of gravity meanwhile, and m/s up from the blow.
  // keep: s the knives hold one still in the air after each blow (a weapon with `keeps`).
  air: { float: 0.55, floatGravity: 0.3, juggle: 1.4, keep: 0.7 },
  // The axe's wounds (sim/feller.js). time: s one lasts. legs: its speed; arms: its damage; armor: the damage it takes, from every
  // weapon. All three at once: it is down for `fell` s and takes `open` times the damage.
  wounds: { time: 10, legs: { speed: 0.5 }, arms: { damage: 0.5 }, armor: { taken: 1.5 }, fell: 3, open: 1.5 },
  // The thrown axe (sim/throwAxe.js). speed: m/s. range: m it flies. radius: m around it that it hits. wait: s before she can take it back.
  axe: { speed: 26, range: 18, radius: 0.55, wait: 0.2, spin: 22 },
  // The axe's clean cut (sim/feller.js): a blow that kills, fells or splits a shield carries the swing on. For time s after
  // it, the next swing starts in startup x its own, reaches reach m further, and chases reach m further.
  cleanCut: { time: 1.2, startup: 0.5, reach: 3 },
  // Every weapon's damage: a move's number (data/weapons/<id>.js) x base x the weapon's own `power` x Rage.
  weapon: { base: 0.5 },
  // The dodge, on Shift while Tempest Tonic runs. She dodges every attack under way when she sets off (from the start of its
  // wind-up, no red glint needed, whichever way she faces) and every one that begins before she is on her feet again
  // (the dodge and its wait). Such an attack cannot hurt her until it is over, and it counts once, when its first
  // blow has gone by.
  // shotPast: m from her a shot must have been going to pass. shotLead: s before it arrives a shot in the air can be
  // dodged. holds: s an attack she dodged stays harmless at most. cost: Rage for each dodge.
  dodge: {
    time: 0.35, speed: 16, perfectWindow: 0.18, counterTime: 1, recover: 0.15, shotPast: 1.2, shotLead: 1, holds: 4,
    cost: 3
  },
  // reel: s a freshly broken enemy staggers about, confused. Then it fights on, still broken, so it can be Abused at any time.
  // loops: how often mashing may repeat the middle of an Abuse. loopRage: Rage for each repeat. motifRate: how much faster
  // an Abuse plays while a fraymotif counts down. skip: no press by the end of the first round (about 2 s) and it goes to `before` s
  // ahead of its last blow, and ends `after` s behind it. overkill: the number on the screen, for show.
  // spare: the share of its health that the move which breaks an enemy leaves it (sim/combat.js damageEnemy).
  abuse: { brokenAt: 0.2, spare: 0.1, reel: 5, range: 3, rage: 4, antagonizedFactor: 2, loops: 4, loopRage: 1.5, motifRate: 1.6, lastHitstop: 0.12, skip: { before: 0.3, after: 0.5 },
    overkill: { hit: 180, grow: 0.35, mash: 37, last: 2400, lastPerLoop: 0.6 } },
  // calm: the share of any Rage gain that an enemy gives while she has not enraged it. idleBefore: s without hitting an enemy until
  // the bar fades, by idleDrain a second.
  // invincibleDrain: Rage a second, as much as Annihilate's blade takes (RITARDANDO.bladeDrain).
  rage: {
    max: 100, damageMax: 4, attackSpeedMax: 1.5, swapSpeedMax: 2, calm: 0.25, idleBefore: 10, idleDrain: 2,
    invincibleDrain: 7, healPerSecond: 50, healPerRage: 0.5
  },
  anthem: { full: 1500 },
  antagonize: { range: 25, speed: 1.3, damage: 1.5, cooldownFactor: 0.5 },
  arena: { half: 64, wallHeight: 28, killY: -15 }   // the board is 128 m a side: 32 squares of 4 m. Its hills: data/field.js
};
