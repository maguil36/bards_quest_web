// combat.js: her attacks, charges, chains, the lock button, weapon swaps, and damage in both directions. Rules:
// docs/game-black-king-rework.md sections 1 and 2. Interfaces: docs/game-black-king-contracts.md.
import { v, add, sub, scale, dot, len, norm, flat, dist, clone } from './vec.js';
import { emit, clamp, alive, radiusOf, findEnemy, planeDir } from './common.js';
import { TUNING } from '../data/tuning.js';
import { WEAPONS, WEAPON_ORDER, HAND, weaponPower } from '../data/weapons.js';
import { CHARGE, MOVES } from '../data/ranged.js';
import { LINK } from '../data/links.js';
import { setState } from './player.js';
import { judgeHit } from './avenge.js';
import { rageFor, rageSpeed } from './rage.js';
import { statusFactor } from './statusEffects.js';
import { noteDeath } from './squad.js';
import { storeLook, aimSteer, aimedDir, airTarget, fireOnActive } from './ranged.js';
import { linkFor, cashLink, openEnemy, neverLaunched } from './links.js';
import { reprojectFacing } from './gravity.js';
import { pickTarget, storeStick } from './targeting.js';
import { lunge, lungeOf, moveBehind, haul, hop, holdAir, holdSlam, drive, cling, climb } from './attackMotion.js';
import { flowPress, flowChain, flowWait, flowFactor, updateFlow } from './flow.js';
import { wound, deepen, felledFactor, cleanCut, quake } from './feller.js';
import { throwAxe, updateAxe, axeVictim } from './throwAxe.js';
import { canHold, handsFor, handsFull, ready, refuse, updateHands, toHands, cycle } from './hands.js';
import { spendAmmo } from './ammo.js';
import { hookTarget, canSling, takeHold, reelIn, isAnchor, updateTow, windSling, sling, faceSling } from './tow.js';
import { carryKey } from './strings.js';
import { startCarry, canCarry, updateCarry, lightFuse, updateFuses } from './carry.js';
import { disarm } from './enemies/disarmed.js';
import { motifHook, endMotif } from './motifs/index.js';
import { shieldRule } from './shield.js';
import { strikeStatues } from './field.js';

const HIT_HEIGHT = 2.5;   // m above or below her, along her up, that a hit still reaches
const PULL_DIST = 1.5;    // m in front of her where a whip pull drops the enemy
const PULL_TIME = 0.16;   // s the whip takes to drag an enemy in
const GATHER = 1.7;       // m from her where a `gather` leaves each one, on its own side
const THROW_REACH = 0.5;  // m of gap between a thrown enemy and another enemy that still counts as a hit
const THROW_TIME = 1.2;   // s a thrown enemy can still hit others
const ANTHEM_MAX = 100;   // percent
const STEP_SLACK = 1 / 120; // s, half a fixed step (1/60 s)
// Kinds of hit a Link can cash. Motif damage (cut, abuse) does not.
const LINKABLE = new Set(['light', 'heavy', 'shot', 'blast']);

const NO_INPUT = { move: { x: 0, y: 0 }, held: {}, pressed: {} };
// The move a press leads to from `def`. A sling needs someone on the rope.
function branch(world, w, def, button, late) {
  const key = (late && def.next[button + 'Late']) || (world.player.drifting && def.next[button + 'Drift']) || def.next[button] || null;
  return key && w.moves[key].sling && !canSling(world) ? null : key;
}
const hasLate = (def) => Object.keys(def.next || {}).some((k) => k.endsWith('Late'));

// Damage multiplier of a charge at `charge` (0..1): 1 at min, `mult` at full. Moves without a charge stay at 1.
function chargeMult(def, charge) {
  return def.charge ? 1 + (def.charge.mult - 1) * charge : 1;
}

export function attackSpeed(world, weapon = world.player.weapon) {
  return rageSpeed(world.player, TUNING.rage.attackSpeedMax, weapon);
}

export function swapSpeed(world) {
  return rageSpeed(world.player, TUNING.rage.swapSpeedMax);
}

// Multiplier on damage she deals: the weapon's base and `power` (weaponPower),
// Rage (none for a weapon with `rage: false`), times the counter window after a parry,
// times the motif's factor (p.motifDamage).
export function playerDamageFactor(world, weapon = world.player.weapon) {
  const p = world.player;
  return weaponPower(weapon)
    * rageFor(p, TUNING.rage.damageMax, weapon)
    * (p.counter > 0 ? TUNING.avenge.counterFactor : 1)
    * statusFactor(p, 'damage')
    * (p.motifDamage ?? 1);
}

// Ends the attack and frees her. With `world`, a charge in progress reports chargeCancel. A hit clears the chain.
export function cancelAttack(p, world = null) {
  if (world && p.attack && p.attack.charging) emit(world, 'chargeCancel', { weapon: p.attack.weapon });
  p.attack = null;
  p.chain = null;
  if (p.state === 'attack') setState(p, 'free');
}

// ---------- lock ----------

// The enemy nearest the centre of the camera's view, within the antagonize range.
function findLockTarget(world, look) {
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
  if (pr['weapon' + (WEAPON_ORDER.length + 1)]) { swapWeapon(world, HAND); return; }
  const step = pr.weaponNext ? 1 : pr.weaponPrev ? -1 : 0;
  if (!step) return;
  if (handsFull(world)) { refuse(world, null); return; }   // the wheel has nowhere to go
  const p = world.player;
  swapWeapon(world, cycle(world, (p.attack && p.attack.pendingSwap) || p.weapon, step));
}

