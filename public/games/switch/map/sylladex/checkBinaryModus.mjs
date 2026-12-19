// checkBinaryModus.mjs: proves the binary + logic gate fetch modus follows its rules. Run from public/games/switch:
//   node map/sylladex/checkBinaryModus.mjs [--runs=2000] [--steps=40]
// It imports the real engine (map/sylladex/binary.js, modi.js, items.js, pairDeck.js), so it checks the game's code, not a
// copy. The truth tables, the grids and the starting fetchable slots are written out here, independently.
//   (a) every gate's output over all (L, R, prevL) inputs matches its truth table
//   (b) the cases: AND on a fixed occupancy, XOR / XNOR decks, NOT chain, BUFFER delay, AND wrap, the grace of a small deck
//   (c) the bit rule: a slot's bit is 1 when it holds a card and 0 when it is empty. Random play per gate, and per real
//       deck size: after every action the bits equal the occupancy; a captchalogue or pickup into an empty slot sets its
//       bit to 1, a fetch (use, drop, give) sets it to 0, a swap keeps it at 1, a hand action changes no bit; prevBits is the
//       bits before a deck action
//   (d) the starting decks: the fetchable slots at the start (exact), the grids, the items, the start counts, the seed bits
//   (e) the grace and the jam rule: GATE_MIN_CARDS by brute force, graceOf, a deck with at most its grace is never jammed
//       and all its cards are fetchable, from an empty deck the first pickups never jam; isJammed / jamDeck on made decks;
//       random play at every real deck size with the jam applied after every action: no deck is left stuck
//   (f) the grid of each character (columns = letters, rows = the vowels with y)
//   (g) information only: random play per gate (fetchable slots, how often an action would jam)
// Exit code 1 on any failure. Design: docs/game-switch-map-sylladex.md.

import { GATE_KEYS, GATE_MIN_CARDS, graceOf, gateOutput, newDeck, seed, bitsOf, occupancyBits, neighbours, fetchableIndices,
  slotCheck, placeCard, fetchSlot, takeFromHand, captchalogueFromHand, pickup, isFull, handFull, ringLeft, ringRight,
  isJammed, jamDeck, startDeckOf } from './binary.js';
import { SYLLADEX_GATE, SYLLADEX_CAPACITY, SYLLADEX_GRID, HAND_SIZE } from './modi.js';
import { START_DECKS, SYLLADEX_ITEMS } from './items.js';
import { PAIR_START_TOKENS } from '../pairDeck.js';

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, ...v] = a.replace(/^--/, '').split('=');
  return [k, v.join('=')];
}));
const RUNS = Number(args.runs || 2000);
const STEPS = Number(args.steps || 40);
// The ring size of the hand-written cases and the random play in (c) and (g). The real decks are checked at their own size.
const N = 9;
// The real sizes are slower: fewer runs per gate.
const REAL_RUNS = Math.max(20, Math.floor(RUNS / 10));

