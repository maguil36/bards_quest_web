// waves.js: the demo's pawn waves. A wave spawns in a ring around her, is cleared, then a break, then the next. After
// her death the current wave restarts with full health. After the last wave: gameWon.
import { HAND, WEAPON_ORDER } from '../data/weapons.js';
import { WAVES, WAVE_TIMING } from '../data/waves.js';
import { TUNING } from '../data/tuning.js';
import { spawnEnemy } from './enemies/index.js';
import { setState } from './player.js';
import { endMotif } from './motifs/flow.js';
import { refillAmmo } from './ammo.js';
import { handsFull } from './hands.js';
import { v, copy } from './vec.js';
import { emit, clampTo } from './common.js';
import { toGround } from './ground.js';
import { layoutFor } from './field.js';

// world.wave = { n, active, queue, breakTime, restartIn, spawnTimer, won }. n is the wave being fought (or just
// cleared). fresh: a full refill (the bow and the arrows in the arena too). A break between waves passes fresh false.
export function startWave(world, n, { fresh = true } = {}) {
  if (!Number.isInteger(n) || n < 1 || n > WAVES.length) throw new Error(`No wave ${n}. Waves: 1-${WAVES.length}`);
  const queue = [];
  for (const group of WAVES[n - 1]) for (let i = 0; i < group.count; i++) queue.push(group.type);
  world.wave = { n, active: true, queue, breakTime: 0, restartIn: 0, spawnTimer: 0, won: false };
  if (world.field) layoutFor(world, n, fresh);   // after a break the hills are there already
  refillAmmo(world, { arrows: fresh });   // a new wave refills the rockets; the bow and arrows only when fresh
  emit(world, 'waveStart', { n });
}

// Clears the field, refills her health and starts the current wave again.
function restartWave(world) {
  const w = world.wave;
  if (!w) return;
  world.enemies.length = 0;
  world.projectiles.length = 0;
  const p = world.player;
  p.hp = p.maxHp;
  setState(p, 'free');
  p.pos = copy(v(), p.safePos);
  p.vel = v();
  p.up = v(0, 1, 0);
  p.attack = null;
  p.buffer = null;
  p.abuse = null;
  p.invuln = 0;
  world.axe = null;   // the axe she threw is hers again (sim/hands.js)
  if (!handsFull(world)) {   // with a card still in them it stays with her fists
    if (p.weapon === HAND) p.weapon = p.handFor || WEAPON_ORDER[0];
    p.handFor = null;
  }
  for (const s of p.status || []) emit(world, 'status', { actorId: p.id, id: s.id, on: false });
  p.status = [];
  startWave(world, w.n);
  world.wave.single = w.single;
}

export function updateWaves(world, dt) {
  const w = world.wave;
  if (!w || w.won) return;
  const p = world.player;
  const died = p.state === 'dead' || world.events.some((e) => e.type === 'playerDied');

  if (w.restartIn > 0) {
    w.restartIn -= dt;
    if (w.restartIn <= 0) restartWave(world);
    return;
  }
  if (died) { w.restartIn = WAVE_TIMING.restartDelay; return; }

  if (w.breakTime > 0) {
    w.breakTime -= dt;
    if (w.breakTime <= 0) startWave(world, w.n + 1, { fresh: false });
    return;
  }

  w.spawnTimer -= dt;
  const alive = countAlive(world);
  if (w.queue.length && w.spawnTimer <= 0 && alive < WAVE_TIMING.maxActive) {
    spawnEnemy(world, w.queue.shift(), ringPoint(world));
    w.spawnTimer = WAVE_TIMING.spawnGap;
  }
  // A fraymotif's ending plays to its end first, also when it has killed the last one.
  if (w.active && !world.motif?.film && w.queue.length === 0 && countAlive(world) === 0) clearWave(world, w);
}

function clearWave(world, w) {
  w.active = false;
  emit(world, 'waveClear', { n: w.n });
  if (w.n >= WAVES.length) {
    w.won = true;
    emit(world, 'gameWon');
    endMotif(world, false);
  } else if (!w.single) {
    w.breakTime = WAVE_TIMING.breakTime;
    if (world.field) layoutFor(world, w.n + 1);   // the board moves while nobody fights on it
  }
}

function countAlive(world) {
  let n = 0;
  for (const e of world.enemies) if (e.state !== 'dead') n++;
  return n;
}

// A random floor point at a distance from her between spawnMin and spawnMax, inside the arena.
function ringPoint(world) {
  const p = world.player.pos, r = world.rng;
  const T = WAVE_TIMING;
  const lim = TUNING.arena.half - 2;
  for (let i = 0; i < 16; i++) {
    const a = r.range(0, Math.PI * 2), d = r.range(T.spawnMin, T.spawnMax);
    const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    if (Math.abs(x) <= lim && Math.abs(z) <= lim) return toGround(world, v(x, 0, z));
  }
  // Fallback when she is against the edge: spawn toward the arena centre.
  let dx = -p.x, dz = -p.z;
  const l = Math.hypot(dx, dz);
  if (l < 1e-6) { dx = 0; dz = 1; } else { dx /= l; dz /= l; }
  return toGround(world, v(clampTo(p.x + dx * T.spawnMin, lim), 0, clampTo(p.z + dz * T.spawnMin, lim)));
}
