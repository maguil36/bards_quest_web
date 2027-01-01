import { test, eq, ok, near } from './kit.mjs';
import { WEAPONS, WEAPON_ORDER, HAND } from '../data/weapons.js';
import { COMBOS } from '../data/combos.js';
import { fill } from '../input/bindings.js';
import { LINKS, OPENINGS, LINK } from '../data/links.js';
import { TUNING } from '../data/tuning.js';
import {
  CARDS, PURPOSE, KIND_LABEL, KIND_ICON, WEAPON_NAMES, comboRows, comboDamage, openingCauses,
  LINK_EXPLAINER, COMBO_NAMES, speedOf, reachOf, linksFrom, comboConditions, weaponConditions
} from '../ui/deckData.js';

import { iconsFor } from '../ui/comboIcons.js';

test('every weapon has a name, a purpose, a kind label and a kind picture', () => {
  for (const w of CARDS) {
    ok(WEAPON_NAMES[w], `name ${w}`);
    ok(PURPOSE[w] && PURPOSE[w].endsWith('.'), `purpose ${w}`);
    ok(KIND_LABEL[w], `kind ${w}`);
    ok(KIND_ICON[w] && KIND_ICON[w].endsWith('.webp'), `icon ${w}`);
  }
  eq(WEAPON_ORDER.length, 7);
  eq(CARDS.join(), [...WEAPON_ORDER, HAND].join(), 'her hands are the eighth card');
});

test('reach is the longest move reach of the weapon, the throw of the axe left out', () => {
  for (const w of WEAPON_ORDER) {
    const max = Math.max(...Object.values(WEAPONS[w].moves).filter((m) => !m.throw).map((m) => m.reach));
    near(reachOf(w), max, 1e-9, w);
  }
});

test('speed follows the first light attack: knife, whip, polearm and axe', () => {
  const secs = (w) => WEAPONS[w].moves.L1.startup + WEAPONS[w].moves.L1.active + WEAPONS[w].moves.L1.recovery;
  ok(secs('dualKnife') < secs('whip') && secs('whip') < secs('polearm') && secs('polearm') <= secs('axe') + 1e-9);
  eq(speedOf('dualKnife').word, 'Fast');
  eq(speedOf('axe').word, 'Medium');
  ok(speedOf('ballAndChain').text.startsWith('Slow, charges'), 'charge weapons say so');
});

test('Links from lists the openings a weapon cashes, with the Link name', () => {
  const whip = linksFrom('whip');
  eq(whip.length, 2);
  ok(whip.some((l) => l.name === 'Leash Law' && l.opening === OPENINGS.flung.label));
});

test('COMBOS: every combo of the weapon, with an icon for each input on both devices, and a damage line', () => {
  for (const w of CARDS) {
    const rows = comboRows(w);
    eq(rows.length, COMBOS.filter((c) => c.weapon === w).length, w);
    for (const r of rows) {
      ok(r.name && r.text, `text ${r.name}`);
      ok(r.damage.length > 0, `damage ${r.name}`);
      for (const t of r.inputs) ok(iconsFor(false)[t] && iconsFor(true)[t], `token ${t} in ${r.name}`);
    }
  }
});

test('damage of a combo is its last move: hits times damage, and the charge top for a charge', () => {
  // Each expected number is the base times TUNING.weapon.base and the weapon's power, rounded once; the charge top is the unrounded product times the charge mult.
  const pw = (id) => TUNING.weapon.base * (WEAPONS[id].power ?? 1);
  const bowTop = Math.round(16 * pw('bow') * 3), bowLow = Math.round(16 * pw('bow'));
  eq(comboDamage({ weapon: 'bow', move: 'L1' }), `${bowLow} to ${bowTop}`);  // shot 16, charge mult 3
  eq(comboDamage({ weapon: 'rpg', move: 'L1' }), `${Math.round(25 * pw('rpg'))} (blast ${Math.round(60 * pw('rpg'))})`);  // shot 25 with blast 60
  eq(comboDamage({ weapon: 'dualKnife', move: 'X3' }), `${Math.round(30 * pw('dualKnife'))}`);  // 6 hits of 5
  eq(comboDamage({ weapon: 'axe', move: 'H3' }), `${Math.round(125 * pw('axe'))}`);
});

test('LINKS: 16 swaps, each opening caused and cashed', () => {
  const all = Object.values(LINKS).reduce((n, o) => n + Object.keys(o).length, 0);
  eq(all, 16);
  for (const o of Object.keys(OPENINGS)) {
    ok(openingCauses(o).length > 0, `causes ${o}`);
    ok(Object.values(LINKS).some((l) => l[o]), `cashers ${o}`);
  }
  eq(Object.values(LINKS).filter((l) => l.dazed).length, 5);
});

test('the Link explanation names the 1.6 second swap window from data', () => {
  eq(LINK.time, 1.6);
  ok(LINK_EXPLAINER.includes(`${LINK.time} seconds`));
});

test('combo names resolve for the HUD callout', () => {
  eq(COMBO_NAMES['axe-lumberjack'], 'Lumberjack');
  eq(COMBO_NAMES['whip-four-count'], 'Four-Count');
});

