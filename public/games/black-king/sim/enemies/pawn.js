// pawn.js: the shared pawn brain. Pawn-core types (pawn, shieldPawn, rangedPawn, leadPawn) take their numbers from
// ENEMIES[e.type] and share the fear, scatter and attack states here. A type may add a kit
// (see makePawnBrain) to override one state, add a hook, change how it strikes, or give it a move set (`moves`).
// Fear and tokens: squad.js. Melee moves: pawnMoves.js. Slots, flanks, backoff: slots.js. Quirks and acts: acts.js.
// Shared enemy rules (physics, stun, death): enemies/index.js.
import { ENEMIES } from '../../data/enemies.js';
import { TUNING } from '../../data/tuning.js';
import { PAWN_AI, PAWN_MOVE_SETS, NERVE } from '../../data/enemyAI.js';
import { ACTS } from '../../data/quirks.js';
import { livingAllies, FEAR_STATES } from '../squad.js';
import { beginWindup, moveWindup, moveStrike, recoverTime, approach } from './pawnMoves.js';
import { slotPoint, backoffStep } from './slots.js';
import { quirkOf, startAct, updateAct, idleActStep, bowFirst } from './acts.js';
import { timidCircle, TIMID_TYPES } from './nerve.js';

// Types that run on this brain. squad rally only joins these.
export const PAWN_CORE_TYPES = new Set(['pawn', 'shieldPawn', 'rangedPawn', 'leadPawn']);
// States a fright can start from. In any other state (flinch, launched, strike...) the fright waits.
const FRIGHT_FROM = new Set(['idle', 'circle', 'advance', 'windup', 'recover', 'act']);
// The fright states a flinch or launch can break off. The state is kept (ai.fearState) and resumed after it.
const FEAR_SUB = new Set(['scared', 'flee', 'cower', 'regroup']);
// States in which the attack owns the body (a shield is down here, for example).
export const ATTACK_STATES = new Set(['windup', 'strike', 'recover']);
// States in which a pawn holds its slot.
const SLOT_STATES = new Set(['advance', 'windup', 'strike', 'recover']);

const KITS = {};
const NO_KIT = {};

// A kit may set: init(world, e); pre(world, e, dt) -> true to end the step; post(world, e, dt) after the state;
// states{ name: fn(world, e, dt, allies) }; enter(world, e, state); strikeEnter(world, e) (replaces the melee hit);
// noScatter (never scatter from her); moves (the move set, PAWN_MOVE_SETS); strikeTime(e) for kits without moves.
export function makePawnBrain(type, kit = NO_KIT) {
  KITS[type] = kit;
  return {
    init(world, e) { initPawn(world, e); kit.init?.(world, e); },
    update(world, e, dt) { pawnUpdate(world, e, dt, kit); }
  };
}

export const pawnBrain = makePawnBrain('pawn', { moves: PAWN_MOVE_SETS.pawn });

function initPawn(world, e) {
  const D = ENEMIES[e.type], r = world.rng, ai = e.ai, q = quirkOf(e);
  ai.trait = r.range(PAWN_AI.trait[0], PAWN_AI.trait[1]) * q.speed;
  ai.circleR = r.range(D.circleRadius[0], D.circleRadius[1]);
  ai.orbit = r.next() < 0.5 ? -1 : 1;
  ai.angle = r.range(0, Math.PI * 2);
  ai.fleeTime = 0; ai.landTimer = 0; ai.airborne = false;
  ai.scatterTo = null; ai.scatterWait = 0; ai.regroupT = 0; ai.regroupTime = 0;
  ai.frightAt = null; ai.abuseNoted = false;
  ai.fearState = null; ai.cowerT = 0; ai.cowerTime = 0;
  ai.keep = r.range(NERVE.keep[0], NERVE.keep[1]);            // how far a timid pawn keeps from her
  ai.patience = r.range(NERVE.patience[0], NERVE.patience[1]); // how long it waits before it attacks anyway
  ai.waitT = 0; ai.pauseT = 0; ai.nextStop = r.range(NERVE.stopEvery[0], NERVE.stopEvery[1]);
  ai.slot = null; ai.flank = false; ai.backoff = 0; ai.rush = false;
  ai.move = null; ai.step = 0; ai.hitDone = false; ai.hitLanded = false; ai.moveHist = [];
  ai.bowed = false; ai.actT = r.range(ACTS.first[0], ACTS.first[1]);
  e.cooldown = r.range(D.cooldown[0], D.cooldown[1]) * q.cooldown;
}

