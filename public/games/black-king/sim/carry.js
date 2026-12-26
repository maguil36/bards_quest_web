// carry.js: moves that take the one they hit along on the weapon (the axe's Grindstone, the polearm's Flag Day, the whip's
// Carousel), and the rocket that is left in someone's hands (Hold This).
// Move field `carry`: { path: [[u, az, r, h], ...], knock, lift, damage, clip }. u is 0..1 of the active phase, az degrees to her
// left of where she faces, r metres from her, h metres above her feet. At the end it is thrown with knock and lift.
// clip: how it hangs there (default: dragged by a foot, as on the whip). The paths follow the clips' weapon tips.
// Move field `fuse`: { time, radius, damage }. Too big to lift (a rook, a bishop): it takes the hits where it stands.
import { v, add, sub, scale, dot, len, flat } from './vec.js';
import { TUNING } from '../data/tuning.js';
import { isAnchor } from './tow.js';
import { openEnemy } from './links.js';
import { explodeAt } from './projectiles.js';

const CATCH = 0.08;   // s from where it was hit to the path
const DROP = 9;       // m/s at most when the move is broken off (the swing itself is far faster)
const alive = (e) => !!e && e.state !== 'dead' && e.hp > 0;
const find = (world, id) => world.enemies.find((e) => e.id === id) || null;
const D = Math.PI / 180;

export const canCarry = (e) => !isAnchor(e) && e.state !== 'abused';

function at(path, u) {
  let i = 0;
  while (i < path.length - 2 && u > path[i + 1][0]) i++;
  const a = path[i], b = path[i + 1], k = Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((n) => a[n] + (b[n] - a[n]) * k);
}
function place(p, f, [az, r, h]) {
  const u = p.up, left = v(u.y * f.z - u.z * f.y, u.z * f.x - u.x * f.z, u.x * f.y - u.y * f.x);
  return add(add(p.pos, scale(u, h)), add(scale(f, Math.cos(az * D) * r), scale(left, Math.sin(az * D) * r)));
}

// The first hit of a carry move takes hold. Later hits land on the way.
export function startCarry(world, a, e) {
  const p = world.player;
  if (!p.carry) {
    const f = flat(p.facing, p.up), l = len(f) || 1;
    p.carry = { id: e.id, attack: a, t: Math.max(0, a.time - a.startup), from: v(e.pos.x, e.pos.y, e.pos.z), dir: scale(f, 1 / l), caught: 0 };
    e.thrownHits = [];
    e.thrownUntil = world.time + 4;
    e.throwKnock = TUNING.tow.bowl;
    e.pull = null;
    e.carried = a.def.carry.clip || null;
  }
  e.state = 'towed';
  e.stateTime = 0;
  e.grounded = false;
}

function release(world, c, e, damageEnemy) {
  const p = world.player, def = c.attack.def, C = def.carry;
  p.carry = null;
  e.carried = null;
  if (!alive(e) || e.state !== 'towed') return;
  e.state = 'launched';
  e.stateTime = 0;
  e.thrownUntil = world.time + TUNING.tow.flight;
  if (c.t < c.attack.active - 1e-6) {   // she was hit or let go: it flies off the way it was going
    const s = len(e.vel);
    if (s > DROP) e.vel = scale(e.vel, DROP / s);
    return;
  }
  e.vel = v();
  damageEnemy(world, e, { amount: C.damage * c.power, kind: 'heavy', heavy: true, hitstop: def.hitstop * 2, canKill: true, weapon: c.attack.weapon });
  const throwIt = add(scale(c.dir, C.knock), scale(p.up, C.lift));
  e.vel = throwIt;
  if (!alive(e)) return;
  if (e.state !== 'broken') { e.state = 'launched'; e.stateTime = 0; }
  openEnemy(world, e, def, c.attack.weapon);
}

export function updateCarry(world, dt, damageEnemy, power) {
  const p = world.player, c = p.carry;
  if (!c) return;
  const e = find(world, c.id), a = c.attack;
  c.power = power * a.chargeMult;
  if (!alive(e) || e.state === 'abused') { p.carry = null; if (e) e.carried = null; return; }
  c.t += dt;
  c.caught += dt;
  if (c.t >= a.active || p.attack !== a) { release(world, c, e, damageEnemy); return; }
  const to = place(p, c.dir, at(a.def.carry.path, c.t / a.active)), k = Math.min(1, c.caught / CATCH);
  const next = add(c.from, scale(sub(to, c.from), k));
  // Its speed is the real one, so that it bowls over whoever it is swung into. The enemy step moves it by that speed.
  e.vel = scale(sub(next, e.pos), 1 / dt);
  e.grounded = false;
  e.state = 'towed';
}

// ---------- Hold This ----------

export function lightFuse(world, e, F, amount) {
  e.fuse = { left: F.time, radius: F.radius, damage: amount };
  world.events.push({ type: 'fuse', time: world.time, enemyId: e.id, seconds: F.time });
}

export function updateFuses(world, dt) {
  for (const e of world.enemies) {
    if (!e.fuse) continue;
    if (e.state === 'abused') { e.fuse = null; continue; }
    e.fuse.left -= dt;
    if (e.fuse.left > 0 && e.state !== 'dead') continue;
    const F = e.fuse;
    e.fuse = null;
    explodeAt(world, add(e.pos, scale(e.up, e.height * 0.6)), { radius: F.radius, damage: F.damage }, 'rpg', e.id);
  }
}
