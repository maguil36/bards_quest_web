// vengeful-vibrato.js: she takes no damage while it runs. A melee hit blocked from the front Abuses a pawn (or staggers a
// rook or bishop, as a parry does), and a blocked shot goes back as a parry does. The full blocked damage counts toward
// the goal. At the goal the next Abuse becomes the special: the victim is swung through a circle and hits the others.
// Numbers: data/fraymotifs.js. Spec: docs/game-black-king.md section 7.
import { FRAYMOTIFS } from '../../data/fraymotifs.js';
import { ABUSES } from '../../data/abuses.js';
import { ENEMIES } from '../../data/enemies.js';
import { TUNING } from '../../data/tuning.js';
import { v, sub, scale, dot, len, flat, cross, dist } from '../vec.js';
import { setState } from '../player.js';
import { addRage } from '../rage.js';
import { damageEnemy, killEnemy } from '../combat.js';
import { startAbuse, findBroken } from '../abuse.js';
import { arm, disarm, beginEnding } from './flow.js';

const F = FRAYMOTIFS['vengeful-vibrato'];
const SETTLE = 0.3;   // s for the victim to be drawn from where it stood onto the swing circle
const TAU = Math.PI * 2;
const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });
const alive = (e) => e.state !== 'dead' && e.hp > 0;
const find = (world, id) => world.enemies.find((e) => e.id === id) || null;
const copyV = (a) => v(a.x, a.y, a.z);

function planeDir(vec, up) {
  const f = flat(vec, up);
  const l = len(f);
  return l > 1e-6 ? scale(f, 1 / l) : null;
}

// Staggers an enemy as a parry does: a flinch and a counter window for her.
function stagger(world, e) {
  e.state = 'flinch';
  e.stateTime = 0;
  world.player.counter = TUNING.avenge.counterTime;
}

// The special: the victim is held and swung. It starts in the ending, so the countdown does not end it.
function startSpecial(world, m, victim) {
  const p = world.player;
  if (m.ending || p.state === 'abuse' || p.state === 'dead') return false;
  disarm(world);
  const clip = world.rng.pick(ABUSES.whip);
  const f = planeDir(p.facing, p.up) || v(0, 0, -1);
  const b = cross(p.up, f);
  const rel = sub(victim.pos, p.pos);
  const x = dot(rel, f), y = dot(rel, b);
  Object.assign(m.data, {
    victimId: victim.id, f, b, h: dot(rel, p.up), d0: Math.hypot(x, y), theta0: Math.atan2(y, x), touched: [],
    // The victim's own up and facing, put back on release. The swing turns them (see updateEnding).
    victimUp: victim.up, victimFacing: victim.facing
  });
  // The swing is a whip Abuse whatever she holds. The weapon is put back in finish (no weaponSwap event).
  m.data.prevWeapon = p.weapon;
  p.weapon = 'whip';
  victim.state = 'abused';
  victim.stateTime = 0;
  victim.vel = v();
  victim.hasToken = false;
  p.attack = null;
  p.blocking = false;
  p.idleTime = 0;
  p.motifHold = m.id;
  p.tetherId = victim.id;
  setState(p, 'abuse');
  world.stats.abuses++;
  emit(world, 'abuseStart', { enemyId: victim.id, clip: clip.clip, duration: F.swingTime });
  beginEnding(world, F.swingTime);
  return true;
}

// A blocked hit from the front. Counts the full amount, then answers 'parried' so no damage lands.
function block(world, m, hit) {
  const p = world.player;
  const pos = copyV(hit.from || p.pos);
  // Armed before this hit: this hit is the special. A hit that reaches the goal only arms; the next Abuse is the special.
  const armedBefore = m.armed;
  if (hit.amount > 0) m.progress += hit.amount;
  emit(world, 'blocked', { pos, amount: hit.amount });
  if (m.progress >= m.goal) arm(world);
  if (hit.projectile) {
    // A shot goes back the way a parry sends it (projectiles.js reads 'parried').
    emit(world, 'parry', { enemyId: hit.sourceId ?? null, pos });
    return 'parried';
  }
  const e = find(world, hit.sourceId);
  if (!e || !alive(e) || e.state === 'abused') return 'parried';
  const rule = (ENEMIES[e.type] || {}).parry ?? 'counter';
  emit(world, 'parry', { enemyId: e.id, pos: copyV(e.pos) });
  if (rule === 'abuse') {
    if (armedBefore && startSpecial(world, m, e)) return 'parried';
    if (startAbuse(world, e, { forced: true })) return 'parried';
  }
  // Rook, bishop, or a pawn that could not be Abused: staggered as by a parry.
  stagger(world, e);
  return 'parried';
}