function pawnUpdate(world, e, dt, kit) {
  const sq = world.squad;
  const unreach = !!(sq && sq.unreachable) && !kit.noScatter;
  const allies = livingAllies(world, e);
  if (e.antagonized && FEAR_STATES.has(e.state)) enter(world, e, 'circle');
  // A flinch or launch broke off the fright: once it is up again, the fright goes on where it was.
  if (e.state === 'idle' && e.ai.fearState) enter(world, e, e.ai.fearState === 'scared' ? 'flee' : e.ai.fearState, true);
  if (FEAR_SUB.has(e.state)) e.ai.fearState = e.state;
  if (fright(world, e)) return;
  if (unreach && (e.state === 'circle' || e.state === 'advance' || e.state === 'idle')) {
    chooseScatter(world, e);
    enter(world, e, 'regroup');
    return;
  }
  if ((e.state === 'circle' || e.state === 'advance' || e.state === 'idle') && backoffStep(world, e, dt)) return;
  if (kit.pre && kit.pre(world, e, dt) === true) return;
  dispatch(world, e, dt, kit, allies);
  if (kit.post) kit.post(world, e, dt);
}

// A leader died near this pawn (squad.js noteDeath). It is scared once it is free to be: in a state it can leave.
// The fright is dropped when it is too old, or when the pawn is antagonized.
function fright(world, e) {
  const ai = e.ai;
  if (ai.frightAt == null) return false;
  if (e.antagonized || world.time - ai.frightAt > PAWN_AI.frightDrop) { ai.frightAt = null; return false; }
  if (world.time < ai.frightAt || !FRIGHT_FROM.has(e.state)) return false;
  ai.frightAt = null;
  enter(world, e, 'scared');
  return true;
}

// Runs the state: the kit's own handler if it has one, else the shared state machine.
function dispatch(world, e, dt, kit, allies) {
  const own = kit.states && kit.states[e.state];
  if (own) { own(world, e, dt, allies); return; }
  const D = ENEMIES[e.type];
  switch (e.state) {
    case 'idle': enter(world, e, 'circle'); break;
    case 'circle': circle(world, e, dt); break;
    case 'advance': advance(world, e, dt, kit); break;
    case 'windup':
      if (kit.moves) { moveWindup(world, e, dt); break; }
      faceTarget(world, e); halt(e, dt);
      if (e.stateTime >= D.windup) enter(world, e, 'strike');
      break;
    case 'strike':
      if (kit.moves) { moveStrike(world, e, dt); break; }
      halt(e, dt);
      if (e.stateTime >= strikeTime(kit, e)) enter(world, e, 'recover');
      break;
    case 'recover':
      halt(e, dt);
      if (e.stateTime >= (kit.moves ? recoverTime(e) : D.recover)) finishAttack(world, e);
      break;
    case 'scared':
      halt(e, dt);
      if (e.stateTime >= PAWN_AI.scaredTime) enter(world, e, 'flee');
      break;
    case 'flee': flee(world, e, dt, allies); break;
    case 'cower':
      halt(e, dt);
      faceTarget(world, e);
      e.ai.cowerT += dt;
      if (e.ai.cowerT >= e.ai.cowerTime) enter(world, e, 'regroup');
      break;
    case 'regroup': regroup(world, e, dt, allies); break;
    case 'rally':
      halt(e, dt);
      if (e.stateTime >= PAWN_AI.rallyTime) enter(world, e, 'circle');
      break;
    case 'act': updateAct(world, e, dt); break;
    default: break;
  }
}

