// deckWindow.js: the I window. A paused overlay in the game, styled as the Switch game's character window (640 x 480 stage,
// css/switch-stats.css and switch-stats-portfolio.css, copied to deckWindow.css). Tabs: STRIFE DECK (the portfolio and
// HOLDING), COMBOS and LINKS. Picking a weapon here only changes what is shown; the fight is not touched.
// main.js owns the pause and the pointer lock; this file draws, and reports a close through onClose(byClick).
import { WEAPON_ORDER } from '../data/weapons.js';
import { LINK_EXPLAINER, LINK_OPENINGS, WEAPON_NAMES, weaponFacts, comboRows, openingCauses, openingCashers } from './deckData.js';
import { createFolio } from './deckFolio.js';
import { inputIcons } from './comboIcons.js';
import { el, weaponImg } from './strifeCard.js';
import { OPENINGS } from '../data/links.js';

const TABS = [['strife', 'STRIFE DECK'], ['combos', 'COMBOS'], ['links', 'LINKS']];
const STAGE_W = 640, STAGE_H = 480;

const row = (label, value) => {
  const r = el('div', 'bk-pf-row');
  r.append(el('div', 'bk-pf-label', label));
  if (typeof value === 'string') r.append(el('div', 'bk-pf-value', value));
  else r.append(value);
  return r;
};
const list = (items) => {
  const box = el('div', 'bk-pf-value');
  if (!items.length) box.textContent = 'Nothing';
  items.forEach((t) => box.append(el('div', 'bk-pf-item', t)));
  return box;
};
// Items grouped under their weapon, one line per weapon: 'Whip: Metronome, Heavy'.
const groupBy = (items, key, label) => {
  const groups = new Map();
  for (const it of items) { const k = key(it); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(label(it)); }
  return [...groups].map(([k, names]) => `${WEAPON_NAMES[k]}: ${names.join(', ')}`);
};
// The same items on one wrapped line, for the LINKS page.
const inline = (items) => el('div', 'bk-pf-value bk-pf-inline', items.length ? items.join('  ·  ') : 'Nothing');

// The HOLDING column for one weapon.
function holdingCol(w) {
  const f = weaponFacts(w);
  const right = el('section', 'bk-pf-right');
  right.append(el('div', 'bk-pf-heading', 'Holding'));
  const head = el('div', 'bk-pf-box');
  head.append(el('div', 'bk-pf-name', f.name), el('div', 'bk-pf-text', f.purpose));
  const stats = el('div', 'bk-pf-box bk-pf-stats');
  stats.append(
    row('Speed', f.speed),
    row('Reach', f.reach),
    row('Enemies hit', f.targets),
    row('Attacks', f.attack),
    row('Opens', list(f.opens)),
    row('Links from', list(f.linksFrom.map((l) => `${l.opening}: ${l.name}`)))
  );
  right.append(head, stats);
  return right;
}

// The COMBOS page for one weapon: name, drawn inputs, text and damage, one row each.
function combosPage(w, gamepad) {
  const page = el('div', 'bk-pf-scroll');
  page.append(el('div', 'bk-pf-heading', `Combos: ${WEAPON_NAMES[w]}`));
  for (const c of comboRows(w)) {
    const r = el('div', 'bk-cb-row');
    const left = el('div', 'bk-cb-main');
    const head = el('div', 'bk-cb-head');
    head.append(el('div', 'bk-cb-name', c.name), inputIcons(c.inputs, gamepad));
    left.append(head, el('div', 'bk-cb-text', c.text));
    r.append(left, el('div', 'bk-cb-dmg', `Damage ${c.damage}`));
    page.append(r);
  }
  return page;
}

// The LINKS page: one sentence, then each opening with what causes it and what cashes it.
function linksPage() {
  const page = el('div', 'bk-pf-scroll');
  page.append(el('div', 'bk-pf-explain', LINK_EXPLAINER));
  const grid = el('div', 'bk-ln-grid');
  page.append(grid);
  for (const o of LINK_OPENINGS) {
    const sec = el('div', 'bk-ln-sec');
    sec.append(el('div', 'bk-ln-head', OPENINGS[o].label));
    // Grouped by weapon: the weapon once, then its moves.
    const causes = groupBy(openingCauses(o), (c) => c.weapon, (c) => c.name);
    const cashers = openingCashers(o).map((c) => `${WEAPON_NAMES[c.weapon]}: ${c.name}`);
    sec.append(row('Caused by', inline(causes)), row('Cashed by', inline(cashers)));
    grid.append(sec);
  }
  return page;
}

// Scales the 640 x 480 stage to fit the page, never above 1:1 (the Switch window's size).
function fit(box, root) {
  const s = Math.min(1, (root.clientWidth * 0.97) / STAGE_W, (root.clientHeight * 0.94) / STAGE_H) || 1;
  box.style.transform = `scale(${s})`;
}

