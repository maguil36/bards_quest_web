// vengeful-vibrato.js: she takes no damage while it runs. A melee hit on the guard Abuses a pawn (or staggers a rook
// or bishop, as a parry does), and a blocked shot goes back as a parry does. The full blocked damage counts toward
// the goal. With the goal met, one last counter in the finale, and a well-timed one (a click inside her weapon's guard
// window), is the special: a film in which everybody near is hurt, and the one she countered is flung across the board into
// the wall, where it takes the most (vibratoCounter.js).
// Numbers: data/fraymotifs.js. Spec: docs/game-black-king.md section 7.
import { COUNTER } from '../../data/fraymotifs.js';
import { ENEMIES } from '../../data/enemies.js';
import { TUNING } from '../../data/tuning.js';
import { v, clone, dist } from '../vec.js';
import { emit, alive, findEnemy } from '../common.js';
import { setState } from '../player.js';
import { addRage } from '../rage.js';
import { damageEnemy, killEnemy, cancelAttack } from '../combat.js';
import { startAbuse } from '../abuse.js';
import { guardOf } from '../avenge.js';
import { setUp } from '../gravity.js';
import { toGround, groundAt } from '../ground.js';
import { disarm, beginEnding } from './flow.js';
import { stepEnding } from './fugueEndings.js';
import { planCounter } from './vibratoCounter.js';

// Staggers an enemy as a parry does: a flinch and a counter window for her.
function stagger(world, e) {
  e.state = 'flinch';
  e.stateTime = 0;
  world.player.counter = TUNING.avenge.counterTime;
}

// A blocked hit. Counts the full amount, then answers 'parried' so no damage lands.
function block(world, m, hit) {
  const p = world.player;
  const pos = clone(hit.from || p.pos);
  if (hit.amount > 0) m.progress += hit.amount;
  emit(world, 'blocked', { pos, amount: hit.amount });
  const well = m.armed && p.blockTime < guardOf(p).window;   // in the finale: the last one. It begins with the next step
  if (hit.projectile) {
    if (well) m.data.counter = hit.sourceId ?? null;   // whoever shot it pays for it
    // A shot goes back the way a parry sends it (projectiles.js reads 'parried').
    emit(world, 'parry', { enemyId: hit.sourceId ?? null, pos });
    return 'parried';
  }
  const e = findEnemy(world, hit.sourceId);
  if (!e || !alive(e) || e.state === 'abused') return 'parried';
  const rule = (ENEMIES[e.type] || {}).parry ?? 'counter';
  emit(world, 'parry', { enemyId: e.id, pos: clone(e.pos) });
  if (m.armed) {
    // Clicked too early she only stops the blow: no Abuse, so that she is free to try again.
    if (well) m.data.counter = e.id;
    stagger(world, e);
    return 'parried';
  }
  if (rule === 'abuse' && startAbuse(world, e, { forced: true })) return 'parried';
  // Rook, bishop, or a pawn that could not be Abused: staggered as by a parry.
  stagger(world, e);
  return 'parried';
}

// What the film does to one of them: damage, and off its feet. One that dies of it goes the way an Abuse kill does.
function hurt(world, m, e, amount, vel) {
  if (!m.data.held.includes(e.id)) return;
  m.data.held = m.data.held.filter((id) => id !== e.id);
  e.pose = null;
  if (e.state === 'abused') { e.state = 'flinch'; e.stateTime = 0; }
  if (!alive(e)) return;
  if (amount >= e.hp) {
    killEnemy(world, e, true);
    e.vel = vel;
    e.grounded = false;
    addRage(world, TUNING.abuse.rage * (e.antagonized ? TUNING.abuse.antagonizedFactor : 1), e);
  } else {
    damageEnemy(world, e, { amount, kind: 'abuse', knock: Math.hypot(vel.x, vel.z), lift: vel.y, from: m.data.finish.at, hitstop: 0, canKill: false });
  }
}

// The film begins: everybody it reaches is held, and nobody else moves until she strikes back.
function startCounter(world, m, victim) {
  const p = world.player;
  disarm(world);
  cancelAttack(p, world);
  p.buffer = null;
  p.stance = null;
  p.parrying = null;
  p.idleTime = 0;
  if (p.up.y < 0.99) setUp(p, v(0, 1, 0));
  toGround(world, p.pos);
  p.vel = v();
  p.grounded = true;
  const others = world.enemies.filter((e) => e !== victim && alive(e) && dist(e.pos, p.pos) <= COUNTER.radius);
  m.data.held = [victim, ...others].map((e) => e.id);
  for (const e of [victim, ...others]) {
    e.state = 'abused';
    e.stateTime = 0;
    e.vel = v();
    e.hasToken = false;
  }
  p.motifHold = m.id;
  p.staged = true;
  setState(p, 'abuse');
  world.enemyTimeScale = 0;
  world.projectiles = world.projectiles.filter((s) => s.owner === 'player');
  world.stats.abuses++;
  m.film = true;
  m.data.finish = planCounter(world, victim, others, (w, e, amount, vel) => hurt(w, m, e, amount, vel));
  beginEnding(world, m.data.finish.dur);
}

// Lets go of everybody the film still holds. Safe to call more than once.
function release(world, m) {
  for (const id of m.data.held || []) {
    const e = findEnemy(world, id);
    if (e) e.pose = null;
    if (e && e.state === 'abused') {
      e.state = 'flinch'; e.stateTime = 0;
      // Let go in the air (a flight cut short), it falls: gravity only acts on what is not grounded.
      if (e.pos.y > groundAt(world, e.pos.x, e.pos.z) + 0.05) e.grounded = false;
    }
  }
  m.data.held = [];
}

export default {
  start(world, m) {
    m.data.held = [];
    m.data.counter = null;   // the one she has just countered in the finale
  },

  update(world, m) {
    const e = m.data.counter === null ? null : findEnemy(world, m.data.counter);
    m.data.counter = null;
    if (e && alive(e) && m.armed) startCounter(world, m, e);
  },

  updateEnding(world, m, input, dt) {
    world.player.idleTime = 0;
    const on = stepEnding(world, m.data.finish, dt);
    m.endingTime = Math.max(on ? 1e-3 : 0, m.data.finish.dur - m.data.finish.t);
  },

  hook(world, m, name, data) {
    if (name !== 'judge') return undefined;
    const p = world.player;
    // A dodge stays a dodge (judgeHit scores it and no damage lands).
    if (p.state === 'dodge') return undefined;
    // Only a hit on the guard is blocked. Every other hit is harmless and does not stagger her.
    if (p.state !== 'block') return 'immune';
    return block(world, m, data.hit);
  },

  // Runs on every end, including a death or a restart: everybody is let go and she is free.
  finish(world, m) {
    release(world, m);
    const p = world.player;
    if (m.film) { world.timeScale = 1; world.enemyTimeScale = 1; }
    p.staged = false;
    if (p.motifHold === m.id) {
      p.motifHold = null;
      if (p.state === 'abuse') setState(p, 'free');
    }
  }
};
