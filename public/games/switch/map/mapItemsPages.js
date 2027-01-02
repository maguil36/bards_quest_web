// mapItemsPages.js: the Sylladex and Strife Portfolio pages of the character window's areas (mapStatsAreas.js). Plain DOM
// built with createElement and textContent; looks from css/switch-stats.css and css/switch-strife.css.
import { strifeCards, strifeDeck } from './mapStrife.js';
import { el, strifePortfolioEl, canChooseStart } from './mapStrifeUI.js';
import { weaponFacts, weaponAbilityText, jujuAbilityText } from './mapStrifeAbilities.js';
import { weaponInfo } from './mapItems.js';
import { sylladexPageFor } from './sylladex/ui/index.js';
import { fillPlain, TOUCH } from '../gameKeys.js';

// Sylladex page: the character's fetch-modus page (map/sylladex/ui/index.js). `ui` is the character window (its
// updateStatsModal re-renders the window after an action).
export function sylladexPageEl(ui, gs, char) {
  const page = sylladexPageFor(char.id);
  if (!page) return el('div', 'items-page items-sylladex');
  return page(ui, gs, char, { rerender: () => ui.updateStatsModal?.() });
}

// The specibus ability line: the kind's one shared weapon ability when all its weapons have the same line, else a note
// (there is no ability data for a kind itself).
function kindAbilityText(card) {
  const lines = [...new Set(card.weapons.map((id) => weaponAbilityText(id)))];
  return lines.length === 1 ? lines[0] : 'Each weapon of this kind has its own ability.';
}

// Strife Portfolio page (597 x 357, two columns). Left: the portfolio art, scaled to fit (click, or Up/Down + Space/Enter,
// picks the start weapon). Right: Holding, the strife specibus the held weapon is in (kind and ability), the held weapon
// (name and power), and at the bottom the JUJU box (the JUJU tag and its ability), blank when the weapon is not a JUJU.
export function strifePageEl(gs, char, { onPick } = {}) {
  const page = el('div', 'pf-page');
  const left = el('div', 'pf-left');
  const folio = el('div', 'pf-folio');
  folio.append(strifePortfolioEl(gs, char.id, { onPick }));
  left.append(folio);
  if (canChooseStart(gs, char.id)) left.append(el('div', 'pf-hint', fillPlain(TOUCH ? `Tap a card to choose what ${char.name} starts a strife with.` : `Click a card, or use Up/Down and {interact}, to choose what ${char.name} starts a strife with.`)));

  const { start } = strifeDeck(gs, char.id);
  const held = weaponFacts(start);
  const info = weaponInfo(start);
  const card = strifeCards(gs, char.id).find((c) => c.weapons.includes(start));

  const right = el('section', 'pf-right');
  right.append(el('div', 'pf-heading', 'Holding'));
  const specibus = el('div', 'pf-box pf-specibus');
  specibus.append(el('div', 'pf-label', 'Strife specibus'), el('div', 'pf-kind', card?.label || ''), el('div', 'pf-text', card ? kindAbilityText(card) : ''));
  const weapon = el('div', 'pf-box pf-weapon');
  weapon.append(el('div', 'pf-label', 'Weapon'), el('div', 'pf-name', held.name), el('div', 'pf-power', held.power != null ? `Power ${held.power}` : 'No power'));
  right.append(specibus, weapon);

  // The JUJU box: with no border or text when the weapon is not a JUJU.
  const juju = el('div', info?.juju ? 'pf-juju is-on' : 'pf-juju');
  if (info?.juju) juju.append(el('span', 'sw-juju', 'JUJU'), el('div', 'pf-text', jujuAbilityText(start)));
  right.append(juju);

  page.append(left, right);
  return page;
}
