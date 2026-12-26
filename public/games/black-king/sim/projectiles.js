// projectiles.js: shots and blasts. Owner 'player' hits enemies; any other owner hits her.
// Movement is swept (segment from last position to new one), so fast shots do not tunnel.
import { TUNING } from '../data/tuning.js';
import { PROJECTILE } from '../data/enemyAI.js';
import * as combat from './combat.js';
import { v, copy } from './vec.js';

// Calls combat.hurtPlayer when it exists. Until combat.js lands, a plain hit so the sim still works.
export function callHurt(world, opts) {
  if (typeof combat.hurtPlayer === 'function') return combat.hurtPlayer(world, opts);
  const p = world.player;
  if (p.invincible || world.debug.god) return 'immune';
  p.hp = Math.max(0, p.hp - opts.amount);
  world.events.push({ type: 'playerHurt', time: world.time, amount: opts.amount });
  return 'hit';
}

// Calls combat.damageEnemy when it exists. Until combat.js lands, a plain hit.
export function callDamage(world, enemy, opts) {
  if (typeof combat.damageEnemy === 'function') return combat.damageEnemy(world, enemy, opts);
  enemy.hp -= opts.amount;
  world.stats.damage += opts.amount;
  return 'hit';
}

// o: { owner, pos, vel, radius, damage, blast: { radius, damage } | null, life, type, gravity, pierce }
export function spawnProjectile(world, o) {
  const pr = {
    kind: 'projectile', id: world.nextId++, type: o.type || 'shot', owner: o.owner,
    pos: copy(v(), o.pos), prev: copy(v(), o.pos), vel: copy(v(), o.vel),
    radius: o.radius ?? PROJECTILE.radius, damage: o.damage ?? 0,
    blast: o.blast ? { radius: o.blast.radius, damage: o.blast.damage } : null,
    life: o.life ?? PROJECTILE.life, age: 0, gravity: o.gravity ?? 0, pierce: !!o.pierce,
    passed: false, reflected: false, hitIds: [], dead: false
  };
  world.projectiles.push(pr);
  world.events.push({ type: 'shot', time: world.time, shotType: pr.type, pos: copy(v(), pr.pos) });
  return pr;
}

export function updateProjectiles(world, dt) {
  for (const pr of world.projectiles) if (!pr.dead) stepProjectile(world, pr, dt);
  const list = world.projectiles;
  for (let i = list.length - 1; i >= 0; i--) if (list[i].dead) list.splice(i, 1);
}

function stepProjectile(world, pr, dt) {
  copy(pr.prev, pr.pos);
  pr.vel.y -= pr.gravity * dt;
  pr.pos.x += pr.vel.x * dt; pr.pos.y += pr.vel.y * dt; pr.pos.z += pr.vel.z * dt;
  pr.age += dt;
  if (pr.owner === 'player') hitEnemies(world, pr);
  else hitPlayer(world, pr);
  if (!pr.dead) checkSurfaces(world, pr);
  if (!pr.dead && pr.age >= pr.life) kill(world, pr, pr.pos);
}

// Closest approach of segment a-b to point c. Returns { t, point } when within r, else null.
function segmentHit(a, b, c, r) {
  const sx = b.x - a.x, sy = b.y - a.y, sz = b.z - a.z;
  const l2 = sx * sx + sy * sy + sz * sz;
  let t = 0;
  if (l2 > 1e-12) t = Math.max(0, Math.min(1, ((c.x - a.x) * sx + (c.y - a.y) * sy + (c.z - a.z) * sz) / l2));
  const q = v(a.x + sx * t, a.y + sy * t, a.z + sz * t);
  const d2 = (q.x - c.x) ** 2 + (q.y - c.y) ** 2 + (q.z - c.z) ** 2;
  return d2 <= r * r ? { t, point: q } : null;
}

function hitPlayer(world, pr) {
  if (pr.passed) return;
  const p = world.player;
  const c = v(p.pos.x + p.up.x * PROJECTILE.hitHeight, p.pos.y + p.up.y * PROJECTILE.hitHeight, p.pos.z + p.up.z * PROJECTILE.hitHeight);
  const hit = segmentHit(pr.prev, pr.pos, c, TUNING.player.radius + pr.radius);
  if (!hit) return;
  const result = callHurt(world, { amount: pr.damage, from: copy(v(), pr.prev), sourceId: pr.owner, projectile: true });
  if (result === 'parried') {
    // Sent back at whoever fired it. The shot now hits enemies and hits harder.
    pr.owner = 'player';
    pr.vel.x = -pr.vel.x; pr.vel.y = -pr.vel.y; pr.vel.z = -pr.vel.z;
    pr.damage *= PROJECTILE.reflectFactor;
    pr.reflected = true;
    pr.hitIds = [];
    copy(pr.pos, hit.point); copy(pr.prev, hit.point);
    return;
  }
  if (result === 'dodged') { pr.passed = true; return; }
  kill(world, pr, hit.point);   // hit, blocked or immune
}

function hitEnemies(world, pr) {
  const hits = [];
  for (const e of world.enemies) {
    if (e.state === 'dead' || pr.hitIds.includes(e.id)) continue;
    const c = v(e.pos.x, e.pos.y + e.height * 0.5, e.pos.z);
    const hit = segmentHit(pr.prev, pr.pos, c, e.radius + pr.radius);
    if (hit) hits.push({ e, t: hit.t, at: hit.point });
  }
  hits.sort((a, b) => a.t - b.t);
  for (const h of hits) {
    pr.hitIds.push(h.e.id);
    callDamage(world, h.e, { amount: pr.damage, kind: 'shot', knock: 3, lift: 0, from: copy(v(), pr.prev), hitstop: 0.03, canKill: true });
    if (!pr.pierce) { kill(world, pr, h.at); return; }
  }
}

function checkSurfaces(world, pr) {
  const h = TUNING.arena.half, wh = TUNING.arena.wallHeight;
  const p = pr.pos;
  if (p.y <= 0) return kill(world, pr, v(p.x, 0, p.z));
  if (p.y > wh) return kill(world, pr, v(p.x, wh, p.z));
  if (Math.abs(p.x) > h || Math.abs(p.z) > h) {
    return kill(world, pr, v(Math.max(-h, Math.min(h, p.x)), p.y, Math.max(-h, Math.min(h, p.z))));
  }
}

// Ends a shot at point `at`. A shot with a blast explodes there.
function kill(world, pr, at) {
  pr.dead = true;
  copy(pr.pos, at);
  if (pr.blast) explode(world, pr, at);
}

function falloff(blast, d) {
  return blast.damage * (1 - 0.5 * Math.min(1, d / blast.radius));
}

function explode(world, pr, at) {
  const b = pr.blast;
  world.events.push({ type: 'explosion', time: world.time, pos: copy(v(), at), radius: b.radius });
  if (pr.owner === 'player') {
    for (const e of world.enemies.slice()) {
      if (e.state === 'dead') continue;
      const d = Math.hypot(e.pos.x - at.x, e.pos.y + e.height * 0.5 - at.y, e.pos.z - at.z);
      if (d <= b.radius) callDamage(world, e, { amount: falloff(b, d), kind: 'blast', knock: 8, lift: 4, from: copy(v(), at), hitstop: 0.06, canKill: true });
    }
  } else {
    const p = world.player;
    const d = Math.hypot(p.pos.x - at.x, p.pos.y + PROJECTILE.hitHeight - at.y, p.pos.z - at.z);
    if (d <= b.radius) callHurt(world, { amount: falloff(b, d), from: copy(v(), at), sourceId: pr.owner, projectile: true, blast: true });
  }
}
