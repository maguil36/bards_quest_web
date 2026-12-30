// sylladex.js: the Sylladex page, the Switch game's own binary and gate page for Alexis (map/sylladex/ui). It only
// looks: nothing here changes her deck (switchPages.js), and the cards and modus guides are the Switch game's.
import { withSwitch, hostEl } from '../switchPages.js';
import { cloneDeck } from '../../../switch/map/sylladex/binary.js';

export function draw(ctx) {
  return withSwitch(ctx, ({ sylladexPage, chars, gs }) => {
    // The deck as it is in the fight right now (sim/sylladex.js), a copy.
    Object.assign(gs.sylladexMetaFor('alexis'), cloneDeck(ctx.world.sylladex.deck));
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
