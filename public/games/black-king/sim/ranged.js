// ranged.js: the bow and the RPG. Quick shots, aimed shots (a charge with `aim`), aim steering and shot spawning.
// Charging itself is in combat.js; shots themselves are projectiles (sim/projectiles.js).
import { v, add, sub, scale, dot, len, norm, flat, cross, copy } from './vec.js';
import { emit, alive, findEnemy, planeDir } from './common.js';
import { TUNING } from '../data/tuning.js';
import { AIM, AIM_CAM } from '../data/ranged.js';
import { CAMERA } from '../data/visuals.js';
import { moveBasis } from './player.js';
import { spawnProjectile } from './projectiles.js';
import { ammoOf, spendAmmo } from './ammo.js';
import { driftRecoil } from './drift.js';
import { playerDamageFactor } from './combat.js';

const Y = v(0, 1, 0);
const COS_CONE = Math.cos((AIM.cone * Math.PI) / 180);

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

function muzzle(p) {
  return add(p.pos, scale(p.up, AIM.muzzleUp));
}

// Where the camera sits while aiming: behind and to the right of her head, on the camera's look line.
function cameraOrigin(p, look) {
  const target = add(p.pos, scale(p.up, CAMERA.height));
  return add(add(target, scale(look, -AIM_CAM.dist)), scale(rightOf(p, look), AIM_CAM.side));
}

