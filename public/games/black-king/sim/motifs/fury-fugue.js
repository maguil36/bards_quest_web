// fury-fugue.js: enemies near her are antagonized and Rage fills while they are close. Each finished Abuse counts; at
// the goal the next Abuse press takes on every enemy in the radius at once, in her weapon's own way (fugueEndings.js).
// Pawns die of it, a rook or bishop loses half its health (or dies if broken). Numbers: data/fraymotifs.js and
// data/fugue.js. Spec: docs/game-black-king.md section 7.
import { FRAYMOTIFS } from '../../data/fraymotifs.js';
import { TUNING } from '../../data/tuning.js';
import { v, dist } from '../vec.js';
import { emit, alive, findEnemy } from '../common.js';
import { setState } from '../player.js';
import { addRage, antagonize } from '../rage.js';
import { killEnemy, damageEnemy } from '../combat.js';
import { isBroken } from '../abuse.js';
import { arm, disarm, beginEnding } from './flow.js';
import { setUp } from '../gravity.js';
import { toGround } from '../ground.js';
import { planEnding, stepEnding, endingOf } from './fugueEndings.js';

const F = FRAYMOTIFS['fury-fugue'];
const HEAVY = new Set(['rook', 'bishop']);

// Living enemies within the radius of her, now.
function inRadius(world) {
  const p = world.player;
  const out = [];
  for (const e of world.enemies) if (alive(e) && dist(e.pos, p.pos) <= F.radius) out.push(e);
  return out;
}

// The rewards of a killed enemy, as a normal Abuse gives them.
function reward(world, e) {
  const p = world.player;
  addRage(world, TUNING.abuse.rage * (e.antagonized ? TUNING.abuse.antagonizedFactor : 1), e);
  const before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + TUNING.abuse.heal);
  if (p.hp > before) emit(world, 'heal', { amount: p.hp - before });
}

// What the ending does to one of them in the end: a pawn dies, a rook or bishop dies if it is broken and loses half its
// health if it is not. The one that dies is thrown with `vel`. popped: it bursts, and leaves no body (render/actors.js).
function finishOff(world, m, e, vel, popped = false) {
  if (!m.data.held.includes(e.id) || !alive(e)) return;
  m.data.held = m.data.held.filter((id) => id !== e.id);
  e.pose = null;
  if (!HEAVY.has(e.type) || isBroken(e)) {
    e.popped = popped;
    killEnemy(world, e, true);
    e.vel = vel;
    e.grounded = false;
    reward(world, e);
  } else {
    damageEnemy(world, e, { amount: e.maxHp * F.rookLoss, kind: 'abuse', canKill: false, hitstop: 0 });
    if (e.state === 'abused') { e.state = 'flinch'; e.stateTime = 0; }
  }
}

// Starts the mass Abuse: her weapon's own ending (fugueEndings.js), as the motif's. Everyone in reach is held for it.
function startMass(world, m, targets) {
  const p = world.player;
  disarm(world);
  m.data.held = targets.map((e) => e.id);
  for (const e of targets) {
    e.state = 'abused';
    e.stateTime = 0;
    e.vel = v();
    e.hasToken = false;
    e.pose = 'stare';
  }
  p.attack = null;
  p.idleTime = 0;
  // From a wall or out of the air she begins on the floor below.
  if (p.up.y < 0.99) setUp(p, v(0, 1, 0));
  toGround(world, p.pos);
  p.vel = v();
  p.grounded = true;
  // A weapon without an ending of its own borrows the whip. It is put back in finish (no weaponSwap event).
  const kind = endingOf(p.weapon);
  if (kind !== p.weapon) { m.data.prevWeapon = p.weapon; p.weapon = kind; }
  p.motifHold = m.id;
  p.staged = true;
  setState(p, 'abuse');
  world.stats.abuses++;
  m.film = true;
  m.data.finish = planEnding(world, targets, (w, e, vel, popped) => finishOff(w, m, e, vel, popped));
  emit(world, 'abuseStart', { enemyId: null, clip: null, duration: m.data.finish.dur });
  emit(world, 'fugueStart', { kind, duration: m.data.finish.dur });
  beginEnding(world, m.data.finish.dur);
}

// Lets go of every enemy the mass Abuse holds. Safe to call more than once.
function release(world, m) {
  for (const id of m.data.held) {
    const e = findEnemy(world, id);
    if (e) e.pose = null;
    if (e && e.state === 'abused') { e.state = 'flinch'; e.stateTime = 0; }
  }
  m.data.held = [];
}

export default {
  start(world, m) {
    m.data.held = [];
  },

  // The countdown: antagonize the enemies near her, and Rage fills with them near. No idle drain meanwhile.
  update(world, m, input, dt) {
    const p = world.player;
    p.idleTime = 0;
    const near = inRadius(world);
    for (const e of near) antagonize(world, e);
    addRage(world, (F.rageBase + F.rageEach * near.length) * dt);
  },

  // The mass Abuse is the ending. Its plan keeps the time; whoever is still held at its end gets what the rest got.
  updateEnding(world, m, input, dt) {
    world.player.idleTime = 0;
    const on = stepEnding(world, m.data.finish, dt);
    m.endingTime = Math.max(on ? 1e-3 : 0, m.data.finish.dur - m.data.finish.t);
    if (!on) for (const id of [...m.data.held]) { const e = findEnemy(world, id); if (e) finishOff(world, m, e, v(0, 4, 0)); }
  },

  hook(world, m, name) {
    if (name === 'abuse') {
      // Every finished Abuse counts. The goal arms the motif.
      m.progress += 1;
      if (m.progress >= m.goal) arm(world);
      return undefined;
    }
    if (name === 'abusePress') {
      if (!m.armed || m.ending) return undefined;
      const targets = inRadius(world);
      // Nobody in the radius: the press does nothing, and the motif stays armed.
      if (targets.length) startMass(world, m, targets);
      return true;
    }
    return undefined;
  },

  // Runs on every end: the held enemies are let go and she is free again.
  finish(world, m) {
    release(world, m);
    const p = world.player;
    if (m.film) world.timeScale = 1;
    p.staged = false;
    p.tetherId = null;
    p.tetherAt = null;
    if (m.data.prevWeapon) { p.weapon = m.data.prevWeapon; m.data.prevWeapon = null; }
    if (p.motifHold === m.id) {
      p.motifHold = null;
      if (p.state === 'abuse') setState(p, 'free');
    }
  }
};
