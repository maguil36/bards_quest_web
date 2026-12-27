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

test('the counter prompt: open after a block, else nothing', () => {
  const pawn = { id: 7, state: 'strike', hp: 100, pos: { x: 0, y: 0, z: -2 } };
  const w = (o) => ({ time: 5, enemies: [pawn], player: { state: 'block', grounded: true, pos: { x: 0, y: 0, z: 0 }, riposte: null, ...o } });
  eq(counterCue(w({})), null);
  eq(counterCue(w({ riposte: { id: 7, until: 5.5 } })), 'open');
  eq(counterCue(w({ riposte: { id: 7, until: 4.5 } })), null);
});

import { guardView, SHORT_MESSAGES, SHORT_SECONDS } from '../ui/hud.js';
test('the guard meter is hidden at full and shown when it drops or while she holds the guard', () => {
  eq(guardView({ guard: 1, state: 'free' }).show, false);
  eq(guardView({}).show, false, 'missing guard counts as full');
  eq(guardView({ guard: 0.9, state: 'free' }).show, true);
  eq(guardView({ guard: 1, state: 'block' }).show, true, 'holding the guard shows it');
});
test('the guard meter is red under 30%, flashes when down, and clamps to 0 to 1', () => {
  eq(guardView({ guard: 0.5 }).low, false);
  eq(guardView({ guard: 0.2 }).low, true);
  eq(guardView({ guard: 0.2, guardDown: true }).down, true);
  near(guardView({ guard: 1.4 }).frac, 1);
  near(guardView({ guard: -1 }).frac, 0);
});
test('the two short messages: guard broken and too early, about 0.6 s', () => {
  eq(SHORT_MESSAGES.guardBreak, 'GUARD BROKEN');
  eq(SHORT_MESSAGES.tooEarly, 'TOO EARLY');
  near(SHORT_SECONDS, 0.6);
});
test('the help rows: the counter needs a click right after the block, the parry a tap on the glint', () => {
  const row = (name) => PAUSE_ROWS.find((r) => r[0] === name);
  ok(/right after the block; early clicks do not count/.test(row('Avenge: counter')[1]), 'counter keys');
  ok(/just as the enemy glints red/.test(row('Avenge: parry')[1]), 'parry keys');
  ok(/missed taps shut the window/.test(row('Avenge: parry')[1]), 'parry miss');
  ok(/each blow wears the guard meter/.test(row('Avenge: guard')[1]), 'guard row');
});
