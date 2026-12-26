// tuning.js: every global number. Metres, seconds, health points. The debug panel edits this object live.
export const TUNING = {
  player: {
    hp: 100, radius: 0.4, height: 1.7, runSpeed: 7.5, accel: 60, airAccel: 25, turnRate: 14,
    jumpSpeed: 9, gravity: 24, maxFall: 40, fallDamageSpeed: 20, fallDamagePerSpeed: 2.5, softLandWindow: 0.25,
    surfaceTouch: 0.35, surfaceTurnTime: 0.35, wallTowards: 0.3, wallPushTime: 0.25, wallPush: 5,
    riseSpeed: 6.5, riseAccel: 60, riseDelay: 0.18, glideSpeed: 2,
    blockWalk: 0.35, flySpeed: 11, hurtTime: 0.35, hurtInvuln: 0.5
  },
  input: { buffer: 0.15, doubleTap: 0.25 },
  avenge: {
    parryWindow: 0.25, repressLockout: 0.15, blockFactor: 0.2, blockArc: 300, blockPush: 3,
    aimRange: 6, shotAimRange: 15, counterFactor: 2, counterTime: 1.2
  },
  ninja: { speed: 1.9, accel: 1.5, turnRate: 30, arc: 240 },
  dodge: { time: 0.35, speed: 16, perfectWindow: 0.18, counterTime: 1, recover: 0.15 },
  abuse: { brokenAt: 0.2, range: 3, heal: 3, rage: 12, antagonizedFactor: 2 },
  rage: {
    max: 100, damageMax: 1.5, attackSpeedMax: 1.3, swapSpeedMax: 2, idleBefore: 6, idleDrain: 1,
    invincibleDrain: 15, healPerSecond: 50, healPerRage: 0.5
  },
  anthem: { full: 1500 },
  antagonize: { range: 25, speed: 1.3, damage: 1.5, cooldownFactor: 0.5 },
  arena: { half: 40, wallHeight: 24, killY: -15 }
};
