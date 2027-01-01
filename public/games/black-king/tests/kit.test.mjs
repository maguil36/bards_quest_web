// kit.test.mjs: the switchable parts of Alexis's toolkit (data/kit.js). As shipped, invincibility is off everywhere:
// no key, no Controls row, no stats row, no quest step, and its button does nothing. Switched on, all of it is back.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { hurtPlayer } from '../sim/combat.js';
import { KIT } from '../data/kit.js';
import { CONTROLS } from '../data/controls.js';
import { QUESTS } from '../data/quests.js';
import { statBars } from '../ui/pageData.js';
import { pressesFor, padPresses, keysOf, loadBindings, resetBindings } from '../input/bindings.js';

const ANGER = (list) => list.find((q) => q.id === 'anger');
const RAGE_BAR = (world) => statBars(world).find((b) => b.id === 'rage');
const mentions = (s) => /\{invincible\}|invincible/i.test(s || '');

test('as shipped, invincibility is switched off: no control, no row, no quest step', () => {
  eq(KIT.invincible, false, 'KIT.invincible');
  ok(!CONTROLS.some((c) => c.id === 'invincible'), 'no invincible control');
  ok(!CONTROLS.some((c) => (c.keys || []).includes('KeyV') || c.pad === 13), 'no control has KeyV or pad 13');
  eq(pressesFor('KeyV').length, 0, 'KeyV presses nothing');
  eq(padPresses(13).length, 0, 'pad 13 presses nothing');
  for (const q of QUESTS) for (const s of q.steps) {
    ok(!mentions(s.name) && !mentions(s.text), `quest step "${s.name}" names it`);
  }
  for (const row of RAGE_BAR(createWorld({ seed: 1 })).rows) {
    for (const t of [row.label, row.key, row.padKey, row.text, row.cost]) ok(!mentions(t), `stats row names it: "${t}"`);
  }
});

test('as shipped, the invincibility button does nothing: no turn on, no event, Rage unchanged, a blow hurts her', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 50;
  const ev = run(w, 0.5, { pressed: { invincible: true } });
  ok(!w.player.invincible, 'not invincible');
  ok(!ev.some((e) => e.type === 'invincible'), 'no invincible event');
  near(w.player.rage, 50, 0.01, 'Rage');
  const hp = w.player.hp;
  eq(hurtPlayer(w, { amount: 10, from: v(0, 0, -3), sourceId: 9 }), 'hit', 'a blow lands');
  ok(w.player.hp < hp, 'health drops');
});

test('a saved binding for invincibility is skipped without an error, and B stays what it was', () => {
  resetBindings();
  try {
    ok(loadBindings({ keys: { invincible: ['KeyB'] }, pad: {} }), 'the save loads');
    eq(pressesFor('KeyB').join(), 'avenge', 'B is still the dodge');
    eq(keysOf('invincible').length, 0, 'the control has no key');
  } finally { resetBindings(); }
});

test('switched on, everything is back: the control, the quest step, the stats row', async () => {
  const shipped = ANGER(QUESTS).steps.findIndex((s) => s.name === 'Deep breaths');
  const old = KIT.invincible;
  KIT.invincible = true;
  try {
    const { CONTROLS: on } = await import('../data/controls.js?kit-on');
    const { QUESTS: questOn } = await import('../data/quests.js?kit-on');
    const c = on.find((x) => x.id === 'invincible');
    ok(c, 'the control is there');
    ok((c.keys || []).includes('KeyV') && c.pad === 13, 'KeyV and pad 13');
    const others = on.filter((x) => x.id !== 'invincible' && ((x.keys || []).includes('KeyV') || x.pad === 13));
    eq(others.length, 0, 'nothing else has them');
    const quest = ANGER(questOn);
    eq(quest.steps.length, 5, 'five steps, switched on');
    eq(ANGER(QUESTS).steps.length, 5, 'five steps, as shipped');
    eq(quest.steps.findIndex((s) => s.name === 'Do your worst'), shipped, 'the same index as Deep breaths');
    ok(RAGE_BAR(createWorld({ seed: 1 })).rows.some((r) => r.key === '{invincible}'), 'the stats page names it');
  } finally { KIT.invincible = old; }
});
