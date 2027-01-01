// projectiles.js: shots and blasts. Owner 'player' hits enemies; any other owner hits her.
// Movement is swept (segment from last position to new one), so fast shots do not tunnel.
import { TUNING } from '../data/tuning.js';
import { PROJECTILE } from '../data/enemyAI.js';
import { ENEMIES } from '../data/enemies.js';
import { AIM, BLAST } from '../data/ranged.js';
import { damageEnemy, hurtPlayer } from './combat.js';
import { openEnemy } from './links.js';
import { stickArrow, updateArrows } from './arrows.js';
import { v, copy, cross, norm, len, sub, scale } from './vec.js';
import { emit } from './common.js';
import { groundAt } from './ground.js';
import { statueHit, hurtStatue, standing } from './field.js';

// Head band: the top 22% of an enemy's height. The head is a sphere centred at 89% of the height.
const HEAD_CENTRE = 0.89, HEAD_RADIUS = 0.11;
const DRIFT_FREQ = 3;     // rad/s of the lateral drift of a shot with `drift`

// Up-aware centre of her body and her head, from her up (not always +Y).
function herCentre(p) {
  return v(p.pos.x + p.up.x * PROJECTILE.hitHeight, p.pos.y + p.up.y * PROJECTILE.hitHeight, p.pos.z + p.up.z * PROJECTILE.hitHeight);
}
function enemyBody(e) {
  const h = e.height || 1.6, up = e.up || v(0, 1, 0);
  return v(e.pos.x + up.x * h * 0.5, e.pos.y + up.y * h * 0.5, e.pos.z + up.z * h * 0.5);
}
function enemyHead(e) {
  const h = e.height || 1.6, up = e.up || v(0, 1, 0);
  const k = h * HEAD_CENTRE;
  return v(e.pos.x + up.x * k, e.pos.y + up.y * k, e.pos.z + up.z * k);
}

// o: { owner, pos, vel, radius, damage, blast: { radius, damage } | null, life, type, gravity, pierce, headMult,
// drift, knock } drift: sideways wobble in m/s^2 (0 for none). headMult: damage factor on a head hit (1 for none).
// knock, lift: the push a hit on an enemy gives (default 3, 0). shield: what it does to a raised shield, if not the weapon's
// own (sim/shield.js). move: the move that fired it: its opening and its stun go to the one it hits. blow: see
// combat.js damageEnemy.
export function spawnProjectile(world, o) {
  const dir = len(o.vel) > 1e-9 ? norm(o.vel) : v(0, 0, 1);
  const ref = Math.abs(dir.y) < 0.9 ? v(0, 1, 0) : v(1, 0, 0);
  const driftAxis = norm(cross(dir, ref));
  const pr = {
    headMult: o.headMult || 1, drift: o.drift || 0, driftAxis, driftPhase: world.rng.range(0, Math.PI * 2),
    weapon: o.weapon || null,   // credited with the damage, even after she swaps
    kind: 'projectile', id: world.nextId++, type: o.type || 'shot', owner: o.owner,
    pos: copy(v(), o.pos), prev: copy(v(), o.pos), vel: copy(v(), o.vel),
    radius: o.radius ?? PROJECTILE.radius, damage: o.damage ?? 0,
    blast: o.blast ? { radius: o.blast.radius, damage: o.blast.damage } : null,
    life: o.life ?? PROJECTILE.life, age: 0, gravity: o.gravity ?? 0, pierce: !!o.pierce, knock: o.knock ?? 3, lift: o.lift || 0,
    shield: o.shield ?? null, move: o.move || null, blow: o.blow || null,
    passed: false, hitIds: [], dead: false, direct: null
  };
  world.projectiles.push(pr);
  emit(world, 'shot', { shotType: pr.type, pos: copy(v(), pr.pos) });
  return pr;
}

export function updateProjectiles(world, dt) {
  for (const pr of world.projectiles) if (!pr.dead) stepProjectile(world, pr, dt);
  const list = world.projectiles;
  for (let i = list.length - 1; i >= 0; i--) if (list[i].dead) list.splice(i, 1);
  updateArrows(world, dt);   // stuck arrows move with their enemies and can be taken back
}

