// attackMotion.js: how an attack moves her: the lunge at its target (also up and down in the air), slipping behind
// it, the hop, going up with a launched enemy, and hanging in the air while she swings. In zero gravity an attack
// only turns her: she has nothing to push off from, so no lunge and no slipping behind. Only the ball and chain takes
// her along, forward and down (haul).
import { v, add, sub, scale, dot, cross, len, norm, flat } from './vec.js';
import { clamp, alive, radiusOf, findEnemy, planeDir } from './common.js';
import { TUNING } from '../data/tuning.js';
import { MOVES } from '../data/ranged.js';
import { WEAPONS } from '../data/weapons.js';
import { reprojectFacing } from './gravity.js';

const LUNGE_CLEAR = 0.3;  // m kept between a lunge and an enemy ahead of it
const CLIMB_OVER = 0.4, CLIMB_OFF = 3, CLIMB_BACK = 2;   // m over its head a climb ends, and m/s up and back she still has then
const CLIMB_NEAR = 0.32, CLIMB_IN = 0.06;   // m from its front while she runs up it, and s to get there
const WALL_MARGIN = 1;    // m kept from the arena wall when a behind move puts her there
const targetOf = (world, a) => { const e = findEnemy(world, a.target); return alive(e) ? e : null; };

// How far a move lunges: its own way, and further when its target stands out of reach. extra: m the clean cut
// (feller.js) lets her chase further. k: share of it her weapon covers (the axe is heavy). near: m from the target's body she
// goes for, when that is less than the move's reach would have it (fists, knees and elbows must touch).
export function lungeOf(p, def, target, extra = 0, k = 1, near = Infinity) {
  const own = (def.lunge || 0) * TUNING.aim.lunge * k;
  if (!target || !(def.reach > 0) || def.behind || def.hook || def.sling || def.hop) return own;
  const gap = len(flat(sub(target.pos, p.pos), p.up)) - radiusOf(target) - Math.min(def.reach * 0.75, near);
  // the whip is long enough as it is
  const chase = Math.max(0, Math.min(TUNING.aim.chase, TUNING.aim.chaseTo - def.reach)) * k;
  return Math.max(own, Math.min(gap, own + chase + extra * k));
}

// Start-up: she keeps turning to her target and moves in on it. She stops short of any enemy in the way.
export function lunge(world, a, dt) {
  const p = world.player, t = targetOf(world, a), def = a.def;
  if (t && !def.behind && !def.sling && !a.aimed) {
    const f = planeDir(sub(t.pos, p.pos), p.up);
    if (f) { p.facing = f; reprojectFacing(p); }
  }
  if (p.drifting) return;
  const left = Math.max(a.startup - a.time + dt, dt);
  // In the air she goes to its height as well. The knives (`keeps`) never take her down, but for a flying attack.
  if (t && !p.grounded && !p.flying && def.reach > 0 && !def.sling) {
    const up = dot(sub(t.pos, p.pos), p.up), most = (def.fly ? TUNING.aim.flyHeight : TUNING.aim.airRise) * (dt / a.startup);
    const low = WEAPONS[a.weapon].keeps && !def.fly ? 0 : -most;
    p.pos = add(p.pos, scale(p.up, clamp(up * Math.min(1, dt / left), low, most)));
  }
  if (a.lungeLeft <= 0) return;
  const dir = planeDir(p.facing, p.up);
  if (!dir) return;
  const step = Math.min(a.lungeLeft, (a.lunge * dt) / a.startup, clearAhead(world, p, dir, Math.min(LUNGE_CLEAR, Math.max(0, a.near - TUNING.player.radius))));
  if (step <= 0) return;
  const h = TUNING.arena.half - WALL_MARGIN / 2, q = add(p.pos, scale(dir, step));
  p.pos = p.up.y > 0.99 ? v(clamp(q.x, -h, h), q.y, clamp(q.z, -h, h)) : q;
  a.lungeLeft -= step;
}

// A weapon with a `haul` takes her along in zero gravity, always forward and down: straight at an enemy well below her,
// else `down` degrees under level, the way her target lies or she faces. So a throw always costs her height, whatever
// she was doing, and she cannot stay up on it. She stops in front of the enemy she went for.
export function haul(world, a) {
  const p = world.player, H = WEAPONS[a.weapon].haul;
  if (!H || !p.drifting) return;
  const t = targetOf(world, a), way = t ? sub(t.pos, p.pos) : p.facing, d = len(way);
  if (!a.hauled) {
    a.hauled = true;
    const drop = -dot(way, p.up), ahead = flat(way, p.up), l = len(ahead);
    const angle = Math.max(H.down * Math.PI / 180, Math.atan2(drop, l));
    const on = l > 1e-6 ? scale(ahead, 1 / l) : v();
    const dir = add(scale(on, Math.cos(angle)), scale(p.up, -Math.sin(angle)));
    p.vel = scale(dir, Math.max(dot(p.vel, dir), H.quick + (H.full - H.quick) * a.charge));
  } else if (t && d > 1e-6 && d < radiusOf(t) + TUNING.player.radius + LUNGE_CLEAR) {
    const dir = scale(way, 1 / d);
    p.vel = add(p.vel, scale(dir, Math.min(0, -dot(p.vel, dir))));
  }
}

