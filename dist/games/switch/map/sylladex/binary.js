// binary.js: the binary + logic gate fetch modus. Pure functions (no GameState, no DOM), so the checker
// (map/sylladex/checkBinaryModus.mjs) runs the real rules.
//
// A deck is { slots, prevBits, hand }:
//   slots:    N entries { item: string|null, bit: 0|1, uid: number|null, restrictedTo?: [] }, in ring order (the grid's
//             reading order). An empty slot has item null and keeps its bit.
//   prevBits: the bits before the last deck action (only the BUFFER gate reads it).
//   hand:     [{ uid, item, restrictedTo? }], at most HAND_SIZE.
// Neighbours are by ring position: left(i) = (i-1+N) % N, right(i) = (i+1) % N.
//
// Bits change only as a side effect of a deck action: captchalogue into an empty slot, fetch from a slot, and a swap
// (captchalogue into an occupied slot of a full deck). Each one flips the slot's bit and first snapshots prevBits.
// Hand actions (use, drop, give, takeFromHand) change no bit. Every function returns a new deck; nothing is mutated.
// Design: docs/game-switch-map-sylladex.md.

import { HAND_SIZE } from './modi.js';

// Each gate: its label, the inputs it reads, its truth table as `lit(values)` (values = { L, R, prevL }; the slot is
// fetchable when the gate is lit), and the reason text when it is not.
const RULES = {
  not: {
    label: 'NOT', inputs: ['L'],
    lit: (v) => v.L === 0,
    why: (v) => `NOT needs the left neighbour dark: left ${v.L}.`
  },
  and: {
    label: 'AND', inputs: ['L', 'R'],
    lit: (v) => v.L === 1 && v.R === 1,
    why: (v) => `AND needs both neighbours lit: left ${v.L}, right ${v.R}.`
  },
  or: {
    label: 'OR', inputs: ['L', 'R'],
    lit: (v) => v.L === 1 || v.R === 1,
    why: (v) => `OR needs a lit neighbour: left ${v.L}, right ${v.R}.`
  },
  nor: {
    label: 'NOR', inputs: ['L', 'R'],
    lit: (v) => v.L === 0 && v.R === 0,
    why: (v) => `NOR needs both neighbours dark: left ${v.L}, right ${v.R}.`
  },
  xor: {
    label: 'XOR', inputs: ['L', 'R'],
    lit: (v) => v.L !== v.R,
    why: (v) => `XOR needs the neighbours to disagree: left ${v.L}, right ${v.R}.`
  },
  xnor: {
    label: 'XNOR', inputs: ['L', 'R'],
    lit: (v) => v.L === v.R,
    why: (v) => `XNOR needs the neighbours to agree: left ${v.L}, right ${v.R}.`
  },
  nand: {
    label: 'NAND', inputs: ['L', 'R'],
    lit: (v) => !(v.L === 1 && v.R === 1),
    why: (v) => `NAND needs a dark neighbour: left ${v.L}, right ${v.R}.`
  },
  buffer: {
    label: 'BUFFER', inputs: ['prevL'],
    lit: (v) => v.prevL === 1,
    why: (v) => `BUFFER reads the left neighbour one action late: it was ${v.prevL}.`
  }
};

export const GATE_KEYS = Object.keys(RULES);

export function isGate(gate) {
  return Object.prototype.hasOwnProperty.call(RULES, gate);
}

export function gateLabel(gate) {
  return RULES[gate]?.label || String(gate).toUpperCase();
}

// The inputs a gate reads: ['L', 'R'], ['L'] (NOT) or ['prevL'] (BUFFER).
export function gateInputs(gate) {
  return [...(RULES[gate]?.inputs || [])];
}

export function ringLeft(i, n) {
  return (i - 1 + n) % n;
}

export function ringRight(i, n) {
  return (i + 1) % n;
}

// The gate's output (1 = the slot is fetchable) for the values { L, R, prevL }.
export function gateOutput(gate, values) {
  const rule = RULES[gate];
  if (!rule) throw new Error(`unknown gate ${gate}`);
  return rule.lit(values) ? 1 : 0;
}

export function emptySlot() {
  return { item: null, bit: 0, uid: null };
}