// Sets the weapon and, when asked, plays its swap move (Discordant Crescendo). Drops the chain.
export function doSwap(world, id, withMove = false, startupScale = 1) {
  const p = world.player;
  const from = p.weapon;
  p.weapon = id;
  p.chain = null;
  emit(world, 'weaponSwap', { from, to: id });
  const swap = WEAPONS[id].start.swap;
  if (withMove && swap) beginMove(world, swap, id, { startupScale });
}

// Swaps in the middle of a string: she is free at once, and the next press goes on from here (sim/strings.js).
export function carryOn(world, id) {
  const p = world.player, a = p.attack, depth = a ? a.depth : p.chain.depth;
  p.attack = null;
  if (p.state === 'attack') setState(p, 'free');
  doSwap(world, id, false);
  p.chain = { weapon: id, key: null, depth, air: !p.grounded, activeEnd: world.time, until: world.time + MOVES.carryOpen };
  if (a && a.queued) { p.buffer = { button: a.queued.button, age: 0, back: a.queued.back }; startFree(world, NO_INPUT); }
}

// Ends a charge without a move (a swap or a Discordant Crescendo swap). The button can charge again if still held.
function dropCharge(world) {
  const p = world.player;
  if (!p.attack || !p.attack.charging) return;
  emit(world, 'chargeCancel', { weapon: p.attack.weapon });
  p.attack = null;
  setState(p, 'free');
}

// Discordant Crescendo (p.instantSwap = the swap move's start-up scale). A swap cancels whatever she is doing, even
// start-up and active, and plays the new weapon's swap move at that start-up. Refused in Abuse, hurt and dead.
function instantSwap(world, id) {
  const p = world.player;
  if (p.state === 'dead' || p.state === 'abuse' || p.state === 'hurt') return false;
  dropCharge(world);
  p.attack = null;
  if (p.state !== 'free') setState(p, 'free');
  doSwap(world, id, true, p.instantSwap);
  return true;
}

export function swapWeapon(world, id) {
  const p = world.player;
  if (!WEAPONS[id] || id === p.weapon) return false;
  if (!canHold(world, id)) { refuse(world, id); return false; }
  if (id === HAND) p.handFor = handsFor(world);
  if (p.instantSwap != null) return instantSwap(world, id);
  if (p.state === 'dead' || p.state === 'abuse' || p.state === 'block') return false;
  if (p.attack && p.attack.charging) {
    dropCharge(world);
    doSwap(world, id, false);
    return true;
  }
  if (p.attack) {
    // The swing lands first; its recovery is skipped. The string goes on with the new weapon.
    if (p.attack.phase !== 'recovery') p.attack.pendingSwap = id;
    else carryOn(world, id);
    return true;
  }
  if (p.state === 'free' && p.chain) { carryOn(world, id); return true; }
  if (p.state === 'free' || p.state === 'hurt') { doSwap(world, id, false); return true; }
  return false;
}

// ---------- starting moves ----------

// The one whose blow she has just parried, while a counter is open and it is in range. On the ground only.
function riposteTarget(world) {
  const p = world.player, r = p.riposte;
  if (!r || world.time > r.until || !p.grounded) return null;
  const e = findEnemy(world, r.id);
  return alive(e) && e.state !== 'abused' && dist(e.pos, p.pos) <= TUNING.avenge.riposteRange ? e : null;
}

// In the air: is this press a flying attack? With the stick pushed, or at someone the plain swing would not reach.
function flies(world, w, button) {
  const p = world.player, key = w.start.airDash;
  if (!key || p.drifting || p.flying || button !== 'light') return false;
  if (p.stick) return true;
  const t = pickTarget(world, w.moves[key].reach);
  return !!t && len(flat(sub(t.pos, p.pos), p.up)) > w.moves[w.start.airLight].reach + radiusOf(t);
}

// Her first light press beside the axe she threw: she kicks it deeper (throwAxe.js), once.
const nails = (world, w, button) => !!w.start.nail && button === 'light' && !!world.axe && !world.axe.nailed && !!axeVictim(world);

// Which start move a press makes, from the state she is in.
function startKey(world, w, button, back) {
  const p = world.player, s = w.start, heavy = button === 'heavy';
  if (riposteTarget(world)) return 'CO';
  if (nails(world, w, button)) return s.nail;
  if (s.tow && canSling(world)) return p.drifting ? s.driftTow : s.tow;
  const drift = p.drifting && (heavy ? s.driftHeavy : s.driftLight);
  if (drift) return drift;
  if (!p.grounded) return flies(world, w, button) ? s.airDash : heavy ? s.airHeavy : s.airLight;
  if (p.ninja) return heavy ? s.sprintHeavy : s.sprint;
  if (heavy) return (back && s.launcher) || s.heavy;
  return (back && s.back) || s.light;
}

