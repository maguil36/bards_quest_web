// binary.js: the binary + logic gate fetch modus. Pure functions (no GameState, no DOM), so the checker
// (map/sylladex/checkBinaryModus.mjs) runs the real rules.
//
// A deck is { slots, prevBits, hand }:
//   slots:    N entries { item: string|null, bit: 0|1, uid: number|null, restrictedTo?: [] }, in ring order (the grid's
//             reading order). A slot's bit is 1 when it holds a card and 0 when it is empty, so the bits always equal
//             the occupancy (item !== null).
//   prevBits: the bits before the last deck action (only the BUFFER gate reads it).
//   hand:     [{ uid, item, restrictedTo? }], at most HAND_SIZE.
// Neighbours are by ring position: left(i) = (i-1+N) % N, right(i) = (i+1) % N.
// Grace: while the deck holds only a few cards (at most graceOf(gate)), every card in it is fetchable, wherever it sits.
// Past that the gate decides, as always (slotCheck).
//
// Bits change only as a side effect of a deck action: captchalogue into an empty slot (the bit becomes 1), fetch from a
// slot (the bit becomes 0), and a swap (captchalogue into an occupied slot of a full deck: the bit stays 1). Each one
// sets the slot's bit from the occupancy and first snapshots prevBits. Hand actions (use, drop, give, takeFromHand)
// change no bit. A jam (jamDeck) empties every slot. Every function returns a new deck; nothing is mutated.
// Design: docs/game-switch-map-sylladex.md.

import { HAND_SIZE } from './modi.js';

// The words for a bit in the reason texts: 1 holds a card, 0 is empty.
const held = (bit) => (bit === 1 ? 'holds a card' : 'is empty');

