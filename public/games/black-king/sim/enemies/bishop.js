// bishop.js: the bishop brain. Walks on the ground in the backfield, behind its allies, 18 to 24 m from her. It buffs
// allies (bless), slows her with a homing orb (hex) and fires bolts. Every 5 to 8 s it takes off and circles over her
// for 3 to 4 s, casting, then lands. Blinks away when she comes within 5 m, on the ground or in the air.
// Enraged (antagonized): no buffs, no flights, walks in to 8 m and fires bolts nonstop. Shows (enemies/acts.js): a hat
// on the ground when she is far, and a tut after one of its spells hits her.
import { BISHOP_AI } from '../../data/enemies-heavy.js';
import { ACTS } from '../../data/quirks.js';
import { TUNING } from '../../data/tuning.js';
import { spawnProjectile } from '../projectiles.js';
import { applyStatus, statusFactor } from '../statusEffects.js';
import { startAct, endAct, updateAct, farAct } from './acts.js';

const B = BISHOP_AI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const clampTo = (x, lim) => clamp(x, -lim, lim);
const planar = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });
const lim = () => TUNING.arena.half - 2;

export const bishopBrain = { init, update, absorbFlinch, interrupt };

function init(world, e) {
  const ai = e.ai, r = world.rng;
  ai.bearing = r.range(-Math.PI, Math.PI);
  ai.bob = r.range(0, Math.PI * 2);
  ai.blinkCd = 0;
  ai.castCd = r.range(B.castGap[0], B.castGap[1]);
  ai.spell = null; ai.windupLen = 0; ai.spellIdx = 0; ai.orb = null;
  ai.saved = { state: 'float', time: 0 };
  ai.flying = false; ai.flyCd = r.range(B.flyCd[0], B.flyCd[1]);
  ai.flyT = 0; ai.flyH = 0; ai.flyR = 0; ai.flyAng = 0; ai.flyFor = 0; ai.flyDir = r.next() < 0.5 ? -1 : 1;
  ai.landFrom = 0; ai.hoverTarget = null;
  ai.actT = r.range(ACTS.bishop.every[0], ACTS.bishop.every[1]); ai.tutUntil = null;
  e.state = 'float';
  e.pos.y = 0;
}

function update(world, e, dt) {
  const ai = e.ai;
  ai.saved = { state: e.state, time: e.stateTime };
  ai.blinkCd = Math.max(0, ai.blinkCd - dt);
  ai.castCd = Math.max(0, ai.castCd - dt);
  if (!ai.flying) ai.flyCd = Math.max(0, ai.flyCd - dt);
  orbStep(world, e, dt);
  ai.hoverTarget = null;
  switch (e.state) {
    case 'windup': windup(world, e, dt); break;
    case 'blink': blink(world, e, dt); break;
    case 'takeoff': takeoff(world, e, dt); break;
    case 'fly': fly(world, e, dt); break;
    case 'land': land(world, e, dt); break;
    case 'act': updateAct(world, e, dt); break;
    default: float(world, e, dt); break;
  }
  if (ai.flying) hover(e, dt, ai.hoverTarget ?? ai.flyH);
}

// A bishop does not flinch. Whatever stunned it for a frame is undone and the spell or move goes on.
function absorbFlinch(world, e) {
  const s = e.ai.saved || { state: 'float', time: 0 };
  if (s.state === 'act') { endAct(e, 'float'); return; }
  e.state = s.state;
  e.stateTime = s.time;
}

// Dazed, antagonized, confused by its break or Abused: the flight ends (it falls to the floor) and the spell stops. A daze lasts half as long.
function interrupt(world, e, why) {
  const ai = e.ai;
  ai.flying = false; ai.spell = null;
  if (why === 'daze' && e.dazeTime != null) e.dazeTime *= 0.5;
  // An Abuse ends the spell and the flight for good: a flinch after it must not resume either.
  if (why === 'abuse') ai.saved = { state: 'float', time: 0 };
}

function float(world, e, dt) {
  const ai = e.ai, p = world.player.pos;
  if (e.antagonized) {
    enragedMove(world, e, dt);
    if (ai.castCd <= 0) startSpell(world, e, 'bolt');
    return;
  }
  if (planar(e.pos, p) <= B.blinkRange && ai.blinkCd <= 0) { startBlink(world, e); return; }
  // A tut after a spell that hit her: only if it is free on the ground within the window.
  if (ai.tutUntil != null) {
    const inTime = world.time <= ai.tutUntil;
    ai.tutUntil = null;
    if (inTime && startAct(world, e, 'bishopTut', ACTS.bishop.tut[0], ACTS.bishop.tut[1])) return;
  }
  if (farAct(world, e, dt, ACTS.bishop, 'bishopHat')) return;
  moveToStation(world, e, dt);
  if (ai.castCd <= 0) startSpell(world, e, chooseSpell(world, e));
  else if (ai.flyCd <= 0) startTakeoff(world, e);
}