// Plays one move now. `charge` is the released charge (0..1), `aim` the world direction of an aimed shot.
function beginMove(world, key, weapon, {
  heavy = false, aim = null, aimed = false, aimDir = null, charge = 0, startupScale = 1,
  depth = 1, timing = null, target: chosen = null, bonus = null,
} = {}) {
  const p = world.player;
  const w = WEAPONS[weapon];
  const def = w && w.moves[key];
  if (!def || (p.state !== 'free' && p.state !== 'attack')) return false;
  const k = key === w.start.swap ? swapSpeed(world) : attackSpeed(world, weapon);
  const dir = (aim && planeDir(aim, p.up)) || planeDir(p.facing, p.up) || v(0, 0, -1);
  // The clean cut (feller.js): the axe's next swing after a kill, a felling or a split starts sooner and reaches
  // further. Not CO.
  const clean = weapon === 'axe' && key !== 'CO' && p.cleanUntil > world.time;
  const reachX = clean ? TUNING.cleanCut.reach : 0;
  const target = chosen || (def.nail && axeVictim(world))
    || (key === 'CO' && riposteTarget(world)
      ? riposteTarget(world)
      : def.hook
        ? hookTarget(world, p, norm(p.look || p.facing), TUNING.tow.hookRange)
        : pickTarget(world, def.reach + reachX, key !== w.start.launcher));
  if (def.sling) faceSling(p);
  else if (target) {
    const t = planeDir(sub(target.pos, p.pos), p.up);
    if (t) p.facing = t;
  } else if (aim) {
    p.facing = dir;
  }
  p.weapon = weapon;
  p.chain = null;
  p.targetId = target ? target.id : null;
  const near = def.near ?? w.near ?? Infinity, way = lungeOf(p, def, target, reachX, w.lunge ?? 1, near);
  if (clean) p.cleanUntil = 0;
  const startup = (def.startup * (clean ? TUNING.cleanCut.startup : 1) * startupScale) / k;
  const active = def.active / k;
  const recovery = def.recovery / k;
  p.attack = {
    weapon, key, def, heavy, depth: key === w.start.swap ? 1 : depth, air: !p.grounded, time: 0, phase: 'startup',
    startup, active, recovery, hitIds: [], hitTimes: {}, victims: [],
    target: target ? target.id : null, lunge: way, lungeLeft: way, near,
    queued: null, pendingSwap: null, aimed, aimDir, charge, bonus,
    chargeMult: chargeMult(def, charge) * (bonus?.mult ?? 1) * flowFactor(p, timing),
    shot: false, hopped: false, comboDone: false, activeEndAt: null, beatDone: false,
    blow: { crush: !!w.crush && charge >= 1 }   // goes along with whatever this move sends out: see damageEnemy
  };
  if (key === 'CO') {
    p.riposte = null;
    p.guard = Math.min(1, (p.guard ?? 1) + TUNING.guard.counter);
    p.counter = Math.max(p.counter, startup + active);
    emit(world, 'counter', { weapon, enemyId: target ? target.id : null });
  }
  setState(p, 'attack');
  emit(world, 'swing', { weapon, move: key, clip: def.clip, duration: startup + active + recovery });
  return true;
}

// Plays one move by key, with no charge. `opts`: heavy (for hit rules), aim (world direction, default facing).
export function startMove(world, moveKey, weapon = world.player.weapon, opts = {}) {
  return beginMove(world, moveKey, weapon, opts);
}

// Starts a press's move: a charge move starts charging, any other plays at once.
function pressMove(world, key, weapon, opts) {
  const w = WEAPONS[weapon], def = w && w.moves[key];
  if (!def) return false;
  return def.charge ? beginCharge(world, key, weapon, opts) : beginMove(world, key, weapon, opts);
}

// Starts charging a move. Released later: the move plays (ready), or nothing happens (not ready).
function beginCharge(world, key, weapon, { heavy = false, button = null, depth = 1, primed = false } = {}) {
  const p = world.player;
  const def = WEAPONS[weapon] && WEAPONS[weapon].moves[key];
  if (!def || (p.state !== 'free' && p.state !== 'attack')) return false;
  p.chain = null;
  p.buffer = null;
  p.weapon = weapon;
  p.attack = {
    weapon, key, def, heavy, button, depth, air: !p.grounded, charging: true, aiming: !!def.charge.aim,
    phase: 'charge', focusId: null, time: primed ? def.charge.min : 0, charge: 0,
    ready: false, full: false, past: 0, slid: 0, slide: def.charge.slide ? flat(p.vel, p.up) : null, startup: 0, active: 0, recovery: 0,
    hitIds: [], hitTimes: {}, victims: [], target: null, lungeLeft: 0, queued: null, pendingSwap: null,
    aimed: false, aimDir: null, chargeMult: 1, shot: false, hopped: false, comboDone: false, activeEndAt: null, beatDone: false
  };
  // where she faces, not where the view does
  if (def.charge.assist) p.attack.focusId = airTarget(world, p, p.facing, def.charge.assist)?.id ?? null;
  setState(p, 'attack');
  emit(world, 'chargeStart', { weapon, move: key });
  return true;
}

// The move a chain press makes from p.chain (the last move, while the chain window is open), or null.
function chainKey(world, button) {
  const p = world.player;
  const c = p.chain;
  if (!c || c.weapon !== p.weapon) return null;
  const w = WEAPONS[c.weapon];
  if (!c.key) return carryKey(w, c.depth, button, c.air);
  const late = world.time - c.activeEnd >= w.beat;
  return branch(world, w, w.moves[c.key], button, late);
}

// A press waiting in the buffer starts a move when she is free. A held charge button starts charging, once per hold.
function startFree(world, input) {
  const p = world.player;
  if (p.state !== 'free' || p.attack) return;
  const w = WEAPONS[p.weapon];
  if (!w) return;
  const b = p.buffer;
  const back = input.move.y < -0.5;
  if (b && (b.button === 'light' || b.button === 'heavy')) {
    // a counter beats the string, and so does the axe in reach
    const next = riposteTarget(world) || nails(world, w, b.button) ? null : chainKey(world, b.button), c = p.chain,
       carried = !!next && !c.key;
    // After a swap in mid-string the last swing counts as the wind-up: a shorter start, and a charge that is ready at once.
    if (next && !carried) flowChain(world);
    const opts = {
      heavy: b.button === 'heavy',
      button: b.button,
      depth: next ? c.depth + 1 : 1,
      startupScale: carried ? MOVES.carryStartup : 1,
      primed: carried,
    };
    if (pressMove(world, next || startKey(world, w, b.button, b.back), p.weapon, opts)) p.buffer = null;
    return;
  }
  const used = p.heldUsed || {};
  for (const button of ['light', 'heavy']) {
    if (!input.held[button] || used[button]) continue;
    const key = startKey(world, w, button, back);
    if (w.moves[key] && w.moves[key].charge) {
      beginCharge(world, key, p.weapon, { heavy: button === 'heavy', button });
      return;
    }
  }
}

