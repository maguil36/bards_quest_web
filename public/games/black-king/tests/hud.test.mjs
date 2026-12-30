import { test, eq, near, ok } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { healView, motifView, abuseTarget, counterCue, ARMED_TEXT, MOTIF_NAMES, rageFadeView, arrowsView } from '../ui/hud.js';
import { TUNING as T } from '../data/tuning.js';
test('the heal prompt never promises more than the missing health', () => {
  const w = createWorld({ scenario: 'empty' });
  const max = w.player.maxHp;
  w.player.rage = 100; w.player.hp = max - 10;
  near(healView(w).gain, 10);
  w.player.hp = 20;
  near(healView(w).gain, Math.min(max - 20, T.rage.healPerRage * max));
  w.player.hp = max;
  eq(healView(w).show, false);
});
test('a fading Rage bar: no flame, and the flag is read as false when missing', () => {
  eq(rageFadeView({ rage: 90, rageFading: true }).flames, false, 'no flame while fading');
  eq(rageFadeView({ rage: 90, rageFading: true }).fading, true);
  eq(rageFadeView({ rage: 90 }).flames, true, 'flame at 85 and up');
  eq(rageFadeView({ rage: 90 }).fading, false, 'missing flag is not fading');
  eq(rageFadeView({ rage: 10 }).flames, false, 'no flame under 85');
});
test('every fraymotif has an armed prompt', () => { for (const id of Object.keys(MOTIF_NAMES)) eq(typeof ARMED_TEXT[id], 'string', id); });
test('the fraymotif panel counts down', () => { const m = motifView({ id: 'fury-fugue', duration: 30, time: 10, goal: 5, progress: 2 }); eq(m.seconds, 20); near(m.progressFrac, 0.4); });
test('no abuse prompt without a broken enemy', () => { const w = createWorld({ scenario: 'empty' }); eq(abuseTarget(w), null); });
import { rageBoost } from '../ui/hud.js';
import { CONTROLS, TRICKS } from '../data/controls.js';
import { fill } from '../input/bindings.js';
import { TUNING } from '../data/tuning.js';
test('the controls: stats on E, antagonize on R, the anthem on Z, controls on C, quests on Q', () => {
  eq(CONTROLS.find((c) => c.id === 'antagonize').keys[0], 'KeyR');
  eq(CONTROLS.find((c) => c.id === 'anthem').keys[0], 'KeyZ');
  eq(CONTROLS.find((c) => c.id === 'deck').keys[0], 'KeyE');
  eq(CONTROLS.find((c) => c.id === 'controls').keys[0], 'KeyC');
  eq(CONTROLS.find((c) => c.id === 'quests').keys[0], 'KeyQ');
  ok(!CONTROLS.find((c) => c.id === 'controls').pad, 'no pad button for controls');
  ok(!CONTROLS.find((c) => c.id === 'quests').pad, 'no pad button for quests');
  ok(!TRICKS.some((t) => t.name === 'Gravity'), 'no gravity row');
});

test('the counter prompt: open after a block, else nothing', () => {
  const pawn = { id: 7, state: 'strike', hp: 100, pos: { x: 0, y: 0, z: -2 } };
  const w = (o) => ({ time: 5, enemies: [pawn], player: { state: 'block', grounded: true, pos: { x: 0, y: 0, z: 0 }, riposte: null, ...o } });
  eq(counterCue(w({})), null);
  eq(counterCue(w({ riposte: { id: 7, until: 5.5 } })), 'open');
  eq(counterCue(w({ riposte: { id: 7, until: 4.5 } })), null);
});

