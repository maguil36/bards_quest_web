import { test, eq, ok, near } from './kit.mjs';
import { WEAPONS, WEAPON_ORDER } from '../data/weapons.js';
import { COMBOS } from '../data/combos.js';
import { LINKS, OPENINGS, LINK } from '../data/links.js';
import {
  PURPOSE, KIND_LABEL, KIND_ICON, WEAPON_NAMES, weaponFacts, comboRows, comboDamage, openingCauses, openingCashers,
  LINK_OPENINGS, LINK_EXPLAINER, COMBO_NAMES, speedOf, reachOf, targetsOf, attackOf, linksFrom
} from '../ui/deckData.js';

const TOKENS = new Set(['L', 'H', '(L)', '(H)', '~', 'vH', '^', '0', 'B']);

test('every weapon has a name, a purpose, a kind label and a kind picture', () => {
  for (const w of WEAPON_ORDER) {
    ok(WEAPON_NAMES[w], `name ${w}`);
    ok(PURPOSE[w] && PURPOSE[w].endsWith('.'), `purpose ${w}`);
    ok(KIND_LABEL[w], `kind ${w}`);
    ok(KIND_ICON[w] && KIND_ICON[w].endsWith('.webp'), `icon ${w}`);
  }
  eq(WEAPON_ORDER.length, 7);
});

test('the enemies hit come from the moves: only the polearm hits everyone in reach', () => {
  for (const w of WEAPON_ORDER) eq(targetsOf(w), w === 'polearm' ? 'Everyone in reach' : 'One', w);
});

test('reach is the longest move reach of the weapon', () => {
  for (const w of WEAPON_ORDER) {
    const max = Math.max(...Object.values(WEAPONS[w].moves).map((m) => m.reach));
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

test('attacks: a charging light or heavy says Hold and release', () => {
  eq(attackOf('ballAndChain'), 'Hold and release');
  eq(attackOf('whip'), 'Click');
  eq(attackOf('bow'), 'Light: hold and release. Heavy: click.');
});

test('HOLDING facts are complete for every weapon', () => {
  for (const w of WEAPON_ORDER) {
    const f = weaponFacts(w);
    eq(f.name, WEAPON_NAMES[w]);
    ok(f.speed && f.reach && f.targets && f.attack, `facts ${w}`);
    ok(Array.isArray(f.opens) && Array.isArray(f.linksFrom), `lists ${w}`);
  }
});

test('Links from lists the openings a weapon cashes, with the Link name', () => {
  const whip = linksFrom('whip');
  eq(whip.length, 2);
  ok(whip.some((l) => l.name === 'Leash Law' && l.opening === OPENINGS.flung.label));
});

test('COMBOS: every combo of the weapon, with known input tokens and a damage line', () => {
  for (const w of WEAPON_ORDER) {
    const rows = comboRows(w);
    eq(rows.length, COMBOS.filter((c) => c.weapon === w).length, w);
    for (const r of rows) {
      ok(r.name && r.text, `text ${r.name}`);
      ok(r.damage.length > 0, `damage ${r.name}`);
      for (const t of r.inputs) ok(TOKENS.has(t) || /^\(.\)$/.test(t) || ['vH', '^^', '^J', '>>', '>L', '>H'].includes(t), `token ${t} in ${r.name}`);
    }
  }
});

test('damage of a combo is its last move: hits times damage, and the charge top for a charge', () => {
  eq(comboDamage({ weapon: 'bow', move: 'L1' }), '16 to 48');       // shot 16, charge mult 3
  eq(comboDamage({ weapon: 'rpg', move: 'L1' }), '25 (blast 60)');  // shot 25 with blast 60
  eq(comboDamage({ weapon: 'dualKnife', move: 'X3' }), '30');       // 6 hits of 5
  eq(comboDamage({ weapon: 'axe', move: 'H3' }), '125');
});

test('LINKS: 14 swaps, each opening caused and cashed', () => {
  const all = Object.values(LINKS).reduce((n, o) => n + Object.keys(o).length, 0);
  eq(all, 14);
  for (const o of LINK_OPENINGS) {
    ok(openingCauses(o).length > 0, `causes ${o}`);
    ok(openingCashers(o).length > 0, `cashers ${o}`);
  }
  eq(openingCashers('dazed').length, 4);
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
test('key numbers: each weapon has its place in the deck order, 1 to 7', () => {
  WEAPON_ORDER.forEach((w, i) => eq(keyOf(w), String(i + 1), w));
  eq(keyOf('rpg'), '4');
  eq(keyOf('axe'), '7');
});
test('the held weapon is marked, and only it; finished weapons are marked too', () => {
  const s = cardStates('bow', ['rpg']);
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
