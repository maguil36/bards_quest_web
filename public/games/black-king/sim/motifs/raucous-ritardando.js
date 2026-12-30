// raucous-ritardando.js: Abuse becomes Annihilate. Each press costs Rage (bladeCost). While Abuse is held she is in
// blade mode: time slows, she stands still and is immune, and the blade stick (input.blade) draws the cut. Pushed out,
// it turns the line; thrown back across the middle, or let go, the line cuts. A light press cuts along the line, a
// heavy one straight down. A pawn is cut down whole; a rook or bishop takes damage until it is broken. Once 600 damage
// is dealt the next Annihilate press is one final slash on everything near her. Numbers: data/fraymotifs.js
// (RITARDANDO). Spec: docs/game-black-king.md section 7.
import { FRAYMOTIFS, RITARDANDO as R } from '../../data/fraymotifs.js';
import { TUNING } from '../../data/tuning.js';
import { ENEMIES } from '../../data/enemies.js';
import { v, sub, add, scale, dot, len, norm, cross } from '../vec.js';
import { emit, alive, planeDir } from '../common.js';
import { rageFactor, spendRage } from '../rage.js';
import { reprojectFacing } from '../gravity.js';
import { damageEnemy, cancelAttack } from '../combat.js';
import { isBroken, findBroken } from '../abuse.js';
import { arm, beginEnding } from './flow.js';

const DEG = Math.PI / 180;
const CONE_COS = Math.cos(R.cutCone * DEG);
const GOAL = FRAYMOTIFS['raucous-ritardando'].goal;
const BOSSES = new Set(['rook', 'bishop']);

// The tilt in degrees, 0..360, of a line drawn on the screen in direction (x right, y up). 0 is upright; in planeFor
// 90 leans to her left, hence the minus sign.
export const lineAngle = (x, y) => (((Math.atan2(-x, y) / DEG) % 360) + 360) % 360;

// The cut plane through her chest. It contains the look direction L and a second direction Q that is tilted by `deg`
// from straight up toward her side. Returns { origin, normal, look }; the normal is unit length.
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

// A pawn is cut down whole, at any health. A rook or bishop only once it is broken (20% health).
export const cutsUp = (e) => !BOSSES.has(e.type) || isBroken(e);

// One cut: every living enemy in reach whose body crosses the plane is hit. Emits 'cut'.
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
    const opts = { kind: 'cut', from: p.pos, hitstop: 0, canKill: true, weapon: 'axe', heavy: true };
    // A fresh blow object: one cut breaks a rook or bishop at most and never kills it.
    if (cutsUp(e)) damageEnemy(world, e, { ...opts, amount: e.hp });
    else damageEnemy(world, e, { ...opts, amount, blow: {} });
    if (!alive(e)) killed.push(e.id);
  }
  emit(world, 'cut', { origin: { ...plane.origin }, normal: { ...plane.normal }, enemyIds, killed, heavy, final: false });
  return enemyIds.length;
}

// Each body of the final slash has a cut of its own: a tilt that differs from one to the next. Returns the normal.
function tiltFor(world, e, i) {
  const a = (i * 2.399 + 0.35) % Math.PI, p = world.player, side = norm(cross(e.up, sub(e.pos, p.pos)));
  return len(side) < 0.5 ? v(0, 1, 0) : norm(add(scale(e.up, Math.cos(a)), scale(side, Math.sin(a))));
}

// The final slash, as a little film (the camera: render/cinema.js). She draws while everything stands still, there is
// one cut, and for a moment nothing seems to have happened. Then every one of them comes apart at once.
function slash(world, m) {
  const p = world.player, f = planeDir(p.facing, p.up) || v(0, 0, -1);
  m.data.prevWeapon = p.weapon;   // the slash is always the axe; finish gives her weapon back
  p.weapon = 'axe';
  p.buffer = null;
  cancelAttack(p, world);
  p.vel = v();
  p.staged = true;
  p.motifHold = m.id;
  p.state = 'abuse';
  p.stateTime = 0;
  world.enemyTimeScale = 0;
  const cut = R.slashDraw, fall = cut + R.slashFreeze;
  m.film = true;
  m.data.finish = { kind: 'slash', t: 0, dur: fall + R.slashFall, at: { ...p.pos }, fwd: f, marks: { cut, fall }, done: false };
  emit(world, 'slashDraw', { duration: cut });
  beginEnding(world, m.data.finish.dur);
}

