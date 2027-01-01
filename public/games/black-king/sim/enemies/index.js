// enemies/index.js: shared enemy rules. Physics, stun states, death, separation and the arena box. Type brains
// (pawn.js, later others) only decide movement and attacks. They never touch the shared rules here.
import { ENEMIES } from '../../data/enemies.js';
import { TUNING } from '../../data/tuning.js';
import { ENEMY_STUN } from '../../data/enemyAI.js';
import { integrate } from '../gravity.js';
import { toGround } from '../ground.js';
import { noteDeath } from '../squad.js';
import { pawnBrain, PAWN_CORE_TYPES } from './pawn.js';
import { shieldBrain } from './shieldPawn.js';
import { rangedBrain } from './rangedPawn.js';
import { leadPawnBrain } from './leadPawn.js';
import { rookBrain } from './rook.js';
import { bishopBrain } from './bishop.js';
import { assignQuirk } from './acts.js';
import { confusedStep } from './confused.js';
import { flyDropped, updateDisarmed, updateTowed } from './disarmed.js';
import { breakEnemy } from '../combat.js';
import { isAnchor } from '../tow.js';
import { v, norm } from '../vec.js';
import { emit, clampTo } from '../common.js';

// type -> { init?(world, enemy), update(world, enemy, dt) }. Add a type here and in data/enemies.js.
export const BRAINS = {
  pawn: pawnBrain, shieldPawn: shieldBrain, rangedPawn: rangedBrain, leadPawn: leadPawnBrain, rook: rookBrain, bishop: bishopBrain
};

const STUN = new Set(['flinch', 'launched']);
// States in which an antagonized enemy is caught in an attack, so it does not enrage until the attack ends.
const IN_ATTACK = new Set(['windup', 'strike', 'recover', 'charge', 'blink']);
// The state an enemy goes back to when a daze or an enrage ends.
const FREE_STATE = { rook: 'walk', bishop: 'float' };

export function spawnEnemy(world, type, pos) {
  const data = ENEMIES[type];
  if (!data) throw new Error(`Unknown enemy type "${type}". Types: ${Object.keys(ENEMIES).join(', ')}`);
  const p = world.player.pos;
  const e = {
    kind: 'enemy', id: world.nextId++, type,
    pos: v(pos.x, pos.y, pos.z), vel: v(), up: v(0, 1, 0),
    facing: norm(v(p.x - pos.x, 0, p.z - pos.z)),
    hp: data.hp, maxHp: data.hp, state: 'idle', stateTime: 0, prevState: 'idle', grounded: false,
    antagonized: false, broken: false,
    cooldown: 0, hasToken: false, wantsToken: false, shield: data.shield ?? 0, targetId: 0,
    radius: data.radius, height: data.height, speed: data.speed,
    deathNoted: false, ai: {}, quirk: null
  };
  if (e.facing.x === 0 && e.facing.z === 0) e.facing = v(0, 0, 1);
  if (PAWN_CORE_TYPES.has(type)) assignQuirk(world, e);
  BRAINS[type]?.init?.(world, e);
  world.enemies.push(e);
  return e;
}

export function updateEnemies(world, dt) {
  const list = world.enemies;
  for (const e of list) {
    const { x, z } = e.facing;
    tick(world, e, dt);
    if ((e.lostUntil || 0) > world.time && e.state !== 'abused') { e.facing.x = x; e.facing.z = z; }   // she slipped behind it
    clockState(e, dt);
  }
  if (world.enemyTimeScale > 0) separate(world);   // stopped time (a film) stops them all the way
  for (const e of list) if (e.state !== 'abused') clampArena(world, e);   // the push may have moved it past the edge
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i];
    if (e.state === 'dead' && e.stateTime >= ENEMY_STUN.deadRemove) list.splice(i, 1);
  }
}

function tick(world, e, dt) {
  // An act lasts only while the state is 'act' (a hit or a stun ends it).
  if (e.ai.act && e.state !== 'act') e.ai.act = null;
  // It dropped its attack to look on at an Abuse (acts.js).
  if (e.state === 'act' && e.prevState !== 'act' && e.ai.act?.name === 'watch') BRAINS[e.type]?.interrupt?.(world, e, 'watch');
  // combat.killEnemy already marks the death and emits enemyDied. This only covers a kill that skipped it.
  if (e.hp <= 0 && !e.deathNoted) {
    e.deathNoted = true;
    if (e.state !== 'dead') killed(world, e);
  }
  flyDropped(world, e, dt);
  if (e.state === 'abused') {
    // The Abuse owns this enemy until it ends. Its brain stops at once (a rook's blow, a bishop's flight), so nothing
    // it was doing comes back when the Abuse ends early.
    if (e.prevState !== 'abused') BRAINS[e.type]?.interrupt?.(world, e, 'abuse');
    return;
  }
  if (e.hp <= 0 && e.state !== 'dead') e.state = 'dead';
  if (e.state === 'dead') {
    integrate(world, e, dt);
    e.vel.x *= Math.max(0, 1 - 4 * dt); e.vel.z *= Math.max(0, 1 - 4 * dt);
    return;
  }
  if (e.state === 'towed') {
    if (e.prevState !== 'towed') BRAINS[e.type]?.interrupt?.(world, e, 'daze');
    updateTowed(world, e, dt);
    integrate(world, e, dt);
    clampArena(world, e);
    return;
  }
  if (!e.broken && e.hp <= e.maxHp * TUNING.abuse.brokenAt) breakEnemy(world, e);
  // Once, when it is first seen broken (however it broke): a bishop in flight comes down, a rook's blow stops.
  if (e.broken && !e.ai.brokeSeen) {
    e.ai.brokeSeen = true;
    BRAINS[e.type]?.interrupt?.(world, e, 'confuse');
  }
  // Heavies shrug off a flinch, until they are nearly dead: then they reel, confused, like the rest (reeling below).
  // A flinch never breaks a daze or an enrage: the state goes on (the damage has already counted).
  if (e.state === 'flinch' && !e.broken && (e.prevState === 'dazed' || e.prevState === 'enraged')) e.state = e.prevState;
  enrageCheck(world, e);
  if (e.state === 'dazed' || e.state === 'enraged') { holdTimed(world, e, dt); return; }
  if (e.state === 'flinch' && !reeling(world, e)) BRAINS[e.type]?.absorbFlinch?.(world, e);
  settleStun(world, e, dt);
  if (STUN.has(e.state) || world.debug.freezeAI) {
    // Stunned or frozen: no thinking, and friction stops her sliding.
    const k = !e.grounded && e.thrownUntil > world.time ? 1 : Math.max(0, 1 - 6 * dt);   // slung through the air, it flies
    e.vel.x *= k; e.vel.z *= k;
    if (world.debug.freezeAI && !STUN.has(e.state)) { e.vel.x = 0; e.vel.z = 0; }
  } else if (e.dropped) {
    if (e.state !== 'disarmed') { BRAINS[e.type]?.interrupt?.(world, e, 'daze'); e.state = 'disarmed'; }
    if (updateDisarmed(world, e, dt)) freeFromHold(e);
  } else if (confusedStep(world, e, dt, BRAINS[e.type], freeFromHold)) {
    // Confused (a blast): it staggers about and swings at its neighbours instead of thinking.
  } else {
    BRAINS[e.type]?.update(world, e, dt);
  }
  integrate(world, e, dt);
  clampArena(world, e);
}

