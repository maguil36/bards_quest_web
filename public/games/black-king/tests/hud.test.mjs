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

// The cue: motifCue and dodgeNow (ui/hud.js).
import { motifCue, dodgeNow, annihilating } from '../ui/hud.js';
import { RITARDANDO, FRAYMOTIFS, FINALE } from '../data/fraymotifs.js';
import { label } from '../input/bindings.js';
import { fraymotifTexts } from '../ui/pageData.js';

const up = (s) => s.toUpperCase();
const key = (id, pad = false) => up(fill(`{${id}}`, pad)).replace('LEFT CLICK', 'CLICK');
// A world with one motif running, her at the origin, no enemies or shots.
function cueWorld(motif, rage = RITARDANDO.bladeCost) {
  const w = createWorld({ scenario: 'empty' });
  w.player.pos = { x: 0, y: 0, z: 0 };
  w.player.state = 'free';
  w.player.rage = rage;
  w.enemies = [];
  w.projectiles = [];
  w.time = 10;
  w.motif = { id: 'raucous-ritardando', armed: false, ending: false, data: { blade: null }, ...motif };
  return w;
}

test('tempest tonic cue: ready with the dodge key, hot only when a blow is due', () => {
  const w = cueWorld({ id: 'tempest-tonic', data: {} });
  const c = motifCue(w, false);
  eq(c.state, 'ready'); eq(c.key, key('avenge')); eq(c.verb, 'DODGE');
  eq(c.note, 'ANY TIME. A BLOW THAT MISSES COUNTS'); eq(c.rows.length, 0);
  eq(motifCue(w, true).key, key('avenge', true), 'controller key');
  const hot = { state: 'strike', hp: 50, pos: { x: 0, y: 0, z: -2 }, ai: { told: true, hitDone: false, blowAt: 10.1 } };
  w.enemies = [hot];
  eq(motifCue(w, false).state, 'hot');
});

test('tempest tonic cue: armed and not ending names the slow time; the ending does not', () => {
  const w = cueWorld({ id: 'tempest-tonic', armed: true });
  eq(motifCue(w, false).verb, ARMED_TEXT['tempest-tonic'], 'the finale verb');
  eq(motifCue(w, false).note, 'AND TIME SLOWS DOWN');
  w.motif.ending = true;
  eq(motifCue(w, false).note, 'ANY TIME. A BLOW THAT MISSES COUNTS', 'ending');
});

test('raucous cue with Rage: ready with the abuse key, then armed names the final cut', () => {
  const w = cueWorld({});
  const c = motifCue(w, false);
  eq(c.state, 'ready'); eq(c.key, key('abuse')); eq(c.verb, 'ANNIHILATE');
  eq(c.note, 'TAP: ONE CUT   HOLD: BLADE MODE'); eq(c.rows.length, 0);
  eq(motifCue(w, true).key, key('abuse', true), 'controller key');
  w.motif.armed = true;
  const a = motifCue(w, false);
  eq(a.state, 'hot'); eq(a.verb, ARMED_TEXT['raucous-ritardando'], 'the finale verb'); eq(a.note, 'CUT ONE, CUT THEM ALL');
});

test('raucous cue with less Rage than one annihilate: off, with no key', () => {
  const w = cueWorld({}, RITARDANDO.bladeCost - 1);
  const c = motifCue(w, false);
  eq(c.state, 'off'); eq(c.key, ''); eq(c.verb, 'NO RAGE TO ANNIHILATE'); eq(c.note, 'ABUSE SOMEONE TO GET SOME');
});

test('raucous cue with a card in her hands: off, and how to get rid of it, armed or not; a broken enemy can be Abused', () => {
  const w = cueWorld({}, 100);
  w.sylladex.deck.hand = [{ uid: 900, item: 'sprayPaint' }];
  for (const armed of [false, true]) {
    w.motif.armed = armed;
    const c = motifCue(w, false);
    eq(c.state, 'off'); eq(c.key, ''); eq(c.verb, 'HANDS FULL');
    eq(c.note, `HOLD ${key('item')} TO PUT THE SPRAY PAINT AWAY`);
  }
  eq(annihilating(w), false, 'the button is an ordinary Abuse');
  w.sylladex.deck.hand = [];
  eq(annihilating(w), true, 'and Annihilate with free hands');
});

