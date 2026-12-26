// enemies.js: one entry per enemy type. Read at use time, so the debug panel can edit these live.
// `parry`: 'abuse' (instant Abuse), 'counter' (stagger) or 'reflect' (shot goes back).
// `attack`: 'melee' (uses an attack token from the melee pool) or 'ranged' (uses the separate shooter pool).
// `weight`: against hers, for the whip in zero gravity. Without one it cannot be pulled: she is.
// `squad`: a pawn-core type (shared brain, squad rules). `leader`: its death frightens the squad near it (squad.js).
import { HEAVY_ENEMIES } from './enemies-heavy.js';

export const ENEMIES = {
  pawn: {
    weight: 0.5, hp: 100, radius: 0.4, height: 1.6, speed: 4.5, fleeSpeed: 6.5, damage: 12, range: 1.9, windup: 0.5, strike: 0.15,
    recover: 0.7, cooldown: [1.2, 2.6], circleRadius: [4, 6.5], parry: 'abuse', attack: 'melee', advanceFactor: 1,
    moves: 'pawn',          // move set: PAWN_MOVE_SETS in data/enemyAI.js
    squad: true
  },
  // A pawn that leads: its death scares the squad near it, and it gives orders (enemies/leadPawn.js).
  leadPawn: {
    weight: 0.8, hp: 160, radius: 0.45, height: 1.85, speed: 4.5, fleeSpeed: 6.5, damage: 12, range: 1.9, windup: 0.5, strike: 0.15,
    recover: 0.7, cooldown: [1.2, 2.6], circleRadius: [4, 6.5], parry: 'abuse', attack: 'melee', advanceFactor: 1,
    moves: 'pawn', squad: true, leader: true
  },
  shieldPawn: {
    weight: 0.7, hp: 100, radius: 0.45, height: 1.6, speed: 4.5, fleeSpeed: 6.5, damage: 12, range: 1.9, windup: 0.5, strike: 0.15,
    recover: 0.7, cooldown: [1.4, 2.8], circleRadius: [4, 6.5], parry: 'abuse', attack: 'melee',
    moves: 'shieldPawn',
    shield: 6,              // shield hits (a light costs 1, a heavy 2) from the front before it breaks
    advanceFactor: 0.45,    // slow walk behind the shield
    chargeFactor: 1.5,      // enraged: charges behind the shield
    breakStagger: 1,        // s standing still after the shield breaks
    squad: true
  },
  rangedPawn: {
    weight: 0.45, hp: 70, radius: 0.4, height: 1.6, speed: 4.5, fleeSpeed: 6.5, damage: 8, range: 1.9, windup: 0.6,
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
    squad: true
  },
  ...HEAVY_ENEMIES
};

// Melee attackers holding a token at once (an antagonized one may take one more), and ranged shooters at once.
export const MAX_ATTACKERS = 2;
export const MAX_SHOOTERS = 2;
