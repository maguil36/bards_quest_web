// binaryParts.js: the pieces of the binary sylladex page (binaryPage.js): a slot's or hand's card, the empty box, the gate
// line, the wire layer (SVG, createElementNS), the truth table, and the backs of the modus card, Isabela's recipe back and
// her cookbook. Looks: css/switch-sylladex-binary.css over css/switch-sylladex-kit.css. Design: docs/game-switch-map-sylladex.md.
import { captchaCard, pixelButton } from './kit.js';
import { gateLabel, gateOutput, GATE_MIN_CARDS } from '../binary.js';
import { RECIPES, findRecipe, resultToken, tokenName, tokenPic } from '../../mapAlchemy.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const OP_WORD = { '&&': 'AND', '||': 'OR' };

// What each gate lets out, in a line (the gate's modus page and the website's corner tooltip). Full = holds a card,
// empty = no card.
export const GATE_RULE = {
  not: 'a card can be fetched when the slot before it is empty',
  and: 'a card can be fetched when both neighbours hold cards',
  or: 'a card can be fetched when a neighbour holds a card',
  nor: 'a card can be fetched when both neighbours are empty',
  xor: 'a card can be fetched when one neighbour is full and the other empty',
  xnor: 'a card can be fetched when both neighbours are full or both are empty',
  nand: 'a card can be fetched unless both neighbours hold cards',
  buffer: 'a card can be fetched when the slot before it held a card one action ago'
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
  if (slot.free) {
    const min = GATE_MIN_CARDS[gate];
    return `free while the deck holds ${slot.held} card${slot.held === 1 ? '' : 's'}: ${label} needs ${min} to work.`;
  }
  const verdict = slot.fetchable ? 'fetchable' : 'locked';
  const ins = slot.inputs;
  if (gate === 'buffer') return `prev L ${ins.prevL}  ${label} -> ${slot.output} (${verdict})`;
  if (gate === 'not') return `L ${ins.L}  ${label} -> ${slot.output} (${verdict})`;
  return `L ${ins.L}  R ${ins.R}  ${label} -> ${slot.output} (${verdict})`;
}

// The wire layer: an SVG behind the grid (z-index under the cards). The wires run in the gutters, never across a card:
// a short horizontal wire between neighbours in a row; at the end of a row, out into the right gutter, down, and back
// left along the gap under the row to the first card of the next row; and the wrap from the last slot round the bottom
// and up the left gutter (dashed) to slot 0. Small arrowheads on the horizontal wires show the ring direction.
// Drawn from the cards' real boxes once the page is in the document (binaryPage.js).
const WIRE_LEFT = 6;   // x of the left gutter line, inside the grid's left padding
const WIRE_UNDER = 3;  // how far below a row's cards the under-row wire runs

export function makeWireLayer() {
  return svgEl('svg', { class: 'syl-bin-wires', 'aria-hidden': 'true', focusable: 'false' });
}

function arrowTo(x, y, dir) {
  // A small triangle centred on (x, y): dir 'r' points right, 'l' left, 'u' up.
  const pts = dir === 'r' ? [[x - 2, y - 2], [x + 2, y], [x - 2, y + 2]]
    : dir === 'l' ? [[x + 2, y - 2], [x - 2, y], [x + 2, y + 2]]
      : [[x - 2, y + 2], [x, y - 2], [x + 2, y + 2]];
  return svgEl('polygon', { points: pts.map((p) => p.join(',')).join(' '), class: 'syl-bin-arrow' });
}

export function drawWires(svg, grid, cells) {
  // Rects are on screen; the wires are in layout pixels. The window can be scaled to fit the stage, so divide by the
  // grid's scale (its on-screen width over its layout width).
  const gr = grid.getBoundingClientRect();
  const k = grid.offsetWidth ? gr.width / grid.offsetWidth : 1;
  const boxes = cells.map((cell) => {
    const card = cell.querySelector('.syl-bin-card, .syl-bin-empty');
    if (!card) return null;
    const r = card.getBoundingClientRect();
    const l = (r.left - gr.left) / k;
    const t = (r.top - gr.top) / k;
    const w = r.width / k;
    const h = r.height / k;
    return { l, t, r: l + w, b: t + h, cx: l + (w / 2), cy: t + (h / 2) };
  });
  const list = boxes.filter(Boolean);
  if (list.length < 2 || list.length !== boxes.length) return;
  const width = grid.clientWidth;
  const height = grid.clientHeight;
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.replaceChildren();
  const xRight = width - 5; // the middle of the grid's right padding (10px), clear of the last column's cards
  let d = `M${list[0].cx},${list[0].cy}`;
  const arrows = [];
  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i];
    const b = list[i + 1];
    if (Math.abs(a.t - b.t) < 2) {
      // Same row: out of a's right edge, across the gutter into b's left edge.
      d += ` L${a.r},${a.cy} L${b.l},${b.cy}`;
      arrows.push(arrowTo((a.r + b.l) / 2, a.cy, 'r'));
    } else {
      // Row end: right gutter, down, back along the gap under the row, down into the next row's first card.
      const yU = a.b + WIRE_UNDER;
      d += ` L${a.r},${a.cy} L${xRight},${a.cy} L${xRight},${yU} L${b.cx},${yU} L${b.cx},${b.t}`;
      arrows.push(arrowTo((xRight + b.cx) / 2, yU, 'l'));
    }
  }
  svg.append(svgEl('path', { d, class: 'syl-bin-wire', fill: 'none', stroke: 'currentColor' }));
  // The wrap: from the last slot under the grid, up the left gutter, into slot 0.
  const last = list[list.length - 1];
  const first = list[0];
  const yB = Math.min(height - 2, last.b + 6);
  const wrap = `M${last.cx},${last.b} L${last.cx},${yB} L${WIRE_LEFT},${yB} L${WIRE_LEFT},${first.cy} L${first.l},${first.cy}`;
  svg.append(svgEl('path', { d: wrap, class: 'syl-bin-wrap', fill: 'none', stroke: 'currentColor' }));
  arrows.push(arrowTo(WIRE_LEFT, (yB + first.cy) / 2, 'u'));
  for (const arrow of arrows) svg.append(arrow);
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