// Damage to the enemies the victim touches as it swings.
function touch(world, d, victim) {
  // Measured at floor height: the victim flies at chest height, and it hits whoever stands under its path.
  const up = world.player.up, l = d.lift || 0;
  const low = v(victim.pos.x - up.x * l, victim.pos.y - up.y * l, victim.pos.z - up.z * l);
  for (const o of world.enemies) {
    if (o === victim || !alive(o) || o.state === 'abused' || d.touched.includes(o.id)) continue;
    if (dist(o.pos, low) > (victim.radius || 0.4) + (o.radius || 0.4) + F.touchGap) continue;
    d.touched.push(o.id);
    damageEnemy(world, o, {
      amount: F.touchDamage, kind: 'abuse', knock: F.touchKnock, lift: F.touchLift, from: victim.pos, hitstop: 0, canKill: true
    });
  }
}

// The end of the swing: the victim takes its damage. A kill counts as an Abuse kill for Rage.
function resolve(world, m) {
  const victim = find(world, m.data.victimId);
  if (victim && alive(victim)) {
    const lethal = victim.hp <= F.victimDamage;
    damageEnemy(world, victim, { amount: F.victimDamage, kind: 'abuse', canKill: false, hitstop: 0 });
    if (lethal) {
      killEnemy(world, victim, true);
      addRage(world, TUNING.abuse.rage * (victim.antagonized ? TUNING.abuse.antagonizedFactor : 1));
    }
  }
  release(world, m);
}

// Lets go of the victim. Safe to call more than once.
function release(world, m) {
  const victim = find(world, m.data.victimId);
  if (victim) {
    // Stood up again, whatever happened (a dead body must not stay lying on its side).
    if (m.data.victimUp) victim.up = m.data.victimUp;
    if (m.data.victimFacing) victim.facing = m.data.victimFacing;
    if (victim.state === 'abused') { victim.state = 'flinch'; victim.stateTime = 0; }
  }
  m.data.victimUp = null;
  m.data.victimFacing = null;
  m.data.victimId = null;
  world.player.tetherId = null;
}

export default {
  start(world, m) {
    m.data.victimId = null;
    m.data.touched = [];
  },

  // The swing. The victim moves round a circle of F.radius about her, drawn in over SETTLE s.
  updateEnding(world, m, input, dt) {
    const p = world.player;
    const d = m.data;
    p.idleTime = 0;
    const elapsed = Math.min(F.swingTime, m.endingDuration - m.endingTime);
    const victim = find(world, d.victimId);
    if (victim && alive(victim) && d.f) {
      const k = Math.min(1, elapsed / SETTLE);
      const r = d.d0 + (F.radius - d.d0) * k;
      const a = d.theta0 + TAU * (elapsed / F.swingTime);
      const c = r * Math.cos(a), s = r * Math.sin(a);
      d.lift = F.swingHeight * k;   // off the floor
      const h = d.h + d.lift;
      victim.pos = v(
        p.pos.x + p.up.x * h + d.f.x * c + d.b.x * s,
        p.pos.y + p.up.y * h + d.f.y * c + d.b.y * s,
        p.pos.z + p.up.z * h + d.f.z * c + d.b.z * s
      );
      victim.vel = v();
      // Lying along the circle: its up points outward (feet toward her), its facing along the motion.
      const co = Math.cos(a), so = Math.sin(a);
      victim.up = v(d.f.x * co + d.b.x * so, d.f.y * co + d.b.y * so, d.f.z * co + d.b.z * so);
      victim.facing = v(-d.f.x * so + d.b.x * co, -d.f.y * so + d.b.y * co, -d.f.z * so + d.b.z * co);
      touch(world, d, victim);
    }
    if (m.endingTime <= 0) resolve(world, m);
  },

  hook(world, m, name, data) {
    if (name === 'judge') {
      const p = world.player;
      // A dodge stays a dodge (judgeHit scores it and no damage lands).
      if (p.state === 'dodge') return undefined;
      // Only a hit on the block from the front is blocked. Every other hit is harmless and does not stagger her.
      if (p.state !== 'block' || !data.front) return 'immune';
      return block(world, m, data.hit);
    }
    if (name === 'abusePress') {
      if (!m.armed || m.ending) return undefined;
      const target = findBroken(world);
      if (!target) return undefined;
      return startSpecial(world, m, target);
    }
    return undefined;
  },

  // Runs on every end, including a death or a restart: the victim is let go and she is free.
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
