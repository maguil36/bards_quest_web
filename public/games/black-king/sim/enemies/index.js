// enemies/index.js: shared enemy rules. Physics, stun states, death, separation and the arena box.
// Type brains (pawn.js, later others) only decide movement and attacks. They never touch the shared rules here.
import { ENEMIES } from '../../data/enemies.js';
import { TUNING } from '../../data/tuning.js';
import { ENEMY_STUN } from '../../data/enemyAI.js';
import * as gravity from '../gravity.js';
import { noteDeath } from '../squad.js';
import { pawnBrain } from './pawn.js';
import { shieldBrain } from './shieldPawn.js';
import { rangedBrain } from './rangedPawn.js';
import { rookBrain } from './rook.js';
import { bishopBrain } from './bishop.js';
import { v, norm } from '../vec.js';

// type -> { init?(world, enemy), update(world, enemy, dt) }. Add a type here and in data/enemies.js.
export const BRAINS = { pawn: pawnBrain, shieldPawn: shieldBrain, rangedPawn: rangedBrain, rook: rookBrain, bishop: bishopBrain };

const STUN = new Set(['flinch', 'launched', 'broken']);

export function spawnEnemy(world, type, pos) {
  const data = ENEMIES[type];
  if (!data) throw new Error(`Unknown enemy type "${type}". Types: ${Object.keys(ENEMIES).join(', ')}`);
  const p = world.player.pos;
  const e = {
    kind: 'enemy', id: world.nextId++, type,
    pos: v(pos.x, pos.y, pos.z), vel: v(), up: v(0, 1, 0),
    facing: norm(v(p.x - pos.x, 0, p.z - pos.z)),
    hp: data.hp, maxHp: data.hp, state: 'idle', stateTime: 0, prevState: 'idle', grounded: false,
    morale: data.morale ? data.morale.start : 0, antagonized: false, broken: false,
    cooldown: 0, hasToken: false, wantsToken: false, shield: data.shield ?? 0, targetId: 0,
    radius: data.radius, height: data.height, speed: data.speed,
    deathNoted: false, wobble: 0, ai: {}
  };
  if (e.facing.x === 0 && e.facing.z === 0) e.facing = v(0, 0, 1);
  BRAINS[type]?.init?.(world, e);
  world.enemies.push(e);
  return e;
}

export function updateEnemies(world, dt) {
  const list = world.enemies;
  for (const e of list) {
    tick(world, e, dt);
    clockState(e, dt);
  }
  separate(world);
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i];
    if (e.state === 'dead' && e.stateTime >= ENEMY_STUN.deadRemove) list.splice(i, 1);
  }
}

function tick(world, e, dt) {
  // combat.killEnemy already marks the death and emits enemyDied. This only covers a kill that skipped it.
  if (e.hp <= 0 && !e.deathNoted) {
    e.deathNoted = true;
    if (e.state !== 'dead') killed(world, e);
  }
  if (e.state === 'abused') return;   // the Abuse owns this enemy until it ends
  if (e.hp <= 0 && e.state !== 'dead') e.state = 'dead';
  if (e.state === 'dead') {
    integrate(world, e, dt);
    e.vel.x *= Math.max(0, 1 - 4 * dt); e.vel.z *= Math.max(0, 1 - 4 * dt);
    return;
  }
  if (!e.broken && e.hp <= e.maxHp * TUNING.abuse.brokenAt) {
    e.broken = true;
    world.events.push({ type: 'enemyBroken', time: world.time, enemyId: e.id });
  }
  // Heavies shrug off a flinch, until they are nearly dead: then they stagger open for an Abuse like the rest.
  if (e.state === 'flinch' && !e.broken) BRAINS[e.type]?.absorbFlinch?.(world, e);
  settleStun(world, e, dt);
  if (STUN.has(e.state) || world.debug.freezeAI) {
    // Stunned or frozen: no thinking, and friction stops her sliding.
    const k = Math.max(0, 1 - 6 * dt);
    e.vel.x *= k; e.vel.z *= k;
    if (world.debug.freezeAI && !STUN.has(e.state)) { e.vel.x = 0; e.vel.z = 0; }
  } else {
    BRAINS[e.type]?.update(world, e, dt);
  }
  if (e.state === 'broken') e.wobble += dt * ENEMY_STUN.wobbleSpeed;
  integrate(world, e, dt);
  clampArena(e);
}

// Flinch and launch timers, and the broken state (a broken enemy staggers in place until it dies or is abused).
function settleStun(world, e, dt) {
  const s = e.state;
  if (s === 'flinch') {
    if (e.stateTime >= ENEMY_STUN.flinch) e.state = e.broken ? 'broken' : 'idle';
    return;
  }
  if (s === 'launched') {
    if (!e.grounded) e.ai.airborne = true;
    else if (e.ai.airborne) {
      e.ai.landTimer = (e.ai.landTimer || 0) + dt;
      if (e.ai.landTimer >= ENEMY_STUN.launchedLanding) {
        e.ai.airborne = false; e.ai.landTimer = 0;
        e.state = e.broken ? 'broken' : 'idle';
      }
    }
    return;
  }
  e.ai.airborne = false;
  if (e.broken && s !== 'broken') e.state = 'broken';
}

function killed(world, e) {
  const abused = e.state === 'abused';
  world.stats.kills++;
  world.events.push({ type: 'enemyDied', time: world.time, enemyId: e.id, abused, pos: v(e.pos.x, e.pos.y, e.pos.z) });
  noteDeath(world, e, abused);
}

// Keeps stateTime counting in the current state. A state change restarts it at 0.
function clockState(e, dt) {
  if (e.state !== e.prevState) {
    e.prevState = e.state;
    e.stateTime = 0;
  } else if (e.state !== 'abused') {
    e.stateTime += dt;
  }
}

function integrate(world, e, dt) {
  if (typeof gravity.integrate === 'function') return gravity.integrate(world, e, dt);
  return 0;
}

function clampArena(e) {
  const lim = TUNING.arena.half - 0.5;
  e.pos.x = Math.max(-lim, Math.min(lim, e.pos.x));
  e.pos.z = Math.max(-lim, Math.min(lim, e.pos.z));
  if (e.pos.y < TUNING.arena.killY) { e.pos.y = 0; e.vel.y = 0; }
}

// Pushes apart enemies that overlap each other and her. Only the enemy moves against her.
function separate(world) {
  const list = world.enemies, p = world.player;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.state === 'dead' || a.state === 'abused') continue;
    push(a, p.pos.x, p.pos.y, p.pos.z, a.radius + TUNING.player.radius, a.height, null);
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (b.state === 'dead' || b.state === 'abused') continue;
      push(a, b.pos.x, b.pos.y, b.pos.z, a.radius + b.radius, Math.max(a.height, b.height), b);
    }
  }
}

// Planar push of `a` away from (x, y, z). When `b` is given, both move half each.
function push(a, x, y, z, minD, h, b) {
  if (Math.abs(a.pos.y - y) >= h) return;
  const dx = a.pos.x - x, dz = a.pos.z - z;
  const d = Math.hypot(dx, dz);
  if (d >= minD) return;
  const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
  const over = minD - d;
  if (b) {
    a.pos.x += nx * over * 0.5; a.pos.z += nz * over * 0.5;
    b.pos.x -= nx * over * 0.5; b.pos.z -= nz * over * 0.5;
  } else {
    a.pos.x += nx * over; a.pos.z += nz * over;
  }
}
