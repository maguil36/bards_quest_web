// kit.mjs: the tiny test kit. A test file registers tests; run.mjs runs them.
import { step, emptyInput, DT } from '../sim/world.js';
import { TUNING } from '../data/tuning.js';
export const tests = [];
export const test = (name, fn) => tests.push({ name, fn });
// A test of the old held guard (TUNING.avenge.hold), which the game has switched off for now.
export const heldTest = (name, fn) => test(`${name} (held guard)`, () => {
  const was = TUNING.avenge.hold;
  TUNING.avenge.hold = true;
  try { return fn(); } finally { TUNING.avenge.hold = was; }
});
export const ok = (cond, msg = 'expected true') => { if (!cond) throw new Error(msg); };
export const eq = (a, b, msg = '') => { if (a !== b) throw new Error(`${msg} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
export const near = (a, b, tol = 0.01, msg = '') => { if (!(Math.abs(a - b) <= tol)) throw new Error(`${msg} expected ${b} ±${tol}, got ${a}`); };
// input: a partial input object held for the whole run (its `pressed` counts on the first step only), or (tick, world) => partial.
export function run(world, seconds, input = {}) {
  const events = [];
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    const part = typeof input === 'function' ? input(i, world) || {} : i === 0 ? input : { ...input, pressed: {} };
    step(world, { ...emptyInput(), ...part });
    for (const e of world.events) events.push({ ...e });
  }
  return events;
}
