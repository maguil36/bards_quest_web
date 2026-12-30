// viewLine.js: what stands between her and the camera. clearView: the share (0 to 1) of the way from `focus` along
// `offset` that is free of hills and statues.
import { groundAt } from '../sim/ground.js';

const STEPS = 8, OVER = 0.3, MARGIN = 0.25, LEAST = 0.22;

export function clearView(world, focus, offset) {
  let free = 1;
  for (let i = 1; i <= STEPS; i++) {
    const k = i / STEPS;
    if (focus.y + offset.y * k < groundAt(world, focus.x + offset.x * k, focus.z + offset.z * k) + OVER) { free = (i - 1) / STEPS; break; }
  }
  const field = world.field;
  if (field) {
    const a = offset.x * offset.x + offset.z * offset.z;
    for (const s of field.statues) {
      if (a < 1e-6 || s.brokenAt !== null) continue;
      // Where the line goes into the statue's cylinder, seen from above.
      const ox = focus.x - s.x, oz = focus.z - s.z, r = s.r + MARGIN;
      const b = ox * offset.x + oz * offset.z, c = ox * ox + oz * oz - r * r;
      if (c <= 0) continue;   // she stands against it
      const disc = b * b - a * c;
      if (disc <= 0 || b >= 0) continue;
      const k = (-b - Math.sqrt(disc)) / a;
      if (k > 0 && k < free && focus.y + offset.y * k < groundAt(world, s.x, s.z) + s.h) free = k;
    }
  }
  return Math.max(LEAST, free);
}
