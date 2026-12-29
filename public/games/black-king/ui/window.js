// window.js: the STATS window, the Switch game's character window (640 x 480 stage, the Sburb frame): a tab with the
// back arrow and her head, the party toolbar, her name and the page's line, and the seven pages as tabs. The pages
// are ui/pages/*.js; this file knows nothing else about them. Scaled by the menu (--fit). Pointer events pass through
// its empty space.
import { PAGES } from './pageData.js';
import { WEAPON_ORDER } from '../data/weapons.js';
import { createNav } from './nav.js';
import { el, img } from './strifeCard.js';
import * as stats from './pages/stats.js';
import * as strife from './pages/strife.js';
import * as fraymotifs from './pages/fraymotifs.js';
import * as sylladex from './pages/sylladex.js';
import * as portfolio from './pages/portfolio.js';
import * as grist from './pages/grist.js';
import * as quests from './pages/quests.js';

const MODS = { stats, strife, fraymotifs, sylladex, portfolio, grist, quests };
const ARROW = new URL('../../switch/images/sburb/ui/tab-arrow.png', import.meta.url).href;
const FACE = new URL('../../switch/images/characters/alexis/talk_1.png', import.meta.url).href;
const TOOL = new URL('../../switch/images/sburb/ui/tool-btn.png', import.meta.url).href;
const TOOL_ON = new URL('../../switch/images/sburb/ui/tool-active.png', import.meta.url).href;

// parent: the element the window goes into. onBack(byClick): the back tab. onPage(id): a page was shown.
export function createWindow(parent, { getWorld, quests, onBack = () => {}, onPage = () => {} } = {}) {
  const root = el('div', 'bk-win');
  root.style.display = 'none';
  const box = el('div', 'bk-win-box');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Stats');

  // Header: the back tab (the arrow and her head, no text), the party toolbar (decoration), her name and the page's line.
  const head = el('div', 'bk-win-head');
  const back = el('button', 'bk-win-back');
  back.type = 'button';
  back.dataset.nav = 'back';
  back.append(img(ARROW, 'bk-win-arrow'), img(FACE, 'bk-win-face'));
  back.addEventListener('click', (e) => { e.stopPropagation(); onBack(true); });
  const tool = el('div', 'bk-win-tool');
  tool.style.backgroundImage = `url('${TOOL}')`;
  const toolOn = el('div', 'bk-win-tool-on');
  toolOn.style.backgroundImage = `url('${TOOL_ON}')`;
  tool.append(img(FACE, 'bk-win-tool-face'), toolOn);
  const title = el('div', 'bk-win-title');
  const name = el('div', 'bk-win-name', 'Alexis');
  const about = el('div', 'bk-win-about');
  title.append(name, about);
  head.append(back, tool, title);

  // The page tabs: the key in a small box, then the name.
  const tabBar = el('div', 'bk-win-tabs');
  const tabBtns = {};
  PAGES.forEach((pg, i) => {
    const b = el('button', 'bk-win-tab');
    b.type = 'button';
    b.dataset.nav = `tab-${pg.id}`;
    b.append(el('kbd', 'bk-win-key', String(i + 1)), pg.tab);
    b.addEventListener('click', (e) => { e.stopPropagation(); show(pg.id); });
    tabBtns[pg.id] = b;
    tabBar.append(b);
  });
  const pageBox = el('div', 'bk-win-page');
  const body = el('div', 'bk-win-body');
  body.append(pageBox);
  box.append(head, tabBar, body);
  root.append(box);
  parent.append(root);

  const nav = createNav(() => root);
  let pageId = 'stats';
  let picked = WEAPON_ORDER[0];
  let fromSettings = false;
  let gamepad = false;
  let isOpen = false;

  // What a page is given: the world, the picked weapon, the held one, the device, and what it may do.
  function ctxOf() {
    return {
      world: getWorld(),
      quests,
      weapon: picked,
      held: getWorld().player.weapon,
      pad: gamepad,
      pick(w) { if (!WEAPON_ORDER.includes(w)) return; picked = w; render(true); },
      redraw() { render(true); }
    };
  }

  // Draws the shown page. restore: the focus and the lists' places go back after the redraw.
  function render(restore) {
    if (!isOpen) return;
    for (const [id, b] of Object.entries(tabBtns)) b.classList.toggle('is-active', id === pageId);
    const pg = PAGES.find((p) => p.id === pageId);
    about.textContent = pg.about;
    // A list keeps its place when the same one is drawn again (data-scroll names it).
    const tops = new Map([...pageBox.querySelectorAll('[data-scroll]')].map((n) => [n.dataset.scroll, n.scrollTop]));
    pageBox.replaceChildren(MODS[pageId].draw(ctxOf()));
    if (!restore) return;
    for (const n of pageBox.querySelectorAll('[data-scroll]')) n.scrollTop = tops.get(n.dataset.scroll) || 0;
    nav.restore();
  }

  function show(id) {
    if (!MODS[id]) return;
    if (MODS[pageId] && MODS[pageId].leave) MODS[pageId].leave();
    pageId = id;
    render(false);
    onPage(id);
  }

  // The first focus of a page: the picked weapon in the portfolio, else its tab.
  function focusPage() {
    if (!nav.focus(`folio-${picked}`)) nav.focus(`tab-${pageId}`);
  }

  return {
    // The window on a page, from the panel (fromSettings) or from the fight.
    open(id = pageId, o = {}) {
      fromSettings = !!o.fromSettings;
      gamepad = !!o.gamepad;
      picked = WEAPON_ORDER.includes(o.weapon) ? o.weapon : getWorld().player.weapon;
      back.title = fromSettings ? 'Back to settings' : 'Back to the fight';
      back.setAttribute('aria-label', back.title);
      isOpen = true;
      root.style.display = 'flex';
      show(id);
      focusPage();
    },
    close() {
      if (MODS[pageId] && MODS[pageId].leave) MODS[pageId].leave();
      isOpen = false;
      root.style.display = 'none';
      nav.clear();
    },
    // The page before (-1) or after (+1), wrapping.
    step(dir) {
      const i = PAGES.findIndex((p) => p.id === pageId);
      show(PAGES[(i + dir + PAGES.length) % PAGES.length].id);
      focusPage();
    },
    show(id) { show(id); focusPage(); },
    // Esc or B: a page closes what it has open first (the modus guide). False when there was nothing.
    back() { return !!(MODS[pageId].back && MODS[pageId].back()); },
    setDevice(pad) { if (!!pad !== gamepad) { gamepad = !!pad; render(true); } },
    redraw() { render(true); },
    nav,
    get page() { return pageId; },
    get isOpen() { return isOpen; }
  };
}
