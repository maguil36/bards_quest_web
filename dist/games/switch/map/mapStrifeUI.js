// mapStrifeUI.js: DOM shared by the Items and Alchemizer windows. The strife portfolio (the weapon
// a character starts a strife with; drawn by mapStrifeFolio.js), captchalogue cards for items, kit items, axes and grist, and grist chips. Plain
// DOM built with createElement and textContent. Looks come only from the classes in css/switch-strife.css.
import { strifeFolioEl } from './mapStrifeFolio.js';
import { formatGristAmount, formatGristShort } from './mapGrist.js';

// Characters whose start weapon the player can choose (GameState.setStartingWeapon).
const CHOOSE_CHARACTERS = ['isabela', 'alexis'];

export const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

const img = (src) => {
  const node = document.createElement('img');
  node.src = src;
  node.alt = '';
  node.draggable = false;
  return node;
};

// True when the character can pick the weapon they start with and has more than one to pick from.
export function canChooseStart(gameState, charId) {
  return CHOOSE_CHARACTERS.includes(charId) && (gameState.getWeaponDeck(charId) || []).length > 1;
}

// The strife portfolio of the Items window: the website's open rage folio (map/mapStrifeFolio.js), always open at 1:1.
// Clicking a weapon (when the character can choose) calls gameState.setStartingWeapon, then onPick() so the caller can
// re-render.
export function strifePortfolioEl(gameState, charId, { onPick } = {}) {
  const can = canChooseStart(gameState, charId);
  const pick = (id) => {
    if (!can) return;
    gameState.setStartingWeapon(charId, id);
    onPick?.(id);
  };
  return strifeFolioEl(gameState, charId, { can, onPick: pick });
}

// A small Homestuck captchalogue card. `iconSrc` shows a picture, else `label` (2 letters) is shown big.
// `juju` adds the JUJU tag, `count` a "x2" badge, `accent` (a potion's accent id) a coloured top band, `empty` a card
// back. Drag or click handlers are added by the caller; the root is the only element.
export function captchaCardEl({ label, iconSrc, name, code, juju, count, accent, empty } = {}) {
  const root = el('div', `captcha-card${empty ? ' is-empty' : ''}`);
  if (empty) return root;
  if (accent) root.append(el('div', `captcha-band captcha-band--${accent}`));
  const art = el('div', 'captcha-art');
  if (iconSrc) art.append(img(iconSrc));
  else art.append(el('span', 'captcha-label', label || ''));
  root.append(art);
  if (name) root.append(el('div', 'captcha-name', name));
  if (juju) root.append(el('span', 'sw-juju', 'JUJU'));
  if (count) root.append(el('span', 'captcha-count', `x${count}`));
  if (code) root.append(el('div', 'captcha-code', code));
  return root;
}

// A grist type as a compact chip: icon over the short count. The full amount is in the title. Shows one player's cache.
export function gristChipEl(gameState, type, charId) {
  const n = gameState.getGrist(type.id, charId);
  const chip = el('div', `grist-chip${n === 0 ? ' is-zero' : ''}`);
  chip.title = `${type.name}: ${formatGristAmount(n)}`;
  chip.append(img(type.icon), el('span', 'grist-count', formatGristShort(n)));
  return chip;
}
