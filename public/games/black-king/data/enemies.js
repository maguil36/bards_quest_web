// enemies.js: one entry per enemy type. `parry`: 'abuse' (instant Abuse), 'counter' (stagger) or 'reflect' (shot goes back).
export const ENEMIES = {
  pawn: {
    hp: 100, radius: 0.4, height: 1.6, speed: 4.5, fleeSpeed: 6.5, damage: 12, range: 1.9, windup: 0.5, strike: 0.15,
    recover: 0.7, cooldown: [1.2, 2.6], circleRadius: [4, 6.5], parry: 'abuse',
    morale: { start: 70, scaredBelow: 30, rallyAt: 60, allyDied: -25, allyAbused: -40, hurt: -10, nearAlly: 1.5, regen: 1.5, groupSize: 3, nearRadius: 7 }
  }
};
export const MAX_ATTACKERS = 2;
