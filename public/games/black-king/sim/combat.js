// combat.js: her attacks, the lock button, weapon swaps, and damage in both directions.
// Rules: docs/game-black-king.md sections 2, 4 and 5. Interfaces: docs/game-black-king-contracts.md.
import { v, add, sub, scale, dot, len, norm, flat, dist } from './vec.js';
import { TUNING } from '../data/tuning.js';
import { ENEMIES } from '../data/enemies.js';
import { WEAPONS, WEAPON_ORDER } from '../data/weapons.js';
import { setState } from './player.js';
import { judgeHit } from './avenge.js';
import { rageFactor } from './rage.js';
import { statusFactor } from './statusEffects.js';
import * as squad from './squad.js';
import { storeLook, updateAim, updateHeavyHold, fireOnActive } from './ranged.js';
import { motifHook, endMotif } from './motifs/index.js';

// Gameplay numbers that have no home in data/tuning.js yet. Move them there when the main agent next edits it.
const HIT_HEIGHT = 2.5;   // m above or below her, along her up, that a hit still reaches
const START_REACH = 3;    // m beyond a move's reach at which the move still picks a target
const PULL_DIST = 1.5;    // m in front of her where a whip pull drops the enemy
const PULL_TIME = 0.16;   // s the whip takes to drag an enemy in
const THROW_REACH = 0.5;  // m of gap between a thrown enemy and another enemy that still counts as a hit
const THROW_TIME = 1.2;   // s a thrown enemy can still hit others
const LUNGE_CLEAR = 0.3;  // m kept between a lunge and an enemy ahead of it
const HEAVY_SHIELD = 2;   // shield hits a heavy costs when the move does not say
const ANTHEM_MAX = 100;   // percent

const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });
const alive = (e) => !!e && e.state !== 'dead' && e.hp > 0;
const radiusOf = (e) => (ENEMIES[e.type] || ENEMIES.pawn).radius;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const copyV = (a) => v(a.x, a.y, a.z);

export function findEnemy(world, id) {
  if (id == null) return null;
  for (const e of world.enemies) if (e.id === id) return e;
  return null;
}

// The part of `vec` in the plane of `up`, as a unit vector. Null when it has no length there.
function planeDir(vec, up) {
  const f = flat(vec, up);
  const l = len(f);
  return l > 1e-6 ? scale(f, 1 / l) : null;
}

export function attackSpeed(world) {
  return rageFactor(world.player, TUNING.rage.attackSpeedMax);
}

export function swapSpeed(world) {
  return rageFactor(world.player, TUNING.rage.swapSpeedMax);
}

// Multiplier on damage she deals: Rage, times the counter window after a parry, times the motif's factor (p.motifDamage).
export function playerDamageFactor(world) {
  const p = world.player;
  return rageFactor(p, TUNING.rage.damageMax) * (p.counter > 0 ? TUNING.avenge.counterFactor : 1) * statusFactor(p, 'damage') * (p.motifDamage ?? 1);
}

export function cancelAttack(p) {
  p.attack = null;
  if (p.state === 'attack') setState(p, 'free');
}

// ---------- lock ----------

