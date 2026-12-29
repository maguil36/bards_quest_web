// targeting.js: whom an attack goes for. A press turns her at once, all the way round if need be: the lock first, then the
// enemy the stick points at, then the one she is already on, then the nearest (docs/game-black-king-feel.md section 5).
import { sub, scale, dot, len, flat } from './vec.js';
import { TUNING } from '../data/tuning.js';
import { ENEMIES } from '../data/enemies.js';
import { moveBasis } from './player.js';

const alive = (e) => !!e && e.state !== 'dead' && e.hp > 0 && e.state !== 'abused';
const radiusOf = (e) => (ENEMIES[e.type] || ENEMIES.pawn).radius;

// Where the stick points in the world, kept on her every step (p.stick), or null when it is let go.
export function storeStick(p, input) {
  const m = input.move;
  if (Math.hypot(m.x, m.y) < TUNING.aim.stick) { p.stick = null; return; }
  const { forward, right } = moveBasis(p, input.moveLook || input.look), l = Math.hypot(m.x, m.y);
  p.stick = { x: (right.x * m.x + forward.x * m.y) / l, y: (right.y * m.x + forward.y * m.y) / l, z: (right.z * m.x + forward.z * m.y) / l };
}

// The enemy a move with this reach goes for, or null. `stick`: false for a launcher, whose "back" is not a direction.
export function pickTarget(world, reach, stick = true) {
  const p = world.player, A = TUNING.aim, lock = world.enemies.find((e) => e.id === p.lockId);
  if (alive(lock)) return lock;
  const near = [];
  for (const e of world.enemies) {
    if (!alive(e)) continue;
    const rel = sub(e.pos, p.pos), side = flat(rel, p.up), d = len(side), h = Math.abs(dot(rel, p.up));
    if (d > reach + A.extra + radiusOf(e) || h > (p.grounded ? A.height : A.airHeight)) continue;
    near.push({ e, d, h, dir: d > 1e-6 ? scale(side, 1 / d) : null });
  }
  // The whip cannot finish anyone, so it leaves the ones that reel, freshly broken, to her Abuse while someone else is up.
  const up = p.weapon === 'whip' ? near.filter((n) => !(n.e.broken && world.time < (n.e.confusedUntil ?? 0))) : near, list = up.length ? up : near;
  const cos = (n, dir) => (n.dir ? dot(n.dir, dir) : 1);
  const best = (from, score) => from.reduce((b, n) => { const s = score(n); return s < b.s ? { s, n } : b; }, { s: Infinity, n: null }).n;
  // In the air, someone at her height comes before someone below.
  const far = (n) => n.d + n.h * A.heightCost;
  if (stick && p.stick) {
    const cone = Math.cos((A.cone * Math.PI) / 180);
    const n = best(list.filter((x) => cos(x, p.stick) >= cone), (x) => far(x) * (2 - cos(x, p.stick)));
    if (n) return n.e;
  } else {
    const now = list.find((n) => n.e.id === p.targetId);
    if (now && now.d <= reach + A.keep + radiusOf(now.e)) return now.e;
  }
  const n = best(list, (x) => far(x) * (1 + A.turnCost * (1 - cos(x, p.facing))));
  return n ? n.e : null;
}
