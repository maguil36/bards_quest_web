// What the guard tests (avenge.test.mjs) and the dodge tests (dodge.test.mjs) share.
import { run } from './kit.mjs';
import { createWorld, emptyInput } from '../sim/world.js';
import { TUNING } from '../data/tuning.js';
import { v } from '../sim/vec.js';

export function foe(world, o = {}) {
  world.debug.freezeAI = true;
  const e = {
    kind: 'enemy', id: world.nextId++, type: 'pawn', pos: v(0, 0, -3), vel: v(), up: v(0, 1, 0), facing: v(0, 0, 1),
    hp: 100, maxHp: 100, state: 'idle', stateTime: 0, grounded: true, morale: 70, antagonized: false, broken: false,
    cooldown: 0, hasToken: false, shield: 0, targetId: 0, radius: 0.4, height: 1.6, speed: 4.5, prevState: 'idle', wantsToken: false, deathNoted: false, wobble: 0, ai: { lastHp: o.hp ?? 100 }, ...o
  };
  world.enemies.push(e);
  return e;
}
// Tempest Tonic running with her Rage full, so that each dodge can take its cost.
export function tonicWorld(seed = 1, scenario = 'empty', weapon = 'whip') {
  const w = createWorld({ seed, scenario, weapon });
  w.motif = { id: 'tempest-tonic' };
  w.player.rage = TUNING.rage.max;
  return w;
}
export const once = (w, o) => run(w, 1 / 60, o);   // one step
export const input = (o) => ({ ...emptyInput(), ...o });
export const dodgeStarts = (events) => events.filter((x) => x.type === 'dodgeStart').length;
