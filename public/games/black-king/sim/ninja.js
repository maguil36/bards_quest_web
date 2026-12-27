// ninja.js: Ninja run (spec section 2). Held ninja input runs faster; shots from the front are deflected.
// Starts on the ground with movement. An attack or Avenge ends it, and it stays off until the button is let go.
// It costs a little Rage. With none left she can still run.
import { TUNING } from '../data/tuning.js';

function emit(world, type, data) { world.events.push({ type, time: world.time, ...data }); }

// Decides p.ninja for this step. `moving` is true when the stick or keys are pushed.
export function updateNinja(world, input, moving, dt) {
  const p = world.player;
  const want = !!(input.held.ninja || input.pressed.ninja);
  if (!want) p.ninjaLatch = false;
  // An attack or Avenge ends the run; the button must be let go before it can start again.
  if (input.pressed.light || input.pressed.heavy || input.pressed.avenge || input.held.avenge) p.ninjaLatch = true;
  const can = want && !p.ninjaLatch && p.state === 'free' && !p.flying && !p.attack;
  // Starts only on a surface or ground with movement. In the air it carries on if it started on the ground.
  const on = can && (p.ninja || (p.grounded && moving));
  if (on !== !!p.ninja) {
    p.ninja = on;
    emit(world, 'ninja', { on });
  }
  if (on && moving && p.rage > 0) p.rage = Math.max(0, p.rage - TUNING.ninja.rage * dt);
}

// Run speed multiplier, acceleration multiplier and turn rate, read by player.js each step.
export function ninjaSpeed(p) { return p.ninja ? TUNING.ninja.speed : 1; }
export function ninjaAccel(p) { return p.ninja ? TUNING.ninja.accel : 1; }
export function ninjaTurnRate(p) { return p.ninja ? TUNING.ninja.turnRate : TUNING.player.turnRate; }
