// ranged.js: the bow and the RPG. Quick shots, aim mode (hold heavy), charged aimed shots, shot spawning and recoil.
// combat.js calls into this file; shots themselves are projectiles (sim/projectiles.js).
import { v, add, sub, scale, dot, len, norm, flat, cross, copy } from './vec.js';
import { TUNING } from '../data/tuning.js';
import { WEAPONS } from '../data/weapons.js';
import { AIM, AIM_CAM } from '../data/ranged.js';
import { CAMERA } from '../data/visuals.js';
import { setState, moveBasis } from './player.js';
import { spawnProjectile } from './projectiles.js';
import { reprojectFacing } from './gravity.js';
import { findEnemy, startMove, playerDamageFactor } from './combat.js';

const Y = v(0, 1, 0);
const COS_CONE = Math.cos((AIM.cone * Math.PI) / 180);
// The move record of an aim. Not a real move: it only lets the attack object carry the usual fields.
const AIM_DEF = { clip: null, startup: 0, active: 0, recovery: 0, damage: 0, reach: 0, arc: 0, knock: 0, lift: 0, lunge: 0, hitstop: 0, next: {} };

export const isRanged = (weapon) => !!(WEAPONS[weapon] && WEAPONS[weapon].ranged);

const alive = (e) => !!e && e.state !== 'dead' && e.hp > 0;
const planeDir = (vec, up) => {
  const f = flat(vec, up);
  const l = len(f);
  return l > 1e-6 ? scale(f, 1 / l) : null;
};
// Her right-hand side for a look: forward x up, the same as the camera's right.
const rightOf = (p, look) => {
  const f = planeDir(look, p.up) || planeDir(p.facing, p.up) || v(0, 0, -1);
  return norm(cross(f, p.up));
};

// The look direction is stored on her every step: aim and quick shots read it.
export function storeLook(world, input) {
  const p = world.player;
  const l = input.look;
  const dir = l && len(l) > 1e-6 ? norm(l) : v(0, 0, -1);
  if (!p.look) p.look = copy(v(), dir);
  else copy(p.look, dir);
}

export function muzzle(p) {
  return add(p.pos, scale(p.up, AIM.muzzleUp));
}

// Where the camera sits while aiming: behind and to the right of her head, on the camera's look line.
export function cameraOrigin(p, look) {
  const target = add(p.pos, scale(p.up, CAMERA.height));
  return add(add(target, scale(look, -AIM_CAM.dist)), scale(rightOf(p, look), AIM_CAM.side));
}

// The centre of an enemy along its own up.
export function enemyCentre(e) {
  const h = e.height || 1.6;
  const up = e.up || Y;
  return v(e.pos.x + up.x * h * 0.5, e.pos.y + up.y * h * 0.5, e.pos.z + up.z * h * 0.5);
}

// Ray against a sphere. Returns the distance along the ray, or null.
function raySphere(o, d, c, r) {
  const oc = sub(o, c);
  const b = dot(oc, d);
  const cc = dot(oc, oc) - r * r;
  const disc = b * b - cc;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  if (t >= 0) return t;
  return cc < 0 ? 0 : null;
}

// The nearest enemy the ray from o along d passes through, within maxD. Returns { e, t } or null.
function rayEnemy(world, o, d, maxD) {
  let best = null;
  let bestT = maxD;
  for (const e of world.enemies) {
    if (!alive(e)) continue;
    const t = raySphere(o, d, enemyCentre(e), e.radius + 0.1);
    if (t !== null && t < bestT) { bestT = t; best = e; }
  }
  return best ? { e: best, t: bestT } : null;
}

// Aimed direction: the camera ray to the first thing under the crosshair, then from her muzzle to that point.
export function aimedDir(world, p, look) {
  const o = cameraOrigin(p, look);
  const hit = rayEnemy(world, o, look, AIM.maxRange);
  const t = hit ? hit.t : AIM.maxRange;
  const at = add(o, scale(look, t));
  const d = sub(at, muzzle(p));
  return len(d) > 1e-6 ? norm(d) : norm(look);
}

