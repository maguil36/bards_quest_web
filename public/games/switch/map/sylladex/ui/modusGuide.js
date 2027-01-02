// modusGuide.js: the modus guide. Each of a character's three modus cards (top right of the sylladex page: array, or
// Isabela's recipe, then binary, then the gate) opens its own explanation page. The guide covers the whole sylladex page
// (scene and deck), with a row of tabs (one per card, the current one marked) and CLOSE. Each page scrolls inside itself.
// The page is chosen by st.flip = 'guide:array' | 'guide:recipe' | 'guide:binary' | 'guide:gate' (binaryPage.js).
// Escape closes the guide, not the window: setGuideEscape registers the close for the window's Escape handler
// (gameInput.js reads window.SylladexGuide.escape). Looks: css/switch-sylladex-binary.css (classes syl-guide-*).
import { pixelButton } from './kit.js';
import { gateLabel, ringLeft, ringRight, graceOf, GATE_MIN_CARDS } from '../binary.js';
import { el, truthTable, GATE_RULE } from './binaryParts.js';
import { TOUCH } from '../../../touchText.js';

// The tabs, in the order of the modus cards: the first is the array (Isabela's is the recipe).
function guideTabs(charId, gate) {
  const first = charId === 'isabela' ? 'recipe' : 'array';
  return [
    { key: first, label: first === 'recipe' ? 'RECIPE' : 'ARRAY', page: first },
    { key: 'binary', label: 'BINARY', page: 'binary' },
    { key: 'gate', label: gateLabel(gate), page: 'gate' }
  ];
}

// The Escape hook: the window's Escape handler asks this first. close is null when no guide is open.
export function setGuideEscape(close) {
  if (typeof window === 'undefined') return;
  window.SylladexGuide = {
    escape() {
      if (typeof close !== 'function') return false;
      close();
      return true;
    }
  };
}

const TIPS = {
  not: 'A card opens when the slot before it is empty. Leave a gap in front of what you need.',
  and: 'A card opens only with cards on both sides of it.',
  or: 'A card opens when at least one neighbour holds a card. A card on its own is stuck.',
  nor: 'A card opens only with empty slots on both sides. Give every card room.',
  xor: 'A card opens when one neighbour is full and the other empty.',
  xnor: 'A card opens when its neighbours match: both full or both empty.',
  nand: 'Every card opens except one packed in between two cards.',
  buffer: 'A card opens when the slot before it held a card one action ago, so every change reaches the next card one move late.'
};

const JAM_LINE = 'If none of your cards can be fetched, the sylladex jams and drops every card in it at your feet.';

const para = (text, cls = 'syl-guide-p') => el('p', cls, text);

// The grid text shared by the array and recipe pages: the numbering and the ring, and the diagram.
function gridPart({ view, charId, name }) {
  name = name || (charId ? charId[0].toUpperCase() + charId.slice(1) : 'your name');
  const cols = view.cols || view.capacity;
  const rows = view.rows || Math.ceil(view.capacity / cols);
  const wrap = el('div', 'syl-guide-part');
  wrap.append(
    para(`Your sylladex is a grid of slots: ${cols} across, one for each letter of ${name}, and ${rows} down, one for each vowel. ${view.capacity} slots in all.`),
    para('Slots are numbered from 0, left to right, row by row. Each slot holds one card.'),
    para('Read in that order, the slots make a ring. A slot\'s LEFT neighbour is the slot before it and its RIGHT neighbour the slot after it. The end of a row leads on to the next row, and the last slot wraps round to slot 0.')
  );
  const grid = el('div', 'syl-guide-grid');
  grid.style.setProperty('--guide-cols', String(cols));
  grid.style.setProperty('--guide-frame', view.colours?.frame || '#ffffff');
  view.slots.forEach((s) => {
    const cell = el('div', `syl-guide-cell${s.empty ? '' : ' is-full'}${s.index === 0 ? ' is-start' : ''}`, String(s.index));
    grid.append(cell);
  });
  wrap.append(grid);
  wrap.append(el('div', 'syl-guide-caption', `[0] is the start. [${view.capacity - 1}] wraps to [0]. Filled slots are coloured.`));
  return wrap;
}