function strikeTime(kit, e) {
  return kit.strikeTime ? kit.strikeTime(e) : ENEMIES[e.type].strike;
}

// Changes state and does the entry effects. Emits the events the render and audio listen for. `resume`: a fright
// picked up again after a flinch, so its timers keep what they had.
export function enter(world, e, state, resume = false) {
  e.state = state;
  const kit = KITS[e.type] || NO_KIT;
  if (!SLOT_STATES.has(state)) { e.ai.slot = null; e.ai.flank = false; }
  if (state !== 'circle') e.ai.waitT = 0;
  if (state === 'circle' || state === 'rally') e.ai.fearState = null;
  if (state === 'windup') {
    e.ai.hitLanded = false;
    if (kit.moves) {
      const m = beginWindup(world, e, kit.moves);
      world.events.push({ type: 'windup', time: world.time, enemyId: e.id, duration: m.windup, attack: e.ai.move });
    } else {
      faceTarget(world, e);
      world.events.push({ type: 'windup', time: world.time, enemyId: e.id, duration: ENEMIES[e.type].windup, attack: 'burst' });
    }
  } else if (state === 'strike') {
    world.events.push({ type: 'enemySwing', time: world.time, enemyId: e.id, attack: e.ai.move || 'burst' });
    if (kit.strikeEnter) kit.strikeEnter(world, e);
  } else if (state === 'scared') {
    world.events.push({ type: 'scared', time: world.time, enemyId: e.id });
    if (e.grounded) e.vel.y = PAWN_AI.hopSpeed;
  } else if (state === 'flee') {
    if (!resume) e.ai.fleeTime = 0;
  } else if (state === 'cower') {
    // Stored on entry: a lead pawn alive halves the wait.
    if (!resume) {
      const leader = world.enemies.some((o) => o.type === 'leadPawn' && o.state !== 'dead');
      e.ai.cowerT = 0;
      e.ai.cowerTime = world.rng.range(PAWN_AI.regroupTime[0], PAWN_AI.regroupTime[1]) * (leader ? PAWN_AI.leaderRegroupFactor : 1);
    }
  } else if (state === 'regroup') {
    if (!resume) { e.ai.regroupT = 0; e.ai.regroupTime = PAWN_AI.regroupWalk; }
  }
  if (kit.enter) kit.enter(world, e, state);
}

// Walking speed for this enemy's type, scaled by `factor`. Antagonized pawns are faster.
export function speedFor(e, factor = 1) {
  return ENEMIES[e.type].speed * e.ai.trait * (e.antagonized ? TUNING.antagonize.speed : 1) * factor;
}

function speedOf(e) {
  return speedFor(e, 1);
}

// Advance speed: the type's advanceFactor, or its chargeFactor when enraged.
function advanceSpeed(e) {
  const D = ENEMIES[e.type];
  const f = e.antagonized && D.chargeFactor ? D.chargeFactor : (D.advanceFactor ?? 1);
  return speedOf(e) * f;
}

function reachOf(world, e) {
  return ENEMIES[e.type].range + TUNING.player.radius + e.radius;
}

function circle(world, e, dt) {
  if (e.hasToken) {
    if (!bowFirst(world, e)) enter(world, e, 'advance');
    return;
  }
  if (TIMID_TYPES.has(e.type) && !e.antagonized) { timidCircle(world, e, dt); return; }
  return ringCircle(world, e, dt);
}