// An empty deck of n slots (all bits 0, no hand). Call seed() once the items are in.
export function newDeck(n) {
  return { slots: Array.from({ length: n }, emptySlot), prevBits: new Array(n).fill(0), hand: [] };
}

export function bitsOf(deck) {
  return deck.slots.map((s) => s.bit);
}

export function cloneDeck(deck) {
  return {
    slots: deck.slots.map((s) => ({ ...s })),
    prevBits: [...deck.prevBits],
    hand: deck.hand.map((c) => ({ ...c }))
  };
}

// The new-game bits: 1,0,1,0,... in ring order, whatever the occupancy (slot 0 = 1). prevBits starts equal to them.
export function seed(deck) {
  const next = cloneDeck(deck);
  next.slots.forEach((s, i) => { s.bit = i % 2 === 0 ? 1 : 0; });
  next.prevBits = bitsOf(next);
  return next;
}

// The bits of the two ring neighbours of slot i, and the left neighbour's bit one action ago.
export function neighbours(deck, i) {
  const n = deck.slots.length;
  const l = ringLeft(i, n);
  const r = ringRight(i, n);
  const prev = deck.prevBits[l];
  return {
    L: deck.slots[l].bit,
    R: deck.slots[r].bit,
    prevL: prev === undefined ? deck.slots[l].bit : prev
  };
}

// Everything the page shows about slot i: the inputs it reads, the output, and whether it can be fetched. An empty
// slot is never fetchable (its bit still feeds its neighbours).
export function slotCheck(gate, deck, i) {
  const values = neighbours(deck, i);
  const slot = deck.slots[i];
  const inputs = {};
  for (const key of gateInputs(gate)) inputs[key] = values[key];
  const output = gateOutput(gate, values);
  const empty = !slot.item;
  let reason = '';
  if (empty) reason = 'Empty slot: nothing to fetch.';
  else if (!output) reason = RULES[gate].why(values);
  return { index: i, empty, item: slot.item, bit: slot.bit, inputs, output, ok: !empty && output === 1, reason };
}

export function fetchableIndices(gate, deck) {
  return deck.slots.map((_, i) => i).filter((i) => slotCheck(gate, deck, i).ok);
}

export function emptyIndex(deck) {
  return deck.slots.findIndex((s) => !s.item);
}

export function isFull(deck) {
  return emptyIndex(deck) < 0;
}

export function handFull(deck) {
  return deck.hand.length >= HAND_SIZE;
}

function refuse(deck, reason) {
  return { ok: false, reason, deck };
}

function inRange(deck, i) {
  return Number.isInteger(i) && i >= 0 && i < deck.slots.length;
}

// A copy of the deck for one deck action: prevBits becomes the bits before the action.
function step(deck) {
  const next = cloneDeck(deck);
  next.prevBits = bitsOf(deck);
  return next;
}

// Puts a card into slot i. An empty slot takes it (its bit flips). An occupied slot is a swap, allowed only when the deck
// is full (any slot, fetchable or not): the old card comes back as `displaced`, and the bit flips. Returns
// { ok, reason, deck, displaced, slot, from, to }.
export function placeCard(deck, i, card) {
  if (!inRange(deck, i)) return refuse(deck, 'No such slot.');
  const occupied = !!deck.slots[i].item;
  if (occupied && !isFull(deck)) {
    return refuse(deck, `Slot [${i}] is taken. Pick an empty slot: a swap needs a full sylladex.`);
  }
  const next = step(deck);
  const slot = next.slots[i];
  const displaced = occupied ? { uid: slot.uid, item: slot.item, ...(slot.restrictedTo ? { restrictedTo: slot.restrictedTo } : {}) } : null;
  slot.item = card.item;
  slot.uid = card.uid ?? null;
  if (card.restrictedTo) slot.restrictedTo = card.restrictedTo;
  else delete slot.restrictedTo;
  const from = deck.slots[i].bit;
  slot.bit ^= 1;
  return { ok: true, reason: '', deck: next, displaced, slot: i, from, to: slot.bit };
}