// ---------- flight ----------

function pickRange(world, pair) {
  return world.rng.range(pair[0], pair[1]);
}

function startTakeoff(world, e) {
  const ai = e.ai, r = world.rng;
  ai.flying = true;
  ai.flyH = pickRange(world, B.flyHeight);
  ai.flyR = pickRange(world, B.flyRadius);
  ai.flyT = 0;
  ai.flyFor = pickRange(world, B.flyFor);
  const p = world.player.pos;
  ai.flyAng = Math.atan2(e.pos.z - p.z, e.pos.x - p.x);
  ai.flyDir = r.next() < 0.5 ? -1 : 1;
  e.state = 'takeoff';
}

// Climbs over B.takeoffTime, circling as it goes.
function takeoff(world, e, dt) {
  orbit(world, e, dt);
  e.ai.hoverTarget = Math.min(1, e.stateTime / B.takeoffTime) * e.ai.flyH;
  if (e.stateTime >= B.takeoffTime) e.state = 'fly';
}

// Circles over her at its radius and height, casting when it can and blinking when she is under it.
function fly(world, e, dt) {
  const ai = e.ai, p = world.player.pos;
  ai.flyT += dt;
  ai.flyAng += ai.flyDir * B.flyTurn * dt;
  orbit(world, e, dt);
  if (planar(e.pos, p) <= B.blinkRange && ai.blinkCd <= 0) { startBlink(world, e); return; }
  if (ai.castCd <= 0) { startSpell(world, e, chooseSpell(world, e)); return; }
  if (ai.flyT >= ai.flyFor) {
    ai.landFrom = e.pos.y;
    e.state = 'land';
  }
}

// Comes down over B.landTime.
function land(world, e, dt) {
  const ai = e.ai;
  orbit(world, e, dt);
  const k = Math.min(1, e.stateTime / B.landTime);
  ai.hoverTarget = ai.landFrom * (1 - k);
  if (e.stateTime >= B.landTime) {
    ai.flying = false;
    ai.flyCd = world.rng.range(B.flyCd[0], B.flyCd[1]);
    e.pos.y = 0; e.vel.y = 0;
    e.state = 'float';
  }
}

// Steers to the point on its flight circle (around her, at its radius) for the current angle.
function orbit(world, e, dt) {
  const ai = e.ai, p = world.player.pos;
  const tx = clampTo(p.x + Math.cos(ai.flyAng) * ai.flyR, lim());
  const tz = clampTo(p.z + Math.sin(ai.flyAng) * ai.flyR, lim());
  steer(e, tx, tz, B.flySpeed, dt);
}

// ---------- position ----------

// Living allies (any enemy type except this bishop) within `range` of her, nearest to her first.
function alliesNear(world, e, range) {
  const p = world.player.pos;
  const out = [];
  for (const o of world.enemies) {
    if (o === e || o.state === 'dead' || o.state === 'abused') continue;
    const d = planar(o.pos, p);
    if (d <= range) out.push({ o, d });
  }
  out.sort((a, b) => a.d - b.d);
  return out.map((x) => x.o);
}

// Distance from her that puts the bishop just behind its farthest ally, inside the station limits.
function stationDist(world, e) {
  const p = world.player.pos;
  let far = 0;
  for (const o of alliesNear(world, e, Infinity)) far = Math.max(far, planar(o.pos, p));
  return clamp(far + B.behind, B.stationMin, B.stationMax);
}

// Direction (bearing from her) of the allies' middle, or null when there are none.
function alliesBearing(world, e) {
  const p = world.player.pos;
  let sx = 0, sz = 0;
  for (const o of world.enemies) {
    if (o === e || o.state === 'dead' || o.state === 'abused') continue;
    const dx = o.pos.x - p.x, dz = o.pos.z - p.z, d = Math.hypot(dx, dz);
    if (d > 1e-6) { sx += dx / d; sz += dz / d; }
  }
  return Math.hypot(sx, sz) > 0.2 ? Math.atan2(sz, sx) : null;
}

