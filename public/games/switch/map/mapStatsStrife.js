// mapStatsStrife.js: the Strife Options area of the character window (E), full width. Called from areaContentEl in
// map/mapStatsAreas.js. Styles: css/switch-stats-strife.css. No inline style attributes (CSP): CSSOM only.
// The option art is the battle's (battle/battleUIPanels.js renderMainMenu): same images, size and ANTHEM charge fill.
// Hovering or focusing an option shows its name, category and tooltip in the description bar at the bottom of the area.
import { STRIFE_OPTIONS, STRIFE_CATEGORIES } from '../battle/battleCombatData.js';
import { el } from './mapStrifeUI.js';
import { TOUCH } from '../gameKeys.js';

const ART_BASE = '/games/switch/images/battleUI/strife_options/';
const HINT = TOUCH ? 'Tap an option to see what it does' : 'Hover an option to see what it does';

// ui: the MapCharacterStatsUI (ui.gameState). Returns a fresh element.
export function strifeAreaEl(ui, characterId) {
  const wrap = el('div', 'stats-area stats-area-strife');
  const options = STRIFE_OPTIONS[characterId] || [];
  const grid = el('div', 'strife-grid');
  const desc = el('div', 'strife-desc');
  const descTitle = el('div', 'strife-desc-title');
  const descText = el('div', 'strife-desc-text');
  desc.append(descTitle, descText);

  const showHint = () => {
    descTitle.textContent = '';
    descText.textContent = options.length ? HINT : 'No strife options.';
  };
  const showOption = (o) => {
    const cat = STRIFE_CATEGORIES[o.category]?.name || '';
    descTitle.textContent = `${o.name}${cat ? ` — ${cat}` : ''}`;
    descText.textContent = o.tooltip || '';
  };

  options.forEach((o) => {
    const btn = el('button', 'strife-btn');
    btn.type = 'button';
    btn.dataset.action = o.id;
    if (o.id === 'anthem') {
      const charge = ui.gameState?.characters?.[characterId]?.fraymotifCharge || 0;
      const pct = Math.min(100, (charge / 1000) * 100);
      const art = el('div', 'strife-anthem-art');
      const grey = el('img', 'strife-art strife-anthem-grey');
      grey.src = `${ART_BASE}${o.id}.png`;
      grey.alt = '';
      const color = el('img', 'strife-art strife-anthem-color');
      color.src = `${ART_BASE}${o.id}.png`;
      color.alt = '';
      color.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
      art.append(grey, color);
      btn.append(art);
    } else {
      const img = el('img', 'strife-art');
      img.src = `${ART_BASE}${o.id}.png`;
      img.alt = '';
      img.onerror = () => {
        const label = el('div', 'strife-label', `>${o.name.toUpperCase()}`);
        const catColor = STRIFE_CATEGORIES[o.category]?.color;
        if (catColor) label.style.borderColor = catColor;
        img.replaceWith(label);
      };
      btn.append(img);
    }
    btn.addEventListener('mouseenter', () => showOption(o));
    btn.addEventListener('focus', () => showOption(o));
    btn.addEventListener('mouseleave', showHint);
    btn.addEventListener('blur', showHint);
    grid.append(btn);
  });

  showHint();
  wrap.append(grid, desc);
  return wrap;
}