// Fetches slot i: the card leaves the slot (into the hand when toHand, else straight out, e.g. to be used, dropped or
// given) and the slot's bit flips. The slot must be occupied and fetchable. A hand fetch needs a free hand.
// Returns { ok, reason, deck, card, slot, from, to }.
export function fetchSlot(gate, deck, i, { toHand = true } = {}) {
  if (!inRange(deck, i)) return refuse(deck, 'No such slot.');
  const check = slotCheck(gate, deck, i);
  if (!check.ok) return refuse(deck, check.empty ? `Slot [${i}] is empty.` : check.reason);
  if (toHand && handFull(deck)) return refuse(deck, 'Both hands are full. Use, drop or captchalogue something first.');
  const card = { uid: deck.slots[i].uid, item: deck.slots[i].item, ...(deck.slots[i].restrictedTo ? { restrictedTo: deck.slots[i].restrictedTo } : {}) };
  const next = step(deck);
  const slot = next.slots[i];
  slot.item = null;
  slot.uid = null;
  delete slot.restrictedTo;
  const from = deck.slots[i].bit;
  slot.bit ^= 1;
  if (toHand) next.hand.push(card);
  return { ok: true, reason: '', deck: next, card, slot: i, from, to: slot.bit };
}

// Takes hand card h out of the hand (no bit changes). Returns { ok, reason, deck, card }.
export function takeFromHand(deck, h) {
  if (!Number.isInteger(h) || h < 0 || h >= deck.hand.length) return refuse(deck, 'No such card in your hands.');
  const next = cloneDeck(deck);
  const [card] = next.hand.splice(h, 1);
  return { ok: true, reason: '', deck: next, card };
}

// A hand card captchalogued into slot i (empty, or a swap of a full deck). The card leaves the hand first, so a swapped
// card always has a hand to go back to. A refused placement changes nothing. Returns placeCard's shape plus `card`.
export function captchalogueFromHand(deck, h, i) {
  const taken = takeFromHand(deck, h);
  if (!taken.ok) return refuse(deck, taken.reason);
  const placed = placeCard(taken.deck, i, taken.card);
  if (!placed.ok) return { ...refuse(deck, placed.reason) };
  if (placed.displaced) placed.deck.hand.push(placed.displaced);
  return { ...placed, card: taken.card };
}

// A card arriving from outside (a pickup, a chest, a quest reward): the first empty slot in ring order, or a free hand,
// in the order `first` ('slot' by default, or 'hand'). Nothing fits: refused (the caller spills or refuses).
// Returns { ok, reason, deck, where: 'slot' | 'hand', slot, from, to }.
export function pickup(deck, card, first = 'slot') {
  const order = first === 'hand' ? ['hand', 'slot'] : ['slot', 'hand'];
  for (const where of order) {
    if (where === 'slot') {
      const i = emptyIndex(deck);
      if (i < 0) continue;
      const placed = placeCard(deck, i, card);
      if (placed.ok) return { ok: true, reason: '', deck: placed.deck, where: 'slot', slot: i, from: placed.from, to: placed.to };
    } else if (!handFull(deck)) {
      const next = cloneDeck(deck);
      next.hand.push({ ...card });
      return { ok: true, reason: '', deck: next, where: 'hand', slot: null, from: null, to: null };
    }
  }
  return refuse(deck, 'Sylladex and hands are full.');
}

// Which slots changed fetchability between two decks: { unlock: [i], lock: [i] } (the same gate).
export function fetchChanges(gate, before, after) {
  const unlock = [];
  const lock = [];
  before.slots.forEach((_, i) => {
    const a = slotCheck(gate, before, i).ok;
    const b = slotCheck(gate, after, i).ok;
    if (!a && b) unlock.push(i);
    else if (a && !b) lock.push(i);
  });
  return { unlock, lock };
}

// The one-line log of a deck action: "fetched [3] Pencil: bit 1->0; unlocked [4]; locked [2]". `from` and `to` are the
// slot's bits (omitted for a hand action, which has none).
export function logLine(verb, name, slot, from, to, changes) {
  let text = slot === null || slot === undefined ? `${verb} ${name}` : `${verb} [${slot}] ${name}`;
  if (from !== null && from !== undefined) text += `: bit ${from}->${to}`;
  if (changes.unlock.length) text += `; unlocked [${changes.unlock.join(', ')}]`;
  if (changes.lock.length) text += `; locked [${changes.lock.join(', ')}]`;
  return text;
}