// Antagonize: an enemy enters `enraged` for 0.9 s after the flag turns on. In the middle of an attack, or while
// launched, dazed or abused, the enrage waits until it is free.
function enrageCheck(world, e) {
  const ai = e.ai;
  if (e.antagonized && !ai.antagSeen) { ai.antagSeen = true; ai.enragePending = true; }
  if (!ai.enragePending) return;
  // An enemy in the middle of an attack finishes it first, then loses its temper.
  if (IN_ATTACK.has(e.state)) return;
  if (e.state === 'dead' || e.state === 'launched' || e.state === 'dazed' || e.state === 'abused' || e.state === 'enraged') return;
  ai.enragePending = false;
  ai.enrageT = 0;
  e.state = 'enraged';
}

// Dazed and enraged enemies stand still until their time is up. Entering each one calls the brain's interrupt hook.
function holdTimed(world, e, dt) {
  if (e.prevState !== e.state) BRAINS[e.type]?.interrupt?.(world, e, e.state === 'dazed' ? 'daze' : 'enrage');
  const k = Math.max(0, 1 - 6 * dt);
  e.vel.x *= k; e.vel.z *= k;
  if (e.state === 'dazed') {
    if (e.stateTime >= (e.dazeTime ?? 1)) freeFromHold(e);
  } else {
    e.ai.enrageT = (e.ai.enrageT || 0) + dt;
    if (e.ai.enrageT >= ENEMY_STUN.enraged) { e.cooldown = 0; freeFromHold(e); }   // back in the fight at once
  }
  integrate(world, e, dt);
  clampArena(world, e);
}

function freeFromHold(e) {
  e.state = FREE_STATE[e.type] || 'circle';
}

// A broken enemy that is still confused from its break: a flinch on it is not absorbed (the brain stays off).
const reeling = (world, e) => !!e.broken && world.time < (e.confusedUntil ?? 0);

// Flinch and launch timers. Afterwards the enemy is free again.
function settleStun(world, e, dt) {
  const s = e.state;
  if (s === 'flinch') {
    if (e.stateTime >= ENEMY_STUN.flinch) e.state = 'idle';
    return;
  }
  if (s === 'launched') {
    if (!e.grounded) e.ai.airborne = true;
    else if (e.ai.airborne) {
      e.ai.landTimer = (e.ai.landTimer || 0) + dt;
      if (e.ai.landTimer >= ENEMY_STUN.launchedLanding) {
        e.ai.airborne = false; e.ai.landTimer = 0;
        e.state = 'idle';
      }
    }
    return;
  }
  e.ai.airborne = false;
}

function killed(world, e) {
  const abused = e.state === 'abused';
  world.stats.kills++;
  emit(world, 'enemyDied', { enemyId: e.id, abused, pos: v(e.pos.x, e.pos.y, e.pos.z) });
  noteDeath(world, e);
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

function clampArena(world, e) {
  const lim = TUNING.arena.half - 0.5;
  e.pos.x = clampTo(e.pos.x, lim);
  e.pos.z = clampTo(e.pos.z, lim);
  if (e.pos.y < TUNING.arena.killY) { toGround(world, e.pos); e.vel.y = 0; }
}

// Pushes apart enemies that overlap each other and her. Only the enemy moves against her.
function separate(world) {
  const list = world.enemies, p = world.player;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.state === 'dead' || a.state === 'abused') continue;
    const climbed = p.attack && p.attack.def.climb && p.attack.target === a.id;
    if (!climbed) push(a, p.pos.x, p.pos.y, p.pos.z, a.radius + TUNING.player.radius, a.height, null);
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (b.state === 'dead' || b.state === 'abused') continue;
      // a thrown body does not carry a rook along
      if ((a.thrownHits && isAnchor(b)) || (b.thrownHits && isAnchor(a))) continue;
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
