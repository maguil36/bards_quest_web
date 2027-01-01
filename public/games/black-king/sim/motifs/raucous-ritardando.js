// raucous-ritardando.js: Abuse becomes Annihilate. Each press costs Rage (bladeCost). While Abuse is held she is in
// blade mode: time slows, she stands still and is immune, and the blade stick (input.blade) draws the cut. Pushed out,
// it turns the line; thrown back across the middle, or let go, the line cuts. A light press cuts along the line, a
// heavy one straight down. A pawn is cut down whole; a rook or bishop takes damage until it is broken. With 600 damage
// dealt, the next line in the finale that cuts one down is the last: it runs on, ahead of her and without end, through
// everybody it crosses. The last slash: the one she drew stands there, then her blade throws a blast of air over the
// board. It cuts each one on its line as the blast reaches it, nearest first, so a body far off is cut later.
// Numbers: data/fraymotifs.js (RITARDANDO). Spec: docs/game-black-king.md section 7.
import { RITARDANDO as R } from '../../data/fraymotifs.js';
import { TUNING } from '../../data/tuning.js';
import { ENEMIES } from '../../data/enemies.js';
import { v, sub, add, scale, dot, len, norm, cross } from '../vec.js';
import { emit, alive, planeDir } from '../common.js';
import { rageFactor, spendRage } from '../rage.js';
import { reprojectFacing } from '../gravity.js';
import { damageEnemy, cancelAttack } from '../combat.js';
import { handsFull, refuse } from '../hands.js';
import { isBroken, findBroken } from '../abuse.js';
import { beginEnding } from './flow.js';

const DEG = Math.PI / 180;
const CONE_COS = Math.cos(R.cutCone * DEG), SLASH_COS = Math.cos(R.slashCone * DEG), SLASH_SLACK = Math.tan(R.slashSlack * DEG);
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

// The blast of air off the last slash: how far from her it is after t s of world time, and the time it takes to get d m out.
export const blastReach = (t) => (t <= 0 ? 0 : R.blastSpeed * t + R.blastGrow * t * t);
export const blastTime = (d) => (-R.blastSpeed + Math.sqrt(R.blastSpeed * R.blastSpeed + 4 * R.blastGrow * d)) / (2 * R.blastGrow);

// The body of an enemy: its feet at pos, its top at pos + up * height, a capsule of radius r.
function bodyOf(e) {
  const def = ENEMIES[e.type] || ENEMIES.pawn;
  return { r: e.radius ?? def.radius, h: e.height ?? def.height };
}

