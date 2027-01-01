// strifeDeck.js: her strife portfolio on the HUD, bottom left. The same frame and cards as the deck window
// (deckFolio.js), scaled to the HUD's size. The held weapon is raised and lit, the others dimmed; keys 1-8 on the
// cards and chips; a weapon that is out of ammo or stuck in someone is crossed out, and only then is there an eighth card, her hands; above the frame, the weapon's name, its shots left (bow, RPG) and the five flow pips. Reads the
// world, never changes it.
import * as RANGED from '../data/ranged.js';
import { HAND } from '../data/weapons.js';
import { WEAPON_NAMES, CARDS } from './deckData.js';
import { createFolio } from './deckFolio.js';
import { el } from '../../shared/dom.js';

const FLOW_MAX = 5;

// Writes a value only when it differs from the last one written to that slot.
export function put(cache, key, node, fn, value) {
  if (cache[key] === value) return;
  cache[key] = value;
  fn(node, value);
}

// The portfolio's scale for a HUD this wide: 0.42 at 680 px, 0.62 at 1500 px, kept between 0.34 and 0.7.
export function deckScale(width) {
  const s = 0.42 + ((width || 680) - 680) * (0.2 / 820);
  return Math.round(Math.min(0.7, Math.max(0.34, s)) * 1000) / 1000;
}

// The shots text for a weapon: { text: '9 / 12', empty } when it has ammo and the player has a count, else null.
// maxTable is data/ranged.js AMMO (it may be missing: then no weapon shows shots).
export function ammoView(player, weapon, maxTable = RANGED.AMMO) {
  const max = maxTable && maxTable[weapon];
  const ammo = player && player.ammo;
  if (max == null || !ammo || ammo[weapon] == null) return null;
  const left = Math.max(0, Math.floor(ammo[weapon]));
  return { text: `${left} / ${max}`, empty: left === 0 };
}

// The lit flow pips: player.flow, 0 to FLOW_MAX (missing = 0).
export function flowCount(player) {
  return Math.max(0, Math.min(FLOW_MAX, Math.floor((player && player.flow) || 0)));
}

// Which cards are marked: the held weapon, the weapons the running fraymotif has finished (doneIds), and those she has not got (goneIds).
export function cardStates(heldWeapon, doneIds = [], goneIds = []) {
  const states = {};
  for (const w of CARDS) states[w] = { held: w === heldWeapon, done: doneIds.includes(w), gone: goneIds.includes(w) };
  return states;
}

// The same list of ids in the same order.
const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// parent: the HUD's bottom-left box. Returns { update(heldWeapon, doneIds, player, goneIds), dispose() }.
export function createStrifeDeck(parent) {
  const root = el('div', 'bk-deck');
  const head = el('div', 'bk-deck-head');
  const name = el('div', 'bk-deck-name', '');
  const ammo = el('div', 'bk-deck-ammo', '');   // empty text hides it (CSS :empty)
  const pips = el('div', 'bk-flow');
  const pipNodes = [];
  for (let i = 0; i < FLOW_MAX; i++) {
    const pip = el('span', 'bk-pip');
    pips.append(pip);
    pipNodes.push(pip);
  }
  head.append(name, ammo, pips);

  const frame = el('div', 'bk-deck-frame');
  const folio = createFolio(() => {}, { keys: true });   // no picking here: the HUD does not take the mouse
  frame.append(folio.node);
  root.append(head, frame);
  parent.append(root);

  // The cards and chips by weapon, for the held and done marks.
  const marked = {};
  folio.node.querySelectorAll('[data-weapon]').forEach((node) => {
    const w = node.dataset.weapon;
    (marked[w] = marked[w] || []).push(node);
  });

  // The scale is set from the HUD's width: on the first update (the box is attached by then) and on resize.
  const scaleToHud = () => {
    const host = parent.parentElement;
    root.style.setProperty('--folio-scale', String(deckScale((host && host.clientWidth) || window.innerWidth)));
  };
  let scaled = false;
  window.addEventListener('resize', scaleToHud);

  // Every card and chip with the keys its marks are cached under, made once here.
  const markList = [];
  for (const w of CARDS) {
    for (const node of marked[w] || []) {
      markList.push({ w, node, held: `held-${w}-${node.tagName}`, done: `done-${w}-${node.tagName}`, gone: `gone-${w}-${node.tagName}` });
    }
  }

  const cache = {};
  let held = null;
  let seen = null;   // the held weapon and the lists the marks were last written for
  return {
    update(heldWeapon, doneIds = [], player = null, goneIds = []) {
      if (!scaled) { scaled = true; scaleToHud(); }
      put(cache, 'hand', folio, (f, on) => f.deal(on), goneIds.length > 0 || heldWeapon === HAND);
      put(cache, 'name', name, (n, t) => { n.textContent = t; }, WEAPON_NAMES[heldWeapon] || heldWeapon || '');

      const shots = ammoView(player, heldWeapon);
      put(cache, 'ammo', ammo, (n, t) => { n.textContent = t; }, shots ? shots.text : '');
      put(cache, 'ammoEmpty', ammo, (n, on) => { n.classList.toggle('is-empty', on); }, !!(shots && shots.empty));

      const lit = flowCount(player);
      put(cache, 'flowZero', pips, (n, on) => { n.classList.toggle('is-zero', on); }, lit === 0);
      pipNodes.forEach((pip, i) => put(cache, `pip${i}`, pip, (n, on) => { n.classList.toggle('is-on', on); }, i < lit));

      // The marks only change when the held weapon or one of the lists does, so the cards are walked only then.
      if (!seen || seen.held !== heldWeapon || !sameList(seen.done, doneIds) || !sameList(seen.gone, goneIds)) {
        seen = { held: heldWeapon, done: doneIds.slice(), gone: goneIds.slice() };
        for (const m of markList) {
          put(cache, m.held, m.node, (n, on) => { n.classList.toggle('is-held', on); }, m.w === heldWeapon);
          put(cache, m.done, m.node, (n, on) => { n.classList.toggle('bk-done', on); }, doneIds.includes(m.w));
          put(cache, m.gone, m.node, (n, on) => { n.classList.toggle('bk-gone', on); }, goneIds.includes(m.w));
        }
      }
      // A swap: the card that came up slides in from the left for a moment.
      if (heldWeapon !== held) {
        held = heldWeapon;
        for (const node of marked[heldWeapon] || []) {
          node.classList.remove('bk-enter');
          void node.offsetWidth;
          node.classList.add('bk-enter');
        }
      }
    },
    dispose() {
      window.removeEventListener('resize', scaleToHud);
      root.remove();
    }
  };
}