// Light and heavy presses. Held buttons are tracked so a release can be told from a fresh press.
function updateHeld(p, input) {
  const used = (p.heldUsed ||= {});
  for (const b of ['light', 'heavy']) if (input.pressed[b] || !input.held[b]) used[b] = false;
}

// During an attack, a light or heavy press moves from the buffer to the attack's queue, with its branch.
function captureBuffer(world, p, a, w) {
  const b = p.buffer;
  if (!b || (b.button !== 'light' && b.button !== 'heavy')) return;
  p.buffer = null;
  flowPress(world, a);
  const late = a.timing !== 'sloppy' && a.time >= a.startup + a.active + w.beat;   // mashing never hits the beat
  const key = branch(world, w, a.def, b.button, late);
  if (!key && a.queued && a.queued.key) return;   // a press with no branch does not undo a chain
  a.queued = { button: b.button, back: b.back, late, key };
}

// ---------- running attacks ----------

export function updateCombat(world, input, dt) {
  const p = world.player;
  updatePulled(world, dt);
  updateThrown(world);
  updateTow(world, input, dt, damageEnemy);
  updateCarry(world, dt, damageEnemy, playerDamageFactor(world));
  updateFuses(world, dt);
  updateAxe(world, dt, damageEnemy);
  updateLock(world, input);
  updateWeaponInput(world, input);
  storeLook(world, input);
  storeStick(p, input);
  updateFlow(world);
  updateHeld(p, input);
  // The chain ends when its window closes, or when she jumps, blocks, is in Abuse or is hurt.
  if (p.chain && (world.time > p.chain.until
    || p.chain.air !== !p.grounded
    || input.pressed.jump
    || p.state === 'block'
    || p.state === 'abuse'
    || p.state === 'hurt')) {
    p.chain = null;
  }
  // A card has come into her hands: she lets go of the blow she was winding up.
  if (p.attack && p.attack.weapon !== HAND && (p.attack.charging || p.attack.phase === 'startup') && handsFull(world)) cancelAttack(p, world);
  if (p.attack && p.attack.charging) { updateCharge(world, input, dt); return; }
  if (p.attack) { updateAttack(world, dt, input); return; }
  updateHands(world);
  startFree(world, input);
}

// Charge: time runs at attack speed. Aim moves turn to the camera; a ball turns to its target. Release on let go.
function updateCharge(world, input, dt) {
  const p = world.player;
  const a = p.attack;
  const C = a.def.charge;
  const w = WEAPONS[a.weapon];
  p.buffer = null;
  a.time += dt * attackSpeed(world, a.weapon);
  a.charge = clamp((a.time - C.min) / (C.full - C.min), 0, 1);
  if (!a.ready && a.time >= C.min) { a.ready = true; emit(world, 'chargeReady', { weapon: a.weapon }); }
  if (!a.full && a.charge >= 1) { a.full = true; emit(world, 'chargeFull', { weapon: a.weapon }); } else if (a.full) {
    const over = C.bonus?.over;
    if (over && a.past < over && a.past + dt >= over) emit(world, 'chargeFull', { weapon: a.weapon, over: true });
    a.past += dt;
  }
  const look = p.look || v(0, 0, -1);
  if (a.aiming) {
    // She keeps to the enemy she tossed; if it has landed, to another one in the air near the view.
    if (C.assist) {
      const f = findEnemy(world, a.focusId);
      if (!f || f.grounded || f.hp <= 0) a.focusId = airTarget(world, p, look, C.assist)?.id ?? null;
    }
    const f = planeDir(look, p.up);
    if (f) { p.facing = f; reprojectFacing(p); }
  } else {
    turnCharge(world, a, input, dt);
  }
  if (a.slide && a.slid < C.slide && p.grounded) slideOn(p, a, dt);
  else if (!p.drifting) aimSteer(p, input, look, dt, w.chargeWalk);
  // An air charge hovers; the ball's falls slowly, and with the bow and the RPG (`falls`) she falls as always.
  if (a.air && !w.falls && !p.grounded && !p.flying && !p.drifting) {
    const floor = -(w.chargeOnly ? CHARGE.airSink : 0);
    const vy = dot(p.vel, p.up);
    if (vy < floor) p.vel = add(p.vel, scale(p.up, floor - vy));
  }
  if (!input.held[a.button]) releaseCharge(world);
}

// A draw out of a sprint: she slides on the way she ran, slower and slower. steer() (player.js) takes one step of speed off
// during an attack, so that much is put on top.
function slideOn(p, a, dt) {
  const u = a.slid / a.def.charge.slide, s = len(a.slide);
  a.slid += dt;
  if (s < 1e-6) return;
  p.vel = add(scale(a.slide, 1 - u * u + (TUNING.player.accel * dt) / s), scale(p.up, dot(p.vel, p.up)));
}

// A charging ball turns slowly to the lock or the nearest target, else to where the stick points.
function turnCharge(world, a, input, dt) {
  const p = world.player;
  let want = null;
  const t = pickTarget(world, a.def.reach);
  if (t) want = planeDir(sub(t.pos, p.pos), p.up);
  if (!want && p.stick) want = p.stick;
  if (!want) return;
  const k = Math.min(1, CHARGE.turnRate * dt);
  const f = p.facing;
  const nx = f.x + (want.x - f.x) * k, ny = f.y + (want.y - f.y) * k, nz = f.z + (want.z - f.z) * k;
  const l = Math.hypot(nx, ny, nz);
  if (l > 1e-6) p.facing = v(nx / l, ny / l, nz / l);
  reprojectFacing(p);
}

// Let go at the right moment (charge.bonus): just as it is full, or long after.
function bonusOf(a) {
  const B = a.def.charge.bonus;
  return B && a.full && (B.over ? a.past >= B.over : a.past <= B.glint) ? B : null;
}