import { ammoView, flowCount, deckScale, cardStates } from '../ui/strifeDeck.js';
import { keyOf } from '../ui/deckFolio.js';
test('key numbers: each weapon has its place in the deck order, 1 to 7, and her hands are 8', () => {
  WEAPON_ORDER.forEach((w, i) => eq(keyOf(w), String(i + 1), w));
  eq(keyOf('rpg'), '4');
  eq(keyOf('axe'), '7');
  eq(keyOf(HAND), '8');
});
test('the held weapon is marked, and only it; finished weapons are marked too, and those she has not got', () => {
  const s = cardStates('bow', ['rpg'], ['axe']);
  eq(s.axe.gone, true); eq(s.bow.gone, false);
  eq(Object.values(s).filter((v) => v.held).length, 1);
  eq(s.bow.held, true);
  eq(s.rpg.done, true);
  eq(s.bow.done, false);
  eq(cardStates(null, []).bow.held, false);
});
test('ammo text: the count of the weapon out of its maximum, red at 0, nothing without ammo', () => {
  const table = { rpg: 6, bow: 12 };
  eq(ammoView({ ammo: { rpg: 6, bow: 12 } }, 'rpg', table).text, '6 / 6');
  eq(ammoView({ ammo: { bow: 9 } }, 'bow', table).text, '9 / 12');
  eq(ammoView({ ammo: { rpg: 0 } }, 'rpg', table).empty, true);
  eq(ammoView({ ammo: { rpg: 3 } }, 'rpg', table).empty, false);
  eq(ammoView({}, 'rpg', table), null, 'no ammo object: nothing');
  eq(ammoView({ ammo: { rpg: 3 } }, 'axe', table), null, 'a weapon without ammo: nothing');
  eq(ammoView({ ammo: { rpg: 3 } }, 'rpg', null), null, 'no maximums table: nothing');
});
test('flow pips: the flow lights that many, 0 to 5, missing is 0', () => {
  eq(flowCount({ flow: 3 }), 3);
  eq(flowCount({ flow: 9 }), 5);
  eq(flowCount({ flow: -2 }), 0);
  eq(flowCount({}), 0);
  eq(flowCount(null), 0);
});
test('the portfolio scale: about 0.42 at 680 px, about 0.62 at 1500 px, always bounded', () => {
  near(deckScale(680), 0.42, 0.005);
  near(deckScale(1500), 0.62, 0.01);
  ok(deckScale(200) >= 0.34 && deckScale(5000) <= 0.7);
});

test('the bow and the axe say what the pick-up and the shield changes mean', () => {
  ok(/twelve of them, and no more/.test(PURPOSE.bow), 'bow count');
  ok(/\{abuse\} picks them up again/.test(PURPOSE.bow), 'bow pick-up names the Abuse control');
  ok(/F picks them up again/.test(fill(PURPOSE.bow)), 'bow pick-up reads the Abuse key');
  ok(/Splits a shield and whoever is behind it in one blow/.test(PURPOSE.axe), 'axe shield');
  ok(/legs.*arms.*armour/.test(PURPOSE.axe), 'the three wounds');
  ok(/Hold right click to throw it, F to take it back/i.test(fill(PURPOSE.axe)), 'the throw, with the player\'s keys');
});

test('a combo states what it inflicts, with the numbers from the tables', () => {
  const labels = (id) => comboConditions(COMBOS.find((c) => c.id === id)).join(',');
  eq(labels('axe-stump'), 'Stun,Attack down');
  eq(labels('axe-deadfall'), 'Stun,Defense down');
  eq(labels('axe-lumberjack'), 'Speed down');
  eq(labels('rpg-hold-this'), 'Stun,Confusion');
  eq(labels('rpg-return-postage'), 'Confusion');
  eq(labels('whip-sticky-fingers'), 'Disarmed');
  eq(labels('whip-road-rash'), 'Leashed');
  eq(labels('axe-nail-it'), 'Wounds');
  eq(labels('whip-yo-yo'), '', 'yo-yo only opens for a Link');
  ok(WEAPONS.axe.moves.E2.daze > 0, 'the stun comes from the daze of the move');
  eq(weaponConditions('axe').slice().sort().join(), 'Attack down,Defense down,Speed down,Stun,Wounds', 'the box of the axe lists each once');
  for (const w of CARDS) ok(weaponConditions(w).length > 0, `${w} inflicts something`);
});

test('a condition is a plain label, the tag on the combo: no text with it', () => {
  const LABELS = new Set(['Stun', 'Confusion', 'Speed down', 'Attack down', 'Defense down', 'Wounds', 'Disarmed', 'Leashed']);
  for (const c of COMBOS) {
    for (const x of comboConditions(c)) ok(LABELS.has(x), `${c.id}: ${JSON.stringify(x)}`);
  }
  for (const w of CARDS) for (const r of comboRows(w)) for (const x of r.conditions) ok(typeof x === 'string', `${r.id}`);
  for (const w of CARDS) for (const x of weaponConditions(w)) ok(LABELS.has(x), `${w}: ${x}`);
});

test('no condition is left out: every move that inflicts one is the last move of a combo', () => {
  for (const id of CARDS) {
    for (const [key, m] of Object.entries(WEAPONS[id].moves)) {
      if (!(m.daze || m.wound || m.disarm || m.tow || m.nail || m.fuse || m.shot?.blast)) continue;
      ok(COMBOS.some((c) => (c.by || c.weapon) === id && c.move === key), `${id} ${key} has a combo`);
    }
  }
});
