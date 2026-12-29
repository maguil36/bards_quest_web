// links.js: openings a move leaves on an enemy, Links that cash them, and dazes. Tables: data/links.js.
import { LINK, LINKS } from '../data/links.js';
import { MOVES } from '../data/ranged.js';
import { addRage } from './rage.js';

// Rooks and bishops never enter 'launched' or 'dazed' (their brains ignore those states). A daze only sets dazeTime.
const STUN_EXEMPT = new Set(['rook', 'bishop']);
export const stateExempt = (e) => STUN_EXEMPT.has(e.type);

const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });

// The Link a hit from `weapon` cashes on this enemy, or null. `{ name, from }`.
export function linkFor(world, e, weapon) {
  const o = e.opening;
  if (!o || world.time > o.until || o.weapon === weapon) return null;
  const name = LINKS[weapon] && LINKS[weapon][o.kind];
  return name ? { name, from: o.weapon } : null;
}

// A Link landed: the opening is used up, she gains Rage, and the event is emitted.
export function cashLink(world, e, to, link) {
  e.opening = null;
  addRage(world, LINK.rage, e);
  emit(world, 'link', { name: link.name, enemyId: e.id, from: link.from, to });
}

// A move that landed with `opens`: leave the opening, and daze the enemy when the opening is a daze.
export function openEnemy(world, e, def, weapon) {
  if (!def.opens || e.state === 'dead') return;
  const daze = def.opens === 'dazed' ? def.daze || 0 : 0;
  e.opening = { kind: def.opens, weapon, until: world.time + Math.max(LINK.time, daze) };
  if (daze > 0) dazeEnemy(world, e, daze);
}

// Dazes an enemy for `seconds` (a rook for half of that). The enemy's brain runs the state's update and its end.
export function dazeEnemy(world, e, seconds) {
  if (e.state === 'dead' || e.state === 'abused') return;
  e.dazeTime = seconds * (MOVES.dazeFactor[e.type] ?? 1);
  if (stateExempt(e)) return;
  e.state = 'dazed';
  e.stateTime = 0;
}
