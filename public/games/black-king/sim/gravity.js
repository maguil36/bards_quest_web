// gravity.js: gravity, collision with the arena box, and the gravity button (spec section 3).
// The arena is a box. Floor, ceiling and walls are planes at its faces. An actor stands on the face that
// matches its `up`. Upright actors are also held inside the walls. Attached actors can slide past a face's
// edge; then nothing holds them and they fall off (player.js kills them outside the arena).
import { TUNING } from '../data/tuning.js';
import { dot, flat, v } from './vec.js';

const AXES = ['x', 'y', 'z'];

// Writes the unit vector for axis k with sign s into out.
function setAxis(out, k, s) { out.x = 0; out.y = 0; out.z = 0; out[AXES[k]] = s; return out; }

// The axis and sign of the face `up` points out of (the largest component of up).
export function faceOf(up) {
  const ax = Math.abs(up.x), ay = Math.abs(up.y), az = Math.abs(up.z);
  const k = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2;
  return { k, s: up[AXES[k]] >= 0 ? 1 : -1 };
}

// Coordinate of the arena face that an inward normal along (k, s) stands on.
function faceCoord(k, s) {
  const h = TUNING.arena.half;
  if (k === 1) return s > 0 ? 0 : TUNING.arena.wallHeight;
  return s > 0 ? -h : h;
}

// Re-projects facing into the plane of up. Never leaves it zero.
export function reprojectFacing(p) {
  const f = flat(p.facing, p.up);
  if (f.x * f.x + f.y * f.y + f.z * f.z < 1e-8) return setPerpendicular(p.facing, p.up);
  p.facing.x = f.x; p.facing.y = f.y; p.facing.z = f.z;
  return normInPlace(p.facing);
}

// A unit vector perpendicular to up, written into out.
export function setPerpendicular(out, up) {
  const a = Math.abs(up.x) < 0.9 ? v(1, 0, 0) : v(0, 0, 1);
  const c = v(up.y * a.z - up.z * a.y, up.z * a.x - up.x * a.z, up.x * a.y - up.y * a.x);
  const l = Math.hypot(c.x, c.y, c.z) || 1;
  out.x = c.x / l; out.y = c.y / l; out.z = c.z / l;
  return out;
}

function normInPlace(a) {
  const l = Math.hypot(a.x, a.y, a.z);
  if (l > 1e-9) { a.x /= l; a.y /= l; a.z /= l; }
  return a;
}

// Sets the velocity component along up, leaving the rest alone.
export function setUpSpeed(actor, speed) {
  const cur = dot(actor.vel, actor.up);
  const d = speed - cur;
  actor.vel.x += actor.up.x * d; actor.vel.y += actor.up.y * d; actor.vel.z += actor.up.z * d;
  return cur;
}

// Moves the actor one step. Returns the landing speed (m/s) if it landed this step, else 0.
export function integrate(world, actor, dt) {
  const T = TUNING.player;
  const h = TUNING.arena.half;
  const up = actor.up, pos = actor.pos, vel = actor.vel;
  const bodyH = actor.height || T.height;
  const wasGrounded = !!actor.grounded;

  if (!actor.flying) setUpSpeed(actor, Math.max(dot(vel, up) - T.gravity * dt, -T.maxFall));
  const impact = dot(vel, up);

  pos.x += vel.x * dt; pos.y += vel.y * dt; pos.z += vel.z * dt;

  const { k, s } = faceOf(up);
  const feetPlane = faceCoord(k, s);
  const headPlane = faceCoord(k, -s);
  const pk = AXES[k];

  // Feet stay on the front of the standing face.
  let feetClamped = false;
  const feetGap = (pos[pk] - feetPlane) * s;
  if (feetGap < 0) {
    pos[pk] = feetPlane;
    feetClamped = true;
    if (dot(vel, up) < 0) setUpSpeed(actor, 0);
  }
  // The head stays under the opposite face (the ceiling for upright actors).
  const headS = pos[pk] + up[pk] * bodyH;
  const headGap = (headS - headPlane) * -s;
  if (headGap < 0) {
    pos[pk] += headGap * s;
    if (dot(vel, up) > 0) setUpSpeed(actor, 0);
  }
  // An attached actor that slides past the edge of its face has nothing under it: she falls under normal gravity.
  if (!(k === 1 && s > 0)) {
    const lim = TUNING.arena.wallHeight;
    let off = false;
    for (let t = 0; t < 3; t++) {
      if (t === k) continue;
      const c = pos[AXES[t]];
      if (AXES[t] === 'y' ? (c < -1e-6 || c > lim + 1e-6) : Math.abs(c) > h + 1e-6) off = true;
    }
    if (off) { actor.up = v(0, 1, 0); reprojectFacing(actor); actor.grounded = false; return 0; }
  }
  // Upright actors are held by the four walls.
  if (k === 1 && s > 0) {
    for (const t of ['x', 'z']) {
      if (pos[t] > h) { pos[t] = h; vel[t] = Math.min(vel[t], 0); }
      else if (pos[t] < -h) { pos[t] = -h; vel[t] = Math.max(vel[t], 0); }
    }
  }

  actor.grounded = feetClamped;
  if (feetClamped && !wasGrounded && impact < 0) return -impact;
  return 0;
}