// The cut itself: a flat plane at her chest, on every living enemy within range. Pawns die; rook and bishop take 250.
// Shields do not stop it. planes: which way each body comes apart.
function strike(world) {
  const p = world.player;
  const origin = add(p.pos, scale(p.up, R.cutHeight));
  const normal = { x: p.up.x, y: p.up.y, z: p.up.z };
  const hitList = world.enemies.filter((e) => alive(e) && len(sub(e.pos, p.pos)) <= R.slashRange);
  hitList.sort((a, b) => len(sub(a.pos, p.pos)) - len(sub(b.pos, p.pos)));   // the lines appear from her outward
  const enemyIds = hitList.map((e) => e.id), planes = {};
  hitList.forEach((e, i) => { planes[e.id] = { normal: tiltFor(world, e, i), origin: add(e.pos, scale(e.up, (e.height || 1.6) * 0.58)) }; });
  const killed = [];
  for (const e of hitList) {
    const amount = BOSSES.has(e.type) ? R.slashBossDamage : e.hp;
    damageEnemy(world, e, { amount, kind: 'abuse', from: p.pos, hitstop: 0, canKill: true, weapon: 'axe', heavy: true });
    if (!alive(e)) killed.push(e.id);
  }
  // Where they come apart: the film's camera keeps off these places (render/cinema.js).
  if (world.motif?.data.finish) world.motif.data.finish.bodies = hitList.map((e) => ({ ...e.pos }));
  emit(world, 'cut', { origin, normal, enemyIds, killed, planes, heavy: true, final: true, freeze: R.slashFreeze });
}

// Turns her to the look direction, in the plane of her up, and holds her still.
function faceLook(p, look) {
  const f = norm(sub(look, scale(p.up, dot(look, p.up))));
  if (len(f) > 1e-6) p.facing = f;
  reprojectFacing(p);
}

// Blade stick, as in Metal Gear Rising. Pushed out it turns the line. Let go, or thrown across to the other side,
// it cuts along the way it went. Returns the angle to cut at, or null.
export function swing(b, s, dt) {
  const n = Math.hypot(s.x, s.y);
  let cut = null;
  if (b.aim && s.x * b.aim.x + s.y * b.aim.y <= R.stickCut) {
    cut = lineAngle(b.aim.x - s.x, b.aim.y - s.y);
    b.angle = cut;
    b.aim = null;
  }
  if (n >= R.stickOut) { b.aim = { x: s.x / n, y: s.y / n }; b.angle = lineAngle(s.x, s.y); }
  b.rest = n < R.stickCut ? b.rest + dt : 0;
  if (b.rest >= R.levelAfter) b.angle = R.levelAngle;
  return cut;
}

function startBlade(world, m, input) {
  const p = world.player;
  const d = m.data;
  cancelAttack(p, world);   // breaks off whatever she was doing (a dropped charge is reported)
  p.buffer = null;
  p.stance = null;
  d.blade = {
    time: 0, angle: R.levelAngle, aim: null, rest: 0, next: null, cuts: 0, cutReady: 0,
    weapon: p.weapon, prevScale: world.enemyTimeScale, look: norm(input.look || v(0, 0, -1))
  };
  p.weapon = 'axe';
  world.enemyTimeScale = R.enemySlow;
  p.state = 'attack';
  p.stateTime = 0;
  faceLook(p, d.blade.look);
}

// Ends a blade session. A press always makes at least one cut: a tap goes level, a longer one along the line as it
// is. Restores the world.
function endBlade(world, m) {
  const p = world.player;
  const d = m.data;
  const b = d.blade;
  if (!b) return;
  if (b.cuts === 0) {
    const plane = b.time < R.tapTime ? planeFor(p, p.facing, R.levelAngle) : planeFor(p, b.look, b.angle);
    cutWith(world, m, plane, false);
    b.cuts++;
  }
  d.blade = null;
  restoreBlade(world, b);
}

