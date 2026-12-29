// autoTarget.js: the enemy her next attack would go for, for the health vial over its head (ui/vials.js). Reads only.
import { WEAPONS } from '../data/weapons.js';
import { pickTarget } from './targeting.js';
import { aimedEnemy } from './ranged.js';
import { findEnemy } from './common.js';

const alive = (e) => !!e && e.state !== 'dead' && e.state !== 'abused' && e.hp > 0;

// The lock first, then whom the swing in progress goes for, then whom a light press now would pick. With the bow or
// the RPG that is the enemy in the crosshair, else the one within reach of a swing with it. Null when there is none.
export function autoTarget(world) {
  const p = world.player, w = WEAPONS[p.weapon];
  if (p.state === 'dead' || p.state === 'abuse' || !w) return null;
  const lock = findEnemy(world, p.lockId);
  if (alive(lock)) return lock;
  const now = p.attack && !p.attack.charging ? findEnemy(world, p.attack.target) : null;
  if (alive(now)) return now;
  if (w.ranged) {
    const seen = aimedEnemy(world);
    if (alive(seen)) return seen;
  }
  const s = w.start, key = w.ranged ? (p.grounded ? s.heavy : s.airHeavy) : (p.grounded ? s.light : s.airLight);
  return pickTarget(world, w.moves[key].reach);
}