function moveToStation(world, e, dt) {
  const ai = e.ai, p = world.player.pos;
  const want = alliesBearing(world, e);
  if (want !== null) {
    let diff = want - ai.bearing;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    ai.bearing += clampTo(diff, B.bearingRate * dt);
  }
  const D2 = stationDist(world, e);
  const tx = clampTo(p.x + Math.cos(ai.bearing) * D2, lim());
  const tz = clampTo(p.z + Math.sin(ai.bearing) * D2, lim());
  steer(e, tx, tz, B.moveSpeed, dt);
}

function enragedMove(world, e, dt) {
  const p = world.player.pos;
  let dx = e.pos.x - p.x, dz = e.pos.z - p.z;
  let d = Math.hypot(dx, dz);
  if (d < 1e-6) { dx = 1; dz = 0; d = 1; }
  const tx = clampTo(p.x + (dx / d) * B.enragedRange, lim());
  const tz = clampTo(p.z + (dz / d) * B.enragedRange, lim());
  steer(e, tx, tz, B.enragedSpeed, dt);
}

// Moves toward (tx, tz) on the floor plane with an acceleration limit.
function steer(e, tx, tz, speed, dt) {
  const dx = tx - e.pos.x, dz = tz - e.pos.z;
  const d = Math.hypot(dx, dz);
  let wx = 0, wz = 0;
  if (d > 0.05 && speed > 0) {
    const s = speed * Math.min(1, d / 2);
    wx = (dx / d) * s; wz = (dz / d) * s;
  }
  const max = B.moveAccel * dt;
  e.vel.x += clampTo(wx - e.vel.x, max);
  e.vel.z += clampTo(wz - e.vel.z, max);
}

// Holds the height: a proportional pull toward the target (plus a bob), with gravity cancelled for this step.
function hover(e, dt, target) {
  const ai = e.ai;
  ai.bob += dt * B.bobSpeed;
  const h = target + Math.sin(ai.bob) * B.bobAmp;
  e.vel.y = (h - e.pos.y) * B.hoverGain + TUNING.player.gravity * dt;
}

// Blink: a short telegraph, then a jump to a station on a new bearing away from her.
function startBlink(world, e) {
  e.state = 'blink';
  emit(world, 'windup', { enemyId: e.id, duration: B.blinkTelegraph, spell: 'blink' });
}

function blink(world, e, dt) {
  steer(e, e.pos.x, e.pos.z, 0, dt);
  if (e.stateTime < B.blinkTelegraph) return;
  const ai = e.ai, p = world.player.pos;
  const r = world.rng;
  ai.bearing = Math.atan2(e.pos.z - p.z, e.pos.x - p.x) + r.range(-B.blinkJitter, B.blinkJitter);
  const D2 = stationDist(world, e);
  e.pos.x = clampTo(p.x + Math.cos(ai.bearing) * D2, lim());
  e.pos.z = clampTo(p.z + Math.sin(ai.bearing) * D2, lim());
  e.vel.x = 0; e.vel.z = 0;
  ai.blinkCd = B.blinkCooldown;
  e.state = ai.flying ? 'fly' : 'float';
  emit(world, 'cast', { enemyId: e.id, spell: 'blink', targetId: null });
}

// ---------- spells ----------

// Bless while it has allies to bless (not when enraged); the orb only when none is in flight. Cycles the rest.
function chooseSpell(world, e) {
  const ai = e.ai;
  const list = [];
  if (alliesNear(world, e, B.spells.bless.range).length) list.push('bless');
  if (!orbInFlight(e)) list.push('hex');
  list.push('bolt');
  const spell = list[ai.spellIdx % list.length];
  ai.spellIdx++;
  return spell;
}

function orbInFlight(e) {
  const o = e.ai.orb;
  return !!o && !o.dead && o.owner === e.id;
}

export function startSpell(world, e, spell) {
  const ai = e.ai;
  const enragedBolt = spell === 'bolt' && e.antagonized;
  const windup = enragedBolt ? B.spells.bolt.enragedWindup : B.spells[spell].windup;
  ai.spell = spell;
  ai.windupLen = windup;
  e.state = 'windup';
  emit(world, 'windup', { enemyId: e.id, duration: windup, spell });
}

function windup(world, e, dt) {
  const ai = e.ai;
  steer(e, e.pos.x, e.pos.z, 0, dt);
  faceTarget(world, e, dt);
  if (e.stateTime < ai.windupLen) return;
  release(world, e);
}