// The pickup option and the hands text (array and recipe pages).
function pickupPart({ gate, pickupTo, onPickup }) {
  const wrap = el('div', 'syl-guide-part');
  wrap.append(el('div', 'syl-guide-label', 'Pickups go to:'));
  const row = el('div', 'syl-guide-row');
  for (const [value, text] of [['slot', 'the first empty slot'], ['hand', 'a hand first']]) {
    const b = pixelButton(text, { palette: gate, onClick: () => onPickup(value) });
    b.setAttribute('aria-pressed', pickupTo === value ? 'true' : 'false');
    b.classList.toggle('is-chosen', pickupTo === value);
    row.append(b);
  }
  wrap.append(row);
  wrap.append(para('Your two hands hold cards you have fetched. From a hand you can USE, DROP or CAPTCHALOGUE a card back into a slot. When the deck is full, captchaloguing into a slot swaps: the old card goes back to your hand.'));
  return wrap;
}

// A row of four bit boxes: lit (1, white with a dark digit) or dark (0, black with a white digit); `picked` is outlined.
function bitRow(label, bits, picked = -1) {
  const row = el('div', 'syl-guide-bits');
  row.append(el('span', 'syl-guide-bits-label', label));
  bits.forEach((bit, i) => {
    const box = el('span', `syl-guide-bit ${bit ? 'is-lit' : 'is-dark'}${i === picked ? ' is-picked' : ''}`, String(bit));
    row.append(box);
  });
  return row;
}

function arrayPage(ctx) {
  const wrap = el('div', 'syl-guide-body');
  wrap.append(gridPart(ctx), pickupPart(ctx));
  return wrap;
}

function recipePage(ctx) {
  const wrap = el('div', 'syl-guide-body');
  wrap.append(gridPart(ctx));
  wrap.append(para('The cookbook is your alchemy. Any two cards side by side in the ring can be combined: RECIPE on a card shows what its two neighbours make, and COOKBOOK lists every recipe you can start.'));
  wrap.append(para('Only cards you can fetch can be alchemized.'));
  wrap.append(pickupPart(ctx));
  return wrap;
}

function binaryPage() {
  const wrap = el('div', 'syl-guide-body');
  wrap.append(
    para('Every slot has a bit: 1 when it holds a card (lit) and 0 when it is empty (dark).'),
    para('Putting a card in (CAPTCHALOGUE) turns its slot to 1. Taking a card out (FETCH, USE or DROP from the deck) turns it back to 0. A swap keeps it at 1. So the bits are a map of which slots are full.'),
    para('A new deck starts with 1 on every slot that holds a card and 0 on the rest.')
  );
  const example = el('div', 'syl-guide-part');
  example.append(el('div', 'syl-guide-label', 'Example:'));
  example.append(bitRow('before', [1, 0, 1, 0]));
  example.append(para('CAPTCHALOGUE into [1]', 'syl-guide-line'));
  example.append(bitRow('after', [1, 1, 1, 0], 1));
  example.append(para('slot [1] is full now: 0 -> 1', 'syl-guide-line'));
  wrap.append(example);
  // A hover previews what a FETCH or a captchalogue does. A tap does it at once, so a touch screen has no preview.
  wrap.append(para('A slot filling or emptying changes what the cards NEXT to it can do (see your gate).' + (TOUCH ? ''
    : ' Hover FETCH, or a slot while captchaloguing, to see which cards would lock (red) or unlock (green) before you act.')));
  return wrap;
}

// The live example: the selected slot if it holds a card, else the first card in the deck.
function exampleLine(gate, view, selIndex) {
  const label = gateLabel(gate);
  const held = (bit) => (bit ? 'full' : 'empty');
  const pick = selIndex !== null && view.slots[selIndex] && !view.slots[selIndex].empty
    ? selIndex
    : view.slots.findIndex((s) => !s.empty);
  if (pick < 0) return 'Example: no card in your sylladex yet. Captchalogue one to see the lock work.';
  const s = view.slots[pick];
  const n = view.capacity;
  const l = ringLeft(pick, n);
  const r = ringRight(pick, n);
  const verdict = s.fetchable ? 'fetchable' : 'locked';
  if (gate === 'buffer') {
    return `Example: [${pick}] ${s.name}. Left [${l}] was ${s.inputs.prevL} one action ago (${held(s.inputs.prevL)}). ${label} gives ${s.output}: ${verdict}.`;
  }
  const bitL = view.slots[l].bit;
  const bitR = view.slots[r].bit;
  return `Example: [${pick}] ${s.name}. Left [${l}] is ${bitL} (${held(bitL)}), right [${r}] is ${bitR} (${held(bitR)}). ${label} gives ${s.output}: ${verdict}.`;
}

