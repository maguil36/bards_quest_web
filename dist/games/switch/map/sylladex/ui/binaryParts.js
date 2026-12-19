// binaryParts.js: the pieces of the binary sylladex page (binaryPage.js): a slot's or hand's card, the empty box, the gate
// line, the wire layer (SVG, createElementNS), the truth table, and the backs of the modus card, Isabela's recipe back and
// her cookbook. Looks: css/switch-sylladex-binary.css over css/switch-sylladex-kit.css. Design: docs/game-switch-map-sylladex.md.
import { captchaCard, pixelButton } from './kit.js';
import { gateLabel, gateOutput } from '../binary.js';
import { RECIPES, findRecipe, resultToken, tokenName, tokenPic } from '../../mapAlchemy.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const OP_WORD = { '&&': 'AND', '||': 'OR' };

// What each gate lets out, in a line (the modus card's back).
export const GATE_RULE = {
  not: 'a card can be fetched when its left neighbour is dark',
  and: 'a card can be fetched when both neighbours are lit',
  or: 'a card can be fetched when a neighbour is lit',
  nor: 'a card can be fetched when both neighbours are dark',
  xor: 'a card can be fetched when the neighbours disagree',
  xnor: 'a card can be fetched when the neighbours agree',
  nand: 'a card can be fetched unless both neighbours are lit',
  buffer: 'a card can be fetched when its left neighbour was lit one action ago'
};

export function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const key of Object.keys(attrs)) node.setAttribute(key, String(attrs[key]));
  return node;
}

// The big pixel bit of a card (0 or 1), at the card's size.
function bitDigit(bit, size) {
  return el('span', `syl-bin-bit syl-bin-bit-${size}`, String(bit));
}

// A card for a deck slot or a hand card. opts: { charId, token, info: { name, initials }, gate, size, bit (0|1, slots
// only), state ('fetchable' | 'locked' | null), selected }. Bit 1: the white face and the colour; bit 0: a black face and
// greyscale art (classes is-bit0 / is-bit1). Fetchable cards glow (is-fetchable), locked ones are dimmed (is-locked).
export function itemCard({ charId, token, info, gate, size = 'sm', bit, state = null, selected = false }) {
  const pic = charId === 'isabela' && token ? tokenPic(token) : undefined;
  const card = captchaCard({
    pic, initials: info.initials, name: info.name, palette: gate, size, selected
  });
  card.classList.add('syl-bin-card');
  if (bit !== undefined) {
    card.classList.add(bit ? 'is-bit1' : 'is-bit0');
    card.append(bitDigit(bit, size));
  }
  if (state === 'fetchable') card.classList.add('is-fetchable');
  if (state === 'locked') card.classList.add('is-locked');
  return card;
}

// An empty slot: a dashed outline in the gate colour (bit 1) or grey (bit 0), still showing its bit.
export function emptyCard(size, bit) {
  const box = el('div', `syl-bin-empty syl-kit-size-${size} is-bit${bit ? 1 : 0}`);
  box.append(bitDigit(bit, size));
  return box;
}

// The line under the selected card: the gate's inputs, its output and the verdict.
export function gateLine(gate, slot) {
  if (slot.empty) return 'Empty slot: nothing to fetch. Its bit still feeds its neighbours.';
  const label = gateLabel(gate);
  const verdict = slot.fetchable ? 'fetchable' : 'locked';
  const ins = slot.inputs;
  if (gate === 'buffer') return `prev L ${ins.prevL}  ${label} -> ${slot.output} (${verdict})`;
  if (gate === 'not') return `L ${ins.L}  ${label} -> ${slot.output} (${verdict})`;
  return `L ${ins.L}  R ${ins.R}  ${label} -> ${slot.output} (${verdict})`;
}

// The wire layer: an SVG behind the grid. A solid polyline joins the slot centres in ring order; a dashed wire runs from
// the last slot round the bottom of the grid back to slot 0 (the wrap). Called after layout (see binaryPage.js).
export function makeWireLayer() {
  return svgEl('svg', { class: 'syl-bin-wires', 'aria-hidden': 'true', focusable: 'false' });
}

export function drawWires(svg, grid, cells) {
  const list = cells.filter(Boolean);
  if (!list.length) return;
  const centres = list.map((c) => ({
    x: c.offsetLeft + c.offsetWidth / 2,
    y: c.offsetTop + c.offsetHeight / 2,
    bottom: c.offsetTop + c.offsetHeight
  }));
  const width = grid.clientWidth;
  const height = grid.clientHeight;
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.replaceChildren();
  const points = centres.map((p) => `${p.x},${p.y}`).join(' ');
  svg.append(svgEl('polyline', { points, class: 'syl-bin-wire', fill: 'none', stroke: 'currentColor' }));
  const first = centres[0];
  const last = centres[centres.length - 1];
  const low = Math.max(...centres.map((p) => p.bottom)) + 5;
  const wrap = `M${last.x},${last.y} L${last.x},${low} L${first.x},${low} L${first.x},${first.y}`;
  if (centres.length > 1) svg.append(svgEl('path', { d: wrap, class: 'syl-bin-wrap', fill: 'none', stroke: 'currentColor' }));
}