export function createDeckWindow(parent, { onClose = () => {} } = {}) {
  const root = el('div', 'bk-deckwin');
  root.style.display = 'none';
  const scrim = el('div', 'bk-deckwin-scrim');
  const box = el('div', 'bk-deckwin-box');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Strife deck');

  // Header: the close tab on the left, the title on the right, the grey strip with the tabs under it.
  const head = el('div', 'bk-deckwin-head');
  const close = el('button', 'bk-deckwin-close', '< Close (I)');
  close.type = 'button';
  const title = el('div', 'bk-deckwin-title');
  title.append(el('div', 'bk-deckwin-name', 'Strife deck'), el('div', 'bk-deckwin-sub', 'Click a weapon, or Left and Right to look'));
  head.append(close, title);
  const tabBar = el('div', 'bk-deckwin-tabs');
  const tabBtns = {};
  for (const [id, label] of TABS) {
    const b = el('button', 'bk-deckwin-tab', label);
    b.type = 'button';
    b.addEventListener('click', (e) => { e.stopPropagation(); setTab(id); });
    tabBtns[id] = b;
    tabBar.append(b);
  }
  const body = el('div', 'bk-deckwin-body');
  box.append(head, tabBar, body);
  root.append(scrim, box);
  parent.append(root);

  let tab = 'strife';
  let held = null;
  let picked = null;
  let gamepad = false;
  let isOpen = false;

  const folio = createFolio((w) => pick(w));
  const folioWrap = el('div', 'bk-pf-folio');
  folioWrap.append(folio.node);
  const hint = el('div', 'bk-pf-hint', 'Click a card, or Left and Right, to look at a weapon. Looking does not swap it in the fight.');
  const left = el('section', 'bk-pf-left');
  left.append(folioWrap, hint);
  const page = el('div', 'bk-pf-page');
  body.append(page);

  // The weapon chips over the COMBOS page: which weapon the combos are for.
  function chipStrip() {
    const strip = el('div', 'bk-cb-strip');
    for (const w of WEAPON_ORDER) {
      const chip = el('button', `bk-folio-slot${w === held ? ' is-held' : ''}${w === picked ? ' is-focus' : ''}`);
      chip.type = 'button';
      chip.title = WEAPON_NAMES[w];
      chip.append(weaponImg(w));
      chip.addEventListener('click', (e) => { e.stopPropagation(); pick(w); });
      strip.append(chip);
    }
    return strip;
  }

  function render() {
    if (!isOpen) return;
    for (const [id, b] of Object.entries(tabBtns)) {
      b.classList.toggle('is-active', id === tab);
    }
    folio.refresh(held, picked);
    page.replaceChildren();
    page.classList.toggle('is-wide', tab !== 'strife');
    if (tab === 'strife') {
      page.append(left, holdingCol(picked));
    } else if (tab === 'combos') {
      const wide = el('div', 'bk-cb-wrap');
      wide.append(chipStrip(), combosPage(picked, gamepad));
      page.append(wide);
    } else {
      page.append(linksPage());
    }
  }

  function setTab(id) {
    tab = id;
    render();
  }
  function pick(w) {
    if (!w || w === picked) return;
    picked = w;
    render();
  }
  function step(dir) {
    const i = WEAPON_ORDER.indexOf(picked);
    pick(WEAPON_ORDER[(i + dir + WEAPON_ORDER.length) % WEAPON_ORDER.length]);
  }

  // Keys while open: Left and Right step, 1-7 pick. (I and Esc close: main.js routes those.)
  function onKey(e) {
    if (e.code === 'ArrowLeft') { e.preventDefault(); step(-1); return; }
    if (e.code === 'ArrowRight') { e.preventDefault(); step(1); return; }
    const m = /^Digit([1-7])$/.exec(e.code);
    if (m) { e.preventDefault(); pick(WEAPON_ORDER[Number(m[1]) - 1]); }
  }

  const doClose = (byClick) => { if (isOpen) onClose(byClick); };
  close.addEventListener('click', (e) => { e.stopPropagation(); doClose(true); });
  scrim.addEventListener('click', () => doClose(true));
  box.addEventListener('click', (e) => e.stopPropagation());

  return {
    open(heldWeapon, gamepadInUse = false) {
      held = heldWeapon;
      picked = heldWeapon;
      gamepad = !!gamepadInUse;
      tab = 'strife';
      isOpen = true;
      root.style.display = 'flex';
      root.classList.add('is-open');
      fit(box, root);
      window.addEventListener('keydown', onKey);
      render();
    },
    close() {
      isOpen = false;
      root.style.display = 'none';
      root.classList.remove('is-open');
      window.removeEventListener('keydown', onKey);
    },
    // The weapon in hand: gold in the portfolio, and the page it opens on.
    setHeld(w) { if (w !== held) { held = w; render(); } },
    // Gamepad steps and weapon numbers, from the controller (main.js passes them on).
    press(name) {
      if (name === 'weaponNext') step(1);
      else if (name === 'weaponPrev') step(-1);
      else { const m = /^weapon([1-7])$/.exec(name || ''); if (m) pick(WEAPON_ORDER[Number(m[1]) - 1]); }
    },
    setDevice(pad) { if (!!pad !== gamepad) { gamepad = !!pad; render(); } },
    fit() { fit(box, root); },
    get isOpen() { return isOpen; },
    get picked() { return picked; },
    dispose() { window.removeEventListener('keydown', onKey); root.remove(); }
  };
}