function release(world, e) {
  const ai = e.ai, spell = ai.spell;
  ai.spell = null;
  ai.castCd = e.antagonized ? B.enragedBoltGap : world.rng.range(B.castGap[0], B.castGap[1]);
  e.state = ai.flying ? 'fly' : 'float';
  if (spell === 'bless') bless(world, e);
  else if (spell === 'hex') hex(world, e);
  else if (spell === 'bolt') bolt(world, e);
}

// Nearest three allies within reach: 1.3x damage, for 8 s. Refreshes if they already have it.
function bless(world, e) {
  const s = B.spells.bless;
  const list = alliesNear(world, e, s.range).slice(0, s.count);
  for (const o of list) {
    applyStatus(world, o, { id: 'bless', duration: s.duration, damage: s.damage });
  }
  emit(world, 'cast', { enemyId: e.id, spell: 'bless', targetId: list.length ? list[0].id : null, targets: list.map((o) => o.id) });
}

// A slow homing orb. When it hits her, she is slowed and deals less damage (see the onHit hook).
function hex(world, e) {
  const s = B.spells.hex;
  const from = { x: e.pos.x, y: e.pos.y + 1.2, z: e.pos.z };
  const dir = toward(from, world.player.pos, s.speed);
  const pr = spawnProjectile(world, {
    owner: e.id, pos: from, vel: dir, radius: s.radius, damage: s.damage * dmgMul(e), life: s.life, type: 'hex'
  });
  pr.onHit = (w) => {
    applyStatus(w, w.player, { id: 'hex', duration: s.duration, speed: s.slow, damage: s.damageFactor });
    e.ai.tutUntil = w.time + ACTS.bishop.tutWindow;
  };
  e.ai.orb = pr;
  emit(world, 'cast', { enemyId: e.id, spell: 'hex', targetId: world.player.id });
}

function bolt(world, e) {
  const s = B.spells.bolt;
  const from = { x: e.pos.x, y: e.pos.y + 1.2, z: e.pos.z };
  const dir = toward(from, world.player.pos, s.speed);
  const pr = spawnProjectile(world, { owner: e.id, pos: from, vel: dir, radius: s.radius, damage: s.damage * dmgMul(e), life: s.life, type: 'spell' });
  pr.onHit = (w) => { e.ai.tutUntil = w.time + ACTS.bishop.tutWindow; };
  emit(world, 'cast', { enemyId: e.id, spell: 'bolt', targetId: world.player.id });
}

// The hex orb steers toward her chest each step. Projectiles move after enemies, so the velocity it sets is used.
function orbStep(world, e, dt) {
  const o = e.ai.orb;
  if (!o) return;
  if (!orbInFlight(e)) { e.ai.orb = null; return; }
  const s = B.spells.hex, p = world.player.pos;
  const dx = p.x - o.pos.x, dy = p.y + 0.9 - o.pos.y, dz = p.z - o.pos.z;
  const d = Math.hypot(dx, dy, dz);
  if (d < 1e-6) return;
  const k = Math.min(1, s.turn * dt);
  o.vel.x += (dx / d * s.speed - o.vel.x) * k;
  o.vel.y += (dy / d * s.speed - o.vel.y) * k;
  o.vel.z += (dz / d * s.speed - o.vel.z) * k;
  const sp = Math.hypot(o.vel.x, o.vel.y, o.vel.z);
  if (sp > 1e-6) {
    const f = s.speed / sp;
    o.vel.x *= f; o.vel.y *= f; o.vel.z *= f;
  }
}

// Damage multiplier for what this bishop deals: bless and antagonize.
function dmgMul(e) {
  return statusFactor(e, 'damage') * (e.antagonized ? TUNING.antagonize.damage : 1);
}

function toward(from, to, speed) {
  const dx = to.x - from.x, dy = to.y + 0.9 - from.y, dz = to.z - from.z;
  const d = Math.hypot(dx, dy, dz) || 1;
  return { x: dx / d * speed, y: dy / d * speed, z: dz / d * speed };
}

function faceTarget(world, e, dt) {
  const p = world.player.pos;
  const dx = p.x - e.pos.x, dz = p.z - e.pos.z;
  const l = Math.hypot(dx, dz);
  if (l < 1e-6) return;
  const want = Math.atan2(dx / l, dz / l);
  const cur = Math.atan2(e.facing.x, e.facing.z);
  let diff = want - cur;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const a = cur + clampTo(diff, 2 * dt);
  e.facing.x = Math.sin(a); e.facing.y = 0; e.facing.z = Math.cos(a);
}