// The grace sentence of the gate page: the cards a new deck can keep (graceOf) and the fewest cards the gate needs.
function graceLine(gate) {
  const grace = graceOf(gate);
  const min = GATE_MIN_CARDS[gate];
  const first = grace === 2 ? 'Your first two cards are free' : 'Your first card is free';
  const it = grace === 2 ? 'they' : 'it';
  const label = gateLabel(gate);
  const works = min <= 1 ? `${label} works from a single card.` : `${label} needs ${min} cards before it can work.`;
  return `${first}: while your deck holds only ${grace === 2 ? 'two' : 'one'}, ${it} can always be fetched. ${works}`;
}

function gatePage(ctx) {
  const { gate, view, selIndex } = ctx;
  const label = gateLabel(gate);
  const wrap = el('div', 'syl-guide-body');
  wrap.append(
    para('Your gate decides which cards you can fetch. It looks only at the card\'s two neighbours, never at the card\'s own bit.'),
    para(`${label}: ${GATE_RULE[gate] || ''}.`, 'syl-guide-rule'),
    para(graceLine(gate))
  );
  const table = el('div', 'syl-guide-part');
  table.append(el('div', 'syl-guide-label', 'Truth table:'), truthTable(gate));
  table.append(para('1 = holds a card, 0 = empty. out 1 = fetchable.', 'syl-guide-note'));
  wrap.append(table);
  wrap.append(para(exampleLine(gate, view, selIndex), 'syl-guide-line'));
  wrap.append(para(TIPS[gate] || '', 'syl-guide-tip'));
  wrap.append(para(JAM_LINE));
  return wrap;
}

const TITLES = {
  array: 'array modus: the grid',
  recipe: 'recipe modus: the cookbook',
  binary: 'binary modus: the bits'
};

// The guide for one page. ctx: { charId, gate, view, page ('array'|'recipe'|'binary'|'gate'), selIndex, pickupTo,
// onPickup(to), onPage(key), onClose() }. Returns the element that covers the sylladex page.
export function modusGuideEl(ctx) {
  const { gate, page, onPage, onClose } = ctx;
  const tabs = guideTabs(ctx.charId, gate);
  const root = el('div', 'syl-guide');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'How the modus works');
  root.style.setProperty('--guide-frame', ctx.view.colours?.frame || '#ffffff');
  root.style.setProperty('--guide-shade', ctx.view.colours?.shade || '#5b4f66');

  const bar = el('div', 'syl-guide-tabs');
  for (const tab of tabs) {
    const chosen = tab.page === page;
    const b = pixelButton(tab.label, { palette: gate, onClick: () => onPage(tab.key) });
    b.setAttribute('aria-pressed', chosen ? 'true' : 'false');
    b.setAttribute('aria-label', `How the ${tab.label.toLowerCase()} modus works`);
    b.classList.toggle('is-chosen', chosen);
    bar.append(b);
  }
  const spacer = el('span', 'syl-guide-spacer');
  bar.append(spacer, pixelButton('CLOSE', { palette: gate, onClick: onClose }));
  root.append(bar);

  const scroll = el('div', 'syl-guide-scroll');
  const title = page === 'gate' ? `${gate} modus: the lock` : TITLES[page];
  scroll.append(el('div', 'syl-guide-title', title));
  if (page === 'array') scroll.append(arrayPage(ctx));
  else if (page === 'recipe') scroll.append(recipePage(ctx));
  else if (page === 'binary') scroll.append(binaryPage());
  else scroll.append(gatePage(ctx));
  root.append(scroll);
  setGuideEscape(onClose);
  return root;
}
