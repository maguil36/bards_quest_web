// drift.js: zero gravity. A double tap of jump with the second press held switches gravity off for as long as it is
// held. She keeps the speed and direction she already had: no lift and no steering. Only something that pushes her
// (the whip, a recoil, a hit) changes it. The same double tap while drifting, or just after, stops her dead.
import { TUNING } from '../data/tuning.js';
import { v, dot, len, scale } from './vec.js';
import { reprojectFacing, setUpSpeed } from './gravity.js';

const STATES = new Set(['free', 'block', 'attack', 'hurt']);
const canDrift = (p) => !p.grounded && !p.flying && !p.canFly && STATES.has(p.state);

export function endDrift(world, p) {
  if (!p.drifting) return;
  p.drifting = false;
  p.driftEnd = world.time;
  world.events.push({ type: 'drift', time: world.time, on: false, stop: false });
}

function startDrift(world, p, steering) {
  const T = TUNING.drift;
  const stop = world.time - (p.driftEnd ?? -Infinity) <= T.stopWithin;
  // Off a wall or ceiling the kick counts in full, and she turns upright: letting go drops her to the floor.
  if (p.up.y < 0.99) {
    const away = dot(p.vel, p.up);
    if (away > 0 && away < T.kick) setUpSpeed(p, T.kick);
    p.up = v(0, 1, 0);
    reprojectFacing(p);
  }
  if (stop) p.vel = v();
  else {
    // The speed she had at the first tap counts: between the taps gravity pulls, and with the stick let go she brakes.
    const t = p.tapVel;
    if (t && !steering && Math.hypot(t.x, t.z) > Math.hypot(p.vel.x, p.vel.z)) { p.vel.x = t.x; p.vel.z = t.z; }
    // A jump's own lift is not momentum, and a fall that has only just begun drifts level.
    if (t) p.vel.y = t.y > -T.level ? 0 : t.y;
  }
  p.drifting = true;
  world.events.push({ type: 'drift', time: world.time, on: true, stop });
}

export function updateDrift(world, input) {
  const p = world.player, T = TUNING.drift;
  const held = !!input.held.jump;
  // A press made during hit-stop arrives as a hold without its press.
  if (input.pressed.jump || (held && !p.jumpWas)) {
    const twice = world.time - (p.jumpTap ?? -Infinity) <= T.tap;
    p.jumpTap = twice ? -Infinity : world.time;
    if (!twice) p.tapVel = p.up.y > 0.99 ? { ...p.vel } : null;
    else if (!p.drifting && canDrift(p)) startDrift(world, p, Math.hypot(input.move.x, input.move.y) > 0.1);
  }
  p.jumpWas = held;
  if (p.drifting && (!held || !canDrift(p))) endDrift(world, p);
  if (!p.drifting) return;
  const s = len(p.vel);
  if (s > T.maxSpeed) p.vel = scale(p.vel, T.maxSpeed / s);
}

// Is she moving into the surface with this inward normal? Drifting along a wall, or away from it, does not catch her.
export const driftsInto = (p, n) => dot(p.vel, n) < -TUNING.drift.catchSpeed;