// Puts back what blade mode changed. Used by endBlade and by finish, so every way of ending restores it the same way.
function restoreBlade(world, b) {
  const p = world.player;
  p.weapon = b.weapon;
  world.enemyTimeScale = b.prevScale;
  if (p.state === 'attack' && !p.attack) { p.state = 'free'; p.stateTime = 0; }
}

// One blade step: the stick draws, presses cut, Rage drains, and the session ends on release or at no Rage.
function bladeStep(world, m, input, dt) {
  const p = world.player;
  const b = m.data.blade;
  b.time += dt;
  b.cutReady = Math.max(0, b.cutReady - dt);
  b.look = norm(input.look || b.look);
  p.attack = null;
  p.buffer = null;
  faceLook(p, b.look);
  p.rage = Math.max(0, p.rage - R.bladeDrain * dt);
  const pr = input.pressed;
  // A swing cut wins over a press; a light press cuts along the line, a heavy one straight down.
  const swung = swing(b, input.blade || { x: 0, y: 0 }, dt);
  if (swung !== null) b.next = { angle: swung, heavy: false };
  else if (pr.light) b.next = { angle: b.angle, heavy: false };
  else if (pr.heavy) b.next = { angle: 0, heavy: true };
  if (b.next && b.cutReady <= 0) {
    cutWith(world, m, planeFor(p, b.look, b.next.angle), b.next.heavy);
    b.cuts++;
    b.cutReady = R.cutInterval;
    b.next = null;
  }
  if (!input.held.abuse) { endBlade(world, m); return; }
  if (p.rage <= 0) { emit(world, 'noRage', {}); endBlade(world, m); }
}

export default {
  start(world, m) {
    m.data = { blade: null };
  },

  // Runs each countdown step. Blade time is counted in the step's own time; the countdown itself runs slower.
  update(world, m, input, dt) {
    const d = m.data;
    if (d.blade) {
      bladeStep(world, m, input, dt);
      // The countdown clock runs at clockSlow while a blade session is on.
      if (d.blade) m.time -= dt * (1 - R.clockSlow);
    }
    if (!m.armed && m.progress >= GOAL) arm(world);
  },

  updateEnding(world, m, input, dt) {
    const f = m.data.finish, p = world.player;
    if (!f) return;
    const was = f.t;
    f.t += dt;
    p.vel = v();
    if (!f.done && f.t >= f.marks.cut) { f.done = true; strike(world); }
    if (was < f.marks.fall && f.t >= f.marks.fall) emit(world, 'slashFall', {});
    world.timeScale = f.t >= f.marks.fall && f.t < f.marks.fall + R.slashSlowFor ? R.slashSlow : 1;
    m.endingTime = Math.max(f.t < f.dur ? 1e-3 : 0, f.dur - f.t);
  },

  hook(world, m, name, data) {
    const d = m.data;
    const p = world.player;
    if (name === 'damage') {
      m.progress += data.amount;
    } else if (name === 'judge') {
      // She is immune while the blade is out.
      if (d.blade) return 'immune';
    } else if (name === 'abusePress') {
      // Every Abuse press is an Annihilate press during the motif. Each one costs Rage.
      if (m.ending || d.blade) return true;
      if (p.rage < R.bladeCost) {
        // Without the Rage, a press on a broken enemy is an ordinary Abuse, and that brings Rage.
        if (findBroken(world)) return undefined;
        emit(world, 'noRage', {});
        return true;
      }
      spendRage(world, R.bladeCost);
      if (m.armed) slash(world, m);
      else startBlade(world, m, data.input || { look: v(0, 0, -1), move: { x: 0, y: 0 }, pressed: {}, held: {} });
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
    if (d && d.finish) {
      const p = world.player;
      world.timeScale = 1;
      world.enemyTimeScale = 1;
      p.staged = false;
      p.motifHold = null;
      if (p.state === 'abuse') { p.state = 'free'; p.stateTime = 0; }
    }
  }
};
