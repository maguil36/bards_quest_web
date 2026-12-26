// player.js: Alexis's movement, jumps, flight, fall damage and respawn. Gravity and collision are in gravity.js.
import * as combat from './combat.js';
import { TUNING } from '../data/tuning.js';
import { v, dot, flat, norm } from './vec.js';
import { statusFactor } from './statusEffects.js';
import { integrate, pressGravity, reprojectFacing, setPerpendicular, setUpSpeed } from './gravity.js';

const AXES = ['x', 'y', 'z'];
const WALK_IN_BLOCK = 0.35;
// How far outside the arena box an attached actor may drift before it counts as fallen off.
const OFF_MARGIN = 2;
const RESPAWN_DAMAGE = 10;

function emit(world, type, data) { world.events.push({ type, time: world.time, ...data }); }

export function setState(p, state) { p.state = state; p.stateTime = 0; }

// The unit part of a projected onto the plane of up, or null when a is (nearly) parallel to up.
function planeUnit(a, up) {
  const f = flat(a, up);
  const l2 = dot(f, f);
  return l2 < 1e-6 ? null : v(f.x / Math.sqrt(l2), f.y / Math.sqrt(l2), f.z / Math.sqrt(l2));
}

// The plane basis for her look: forward is the look projected onto the plane of up, right = forward x up.
export function moveBasis(p, look) {
  let forward = planeUnit(look || v(0, 0, -1), p.up);
  if (!forward) forward = planeUnit(p.facing, p.up) || setPerpendicular(v(), p.up);
  const right = norm(v(forward.y * p.up.z - forward.z * p.up.y, forward.z * p.up.x - forward.x * p.up.z, forward.x * p.up.y - forward.y * p.up.x));
  return { forward, right };
}

// Moves the velocity in the plane toward target by at most rate * dt. The component along up is untouched.
function approach(vel, target, rate, dt, up, flying) {
  const cur = flying ? vel : flat(vel, up);
  const dx = target.x - cur.x, dy = target.y - cur.y, dz = target.z - cur.z;
  const l = Math.hypot(dx, dy, dz), maxStep = rate * dt;
  const k = l > maxStep ? maxStep / l : 1;
  vel.x += dx * k; vel.y += dy * k; vel.z += dz * k;
}

// Damage to Alexis. Uses combat.hurtPlayer when it exists; otherwise subtracts hp here.
function damagePlayer(world, amount, from) {
  const p = world.player;
  if (p.state === 'dead') return;
  if (typeof combat.hurtPlayer === 'function') { combat.hurtPlayer(world, { amount, from, sourceId: null, projectile: null }); return; }
  if (p.invincible || world.debug.god) return;
  p.hp = Math.max(0, p.hp - amount);
  emit(world, 'playerHurt', { amount });
  if (p.hp <= 0) { setState(p, 'dead'); emit(world, 'playerDied', {}); }
}

function canJump(p) {
  if (p.state === 'free' || p.state === 'block') return true;
  return p.state === 'attack' && !!p.attack && p.attack.phase === 'recovery';
}

function doJump(world) {
  const p = world.player;
  if (p.state === 'attack') {
    if (typeof combat.cancelAttack === 'function') combat.cancelAttack(p);
    if (p.state === 'attack') setState(p, 'free');
    p.attack = null;
  }
  const air = !p.grounded;
  setUpSpeed(p, TUNING.player.jumpSpeed);
  p.grounded = false;
  p.buffer = null;
  emit(world, 'jump', { air });
}

// The respawn after an edge fall or a pit: back to the last safe ground, upright, 10 damage.
function fallOff(world) {
  const p = world.player;
  p.pos.x = p.safePos.x; p.pos.y = p.safePos.y; p.pos.z = p.safePos.z;
  p.up = v(0, 1, 0);
  p.vel = v();
  p.grounded = true;
  p.attack = null;
  if (p.state === 'attack' || p.state === 'dodge' || p.state === 'hurt') setState(p, 'free');
  reprojectFacing(p);
  damagePlayer(world, RESPAWN_DAMAGE, null);
}

function outOfArena(p) {
  const h = TUNING.arena.half, top = TUNING.arena.wallHeight;
  return p.pos.y < TUNING.arena.killY || p.pos.y > top + OFF_MARGIN ||
    Math.abs(p.pos.x) > h + OFF_MARGIN || Math.abs(p.pos.z) > h + OFF_MARGIN;
}

function updateTimers(p, dt) {
  p.stateTime += dt;
  p.invuln = Math.max(0, p.invuln - dt);
  p.softLand = Math.max(0, p.softLand - dt);
  p.counter = Math.max(0, p.counter - dt);
}

// Steering on the ground and in the air: a plane velocity target by state.
function steer(world, p, dir, mag, dt) {
  const T = TUNING.player;
  let mult;
  if (p.state === 'free') mult = 1;
  else if (p.state === 'block') mult = WALK_IN_BLOCK;
  else if (p.state === 'attack' || p.state === 'abuse') mult = 0;   // friction
  else return;                                                      // hurt and dodge keep their own velocity
  const run = T.runSpeed * mult * mag * statusFactor(p, 'speed');
  const target = v(dir.x * run, dir.y * run, dir.z * run);
  approach(p.vel, target, p.grounded ? T.accel : T.airAccel, dt, p.up, false);
}