function stepProjectile(world, pr, dt) {
  copy(pr.prev, pr.pos);
  pr.vel.y -= pr.gravity * dt;
  if (pr.drift) {
    const k = pr.drift * Math.sin(pr.age * DRIFT_FREQ + pr.driftPhase) * dt;
    pr.vel.x += pr.driftAxis.x * k; pr.vel.y += pr.driftAxis.y * k; pr.vel.z += pr.driftAxis.z * k;
  }
  pr.pos.x += pr.vel.x * dt; pr.pos.y += pr.vel.y * dt; pr.pos.z += pr.vel.z * dt;
  pr.age += dt;
  if (pr.owner === 'player') hitEnemies(world, pr);
  else hitPlayer(world, pr);
  if (!pr.dead) checkSurfaces(world, pr);
  if (!pr.dead && pr.age >= pr.life) kill(world, pr, pr.pos, 'life');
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
  const hit = segmentHit(pr.prev, pr.pos, herCentre(p), TUNING.player.radius + pr.radius);
  if (!hit) return;
  const result = hurtPlayer(world, { amount: pr.damage, from: copy(v(), pr.prev), sourceId: pr.owner, projectile: true, shot: pr });
  if (result === 'parried') {
    // Sent back at whoever fired it: its chest if it is alive, else straight back. The shot now hits enemies and hits
    // harder.
    pr.shooterId = pr.owner;
    pr.owner = 'player';
    const speed = len(pr.vel);
    const shooter = world.enemies.find((e) => e.id === pr.shooterId && e.state !== 'dead' && e.hp > 0) || null;
    const back = shooter ? norm(sub(enemyBody(shooter), hit.point)) : norm(scale(pr.vel, -1));
    pr.vel = scale(back, speed);
    pr.damage *= PROJECTILE.reflectFactor;
    pr.hitIds = [];
    copy(pr.pos, hit.point); copy(pr.prev, hit.point);
    return;
  }
  if (result === 'dodged') { pr.passed = true; return; }
  if (result === 'hit' && pr.onHit) pr.onHit(world, pr);
  kill(world, pr, hit.point);   // hit, blocked or immune
}

// A shot that can hit a head (headMult > 1) checks the head sphere first, so a head hit wins over the body.
function hitEnemies(world, pr) {
  const hits = [];
  for (const e of world.enemies) {
    if (e.state === 'dead' || pr.hitIds.includes(e.id)) continue;
    const body = segmentHit(pr.prev, pr.pos, enemyBody(e), e.radius + pr.radius);
    const head = pr.headMult > 1 ? segmentHit(pr.prev, pr.pos, enemyHead(e), (e.height || 1.6) * HEAD_RADIUS + pr.radius) : null;
    if (head && (!body || head.t <= body.t)) hits.push({ e, t: head.t, at: head.point, head: true });
    else if (body) hits.push({ e, t: body.t, at: body.point, head: false });
  }
  hits.sort((a, b) => a.t - b.t);
  for (const h of hits) {
    pr.hitIds.push(h.e.id);
    const mult = h.head ? pr.headMult : 1;
    if (h.head) emit(world, 'weakspot', { enemyId: h.e.id, pos: copy(v(), h.at) });
    const dealt = damageEnemy(world, h.e, {
      amount: pr.damage * mult,
      kind: 'shot',
      weapon: pr.weapon || undefined,
      knock: pr.knock,
      lift: pr.lift,
      from: copy(v(), pr.prev),
      hitstop: 0.03,
      canKill: true,
      shield: pr.shield,
      blow: pr.blow,
    });
    if (dealt > 0 && pr.move) openEnemy(world, h.e, pr.move, pr.weapon);
    if (!pr.pierce) { pr.direct = h.e.id; kill(world, pr, h.at); return; }
  }
}

function checkSurfaces(world, pr) {
  const h = TUNING.arena.half, wh = TUNING.arena.wallHeight;
  const p = pr.pos;
  const floor = groundAt(world, p.x, p.z);
  if (p.y <= floor) return kill(world, pr, v(p.x, floor, p.z));
  const stone = statueHit(world, pr.prev, p, pr.radius || 0);
  if (stone) {
    hurtStatue(world, stone.statue, pr.damage || 0, pr.vel);
    return kill(world, pr, stone.point);
  }
  if (p.y > wh) return kill(world, pr, v(p.x, wh, p.z));
  if (Math.abs(p.x) > h || Math.abs(p.z) > h) {
    return kill(world, pr, v(Math.max(-h, Math.min(h, p.x)), p.y, Math.max(-h, Math.min(h, p.z))));
  }
}