// Quick direction: the locked enemy; else the enemy nearest the look inside a small cone; else the look itself.
export function quickDir(world, p, look) {
  const from = muzzle(p);
  const lock = findEnemy(world, p.lockId);
  if (alive(lock) && lock.state !== 'abused') {
    const rel = sub(enemyCentre(lock), from);
    if (len(rel) <= AIM.reach) return norm(rel);
  }
  let best = null;
  let bestCos = COS_CONE;
  for (const e of world.enemies) {
    if (!alive(e) || e.state === 'abused') continue;
    const rel = sub(enemyCentre(e), from);
    const d = len(rel);
    if (d < 1e-6 || d > AIM.reach) continue;
    const c = dot(scale(rel, 1 / d), look);
    if (c >= bestCos) { bestCos = c; best = e; }
  }
  if (best) return norm(sub(enemyCentre(best), from));
  return norm(look);
}

// Turns a direction by a random angle inside a cone of `deg` degrees. Uses the seeded rng.
export function spread(world, dir, deg) {
  if (!deg) return dir;
  const r0 = Math.tan((deg * Math.PI) / 180);
  const ref = Math.abs(dir.y) < 0.9 ? Y : v(1, 0, 0);
  const a = norm(cross(dir, ref));
  const b = cross(a, dir);
  const ang = world.rng.range(0, Math.PI * 2);
  const rad = Math.sqrt(world.rng.next()) * r0;
  return norm(add(dir, add(scale(a, Math.cos(ang) * rad), scale(b, Math.sin(ang) * rad))));
}

// The direction of one shot of a move. dir 'up' and 'down' ignore the aim.
function shotDir(world, p, s, aim) {
  if (s.dir === 'down') return norm(add(scale(p.up, -1), scale(planeDir(p.facing, p.up) || v(), 0.3)));
  if (s.dir === 'up') return norm(add(p.up, scale(planeDir(p.facing, p.up) || v(), 0.2)));
  return aim;
}

// Spawns the shots of one move, with damage from Rage and the charge. Applies recoil from the first shot.
function fireShots(world, a, aim) {
  const p = world.player;
  const s = a.def.shot;
  const from = muzzle(p);
  const charge = a.aimed && s.chargeable ? a.charge : 0;
  const mult = playerDamageFactor(world) * (1 + (AIM.chargeDamage - 1) * charge);
  let first = null;
  for (let i = 0; i < (s.count || 1); i++) {
    const d = spread(world, shotDir(world, p, s, aim), s.spread || 0);
    if (!first) first = d;
    spawnProjectile(world, {
      owner: 'player', weapon: a.weapon, pos: from, vel: scale(d, s.speed), radius: s.radius, damage: s.damage * mult,
      blast: s.blast ? { radius: s.blast.radius, damage: s.blast.damage * mult } : null,
      life: s.life, type: s.type, gravity: s.gravity || 0, pierce: !!s.pierce,
      headMult: s.headMult || 1, drift: s.drift || 0
    });
  }
  if (s.recoil && first) {
    p.vel = add(p.vel, scale(first, -s.recoil));
  }
}

// Called on each active step of a move. The move's shots go out once, on the first one.
export function fireOnActive(world, a) {
  const s = a.def.shot;
  if (!s || a.shot) return;
  a.shot = true;
  const p = world.player;
  const aim = a.aimed && a.aimDir ? a.aimDir : quickDir(world, p, p.look || v(0, 0, -1));
  fireShots(world, a, aim);
}

// ---------- heavy: tap, hold, aim ----------