// The truth table of a gate (the modus card's back): the inputs, then the output.
export function truthTable(gate) {
  const table = el('div', 'syl-bin-truth');
  const single = gate === 'not' || gate === 'buffer';
  const heads = gate === 'buffer' ? ['prev L', 'out'] : single ? ['L', 'out'] : ['L', 'R', 'out'];
  const rows = single ? [[0], [1]] : [[0, 0], [0, 1], [1, 0], [1, 1]];
  const line = (cells, head) => {
    const row = el('div', head ? 'syl-bin-truth-row is-head' : 'syl-bin-truth-row');
    for (const c of cells) row.append(el('span', 'syl-bin-truth-cell', String(c)));
    return row;
  };
  table.append(line(heads, true));
  for (const [a, b] of rows) {
    const values = { L: a, R: b, prevL: a };
    const out = gate === 'buffer' || gate === 'not'
      ? gateOutput(gate, { L: a, R: 0, prevL: a })
      : gateOutput(gate, values);
    table.append(line(single ? [a, out] : [a, b, out]));
  }
  return table;
}

// The modus card's back: the gate's rule, the pickup options (pickupTo) and the truth table.
export function modusBack({ gate, pickupTo, onPickup, onClose }) {
  const back = el('div', 'syl-bin-back');
  back.append(el('div', 'syl-bin-back-title', `binary + ${gate} modus`), el('div', 'syl-bin-back-rule', GATE_RULE[gate] || ''));
  const opts = el('div', 'syl-bin-options');
  opts.append(el('div', 'syl-bin-back-label', 'Pickups go to:'));
  const choices = [['slot', 'the first empty slot'], ['hand', 'a hand first']];
  for (const [value, text] of choices) {
    const b = pixelButton(text, { palette: gate, onClick: () => onPickup(value) });
    b.setAttribute('aria-pressed', pickupTo === value ? 'true' : 'false');
    b.classList.toggle('is-chosen', pickupTo === value);
    opts.append(b);
  }
  back.append(opts, el('div', 'syl-bin-back-label', 'Truth table:'), truthTable(gate));
  back.append(pixelButton('CLOSE', { palette: gate, onClick: onClose }));
  return back;
}

// Isabela's recipe back for the selected slot: what its two ring neighbours make (information only).
export function recipeBack({ slot, left, right, onClose, gate }) {
  const back = el('div', 'syl-bin-back');
  back.append(el('div', 'syl-bin-back-title', `recipes of [${slot.index}]`));
  if (left.empty || right.empty || !left.item || !right.item) {
    back.append(el('div', 'syl-bin-back-rule', 'Nothing: a ring neighbour is empty.'));
  } else {
    back.append(el('div', 'syl-bin-back-rule', `[${left.index}] ${left.name} + [${right.index}] ${right.name}`));
    for (const op of ['&&', '||']) {
      const rec = findRecipe(left.item, right.item, op);
      const made = rec ? tokenName(resultToken(rec.result)) : 'nothing';
      back.append(el('div', 'syl-bin-recipe-line', `${OP_WORD[op]} -> ${made}`));
    }
  }
  back.append(el('div', 'syl-bin-back-note', 'Information only: recipes are made in the Alchemiter.'));
  back.append(pixelButton('CLOSE', { palette: gate, onClick: onClose }));
  return back;
}

// Isabela's cookbook: every recipe with a fetchable ingredient. Each ingredient is tagged ready (fetchable), held (in the
// deck, locked) or not held.
export function cookbookBack({ gs, gate, onClose }) {
  const ready = new Set(gs.pairedTokens());
  const tag = (token) => (ready.has(token) ? 'ready' : gs.sylladexCount(token) > 0 ? 'held' : 'not held');
  const back = el('div', 'syl-bin-back syl-bin-cookbook');
  back.append(el('div', 'syl-bin-back-title', 'cookbook'));
  const list = el('div', 'syl-bin-cookbook-list');
  const picks = RECIPES.filter((r) => ready.has(r.a) || ready.has(r.b));
  if (!picks.length) list.append(el('div', 'syl-bin-back-rule', 'No fetchable card makes anything yet.'));
  for (const r of picks) {
    const made = tokenName(resultToken(r.result));
    list.append(el('div', 'syl-bin-recipe-line',
      `${tokenName(r.a)} (${tag(r.a)}) ${OP_WORD[r.op]} ${tokenName(r.b)} (${tag(r.b)}) -> ${made}`));
  }
  back.append(pixelButton('CLOSE', { palette: gate, onClick: onClose }), list);
  return back;
}