// Candidate faces for the gravity button: walls and the ceiling, never the face she stands on.
const CANDIDATES = [[0, 1], [0, -1], [2, 1], [2, -1], [1, -1]];

// The nearest wall or ceiling within surfaceReach, or null.
function nearestSurface(p) {
  const reach = TUNING.player.surfaceReach;
  const h = TUNING.arena.half, top = TUNING.arena.wallHeight;
  let best = null, bestD = Infinity;
  for (const [k, s] of CANDIDATES) {
    const n = setAxis({ x: 0, y: 0, z: 0 }, k, s);
    if (dot(n, p.up) > 0.5) continue;
    const plane = faceCoord(k, s);
    const d = (p.pos[AXES[k]] - plane) * s;
    if (d < -0.5 || d > reach || d >= bestD) continue;
    // The tangent coordinates must lie on that face.
    let inside = true;
    for (let t = 0; t < 3; t++) {
      if (t === k) continue;
      const c = p.pos[AXES[t]];
      const limit = AXES[t] === 'y' ? top : h;
      if (AXES[t] === 'y' ? (c < -1 || c > limit + 1) : Math.abs(c) > limit + 1) inside = false;
    }
    if (!inside) continue;
    best = { n, k, s, plane }; bestD = d;
  }
  return best;
}

// Removes the velocity that pushes into the surface with normal n. Sliding along it is kept.
function dropInto(actor, n) {
  const c = dot(actor.vel, n);
  if (c < 0) { actor.vel.x -= n.x * c; actor.vel.y -= n.y * c; actor.vel.z -= n.z * c; }
}

function emit(world, type, data) { world.events.push({ type, time: world.time, ...data }); }

// The gravity button. Spec section 3, in priority order.
export function pressGravity(world) {
  const p = world.player;
  const T = TUNING.player;
  if (p.state === 'dead') return;
  // 1. A wall or ceiling in reach becomes her down.
  const near = nearestSurface(p);
  if (near) {
    p.up = { x: near.n.x, y: near.n.y, z: near.n.z };
    dropInto(p, p.up);
    // No snap: gravity now pulls her onto the surface, so the move reads on screen.
    p.grounded = false;
    reprojectFacing(p);
    emit(world, 'surface', { up: { ...p.up } });
    return;
  }
  // 2. Back to normal gravity.
  if (p.up.y < 0.99) {
    dropInto(p, p.up);
    p.up = v(0, 1, 0);
    p.grounded = false;
    reprojectFacing(p);
    emit(world, 'surface', { up: { ...p.up } });
    return;
  }
  // 3. Airborne: cancel the fall speed and open the soft-landing window.
  if (!p.grounded) {
    if (dot(p.vel, p.up) < 0) setUpSpeed(p, 0);
    p.softLand = T.softLandWindow;
    emit(world, 'fallCancel', {});
  }
}
