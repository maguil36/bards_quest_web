// common.js: the few helpers most of the sim's files use.
import { ENEMIES } from '../data/enemies.js';
import { flat, len, scale } from './vec.js';

// Tells the listeners (render, sound, HUD, quests) what happened in this step.
export const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });

export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const clampTo = (x, lim) => clamp(x, -lim, lim);
export const planar = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);   // distance along the floor
export const alive = (e) => !!e && e.state !== 'dead' && e.hp > 0;
export const radiusOf = (e) => (ENEMIES[e.type] || ENEMIES.pawn).radius;
export const findEnemy = (world, id) => world.enemies.find((e) => e.id === id) || null;

// The direction of `vec` in the plane with the normal `up`, or null when it has none.
export function planeDir(vec, up) {
  const f = flat(vec, up), l = len(f);
  return l > 1e-6 ? scale(f, 1 / l) : null;
}

// Something done to the world between two steps (a page of the menu, or the comic page). The next step would clear its events
// before anybody has heard them, so they wait for it.
export function betweenSteps(world, fn) {
  const n = world.events.length, out = fn();
  world.startEvents.push(...world.events.splice(n));
  return out;
}