test('raucous cue with the blade out: rows, keyboard', () => {
  const w = cueWorld({ data: { blade: { angle: 45, aim: null, look: { x: 0, y: 0, z: -1 } } } });
  const c = motifCue(w, false);
  eq(c.state, 'ready'); eq(c.key, ''); eq(c.verb, ''); eq(c.note, '');
  eq(c.rows.length, 4);
  eq(c.rows[0][0], 'MOUSE'); eq(c.rows[0][1], 'TURN THE LINE, SWING ACROSS TO CUT');
  eq(c.rows[1][0], key('light')); eq(c.rows[1][1], 'CUT ALONG IT');
  eq(c.rows[2][0], key('heavy')); eq(c.rows[2][1], 'CUT DOWN');
  const moves = ['forward', 'left', 'back', 'right'].map((id) => up(label(id)));
  const keys = moves.every((k) => k.length === 1) ? moves.join('') : moves.join('/');
  eq(c.rows[3][0], keys); eq(c.rows[3][1], 'LOOK');
});

test('raucous cue with the blade out: rows, controller', () => {
  const w = cueWorld({ data: { blade: { angle: 45, aim: { x: 0.5, y: 0 }, look: { x: 0, y: 0, z: -1 } } } });
  const rows = motifCue(w, true).rows;
  eq(rows[0][0], 'RIGHT STICK'); eq(rows[0][1], 'TURN THE LINE, LET GO TO CUT');
  eq(rows[1][0], key('light', true)); eq(rows[2][0], key('heavy', true));
  eq(rows[3][0], 'LEFT STICK'); eq(rows[3][1], 'LOOK');
});

test('no cue for the other motifs, with no motif, when she is dead, or in the ending of raucous', () => {
  eq(motifCue(cueWorld({ id: 'fury-fugue' }), false), null, 'fury fugue');
  eq(motifCue(cueWorld({ id: 'discordant-crescendo' }), false), null, 'discordant crescendo');
  eq(motifCue(cueWorld({ id: 'vengeful-vibrato' }), false), null, 'vengeful vibrato');
  const none = cueWorld({}); none.motif = null;
  eq(motifCue(none, false), null, 'no motif');
  const dead = cueWorld({}); dead.player.state = 'dead';
  eq(motifCue(dead, false), null, 'dead');
  eq(motifCue(cueWorld({ ending: true }), false), null, 'raucous ending');
});

test('dodgeNow: true for a blow in reach, false when it is out of range or not coming', () => {
  const w = cueWorld({ id: 'tempest-tonic' });
  const foe = (blowAt, z = -2) => ({ state: 'windup', hp: 50, pos: { x: 0, y: 0, z }, ai: { told: true, hitDone: false, blowAt } });
  w.enemies = [foe(10.2)];
  eq(dodgeNow(w), true, 'a blow due in 0.2 s');
  w.enemies = [foe(10.2, -20)];
  eq(dodgeNow(w), false, 'out of range');
  w.enemies = [{ ...foe(10.2), ai: { told: false, hitDone: false, blowAt: 10.2 } }];
  eq(dodgeNow(w), true, 'not told yet: a wind-up is enough, no glint needed');
  w.enemies = [{ ...foe(10.2), state: 'idle' }];
  eq(dodgeNow(w), false, 'an idle enemy');
  w.enemies = [{ ...foe(10.2), ai: { told: true, hitDone: true, blowAt: 10.2 } }];
  eq(dodgeNow(w), false, 'its blow has already hit');
  w.enemies = [{ ...foe(10.2), ai: { told: true, hitDone: false, blowAt: 10.2, spell: 'bless' } }];
  eq(dodgeNow(w), false, 'a bishop blessing is no attack, even in reach');
});

test('dodgeNow: a told blow counts from its tell, not from its time', () => {
  const w = cueWorld({ id: 'tempest-tonic' });
  w.enemies = [{ state: 'windup', hp: 50, pos: { x: 0, y: 0, z: -2 }, ai: { told: true, hitDone: false, blowAt: 11 } }];
  eq(dodgeNow(w), true, 'told, a second away');
});