// The centre of an enemy along its own up.
function enemyCentre(e) {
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

// The nearest enemy the ray from o along d passes through, within maxD and not between the camera and her. Returns {
// e, t } or null.
function rayEnemy(world, o, d, maxD) {
  let best = null;
  let bestT = maxD;
  for (const e of world.enemies) {
    if (!alive(e)) continue;
    const t = raySphere(o, d, enemyCentre(e), e.radius + 0.1);
    if (t !== null && t > AIM_CAM.dist - 0.5 && t < bestT) { bestT = t; best = e; }
  }
  return best ? { e: best, t: bestT } : null;
}

// Aimed direction: the camera ray to the first thing under the crosshair, then from her muzzle to that point.
export function aimedDir(world, p, look, focusId = null) {
  const o = cameraOrigin(p, look);
  const hit = rayEnemy(world, o, look, AIM.maxRange);
  const focus = hit ? null : findEnemy(world, focusId);
  if (alive(focus)) return norm(sub(enemyCentre(focus), muzzle(p)));
  const t = hit ? hit.t : AIM.maxRange;
  const at = add(o, scale(look, t));
  const d = sub(at, muzzle(p));
  return len(d) > 1e-6 ? norm(d) : norm(look);
}

// The enemy in the air a follow-up shot is meant for: the one nearest the look, within `deg` degrees, or null.
export function airTarget(world, p, look, deg) {
  let best = null, bestCos = Math.cos((deg * Math.PI) / 180);
  for (const e of world.enemies) {
    if (!alive(e) || e.grounded || e.state === 'abused') continue;
    const rel = sub(enemyCentre(e), muzzle(p)), d = len(rel);
    if (d < 1e-6 || d > AIM.assistReach) continue;
    const c = dot(scale(rel, 1 / d), look);
    if (c >= bestCos) { bestCos = c; best = e; }
  }
  return best;
}

// Quick direction: the locked enemy; else the enemy nearest the look inside a small cone; else the look itself.
export function quickDir(world, p, look) {
  const from = muzzle(p);
  const lock = findEnemy(world, p.lockId);
  if (alive(lock) && lock.state !== 'abused') {
    const rel = sub(enemyCentre(lock), from);
    if (len(rel) <= AIM.reach) return norm(rel);
  }
  const best = coneEnemy(world, p, look);
  if (best) return norm(sub(enemyCentre(best), from));
  return norm(look);
}

// The enemy nearest the look inside the small cone, or null.
function coneEnemy(world, p, look) {
  const from = muzzle(p);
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
  return best;
}

// Whom a shot now would go for: while she aims, the enemy under the crosshair or the one the draw follows; else the
// one in the cone.
export function aimedEnemy(world) {
  const p = world.player, look = p.look || p.facing, a = p.attack;
  if (!a || !a.aiming) return coneEnemy(world, p, look);
  const hit = rayEnemy(world, cameraOrigin(p, look), look, AIM.maxRange);
  return hit ? hit.e : findEnemy(world, a.focusId);
}

// Turns a direction by a random angle inside a cone of `deg` degrees. Uses the seeded rng.
function spread(world, dir, deg) {
  if (!deg) return dir;
  const r0 = Math.tan((deg * Math.PI) / 180);
  const ref = Math.abs(dir.y) < 0.9 ? Y : v(1, 0, 0);
  const a = norm(cross(dir, ref));
  const b = cross(a, dir);
  const ang = world.rng.range(0, Math.PI * 2);
  const rad = Math.sqrt(world.rng.next()) * r0;
  return norm(add(dir, add(scale(a, Math.cos(ang) * rad), scale(b, Math.sin(ang) * rad))));
}

// The direction of one shot of a move. dir 'up', 'down' and 'back' ignore the aim.
function shotDir(world, p, s, aim) {
  if (s.dir === 'down') return norm(add(scale(p.up, -1), scale(planeDir(p.facing, p.up) || v(), 0.3)));
  if (s.dir === 'back') return scale(planeDir(p.facing, p.up) || v(0, 0, -1), -1);
  if (s.dir === 'up') return norm(add(p.up, scale(planeDir(p.facing, p.up) || v(), 0.2)));
  return aim;
}

// Spawns the shots of one move. Damage is Rage times the charge (a.chargeMult). Recoil comes from the first shot.
// Arrows never pierce: the shot ends on the first enemy it hits.
function fireShots(world, a, aim) {
  const p = world.player;
  const s = a.def.shot;
  const from = muzzle(p);
  const mult = playerDamageFactor(world, a.weapon) * a.chargeMult;
  let first = null;
  const count = Math.min(a.bonus?.count || s.count || 1, world.motif ? Infinity : Math.max(1, ammoOf(p, a.weapon)));
  for (let i = 0; i < count; i++) {
    const d = spread(world, shotDir(world, p, s, aim), s.spread || 0);
    if (!first) first = d;
    const pr = spawnProjectile(world, {
      owner: 'player', weapon: a.weapon, pos: from, vel: scale(d, s.speed), radius: s.radius, damage: s.damage * mult,
      blast: s.blast ? { radius: s.blast.radius, damage: s.blast.damage * mult } : null,
      life: s.life, type: s.type, gravity: s.gravity || 0,
      headMult: s.headMult || 1, drift: s.drift || 0, knock: s.knock, lift: s.lift, shield: s.shield, move: a.def, blow: a.blow
    });
    spendAmmo(world, a.weapon, 1);   // one shot of ammo per shot spawned
    if (!world.motif) pr.paid = true;   // a paid arrow stays behind even if a fraymotif starts before it lands (arrows.js)
  }
  if (s.recoil && first) {
    if (p.drifting) driftRecoil(p, scale(first, -1));
    else p.vel = add(p.vel, scale(first, -s.recoil));
  }
}

// Called on each active step of a move. The move's shots go out once, on the first one.
export function fireOnActive(world, a) {
  const s = a.def.shot;
  if (!s || a.shot) return;
  a.shot = true;
  const combo = a.bonus?.combo || a.def.combo;
  if (combo && !a.comboDone) { a.comboDone = true; emit(world, 'combo', { id: combo }); }
  const p = world.player;
  // A counter goes to the one she parried, whatever she looks at.
  const foe = a.key === 'CO' ? findEnemy(world, a.target) : null;
  const aim = foe ? norm(sub(enemyCentre(foe), muzzle(p))) : a.aimed && a.aimDir ? a.aimDir : quickDir(world, p, p.look || v(0, 0, -1));
  fireShots(world, a, aim);
}

// Aim steering while an aim charge is held: she walks at the weapon's charge walk speed, along the camera. steer() in
// player.js removes one step of velocity each step (a charge is a friction state there), so the velocity is raised by
// that amount to end up on the target.
export function aimSteer(p, input, look, dt, walk) {
  const { forward, right } = moveBasis(p, look);
  let mx = input.move.x, my = input.move.y;
  const m = Math.hypot(mx, my);
  if (m > 1) { mx /= m; my /= m; }
  const mag = Math.min(1, m);
  const dir = v(right.x * mx + forward.x * my, right.y * mx + forward.y * my, right.z * mx + forward.z * my);
  const want = scale(dir, TUNING.player.runSpeed * walk * mag);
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
