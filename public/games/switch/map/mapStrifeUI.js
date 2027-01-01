// mapStrifeUI.js: DOM shared by the Items and Alchemizer windows. The strife portfolio (the weapon
// a character starts a strife with; drawn by mapStrifeFolio.js), captchalogue cards for items, kit items, axes and grist, and grist chips. Plain
// DOM built with createElement and textContent. Looks come only from the classes in css/switch-strife.css.
import { strifeFolioEl } from './mapStrifeFolio.js';
import { el } from '../../shared/dom.js';

// Characters whose start weapon the player can choose (GameState.setStartingWeapon).
const CHOOSE_CHARACTERS = ['isabela', 'alexis'];

export { el };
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
