// taunt.js: Antagonize. She plays a taunt at one enemy, standing her ground (in the air she hangs there, in zero
// gravity she drifts on), and only when it is over does that enemy lose its temper. A blow on her, or any other
// action, breaks it off, and then nobody is angry. With nobody in range she plays it to the empty field.
import { TAUNTS, TAUNT } from '../data/taunts.js';
import { dot, sub, dist } from './vec.js';
import { emit, findEnemy } from './common.js';
import { TUNING } from '../data/tuning.js';
import { antagonize } from './rage.js';

// Buttons that do not break a taunt off.
const HARMLESS = new Set(['antagonize', 'lock', 'pause', 'invincible']);
const actsOtherwise = (input) => Object.entries(input.pressed).some(([button, on]) => on && !HARMLESS.has(button));

// Who she taunts: the lock, else the nearest one that is still calm, else the nearest. Null when nobody is in range.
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

function startTaunt(world, target) {
  const p = world.player, { key, time } = pickTaunt(world);
  const id = target ? target.id : null;
  p.taunt = { key, clip: `${p.weapon}_taunt_${key}`, t: 0, time, id };
  p.ninja = false;
  emit(world, 'taunt', { key, clip: p.taunt.clip, duration: time, enemyId: id });
}

function endTaunt(world, done) {
  const T = world.player.taunt;
  world.player.taunt = null;
  emit(world, 'tauntEnd', { done, enemyId: T.id });
  if (done) antagonize(world, findEnemy(world, T.id));
}

const canTaunt = (p) => p.state === 'free';

export function updateTaunt(world, input, dt) {
  const p = world.player, T = p.taunt;
  if (!T) {
    // A press in the middle of something waits for her to be free, unless she goes on to do something else.
    if (input.pressed.antagonize) p.tauntAt = world.time + TAUNT.wait;
    else if (actsOtherwise(input)) p.tauntAt = -1;
    if (p.tauntAt < world.time || !canTaunt(p)) return;
    p.tauntAt = -1;
    startTaunt(world, tauntTarget(world));
    return;
  }
  if (!canTaunt(p) || actsOtherwise(input)) { endTaunt(world, false); return; }
  T.t += dt;
  const e = findEnemy(world, T.id);
  if (e) face(p, e, dt);
  if (!p.grounded && !p.drifting && !p.flying) hang(world, p);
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
  const nx = f.x + (x / l - f.x) * k;
  const ny = f.y + (y / l - f.y) * k;
  const nz = f.z + (z / l - f.z) * k;
  const n = Math.hypot(nx, ny, nz);
  if (n < 0.05) {
    f.x = x / l;
    f.y = y / l;
    f.z = z / l;
  } else {
    f.x = nx / n;
    f.y = ny / n;
    f.z = nz / n;
  }
}
