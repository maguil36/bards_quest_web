// sylladex.js: the Sylladex page, the Switch game's own binary and gate page for Alexis (map/sylladex/ui), on the deck she
// has in the fight: its buttons are the sim's (deckAction). The page reads a copy in the Switch stand-in (switchPages.js).
import { withSwitch, hostEl } from '../switchPages.js';
import { cloneDeck } from '../../../switch/map/sylladex/binary.js';
import { deckAction } from '../../sim/sylladex.js';

export function draw(ctx) {
  return withSwitch(ctx, ({ sylladexPage, chars, gs }) => {
    const s = ctx.world.sylladex;
    Object.assign(gs.sylladexMetaFor('alexis'), cloneDeck(s.deck), { pickupTo: s.pickupTo, log: s.log });
    gs.sylladexAction = (id, action, args) => deckAction(ctx.world, action, args);   // the page draws itself again after it
    const page = sylladexPage('alexis')(null, gs, chars.CHARACTERS.alexis, { rerender: () => ctx.redraw() });
    nameTargets(page);
    return hostEl(page);
  });
}

// For shared/nav.js: every redraw builds the page anew, so each target gets a name that stays the same (a slot its
// number, a hand's buttons their place, the rest their words), and the open modus guide covers the page.
function nameTargets(page) {
  const guide = page.querySelector('.syl-guide');
  const count = {};
  for (const n of page.querySelectorAll('button, [tabindex="0"]')) {
    const name = guide && guide.contains(n) ? `guide-${n.textContent}` : n.dataset.slot !== undefined ? `slot-${n.dataset.slot}`
      : n.closest('.syl-bin-hands') ? 'hands' : n.getAttribute('aria-label') || n.textContent;
    count[name] = (count[name] || 0) + 1;
    n.dataset.nav = `syl-${name}-${count[name]}`;
  }
  if (!guide) return;
  guide.dataset.cover = '';
  const tab = guide.querySelector('.syl-guide-tabs .is-chosen');
  if (tab) tab.dataset.on = '';
  guide.querySelector('.syl-guide-scroll').dataset.scroll = `guide-${tab ? tab.textContent : ''}`;
}

// Esc and B close an open modus guide first, as in the Switch game. True when there was one.
export function back() {
  return !!(window.SylladexGuide && window.SylladexGuide.escape());
}

// Leaving the page: its modus guide closes and the item tooltip goes (both are the Switch game's, outside the page).
export function leave() {
  back();
  document.querySelectorAll('.syl-item-tip').forEach((n) => { n.hidden = true; });
}
