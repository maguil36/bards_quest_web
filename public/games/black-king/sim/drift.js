// drift.js: zero gravity. A double tap of jump with the second press held switches gravity off for as long as it is
// held. She keeps the speed and direction she already had, a jump's own included: straight up from a standing jump,
// forward and up from a running one. Nothing is added and she cannot steer. Only something that pushes her (the whip,
// a recoil, a hit) changes it. The same double tap while drifting, or just after, stops her dead.
import { TUNING } from '../data/tuning.js';
import { v, add, dot, len, scale } from './vec.js';
import { emit } from './common.js';
import { setUp, setUpSpeed } from './gravity.js';
import { sprintSpeed } from './ninja.js';

const STATES = new Set(['free', 'block', 'attack', 'hurt']);
const canDrift = (p) => !p.grounded && !p.flying && !p.canFly && STATES.has(p.state);

export function endDrift(world, p) {
  if (!p.drifting) return;
  p.drifting = false;
  p.driftEnd = world.time;
  emit(world, 'drift', { on: false, stop: false });
}

function startDrift(world, p) {
  const T = TUNING.drift;
  const stop = world.time - (p.driftEnd ?? -Infinity) <= T.stopWithin;
  // Off a wall or ceiling the kick counts in full, and she turns upright: letting go drops her to the floor.
  if (p.up.y < 0.99) {
    const away = dot(p.vel, p.up);
    if (away > 0 && away < T.kick) setUpSpeed(p, T.kick);
    setUp(p, v(0, 1, 0));
  }
  if (stop) p.vel = v();
  else {
    // The first tap's speed counts, not what gravity and the stick made of it since. If that tap was the jump, the
    // jump is her momentum. A fall that has only just begun drifts level.
    const t = p.tapVel;
    if (t) p.vel = v(t.x, t.jump ? TUNING.player.jumpSpeed : t.y > -T.level && t.y < 0 ? 0 : t.y, t.z);
  }
  p.drifting = true;
  emit(world, 'drift', { on: true, stop });
}

export function updateDrift(world, input) {
  const p = world.player, T = TUNING.drift;
  const held = !!input.held.jump;
  // A press made during hit-stop arrives as a hold without its press.
  if (input.pressed.jump || (held && !p.jumpWas)) {
    const twice = world.time - (p.jumpTap ?? -Infinity) <= T.tap;
    p.jumpTap = twice ? -Infinity : world.time;
    if (!twice) p.tapVel = p.up.y > 0.99 ? { ...p.vel, jump: p.grounded } : null;
    else if (!p.drifting && canDrift(p)) startDrift(world, p);
  }
  p.jumpWas = held;
  if (p.drifting && (!held || !canDrift(p))) endDrift(world, p);
  if (!p.drifting) return;
  const s = len(p.vel);
  if (s > T.maxSpeed) p.vel = scale(p.vel, T.maxSpeed / s);
}

// A rocket fired in zero gravity throws her along `back` at a sprinter's speed, whatever she was doing in that
// direction. The next one adds to it, up to maxSpeed. It costs no Rage: this is no sprint.
export function driftRecoil(p, back) {
  const now = dot(p.vel, back), push = sprintSpeed() * TUNING.drift.rocket;
  p.vel = add(p.vel, scale(back, Math.max(now, 0) + push - now));
}

// Is she moving into the surface with this inward normal? Drifting along a wall, or away from it, does not catch her.
export const driftsInto = (p, n) => dot(p.vel, n) < -TUNING.drift.catchSpeed;
