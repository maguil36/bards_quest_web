// mapStatsPortfolio.js: the Strife Portfolio area of the character window (E), full width. Called from areaContentEl in
// map/mapStatsAreas.js. Styles: css/switch-stats-portfolio.css. No inline style attributes (CSP): CSSOM only.
// The pick targets must stay `.strife-pick` elements with data-weapon (the focus keys in mapStatsAreas.js use them).
import { CHARACTERS } from './mapCharacters.js';
import { strifePageEl } from './mapItemsPages.js';

// ui: the MapCharacterStatsUI (ui.gameState). opts.onPick re-renders the window after a pick. Returns a fresh element.
export function portfolioAreaEl(ui, characterId, opts = {}) {
  return strifePageEl(ui.gameState, CHARACTERS[characterId], opts);
}
