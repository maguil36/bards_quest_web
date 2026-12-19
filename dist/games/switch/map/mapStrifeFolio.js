// mapStrifeFolio.js: the strife portfolio of the Items window, a copy of the website's open rage folio
// (src/components/StrifeSprite.astro, styles in public/styles/02-base-layout.css). Same frame image
// (StrifeportfolioFrame.webp, 474 x 328), same geometry constants, same diagonal card layout and clipping, drawn at 1:1
// and always open. Only the data differs: cards come from mapStrife.js strifeCards (same field mapping as
// mapStrifeBridge.js: { kind, weapons: [{ id, name }] }). Positions are set through the style object (CSSOM), never as
// style attributes. Looks come from css/switch-strife.css (.sf-folio and .sf-card-*: the site's .strife-folio and .strife-card-*, renamed because the game page also loads the site's styles.css).
import { weaponIcon, kindIcon, strifeCards, strifeDeck } from './mapStrife.js';
import { weaponInfo } from './mapItems.js';

// Frame geometry, in pixels of StrifeportfolioFrame.webp (identical to StrifeSprite.astro).
export const FRAME_W = 474;
export const FRAME_H = 328;
const STAGE = { x: 25, y: 22, w: 425, h: 237, leg: 72, step: 7 };
const POCKET = { x0: 154, every: 72 };
const STRIP = { x: 61, y: 286, every: 24, size: 21, slots: 16 };
const CARD = { w: 296, h: 376, tuck: 485 };

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};
const img = (src, cls) => {
  const node = el('img', cls);
  node.src = src;
  node.alt = '';
  node.draggable = false;
  return node;
};
const px = (node, left, top, width, height) => {
  node.style.left = `${left}px`;
  node.style.top = `${top}px`;
  if (width !== undefined) node.style.width = `${width}px`;
  if (height !== undefined) node.style.height = `${height}px`;
};

// The primary weapon's card first, the primary weapon first within it; the rest keep the deck order.
function ordered(cards, primary) {
  let first = null;
  const rest = [];
  cards.forEach((c) => {
    if (!first && c.weapons.some((w) => w.id === primary)) first = c;
    else rest.push(c);
  });
  if (!first) return cards.slice();
  const weapons = first.weapons.filter((w) => w.id === primary).concat(first.weapons.filter((w) => w.id !== primary));
  return [{ kind: first.kind, weapons }, ...rest];
}

function cardEl(card, width) {
  const node = el('div', 'sf-card');
  node.style.width = `${width}px`;
  const win = el('div', 'sf-card-window');
  win.append(img(kindIcon(card.kind)));
  node.append(win);
  card.weapons.slice(0, 3).forEach((w, i) => {
    const side = el('div', `sf-card-side sf-card-side--${i + 1}`);
    side.append(img(weaponIcon(w.id)));
    node.append(side);
  });
  node.append(el('div', `sf-card-label${card.kind.length > 6 ? ' is-long' : ''}`, card.kind));
  node.title = `${card.kind}kind: ${card.weapons.map((w) => w.name).join(', ')}`;
  return node;
}

// Where each card sits on the stage (frame pixels) and its size, for n cards (diagonal, tucked onto a pocket stripe).
function cardLayout(n) {
  const s = n <= 4 ? 0.355 : 0.27;
  const w = Math.round(CARD.w * s), h = Math.round(CARD.h * s);
  const spots = [];
  if (n === 1) {
    spots.push({ x: STAGE.x + (STAGE.w - w) / 2 - 20, y: STAGE.y + (STAGE.h - h) / 2 });
  } else {
    const pad = n <= 4 ? 58 : 40, padRight = n <= 4 ? 70 : 40, padY = n <= 4 ? 33 : 22;
    const xa = STAGE.x + pad, xb = STAGE.x + STAGE.w - w - padRight;
    const y0 = STAGE.y + padY, y1 = STAGE.y + STAGE.h - h - padY - (n <= 4 ? 1 : 0);
    for (let i = 0; i < n; i++) spots.push({ x: xa + i * (xb - xa) / (n - 1), y: i % 2 ? y1 : y0 });
  }
  return spots.map((p) => {
    const tuck = CARD.tuck * s;
    const k = Math.round((p.x + p.y + tuck - STAGE.y - POCKET.x0) / POCKET.every);
    const delta = POCKET.x0 + POCKET.every * k + STAGE.y - (p.x + p.y + tuck);
    const x = Math.round(p.x + delta / 2), y = Math.round(p.y + delta - Math.round(delta / 2));
    return { x, y, w, h, a: POCKET.x0 + POCKET.every * k };
  });
}