// A player blast: its damage goes to one enemy, the direct hit if it is still alive, else the nearest in radius.
// Every other enemy in radius is knocked down with no damage.
function playerBlast(world, pr, at, b) {
  const alive = world.enemies.filter((e) => e.state !== 'dead');
  const dOf = (e) => { const c = enemyBody(e); return Math.hypot(c.x - at.x, c.y - at.y, c.z - at.z); };
  const direct = alive.find((e) => e.id === pr.direct);
  let target = direct || null;
  if (!target) {
    let best = Infinity;
    for (const e of alive) {
      const d = dOf(e);
      if (d <= b.radius && d < best) { best = d; target = e; }
    }
  }
  for (const e of alive) {
    const d = dOf(e);
    if (e !== target && d > b.radius) continue;
    // Large enemies take more of a blast (data/enemies.js: large).
    const large = ENEMIES[e.type] && ENEMIES[e.type].large ? AIM.largeBlast : 1;
    const amount = e === target ? falloff(b, d) * large : 0;
    // The one that takes the damage is thrown harder than the ones only knocked.
    const hard = e === target;
    const dealt = damageEnemy(world, e, {
      amount,
      kind: 'blast',
      weapon: pr.weapon || undefined,
      knock: hard ? BLAST.knock : BLAST.nearKnock,
      lift: hard ? BLAST.lift : BLAST.nearLift,
      from: pr.held && e === direct ? null : copy(v(), at),
      hitstop: 0.06,
      canKill: true,
      shield: hard ? pr.shield ?? 3 : 1,
      blow: pr.blow,
    });
    if (hard && dealt > 0 && pr.move) openEnemy(world, e, pr.move, pr.weapon);
    if (e.state !== 'dead' && e.hp > 0) confuse(world, e);
  }
}

// A blast leaves the enemy staggering about for a while (sim/enemies/confused.js runs it).
function confuse(world, e) {
  const big = e.type === 'rook' || e.type === 'bishop';
  // A blow that lands during a reel does not shorten it.
  e.confusedUntil = Math.max(e.confusedUntil ?? 0, world.time + (big ? BLAST.confuseBig : BLAST.confuse));
  emit(world, 'confused', { enemyId: e.id });
}

// Ends a shot at point `at`. A shot with a blast explodes there. A player arrow with no blast stays where it ended
// (arrows.js). why: 'hit' or 'life' (its life ran out in the air).
function kill(world, pr, at, why = 'hit') {
  pr.dead = true;
  copy(pr.pos, at);
  if (pr.blast) explode(world, pr, at);
  else if (pr.onEnd) pr.onEnd(world, pr, at);   // a thrown card (sylladex.js)
  else if (pr.type === 'arrow' && pr.owner === 'player') stickArrow(world, pr, at, why, pr.direct);
}

function falloff(blast, d) {
  return blast.damage * (1 - 0.5 * Math.min(1, d / blast.radius));
}

// A blast of hers that no shot carried (sim/carry.js). `direct`: who holds it, so no shield is in the way.
export const explodeAt = (world, at, blast, weapon, direct, blow = null) => explode(world, { owner: 'player', blast, weapon, direct, blow, held: true }, at);

function explode(world, pr, at) {
  const b = pr.blast;
  emit(world, 'explosion', { pos: copy(v(), at), radius: b.radius });
  for (const s of standing(world)) {
    const d = Math.max(0, Math.hypot(s.x - at.x, s.z - at.z) - s.r);
    if (d <= b.radius) hurtStatue(world, s, falloff(b, d), sub(v(s.x, at.y, s.z), at));
  }
  if (pr.owner === 'player') playerBlast(world, pr, at, b);
  else {
    const p = world.player;
    const c = herCentre(p);
    const d = Math.hypot(c.x - at.x, c.y - at.y, c.z - at.z);
    if (d <= b.radius) hurtPlayer(world, { amount: falloff(b, d), from: copy(v(), at), sourceId: pr.owner, projectile: true, blast: true });
  }
}