// Turns the facing toward the movement at turnRate, always in the plane of up.
function turnFacing(p, dir, dt) {
  const k = Math.min(1, TUNING.player.turnRate * dt);
  const t = norm(dir);
  const f = p.facing;
  // Exactly opposite directions cancel out in the blend below, so nudge the facing sideways first.
  if (dot(f, t) < -0.99) {
    const side = v(f.y * p.up.z - f.z * p.up.y, f.z * p.up.x - f.x * p.up.z, f.x * p.up.y - f.y * p.up.x);
    f.x += side.x * 0.3; f.y += side.y * 0.3; f.z += side.z * 0.3;
  }
  const nx = f.x + (t.x - f.x) * k, ny = f.y + (t.y - f.y) * k, nz = f.z + (t.z - f.z) * k;
  const l = Math.hypot(nx, ny, nz);
  if (l > 1e-6) { f.x = nx / l; f.y = ny / l; f.z = nz / l; } else { f.x = t.x; f.y = t.y; f.z = t.z; }
  reprojectFacing(p);
}

// Flight is only for Discordant Crescendo (p.canFly, set by its module). Jump held rises, Gravity held descends,
// nothing held hovers. Movement follows the camera. Upright only: she cannot fly on a wall or ceiling.
export function canStartFlight(p) {
  if (!p.canFly || p.flying || p.grounded || p.up.y < 0.99) return false;
  return p.state === 'free' || p.state === 'attack' || p.state === 'block';
}

export function startFlight(p) {
  p.flying = true;
  p.softLand = 0;
  p.safeFall = false;
  p.buffer = null;
}

// Ends flight without a landing. The fall after it is safe until the next landing (p.safeFall).
export function endFlight(p, { safeFall = false } = {}) {
  if (!p.flying) return;
  p.flying = false;
  if (safeFall && !p.grounded) p.safeFall = true;
}

function flyStep(p, input, dir, mag, dt) {
  const T = TUNING.player;
  const vert = (input.held.jump ? 1 : 0) - (input.held.gravity ? 1 : 0);
  const fly = T.flySpeed * statusFactor(p, 'speed');
  // An attack hovers: no sideways movement, but the buttons still lift and lower her. Abuse holds her still.
  const abusing = p.state === 'abuse';
  const sideways = abusing || p.state === 'attack' ? 0 : mag;
  const up = abusing ? 0 : vert;
  const target = v(dir.x * fly * sideways, up * fly, dir.z * fly * sideways);
  approach(p.vel, target, T.airAccel, dt, p.up, true);
}

export function updatePlayer(world, input, dt) {
  const p = world.player;
  updateTimers(p, dt);
  if (p.state === 'dead') {
    // A dead body that was in the air falls to the floor (no damage, since she is dead).
    if (!p.grounded && !p.flying) integrate(world, p, dt);
    return;
  }
  if (p.state === 'hurt' && p.stateTime >= TUNING.player.hurtTime) setState(p, 'free');

  if (input.pressed.gravity && !p.flying) pressGravity(world);

  const { forward, right } = moveBasis(p, input.look);
  let mx = input.move.x, my = input.move.y;
  const m = Math.hypot(mx, my);
  if (m > 1) { mx /= m; my /= m; }
  const mag = Math.min(1, m);
  const dir = v(right.x * mx + forward.x * my, right.y * mx + forward.y * my, right.z * mx + forward.z * my);

  // A jump press in the air starts flight during Discordant Crescendo; otherwise a jump press jumps.
  if (p.buffer && p.buffer.button === 'jump') {
    if (p.flying) p.buffer = null;
    else if (canStartFlight(p)) startFlight(p);
    else if (canJump(p)) doJump(world);
  }

  if (p.flying) flyStep(p, input, dir, mag, dt);
  else steer(world, p, dir, mag, dt);

  if ((p.state === 'free' || p.state === 'block') && mag > 0.1) turnFacing(p, dir, dt);
  reprojectFacing(p);

  if (outOfArena(p)) { fallOff(world); return; }

  const landSpeed = integrate(world, p, dt);
  // Touching the floor ends flight.
  if (p.flying && p.grounded) endFlight(p);
  if (landSpeed > 0) {
    const soft = p.softLand > 0 || !!p.safeFall;
    emit(world, 'land', { speed: landSpeed, soft });
    const over = landSpeed - TUNING.player.fallDamageSpeed;
    if (!soft && over > 0) damagePlayer(world, over * TUNING.player.fallDamagePerSpeed, null);
    p.softLand = 0;
  }
  // The next landing of any kind ends the no-damage fall.
  if (p.grounded) p.safeFall = false;

  if (p.grounded && p.up.y > 0.99 && Math.abs(p.pos.x) <= TUNING.arena.half - 1.5 && Math.abs(p.pos.z) <= TUNING.arena.half - 1.5) {
    for (const k of AXES) p.safePos[k] = p.pos[k];
  }
}
