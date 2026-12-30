// ground.js: how high the floor is. The board is flat at y 0 but for the hills (data/field.js), which rise and sink as the
// fight goes on: world.field.hills[i].now is how much of hill i stands, 0 to 1 (sim/field.js moves it). Everything that
// lies, lands or walks on the floor asks here instead of taking y 0. The floor's shader works out the same heights
// (render/skaia/arena.js), so a change to `bump` goes there too.
import { HILLS } from '../data/field.js';
import { v } from './vec.js';

// The steepest a hill gets: m up for each m along. The curve of `bump` is 1.5 times as steep in its middle as on average.
export const STEEPEST = Math.max(...HILLS.map((h) => (1.5 * h.high) / (h.foot - h.top)));

// A hill's height at d m from its middle, as a share of the whole: 1 on the top, 0 at the foot, smooth between.
function bump(h, d) {
  if (d <= h.top) return 1;
  if (d >= h.foot) return 0;
  const t = (h.foot - d) / (h.foot - h.top);
  return t * t * (3 - 2 * t);
}

// Height of the floor at (x, z). Without a field (a made-up world in a test) it is flat.
export function groundAt(world, x, z) {
  const now = world.field && world.field.hills;
  if (!now) return 0;
  let y = 0;
  for (let i = 0; i < HILLS.length; i++) {
    const h = HILLS[i], k = now[i].now;
    if (k <= 0) continue;
    const dx = x - h.x, dz = z - h.z, d2 = dx * dx + dz * dz;
    if (d2 < h.foot * h.foot) y += h.high * k * bump(h, Math.sqrt(d2));
  }
  return y;
}

// The floor's normal at (x, z), written into out.
export function groundNormal(world, x, z, out = v()) {
  const e = 0.2;
  const dx = (groundAt(world, x - e, z) - groundAt(world, x + e, z)) / (2 * e);
  const dz = (groundAt(world, x, z - e) - groundAt(world, x, z + e)) / (2 * e);
  const l = Math.hypot(dx, 1, dz);
  out.x = dx / l; out.y = 1 / l; out.z = dz / l;
  return out;
}

// How far a point is above the floor under it. Negative inside a hill.
export const heightOver = (world, pos) => pos.y - groundAt(world, pos.x, pos.z);

// Puts a point on the floor under it, `over` m up. Changes it and gives it back.
export function toGround(world, pos, over = 0) {
  pos.y = groundAt(world, pos.x, pos.z) + over;
  return pos;
}
