// feller.js: what the axe does that no other weapon does. Its big chops cut a notch into one enemy, and the third fells it:
// a small one is thrown, a rook or a bishop comes down and lies open for a while (docs/game-black-king-feel.md section 7).
import { add, sub, scale, flat, len } from './vec.js';
import { TUNING } from '../data/tuning.js';
import { isAnchor } from './tow.js';

const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });

// More damage on a rook or bishop that lies felled.
export const felledFactor = (world, e) => ((e.felledUntil || 0) > world.time ? TUNING.feller.open : 1);

// A chop that cuts `n` notches has landed on a living enemy.
export function cutNotch(world, e, n, knockFrom) {
  const F = TUNING.feller;
  if ((e.felledUntil || 0) > world.time) return;   // it is down already
  e.notches = Math.min(F.notches, (e.notches || 0) + n);
  emit(world, 'notch', { enemyId: e.id, n: e.notches });
  if (e.notches < F.notches) return;
  e.notches = 0;
  if (isAnchor(e)) {
    e.felledUntil = world.time + F.time;
    e.dazeTime = F.time * 2;   // their brains cut every daze in half
    e.state = 'dazed';
    e.stateTime = 0;
  } else {
    const d = flat(sub(e.pos, knockFrom), e.up), l = len(d);
    e.vel = add(l > 1e-6 ? scale(d, F.knock / l) : scale(e.facing, -F.knock), scale(e.up, F.lift));
    e.state = 'launched';
    e.stateTime = 0;
  }
  emit(world, 'felled', { enemyId: e.id, big: isAnchor(e) });
}
