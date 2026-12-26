// raucous-ritardando.js: Abuse becomes Annihilate. While Abuse is held she is in blade mode: time slows, she stands
// still and is immune, and each light or heavy press cuts along a plane that contains her look direction. Left and
// right tilt that plane. Once 600 damage is dealt the next Annihilate press is one final slash on everything near her.
// Numbers: data/fraymotifs.js (RITARDANDO). Spec: docs/game-black-king.md section 7.
import { FRAYMOTIFS, RITARDANDO as R } from '../../data/fraymotifs.js';
import { TUNING } from '../../data/tuning.js';
import { ENEMIES } from '../../data/enemies.js';
import { v, sub, add, scale, dot, len, norm, cross } from '../vec.js';
import { rageFactor } from '../rage.js';
import { reprojectFacing } from '../gravity.js';
import { damageEnemy } from '../combat.js';
import { arm, beginEnding } from './flow.js';

const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });
const alive = (e) => e.state !== 'dead' && e.hp > 0;
const DEG = Math.PI / 180;
const CONE_COS = Math.cos(R.cutCone * DEG);
const GOAL = FRAYMOTIFS['raucous-ritardando'].goal;
const BOSSES = new Set(['rook', 'bishop']);

// The cut plane through her chest. It contains the look direction L and a second direction Q that is tilted by
// `deg` from straight up toward her side. Returns { origin, normal, look }; the normal is unit length.
export function planeFor(p, look, deg) {
  const up = p.up;
  let L = norm(look || v(0, 0, -1));
  if (len(L) < 1e-6) L = norm(p.facing);
  let S = cross(up, L);
  if (len(S) < 1e-6) { L = norm(p.facing); S = cross(up, L); }
  S = norm(S);
  const a = deg * DEG;
  const Q = add(scale(up, Math.cos(a)), scale(S, Math.sin(a)));
  const N = norm(cross(L, Q));
  return { origin: add(p.pos, scale(up, R.cutHeight)), normal: N, look: L };
}

// The body of an enemy: its feet at pos, its top at pos + up * height, a capsule of radius r.
function bodyOf(e) {
  const def = ENEMIES[e.type] || ENEMIES.pawn;
  return { r: e.radius ?? def.radius, h: e.height ?? def.height };
}

// True when the capsule of the enemy crosses the plane.
export function crossesPlane(e, plane) {
  const { r, h } = bodyOf(e);
  const s0 = dot(sub(e.pos, plane.origin), plane.normal);
  const top = add(e.pos, scale(e.up, h));
  const s1 = dot(sub(top, plane.origin), plane.normal);
  return Math.min(s0, s1) - r <= 0 && Math.max(s0, s1) + r >= 0;
}

// True when the enemy is within the cut's reach: range from her, and within the cone around the look direction.
export function inCutReach(p, e, look) {
  const { h } = bodyOf(e);
  const rel = sub(add(e.pos, scale(e.up, h / 2)), p.pos);
  const d = len(rel);
  if (d > R.cutRange) return false;
  if (d < 1e-6) return true;
  return dot(scale(rel, 1 / d), look) >= CONE_COS;
}

// One cut: every living enemy in reach whose body crosses the plane takes the damage. Emits 'cut'.
function cutWith(world, m, plane, heavy) {
  const p = world.player;
  const amount = R.cutDamage * rageFactor(p, TUNING.rage.damageMax);
  const enemyIds = [];
  const hitList = [];
  for (const e of world.enemies) {
    if (!alive(e) || !inCutReach(p, e, plane.look) || !crossesPlane(e, plane)) continue;
    enemyIds.push(e.id);
    hitList.push(e);
  }
  const killed = [];
  for (const e of hitList) {
    damageEnemy(world, e, { amount, kind: 'cut', from: p.pos, hitstop: 0, canKill: true, weapon: 'axe', heavy: true });
    if (!alive(e)) killed.push(e.id);
  }
  emit(world, 'cut', { origin: { ...plane.origin }, normal: { ...plane.normal }, enemyIds, killed, heavy, final: false });
  return enemyIds.length;
}

// The final slash: a flat plane at her chest, on every living enemy within range. Pawns die; rook and bishop take 250.
// Shields do not stop it. Starts the ending.
function slash(world, m) {
  const p = world.player;
  const origin = add(p.pos, scale(p.up, R.cutHeight));
  const normal = { x: p.up.x, y: p.up.y, z: p.up.z };
  const hitList = world.enemies.filter((e) => alive(e) && len(sub(e.pos, p.pos)) <= R.slashRange);
  const enemyIds = hitList.map((e) => e.id);
  const killed = [];
  for (const e of hitList) {
    const amount = BOSSES.has(e.type) ? R.slashBossDamage : e.hp;
    damageEnemy(world, e, { amount, kind: 'abuse', from: p.pos, hitstop: 0, canKill: true, weapon: 'axe', heavy: true });
    if (!alive(e)) killed.push(e.id);
  }
  m.data.prevWeapon = p.weapon;   // the slash is always the axe; finish gives her weapon back
  p.weapon = 'axe';
  p.buffer = null;
  emit(world, 'cut', { origin, normal, enemyIds, killed, heavy: true, final: true, freeze: R.slashFreeze });
  beginEnding(world, R.slashEnding);
}

