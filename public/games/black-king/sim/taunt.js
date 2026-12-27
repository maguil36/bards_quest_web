// taunt.js: Antagonize. She plays a taunt at one enemy, standing her ground (in the air she hangs there), and only when it is
// over does that enemy lose its temper. A blow on her, or any other action, breaks it off, and then nobody is angry.
import { TAUNTS, TAUNT } from '../data/taunts.js';
import { dot, sub, dist } from './vec.js';
import { TUNING } from '../data/tuning.js';
import { antagonize } from './rage.js';

const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });
// Buttons that do not break a taunt off.
const HARMLESS = new Set(['antagonize', 'lock', 'pause', 'invincible']);

// Who she taunts: the lock, else the nearest one that is still calm, else the nearest.
function tauntTarget(world) {
  const p = world.player, range = TUNING.antagonize.range;
  let best = null, bestScore = Infinity;
  for (const e of world.enemies) {
    if (e.state === 'dead' || e.state === 'abused') continue;
    const d = dist(e.pos, p.pos);
    if (d > range) continue;
    const score = e.id === p.lockId ? -1 : d + (e.antagonized ? 1000 : 0);
    if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}

// One she has not used lately.
function pickTaunt(world) {
  const p = world.player;
  const sets = p.grounded ? [TAUNTS.any, p.rage > TAUNT.fierceAt ? TAUNTS.fierce : TAUNTS.proud, TAUNTS.own[p.weapon]] : [TAUNTS.air];
  const all = sets.flatMap((s) => Object.entries(s)), last = p.lastTaunts || (p.lastTaunts = []);
  const fresh = all.filter(([k]) => !last.includes(k)), pool = fresh.length ? fresh : all;
  const [key, time] = pool[Math.floor(world.rng.next() * pool.length)];
  last.push(key);
  if (last.length > TAUNT.noRepeat) last.shift();
  return { key, time };
}

export function startTaunt(world, target) {
  const p = world.player, { key, time } = pickTaunt(world);
  p.taunt = { key, clip: `${p.weapon}_taunt_${key}`, t: 0, time, id: target.id };
  p.ninja = false;
  emit(world, 'taunt', { key, clip: p.taunt.clip, duration: time, enemyId: target.id });
}

function endTaunt(world, done) {
  const T = world.player.taunt;
  world.player.taunt = null;
  emit(world, 'tauntEnd', { done, enemyId: T.id });
  if (done) antagonize(world, world.enemies.find((e) => e.id === T.id));
}

const canTaunt = (p) => p.state === 'free' && !p.flying && !p.drifting;

export function updateTaunt(world, input, dt) {
  const p = world.player, T = p.taunt;
  if (!T) {
    if (input.pressed.antagonize) p.tauntAt = world.time + TAUNT.wait;
    if (!(p.tauntAt >= world.time) || !canTaunt(p)) return;
    p.tauntAt = -1;
    const e = tauntTarget(world);
    if (e) startTaunt(world, e);
    return;
  }
  if (!canTaunt(p) || Object.entries(input.pressed).some(([b, on]) => on && !HARMLESS.has(b))) { endTaunt(world, false); return; }
  T.t += dt;
  const e = world.enemies.find((x) => x.id === T.id);
  if (e) face(p, e, dt);
  if (!p.grounded) hang(world, p);
  if (T.t >= T.time) endTaunt(world, true);
}

// In the air she sinks slowly while it lasts.
function hang(world, p) {
  p.floatUntil = world.time + 0.05;
  const up = dot(p.vel, p.up), slow = Math.max(up, -1) - up;
  p.vel.x += p.up.x * slow; p.vel.y += p.up.y * slow; p.vel.z += p.up.z * slow;
}

// Turns her to it, in the plane she stands on.
function face(p, e, dt) {
  const d = sub(e.pos, p.pos), h = dot(d, p.up), x = d.x - p.up.x * h, y = d.y - p.up.y * h, z = d.z - p.up.z * h, l = Math.hypot(x, y, z);
  if (l < 1e-3) return;
  const k = Math.min(1, TAUNT.turn * dt), f = p.facing;
  const nx = f.x + (x / l - f.x) * k, ny = f.y + (y / l - f.y) * k, nz = f.z + (z / l - f.z) * k, n = Math.hypot(nx, ny, nz);
  if (n < 0.05) { f.x = x / l; f.y = y / l; f.z = z / l; } else { f.x = nx / n; f.y = ny / n; f.z = nz / n; }
}