// `behind` moves: during start-up she runs round her target to its far side, facing it, inside the arena. Round, not
// through: the enemy is pushed off by her body (enemies/index.js separate). It loses sight of her for a moment, so a
// raised shield does not turn with her.
export function moveBehind(world, a, dt) {
  const p = world.player, t = a.def.behind && !p.drifting ? targetOf(world, a) : null;
  if (!t) return;
  const from = flat(sub(p.pos, t.pos), p.up), l = len(from);
  if (l < 1e-6) return;
  const touch = radiusOf(t) + TUNING.player.radius + LUNGE_CLEAR;
  if (!a.round) {
    const dir = scale(from, 1 / l), side = cross(p.up, dir);
    a.round = { dir, side: dot(side, p.facing) < 0 ? scale(side, -1) : side, r: l };
    t.lostUntil = world.time + MOVES.lost;
  }
  const R = a.round, u = clamp(a.time / a.startup, 0, 1), turn = Math.PI * u;
  const r = Math.max(touch, R.r + (radiusOf(t) + MOVES.behindGap - R.r) * u);
  const out = add(scale(R.dir, Math.cos(turn)), scale(R.side, Math.sin(turn)));
  const step = flat(sub(add(t.pos, scale(out, r)), p.pos), p.up);
  const h = TUNING.arena.half - WALL_MARGIN;
  p.pos = v(clamp(p.pos.x + step.x, -h, h), p.pos.y + step.y, clamp(p.pos.z + step.z, -h, h));
  p.facing = scale(out, -1);
  reprojectFacing(p);
}

// `hop: [back, up]`: on the first active step she is pushed back along her facing and up along her up. A `rise` goes
// on as an air attack.
export function hop(p, def, a) {
  a.hopped = true;
  const [back, up] = def.hop;
  const f = planeDir(p.facing, p.up) || v();
  const vy = dot(p.vel, p.up);
  p.vel = add(p.vel, add(scale(f, -back), scale(p.up, up - vy)));
  if (up > 0) p.grounded = false;
  if (def.rise) a.air = true;
}

// `drive`: she keeps going through the blow, the way she faces. In zero gravity it pulls her where she looks, like a propeller.
export function drive(p, speed) {
  if (p.drifting) {
    const dir = norm(p.look || p.facing);
    p.vel = scale(dir, Math.max(speed, dot(p.vel, dir)));
    return;
  }
  const f = planeDir(p.facing, p.up);
  if (f) p.vel = add(scale(f, speed), scale(p.up, dot(p.vel, p.up)));
}

// `cling`: she is on it by the time the first blow is due, and stays on it until the last.
export function cling(world, a, dt) {
  const p = world.player, t = targetOf(world, a);
  if (!t) return;
  const from = sub(p.pos, t.pos), l = len(from), out = l > 1e-6 ? scale(from, 1 / l) : scale(p.facing, -1);
  const at = add(t.pos, scale(out, radiusOf(t) + TUNING.player.radius)), left = Math.max(a.startup - a.time + dt, dt);
  p.pos = add(p.pos, scale(sub(at, p.pos), Math.min(1, dt / left)));
  p.vel = v(t.vel.x, t.vel.y, t.vel.z);
}

// `climb`: she runs up its front during the blows (enemies/index.js separate leaves the two alone meanwhile), is a little over
// its head when they are done, and pushes off backwards.
export function climb(world, a, dt) {
  const p = world.player, t = targetOf(world, a), last = a.time + 1 / 60 >= a.startup + a.active;
  const out = t && (planeDir(sub(p.pos, t.pos), p.up) || planeDir(scale(p.facing, -1), p.up));
  p.vel = scale(p.up, last ? CLIMB_OFF : ((t ? t.height : TUNING.player.height) + CLIMB_OVER) / a.active);
  if (out && last) p.vel = add(p.vel, scale(out, CLIMB_BACK));
  else if (out) {
    const gap = len(flat(sub(p.pos, t.pos), p.up)) - radiusOf(t) * 0.5 - CLIMB_NEAR;
    p.pos = add(p.pos, scale(out, -gap * Math.min(1, dt / CLIMB_IN)));
  }
  p.grounded = false;
  a.air = true;
}

function clearAhead(world, p, dir, clear) {
  let max = Infinity;
  for (const e of world.enemies) {
    if (!alive(e) || e.state === 'abused') continue;
    const whole = sub(e.pos, p.pos), rel = flat(whole, p.up);
    if (Math.abs(dot(whole, p.up)) > TUNING.player.height) continue;   // over it or under it
    const t = dot(rel, dir);
    if (t <= 0) continue;
    const lateral = len(sub(rel, scale(dir, t)));
    if (lateral > radiusOf(e) + TUNING.player.radius) continue;
    max = Math.min(max, t - radiusOf(e) - TUNING.player.radius - clear);
  }
  return Math.max(0, max);
}

// An air slam does not end in mid-air: its blow goes on until she is down, from any height. a.falling: it is waiting for
// the floor (render/actors.js holds the pose).
export function holdSlam(p, a, w) {
  const end = a.startup + a.active;
  a.falling = a.key === w.start.airHeavy && a.def.lift < 0 && a.time >= end && a.activeEndAt === null
    && !p.grounded && !p.flying && !p.drifting;
  if (a.falling) a.time = end - 1e-6;
}

// Air attacks hover: no downward speed. An air slam (negative lift) drops her during its active phase.
// The knives (`keeps`) cancel that step's gravity too, so that she does not sink at all. With the bow and the RPG (`falls`)
// nothing holds her up.
export function holdAir(p, a, dt) {
  if (p.flying) return;   // flight sets the height itself
  const vy = dot(p.vel, p.up);
  const slam = a.phase === 'active' && a.def.lift < 0;
  if ((p.drifting || WEAPONS[a.weapon].falls) && !slam) return;   // in zero gravity her momentum stays as it is
  const hold = WEAPONS[a.weapon].keeps ? TUNING.player.gravity * dt : 0;
  const target = slam ? a.def.lift : Math.max(vy, hold);
  if (target !== vy) p.vel = add(p.vel, scale(p.up, target - vy));
}
