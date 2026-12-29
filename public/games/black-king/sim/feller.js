// feller.js: what the axe does that no other weapon does. Its combos wound: the legs (slow), the arms (weak blows) or the
// armour (every weapon hurts it more). A wound lasts, works on rooks and bishops too, and all three at once bring anyone
// down for a while. Numbers: TUNING.wounds. Rules: docs/game-black-king-feel.md section 7.
import { add, sub, scale, flat, len, norm, v, copy } from './vec.js';
import { emit } from './common.js';
import { TUNING } from '../data/tuning.js';
import { isAnchor } from './tow.js';
import { applyStatus, clearStatus, hasStatus } from './statusEffects.js';

export const WOUNDS = ['legs', 'arms', 'armor'];

// More damage on one that lies felled.
export const felledFactor = (world, e) => ((e.felledUntil || 0) > world.time ? TUNING.wounds.open : 1);

// With hurt legs it does not leap or charge.
export const isLame = (e) => hasStatus(e, 'legs');

// A combo of the axe has landed on a living enemy: the wound starts, or starts over. True when it was the third kind.
export function wound(world, e, kind) {
  const W = TUNING.wounds;
  if (felledFactor(world, e) > 1) return false;   // it is down already
  applyStatus(world, e, { id: kind, duration: W.time, ...W[kind] });
  emit(world, 'wound', { enemyId: e.id, kind });
  if (!WOUNDS.every((k) => hasStatus(e, k))) return false;
  for (const k of WOUNDS) clearStatus(world, e, k);
  e.felledUntil = world.time + W.fell;
  e.dazeTime = W.fell * (isAnchor(e) ? 2 : 1);   // a rook's and a bishop's brain cut every daze in half
  e.state = 'dazed';
  e.stateTime = 0;
  emit(world, 'felled', { enemyId: e.id, big: isAnchor(e) });
  return true;
}

// Nail It: every wound it has starts over.
export function deepen(world, e) {
  for (const k of WOUNDS) if (hasStatus(e, k)) applyStatus(world, e, { id: k, duration: TUNING.wounds.time });
}

// The clean cut (combat.js applyMove): a blow of the axe that kills, fells or splits a shield carries the swing on.
// Once per move. The next swing starts sooner and reaches further (combat.js beginMove, updateAttack).
export function cleanCut(world, a, p, e) {
  if (a.clean) return;
  a.clean = true;
  p.cleanUntil = world.time + TUNING.cleanCut.time;
  emit(world, 'cleanCut', { enemyId: e.id, pos: copy(v(), e.pos) });
}

// Quake (X1, Clear Cut): on its first active step, the small enemies near the ground point 1.6 m ahead of her are
// shoved out of the way, whether the blow lands on anyone or not. The victim of the move is left to its own blow.
// damageEnemy is passed in: combat.js imports this file.
const QUAKE_REACH = 1.6;   // m ahead of her where the quake goes off
export function quake(world, a, p, r, damageEnemy) {
  const fwd = norm(flat(p.facing, p.up));   // planar: she is on whatever face she stands on
  const at = add(p.pos, scale(len(fwd) > 0 ? fwd : v(0, 0, -1), QUAKE_REACH));
  emit(world, 'quake', { pos: copy(v(), at), radius: r });
  const shoved = world.enemies.filter((e) => e.state !== 'dead' && e.hp > 0 && e.state !== 'abused' && !isAnchor(e)
    && e.id !== a.target && !a.victims.includes(e.id) && len(sub(e.pos, at)) <= r);
  for (const e of shoved) damageEnemy(world, e, { amount: 0, kind: 'throw', knock: 7, lift: 5, from: copy(v(), at), shield: 'split' });
}
