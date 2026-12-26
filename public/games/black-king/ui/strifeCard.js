// strifeCard.js: one strife card, the Switch game's card (css/switch-strife.css .sf-card, copied to deck.css as .bk-card).
// The kind picture in the card's window, the weapon's art in the side slot, the kind word under it.
import { KIND_LABEL, KIND_ICON, WEAPON_NAMES } from './deckData.js';

export const RAGE = new URL('../../../images/rage/', import.meta.url).href;

export const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};
export const img = (src, cls) => {
  const node = el('img', cls);
  node.src = src;
  node.alt = '';
  node.draggable = false;
  return node;
};

// A card for one weapon. Each kind holds one weapon here, so the side slot shows it.
export function cardNode(weapon) {
  const kind = KIND_LABEL[weapon];
  const node = el('div', 'bk-card');
  const win = el('div', 'bk-card-window');
  win.append(img(RAGE + KIND_ICON[weapon]));
  const side = el('div', 'bk-card-side');
  side.append(img(`${RAGE}weapons/${weapon}.webp`));
  node.append(win, side, el('div', `bk-card-label${kind.length > 6 ? ' is-long' : ''}`, kind));
  node.title = `${WEAPON_NAMES[weapon]} (${kind}kind)`;
  return node;
}

// The weapon's art on its own (the strip chips).
export function weaponImg(weapon) {
  return img(`${RAGE}weapons/${weapon}.webp`);
}
