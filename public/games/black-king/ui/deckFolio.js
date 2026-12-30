// deckFolio.js: the strife portfolio of the deck window, a copy of the Switch game's map/mapStrifeFolio.js (same
// frame image, same geometry constants, same diagonal card layout and stepped clipping, drawn at 1:1 inside the
// window). Only the data differs: one card per weapon, seven, and her bare hands as an eighth when they are needed. Classes are bk-folio-* (the Switch file uses sf-*).
import { HAND } from '../data/weapons.js';
import { CARDS } from './deckData.js';
import { el } from '../../shared/dom.js';
import { cardNode, img, RAGE, weaponImg } from './strifeCard.js';

// Frame geometry, in pixels of StrifeportfolioFrame.webp (474 x 328), as in mapStrifeFolio.js.
const STAGE = { x: 25, y: 22, w: 425, h: 237, leg: 72, step: 7 };
const POCKET = { x0: 154, every: 72 };
const STRIP = { x: 61, y: 286, every: 24, size: 21, slots: 16 };
const CARD = { w: 296, h: 376, tuck: 485 };

const px = (node, left, top, width, height) => {
  node.style.left = `${left}px`;
  node.style.top = `${top}px`;
  if (width !== undefined) node.style.width = `${width}px`;
  if (height !== undefined) node.style.height = `${height}px`;
};

// Where each card sits on the stage (frame pixels), for n cards: diagonal, tucked onto a pocket stripe.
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

// The stage's outline with its stepped corners (stage-local pixels):
// cards that reach a corner are cut off by it.
const STAGE_CLIP = (() => {
  const W = STAGE.w, H = STAGE.h, L = STAGE.leg, S = STAGE.step, pts = [];
  const cut = (r) => Math.max(0, L - S * Math.floor(r / S));
  const blocks = Math.ceil(L / S);
  for (let b = 0; b < blocks; b++) {
    pts.push(`${W - cut(b * S)}px ${b * S}px`, `${W - cut(b * S)}px ${Math.min(L, b * S + S)}px`);
  }
  pts.push(`${W}px ${L}px`, `${W}px ${H - L}px`);
  for (let b = blocks - 1; b >= 0; b--) {
    pts.push(`${W - cut(b * S)}px ${H - Math.min(L, b * S + S)}px`, `${W - cut(b * S)}px ${H - b * S}px`);
  }
  for (let b = 0; b < blocks; b++) {
    pts.push(`${cut(b * S)}px ${H - b * S}px`, `${cut(b * S)}px ${H - Math.min(L, b * S + S)}px`);
  }
  pts.push(`0px ${H - L}px`, `0px ${L}px`);
  for (let b = blocks - 1; b >= 0; b--) {
    pts.push(`${cut(b * S)}px ${Math.min(L, b * S + S)}px`, `${cut(b * S)}px ${b * S}px`);
  }
  return `polygon(${pts.join(', ')})`;
})();

// The key (1 to 8) that picks a weapon: its place in the deck order.
export const keyOf = (weapon) => String(CARDS.indexOf(weapon) + 1);

// The open portfolio, with all eight cards. onPick(weapon) on a click. refresh(held, picked) marks the held weapon (gold) and
// the picked one (white). deal(hand): with the card of her bare hands or without it. opts.keys: put the key number on each
// card and chip (the HUD uses this).
export function createFolio(onPick, opts = {}) {
  const folio = el('div', 'bk-folio');
  folio.setAttribute('role', 'group');
  folio.append(img(`${RAGE}StrifeportfolioFrame.webp`, 'bk-folio-frame'));

  const stage = el('div', 'bk-folio-stage');
  px(stage, STAGE.x, STAGE.y, STAGE.w, STAGE.h);
  stage.style.clipPath = STAGE_CLIP;
  const strip = el('div', 'bk-folio-strip');
  const cards = {}, chips = {};
  CARDS.forEach((w, slot) => {
    const node = cards[w] = cardNode(w);
    node.classList.add('bk-folio-card');
    node.dataset.weapon = w;
    if (opts.keys) node.append(el('span', 'bk-card-key', keyOf(w)));
    node.addEventListener('click', (e) => { e.stopPropagation(); onPick(w); });
    stage.append(node);

    if (slot >= STRIP.slots) return;
    const chip = chips[w] = el('button', 'bk-folio-slot');
    chip.type = 'button';
    chip.tabIndex = -1;
    chip.dataset.weapon = w;
    chip.dataset.nav = `folio-${w}`;   // shared/nav.js: the arrows and the controller walk the slots, and each one picks
    chip.dataset.pick = '';
    px(chip, STRIP.x + STRIP.every * slot, STRIP.y, STRIP.size, STRIP.size);
    chip.append(weaponImg(w));
    if (opts.keys) chip.append(el('span', 'bk-slot-key', keyOf(w)));
    chip.addEventListener('click', (e) => { e.stopPropagation(); onPick(w); });
    strip.append(chip);
  });
  folio.append(stage, strip);

  // Seven cards or eight: the others make room.
  function deal(hand) {
    const shown = CARDS.filter((w) => hand || w !== HAND), spots = cardLayout(shown.length);
    shown.forEach((w, i) => {
      px(cards[w], spots[i].x - STAGE.x, spots[i].y - STAGE.y, spots[i].w);
      cards[w].style.clipPath = pocketClip(spots[i]);
    });
    for (const n of [cards[HAND], chips[HAND]]) n.style.display = hand ? '' : 'none';
  }
  deal(true);

  return {
    node: folio,
    deal,
    refresh(held, picked) {
      for (const w of CARDS) {
        for (const n of [cards[w], chips[w]]) {
          n.classList.toggle('is-held', w === held);
          n.classList.toggle('is-focus', w === picked);
        }
        chips[w].toggleAttribute('data-on', w === picked);   // shared/nav.js lands here
      }
    }
  };
}
