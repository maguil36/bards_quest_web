import { test, eq, ok, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMove } from '../sim/combat.js';
import { v } from '../sim/vec.js';
test('same seed and input give the same world', () => {
  const play = () => { const w = createWorld({ seed: 7 }); run(w, 5, (i) => ({ move: { x: Math.sin(i / 20), y: 1 }, pressed: i % 40 === 0 ? { light: true } : {} })); return JSON.stringify(w); };
  eq(play(), play());
});
test('a minute of play simulates in under 2 seconds', () => { const t = performance.now(); run(createWorld(), 60); ok(performance.now() - t < 2000); });
test('presses during hit-stop are kept: a weapon swap lands on the first step after it, once', () => {
  const w = createWorld({ seed: 3, scenario: 'empty' });
  w.hitstop = 0.1;
  const swaps = run(w, 0.5, (i) => ({ pressed: i === 1 ? { weapon2: true } : {} })).filter((e) => e.type === 'weaponSwap');
  eq(swaps.length, 1, 'one swap');
  eq(w.player.weapon, 'polearm');
});
test('a click on the very step a heavy blow lands goes on with the string, however long the hit-stop is', () => {
  const w = createWorld({ seed: 3, scenario: 'empty' });
  w.player.weapon = 'axe'; w.debug.freezeAI = true;
  spawnEnemy(w, 'rook', v(0, 0, -2.2));
  startMove(w, 'H1', 'axe', { heavy: true });
  let clicked = false;
  const ev = run(w, 2, () => {
    if (clicked || !(w.hitstop > 0)) return {};
    clicked = true;
    return { pressed: { heavy: true } };
  });
  ok(clicked, 'the blow stopped the game');
  ok(ev.some((e) => e.type === 'swing' && e.move === 'H2'), 'H2 follows');
});
