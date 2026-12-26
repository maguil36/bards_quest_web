// tow.js: what the whip does with whoever it has hold of. Dragging an enemy along the ground, hooking one in zero
// gravity, swinging round a big one, and slinging a small one away. Numbers: TUNING.tow. Moves: data/weapons/whip.js.
// In zero gravity every pull works both ways, shared by weight; on the ground her feet hold her.
import { TUNING } from '../data/tuning.js';
import { ENEMIES } from '../data/enemies.js';
import { v, add, sub, scale, dot, len, norm, flat } from './vec.js';
import { reprojectFacing } from './gravity.js';
import { stateExempt } from './links.js';

const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });
const find = (world, id) => world.enemies.find((e) => e.id === id) || null;
const alive = (e) => !!e && e.state !== 'dead' && e.hp > 0;
const mid = (a, h) => add(a.pos, scale(a.up, h * 0.5));
const chest = (p) => mid(p, TUNING.player.height);
const body = (e) => mid(e, e.height);
const LET_GO = new Set(['hurt', 'dead', 'abuse', 'dodge']);

// Too heavy to move: pulling it moves her instead.
export const isAnchor = (e) => ENEMIES[e.type].weight === undefined;

// Whom the whip hooks from the air: the lock, else the one nearest the middle of the view, else anyone close.
export function hookTarget(world, p, look, range) {
  const from = chest(p), T = TUNING.tow;
  const lock = find(world, p.lockId);
  if (alive(lock) && lock.state !== 'abused' && len(sub(body(lock), from)) <= range) return lock;
  let best = null, bestScore = Infinity;
  for (const e of world.enemies) {
    if (!alive(e) || e.state === 'abused') continue;
    const rel = sub(body(e), from), d = len(rel);
    if (d > range || d < 1e-6) continue;
    const cos = dot(scale(rel, 1 / d), look);
    if (cos < T.hookCone && d > T.hookNear) continue;
    const score = (1 - cos) * 10 + d * 0.15;
    if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}

export const canSling = (world) => { const t = world.player.tow; return !!t && !t.anchor; };

// The whip has hold of e for `seconds`. A big one stays put: in the air she flies at it, on the ground she is reeled in.
export function takeHold(world, e, seconds) {
  const p = world.player, T = TUNING.tow;
  const rel = sub(body(e), chest(p)), d = Math.max(len(rel), 1e-3), n = scale(rel, 1 / d);
  if (isAnchor(e)) {
    if (!p.drifting) { reelIn(world, e); return; }
    // Past its shoulder, on the side she is already drifting to, so that she swings round it instead of into it.
    const side = v(-n.z, 0, n.x), s = dot(p.vel, side) < 0 ? -1 : 1;
    const to = norm(add(rel, scale(side, s * (e.radius + T.passBy))));
    p.vel = add(p.vel, scale(to, Math.max(T.anchorPull - dot(p.vel, to), 0)));
    p.tow = { id: e.id, anchor: true, len: Math.max(T.swing, d * 0.6), until: world.time + seconds, scrape: 0 };
  } else {
    const m = ENEMIES[e.type].weight;
    e.vel = p.drifting ? add(v(p.vel.x, p.vel.y, p.vel.z), scale(n, -T.yank / (1 + m))) : scale(n, -T.yank);
    if (p.drifting) p.vel = add(p.vel, scale(n, (T.yank * m) / (1 + m)));
    e.state = 'towed';
    e.stateTime = 0;
    e.pull = null;
    e.thrownHits = [];
    e.thrownUntil = world.time + seconds;
    e.throwKnock = T.bowl;
    p.tow = { id: e.id, anchor: false, len: Math.max(T.trail, d), until: world.time + seconds, scrape: 0 };
  }
  emit(world, 'tow', { enemyId: e.id, on: true, anchor: isAnchor(e) });
}

// The tug of war she loses: she lands at its feet.
export function reelIn(world, e) {
  const p = world.player;
  const out = flat(sub(p.pos, e.pos), p.up), d = len(out) || 1;
  p.reel = { to: add(e.pos, scale(out, (e.radius + TUNING.tow.reelGap) / d)), left: TUNING.tow.reelTime };
  emit(world, 'tow', { enemyId: e.id, on: true, anchor: true });
}

export function letGo(world) {
  const p = world.player, t = p.tow;
  if (!t) return;
  p.tow = null;
  const e = find(world, t.id);
  if (e) {
    e.drifting = false;
    if (e.state === 'towed') { e.state = stateExempt(e) ? 'idle' : 'launched'; e.stateTime = 0; }
  }
  emit(world, 'tow', { enemyId: t.id, on: false, anchor: t.anchor });
}

// The rope only pulls: it takes away the speed at which the two of them part.
function pullRope(p, e, t) {
  const rel = sub(chest(p), body(e)), d = len(rel);
  if (d <= t.len || d < 1e-6) return;
  const n = scale(rel, 1 / d), m = t.anchor ? 0 : ENEMIES[e.type].weight;
  const hers = !p.drifting ? 0 : t.anchor ? 1 : m / (1 + m), its = t.anchor ? 0 : 1 - hers;
  const parting = dot(sub(p.vel, e.vel), n);
  if (parting > 0) {
    const speed = len(p.vel);
    p.vel = add(p.vel, scale(n, -parting * hers));
    e.vel = add(e.vel, scale(n, parting * its));
    // Round a big one the rope turns her and costs her no speed: that is the slingshot.
    const now = len(p.vel);
    if (t.anchor && now > 1e-3) p.vel = scale(p.vel, speed / now);
  }
  const over = (d - t.len) * 0.3;
  p.pos = add(p.pos, scale(n, -over * hers));
  e.pos = add(e.pos, scale(n, over * its));
}

export function updateTow(world, input, dt, damageEnemy) {
  const p = world.player, T = TUNING.tow;
  if (p.reel) {
    const k = Math.min(1, dt / p.reel.left);
    p.pos = add(p.pos, scale(sub(p.reel.to, p.pos), k));
    p.vel = v();
    p.reel.left -= dt;
    if (k >= 1 || LET_GO.has(p.state)) p.reel = null;
  }
  // The one a hook would take is marked while she drifts with the whip.
  p.hookId = p.drifting && p.weapon === 'whip' && !p.tow ? hookTarget(world, p, norm(input.look), T.hookRange)?.id ?? null : null;
  const t = p.tow;
  if (!t) return;
  const e = find(world, t.id);
  const lost = !alive(e) || (t.anchor ? e.state === 'abused' : e.state !== 'towed');
  // A small one comes along by itself. A big one she must hang on to: the attack button is held.
  if (lost || LET_GO.has(p.state) || p.weapon !== 'whip' || world.time > t.until || (t.anchor && (!p.drifting || !(input.held.heavy || input.held.light)))) { letGo(world); return; }
  if (!t.anchor) t.len = Math.max(T.trail, t.len - T.reelSpeed * dt);
  pullRope(p, e, t);
  // Hanging on to someone who stands on the floor, she skims it instead of landing.
  if (t.anchor && p.pos.y < T.skim && p.vel.y < 0) {
    const speed = len(p.vel);
    p.vel.y = 0;
    if (len(p.vel) > 1e-3) p.vel = scale(p.vel, speed / len(p.vel));
  }
  if (t.anchor || !e.grounded || Math.hypot(e.vel.x, e.vel.z) < T.scrapeSpeed) return;
  t.scrape += dt;
  if (t.scrape < T.scrapeEvery) return;
  t.scrape = 0;
  damageEnemy(world, e, { amount: T.scrapeDamage, kind: 'tow' });
  if (alive(e)) e.state = 'towed';
}

// While a sling winds up, the one on the rope is swung round her to the side she is about to throw it to.
export function windSling(world, a, dt) {
  const p = world.player, e = find(world, p.tow?.id);
  if (!e || p.tow.anchor) return;
  const dir = slingDir(p), left = Math.max(a.startup - a.time, dt), k = Math.min(1, dt / left);
  const rel = flat(sub(e.pos, p.pos), p.up), r = len(rel) || 1, f = flat(dir, p.up);
  const side = v(p.up.y * f.z - p.up.z * f.y, p.up.z * f.x - p.up.x * f.z, p.up.x * f.y - p.up.y * f.x);
  let ang = Math.atan2(dot(rel, side), dot(rel, f));
  if (ang < -0.6) ang += Math.PI * 2;   // always the long way over her right side, so the swing is seen
  const next = ang * (1 - k), rr = r + (TUNING.tow.trail - r) * k, h = dot(sub(e.pos, p.pos), p.up) * (1 - k) + 0.5 * k, fl = len(f) || 1;
  e.pos = add(add(p.pos, scale(p.up, h)), add(scale(f, (Math.cos(next) * rr) / fl), scale(side, (Math.sin(next) * rr) / fl)));
  e.vel = v(p.vel.x, p.vel.y, p.vel.z);
}

// In zero gravity she throws where she looks; on the ground ahead of her and a little up.
function slingDir(p) {
  return p.drifting ? norm(p.look || p.facing) : norm(add(p.facing, scale(p.up, 0.16)));
}

// Lets the one on the rope fly. In zero gravity the throw pushes her the other way.
export function sling(world, def) {
  const p = world.player, e = find(world, p.tow?.id);
  if (!e || p.tow.anchor) return null;
  const dir = slingDir(p), m = ENEMIES[e.type].weight, drifting = p.drifting;
  letGo(world);
  e.vel = add(scale(dir, def.sling), drifting ? v(p.vel.x, p.vel.y, p.vel.z) : v());
  e.thrownHits = [];
  e.thrownUntil = world.time + TUNING.tow.flight;
  e.throwKnock = TUNING.tow.bowl;
  if (drifting) p.vel = add(p.vel, scale(dir, -def.sling * m));
  emit(world, 'sling', { enemyId: e.id, dir });
  return e;
}

export function faceSling(p) {
  const f = flat(p.look || p.facing, p.up);
  if (len(f) > 1e-3) { p.facing = norm(f); reprojectFacing(p); }
}