test('dodgeNow: a shot not hers that flies at her and lands soon', () => {
  const w = cueWorld({ id: 'tempest-tonic' });
  w.projectiles = [{ owner: 'pawn', pos: { x: 0, y: 0, z: -2 }, vel: { x: 0, y: 0, z: 10 } }];
  eq(dodgeNow(w), true, 'a shot 0.2 s away');
  w.projectiles = [{ owner: 'pawn', pos: { x: 0, y: 0, z: -2 }, vel: { x: 0, y: 0, z: -10 } }];
  eq(dodgeNow(w), false, 'flying away');
  w.projectiles = [{ owner: 'player', pos: { x: 0, y: 0, z: -2 }, vel: { x: 0, y: 0, z: 10 } }];
  eq(dodgeNow(w), false, 'her own shot');
});

test('annihilating: the Abuse prompt waits with the Rage, the blade, or in the ending', () => {
  eq(annihilating(cueWorld({}, RITARDANDO.bladeCost)), true, 'with Rage');
  eq(annihilating(cueWorld({}, RITARDANDO.bladeCost - 1)), false, 'without Rage');
  eq(annihilating(cueWorld({ data: { blade: { angle: 45, aim: null, look: { x: 0, y: 0, z: -1 } } } }, 0)), true, 'blade out');
  eq(annihilating(cueWorld({ ending: true }, 0)), true, 'ending');
  eq(annihilating(cueWorld({ id: 'tempest-tonic' }, 99)), false, 'other motif');
});

test('no page text says the blade tilts with left and right', () => {
  for (const f of fraymotifTexts()) ok(!/tilt/i.test(f.text), f.text);
});

// ---------- the finale, the film, the panel's wait, Rage Mode and the empty Tempest cue ----------

test('the finale cue of each of the five motifs names its ARMED_TEXT', () => {
  for (const id of Object.keys(MOTIF_NAMES)) {
    const c = motifCue(cueWorld({ id, armed: true }), false);
    ok(!!c, `${id} has a cue`);
    eq(c.verb, ARMED_TEXT[id], id);
  }
});

test('no cue while a motif plays its film, for any of the five', () => {
  for (const id of Object.keys(MOTIF_NAMES)) {
    eq(motifCue(cueWorld({ id, armed: true, film: true }), false), null, `${id} in its film`);
  }
});

test('the panel waits for the finale: the seconds left to it once the goal is met, else 0', () => {
  const goal = FRAYMOTIFS['tempest-tonic'].goal;
  const m = { id: 'tempest-tonic', duration: 30, time: 10, goal, progress: goal };
  near(motifView(m).wait, 30 - 10 - FINALE, 1e-9, 'goal met: seconds to the finale');
  m.progress = goal - 1;
  eq(motifView(m).wait, 0, 'goal not met');
  m.progress = goal;
  m.time = 26;
  eq(motifView(m).wait, 0, 'in the finale');
});

test('the Rage badge in Rage Mode: damage times motifDamage, and the doubled speed', () => {
  const mode = FRAYMOTIFS['discordant-crescendo'];
  const b = rageBoost({ rage: TUNING.rage.max, weapon: 'whip', rageMode: true, motifDamage: mode.rageDamage });
  eq(b.damage, `x${TUNING.rage.damageMax * mode.rageDamage} DAMAGE`, 'damage');
  eq(b.speed, `x${1 + (TUNING.rage.attackSpeedMax - 1) * mode.rageSpeed} SPEED`, 'speed');
});

test('the Tempest Tonic cue is off with less Rage than a dodge costs, armed or not', () => {
  for (const armed of [false, true]) {
    const c = motifCue(cueWorld({ id: 'tempest-tonic', armed }, TUNING.dodge.cost - 1), false);
    eq(c.state, 'off', `armed ${armed}: off`);
    eq(c.key, '', 'no key');
    eq(c.verb, 'NO RAGE TO DODGE', 'verb');
    eq(c.note, 'ABUSE SOMEONE TO GET SOME', 'note');
  }
});

test('the Tempest Tonic cue says DODGE with exactly TUNING.dodge.cost Rage, and with no Rage in debug mode', () => {
  const full = motifCue(cueWorld({ id: 'tempest-tonic' }, TUNING.dodge.cost), false);
  eq(full.verb, 'DODGE', 'verb at the cost');
  ok(full.state !== 'off', 'not off at the cost');
  const w = cueWorld({ id: 'tempest-tonic' }, 0);
  w.debug = { freeDodge: true };
  const free = motifCue(w, false);
  eq(free.verb, 'DODGE', 'verb in debug mode');
  ok(free.state !== 'off', 'not off in debug mode');
});