// Let go: a ready charge plays its move at the charge's damage. Otherwise she is free, with nothing done.
function releaseCharge(world) {
  const p = world.player;
  const a = p.attack;
  const used = (p.heldUsed ||= {});
  used[a.button] = true;
  const aim = a.aiming ? aimedDir(world, p, p.look || v(0, 0, -1), a.focusId) : null;
  p.attack = null;
  setState(p, 'free');
  if (!a.ready) { emit(world, 'chargeCancel', { weapon: a.weapon }); return; }
  beginMove(world, a.key, a.weapon, { heavy: a.heavy, aim, aimed: a.aiming, aimDir: aim, charge: a.charge, bonus: bonusOf(a), depth: a.depth });
}

// The axe's first chop with heavy still held as its blow is due turns into the wind-up of the throw (def.hold).
function holdsOn(world, a, input, dt) {
  if (!input.held.heavy) a.letGo = true;
  a.heldFor = (a.heldFor || 0) + dt;
  if (a.letGo || world.motif || a.time < a.startup) return false;
  if (a.heldFor < MOVES.holdFor) a.time = a.startup - 1e-6;
  else beginCharge(world, a.def.hold, a.weapon, { heavy: true, button: 'heavy', depth: a.depth });
  return true;
}

function updateAttack(world, dt, input) {
  const p = world.player;
  const a = p.attack;
  const w = WEAPONS[a.weapon];
  const def = a.def;
  captureBuffer(world, p, a, w);
  a.time += dt;
  if (def.hold && a.phase === 'startup' && holdsOn(world, a, input, dt)) return;
  holdSlam(p, a, w);
  // This step began in start-up: lunge and behind moves run on it.
  const inStartup = a.time - dt < a.startup;
  const activeEnd = a.startup + a.active;
  if (a.time >= activeEnd && a.pendingSwap) {
    carryOn(world, a.pendingSwap);
    return;
  }
  if (a.activeEndAt === null && a.time >= activeEnd) a.activeEndAt = world.time;
  // Its last shot is gone, or it is flying at someone: her hands take over.
  const empty = a.time >= activeEnd && !ready(world, a.weapon);
  if (empty && a.time >= activeEnd + Math.min(a.recovery, MOVES.toHand)) { toHands(world); return; }
  if (!a.beatDone && hasLate(def) && a.time >= activeEnd + w.beat) {
    a.beatDone = true;
    emit(world, 'beat', { weapon: a.weapon });
  }
  // Heavy still held as a launcher lands, or jump at any time in it: she goes up with the one she launched. (Asked
  // again in the step it lands, below: hit-stop follows.)
  if (!inStartup && !a.rises) a.rises = canRise(world, a, w, input);
  if (a.rises && !empty && a.time >= activeEnd) {
    if (p.buffer && p.buffer.button === 'jump') p.buffer = null;
    beginMove(world, w.start.rise, a.weapon, { heavy: true, depth: a.depth + 1 });
    return;
  }
  // A queued press with a branch starts its move once the cancel time has passed: at once if it was clean (flow.js).
  // After a clean cut there is no wait: the queued press goes at once (feller.js).
  if (!empty && a.queued && a.queued.key && a.time >= activeEnd + (a.clean ? 0 : flowWait(a, w.cancel))) {
    const q = a.queued;
    a.queued = null;
    pressMove(world, q.key, a.weapon, { heavy: q.button === 'heavy', button: q.button, depth: a.depth + 1, timing: a.timing });
    return;
  }
  // with nothing pressed the swing plays out
  if (a.clean && a.queued && a.time >= activeEnd) { finishAttack(world); return; }
  if (a.time >= activeEnd + a.recovery) { finishAttack(world); return; }
  a.phase = a.time < a.startup ? 'startup' : a.time < activeEnd ? 'active' : 'recovery';
  haul(world, a);
  if (inStartup) {
    lunge(world, a, dt);
    moveBehind(world, a, dt);
    if (def.sling) windSling(world, a, dt);
    if (def.cling) cling(world, a, dt);
  } else if (a.phase === 'active') {
    if (def.hop && !a.hopped) hop(p, def, a);
    if (def.drive) drive(p, def.drive);
    if (def.cling) cling(world, a, dt);
    if (def.climb) climb(world, a, dt);
    fireOnActive(world, a);
    hitActive(world, a);
    if (!a.rises) a.rises = canRise(world, a, w, input);
  }
  if (a.air && !p.grounded) holdAir(p, a, dt);
}

// A launcher that put someone in the air. A new press goes on with the string instead; the ball's heavy is a charge,
// so there only jump does it.
function canRise(world, a, w, input) {
  const p = world.player;
  const asked = input.held.jump || (input.held.heavy && !a.queued && !w.chargeOnly);
  return asked && !!w.start.rise && p.grounded && a.def.opens === 'launched' && a.def.lift >= 8
    && a.victims.some((id) => { const e = findEnemy(world, id); return alive(e) && e.state === 'launched'; });
}

// The move ends. Its move stays open as a chain for MOVES.chainOpen seconds; a queued press with no branch starts now.
function finishAttack(world) {
  const p = world.player;
  const a = p.attack;
  const q = a.queued;
  p.attack = null;
  setState(p, 'free');
  p.chain = {
    weapon: a.weapon,
    key: a.key,
    depth: a.depth,
    air: !p.grounded,
    activeEnd: a.activeEndAt ?? world.time,
    until: world.time + MOVES.chainOpen,
  };
  if (!q) return;
  const w = WEAPONS[a.weapon];
  // Its branch, when a sloppy press had to wait as long as the move lasts.
  // Else the start of a new string.
  pressMove(world, q.key || startKey(world, w, q.button, q.back), a.weapon, {
    heavy: q.button === 'heavy',
    button: q.button,
    depth: q.key ? a.depth + 1 : 1,
    timing: a.timing,
  });
}

