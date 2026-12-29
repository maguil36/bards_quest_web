// feller.js: what the axe does that no other weapon does. Its big chops cut a notch into one enemy, and the third fells it:
// a small one is thrown, a rook or a bishop comes down and lies open for a while (docs/game-black-king-feel.md section 7).
import { add, sub, scale, flat, len, norm, v, copy } from './vec.js';
import { TUNING } from '../data/tuning.js';
import { isAnchor } from './tow.js';

const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });

// More damage on a rook or bishop that lies felled.
export const felledFactor = (world, e) => ((e.felledUntil || 0) > world.time ? TUNING.feller.open : 1);

// A chop that cuts `n` notches has landed on a living enemy. True when it felled it.
export function cutNotch(world, e, n, knockFrom) {
  const F = TUNING.feller;
  if ((e.felledUntil || 0) > world.time) return false;   // it is down already
  e.notches = Math.min(F.notches, (e.notches || 0) + n);
  emit(world, 'notch', { enemyId: e.id, n: e.notches });
  if (e.notches < F.notches) return false;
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
  return true;
}

// The clean cut (combat.js applyMove): a blow of the axe that kills, fells or splits a shield carries the swing on. Once per
// move. The next swing starts sooner and reaches further (combat.js beginMove, updateAttack).
export function cleanCut(world, a, p, e) {
  if (a.clean) return;
  a.clean = true;
  p.cleanUntil = world.time + TUNING.cleanCut.time;
  emit(world, 'cleanCut', { enemyId: e.id, pos: copy(v(), e.pos) });
}

// Quake (X1, Clear Cut): on its first active step, the small enemies near the ground point 1.6 m ahead of her are shoved
// out of the way, whether the blow lands on anyone or not. The victim of the move is left to its own blow. damageEnemy is
// passed in: combat.js imports this file.
export const QUAKE_REACH = 1.6;   // m ahead of her where the quake goes off
export function quake(world, a, p, r, damageEnemy) {
  const fwd = norm(flat(p.facing, p.up));   // planar: she is on whatever face she stands on
  const at = add(p.pos, scale(len(fwd) > 0 ? fwd : v(0, 0, -1), QUAKE_REACH));
  emit(world, 'quake', { pos: copy(v(), at), radius: r });
  const shoved = world.enemies.filter((e) => e.state !== 'dead' && e.hp > 0 && e.state !== 'abused' && !isAnchor(e)
    && e.id !== a.target && !a.victims.includes(e.id) && len(sub(e.pos, at)) <= r);
  for (const e of shoved) damageEnemy(world, e, { amount: 0, kind: 'throw', knock: 7, lift: 5, from: copy(v(), at), shield: 'split' });
}
