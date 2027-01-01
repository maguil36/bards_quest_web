// hands.js: her bare hands, the eighth specibus. She never picks it while every weapon is there. When the one she holds is out
// of ammo or stuck in someone (the thrown axe, throwAxe.js), the game puts her on it, and as long as anything is missing
// it can be picked like the others. What is missing is locked until she has it back, and then she holds it again.
// A weapon needs her hands: with a card of her sylladex in them (sylladex.js) every weapon is missing.
import { hasAmmo } from './ammo.js';
import { emit } from './common.js';
import { WEAPONS, WEAPON_ORDER, HAND } from '../data/weapons.js';
import { doSwap, carryOn, startMove } from './combat.js';
import { setState } from './player.js';
import { axeNear, axeVictim } from './throwAxe.js';

// Is there a card in her hands?
export const handsFull = (world) => !!world.sylladex?.deck.hand.length;

// Can she fight with it now (always true of her hands)?
export const ready = (world, id) => id === HAND || (!handsFull(world) && (id === 'axe' ? !world.axe : hasAmmo(world, id)));

// The weapon her hands stand in for: the one she holds if that is missing, else the first that is, or null.
export const handsFor = (world) => [world.player.weapon, ...WEAPON_ORDER].find((id) => !ready(world, id)) || null;

// The weapon she is on. Hands that only stand in for one are still that weapon: the game made that swap, not she.
export const onWeapon = (p) => (p.weapon === HAND && p.handFor) || p.weapon;

// She reaches for a weapon she cannot have now, and the HUD says why (null: by the wheel, whichever it was).
export const refuse = (world, weapon) => emit(world, 'locked', { weapon, why: handsFull(world) ? 'hands' : 'missing' });

// Can she hold this one now?
export const canHold = (world, id) => (id === HAND ? !!handsFor(world) : ready(world, id));

// The weapon `step` places on from `id`, past those she cannot hold.
export function cycle(world, id, step) {
  const list = [...WEAPON_ORDER, HAND].filter((x) => x === id || (WEAPONS[x] && canHold(world, x)));
  return list[(list.indexOf(id) + step + list.length) % list.length];
}

// Her weapon is gone in the middle of a string, which her hands go on with, or outside of one.
export function toHands(world) {
  const p = world.player;
  p.handFor = p.weapon;
  if (p.attack || p.chain) carryOn(world, HAND);
  else doSwap(world, HAND);
}

// Free, with nothing going on: her hands take over from a weapon that is missing, and give way to it when it is back. After
// a card they finish what they do with it first (CARDS.after), unless she attacks.
export function updateHands(world) {
  const p = world.player;
  if (p.state !== 'free') return;
  if (!ready(world, p.weapon)) toHands(world);
  else if (!p.buffer && world.time < (world.sylladex?.busyUntil ?? 0)) return;
  else if (p.weapon === HAND && p.handFor && !p.chain && ready(world, p.handFor)) {
    const id = p.handFor;
    p.handFor = null;
    doSwap(world, id);
  }
}

// The Abuse button beside the thrown axe (abuse.js): she has it back, and out of someone it comes with a blow.
export function takeAxe(world) {
  if (!axeNear(world)) return false;
  if (handsFull(world)) { refuse(world, 'axe'); return true; }
  const p = world.player, e = axeVictim(world);
  emit(world, 'axeTaken', { pos: { ...world.axe.pos } });
  if (p.attack && p.attack.charging) emit(world, 'chargeCancel', { weapon: p.attack.weapon });
  world.axe = null;
  p.attack = null;
  p.handFor = null;
  setState(p, 'free');
  if (p.weapon !== 'axe') doSwap(world, 'axe');
  if (e) startMove(world, 'X5', 'axe', { heavy: true, target: e });
  return true;
}