// The visible part of a card in its pocket: everything left of the stripe, a 7px staircase (card-local pixels).
function pocketClip(spot) {
  const pts = ['0px 0px'];
  const j0 = Math.floor((spot.y - STAGE.y) / STAGE.step), j1 = Math.floor((spot.y + spot.h - 1 - STAGE.y) / STAGE.step);
  for (let j = j0; j <= j1; j++) {
    const top = Math.max(STAGE.y + STAGE.step * j - spot.y, 0), bottom = Math.min(STAGE.y + STAGE.step * (j + 1) - spot.y, spot.h);
    const right = Math.max(0, Math.min(spot.a - STAGE.step * j - spot.x, spot.w));
    pts.push(`${right}px ${top}px`, `${right}px ${bottom}px`);
  }
  pts.push(`0px ${spot.h}px`);
  return `polygon(${pts.join(', ')})`;
}

// The stage's outline with its stepped corners (stage-local pixels): cards that reach a corner are cut off by it.
const STAGE_CLIP = (() => {
  const W = STAGE.w, H = STAGE.h, L = STAGE.leg, S = STAGE.step, pts = [];
  const cut = (r) => Math.max(0, L - S * Math.floor(r / S));
  const blocks = Math.ceil(L / S);
  for (let b = 0; b < blocks; b++) pts.push(`${W - cut(b * S)}px ${b * S}px`, `${W - cut(b * S)}px ${Math.min(L, b * S + S)}px`);
  pts.push(`${W}px ${L}px`, `${W}px ${H - L}px`);
  for (let b = blocks - 1; b >= 0; b--) pts.push(`${W - cut(b * S)}px ${H - Math.min(L, b * S + S)}px`, `${W - cut(b * S)}px ${H - b * S}px`);
  for (let b = 0; b < blocks; b++) pts.push(`${cut(b * S)}px ${H - b * S}px`, `${cut(b * S)}px ${H - Math.min(L, b * S + S)}px`);
  pts.push(`0px ${H - L}px`, `0px ${L}px`);
  for (let b = blocks - 1; b >= 0; b--) pts.push(`${cut(b * S)}px ${Math.min(L, b * S + S)}px`, `${cut(b * S)}px ${b * S}px`);
  return `polygon(${pts.join(', ')})`;
})();

// The open folio for a character. `can`: weapons are pickable (strip slots, which Left/Right focus walks as
// .strife-pick, and one-weapon cards); a pick calls onPick(weaponId).
export function strifeFolioEl(gameState, charId, { can = false, onPick } = {}) {
  const { start: primary } = strifeDeck(gameState, charId);
  const data = strifeCards(gameState, charId).map((c) => ({
    kind: c.kind, weapons: c.weapons.map((id) => ({ id, name: weaponInfo(id)?.name || id }))
  }));
  const cards = ordered(data, primary);

  const folio = el('div', `sf-folio${can ? ' is-movable' : ''}`);
  folio.setAttribute('role', 'group');
  folio.append(img('../../images/rage/StrifeportfolioFrame.webp', 'sf-folio-frame'));

  const pickable = (node, id) => {
    if (!can) return;
    node.dataset.weapon = id;
    node.addEventListener('click', (e) => { e.stopPropagation(); onPick?.(id); });
  };

  const stage = el('div', 'sf-folio-stage');
  px(stage, STAGE.x, STAGE.y, STAGE.w, STAGE.h);
  stage.style.clipPath = STAGE_CLIP;
  const spots = cardLayout(cards.length);
  cards.forEach((card, i) => {
    const spot = spots[i];
    const node = cardEl(card, spot.w);
    node.classList.add('sf-folio-card');
    px(node, spot.x - STAGE.x, spot.y - STAGE.y);
    node.style.clipPath = pocketClip(spot);
    if (card.weapons.length === 1) {
      pickable(node, card.weapons[0].id);
      if (can) node.classList.add('is-pickable');
    }
    stage.append(node);
  });

  const strip = el('div', 'sf-folio-strip');
  let slot = 0;
  cards.forEach((card) => {
    card.weapons.forEach((w) => {
      if (slot >= STRIP.slots) return;
      const chip = el('button', `sf-folio-slot${w.id === primary ? ' is-start' : ''}${can ? ' strife-pick' : ''}`);
      chip.type = 'button';
      chip.tabIndex = -1;
      chip.title = `${w.name} (${card.kind}kind)`;
      chip.dataset.weapon = w.id;
      px(chip, STRIP.x + STRIP.every * slot, STRIP.y, STRIP.size, STRIP.size);
      chip.append(img(weaponIcon(w.id)));
      if (can) chip.addEventListener('click', (e) => { e.stopPropagation(); onPick?.(w.id); });
      strip.append(chip);
      slot++;
    });
  });

  folio.append(stage, strip);
  return folio;
}
