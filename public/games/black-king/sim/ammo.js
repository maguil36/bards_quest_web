// ammo.js: how many shots she has left of each limited weapon (bow arrows, RPG rockets). The list is made the first
// time it is read, full. A fraymotif never uses ammo. Weapons not in AMMO (data/ranged.js) have no limit.
import { AMMO } from '../data/ranged.js';
import { emit } from './common.js';

// Her ammo table, made full when it is first needed.
function table(p) {
  if (!p.ammo) p.ammo = { ...AMMO };
  return p.ammo;
}

// Arrows lying in the arena take room from the bow's maximum.
const stuckCount = (world) => (world.stuck ? world.stuck.length : 0);

function emitAmmo(world, weapon, left) {
  emit(world, 'ammo', { weapon, left });
}

// Shots left of a weapon for her, or Infinity when it has no ammo.
export function ammoOf(p, weapon) {
  if (AMMO[weapon] === undefined) return Infinity;
  return table(p)[weapon];
}

// True when she can fire: some ammo is left, a fraymotif runs, or the weapon has no ammo.
export function hasAmmo(world, weapon) {
  if (AMMO[weapon] === undefined || world.motif) return true;
  return ammoOf(world.player, weapon) > 0;
}

// Takes n shots off (never below 0). Nothing is taken during a fraymotif.
export function spendAmmo(world, weapon, n = 1) {
  if (AMMO[weapon] === undefined || world.motif) return;
  const t = table(world.player);
  t[weapon] = Math.max(0, t[weapon] - n);
  emitAmmo(world, weapon, t[weapon]);
}

// Adds n shots, up to the maximum. For the bow the maximum counts the arrows lying in the arena too.
export function addAmmo(world, weapon, n) {
  if (AMMO[weapon] === undefined) return;
  const t = table(world.player);
  const cap = AMMO[weapon] - (weapon === 'bow' ? stuckCount(world) : 0);
  const next = Math.max(t[weapon], Math.min(cap, t[weapon] + n));
  if (next === t[weapon]) return;
  t[weapon] = next;
  emitAmmo(world, weapon, next);
}

// Everything full again. With arrows false (a break between waves) the bow stays as it is, and the arrows in the
// arena stay where they are. Announces each weapon that changed.
export function refillAmmo(world, { arrows = true } = {}) {
  const t = table(world.player);
  for (const weapon of Object.keys(AMMO)) {
    if (weapon === 'bow' && !arrows) continue;
    if (t[weapon] !== AMMO[weapon]) {
      t[weapon] = AMMO[weapon];
      emitAmmo(world, weapon, t[weapon]);
    }
  }
  if (arrows) world.stuck = [];
}