// The old circle: orbits her at its own radius and attacks when its cooldown is up. Antagonized pawns still use it.
export function ringCircle(world, e, dt) {
  const p = world.player.pos, ai = e.ai;
  e.cooldown -= dt;
  e.wantsToken = e.cooldown <= 0;
  if (idleActStep(world, e, dt)) return;
  ai.angle += ai.orbit * PAWN_AI.orbitSpeed * dt;
  const far = planar(e.pos, p) > PAWN_AI.runDistance;
  const f = far ? PAWN_AI.runFactor : PAWN_AI.circleSpeedFactor;
  steer(e, p.x + Math.cos(ai.angle) * ai.circleR, p.z + Math.sin(ai.angle) * ai.circleR, speedOf(e) * f, dt);
}

// Walks to its slot around her (slots.js). Starts the attack once it is within reach.
function advance(world, e, dt, kit) {
  if (!e.hasToken) { enter(world, e, 'circle'); return; }
  e.wantsToken = false;
  const p = world.player.pos;
  if (planar(e.pos, p) <= reachOf(world, e)) { enter(world, e, 'windup'); return; }
  if (!kit.moves) { steer(e, p.x, p.z, advanceSpeed(e), dt); return; }
  const s = slotPoint(world, e);
  steer(e, s.x, s.z, advanceSpeed(e), dt);
}

function flee(world, e, dt, allies) {
  const ai = e.ai, p = world.player.pos, D = ENEMIES[e.type];
  const wallAt = TUNING.arena.half - 3;   // past this the wall stops a flight
  ai.fleeTime += dt;
  let ax = e.pos.x - p.x, az = e.pos.z - p.z;
  unit(ax, az, (x, z) => { ax = x; az = z; });
  if (allies.length) {
    let cx = 0, cz = 0;
    for (const o of allies) { cx += o.pos.x; cz += o.pos.z; }
    cx = cx / allies.length - e.pos.x; cz = cz / allies.length - e.pos.z;
    unit(cx, cz, (x, z) => { ax += x * PAWN_AI.allyPull; az += z * PAWN_AI.allyPull; });
    unit(ax, az, (x, z) => { ax = x; az = z; });
  }
  // Aim a step away, then clamp the aim point into the arena so a flight never leaves it.
  const lim = TUNING.arena.half - 2;
  const tx = clampTo(e.pos.x + ax * PAWN_AI.fleeLead, lim);
  const tz = clampTo(e.pos.z + az * PAWN_AI.fleeLead, lim);
  steer(e, tx, tz, D.fleeSpeed * ai.trait, dt);
  // It runs at least fleeTime, and until it is fleeFar away (or the wall stops it, or fleeMax runs out).
  const far = planar(e.pos, p) >= PAWN_AI.fleeFar;
  const wall = Math.max(Math.abs(e.pos.x), Math.abs(e.pos.z)) > wallAt;
  if (ai.fleeTime >= PAWN_AI.fleeTime && (far || wall || ai.fleeTime >= PAWN_AI.fleeMax)) enter(world, e, 'cower');
}

// Scatters when she is out of reach. Then gathers with the squad, and rallies when the timer runs out or
// enough pawns regroup within reach of each other.
function regroup(world, e, dt, allies) {
  const ai = e.ai, D = ENEMIES[e.type];
  if (ai.scatterTo) {
    const s = ai.scatterTo;
    if (planar(e.pos, s) < PAWN_AI.scatterArrive) {
      ai.scatterTo = null;
      ai.scatterWait = PAWN_AI.scatterWait;
      halt(e, dt);
    } else {
      steer(e, s.x, s.z, D.fleeSpeed * ai.trait, dt);
    }
    return;
  }
  if (ai.scatterWait > 0) { ai.scatterWait -= dt; halt(e, dt); return; }
  if (world.squad && world.squad.unreachable && !KITS[e.type]?.noScatter) { chooseScatter(world, e); return; }
  ai.regroupT += dt;
  let cx = e.pos.x, cz = e.pos.z;
  for (const o of allies) { cx += o.pos.x; cz += o.pos.z; }
  const n = allies.length + 1;
  cx /= n; cz /= n;
  if (Math.hypot(cx - e.pos.x, cz - e.pos.z) > PAWN_AI.regroupStop) steer(e, cx, cz, speedOf(e), dt);   // back at a walk
  else halt(e, dt);
  if (ai.regroupT >= ai.regroupTime || regroupingNear(e, allies) >= PAWN_AI.groupSize) rallyGroup(world, e);
}

