// gravity.js: gravity, collision with the arena box, and wall and ceiling attach (spec section 2). The arena is a
// box. Ceiling and walls are planes at its faces, and so is the floor but for its hills (ground.js), which rise from it
// away from the walls. An actor stands on the face that matches its `up`. Upright
// actors are also held inside the walls. On a wall or the ceiling she walks round every inside corner onto the next
// face (turnCorner); an attached actor that slides past an edge without walking there falls off.
import { TUNING } from '../data/tuning.js';
import { dot, flat, v } from './vec.js';
import { emit } from './common.js';
import { groundAt, STEEPEST } from './ground.js';
import { keepOut } from './field.js';

const AXES = ['x', 'y', 'z'];

// Writes the unit vector for axis k with sign s into out.
function setAxis(out, k, s) {
  out.x = 0;
  out.y = 0;
  out.z = 0;
  out[AXES[k]] = s;
  return out;
}

// The axis and sign of the face `up` points out of (the largest component of up).
function faceOf(up) {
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

// The vector `a` after the smallest turn that takes the up vector `from` to `to`: what pointed at a wall points up it
// once she stands on it. From the floor to the ceiling (straight over) headings stay as they are.
function turnOver(a, from, to) {
  const c = dot(from, to);
  if (c < -0.999) return v(a.x, a.y, a.z);
  const w = v(from.y * to.z - from.z * to.y, from.z * to.x - from.x * to.z, from.x * to.y - from.y * to.x);
  const x = (p, q) => v(p.y * q.z - p.z * q.y, p.z * q.x - p.x * q.z, p.x * q.y - p.y * q.x);
  const wa = x(w, a), wwa = x(w, wa), k = 1 / (1 + c);
  return v(a.x + wa.x + wwa.x * k, a.y + wa.y + wwa.y * k, a.z + wa.z + wwa.z * k);
}

// Gives an actor a new up. Its facing turns over with it.
export function setUp(actor, to) {
  const f = turnOver(actor.facing, actor.up, to);
  actor.facing.x = f.x; actor.facing.y = f.y; actor.facing.z = f.z;
  actor.up = v(to.x, to.y, to.z);
  reprojectFacing(actor);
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
  const last = actor.stoodAt || (actor.stoodAt = v(pos.x, 0, pos.z));   // where it was after the last step: a lunge moves her too
  const wasGrounded = !!actor.grounded;

  // floatUntil: someone struck in the air by her in the air hangs there a little (combat.js). floatPull: its share of gravity meanwhile, 0 under the knives.
  const pull = (actor.floatUntil || 0) > world.time ? T.gravity * (actor.floatPull ?? TUNING.air.floatGravity) : T.gravity;
  if (!actor.flying && !actor.drifting) setUpSpeed(actor, Math.max(dot(vel, up) - pull * dt, -T.maxFall));
  const impact = dot(vel, up);

  pos.x += vel.x * dt; pos.y += vel.y * dt; pos.z += vel.z * dt;

  const { k, s } = faceOf(up);
  const onFloor = k === 1 && s > 0;
  if (onFloor) actor.bumped = keepOut(world, actor, actor.radius || T.radius);   // a statue in the way (field.js)
  const feetPlane = onFloor ? groundAt(world, pos.x, pos.z) : faceCoord(k, s);
  const headPlane = faceCoord(k, -s);
  const pk = AXES[k];

  // Feet stay on the front of the standing face.
  let feetClamped = false;
  const feetGap = (pos[pk] - feetPlane) * s;
  // Down a hill the floor falls away under her feet: she keeps to it instead of hopping.
  const keeps = onFloor && wasGrounded && impact <= 0 && !actor.flying && !actor.drifting
    && feetGap <= Math.hypot(pos.x - last.x, pos.z - last.z) * STEEPEST * 1.2 + 0.03;
  if (feetGap < 0 || (keeps && feetGap > 0)) {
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
  if (!onFloor) {
    const lim = TUNING.arena.wallHeight;
    let off = false;
    for (let t = 0; t < 3; t++) {
      if (t === k) continue;
      const c = pos[AXES[t]];
      if (AXES[t] === 'y' ? (c < -1e-6 || c > lim + 1e-6) : Math.abs(c) > h + 1e-6) off = true;
    }
    if (off) { setUp(actor, v(0, 1, 0)); actor.grounded = false; return 0; }
  }
  // Upright actors are held by the four walls.
  if (onFloor) {
    for (const t of ['x', 'z']) {
      if (pos[t] > h) { pos[t] = h; vel[t] = Math.min(vel[t], 0); }
      else if (pos[t] < -h) { pos[t] = -h; vel[t] = Math.max(vel[t], 0); }
    }
  }

  actor.grounded = feetClamped;
  last.x = pos.x; last.z = pos.z;
  if (feetClamped && !wasGrounded && impact < 0) return -impact;
  return 0;
}

// Faces she can attach to: walls and the ceiling, never the face she stands on. CORNERS adds the floor.
const CANDIDATES = [[0, 1], [0, -1], [2, 1], [2, -1], [1, -1]];
const CORNERS = [...CANDIDATES, [1, 1]];

// The nearest wall or ceiling she touches (within surfaceTouch), or null. `dir` is her move direction in the plane of
// up. A wall needs movement toward it; the ceiling needs only the touch. `into(normal)`, when given, decides instead.
export function touchingSurface(p, dir, into = null) {
  const T = TUNING.player;
  const h = TUNING.arena.half, top = TUNING.arena.wallHeight;
  let best = null, bestGap = Infinity;
  for (const [k, s] of CANDIDATES) {
    const n = setAxis({ x: 0, y: 0, z: 0 }, k, s);
    if (dot(n, p.up) > 0.5) continue;
    const plane = faceCoord(k, s);
    // Distance from the body to the face: the radius for a wall, the height for the ceiling.
    const ext = k === 1 ? p.height || T.height : T.radius;
    const gap = (p.pos[AXES[k]] - plane) * s - ext;
    if (gap < -0.5 || gap > T.surfaceTouch || gap >= bestGap) continue;
    if (into ? !into(n) : k !== 1 && !(dir && dot(dir, n) < -T.wallTowards)) continue;
    // The tangent coordinates must lie on that face.
    let inside = true;
    for (let t = 0; t < 3; t++) {
      if (t === k) continue;
      const c = p.pos[AXES[t]];
      const limit = AXES[t] === 'y' ? top : h;
      if (AXES[t] === 'y' ? (c < -1 || c > limit + 1) : Math.abs(c) > limit + 1) inside = false;
    }
    if (!inside) continue;
    best = { n, k, s, plane }; bestGap = gap;
  }
  return best;
}

// The speed that pushes into the surface with normal n turns up along it (`old` is the up she had). The rest is kept.
function turnSpeed(actor, n, old) {
  const c = dot(actor.vel, n);
  if (c >= 0) return;
  const k = dot(n, old) < -0.5 ? 0 : -c;   // straight up into the ceiling: there is no "up along it"
  actor.vel.x += old.x * k - n.x * c; actor.vel.y += old.y * k - n.y * c; actor.vel.z += old.z * k - n.z * c;
}

// Makes the touched surface her down. Gravity then pulls her onto it, so nothing snaps.
export function attachSurface(world, hit) {
  const p = world.player;
  turnSpeed(p, hit.n, p.up);
  setUp(p, hit.n);
  p.grounded = false;
  p.turnedAt = world.time;
  emit(world, 'surface', { up: { ...p.up } });
}

// The face she is walking into from the one she stands on, or null. `dir` is her move direction in the plane of up.
export function cornerAhead(p, dir) {
  const T = TUNING.player;
  for (const [k, s] of CORNERS) {
    const n = setAxis({ x: 0, y: 0, z: 0 }, k, s);
    if (Math.abs(dot(n, p.up)) > 0.5 || dot(dir, n) > -T.wallTowards) continue;
    const plane = faceCoord(k, s);
    if ((p.pos[AXES[k]] - plane) * s <= T.radius + T.cornerTouch) return { n, k, s, plane };
  }
  return null;
}

// Walks her round the corner onto that face: her feet go onto it, and her speed and facing carry on up along it.
export function turnCorner(world, hit) {
  const p = world.player, old = { ...p.up }, from = faceOf(old);
  turnSpeed(p, hit.n, old);
  setUp(p, hit.n);
  p.pos[AXES[hit.k]] = hit.plane;
  p.pos[AXES[from.k]] = faceCoord(from.k, from.s) + from.s * (TUNING.player.radius + TUNING.player.cornerTouch + 0.02);
  p.grounded = true;
  p.turnedAt = world.time;
  emit(world, 'surface', { up: { ...p.up }, corner: true });
}

// Normal gravity comes back by itself: low on a wall or the ceiling, slow, not pushing up the surface, and `homeWait`
// s after the last turn, her down turns to the floor. Gravity then sets her down. Without this she would hang on a
// wall for good.
export function homeGravity(world, p, dir) {
  const T = TUNING.player;
  const low = p.up.y < 0.5 && p.pos.y <= T.homeReach && p.vel.y <= T.homeRise;
  if (!low || dir.y > 0.2 || world.time - (p.turnedAt ?? -1) < T.homeWait) return false;
  setUp(p, v(0, 1, 0));
  p.grounded = false;
  p.turnedAt = world.time;
  p.holdJump = null;
  emit(world, 'surface', { up: { ...p.up } });
  return true;
}

// Pushes her off her surface: wallPush m/s along the old up, then normal gravity again.
export function pushOffSurface(world) {
  const p = world.player;
  const old = { x: p.up.x, y: p.up.y, z: p.up.z };
  const push = TUNING.player.wallPush;
  const c = dot(p.vel, old);
  p.vel.x += old.x * (push - c); p.vel.y += old.y * (push - c); p.vel.z += old.z * (push - c);
  setUp(p, v(0, 1, 0));
  p.grounded = false;
  emit(world, 'surface', { up: { ...p.up } });
}