// Is the enemy inside the move's reach, height band and arc?
function inReach(p, e, def) {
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

// Hits enemies in reach. A move damages at most `targets` different enemies. The first one is the aim's target, else
// the one nearest the centre of her facing. Polearm sweeps (targets 99) take every enemy in reach.
function hitActive(world, a) {
  const p = world.player;
  const def = a.def;
  if (def.quake && !a.quaked) { a.quaked = true; quake(world, a, p, def.quake, damageEnemy); }
  if (def.hook || def.sling) { if (!a.shot) { a.shot = true; ropeHit(world, a); } return; }
  if (def.throw) {   // the flight does the hitting (throwAxe.js)
    if (!a.shot) { a.shot = true; throwAxe(world, a, def.damage * playerDamageFactor(world, a.weapon) * a.chargeMult); }
    return;
  }
  if (!(def.reach > 0)) return;   // shot-only moves fire through ranged.js
  if (a.heavy && !a.stone && world.field) { a.stone = true; strikeStatues(world, p, def.reach, def.damage * playerDamageFactor(world, a.weapon) * a.chargeMult); }
  const maxHits = def.hits || 1;
  const max = def.targets || 1;
  const span = def.grows ? { ...def, reach: def.reach * clamp((a.time - a.startup) / a.active, 0, 1) } : def;
  const cands = world.enemies.filter((e) => alive(e) && e.state !== 'abused' && ((p.carry && p.carry.id === e.id) || inReach(p, e, span)));
  // Order: the aim's target first, then by how near the centre of her facing they are.
  const f = planeDir(p.facing, p.up);
  const cosTo = (e) => {
    const rel = flat(sub(e.pos, p.pos), p.up);
    const d = len(rel);
    return f && d > 1e-6 ? dot(scale(rel, 1 / d), f) : 0;
  };
  cands.sort((x, y) => (x.id === a.target ? -2 : -cosTo(x)) - (y.id === a.target ? -2 : -cosTo(y)));
  for (const e of cands) {
    const known = a.victims.includes(e.id);
    if (!known && a.victims.length >= max) continue;
    const count = a.hitIds.filter((id) => id === e.id).length;
    if (count >= maxHits) continue;
    // Repeats are spaced over the active phase. Half a step of slack keeps the last repeat inside it.
    if (count > 0 && a.time - a.hitTimes[e.id] < a.active / maxHits - STEP_SLACK) continue;
    a.hitIds.push(e.id);
    a.hitTimes[e.id] = a.time;
    if (!known) a.victims.push(e.id);
    applyMove(world, a, e);
  }
}

// The whip's two moves that do not go by reach: the hook takes its target out of the air, the sling the one on the rope.
function ropeHit(world, a) {
  const e = a.def.sling ? sling(world, a.def) : findEnemy(world, a.target);
  if (!alive(e) || e.state === 'abused') return;
  a.victims.push(e.id);
  applyMove(world, a, e);
}

// One blow of a move on one enemy.
function applyMove(world, a, e) {
  const p = world.player, def = a.def, heavy = a.heavy, combo = a.bonus?.combo || def.combo;
  if (combo && !a.comboDone) { a.comboDone = true; emit(world, 'combo', { id: combo }); }
  // The shield rule (shield.js): a move's own value, else the weapon's. Ropes do not go round a shield, except the
  // whip's lash fetching a broken one for an Abuse (abuse.js lasso).
  const shield = def.breaksBlock ? 'break' : def.shield ?? null;
  const amount = def.damage * playerDamageFactor(world, a.weapon) * a.chargeMult;
  const high = !e.grounded;
  const shieldUp = e.shield > 0;
  const dealt = damageEnemy(world, e, {
    amount, kind: heavy ? 'heavy' : 'light', knock: def.knock, lift: def.fling ?? def.lift, from: p.lasso && p.lasso.id === e.id ? null : p.pos,
    hitstop: def.hitstop, canKill: true, shield, weapon: a.weapon, heavy, vsBig: def.vsBig, blow: a.blow
  });
  // The axe splits a shield through (shield.js) and the blow goes on to the body. A kill or a split is a clean cut
  // (feller.js).
  const split = a.weapon === 'axe' && shieldUp && !(e.shield > 0);
  if (!dealt && !split) return;
  if (!alive(e)) { if (a.weapon === 'axe') cleanCut(world, a, p, e); return; }
  // Struck in the air by her in the air, it hangs there for the next blow. A real toss (a big lift) goes its own way.
  // A weapon that `keeps` (the knives) stops it dead where it is, from the ground too, and it does nothing until it is down.
  const keeps = WEAPONS[a.weapon].keeps;
  // A bishop flies by itself and is left to it.
  if (high && (keeps ? !neverLaunched(e) : !isAnchor(e) && !p.grounded && def.lift >= 0 && def.lift < 6)) {
    e.floatUntil = world.time + (keeps ? TUNING.air.keep : TUNING.air.float * (WEAPONS[a.weapon].float ?? 1));
    e.floatPull = keeps ? 0 : TUNING.air.floatGravity;
    e.vel = keeps ? v() : add(e.vel, scale(e.up, TUNING.air.juggle - dot(e.vel, e.up)));
    if (keeps && e.state === 'flinch') e.state = 'launched';
  }
  const felled = def.wound ? wound(world, e, def.wound) : false;
  if (a.weapon === 'axe' && (felled || split)) cleanCut(world, a, p, e);
  if (felled) return;   // it is down: nothing more is done with it
  if (def.nail && world.axe) { world.axe.nailed = true; deepen(world, e); }
  if (def.fuse) {
    lightFuse(world, e, def.fuse, def.fuse.damage * playerDamageFactor(world, a.weapon), a.blow);
    spendAmmo(world, a.weapon);
  }
  if (def.carry && canCarry(e) && (!p.carry || p.carry.id === e.id)) { startCarry(world, a, e); return; }
  openEnemy(world, e, def, a.weapon);
  if (def.tow) { takeHold(world, e, def.tow); return; }
  if (isAnchor(e) && a.weapon === 'whip' && (def.grab === 'pull' || def.disarm)) { reelIn(world, e); return; }
  if (def.disarm) disarm(world, e);
  const f = planeDir(p.facing, p.up);
  if (def.gather && !isAnchor(e)) {
    const out = planeDir(sub(e.pos, p.pos), p.up) || f || v();
    e.pull = { to: add(p.pos, scale(out, GATHER)), left: PULL_TIME };
    e.vel = v();
  } else if (def.grab === 'pull' && f && !isAnchor(e)) {
    e.pull = { to: add(p.pos, scale(f, PULL_DIST)), left: PULL_TIME };
    e.vel = v();
  } else if (def.grab === 'throw' && f && !isAnchor(e)) {
    // A rook or a bishop is not thrown: it takes the blow and stays (Home Run only hurts it).
    e.vel = add(scale(f, def.knock), scale(p.up, def.lift));
    e.state = 'launched';
    e.stateTime = 0;
    e.thrownUntil = world.time + THROW_TIME;
    e.thrownHits = [];
    e.throwKnock = def.knock;
    // bowl: what each one it flies into takes (updateThrown), already multiplied by her damage factor.
    e.throwBlow = a.blow;
    e.throwBowl = def.bowl ? def.bowl * playerDamageFactor(world, a.weapon) : 0;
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

// A thrown enemy knocks down the enemies it flies into, once each. No damage. Over when it lies still or is Abused.
function updateThrown(world) {
  for (const t of world.enemies) {
    if (!t.thrownHits) continue;
    const still = t.grounded && t.state !== 'towed' && len(t.vel) < TUNING.tow.scrapeSpeed;
    if (!alive(t) || still || t.state === 'abused' || world.time > t.thrownUntil) { t.thrownHits = null; continue; }
    for (const o of world.enemies) {
      if (o === t || !alive(o) || o.state === 'abused' || t.thrownHits.includes(o.id)) continue;
      if (t.state === 'towed' && len(t.vel) < TUNING.tow.scrapeSpeed) continue;
      if (dist(o.pos, t.pos) > radiusOf(o) + radiusOf(t) + THROW_REACH) continue;
      t.thrownHits.push(o.id);
      // A bowl (Home Run) only hurts a rook or a bishop: it is not flung by it.
      const hurtOnly = (t.throwBowl || 0) > 0 && isAnchor(o);
      damageEnemy(world, o, {
        amount: t.throwBowl || 0,
        kind: 'throw',
        knock: hurtOnly ? 0 : t.throwKnock,
        lift: hurtOnly ? 0 : MOVES.knockLift,
        from: t.pos,
        hitstop: 0,
        canKill: true,
        blow: t.throwBlow,
      });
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

const GRAZE = 0.01;   // hp: the later hits of the move that broke it still land (stagger, lift), and take only this

export function killEnemy(world, e, abused) {
  e.hp = 0;
  e.state = 'dead';
  e.stateTime = 0;
  e.hasToken = false;
  world.stats.kills++;
  emit(world, 'enemyDied', { enemyId: e.id, abused, pos: clone(e.pos) });
  noteDeath(world, e);
}

// Hits an enemy. Returns the damage that reached its health (0 if a shield took the hit).
// A hit that lands on an opening from another weapon cashes its Link (x LINK.damage).
// `blow`: the move of hers it belongs to. One move breaks an enemy at most, whatever Rage and Timing make of it: it takes
// another one to knock it out. Only the ball at full charge crushes one that was not broken (blow.crush).
export function damageEnemy(world, e, opts = {}) {
  const {
    amount = 0, kind = 'light', knock = 0, lift = 0, from = null, hitstop = 0,
    canKill = true, weapon = null, heavy = false, shield = null, vsBig = null, blow = null,
  } = opts;
  if (!alive(e)) return 0;
  const p = world.player;
  // Any blow of hers that connects (one a shield took included) keeps the Rage bar up. A confused enemy's swing is not hers.
  if (kind !== 'confused') p.idleTime = 0;
  if (e.shield > 0 && kind !== 'counter' && kind !== 'abuse' && from && enemyFaces(e, from)) {
    const rule = shieldRule(weapon, heavy, shield);
    const guardHit = (what) => {
      emit(world, 'hit', {
        enemyId: e.id, amount: 0, pos: clone(e.pos), weapon, heavy, hitstop,
        shielded: true, shield: what, from: clone(from),
      });
      addHitstop(world, hitstop);
    };
    if (rule === 'split') {
      // The axe cuts the shield through for good. The same blow goes on to the body, at full damage.
      e.shield = 0;
      e.ai.shieldUp = false;
      e.ai.shieldBroken = true;
      e.ai.stash = 0;
      emit(world, 'shieldBroken', { enemyId: e.id, pos: clone(e.pos) });
      guardHit('split');
    } else if (rule === 'break') {
      e.shield = 0;
      guardHit('break');
      return 0;
    } else if (rule === 'take') {
      // Torn off: the enemy staggers and the next blow grabs it (no grab on this one).
      e.shield = 0; e.ai.shieldTaken = true;
      const dir = planeDir(sub(from, e.pos), e.up) || planeDir(scale(e.facing, -1), e.up) || v(0, 0, 1);
      emit(world, 'shieldTaken', { enemyId: e.id, pos: add(e.pos, scale(e.up, (e.height || 1.6) * 0.6)), dir });
      guardHit('take');
      return 0;
    } else {
      // A number of points worn off the shield; 0 points is a blow that does nothing.
      e.shield = Math.max(0, e.shield - rule);
      guardHit(rule > 0 ? 'wear' : 'dull');
      return 0;
    }
  }
  const link = weapon && LINKABLE.has(kind) ? linkFor(world, e, weapon) : null;
  const W = weapon ? WEAPONS[weapon] : null, big = isAnchor(e);
  let dealt = Math.max(0, amount) * (link ? LINK.damage : 1) * felledFactor(world, e) * statusFactor(e, 'taken')
    * ((W && big && LINKABLE.has(kind) && (vsBig ?? W.vsBig)) || 1);
  if (!canKill && dealt >= e.hp) dealt = Math.max(0, e.hp - 1);
  if (blow && !blow.crush && (!e.broken || e.brokenBy === blow)) {
    dealt = Math.min(dealt, Math.max(GRAZE, e.hp - e.maxHp * TUNING.abuse.spare));
  }
  e.hp -= dealt;
  // A push or a knock-out ends the hold of the knives. A blow of theirs takes a new one (applyMove).
  if (e.floatPull === 0 && (knock || lift || e.hp <= 0)) { e.floatUntil = 0; e.floatPull = undefined; }
  if (knock || lift) {
    const away = from ? planeDir(sub(e.pos, from), e.up) : planeDir(scale(e.facing, -1), e.up);
    if (knock && away) e.vel = add(e.vel, scale(away, knock));
    // An upward hit sets the rising speed, so a falling enemy is caught again and juggles hold.
    if (lift) e.vel = add(e.vel, scale(e.up, lift > 0 ? lift - dot(e.vel, e.up) : lift));
  }
  emit(world, 'hit', { enemyId: e.id, amount: dealt, pos: clone(e.pos), weapon, heavy, hitstop, kind });
  addHitstop(world, hitstop);
  // A confused enemy's swing at its neighbour is not her damage: no Link, no Anthem, no stats, no motif.
  if (dealt > 0 && kind !== 'confused') {
    if (link) cashLink(world, e, weapon, link);
    // A running fraymotif holds the Anthem: damage does not charge it until the motif ends.
    if (!world.motif) {
      const before = p.anthem;
      p.anthem = Math.min(ANTHEM_MAX, p.anthem + (ANTHEM_MAX * dealt) / TUNING.anthem.full);
      if (before < ANTHEM_MAX && p.anthem >= ANTHEM_MAX) emit(world, 'anthemFull', {});
    }
    world.stats.damage += dealt;
    // Shots and blasts come without a weapon (projectiles.js): they are credited to the held weapon.
    motifHook(world, 'damage', { enemy: e, amount: dealt, weapon: weapon || p.weapon, counter: p.counter > 0 });
  }
  if (e.hp <= 0) {
    killEnemy(world, e, false);
    return dealt;
  }
  // Rooks and bishops never launch. A rook still flinches, and its brain absorbs that.
  const launches = lift > 3 && !neverLaunched(e);
  if (e.state !== 'abused' && (e.state !== 'dazed' || launches)) {
    e.state = launches ? 'launched' : 'flinch';
    e.stateTime = 0;
  }
  // The whip breaks them sooner than the other weapons do.
  const early = W && W.breaksAt && kind !== 'abuse' && kind !== 'cut' ? W.breaksAt[big ? 'big' : 'small'] : 0;
  if (!e.broken && e.hp / e.maxHp <= Math.max(TUNING.abuse.brokenAt, early)) {
    breakEnemy(world, e);
    e.brokenBy = blow;
  }
  return dealt;
}

// An enemy breaks: it is open for an Abuse for good (e.broken, the purple outline). It reels, confused, for
// abuse.reel s, then fights on. Only the first break confuses it: a later hit just flinches it.
export function breakEnemy(world, e) {
  if (e.broken) return;
  e.broken = true;
  e.confusedUntil = Math.max(e.confusedUntil ?? 0, world.time + TUNING.abuse.reel);
  emit(world, 'enemyBroken', { enemyId: e.id });
}

// ---------- damage to her ----------

// Returns 'hit' | 'blocked' | 'parried' | 'dodged' | 'immune'. `hit`: { amount, from, sourceId, projectile }. In the
// middle of a long finisher (a `paced` move, up to the end of its blows) a small enemy costs her health, not the move.
function steady(world, p, hit) {
  const a = p.attack, e = findEnemy(world, hit.sourceId);
  return p.state === 'attack' && !!a
    && !!a.def.paced && !a.charging && a.phase !== 'recovery'
    && !!e && !isAnchor(e);
}

export function hurtPlayer(world, hit) {
  const p = world.player;
  if (p.state === 'dead') return 'immune';
  const stands = steady(world, p, hit), verdict = judgeHit(world, hit);
  if (verdict === 'parried' || verdict === 'dodged' || verdict === 'immune') return verdict;
  if (world.debug.god || p.invincible || p.invuln > 0 || p.state === 'abuse') return 'immune';
  const amount = Math.max(0, hit.amount || 0) * (p.motifTaken ?? 1);
  p.hp = Math.max(0, p.hp - amount);
  if (verdict === 'hit') {
    if (!stands) {
      cancelAttack(p, world);
      setState(p, 'hurt');
    }
    p.invuln = TUNING.player.hurtInvuln;
    emit(world, 'playerHurt', { amount, stands, by: findEnemy(world, hit.sourceId)?.type ?? null });
  }
  if (p.hp <= 0) {
    cancelAttack(p, world);
    setState(p, 'dead');
    // A motif ends where the death happens, so it cannot run on for a step.
    endMotif(world, false);
    emit(world, 'playerDied', {});
  }
  return verdict;
}