// Heavy presses for bow and RPG. A tap is a normal H1. A hold past AIM.hold enters aim mode. Returns true when it
// used the step (so the buffered heavy does not start a move on its own).
export function updateHeavyHold(world, input, dt) {
  const p = world.player;
  const h = p.heavyHold;
  if (!h) {
    // Held counts too: a press during the last shot carries on into aim mode once she is free.
    if (!(input.pressed.heavy || input.held.heavy) || !isRanged(p.weapon) || p.attack || p.state !== 'free' || !p.grounded || p.flying) return false;
    if (input.move && input.move.y < -0.5) return false;   // back + heavy is the launcher
    p.heavyHold = { t: 0 };
    if (p.buffer && p.buffer.button === 'heavy') p.buffer = null;
    return true;
  }
  if (p.state !== 'free' || !isRanged(p.weapon)) { p.heavyHold = null; return false; }
  h.t += dt;
  if (!input.held.heavy) {
    p.heavyHold = null;
    startMove(world, 'H1', p.weapon, { heavy: true });
    return true;
  }
  if (h.t >= AIM.hold) {
    p.heavyHold = null;
    beginAim(world);
  }
  return true;
}

function beginAim(world) {
  const p = world.player;
  p.attack = {
    weapon: p.weapon, key: 'AIM', def: AIM_DEF, heavy: true, air: false, time: 0, phase: 'recovery',
    startup: 0, active: 0, recovery: 0, hitIds: [], hitTimes: {}, target: null, lungeLeft: 0,
    queued: null, pendingSwap: null, aiming: true, charge: 0
  };
  setState(p, 'attack');
}

// Aim mode, each step: walk at AIM.walk speed, turn to the camera, charge. Releasing fires the aimed shot.
// Returns true when aim mode used this step.
export function updateAim(world, input, dt) {
  const p = world.player;
  const a = p.attack;
  if (!a || !a.aiming) return false;
  a.time += dt;
  a.charge = Math.min(1, a.time / AIM.chargeTime);
  if (!input.held.heavy) { releaseAim(world); return true; }
  const look = p.look || v(0, 0, -1);
  const f = planeDir(look, p.up);
  if (f) { p.facing = f; reprojectFacing(p); }
  steerAim(p, input, look, dt);
  return true;
}

// Sets her plane velocity toward the walk speed. steer() in player.js removes one step of velocity each step (aim is
// a friction state there), so the velocity is raised by that amount to end up on the target.
function steerAim(p, input, look, dt) {
  const { forward, right } = moveBasis(p, look);
  let mx = input.move.x, my = input.move.y;
  const m = Math.hypot(mx, my);
  if (m > 1) { mx /= m; my /= m; }
  const mag = Math.min(1, m);
  const dir = v(right.x * mx + forward.x * my, right.y * mx + forward.y * my, right.z * mx + forward.z * my);
  const want = scale(dir, TUNING.player.runSpeed * AIM.walk * mag);
  const rate = p.grounded ? TUNING.player.accel : TUNING.player.airAccel;
  const step = rate * dt;
  const cur = flat(p.vel, p.up);
  const dx = want.x - cur.x, dy = want.y - cur.y, dz = want.z - cur.z;
  const l = Math.hypot(dx, dy, dz);
  const k = l > step ? step / l : 1;
  const next = v(cur.x + dx * k, cur.y + dy * k, cur.z + dz * k);
  const nl = len(next);
  const lift = nl > 1e-6 ? scale(next, step / nl) : v();
  const upPart = scale(p.up, dot(p.vel, p.up));
  p.vel = add(add(next, lift), upPart);
}

// Releasing: the aim ends and the aimed H1 fires along the camera ray, with the charge.
function releaseAim(world) {
  const p = world.player;
  const a = p.attack;
  const look = p.look || v(0, 0, -1);
  const aimDir = aimedDir(world, p, look);
  const charge = Math.min(1, a.time / AIM.chargeTime);
  p.attack = null;
  setState(p, 'free');
  startMove(world, 'H1', p.weapon, { heavy: true, aim: aimDir, aimed: true, aimDir, charge });
}
