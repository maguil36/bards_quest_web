// throwAxe.js: the axe she throws (Axe Me Anything). It flies at her target, sticks in the first one it hits, and stays
// there until she pulls it out (hands.js takeAxe): world.axe = { state: 'fly' | 'stuck' | 'fall' | 'floor', pos, dir, spin, enemyId, nailed }. Off an enemy that dies, or after a miss, it lies on the floor. While it is
// gone she fights with her hands (hands.js).
import { v, add, sub, scale, dot, flat, len, norm, copy } from './vec.js';
import { emit, clamp, radiusOf, findEnemy, alive } from './common.js';
import { TUNING } from '../data/tuning.js';
import { frameOf, toFrame, fromFrame, inReach } from './arrows.js';
import { wound } from './feller.js';
import { groundAt } from './ground.js';
import { statueHit, hurtStatue } from './field.js';

const CHEST = 1.1;       // m above her feet: where it leaves her hand
const FLOOR_Y = 0.12;    // m: its height lying on the floor
const bodyOf = (e) => add(e.pos, scale(e.up, (e.height || 1.6) * 0.5));

// Distance from point p to the segment a-b.
function segDist(p, a, b) {
  const ab = sub(b, a), l2 = dot(ab, ab);
  const t = l2 > 1e-9 ? clamp(dot(sub(p, a), ab) / l2, 0, 1) : 0;
  return len(sub(p, add(a, scale(ab, t))));
}

// The first active step of the throw. amount: its damage, Rage included.
export function throwAxe(world, a, amount) {
  const p = world.player, from = add(p.pos, scale(p.up, CHEST)), t = findEnemy(world, a.target);
  let dir = alive(t) ? norm(sub(bodyOf(t), from)) : norm(flat(p.facing, p.up));
  if (len(dir) === 0) dir = v(0, 0, -1);
  world.axe = { state: 'fly', pos: from, dir, spin: 0, flown: 0, amount, def: a.def, blow: a.blow, enemyId: null, local: null, since: world.time };
  emit(world, 'axeThrow', { pos: copy(v(), from) });
}

// Out of the air, or out of a body: down to the floor under it.
function drop(world, x) {
  const h = TUNING.arena.half - 0.5;
  Object.assign(x, { state: 'fall', enemyId: null, local: null, fall: 0 });
  x.pos = v(clamp(x.pos.x, -h, h), x.pos.y, clamp(x.pos.z, -h, h));
  x.pos.y = Math.max(groundAt(world, x.pos.x, x.pos.z) + FLOOR_Y, x.pos.y);
}

function falls(world, x, dt) {
  x.fall += TUNING.player.gravity * dt;
  x.pos.y -= x.fall * dt;
  const floor = groundAt(world, x.pos.x, x.pos.z) + FLOOR_Y;
  if (x.pos.y > floor) return;
  x.pos.y = floor;
  x.state = 'floor';
  x.since = world.time;
  emit(world, 'axeDown', { pos: copy(v(), x.pos) });
}

function fly(world, x, dt, damageEnemy) {
  const T = TUNING.axe, h = TUNING.arena.half, prev = x.pos;
  x.pos = add(prev, scale(x.dir, T.speed * dt));
  x.flown += T.speed * dt;
  x.spin += T.spin * dt;
  for (const e of world.enemies) {
    if (!alive(e) || e.state === 'abused' || segDist(bodyOf(e), prev, x.pos) > radiusOf(e) + T.radius) continue;
    emit(world, 'combo', { id: x.def.combo });
    damageEnemy(world, e, { amount: x.amount, kind: 'heavy', heavy: true, weapon: 'axe', knock: x.def.knock, from: prev, hitstop: x.def.hitstop, blow: x.blow });
    if (!alive(e)) { drop(world, x); return; }
    if (x.def.wound) wound(world, e, x.def.wound);
    const f = frameOf(e);
    Object.assign(x, { state: 'stuck', enemyId: e.id, since: world.time, local: { pos: toFrame(sub(bodyOf(e), e.pos), f), dir: toFrame(x.dir, f) } });
    emit(world, 'axeStuck', { enemyId: e.id, pos: copy(v(), x.pos) });
    return;
  }
  const stone = statueHit(world, prev, x.pos, T.radius);
  if (stone) {
    hurtStatue(world, stone.statue, x.amount, x.dir);
    copy(x.pos, stone.point);
    drop(world, x);
    return;
  }
  const { x: px, y, z } = x.pos;
  if (x.flown >= T.range || y <= groundAt(world, px, z) + FLOOR_Y || y >= TUNING.arena.wallHeight || Math.abs(px) >= h || Math.abs(z) >= h) drop(world, x);
}

export function updateAxe(world, dt, damageEnemy) {
  const x = world.axe;
  if (!x) return;
  if (world.motif) { world.axe = null; return; }   // a fraymotif calls every weapon to her
  if (x.state === 'fly') fly(world, x, dt, damageEnemy);
  else if (x.state === 'fall') falls(world, x, dt);
  else if (x.state === 'stuck') {
    const e = findEnemy(world, x.enemyId);
    if (!alive(e)) { drop(world, x); return; }
    const f = frameOf(e);
    x.pos = add(e.pos, fromFrame(x.local.pos, f));
    x.dir = norm(fromFrame(x.local.dir, f));
  }
}

// Is it where she can take hold of it?
export function axeNear(world) {
  const x = world.axe;
  return !!x && (x.state === 'stuck' || x.state === 'floor') && world.time - x.since >= TUNING.axe.wait && inReach(world.player, x.pos);
}

// The one it is stuck in, when that one is within her reach.
export const axeVictim = (world) => (axeNear(world) && world.axe.state === 'stuck' ? findEnemy(world, world.axe.enemyId) : null);