// Each gate: its label, the inputs it reads, its truth table as `lit(values)` (values = { L, R, prevL }; the slot is
// fetchable when the gate is lit), and the reason text when it is not (`why(values, at)`, at = { l, r } the ring
// indices of the left and right neighbours).
const RULES = {
  not: {
    label: 'NOT', inputs: ['L'],
    lit: (v) => v.L === 0,
    why: (v, at) => `NOT needs the slot before it empty: [${at.l}] holds a card.`
  },
  and: {
    label: 'AND', inputs: ['L', 'R'],
    lit: (v) => v.L === 1 && v.R === 1,
    why: (v, at) => `AND needs both neighbours to hold cards: [${at.l}] ${held(v.L)}, [${at.r}] ${held(v.R)}.`
  },
  or: {
    label: 'OR', inputs: ['L', 'R'],
    lit: (v) => v.L === 1 || v.R === 1,
    why: (v, at) => `OR needs a neighbour that holds a card: [${at.l}] ${held(v.L)}, [${at.r}] ${held(v.R)}.`
  },
  nor: {
    label: 'NOR', inputs: ['L', 'R'],
    lit: (v) => v.L === 0 && v.R === 0,
    why: (v, at) => `NOR needs both neighbours empty: [${at.l}] ${held(v.L)}, [${at.r}] ${held(v.R)}.`
  },
  xor: {
    label: 'XOR', inputs: ['L', 'R'],
    lit: (v) => v.L !== v.R,
    why: (v, at) => `XOR needs one neighbour full and the other empty: [${at.l}] ${held(v.L)}, [${at.r}] ${held(v.R)}.`
  },
  xnor: {
    label: 'XNOR', inputs: ['L', 'R'],
    lit: (v) => v.L === v.R,
    why: (v, at) => `XNOR needs both neighbours full or both empty: [${at.l}] ${held(v.L)}, [${at.r}] ${held(v.R)}.`
  },
  nand: {
    label: 'NAND', inputs: ['L', 'R'],
    lit: (v) => !(v.L === 1 && v.R === 1),
    why: (v, at) => `NAND needs a neighbour that is empty: [${at.l}] ${held(v.L)}, [${at.r}] ${held(v.R)}.`
  },
  buffer: {
    label: 'BUFFER', inputs: ['prevL'],
    lit: (v) => v.prevL === 1,
    why: (v, at) => `BUFFER needs [${at.l}] to have held a card one action ago: it ${v.prevL === 1 ? 'did' : 'did not'}.`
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

// The fewest cards for which some arrangement lets a card pass its gate rule (checked by brute force in checkBinaryModus.mjs,
// on a ring with no grace, the bits equal to the occupancy): NOT and NOR and NAND and XNOR need one card (its neighbours
// are empty, or a single card is enough), OR, XOR and BUFFER need two (a card and a neighbour), AND needs three (a card
// and both neighbours).
export const GATE_MIN_CARDS = { not: 1, and: 3, or: 2, nor: 1, xor: 2, xnor: 1, nand: 1, buffer: 2 };

// The grace of a gate: while the deck holds at most this many cards, every card is fetchable (the first cards are free,
// since a gate cannot pass anything with fewer cards than GATE_MIN_CARDS). AND gets two; every other gate one.
export function graceOf(gate) {
  return Math.max(1, (GATE_MIN_CARDS[gate] || 1) - 1);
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

// The bits a deck should have: 1 on every slot that holds a card, 0 on every empty one (the occupancy).
export function occupancyBits(deck) {
  return deck.slots.map((s) => (s.item ? 1 : 0));
}

// Sets every slot's bit from the occupancy and prevBits to the bits (a new game, a load, a migration). Returns a new deck.
export function seed(deck) {
  const next = cloneDeck(deck);
  next.slots.forEach((s) => { s.bit = s.item ? 1 : 0; });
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
  const n = deck.slots.length;
  // Grace: a deck with only a few cards (graceOf) lets every card out; otherwise the gate decides.
  const held = deck.slots.reduce((k, s) => k + (s.item ? 1 : 0), 0);
  const free = !empty && held <= graceOf(gate);
  let reason = '';
  if (empty) reason = 'Empty slot: nothing to fetch.';
  else if (!output && !free) reason = RULES[gate].why(values, { l: ringLeft(i, n), r: ringRight(i, n) });
  return { index: i, empty, item: slot.item, bit: slot.bit, inputs, output, held, free, ok: !empty && (output === 1 || free), reason };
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

// The jam rule: a deck that holds at least one card in its slots and no slot fetchable under the gate has jammed.
// Hands do not count (a card in a hand can always be used, dropped or captchalogued).
export function isJammed(gate, deck) {
  return deck.slots.some((s) => s.item) && fetchableIndices(gate, deck).length === 0;
}

// The deck after a jam: every slot card leaves the slots (returned in ring order as `spilled`, each { uid, item,
// restrictedTo? }), every slot is empty, every bit is 0 and prevBits equal the bits. The hands are not touched.
export function jamDeck(deck) {
  const next = cloneDeck(deck);
  const spilled = [];
  next.slots.forEach((s, i) => {
    if (s.item) {
      const card = { uid: s.uid, item: s.item };
      if (s.restrictedTo) card.restrictedTo = [...s.restrictedTo];
      spilled.push(card);
    }
    next.slots[i] = emptySlot();
  });
  next.prevBits = bitsOf(next);
  return { deck: next, spilled };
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

// Puts a card into slot i. An empty slot takes it (its bit becomes 1). An occupied slot is a swap, allowed only when the
// deck is full (any slot, fetchable or not): the old card comes back as `displaced`, and the bit stays 1. Returns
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
  slot.bit = 1;
  return { ok: true, reason: '', deck: next, displaced, slot: i, from, to: slot.bit };
}

// Fetches slot i: the card leaves the slot (into the hand when toHand, else straight out, e.g. to be used, dropped or
// given) and the slot's bit becomes 0. The slot must be occupied and fetchable. A hand fetch needs a free hand.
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
  slot.bit = 0;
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

// A new deck of n slots from a start list (items.js START_DECKS, or the array form Isabela uses): an array puts its items
// in slots 0, 1, ...; an object { slots: { index: token }, hand: [token] } places each slot token at its index (indices
// outside the deck are ignored) and the hand tokens in the hands (at most HAND_SIZE). Uids run 1, 2, ... Bits are seeded
// (the occupancy). Returns { deck, nextUid }.
export function startDeckOf(n, start) {
  const deck = newDeck(n);
  let nextUid = 1;
  const placed = Array.isArray(start)
    ? start.map((item, i) => [i, item])
    : Object.entries(start?.slots || {}).map(([i, item]) => [Number(i), item]).sort((a, b) => a[0] - b[0]);
  placed.forEach(([i, item]) => {
    if (!Number.isInteger(i) || i < 0 || i >= n) return;
    deck.slots[i] = { item: String(item), bit: 0, uid: nextUid++ };
  });
  if (!Array.isArray(start)) {
    (start?.hand || []).slice(0, HAND_SIZE).forEach((item) => {
      deck.hand.push({ uid: nextUid++, item: String(item) });
    });
  }
  return { deck: seed(deck), nextUid };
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
// slot's bits (omitted for a hand action, which has none); a swap keeps the bit: "swapped in [3] Pencil: bit stays 1".
export function logLine(verb, name, slot, from, to, changes) {
  let text = slot === null || slot === undefined ? `${verb} ${name}` : `${verb} [${slot}] ${name}`;
  if (from !== null && from !== undefined) text += from === to ? `: bit stays ${to}` : `: bit ${from}->${to}`;
  if (changes.unlock.length) text += `; unlocked [${changes.unlock.join(', ')}]`;
  if (changes.lock.length) text += `; locked [${changes.lock.join(', ')}]`;
  return text;
}