// Turns her to the look direction, in the plane of her up, and holds her still.
function faceLook(p, look) {
  const f = norm(sub(look, scale(p.up, dot(look, p.up))));
  if (len(f) > 1e-6) p.facing = f;
  reprojectFacing(p);
}

function startBlade(world, m, input) {
  const p = world.player;
  const d = m.data;
  p.attack = null;
  p.blocking = false;
  p.buffer = null;
  d.blade = {
    time: 0, angle: R.defaultAngle, cuts: 0, cutReady: 0,
    weapon: p.weapon, prevScale: world.enemyTimeScale, look: norm(input.look || v(0, 0, -1))
  };
  p.weapon = 'axe';
  world.enemyTimeScale = R.enemySlow;
  p.state = 'attack';
  p.stateTime = 0;
  faceLook(p, d.blade.look);
}

// Ends a blade session: a tap cuts once at the default angle when nothing was cut yet. Restores the world.
function endBlade(world, m, tap) {
  const p = world.player;
  const d = m.data;
  const b = d.blade;
  if (!b) return;
  if (tap && b.cuts === 0) {
    cutWith(world, m, planeFor(p, b.look, R.defaultAngle), false);
    b.cuts++;
  }
  d.blade = null;
  d.cooldown = R.cooldown;
  restoreBlade(world, b);
}

// Puts back what blade mode changed. Used by endBlade and by finish, so every way of ending restores it the same way.
function restoreBlade(world, b) {
  const p = world.player;
  p.weapon = b.weapon;
  world.enemyTimeScale = b.prevScale;
  if (p.state === 'attack' && !p.attack) { p.state = 'free'; p.stateTime = 0; }
}

// One blade step: aim, cut on presses, and end on release or after the hold limit.
function bladeStep(world, m, input, dt) {
  const p = world.player;
  const b = m.data.blade;
  b.time += dt;
  b.cutReady = Math.max(0, b.cutReady - dt);
  b.angle = (((b.angle + input.move.x * R.aimRate * dt) % 360) + 360) % 360;
  b.look = norm(input.look || b.look);
  p.attack = null;
  p.buffer = null;
  faceLook(p, b.look);
  const pr = input.pressed;
  if (pr.light || pr.heavy) {
    if (b.cutReady <= 0) {
      const heavy = !pr.light;
      const plane = planeFor(p, b.look, heavy ? b.angle + 90 : b.angle);
      b.cutReady = R.cutInterval;
      cutWith(world, m, plane, heavy);
      b.cuts++;
    }
  }
  if (!input.held.abuse) { endBlade(world, m, true); return; }
  if (b.time >= R.bladeMax) { endBlade(world, m, false); }
}

export default {
  start(world, m) {
    m.data = { blade: null, cooldown: 0 };
  },

  // Runs each countdown step. Blade time is counted in the step's own time; the countdown itself runs slower.
  update(world, m, input, dt) {
    const d = m.data;
    if (d.cooldown > 0) d.cooldown = Math.max(0, d.cooldown - dt);
    if (d.blade) {
      bladeStep(world, m, input, dt);
      // The countdown clock runs at clockSlow while a blade session is on.
      if (d.blade) m.time -= dt * (1 - R.clockSlow);
    }
    if (!m.armed && m.progress >= GOAL) arm(world);
  },

  hook(world, m, name, data) {
    const d = m.data;
    if (name === 'damage') {
      m.progress += data.amount;
    } else if (name === 'judge') {
      // She is immune while the blade is out.
      if (d.blade) return 'immune';
    } else if (name === 'abusePress') {
      // Every Abuse press is an Annihilate press during the motif. Presses that do nothing are used up too.
      if (m.ending) return true;
      if (m.armed) { slash(world, m); return true; }
      if (d.blade || d.cooldown > 0) return true;
      startBlade(world, m, data.input || { look: v(0, 0, -1), move: { x: 0, y: 0 }, pressed: {}, held: {} });
      return true;
    }
    return undefined;
  },

  // A blade session that is still out when the motif ends is ended first, then the world is restored.
  finish(world, m) {
    const d = m.data;
    if (d && d.blade) {
      const b = d.blade;
      d.blade = null;
      restoreBlade(world, b);
    }
    if (d && d.prevWeapon) { world.player.weapon = d.prevWeapon; d.prevWeapon = null; }
  }
};
