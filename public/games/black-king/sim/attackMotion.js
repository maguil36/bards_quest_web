// attackMotion.js: how an attack moves her: the lunge at its target (also up and down in the air), slipping behind it, the
// hop, going up with a launched enemy, and hanging in the air while she swings.
import { v, add, sub, scale, dot, len, flat } from './vec.js';
import { TUNING } from '../data/tuning.js';
import { ENEMIES } from '../data/enemies.js';
import { MOVES } from '../data/ranged.js';
import { reprojectFacing } from './gravity.js';
import { planeDir } from './ranged.js';

const LUNGE_CLEAR = 0.3;  // m kept between a lunge and an enemy ahead of it
const WALL_MARGIN = 1;    // m kept from the arena wall when a behind move puts her there
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const alive = (e) => !!e && e.state !== 'dead' && e.hp > 0;
const radiusOf = (e) => (ENEMIES[e.type] || ENEMIES.pawn).radius;
const targetOf = (world, a) => { const e = a.target == null ? null : world.enemies.find((o) => o.id === a.target); return alive(e) ? e : null; };

// How far a move lunges: its own way, and further when its target stands out of reach.
// extra: m the clean cut (feller.js) lets her chase further.
export function lungeOf(p, def, target, extra = 0) {
  const own = (def.lunge || 0) * TUNING.aim.lunge;
  if (!target || !(def.reach > 0) || def.behind || def.hook || def.sling || def.hop) return own;
  const gap = len(flat(sub(target.pos, p.pos), p.up)) - radiusOf(target) - def.reach * 0.75;
  const chase = Math.max(0, Math.min(TUNING.aim.chase, TUNING.aim.chaseTo - def.reach));   // the whip is long enough as it is
  return Math.max(own, Math.min(gap, own + chase + extra));
}

// Start-up: she keeps turning to her target and moves in on it. She stops short of any enemy in the way.
export function lunge(world, a, dt) {
  const p = world.player, t = targetOf(world, a), def = a.def;
  if (t && !def.behind && !def.sling && !a.aimed) {
    const f = planeDir(sub(t.pos, p.pos), p.up);
    if (f) { p.facing = f; reprojectFacing(p); }
  }
  const left = Math.max(a.startup - a.time + dt, dt);
  // In the air she goes to its height as well.
  if (t && !p.grounded && !p.flying && !p.drifting && def.reach > 0 && !def.sling) {
    const up = dot(sub(t.pos, p.pos), p.up), most = (def.fly ? TUNING.aim.flyHeight : TUNING.aim.airRise) * (dt / a.startup);
    p.pos = add(p.pos, scale(p.up, clamp(up * Math.min(1, dt / left), -most, most)));
  }
  if (a.lungeLeft <= 0) return;
  const dir = planeDir(p.facing, p.up);
  if (!dir) return;
  const step = Math.min(a.lungeLeft, (a.lunge * dt) / a.startup, clearAhead(world, p, dir));
  if (step <= 0) return;
  const h = TUNING.arena.half - WALL_MARGIN / 2, q = add(p.pos, scale(dir, step));
  p.pos = p.up.y > 0.99 ? v(clamp(q.x, -h, h), q.y, clamp(q.z, -h, h)) : q;
  a.lungeLeft -= step;
}

// `behind` moves: during start-up she slides to the far side of her target, facing it, inside the arena.
export function moveBehind(world, a, dt) {
  const p = world.player, t = a.def.behind ? targetOf(world, a) : null;
  if (!t) return;
  const d = flat(sub(t.pos, p.pos), p.up);
  const l = len(d);
  if (l < 1e-6) return;
  const dir = scale(d, 1 / l);
  const want = add(t.pos, scale(dir, radiusOf(t) + MOVES.behindGap));
  const left = Math.max(a.startup - a.time, dt);
  const delta = scale(flat(sub(want, p.pos), p.up), Math.min(1, dt / left));
  const h = TUNING.arena.half - WALL_MARGIN;
  p.pos = v(clamp(p.pos.x + delta.x, -h, h), p.pos.y + delta.y, clamp(p.pos.z + delta.z, -h, h));
  p.facing = scale(dir, -1);
  reprojectFacing(p);
}

// `hop: [back, up]`: on the first active step she is pushed back along her facing and up along her up. A `rise` goes on
// as an air attack.
export function hop(p, def, a) {
  a.hopped = true;
  const [back, up] = def.hop;
  const f = planeDir(p.facing, p.up) || v();
  const vy = dot(p.vel, p.up);
  p.vel = add(p.vel, add(scale(f, -back), scale(p.up, up - vy)));
  if (up > 0) p.grounded = false;
  if (def.rise) a.air = true;
}

function clearAhead(world, p, dir) {
  let max = Infinity;
  for (const e of world.enemies) {
    if (!alive(e) || e.state === 'abused') continue;
    const whole = sub(e.pos, p.pos), rel = flat(whole, p.up);
    if (Math.abs(dot(whole, p.up)) > TUNING.player.height) continue;   // over it or under it
    const t = dot(rel, dir);
    if (t <= 0) continue;
    const lateral = len(sub(rel, scale(dir, t)));
    if (lateral > radiusOf(e) + TUNING.player.radius) continue;
    max = Math.min(max, t - radiusOf(e) - TUNING.player.radius - LUNGE_CLEAR);
  }
  return Math.max(0, max);
}

// Air attacks hover: no downward speed. An air slam (negative lift) drops her during its active phase.
export function holdAir(p, a) {
  if (p.flying) return;   // flight sets the height itself
  const vy = dot(p.vel, p.up);
  const slam = a.phase === 'active' && a.def.lift < 0;
  if (p.drifting && !slam) return;   // in zero gravity her momentum stays as it is
  const target = slam ? a.def.lift : Math.max(vy, 0);
  if (target !== vy) p.vel = add(p.vel, scale(p.up, target - vy));
}
