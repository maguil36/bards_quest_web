// tuning.js: every global number. Metres, seconds, health points. The debug panel edits this object live.
export const TUNING = {
  player: {
    hp: 100, radius: 0.4, height: 1.7, runSpeed: 7.5, accel: 60, airAccel: 25, turnRate: 14,
    jumpSpeed: 9, gravity: 24, maxFall: 40, fallDamageSpeed: 20, fallDamagePerSpeed: 2.5, softLandWindow: 0.25,
    surfaceTouch: 0.35, surfaceTurnTime: 0.35, wallTowards: 0.3, wallPushTime: 0.25, wallPush: 5,
    glideSpeed: 2,
    blockWalk: 0.35, flySpeed: 11, hurtTime: 0.35, hurtInvuln: 0.5
  },
  input: { buffer: 0.15, doubleTap: 0.25 },
  // Zero gravity: tap = seconds between the two taps; the same double tap within stopWithin of a drift stops her.
  // level: a fall slower than this drifts level. kick: m/s off a wall or ceiling. catchSpeed: m/s toward a wall that makes her land on it.
  drift: { tap: 0.3, stopWithin: 0.6, maxSpeed: 24, catchSpeed: 0.5, kick: 12, level: 4 },
  // The whip's hold (sim/tow.js). Weights are in data/enemies.js; one without a weight cannot be moved. m, s, m/s.
  // yank: how fast it and she close on each other. trail: rope left to something small. swing: least rope round something big.
  // passBy: gap at which she flies past it. skim: she does not go lower than this while she hangs on.
  tow: {
    hookRange: 16, hookCone: 0.5, hookNear: 6, yank: 16, anchorPull: 18, trail: 2.6, swing: 4, passBy: 1.4, skim: 0.8, reelSpeed: 9, reelTime: 0.22, reelGap: 1.1,
    bowl: 9, flight: 1.2, scrapeSpeed: 3, scrapeEvery: 0.3, scrapeDamage: 4
  },
  disarm: { toss: 9, up: 8, stare: 0.55, pick: 0.45, speed: 1.35 },
  avenge: {
    parryWindow: 0.25, repressLockout: 0.15, blockPush: 3, recoil: 4,
    aimRange: 6, shotAimRange: 15, counterFactor: 2, counterTime: 1.2,
    hurtGuard: 0.1,   // s after being hurt that a held guard comes up
    riposteTime: 0.9, riposteRange: 6,  // after a block: s in which an attack is a counter, m within which its target must be
    answerRange: 6,   // m: an enemy winding up this near is a blow on its way. A click behind the guard then waits for it
    tell: 0.4         // s before a melee blow that the enemy glints red. A tap 0.2 to 0.38 s after the glint is a parry
  },
  ninja: { speed: 1.9, accel: 1.5, turnRate: 30, arc: 240 },
  dodge: { time: 0.35, speed: 16, perfectWindow: 0.18, counterTime: 1, recover: 0.15 },
  // loops: how often mashing may repeat the middle of an Abuse. loopRage: Rage for each repeat. motifRate: how much faster
  // an Abuse plays while a fraymotif counts down. overkill: the number on the screen, for show.
  abuse: { brokenAt: 0.2, range: 3, heal: 3, rage: 12, antagonizedFactor: 2, loops: 4, loopRage: 1, motifRate: 1.6, lastHitstop: 0.12,
    overkill: { hit: 180, grow: 0.35, mash: 37, last: 2400, lastPerLoop: 0.6 } },
  rage: {
    max: 100, damageMax: 1.5, attackSpeedMax: 1.3, swapSpeedMax: 2, idleBefore: 6, idleDrain: 1,
    invincibleDrain: 15, healPerSecond: 50, healPerRage: 0.5
  },
  anthem: { full: 1500 },
  antagonize: { range: 25, speed: 1.3, damage: 1.5, cooldownFactor: 0.5 },
  arena: { half: 40, wallHeight: 24, killY: -15 }
};