// True when the capsule of the enemy crosses the plane, or is within `slack` m of it.
export function crossesPlane(e, plane, slack = 0) {
  const { r, h } = bodyOf(e);
  const s0 = dot(sub(e.pos, plane.origin), plane.normal);
  const top = add(e.pos, scale(e.up, h));
  const s1 = dot(sub(top, plane.origin), plane.normal);
  return Math.min(s0, s1) - r <= slack && Math.max(s0, s1) + r >= -slack;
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
function cutWith(world, m, plane, heavy, angle) {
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
  const last = m.armed && !m.ending && killed.length > 0;
  // hold: s the last one stands before the blast (the film's draw). The others take no time to come apart.
  emit(world, 'cut', {
    origin: { ...plane.origin }, normal: { ...plane.normal }, look: { ...plane.look }, angle, enemyIds, killed, heavy, final: false,
    hold: last ? R.slashDraw : 0
  });
  if (last) slash(world, m, plane, angle, hitList.find((e) => !alive(e)));
}

// The final slash, as a little film (the camera: render/cinema.js). The one she has just cut stands there, and everything
// else stands still while she winds up. Then her blade throws a blast of air over the board, and each one on the line is
// cut as the blast reaches it.
function slash(world, m, plane, angle, first) {
  const p = world.player, f = planeDir(p.facing, p.up) || v(0, 0, -1), b = m.data.blade;
  m.data.blade = null;
  if (b) restoreBlade(world, b);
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
  const cut = R.slashDraw, fall = cut + R.slashFly;
  m.film = true;
  m.data.finish = {
    kind: 'slash', t: 0, dur: fall + R.slashFall, at: { ...p.pos }, fwd: f, first: { ...first.pos }, plane, angle,
    marks: { cut, fall }, hits: [], next: 0, done: false
  };
  emit(world, 'slashDraw', { duration: cut });
  beginEnding(world, m.data.finish.dur);
}

// Is this enemy on the line of the final slash? In front of her and on the screen, at any distance, and crossed by the line
// (or within slashSlack degrees of it, as the player sees it).
export function inSlash(p, e, plane) {
  const rel = sub(add(e.pos, scale(e.up, bodyOf(e).h / 2)), p.pos), seen = add(rel, scale(plane.look, R.slashEye));
  const within = (to, cos) => dot(to, plane.look) >= cos * len(to);
  return within(rel, CONE_COS) && within(seen, SLASH_COS) && crossesPlane(e, plane, len(rel) * SLASH_SLACK);
}

// The blast's list: everything on the line, nearest her first. Each one is cut when the blast reaches it (reachHits), at
// `at` s after the draw, or at the fall if it is further off. Planes: where each body comes apart, on that line or close to it.
// Nobody is hurt here; the blast itself is the event 'slashBlast' (render/ritardandoFx.js draws it).
function strike(world) {
  const p = world.player, f = world.motif.data.finish, { origin, normal } = f.plane;
  const hitList = world.enemies.filter((e) => alive(e) && inSlash(p, e, f.plane));
  hitList.sort((a, b) => len(sub(a.pos, p.pos)) - len(sub(b.pos, p.pos)));   // the lines appear from her outward
  f.hits = hitList.map((e) => {
    const { h } = bodyOf(e), mid = add(e.pos, scale(e.up, h * 0.58)), off = dot(sub(origin, mid), normal);
    const rel = sub(e.pos, p.pos), across = sub(rel, scale(p.up, dot(rel, p.up)));
    const plane = { normal, origin: add(mid, scale(normal, Math.max(-h * 0.35, Math.min(h * 0.35, off)))) };
    return { id: e.id, at: Math.min(R.slashFly, blastTime(len(across))), plane };
  });
  f.hits.sort((a, b) => a.at - b.at);   // blastTime is steady in distance, so this keeps the nearest first
  f.next = 0;
  // Where they come apart: the film's camera keeps off these places (render/cinema.js).
  f.bodies = [f.first, ...hitList.map((e) => ({ ...e.pos }))];
  emit(world, 'slashBlast', { origin: { ...origin }, normal: { ...normal }, look: { ...f.plane.look }, angle: f.angle, duration: R.slashFly });
}

// Cuts the next body the blast has reached: it is hurt, and a 'cut' (final) says which one. Every one is cut by the fall.
function reachHits(world, f) {
  const p = world.player;
  while (f.next < f.hits.length) {
    const h = f.hits[f.next];
    if (f.t - f.marks.cut < h.at && f.t < f.marks.fall) break;
    f.next++;
    const e = world.enemies.find((x) => x.id === h.id);
    if (!e || !alive(e)) continue;
    const amount = BOSSES.has(e.type) ? R.slashBossDamage : e.hp;
    damageEnemy(world, e, { amount, kind: 'abuse', from: p.pos, hitstop: 0, canKill: true, weapon: 'axe', heavy: true });
    const killed = alive(e) ? [] : [e.id];
    emit(world, 'cut', {
      origin: { ...f.plane.origin }, normal: { ...f.plane.normal }, look: { ...f.plane.look }, angle: f.angle,
      enemyIds: [e.id], killed, planes: { [e.id]: h.plane }, heavy: true, final: true
    });
  }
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
    const tap = b.time < R.tapTime, angle = tap ? R.levelAngle : b.angle;
    b.cuts++;
    cutWith(world, m, planeFor(p, tap ? p.facing : b.look, angle), false, angle);
    if (m.ending) return;   // that was the last one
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
    const { angle, heavy } = b.next;
    b.cuts++;
    b.cutReady = R.cutInterval;
    b.next = null;
    cutWith(world, m, planeFor(p, b.look, angle), heavy, angle);
    if (m.ending) return;   // that was the last one
  }
  if (!input.held.abuse || handsFull(world)) { endBlade(world, m); return; }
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
  },

  updateEnding(world, m, input, dt) {
    const f = m.data.finish, p = world.player;
    if (!f) return;
    f.t += dt;
    p.vel = v();
    if (!f.done && f.t >= f.marks.cut) { f.done = true; strike(world); }
    if (f.done) reachHits(world, f);
    world.timeScale = f.t >= f.marks.cut && f.t < f.marks.cut + R.slashSlowFor ? R.slashSlow : 1;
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
      // Blade mode is the axe, and that needs her hands. A broken enemy she can still Abuse with a card in them.
      if (handsFull(world)) {
        if (findBroken(world)) return undefined;
        refuse(world, 'axe');
        return true;
      }
      if (p.rage < R.bladeCost) {
        // Without the Rage, a press on a broken enemy is an ordinary Abuse, and that brings Rage.
        if (findBroken(world)) return undefined;
        emit(world, 'noRage', {});
        return true;
      }
      spendRage(world, R.bladeCost);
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