// The enemy nearest the centre of the camera's view, within the antagonize range.
export function findLockTarget(world, look) {
  const p = world.player;
  const fwd = norm(look);
  let best = null;
  let bestScore = Infinity;
  for (const e of world.enemies) {
    if (!alive(e) || e.state === 'abused') continue;
    const rel = sub(e.pos, p.pos);
    const d = len(rel);
    if (d < 1e-6 || d > TUNING.antagonize.range) continue;
    const score = 1 - dot(scale(rel, 1 / d), fwd);
    if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}

function updateLock(world, input) {
  const p = world.player;
  if (!alive(findEnemy(world, p.lockId))) p.lockId = null;
  if (!input.pressed.lock) return;
  if (p.lockId != null) {
    p.lockId = null;
  } else {
    const target = findLockTarget(world, input.look);
    p.lockId = target ? target.id : null;
  }
}

// ---------- weapons ----------

function updateWeaponInput(world, input) {
  const pr = input.pressed;
  for (let i = 0; i < WEAPON_ORDER.length; i++) {
    if (pr['weapon' + (i + 1)]) { swapWeapon(world, WEAPON_ORDER[i]); return; }
  }
  const step = pr.weaponNext ? 1 : pr.weaponPrev ? -1 : 0;
  if (!step) return;
  const list = WEAPON_ORDER.filter((id) => WEAPONS[id]);
  if (!list.length) return;
  const i = list.indexOf(world.player.weapon);
  swapWeapon(world, list[(i + step + list.length) % list.length]);
}

// Sets the weapon and, when asked, plays its swap move. Changes the weapon only when she is free.
function doSwap(world, id, withMove, startupScale = 1) {
  const p = world.player;
  const from = p.weapon;
  p.weapon = id;
  emit(world, 'weaponSwap', { from, to: id });
  if (withMove) beginMove(world, WEAPONS[id].start.swap, id, { startupScale });
}

// Discordant Crescendo (p.instantSwap = the swap move's start-up scale). A swap cancels whatever she is doing, even
// start-up and active, and plays the new weapon's swap move at that start-up. Refused in Abuse, hurt and dead.
function instantSwap(world, id) {
  const p = world.player;
  if (p.state === 'dead' || p.state === 'abuse' || p.state === 'hurt') return false;
  p.attack = null;
  p.heavyHold = null;
  p.blocking = false;
  if (p.state !== 'free') setState(p, 'free');
  doSwap(world, id, true, p.instantSwap);
  return true;
}

export function swapWeapon(world, id) {
  const p = world.player;
  if (!WEAPONS[id] || id === p.weapon) return false;
  if (p.instantSwap != null) return instantSwap(world, id);
  if (p.state === 'dead' || p.state === 'abuse' || p.state === 'block') return false;
  if (p.attack) {
    // Startup and active wait for recovery. Recovery is cancelled and the swap move plays.
    if (p.attack.phase !== 'recovery') { p.attack.pendingSwap = id; return true; }
    p.attack = null;
    setState(p, 'free');
    doSwap(world, id, true);
    return true;
  }
  if (p.state === 'free' || p.state === 'hurt') { doSwap(world, id, false); return true; }
  return false;
}

// ---------- starting moves ----------

// Which start move a press makes, from the state she is in.
function startKey(p, w, button, back) {
  if (!p.grounded) return button === 'heavy' ? w.start.airHeavy : w.start.airLight;
  if (button === 'heavy') return back ? w.start.launcher : w.start.heavy;
  return w.start.light;
}

// The enemy a move turns to and lunges at. The lock wins; otherwise the best one near the aim.
function pickTarget(world, reach, dir) {
  const p = world.player;
  const lock = findEnemy(world, p.lockId);
  if (alive(lock) && lock.state !== 'abused') return lock;
  let best = null;
  let bestScore = Infinity;
  for (const e of world.enemies) {
    if (!alive(e) || e.state === 'abused') continue;
    const rel = flat(sub(e.pos, p.pos), p.up);
    const d = len(rel);
    if (d > reach + START_REACH + radiusOf(e)) continue;
    const cos = d > 1e-6 ? dot(scale(rel, 1 / d), dir) : 1;
    if (cos < 0) continue;
    const score = d * (2 - cos);
    if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}

function beginMove(world, key, weapon, { heavy = false, aim = null, aimed = false, aimDir = null, charge = 0, startupScale = 1 } = {}) {
  const p = world.player;
  const w = WEAPONS[weapon];
  const def = w && w.moves[key];
  if (!def || (p.state !== 'free' && p.state !== 'attack')) return false;
  const k = key === w.start.swap ? swapSpeed(world) : attackSpeed(world);
  const dir = (aim && planeDir(aim, p.up)) || planeDir(p.facing, p.up) || v(0, 0, -1);
  const target = pickTarget(world, def.reach, dir);
  if (target) {
    const t = planeDir(sub(target.pos, p.pos), p.up);
    if (t) p.facing = t;
  } else if (aim) {
    p.facing = dir;
  }
  p.weapon = weapon;
  const startup = (def.startup * startupScale) / k;
  const active = def.active / k;
  const recovery = def.recovery / k;
  p.attack = {
    weapon, key, def, heavy, air: !p.grounded, time: 0, phase: 'startup',
    startup, active, recovery, hitIds: [], hitTimes: {},
    target: target ? target.id : null, lungeLeft: def.lunge || 0,
    queued: null, pendingSwap: null, aimed, aimDir, charge, shot: false
  };
  p.idleTime = 0;
  setState(p, 'attack');
  emit(world, 'swing', { weapon, move: key, clip: def.clip, duration: startup + active + recovery });
  return true;
}

// Plays one move by key. `opts`: heavy (for hit rules), aim (world direction, default facing).
export function startMove(world, moveKey, weapon = world.player.weapon, opts = {}) {
  return beginMove(world, moveKey, weapon, opts);
}

// A press waiting in the buffer starts a move when she is free.
function startBuffered(world) {
  const p = world.player;
  const b = p.buffer;
  if (!b || (b.button !== 'light' && b.button !== 'heavy')) return;
  if (p.state !== 'free' || p.attack) return;
  const w = WEAPONS[p.weapon];
  if (!w) return;
  if (beginMove(world, startKey(p, w, b.button, b.back), p.weapon, { heavy: b.button === 'heavy' })) p.buffer = null;
}

// During an attack, a light or heavy press moves from the buffer to the attack's queue.
function captureBuffer(p) {
  const b = p.buffer;
  if (!p.attack || !b || (b.button !== 'light' && b.button !== 'heavy')) return;
  p.attack.queued = { button: b.button, back: b.back };
  p.buffer = null;
}

// ---------- running attacks ----------

export function updateCombat(world, input, dt) {
  const p = world.player;
  updatePulled(world, dt);
  updateThrown(world);
  updateLock(world, input);
  updateWeaponInput(world, input);
  storeLook(world, input);
  if (p.attack && p.attack.aiming) { updateAim(world, input, dt); return; }
  if (updateHeavyHold(world, input, dt)) return;
  if (p.attack) updateAttack(world, dt);
  else startBuffered(world);
}

function updateAttack(world, dt) {
  const p = world.player;
  const a = p.attack;
  captureBuffer(p);
  a.time += dt;
  if (a.time >= a.startup + a.active && a.pendingSwap) {
    const id = a.pendingSwap;
    p.attack = null;
    setState(p, 'free');
    doSwap(world, id, true);
    return;
  }
  if (a.time >= a.startup + a.active + a.recovery) { finishAttack(world); return; }
  a.phase = a.time < a.startup ? 'startup' : a.time < a.startup + a.active ? 'active' : 'recovery';
  if (a.phase === 'startup') lunge(world, a, dt);
  else if (a.phase === 'active') { fireOnActive(world, a); hitActive(world, a); }
  if (a.air && !p.grounded) holdAir(p, a);
  if (a.phase === 'recovery' && a.queued) {
    // The next move in the chain starts as soon as the active phase is over.
    const key = a.def.next && a.def.next[a.queued.button];
    if (key) {
      const q = a.queued;
      a.queued = null;
      beginMove(world, key, a.weapon, { heavy: q.button === 'heavy' });
    }
  }
}

function finishAttack(world) {
  const p = world.player;
  const q = p.attack && p.attack.queued;
  p.attack = null;
  setState(p, 'free');
  if (!q) return;
  const w = WEAPONS[p.weapon];
  beginMove(world, startKey(p, w, q.button, q.back), p.weapon, { heavy: q.button === 'heavy' });
}

// Forward lunge over the startup. It stops short of any enemy in the way.
function lunge(world, a, dt) {
  const p = world.player;
  if (!a.def.lunge || a.lungeLeft <= 0) return;
  const dir = planeDir(p.facing, p.up);
  if (!dir) return;
  const want = Math.min(a.lungeLeft, (a.def.lunge * dt) / a.startup);
  const step = Math.min(want, clearAhead(world, p, dir));
  if (step <= 0) return;
  p.pos = add(p.pos, scale(dir, step));
  a.lungeLeft -= step;
}

function clearAhead(world, p, dir) {
  let max = Infinity;
  for (const e of world.enemies) {
    if (!alive(e) || e.state === 'abused') continue;
    const rel = flat(sub(e.pos, p.pos), p.up);
    const t = dot(rel, dir);
    if (t <= 0) continue;
    const lateral = len(sub(rel, scale(dir, t)));
    if (lateral > radiusOf(e) + TUNING.player.radius) continue;
    max = Math.min(max, t - radiusOf(e) - TUNING.player.radius - LUNGE_CLEAR);
  }
  return Math.max(0, max);
}

// Air attacks hover: no downward speed. An air slam (negative lift) drops her during its active phase.
function holdAir(p, a) {
  if (p.flying) return;   // flight sets the height itself
  const vy = dot(p.vel, p.up);
  const slam = a.phase === 'active' && a.def.lift < 0;
  const target = slam ? a.def.lift : Math.max(vy, 0);
  if (target !== vy) p.vel = add(p.vel, scale(p.up, target - vy));
}

// Is the enemy inside the move's reach, height band and arc?
export function inReach(p, e, def) {
  const rel = sub(e.pos, p.pos);
  if (Math.abs(dot(rel, p.up)) > HIT_HEIGHT) return false;
  const flatRel = flat(rel, p.up);
  const d = len(flatRel);
  if (d > def.reach + radiusOf(e)) return false;
  if (def.arc >= 360 || d < 1e-6) return true;
  const f = planeDir(p.facing, p.up);
  if (!f) return true;
  return dot(scale(flatRel, 1 / d), f) >= Math.cos((def.arc * Math.PI) / 360);
}

function hitActive(world, a) {
  const p = world.player;
  const def = a.def;
  if (!(def.reach > 0)) return;   // shot-only moves fire through ranged.js
  const maxHits = def.hits || 1;
  for (const e of world.enemies) {
    if (!alive(e) || e.state === 'abused' || !inReach(p, e, def)) continue;
    const count = a.hitIds.filter((id) => id === e.id).length;
    if (count >= maxHits) continue;
    if (count > 0 && a.time - a.hitTimes[e.id] < a.active / maxHits) continue;
    a.hitIds.push(e.id);
    a.hitTimes[e.id] = a.time;
    applyMove(world, a, e);
  }
}

function applyMove(world, a, e) {
  const p = world.player;
  const def = a.def;
  const heavy = a.heavy;
  const shieldCost = def.breaksBlock ? e.shield : (def.shieldCost ?? (heavy ? HEAVY_SHIELD : 1));
  const amount = def.damage * playerDamageFactor(world);
  const dealt = damageEnemy(world, e, {
    amount, kind: heavy ? 'heavy' : 'light', knock: def.knock, lift: def.lift, from: p.pos,
    hitstop: def.hitstop, canKill: true, shieldCost, weapon: a.weapon, heavy
  });
  if (!dealt || !alive(e)) return;
  const f = planeDir(p.facing, p.up);
  if (def.grab === 'pull' && f) {
    e.pull = { to: add(p.pos, scale(f, PULL_DIST)), left: PULL_TIME };
    e.vel = v();
  } else if (def.grab === 'throw' && f) {
    e.vel = add(scale(f, def.knock), scale(p.up, def.lift));
    e.state = 'launched';
    e.stateTime = 0;
    e.thrownUntil = world.time + THROW_TIME;
    e.thrownHits = [];
    e.throwDamage = amount;
    e.throwKnock = def.knock;
    e.throwWeapon = a.weapon;
  }
}

// Drags a whipped enemy in over PULL_TIME, so the pull is seen instead of being a jump.
function updatePulled(world, dt) {
  for (const e of world.enemies) {
    if (!e.pull) continue;
    if (!alive(e) || e.state === 'abused') { e.pull = null; continue; }
    const k = Math.min(1, dt / e.pull.left);
    e.pos = add(e.pos, scale(sub(e.pull.to, e.pos), k));
    e.vel = v();
    e.pull.left -= dt;
    if (k >= 1) e.pull = null;
  }
}

// A thrown enemy damages the enemies it flies into, once each.
function updateThrown(world) {
  for (const t of world.enemies) {
    if (!t.thrownHits) continue;
    if (!alive(t) || world.time > t.thrownUntil) { t.thrownHits = null; continue; }
    for (const o of world.enemies) {
      if (o === t || !alive(o) || o.state === 'abused' || t.thrownHits.includes(o.id)) continue;
      if (dist(o.pos, t.pos) > radiusOf(o) + radiusOf(t) + THROW_REACH) continue;
      t.thrownHits.push(o.id);
      damageEnemy(world, o, { amount: t.throwDamage, kind: 'throw', knock: t.throwKnock, from: t.pos, hitstop: 0, canKill: true, weapon: t.throwWeapon });
    }
  }
}

// ---------- damage to enemies ----------

// True when `from` lies in the enemy's front half.
function enemyFaces(e, from) {
  const rel = flat(sub(from, e.pos), e.up);
  const d = len(rel);
  return d < 1e-6 || dot(scale(rel, 1 / d), e.facing) > 0;
}

function addHitstop(world, t) {
  if (t > 0) world.hitstop = Math.max(world.hitstop, t);
}

export function killEnemy(world, e, abused) {
  e.hp = 0;
  e.state = 'dead';
  e.stateTime = 0;
  e.hasToken = false;
  world.stats.kills++;
  emit(world, 'enemyDied', { enemyId: e.id, abused, pos: copyV(e.pos) });
  if (typeof squad.noteDeath === 'function') squad.noteDeath(world, e, abused);
}

// Hits an enemy. Returns the damage that reached its health (0 if a shield took the hit).
export function damageEnemy(world, e, opts = {}) {
  const { amount = 0, kind = 'light', knock = 0, lift = 0, from = null, hitstop = 0, canKill = true, weapon = null, heavy = false, shieldCost = null } = opts;
  if (!alive(e)) return 0;
  const p = world.player;
  if (e.shield > 0 && kind !== 'counter' && kind !== 'abuse' && from && enemyFaces(e, from)) {
    e.shield = Math.max(0, e.shield - (shieldCost ?? (heavy ? HEAVY_SHIELD : 1)));
    emit(world, 'hit', { enemyId: e.id, amount: 0, pos: copyV(e.pos), weapon, heavy, hitstop, shielded: true });
    addHitstop(world, hitstop);
    return 0;
  }
  let dealt = Math.max(0, amount);
  if (!canKill && dealt >= e.hp) dealt = Math.max(0, e.hp - 1);
  e.hp -= dealt;
  if (knock || lift) {
    const away = from ? planeDir(sub(e.pos, from), e.up) : planeDir(scale(e.facing, -1), e.up);
    if (knock && away) e.vel = add(e.vel, scale(away, knock));
    // An upward hit sets the rising speed, so a falling enemy is caught again and juggles hold.
    if (lift) e.vel = add(e.vel, scale(e.up, lift > 0 ? lift - dot(e.vel, e.up) : lift));
  }
  emit(world, 'hit', { enemyId: e.id, amount: dealt, pos: copyV(e.pos), weapon, heavy, hitstop, kind });
  addHitstop(world, hitstop);
  if (dealt > 0) {
    // A running fraymotif holds the Anthem: damage does not charge it until the motif ends.
    if (!world.motif) {
      const before = p.anthem;
      p.anthem = Math.min(ANTHEM_MAX, p.anthem + (ANTHEM_MAX * dealt) / TUNING.anthem.full);
      if (before < ANTHEM_MAX && p.anthem >= ANTHEM_MAX) emit(world, 'anthemFull', {});
    }
    world.stats.damage += dealt;
    p.idleTime = 0;
    // Shots and blasts come without a weapon (projectiles.js): they are credited to the held weapon.
    motifHook(world, 'damage', { enemy: e, amount: dealt, weapon: weapon || p.weapon, counter: p.counter > 0 });
  }
  if (e.hp <= 0) {
    killEnemy(world, e, false);
    return dealt;
  }
  // Types without a morale table (rook, bishop) do not react to morale.
  const morale = (ENEMIES[e.type] || ENEMIES.pawn).morale;
  if (morale) e.morale = clamp(e.morale + morale.hurt, 0, 100);
  if (e.state !== 'abused') {
    e.state = lift > 3 ? 'launched' : 'flinch';
    e.stateTime = 0;
  }
  if (!e.broken && e.hp / e.maxHp <= TUNING.abuse.brokenAt) {
    e.broken = true;
    if (e.state !== 'launched') { e.state = 'broken'; e.stateTime = 0; }
    emit(world, 'enemyBroken', { enemyId: e.id });
  }
  return dealt;
}

// ---------- damage to her ----------

// Returns 'hit' | 'blocked' | 'parried' | 'dodged' | 'immune'. `hit`: { amount, from, sourceId, projectile }.
export function hurtPlayer(world, hit) {
  const p = world.player;
  if (p.state === 'dead') return 'immune';
  const verdict = judgeHit(world, hit);
  if (verdict === 'parried' || verdict === 'dodged' || verdict === 'immune') return verdict;
  if (world.debug.god || p.invincible || p.invuln > 0 || p.state === 'abuse') return 'immune';
  const amount = Math.max(0, hit.amount || 0) * (p.motifTaken ?? 1);
  p.hp = Math.max(0, p.hp - amount);
  p.idleTime = 0;
  if (verdict === 'hit') {
    cancelAttack(p);
    p.blocking = false;
    setState(p, 'hurt');
    p.invuln = TUNING.player.hurtInvuln;
    emit(world, 'playerHurt', { amount });
  }
  if (p.hp <= 0) {
    cancelAttack(p);
    setState(p, 'dead');
    // A motif ends where the death happens, so it cannot run on for a step.
    endMotif(world, false);
    emit(world, 'playerDied', {});
  }
  return verdict;
}
