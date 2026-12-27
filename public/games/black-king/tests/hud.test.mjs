import { test, eq, near, ok } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { healView, motifView, abuseTarget, counterCue, ARMED_TEXT, MOTIF_NAMES } from '../ui/hud.js';
test('the heal prompt never promises more than the missing health', () => {
  const w = createWorld({ scenario: 'empty' });
  w.player.rage = 100; w.player.hp = 90;
  near(healView(w).gain, 10);
  w.player.hp = 20;
  near(healView(w).gain, 50);
  w.player.hp = 100;
  eq(healView(w).show, false);
});
test('every fraymotif has an armed prompt', () => { for (const id of Object.keys(MOTIF_NAMES)) eq(typeof ARMED_TEXT[id], 'string', id); });
test('the fraymotif panel counts down', () => { const m = motifView({ id: 'fury-fugue', duration: 30, time: 10, goal: 5, progress: 2 }); eq(m.seconds, 20); near(m.progressFrac, 0.4); });
test('no abuse prompt without a broken enemy', () => { const w = createWorld({ scenario: 'empty' }); eq(abuseTarget(w), null); });
import { PAUSE_ROWS } from '../ui/hud.js';
test('the controls table lists the deck on I and has no C key', () => {
  const text = PAUSE_ROWS.map((r) => r.join(' | ')).join('\n');
  ok(/Deck and combos \| I \| Back/.test(text), 'deck row');
  ok(!/\bC\b/.test(text), 'no C key');
  ok(!/Gravity/.test(text), 'no gravity row');
});

test('the counter prompt: open after a block, waiting while a click is held back, else nothing', () => {
  const pawn = { id: 7, state: 'strike', hp: 100, pos: { x: 0, y: 0, z: -2 } };
  const w = (o) => ({ time: 5, enemies: [pawn], player: { state: 'block', grounded: true, pos: { x: 0, y: 0, z: 0 }, riposte: null, answer: null, ...o } });
  eq(counterCue(w({})), null);
  eq(counterCue(w({ riposte: { id: 7, until: 5.5 } })), 'open');
  eq(counterCue(w({ riposte: { id: 7, until: 4.5 } })), null);
  eq(counterCue(w({ answer: { button: 'light' } })), 'waits');
});