import { guardView, SHORT_MESSAGES, SHORT_SECONDS } from '../ui/hud.js';
test('the guard meter is hidden at full and shown when it drops or while she is in the guard', () => {
  eq(guardView({ guard: 1, state: 'free' }).show, false);
  eq(guardView({}).show, false, 'missing guard counts as full');
  eq(guardView({ guard: 0.9, state: 'free' }).show, true);
  eq(guardView({ guard: 1, state: 'block' }).show, true, 'being in the guard shows it');
});
test('the guard meter is red under 30%, flashes when down, and clamps to 0 to 1', () => {
  eq(guardView({ guard: 0.5 }).low, false);
  eq(guardView({ guard: 0.2 }).low, true);
  eq(guardView({ guard: 0.2, guardDown: true }).down, true);
  near(guardView({ guard: 1.4 }).frac, 1);
  near(guardView({ guard: -1 }).frac, 0);
});
test('the short message: guard broken, about 0.6 s', () => {
  eq(SHORT_MESSAGES.guardBreak, 'GUARD BROKEN');
  near(SHORT_SECONDS, 0.6);
});
test('the parry row: its keys come from the table, on the red glint, with no Shift', () => {
  const parry = TRICKS.find((t) => t.name === 'Parry');
  ok(/glint/.test(parry.keys), 'parry on the glint');
  ok(!/Shift/.test(parry.keys), 'no Shift on the guard');
  ok(!TRICKS.some((t) => t.name === 'Guard'), 'no Guard row');
});

test('the Rage badge: hidden at no Rage, shown from half, with the speed from half on', () => {
  eq(rageBoost({ rage: 0, weapon: 'whip' }).show, false, 'no Rage');
  eq(rageBoost({ weapon: 'whip' }).show, false, 'missing rage');
  const half = rageBoost({ rage: TUNING.rage.max / 2, weapon: 'whip' });
  eq(half.show, true, 'shown at half');
  eq(half.full, false, 'not full');
  eq(half.speed, 'x1.25 SPEED', 'speed at half');
});

test('the Rage badge speed climbs with every 10 Rage, never above the real value, and never falls', () => {
  let last = 0;
  for (let r = 10; r <= TUNING.rage.max; r += 10) {
    const s = parseFloat(rageBoost({ rage: r, weapon: 'whip' }).speed.slice(1));
    const real = 1 + (TUNING.rage.attackSpeedMax - 1) * r / TUNING.rage.max;
    ok(s > last, `${r} Rage shows ${s}, after ${last}`);
    ok(s <= real + 1e-9, `${r} Rage shows ${s}, above ${real}`);
    last = s;
  }
});

test('the Rage badge at full: the damage and the attack speed, and it is not rounded up', () => {
  const full = rageBoost({ rage: TUNING.rage.max, weapon: 'whip' });
  eq(full.full, true);
  eq(full.damage, `x${TUNING.rage.damageMax} DAMAGE`);
  eq(full.speed, `x${TUNING.rage.attackSpeedMax} SPEED`);
  const almost = rageBoost({ rage: TUNING.rage.max * 0.99, weapon: 'whip' });
  ok(parseFloat(almost.damage.slice(1)) < TUNING.rage.damageMax, `99% shows ${almost.damage}`);
  ok(parseFloat(almost.speed.slice(1)) < TUNING.rage.attackSpeedMax, `99% shows ${almost.speed}`);
});

test('the Rage badge is hidden with the RPG, even at full Rage', () => {
  eq(rageBoost({ rage: TUNING.rage.max, weapon: 'rpg' }).show, false, 'rpg at full');
});
test('the arrows prompt: nothing with no arrows she can take, during a fraymotif, or when an Abuse is offered', () => {
  const w = createWorld({ scenario: 'empty' });
  eq(arrowsView(w, false).text, '', 'no arrows (arrowsNear not in the sim yet counts as none)');
  eq(arrowsView({ motif: { id: 'fury-fugue' }, player: {} }, false, false).text, '', 'hidden in a fraymotif');
  eq(arrowsView(w, false, true).text, '', 'Abuse wins');
});
test('the Take arrows row names the Abuse key', () => {
  const arrows = TRICKS.find((t) => t.name === 'Take arrows');
  eq(fill(arrows.keys), 'F beside them', 'keyboard reads the Abuse key');
  eq(fill(arrows.keys, true), 'F beside them'.replace('F', 'B'), 'controller reads the Abuse button');
});