let failures = 0;
const fail = (msg) => { failures += 1; console.log(`FAIL: ${msg}`); };
const check = (ok, msg) => { if (ok) console.log(`ok: ${msg}`); else fail(msg); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// A seeded PRNG (mulberry32), so every run of the checker is the same.
function rngFrom(seedValue) {
  let s = seedValue >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A deck from an occupancy list (true = the slot holds a card). The bits are the occupancy, prevBits the bits.
function deckOf(occ, hand = []) {
  const slots = occ.map((o, i) => (o ? { item: `item${i}`, bit: 1, uid: i + 1 } : { item: null, bit: 0, uid: null }));
  return { slots, prevBits: slots.map((s) => s.bit), hand };
}
const allOcc = (n) => new Array(n).fill(true);
const occOf = (deck) => occupancyBits(deck);
// One slot as the truth-table cases need it: bit 1 is a card, bit 0 an empty slot.
const cardBit = (bit, uid) => (bit ? { item: 'y', bit: 1, uid } : { item: null, bit: 0, uid: null });

// ---- (a) truth tables, written out independently of binary.js ----
const TRUTH = {
  not: (L) => L === 0,
  and: (L, R) => L === 1 && R === 1,
  or: (L, R) => L === 1 || R === 1,
  nor: (L, R) => L === 0 && R === 0,
  xor: (L, R) => L !== R,
  xnor: (L, R) => L === R,
  nand: (L, R) => !(L === 1 && R === 1),
  buffer: (L, R, prevL) => prevL === 1
};
check(same(GATE_KEYS, Object.keys(TRUTH)), 'the engine has the eight gates');
for (const gate of Object.keys(TRUTH)) {
  let bad = 0;
  for (const L of [0, 1]) for (const R of [0, 1]) for (const prevL of [0, 1]) {
    // A 9-slot ring: slot 1 holds a card, its left neighbour is slot 0 (bit L, one action ago prevL), its right slot 2
    // (bit R), and slots 3 to 8 hold cards, so the deck has more cards than any grace (no grace applies).
    const slots = [cardBit(L, 1), cardBit(1, 2), cardBit(R, 3)];
    for (let i = 3; i < N; i++) slots.push(cardBit(1, i + 1));
    const deck = { slots, prevBits: [prevL, 1, R, 1, 1, 1, 1, 1, 1], hand: [] };
    const want = TRUTH[gate](L, R, prevL) ? 1 : 0;
    const got = gateOutput(gate, { L, R, prevL });
    const page = slotCheck(gate, deck, 1);
    if (got !== want || page.ok !== (want === 1) || page.free) bad += 1;
  }
  check(bad === 0, `${gate.toUpperCase()} truth table over all (L, R, prevL) inputs`);
}
check(SYLLADEX_GATE.isabela === 'and' && SYLLADEX_CAPACITY.isabela === 28, 'Isabela is AND with 28 slots (7 x 4)');
check(Object.keys(SYLLADEX_GATE).length === 8 && new Set(Object.values(SYLLADEX_GATE)).size === 8, 'eight characters, one gate each');

// ---- (b) the cases ----
{
  // AND on a fixed occupancy (seven cards, so no grace): a slot is fetchable iff it holds a card and both neighbours hold one.
  const occ = [1, 1, 0, 1, 1, 1, 0, 1, 1];
  const want = [];
  for (let i = 0; i < N; i++) if (occ[i] && occ[ringLeft(i, N)] && occ[ringRight(i, N)]) want.push(i);
  const got = fetchableIndices('and', deckOf(occ));
  check(same(got, want), `AND on occupancy 1 1 0 1 1 1 0 1 1 fetches [${got}] (formula: [${want}])`);
}
{
  const empty = deckOf(new Array(N).fill(false));
  const full = deckOf(allOcc(N));
  check(fetchableIndices('xor', full).length === 0 && fetchableIndices('xor', empty).length === 0, 'XOR: a full deck and an empty deck fetch nothing');
  check(fetchableIndices('xnor', full).length === N, 'XNOR: a full deck fetches every slot');
  check(fetchableIndices('nor', empty).length === 0, 'NOR: an empty deck fetches nothing (no card to fetch)');
}
{
  // NOT chain: slot 1 holds a card with an empty slot before it, so it is fetchable; slot 2 is behind it and locked (two
  // cards is more than the grace of NOT). Fetching slot 1 leaves one card, which is free anyway; the bits stay the occupancy.
  let deck = deckOf([0, 1, 1, 0, 0, 0, 0, 0, 0]);
  check(slotCheck('not', deck, 1).ok, 'NOT: slot 1 (empty slot before it) is fetchable');
  check(!slotCheck('not', deck, 2).ok, 'NOT: slot 2 is locked before the fetch (two cards, past the grace)');
  const res = fetchSlot('not', deck, 1);
  deck = res.deck;
  check(res.ok && deck.slots[1].bit === 0 && !deck.slots[1].item, 'NOT: fetching slot 1 empties it and its bit goes to 0');
  check(same(bitsOf(deck), occOf(deck)), 'NOT: the bits still equal the occupancy after the fetch');
}
{
  // BUFFER delay: target 4 holds a card and its left neighbour 3 is empty. A captchalogue into 3 fills it (bit 1), and
  // the target still reads the old bit (one action late). The next deck action (into 7) unlocks the target.
  let deck = deckOf([1, 1, 1, 0, 1, 1, 1, 0, 1]);
  check(!slotCheck('buffer', deck, 4).ok, 'BUFFER: the target starts locked (its left neighbour is empty)');
  deck = placeCard(deck, 3, { uid: 50, item: 'a' }).deck;
  check(deck.slots[3].bit === 1, 'BUFFER: a captchalogue into slot 3 fills it (bit 1)');
  check(!slotCheck('buffer', deck, 4).ok, 'BUFFER: one action later the target is still locked (it read the old bit)');
  deck = placeCard(deck, 7, { uid: 51, item: 'b' }).deck;
  check(slotCheck('buffer', deck, 4).ok, 'BUFFER: the next deck action unlocks the target');
}
{
  // AND wrap: slot N-1 holds a card between slot N-2 and slot 0 (across the wrap), all cards: it is fetchable.
  const occ = new Array(N).fill(false);
  occ[N - 2] = true; occ[N - 1] = true; occ[0] = true;
  const got = fetchableIndices('and', deckOf(occ));
  check(got.includes(N - 1), `AND wrap: slot ${N - 1} fetchable from neighbours ${N - 2} and 0 (fetchable: [${got}])`);
  check(ringLeft(0, N) === N - 1 && ringRight(N - 1, N) === 0, 'ring: left of 0 is N-1, right of N-1 is 0');
}
{
  // The grace: a deck with no more cards than graceOf(gate) lets every card out, wherever it sits, under every gate.
  let bad = 0;
  for (const gate of GATE_KEYS) {
    const g = graceOf(gate);
    for (let k = 1; k <= g; k++) {
      const occ = new Array(N).fill(false);
      for (let j = 0; j < k; j++) occ[(j * 4 + 1) % N] = true;   // isolated cards: no neighbour holds a card
      const deck = deckOf(occ);
      if (fetchableIndices(gate, deck).length !== k) bad += 1;
      if (slotCheck(gate, deck, occ.indexOf(true)).reason !== '') bad += 1;
    }
  }
  check(bad === 0, 'the grace: a deck with no more cards than its grace fetches every card, isolated ones too, every gate');
}
{
  // A captchalogue into an empty slot is always accepted, sets that slot's bit to 1 and changes no other bit, whatever
  // the occupancy and the gate.
  const rng = rngFrom(11);
  let refused = 0, unset = 0, others = 0, tried = 0;
  for (const gate of GATE_KEYS) {
    for (let k = 0; k < 300; k++) {
      const occ = Array.from({ length: N }, () => rng() < 0.5);
      const deck = deckOf(occ);
      const empties = deck.slots.map((s, i) => (s.item ? -1 : i)).filter((i) => i >= 0);
      if (!empties.length) continue;
      const i = empties[Math.floor(rng() * empties.length)];
      tried += 1;
      const placed = placeCard(deck, i, { uid: 99, item: 'new' });
      if (!placed.ok) refused += 1;
      else {
        if (placed.deck.slots[i].bit !== 1) unset += 1;
        if (bitsOf(placed.deck).some((b, j) => j !== i && b !== deck.slots[j].bit)) others += 1;
      }
    }
  }
  check(refused === 0 && unset === 0 && others === 0, `a captchalogue into an empty slot is always accepted, sets its bit to 1 and no other bit (${tried} cases)`);
}

// ---- (c) the bit rule: random play, the bits are the occupancy after every action ----
// One random action on a deck, with the real functions: a hand card captchalogued into a slot (an empty one, or a swap when
// full), a fetch of a fetchable slot (into a hand, or straight out to be used or dropped), a pickup (a slot or a hand), or
// a hand card taken out (use, drop). Returns { deck, kind, slot } or null when the action was refused.
function randomAction(gate, deck, rng, uidRef) {
  const r = rng();
  if (deck.hand.length && r < 0.35) {
    const slot = Math.floor(rng() * deck.slots.length);
    const res = captchalogueFromHand(deck, Math.floor(rng() * deck.hand.length), slot);
    if (!res.ok) return null;
    return { deck: res.deck, kind: res.displaced ? 'swap' : 'place', slot };
  }
  if (deck.hand.length && r < 0.45) {
    const res = takeFromHand(deck, Math.floor(rng() * deck.hand.length));
    return res.ok ? { deck: res.deck, kind: 'hand', slot: null } : null;
  }
  const fetchable = fetchableIndices(gate, deck);
  if (fetchable.length && r < 0.7) {
    const slot = fetchable[Math.floor(rng() * fetchable.length)];
    const res = fetchSlot(gate, deck, slot, { toHand: rng() < 0.7 && !handFull(deck) });
    return res.ok ? { deck: res.deck, kind: 'fetch', slot } : null;
  }
  uidRef.n += 1;
  const res = pickup(deck, { uid: uidRef.n, item: `c${uidRef.n}` }, rng() < 0.5 ? 'slot' : 'hand');
  if (!res.ok) return null;
  return { deck: res.deck, kind: res.where === 'slot' ? 'place' : 'hand', slot: res.slot };
}

// The bit rule for one action: how many of its checks fail (0 = all hold).
function bitViolations(before, step) {
  const { deck, kind, slot } = step;
  const b0 = bitsOf(before);
  const a = bitsOf(deck);
  let bad = 0;
  if (!same(a, occupancyBits(deck))) bad += 1;                      // the bits equal the occupancy
  if (kind === 'hand') {
    if (!same(a, b0) || !same(deck.prevBits, before.prevBits)) bad += 1;   // a hand action changes no bit or prevBits
    return bad;
  }
  if (!same(deck.prevBits, b0)) bad += 1;                           // prevBits = the bits before the action
  if (kind === 'place' && !(b0[slot] === 0 && a[slot] === 1)) bad += 1;  // into an empty slot: 0 -> 1
  if (kind === 'swap' && !(b0[slot] === 1 && a[slot] === 1)) bad += 1;   // a swap keeps 1
  if (kind === 'fetch' && !(b0[slot] === 1 && a[slot] === 0)) bad += 1;  // out of a slot: 1 -> 0
  const count = (bits) => bits.reduce((s, b) => s + b, 0);
  if (kind === 'swap' && count(a) !== count(b0)) bad += 1;          // a swap changes no other slot's occupancy
  return bad;
}

{
  const rng = rngFrom(23);
  let violations = 0, steps = 0;
  const kinds = {};
  for (const gate of GATE_KEYS) {
    for (let run = 0; run < RUNS / 4; run++) {
      const uidRef = { n: 0 };
      let deck = seed(newDeck(N));
      for (let k = 0; k < STEPS; k++) {
        const step = randomAction(gate, deck, rng, uidRef);
        if (!step) continue;
        steps += 1;
        kinds[step.kind] = (kinds[step.kind] || 0) + 1;
        violations += bitViolations(deck, step);
        deck = step.deck;
      }
    }
  }
  check(violations === 0, `the bit rule holds on every random action of every gate (${steps} actions: ${Object.entries(kinds).map(([k, v]) => `${k} ${v}`).join(', ')})`);
}
{
  // The sanity cases of the bit rule: a swap keeps 1, a refused swap changes nothing, a fetch to a hand empties the slot.
  const full = deckOf(allOcc(N));
  const swapped = placeCard(full, 0, { uid: 9, item: 'z' });
  check(swapped.ok && swapped.displaced && swapped.displaced.item === 'item0' && swapped.deck.slots[0].bit === 1, 'a swap into a full deck keeps the bit at 1; the old card comes back');
  const gap = deckOf([true, true, false, true, true, true, true, true, true]);
  check(!placeCard(gap, 0, { uid: 9, item: 'z' }).ok, 'a swap is refused while the deck has an empty slot');
  check(!takeFromHand(full, 0).ok, 'takeFromHand refuses an empty hand');
  check(isFull(full) && !isFull(gap), 'isFull tells a full deck from one with a gap');
  check(HAND_SIZE === 2, 'two hands');
}

// ---- (d) the starting decks ----
// The fetchable slots at the start, exactly (the game's start decks, built by the engine's startDeckOf, as startDeck does).
const CHAR_NAMES = ['opal', 'tyson', 'chloe', 'victor', 'alexis', 'nicholas', 'isabela', 'austine'];
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => a + k);
const START_FETCH = {
  opal: [0, 2, 4, 6],
  tyson: range(0, 8),
  chloe: [0, 2, 4, 6, 8],
  victor: [0, 1],
  alexis: [7, 8],
  austine: range(1, 6),
  nicholas: [2, 5, 10, 12, 20, 23],
  isabela: range(1, 9)
};
const GRID_WANT = { opal: [4, 2], tyson: [5, 2], chloe: [5, 2], victor: [6, 2], alexis: [6, 3], nicholas: [8, 3], isabela: [7, 4], austine: [7, 4] };
const startCounts = {};
for (const name of CHAR_NAMES) {
  const n = SYLLADEX_CAPACITY[name];
  const start = name === 'isabela' ? PAIR_START_TOKENS : START_DECKS[name];
  const { deck, nextUid } = startDeckOf(n, start);
  const gate = SYLLADEX_GATE[name];
  const got = fetchableIndices(gate, deck);
  check(same(got, START_FETCH[name]), `${name}: at the start ${gate.toUpperCase()} fetches [${got}] (expected [${START_FETCH[name]}])`);
  check(same(bitsOf(deck), occOf(deck)) && same(deck.prevBits, bitsOf(deck)), `${name}: the seeded bits equal the occupancy, prevBits equal the bits`);
  check(!isJammed(gate, deck), `${name}: the start deck does not jam`);
  const items = name === 'isabela' ? PAIR_START_TOKENS.length : deck.slots.filter((s) => s.item).length + deck.hand.length;
  startCounts[name] = items;
  check(nextUid - 1 === items, `${name}: every start card has its own uid (${items} cards)`);
  check(deck.slots.filter((s) => s.item).length > graceOf(gate), `${name}: the start deck is bigger than the grace of ${gate.toUpperCase()}`);
  if (name === 'isabela') continue;
  const start2 = START_DECKS[name];
  const idx = Object.keys(start2.slots).map(Number);
  const tokens = [...Object.values(start2.slots), ...start2.hand];
  check(idx.every((i) => Number.isInteger(i) && i >= 0 && i < n), `${name}: every starting slot is inside its ${n}-slot grid`);
  check(tokens.every((t) => Object.prototype.hasOwnProperty.call(SYLLADEX_ITEMS, t)), `${name}: every starting item is a known item`);
  check(start2.hand.length <= HAND_SIZE, `${name}: the starting hand holds at most ${HAND_SIZE}`);
}
check(new Set(Object.values(startCounts)).size === CHAR_NAMES.length, `the eight starting counts all differ (${CHAR_NAMES.map((n) => `${n} ${startCounts[n]}`).join(', ')})`);

// ---- (e) the grace and the jam rule ----
// GATE_MIN_CARDS by brute force: on a ring with no grace (the bits are the occupancy, prevBits the bits), the fewest cards
// for which some occupied slot passes its gate rule. Every subset of the ring is tried.
{
  const RING = 8;
  for (const gate of GATE_KEYS) {
    let fewest = -1;
    for (let k = 1; k <= RING && fewest < 0; k++) {
      for (let mask = 1; mask < (1 << RING) && fewest < 0; mask++) {
        let cards = 0;
        for (let b = 0; b < RING; b++) if (mask & (1 << b)) cards += 1;
        if (cards !== k) continue;
        const deck = deckOf(Array.from({ length: RING }, (_, b) => !!(mask & (1 << b))));
        for (let i = 0; i < RING; i++) {
          if (!(mask & (1 << i))) continue;
          if (gateOutput(gate, neighbours(deck, i)) === 1) { fewest = k; break; }
        }
      }
    }
    check(fewest === GATE_MIN_CARDS[gate], `${gate.toUpperCase()}: the fewest cards for which a card passes its gate is ${fewest} (GATE_MIN_CARDS ${GATE_MIN_CARDS[gate]})`);
    check(graceOf(gate) === Math.max(1, GATE_MIN_CARDS[gate] - 1), `${gate.toUpperCase()}: grace ${graceOf(gate)} = the minimum minus one, at least one`);
  }
}
{
  const gate = 'and';
  // Slot 0 empty, two cards with empty neighbours: the grace of AND is two, so both are fetchable and it does not jam.
  check(!isJammed(gate, deckOf([0, 1, 0, 0, 0, 1, 0, 0, 0], [{ uid: 77, item: 'hand' }])), 'AND: two isolated cards are within the grace: fetchable, no jam');
  // Three cards, none fetchable under AND: past the grace, nothing passes, so it jams.
  const jammed = deckOf([0, 1, 0, 0, 0, 1, 0, 0, 1], [{ uid: 77, item: 'hand' }]);
  check(isJammed(gate, jammed), 'AND: three cards with none fetchable jam');
  check(fetchableIndices(gate, jammed).length === 0, 'the jammed deck has nothing fetchable');
  check(!isJammed(gate, deckOf(allOcc(N))), 'a full AND deck is fetchable, so it does not jam');
  check(!isJammed(gate, deckOf(new Array(N).fill(false), [{ uid: 5, item: 'h' }])), 'an empty deck with a hand card does not jam');
  check(!isJammed(gate, deckOf(new Array(N).fill(false))), 'an empty deck does not jam');
  // jamDeck: every slot card spills in ring order (kept with its restriction), every slot empties, every bit is 0, the
  // hands are untouched and prevBits equal the bits.
  const restricted = deckOf([1, 0, 0, 0, 0, 1, 0, 0, 0], [{ uid: 77, item: 'hand' }]);
  restricted.slots[5].restrictedTo = ['isabela'];
  const { deck: emptied, spilled } = jamDeck(restricted);
  check(spilled.length === 2 && spilled[0].item === 'item0' && spilled[1].item === 'item5', 'a jam spills every slot card in ring order');
  check(same(spilled[1].restrictedTo, ['isabela']) && spilled[0].restrictedTo === undefined, 'a spilled card keeps its restriction');
  check(emptied.slots.every((s) => s.item === null && s.bit === 0 && s.uid === null), 'a jam empties every slot and zeroes every bit');
  check(same(emptied.prevBits, bitsOf(emptied)) && same(emptied.hand, restricted.hand), 'a jam sets prevBits to the bits and leaves the hands');
  check(!isJammed(gate, emptied), 'the emptied deck does not jam');
}
{
  // A deck with no more cards than its grace never jams and every card in it is fetchable, at every real size, all gates.
  const rng = rngFrom(4242);
  let bad = 0, checked = 0;
  for (const gate of GATE_KEYS) {
    for (const n of [N, ...CHAR_NAMES.map((name) => SYLLADEX_CAPACITY[name])]) {
      const g = graceOf(gate);
      for (let k = 0; k < 60; k++) {
        const held = 1 + Math.floor(rng() * g);
        const occ = new Array(n).fill(false);
        while (occ.filter(Boolean).length < held) occ[Math.floor(rng() * n)] = true;
        const deck = deckOf(occ);
        checked += 1;
        if (isJammed(gate, deck) || fetchableIndices(gate, deck).length !== held) bad += 1;
      }
    }
  }
  check(bad === 0, `a deck with no more cards than its grace never jams and all its cards are fetchable (${checked} decks)`);
  // From an empty deck: one pickup never jams for any gate and size, and for AND any one or two placements never jam.
  let jamOne = 0, jamTwo = 0, tried = 0;
  for (const gate of GATE_KEYS) {
    for (const n of [N, ...CHAR_NAMES.map((name) => SYLLADEX_CAPACITY[name])]) {
      const res = pickup(seed(newDeck(n)), { uid: 1, item: 'first' }, 'slot');
      tried += 1;
      if (!res.ok || isJammed(gate, res.deck)) jamOne += 1;
      if (gate === 'and') {
        for (let i = 0; i < n; i++) {
          for (let j = i + 1; j < n; j++) {
            const first = placeCard(seed(newDeck(n)), i, { uid: 1, item: 'a' });
            const second = placeCard(first.deck, j, { uid: 2, item: 'b' });
            if (!second.ok || isJammed(gate, second.deck)) jamTwo += 1;
          }
        }
      }
    }
  }
  check(jamOne === 0 && jamTwo === 0, `from an empty deck, one pickup never jams (${tried} gate and size cases), and two AND placements never jam at any pair of slots (${jamTwo} failures)`);
}
{
  // Random play at every real size (and every gate at the ring size): the jam applied after every action leaves no deck
  // holding cards with none fetchable, and a jam empties the deck.
  let stuckLeft = 0, jams = 0, badJams = 0, actions = 0;
  const sizes = [...CHAR_NAMES.map((name) => ({ n: SYLLADEX_CAPACITY[name], gate: SYLLADEX_GATE[name] })),
    ...GATE_KEYS.map((gate) => ({ n: N, gate }))];
  sizes.forEach(({ n, gate }, si) => {
    const rng = rngFrom(900 + si);
    for (let run = 0; run < REAL_RUNS; run++) {
      const uidRef = { n: 0 };
      let deck = seed(newDeck(n));
      for (let k = 0; k < STEPS; k++) {
        const step = randomAction(gate, deck, rng, uidRef);
        if (!step) continue;
        actions += 1;
        let next = step.deck;
        if (isJammed(gate, next)) {
          const held = next.slots.filter((s) => s.item).length;
          const { deck: emptied, spilled } = jamDeck(next);
          jams += 1;
          if (spilled.length !== held || emptied.slots.some((s) => s.item || s.bit) || !same(emptied.hand, next.hand)) badJams += 1;
          next = emptied;
        }
        if (isJammed(gate, next)) stuckLeft += 1;
        deck = next;
      }
    }
  });
  check(stuckLeft === 0 && badJams === 0, `the jam rule holds: no deck is left stuck at any real size (${actions} actions, ${jams} jams spilled)`);
}

// ---- (f) the grids: columns = letters, rows = a, e, i, o, u, y ----
for (const name of CHAR_NAMES) {
  const cols = name.replace(/[^a-z]/gi, '').length;
  const rows = (name.match(/[aeiouy]/gi) || []).length;
  const [wc, wr] = GRID_WANT[name];
  check(cols === wc && rows === wr, `${name}: grid ${cols} x ${rows} (letters x vowels with y)`);
  check(SYLLADEX_GRID[name]?.cols === cols && SYLLADEX_GRID[name]?.rows === rows, `${name}: SYLLADEX_GRID matches the name`);
  check(SYLLADEX_CAPACITY[name] === cols * rows, `${name}: capacity ${cols * rows} is columns x rows`);
}
check(SYLLADEX_CAPACITY.tyson === 10 && SYLLADEX_GRID.tyson.cols === 5 && SYLLADEX_GRID.tyson.rows === 2, 'Tyson is 5 x 2 (10 slots)');
{
  // The ring at each real size: the slots in reading order, the last wraps to slot 0.
  let bad = 0;
  for (const name of CHAR_NAMES) {
    const n = SYLLADEX_CAPACITY[name];
    if (ringLeft(0, n) !== n - 1 || ringRight(n - 1, n) !== 0 || ringRight(n / 2 - 1, n) !== n / 2) bad += 1;
  }
  check(bad === 0, 'the ring is the slots in reading order at every real size (the last slot wraps to slot 0)');
}

// ---- (g) information: random play per gate ----
// Not a failure: the averages depend on the play. Shows, per gate, how many slots are fetchable on average, and how often
// an action would leave the deck jammed (the jam rule then spills it).
console.log('\nRandom play (per gate, every sampled state of the run). Information only:');
console.log('gate     fetchable of 9   actions that jam');
for (const gate of GATE_KEYS) {
  const rng = rngFrom(1000 + GATE_KEYS.indexOf(gate));
  const uidRef = { n: 0 };
  let fetchSum = 0, count = 0, jams = 0, acts = 0;
  for (let run = 0; run < RUNS / 4; run++) {
    let deck = seed(newDeck(N));
    for (let k = 0; k < STEPS; k++) {
      const step = randomAction(gate, deck, rng, uidRef);
      if (!step) continue;
      acts += 1;
      if (isJammed(gate, step.deck)) jams += 1;
      deck = isJammed(gate, step.deck) ? jamDeck(step.deck).deck : step.deck;
      fetchSum += fetchableIndices(gate, deck).length;
      count += 1;
    }
  }
  console.log(`${gate.toUpperCase().padEnd(8)} ${(fetchSum / count).toFixed(2).padEnd(16)} ${((jams / acts) * 100).toFixed(1)}%`);
}

console.log(failures ? `\n${failures} failure(s).` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);
