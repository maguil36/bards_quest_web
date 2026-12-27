// flow.js: the timing of her attacks. One press as a blow lands, or after it, is clean: the next move comes at once and each
// clean one in a row hits harder. A press before the blow has landed, or two presses for one blow, is mashing: the next move
// comes late and weak (docs/game-black-king-feel.md section 6).
import { TUNING } from '../data/tuning.js';

const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });

function setFlow(world, n, clean) {
  const p = world.player;
  p.flow = Math.min(TUNING.flow.max, n);
  p.flowAt = world.time;
  emit(world, 'flow', { n: p.flow, clean });
}

// A light or heavy press during the attack `a`. A charge is timed by its own release, so it counts as neither.
export function flowPress(world, a) {
  if (a.def.charge) return;
  a.presses = (a.presses || 0) + 1;
  if (a.presses === 1 && a.time >= a.startup) { a.timing = 'clean'; setFlow(world, (world.player.flow || 0) + 1, true); } else if (a.timing !== 'sloppy') {
    a.timing = 'sloppy';
    setFlow(world, 0, false);
  }
}

// A press after the attack has ended, while its string is still open: always clean.
export const flowChain = (world) => setFlow(world, (world.player.flow || 0) + 1, true);

// A parry or a counter counts as a clean blow.
export const flowUp = flowChain;

// s after the blow before the next move may start: at once when clean, later when mashed.
export const flowWait = (a, cancel) => (a.timing === 'clean' ? cancel * TUNING.flow.quick : a.timing === 'sloppy' ? cancel + TUNING.flow.wait : cancel);

// The damage factor of a move that starts now, after a move with this timing.
export const flowFactor = (p, timing) => (timing === 'sloppy' ? TUNING.flow.sloppy : 1 + TUNING.flow.damage * (p.flow || 0));

// It fades when she stops fighting, and a blow that hurts her ends it.
export function updateFlow(world) {
  const p = world.player;
  if (!p.flow) return;
  if (p.state === 'hurt' || (!p.attack && p.state !== 'abuse' && world.time - (p.flowAt ?? 0) > TUNING.flow.fade)) setFlow(world, 0, false);
  else if (p.attack || p.state === 'abuse') p.flowAt = Math.max(p.flowAt ?? 0, world.time - TUNING.flow.fade / 2);
}