// The pawn itself plus the allies regrouping within groupReach of it.
function regroupingNear(e, allies) {
  const r2 = PAWN_AI.groupReach ** 2;
  let n = 1;
  for (const o of allies) {
    if (o.state !== 'regroup') continue;
    if ((o.pos.x - e.pos.x) ** 2 + (o.pos.z - e.pos.z) ** 2 <= r2) n++;
  }
  return n;
}

// The leader shouts once. Every regrouping pawn-core enemy joins in and attacks, within the token limits.
function rallyGroup(world, leader) {
  world.events.push({ type: 'rally', time: world.time, enemyId: leader.id });
  for (const o of world.enemies) {
    if (!PAWN_CORE_TYPES.has(o.type) || o.state !== 'regroup') continue;
    o.ai.scatterTo = null;
    o.cooldown = 0;
    enter(world, o, 'rally');
  }
}

// The attack is over. The pawn may gloat (it hit her) or trip (a swing that hit nothing), else it goes back to circling.
function finishAttack(world, e) {
  const D = ENEMIES[e.type];
  e.hasToken = false;
  const r = world.rng;
  e.cooldown = r.range(D.cooldown[0], D.cooldown[1]) * quirkOf(e).cooldown * (e.antagonized ? TUNING.antagonize.cooldownFactor : 1);
  if (!afterAttack(world, e)) enter(world, e, 'circle');
}

// Gloat or trip after an attack. True when it started an act.
function afterAttack(world, e) {
  const q = quirkOf(e), r = world.rng;
  if (e.ai.hitLanded) {
    return r.next() < q.gloat && startAct(world, e, 'gloat', ACTS.gloat[0], ACTS.gloat[1]);
  }
  if (!KITS[e.type]?.moves) return false;
  return r.next() < q.trip && startAct(world, e, 'trip', ACTS.trip[0], ACTS.trip[1], 'none');
}

// A scatter point far from her, on the floor, inside the arena.
function chooseScatter(world, e) {
  const p = world.player.pos, r = world.rng;
  const lim = TUNING.arena.half - 3;
  const a = r.range(0, Math.PI * 2), d = r.range(PAWN_AI.scatterMin, PAWN_AI.scatterMax);
  e.ai.scatterTo = { x: clampTo(p.x + Math.cos(a) * d, lim), y: 0, z: clampTo(p.z + Math.sin(a) * d, lim) };
}

// Moves toward (tx, tz) on the floor plane, accelerating with a limit. Turns the facing to the way it moves.
export function steer(e, tx, tz, speed, dt) {
  approach(e, tx, tz, speed, dt);
  const sp = Math.hypot(e.vel.x, e.vel.z);
  if (sp > 0.2) { e.facing.x = e.vel.x / sp; e.facing.z = e.vel.z / sp; }
}

export function halt(e, dt) { approach(e, e.pos.x, e.pos.z, 0, dt); }

export function faceTarget(world, e) {
  const p = world.player.pos;
  unit(p.x - e.pos.x, p.z - e.pos.z, (x, z) => { e.facing.x = x; e.facing.y = 0; e.facing.z = z; });
}

export function planar(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }

// Calls set(x, z) with the unit vector of (x, z), or with (1, 0) when it has no length.
export function unit(x, z, set) {
  const l = Math.hypot(x, z);
  if (l > 1e-9) set(x / l, z / l); else set(1, 0);
}

// Clamps x to [-lim, lim].
export function clampTo(x, lim) { return Math.max(-lim, Math.min(lim, x)); }
