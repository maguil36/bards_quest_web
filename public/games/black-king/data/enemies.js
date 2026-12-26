// enemies.js: one entry per enemy type. Read at use time, so the debug panel can edit these live.
// `parry`: 'abuse' (instant Abuse), 'counter' (stagger) or 'reflect' (shot goes back).
// `attack`: 'melee' (uses an attack token from the melee pool) or 'ranged' (uses the separate shooter pool).
// Pawn-core types (pawn, shieldPawn, rangedPawn) also take `morale`, the squad rules and the shared states.
import { HEAVY_ENEMIES } from './enemies-heavy.js';

const PAWN_MORALE = { start: 70, scaredBelow: 30, rallyAt: 60, allyDied: -25, allyAbused: -40, hurt: -10, nearAlly: 1.5, regen: 1.5, groupSize: 3, nearRadius: 7 };

export const ENEMIES = {
  pawn: {
    hp: 100, radius: 0.4, height: 1.6, speed: 4.5, fleeSpeed: 6.5, damage: 12, range: 1.9, windup: 0.5, strike: 0.15,
    recover: 0.7, cooldown: [1.2, 2.6], circleRadius: [4, 6.5], parry: 'abuse', attack: 'melee', advanceFactor: 1,
    moves: 'pawn',          // move set: PAWN_MOVE_SETS in data/enemyAI.js
    morale: { ...PAWN_MORALE }
  },
  shieldPawn: {
    hp: 100, radius: 0.45, height: 1.6, speed: 4.5, fleeSpeed: 6.5, damage: 12, range: 1.9, windup: 0.5, strike: 0.15,
    recover: 0.7, cooldown: [1.4, 2.8], circleRadius: [4, 6.5], parry: 'abuse', attack: 'melee',
    moves: 'shieldPawn',
    shield: 6,              // shield hits (a light costs 1, a heavy 2) from the front before it breaks
    advanceFactor: 0.45,    // slow walk behind the shield
    chargeFactor: 1.5,      // enraged: charges behind the shield
    breakStagger: 1,        // s standing still after the shield breaks
    breakMorale: -15,       // morale lost when the shield breaks
    braveScaredBelow: 15,   // after a break it panics only below this morale
    morale: { ...PAWN_MORALE }
  },
  rangedPawn: {
    hp: 70, radius: 0.4, height: 1.6, speed: 4.5, fleeSpeed: 6.5, damage: 8, range: 1.9, windup: 0.6,
    recover: 0.7, cooldown: [1.6, 3], circleRadius: [10, 16], parry: 'reflect', attack: 'ranged', advanceFactor: 1,
    standoff: [10, 16],     // m from her it likes to hold
    minRange: 10,           // closer than this and it backs off
    maxRange: 16,           // farther than this and it moves in
    enragedStandoff: 6,     // enraged: closes to this distance
    shots: 3,               // burst size
    shotGap: 0.25,          // s between shots in a burst
    enragedGapFactor: 0.5,  // enraged: shots come this many times faster
    shotDamage: 8,
    shotSpeed: 22,          // m/s
    shotType: 'blaster',
    muzzle: 1.3,            // m above its feet where the shot starts
    lead: 0.65,             // fraction of the flight time she is led by her velocity
    morale: { ...PAWN_MORALE }
  },
  ...HEAVY_ENEMIES
};

// Melee attackers holding a token at once (an antagonized one may take one more), and ranged shooters at once.
export const MAX_ATTACKERS = 2;
export const MAX_SHOOTERS = 2;
