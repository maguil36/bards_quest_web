// toss.js: the axe that leaves her hand (X3, Hatchet Job). The move's active part is its flight: out at its target (or along
// her facing), and back to her hand. It hits on the way out (the move's own damage) and on the way back (toss.back). The
// axe's point is the only thing that moves: she stands still. combat.js calls stepToss on each active step.
import { v, add, sub, scale, flat, len, norm, copy, dot } from './vec.js';
import { TUNING } from '../data/tuning.js';
import { ENEMIES } from '../data/enemies.js';

const TOSS_R = 12;       // m the axe flies with nobody to aim at, and at most
const CATCH_GAP = 2.5;   // m past its target it flies, so it goes right through
const SPIN = 22;         // rad/s the axe turns
const CHEST = 1.1;       // m above her feet: where the axe starts and ends
const radiusOf = (e) => (ENEMIES[e.type] || ENEMIES.pawn).radius;
const bodyOf = (e) => add(e.pos, scale(e.up, (e.height || 1.6) * 0.5));
const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// Distance from point p to the segment a-b.
function segDist(p, a, b) {
  const ab = sub(b, a), l2 = dot(ab, ab);
  const t = l2 > 1e-9 ? clamp(dot(sub(p, a), ab) / l2, 0, 1) : 0;
  return len(sub(p, add(a, scale(ab, t))));
}

const FLOOR_GAP = 0.8;   // m: the axe turns end over end, so its middle stays this far over the floor
// The arena box keeps the axe in: x and z within the walls, y between the floor and the ceiling.
function inBox(pt) {
  const h = TUNING.arena.half, top = TUNING.arena.wallHeight;
  return v(clamp(pt.x, -h, h), clamp(pt.y, FLOOR_GAP, top), clamp(pt.z, -h, h));
}

// Called from combat.js hitActive on each active step. `applyMove(world, a, e, def)` is passed in (combat.js imports this file).
export function stepToss(world, a, applyMove) {
  const p = world.player, def = a.def, T = def.toss;
  const chest = add(p.pos, scale(p.up, CHEST));
  if (!a.toss) {
    a.toss = { pos: copy(v(), chest), spin: 0, dir: null, r: TOSS_R, hit: { out: [], back: [] } };
    emit(world, 'toss', { pos: copy(v(), chest) });
  }
  const t = a.toss;
  const u = clamp((a.time - a.startup) / a.active, 0, 1);
  const tgt = world.enemies.find((e) => e.id === a.target);
  const live = !!tgt && tgt.state !== 'dead' && tgt.hp > 0;
  // Out, and until it has hit its target, it aims at the target. After that its path stays as it is.
  if (u < 0.5 && !t.hit.out.includes(a.target)) {
    if (live) {
      const to = sub(bodyOf(tgt), chest);
      t.dir = norm(to);
      t.r = Math.min(TOSS_R, len(to) + CATCH_GAP);
    } else {
      t.dir = norm(flat(p.facing, p.up));
      if (len(t.dir) === 0) t.dir = norm(v(0, 0, -1));
      t.r = TOSS_R;
    }
  }
  const prev = copy(v(), t.pos);
  copy(t.pos, inBox(add(chest, scale(t.dir || v(0, 0, -1), t.r * Math.sin(Math.PI * u)))));
  t.spin = SPIN * (a.time - a.startup);
  // Each leg hits every living enemy its path crosses, once, and at most `targets` of them.
  const leg = u < 0.5 ? 'out' : 'back';
  for (const e of world.enemies) {
    if (e.state === 'dead' || e.hp <= 0 || e.state === 'abused') continue;
    if (t.hit[leg].includes(e.id) || t.hit[leg].length >= (def.targets || 1)) continue;
    if (segDist(bodyOf(e), prev, t.pos) > radiusOf(e) + T.radius) continue;
    t.hit[leg].push(e.id);
    if (leg === 'out') applyMove(world, a, e, def);
    else applyMove(world, a, e, { ...def, damage: T.back, notch: 0, knock: 0, lift: 2, combo: undefined });
  }
}

// The active part is over: the axe is back in her hand at her chest.
export function endToss(world, a) {
  if (!a.toss) return;
  const p = world.player;
  copy(a.toss.pos, add(p.pos, scale(p.up, CHEST)));
  emit(world, 'tossCatch', { pos: copy(v(), a.toss.pos) });
  a.toss = null;
}
