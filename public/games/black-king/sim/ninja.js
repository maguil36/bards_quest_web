// ninja.js: Ninja run (spec section 2). Held ninja input runs faster; shots from the front are deflected. Starts on
// the ground with movement and needs Rage. An attack, a dodge or Avenge in the air ends it, and running out of Rage
// ends it too. Either way it stays off until the button is let go and pressed again. It costs a little Rage.
import { TUNING } from '../data/tuning.js';
import { len } from './vec.js';
import { emit } from './common.js';


// Decides p.ninja for this step. `moving` is true when the stick or keys are pushed.
export function updateNinja(world, input, moving, dt) {
  const p = world.player;
  const want = !!(input.held.ninja || input.pressed.ninja);
  if (!want) p.ninjaLatch = false;
  if (input.pressed.light || input.pressed.heavy || (input.held.avenge && !p.grounded) || p.state === 'dodge') p.ninjaLatch = true;
  if (p.ninja && p.rage <= 0) p.ninjaLatch = true;
  const can = want && !p.ninjaLatch && p.rage > 0 && p.state === 'free' && !p.flying && !p.attack;
  // Starts only on a surface or ground with movement. In the air it carries on if it started on the ground.
  const on = can && (p.ninja || (p.grounded && moving));
  if (on !== !!p.ninja) {
    p.ninja = on;
    emit(world, 'ninja', { on });
  }
  if (on && moving && !p.rageMode) p.rage = Math.max(0, p.rage - TUNING.ninja.rage * dt);
}

// Her sprinting speed, m/s. A rocket's recoil in zero gravity throws her this fast too (drift.js).
export const sprintSpeed = () => TUNING.player.runSpeed * TUNING.ninja.speed;
// Does she go at a sprinter's speed, on her feet or thrown through zero gravity? The picture shows both the same way.
export const rushes = (p) => !!p.ninja || (!!p.drifting && len(p.vel) > 0.9 * sprintSpeed());

// Run speed multiplier, acceleration multiplier and turn rate, read by player.js each step.
export function ninjaSpeed(p) { return p.ninja ? TUNING.ninja.speed : 1; }
export function ninjaAccel(p) { return p.ninja ? TUNING.ninja.accel : 1; }
export function ninjaTurnRate(p) { return p.ninja ? TUNING.ninja.turnRate : TUNING.player.turnRate; }
