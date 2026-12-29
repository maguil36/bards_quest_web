// arrows.js: bow arrows that stay where they hit. One in an enemy moves with it; one in a wall or the ceiling stays;
// one on the floor lies there. An enemy that dies (or goes) drops its arrows on the floor. Walking over one does nothing:
// the Abuse button (F) takes back every arrow in reach (takeArrows), each one arrow of ammo again.
import { AMMO, PICKUP } from '../data/ranged.js';
import { ammoOf, addAmmo } from './ammo.js';
import { v, copy, add, sub, scale, dot, cross, len, norm } from './vec.js';

const Y = v(0, 1, 0);
const FLOOR_Y = 0.05;   // m: height of an arrow lying on the floor
const WAIT = 0.35;      // s after it sticks before she can take it back
const CHEST = 1.0;      // m above her feet: where her chest is, for pickups

// Basis of an enemy: its up, its forward (planar) and its side. An arrow keeps its place in this frame.
function frameOf(e) {
  const up = e.up || Y;
  const f0 = e.facing || v(0, 0, 1);
  let fwd = sub(f0, scale(up, dot(f0, up)));
  if (len(fwd) < 1e-6) fwd = cross(up, Math.abs(up.y) < 0.9 ? Y : v(1, 0, 0));
  fwd = norm(fwd);
  return { up, fwd, side: cross(fwd, up) };
}
const toFrame = (d, f) => ({ u: dot(d, f.up), f: dot(d, f.fwd), s: dot(d, f.side) });
const fromFrame = (l, f) => add(add(scale(f.up, l.u), scale(f.fwd, l.f)), scale(f.side, l.s));

// A direction lying nearly flat on the floor, from the seeded rng.
function lieDir(world) {
  const a = world.rng.range(0, Math.PI * 2);
  return norm(v(Math.cos(a), 0.03, Math.sin(a)));
}

// Drops an arrow on the floor where it is. It is free from now on.
function toFloor(world, a) {
  a.enemyId = null;
  a.local = null;
  a.floor = true;
  copy(a.pos, v(a.pos.x, FLOOR_Y, a.pos.z));
  a.dir = lieDir(world);
}

// Called by projectiles.js when a player arrow ends. `at` is where. why: 'hit' (enemy, wall, floor or ceiling) or
// 'life' (its life ran out in the air: it drops to the floor below). `direct`: the enemy it hit, if any.
export function stickArrow(world, pr, at, why, direct) {
  // A fraymotif's arrows cost no ammo, so nothing is left behind for them. A paid arrow (pr.paid) stays even then.
  if (world.motif && !pr.paid) return;
  const stuck = world.stuck || (world.stuck = []);
  // Arrows + ammo never pass the maximum: the oldest arrow goes first. With none to drop, this one is lost.
  while (stuck.length && stuck.length + ammoOf(world.player, 'bow') + 1 > AMMO.bow) stuck.shift();
  if (stuck.length + ammoOf(world.player, 'bow') + 1 > AMMO.bow) return;
  const dir = len(pr.vel) > 1e-9 ? norm(pr.vel) : v(0, -1, 0);
  const a = { id: world.nextId++, pos: copy(v(), at), dir, enemyId: null, local: null, floor: false, stuckAt: world.time };
  const e = direct != null ? world.enemies.find((x) => x.id === direct) : null;
  if (why === 'life' || at.y <= 1e-6) {
    // On the floor: lying flat, a little in from the spot.
    a.floor = true;
    a.pos.y = FLOOR_Y;
    a.dir = lieDir(world);
  } else if (e) {
    // In an enemy: keep the hit point in its frame, so it moves with the body.
    const f = frameOf(e);
    const d = sub(at, e.pos);
    a.enemyId = e.id;
    a.local = { pos: toFrame(d, f), dir: toFrame(a.dir, f) };
  }
  stuck.push(a);
}

// Puts an arrow in its enemy's frame: pos and dir from the local numbers.
function follow(a, e) {
  const f = frameOf(e);
  copy(a.pos, add(e.pos, fromFrame(a.local.pos, f)));
  a.dir = norm(fromFrame(a.local.dir, f));
}

// Near her: from her chest (1 m up her body) or her feet, whichever is nearer.
function inReach(p, pos) {
  const chest = add(p.pos, scale(p.up, CHEST));
  const dc = len(sub(pos, chest)), df = len(sub(pos, p.pos));
  return Math.min(dc, df) <= PICKUP.reach;
}

// Moves the stuck arrows and drops those whose enemy is dead or gone.
export function updateArrows(world, dt) {
  const list = world.stuck;
  if (!list || !list.length) return;
  for (const a of list) {
    if (a.enemyId == null) continue;
    const e = world.enemies.find((x) => x.id === a.enemyId);
    if (!e || e.state === 'dead') toFloor(world, a);
    else follow(a, e);
  }
}

// The arrows she can take back now: within reach, past the wait, and not in a living enemy. Returns how many.
export function arrowsNear(world) {
  return nearArrows(world).length;
}

function nearArrows(world) {
  const list = world.stuck || [];
  const p = world.player;
  return list.filter((a) => {
    if (world.time - a.stuckAt < WAIT || !inReach(p, a.pos)) return false;
    if (a.enemyId == null) return true;
    const e = world.enemies.find((x) => x.id === a.enemyId);
    return !e || e.state === 'dead';
  });
}

// Takes back every arrow arrowsNear finds: one arrow of ammo each. Returns how many it took.
export function takeArrows(world) {
  const near = nearArrows(world);
  for (const a of near) {
    world.stuck.splice(world.stuck.indexOf(a), 1);
    addAmmo(world, 'bow', 1);
    world.events.push({ type: 'arrowPickup', time: world.time, pos: copy(v(), a.pos) });
  }
  return near.length;
}

// Removes every stuck arrow (a new world, or a refill of the ammo).
export function clearArrows(world) {
  world.stuck = [];
}
