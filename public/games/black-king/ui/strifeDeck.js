// strifeDeck.js: her strife deck on the HUD, bottom left. Seven strife cards in an overlapping row, the held one raised and
// bright, the others a little dimmed. Keys 1-7 on the cards, the weapon's name above, and the fraymotif stripe on a card
// the running fraymotif has finished. Reads the world, never changes it.
import { WEAPON_ORDER } from '../data/weapons.js';
import { WEAPON_NAMES, DECK_CAPTION } from './deckData.js';
import { cardNode, el } from './strifeCard.js';

// Writes a value only when it differs from the last one written to that slot.
function put(cache, key, node, fn, value) {
  if (cache[key] === value) return;
  cache[key] = value;
  fn(node, value);
}

// parent: the HUD's bottom-left box. Returns { update(heldWeapon, doneIds, dt), dispose() }.
export function createStrifeDeck(parent) {
  const root = el('div', 'bk-deck');
  const name = el('div', 'bk-deck-name', '');
  const row = el('div', 'bk-deck-row');
  const cards = WEAPON_ORDER.map((w, i) => {
    const node = cardNode(w);
    node.classList.add('bk-hud-card');
    node.style.setProperty('--i', String(i));
    node.append(el('span', 'bk-card-key', String(i + 1)));
    node.append(el('span', 'bk-card-cap', DECK_CAPTION[w]));
    row.append(node);
    return node;
  });
  root.append(name, row);
  parent.append(root);

  const cache = {};
  let held = null;
  return {
    update(heldWeapon, doneIds = []) {
      put(cache, 'name', name, (n, t) => { n.textContent = t; }, WEAPON_NAMES[heldWeapon] || heldWeapon || '');
      WEAPON_ORDER.forEach((w, i) => {
        put(cache, `on${i}`, cards[i], (n, on) => { n.classList.toggle('bk-on', on); }, w === heldWeapon);
        put(cache, `done${i}`, cards[i], (n, on) => { n.classList.toggle('bk-done', on); }, doneIds.includes(w));
      });
      // A swap: the card that came up slides in from the left for a moment.
      if (heldWeapon !== held) {
        held = heldWeapon;
        const i = WEAPON_ORDER.indexOf(heldWeapon);
        if (i >= 0) {
          const card = cards[i];
          card.classList.remove('bk-enter');
          void card.offsetWidth;
          card.classList.add('bk-enter');
        }
      }
    },
    dispose() { root.remove(); }
  };
}
