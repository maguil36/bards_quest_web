// fury-fugue.js: enemies near her are antagonized and Rage fills while they are close. Each finished Abuse counts;
// at the goal the next Abuse press becomes a whip Abuse on every enemy in the radius (the mass Abuse). Pawns die at
// the end, a rook or bishop loses half its health (or dies if broken). Numbers: data/fraymotifs.js. Spec: docs/game-black-king.md section 7.
import { FRAYMOTIFS } from '../../data/fraymotifs.js';
import { ABUSES } from '../../data/abuses.js';
import { TUNING } from '../../data/tuning.js';
import { v, dist } from '../vec.js';
import { setState } from '../player.js';
import { addRage, antagonize } from '../rage.js';
import { killEnemy, damageEnemy } from '../combat.js';
import { isBroken } from '../abuse.js';
import { arm, disarm, beginEnding } from './flow.js';

const F = FRAYMOTIFS['fury-fugue'];
const PAWN_TYPES = new Set(['pawn', 'shieldPawn', 'rangedPawn']);
const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });
const alive = (e) => e.state !== 'dead' && e.hp > 0;
const find = (world, id) => world.enemies.find((e) => e.id === id) || null;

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
  addRage(world, TUNING.abuse.rage * (e.antagonized ? TUNING.abuse.antagonizedFactor : 1));
  const before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + TUNING.abuse.heal);
  if (p.hp > before) emit(world, 'heal', { amount: p.hp - before });
}

// Starts the mass Abuse: she plays a whip Abuse, the targets are held in place, and the ability runs as the ending.
function startMass(world, m, targets) {
  const p = world.player;
  disarm(world);
  const clip = world.rng.pick(ABUSES.whip);
  m.data.held = targets.map((e) => e.id);
  for (const e of targets) {
    e.state = 'abused';
    e.stateTime = 0;
    e.vel = v();
    e.hasToken = false;
  }
  p.attack = null;
  p.blocking = false;
  p.idleTime = 0;
  // The ability is a whip Abuse whatever she holds. The weapon is put back in finish (no weaponSwap event).
  m.data.prevWeapon = p.weapon;
  p.weapon = 'whip';
  p.motifHold = m.id;
  setState(p, 'abuse');
  world.stats.abuses++;
  emit(world, 'abuseStart', { enemyId: null, clip: clip.clip, duration: F.abuseTime });
  beginEnding(world, F.abuseTime);
}

// The end of the mass Abuse: pawns die, a rook or bishop dies if broken or loses half its health, then the held enemies are let go.
function resolve(world, m) {
  for (const id of m.data.held) {
    const e = find(world, id);
    if (!e || !alive(e)) continue;
    if (PAWN_TYPES.has(e.type) || isBroken(e)) {
      killEnemy(world, e, true);
      reward(world, e);
    } else {
      damageEnemy(world, e, { amount: e.maxHp * F.rookLoss, kind: 'abuse', canKill: false, hitstop: 0 });
    }
  }
  release(world, m);
}

// Lets go of every enemy the mass Abuse holds. Safe to call more than once.
function release(world, m) {
  for (const id of m.data.held) {
    const e = find(world, id);
    if (e && e.state === 'abused') { e.state = 'flinch'; e.stateTime = 0; }
  }
  m.data.held = [];
}

export default {
  start(world, m) {
    m.data.held = [];
    m.data.hitsDone = 0;
  },

  // The countdown: antagonize the enemies near her, and Rage fills with them near. No idle drain meanwhile.
  update(world, m, input, dt) {
    const p = world.player;
    p.idleTime = 0;
    const near = inRadius(world);
    for (const e of near) antagonize(world, e);
    addRage(world, (F.rageBase + F.rageEach * near.length) * dt);
  },

  // The mass Abuse. It is the ending, so the clock here is the ability's own. The last step resolves it.
  updateEnding(world, m, input, dt) {
    const p = world.player;
    p.idleTime = 0;
    const elapsed = m.endingDuration - m.endingTime;
    const d = m.data;
    while (d.hitsDone < F.hitTimes.length && elapsed >= F.hitTimes[d.hitsDone] * m.endingDuration) {
      d.hitsDone++;
      for (const id of d.held) {
        const e = find(world, id);
        if (e && alive(e)) emit(world, 'abuseHit', { enemyId: e.id, pos: v(e.pos.x, e.pos.y, e.pos.z) });
      }
    }
    if (m.endingTime <= 0) resolve(world, m);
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
    if (m.data.prevWeapon) { p.weapon = m.data.prevWeapon; m.data.prevWeapon = null; }
    if (p.motifHold === m.id) {
      p.motifHold = null;
      if (p.state === 'abuse') setState(p, 'free');
    }
  }
};
