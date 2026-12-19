// checkBinaryModus.mjs: proves the binary + logic gate fetch modus follows its rules. Run from public/games/switch:
//   node map/sylladex/checkBinaryModus.mjs [--runs=2000] [--steps=40]
// It imports the real engine (map/sylladex/binary.js, modi.js), so it checks the game's code, not a copy. The expected
// truth tables and the expected averages are written out here, independently.
//   (a) every gate's output over all (L, R, prevL) inputs matches its truth table
//   (b) the cases: AND on a fixed bit ring, XOR / XNOR decks, NOR escape, NOT chain, BUFFER delay, AND wrap, empty
//       slots keep their bits through any sequence of actions
//   (c) random play per gate: the average number of lit slots (of 9) and fetchable slots (occupied and lit), and the
//       share of states with nothing fetchable, next to the expected values (information only)
//   (d) no hard lock: from any state with a non-empty hand, some deck action exists; full-deck dead ends are reported
// Exit code 1 on any failure. The averages table is information; its expected values are the spec's.

import { GATE_KEYS, gateOutput, newDeck, seed, bitsOf, fetchableIndices, slotCheck, placeCard, fetchSlot,
  takeFromHand, captchalogueFromHand, pickup, isFull, handFull, ringLeft, ringRight } from './binary.js';
import { SYLLADEX_GATE, SYLLADEX_CAPACITY, HAND_SIZE } from './modi.js';

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, ...v] = a.replace(/^--/, '').split('=');
  return [k, v.join('=')];
}));
const RUNS = Number(args.runs || 2000);
const STEPS = Number(args.steps || 40);
const N = 9;

let failures = 0;
const fail = (msg) => { failures += 1; console.log(`FAIL: ${msg}`); };
const check = (ok, msg) => { if (ok) console.log(`ok: ${msg}`); else fail(msg); };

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

// A deck of n slots: the bits given, the slots marked occupied (or empty), an empty hand.
function deckWith(bits, occupied) {
  return {
    slots: bits.map((bit, i) => ({ item: occupied[i] ? `item${i}` : null, bit, uid: occupied[i] ? i + 1 : null })),
    prevBits: [...bits],
    hand: []
  };
}
const allOccupied = (n) => new Array(n).fill(true);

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
check(JSON.stringify(GATE_KEYS) === JSON.stringify(Object.keys(TRUTH)), 'the engine has the eight gates');
for (const gate of Object.keys(TRUTH)) {
  let bad = 0;
  for (const L of [0, 1]) for (const R of [0, 1]) for (const prevL of [0, 1]) {
    // Slot 0 of a 3-slot ring: left is slot 2, right is slot 1.
    const deck = { slots: [{ item: 'x', bit: 0, uid: 1 }, { item: null, bit: R, uid: null }, { item: null, bit: L, uid: null }], prevBits: [0, 0, prevL], hand: [] };
    const want = TRUTH[gate](L, R, prevL) ? 1 : 0;
    const got = gateOutput(gate, { L, R, prevL });
    const page = slotCheck(gate, deck, 0);
    if (got !== want || page.ok !== (want === 1)) bad += 1;
  }
  check(bad === 0, `${gate.toUpperCase()} truth table over all (L, R, prevL) inputs`);
}
check(SYLLADEX_GATE.isabela === 'and' && SYLLADEX_CAPACITY.isabela === 12, 'Isabela is AND with 12 slots');
check(Object.keys(SYLLADEX_GATE).length === 8 && new Set(Object.values(SYLLADEX_GATE)).size === 8, 'eight characters, one gate each');

// ---- (b) the cases ----
{
  // AND on bits 1 0 1 1 0 0 1 0 1: slot i fetchable iff both ring neighbours are 1.
  const bits = [1, 0, 1, 1, 0, 0, 1, 0, 1];
  const want = [];
  for (let i = 0; i < N; i++) if (bits[(i - 1 + N) % N] === 1 && bits[(i + 1) % N] === 1) want.push(i);
  const got = fetchableIndices('and', deckWith(bits, allOccupied(N)));
  check(JSON.stringify(got) === JSON.stringify(want), `AND on bits 1 0 1 1 0 0 1 0 1 fetches [${got}] (formula: [${want}])`);
}
{
  const zeros = deckWith(new Array(N).fill(0), allOccupied(N));
  const ones = deckWith(new Array(N).fill(1), allOccupied(N));
  check(fetchableIndices('xor', ones).length === 0 && fetchableIndices('xor', zeros).length === 0, 'XOR: an all-1 and an all-0 deck fetch nothing');
  check(fetchableIndices('xnor', ones).length === N, 'XNOR: an all-1 deck fetches every occupied slot');
}
{
  // NOR escape: with an empty slot a captchalogue is always accepted and flips that slot's bit, whatever the bits.
  const rng = rngFrom(11);
  let refused = 0, unflipped = 0, tried = 0;
  for (const gate of GATE_KEYS) {
    for (let k = 0; k < 300; k++) {
      const bits = Array.from({ length: N }, () => (rng() < 0.5 ? 1 : 0));
      const occ = Array.from({ length: N }, () => rng() < 0.7);
      const deck = deckWith(bits, occ);
      const empties = deck.slots.map((s, i) => (s.item ? -1 : i)).filter((i) => i >= 0);
      if (!empties.length) continue;
      const i = empties[Math.floor(rng() * empties.length)];
      tried += 1;
      const placed = placeCard(deck, i, { uid: 99, item: 'new' });
      if (!placed.ok) refused += 1;
      else if (placed.deck.slots[i].bit === deck.slots[i].bit) unflipped += 1;
    }
  }
  check(refused === 0 && unflipped === 0, `NOR escape and every gate: a captchalogue into an empty slot is always accepted and flips its bit (${tried} cases)`);
}
{
  // NOT: bits 0 1 0 1 ... (slot 0 = 0). Slot 1 is fetchable; after fetching it its bit is 0 and slot 2 becomes fetchable.
  const bits = [0, 1, 0, 1, 0, 1, 0, 1, 0];
  let deck = deckWith(bits, allOccupied(N));
  check(slotCheck('not', deck, 1).ok, 'NOT: bits 0 1 0 1 ..., slot 1 is fetchable');
  check(!slotCheck('not', deck, 2).ok, 'NOT: slot 2 is locked before the fetch');
  const res = fetchSlot('not', deck, 1);
  deck = res.deck;
  check(res.ok && deck.slots[1].bit === 0, 'NOT: fetching slot 1 flips its bit to 0');
  check(slotCheck('not', deck, 2).ok, 'NOT: after the fetch slot 2 is fetchable');
}
{
  // BUFFER delay: a captchalogue that lights the target's left neighbour does not unlock the target at once; one more
  // deck action does. Target 4, left neighbour 3 (empty, bit 0), another empty slot 7 for the second action.
  const bits = [1, 0, 1, 0, 0, 1, 0, 0, 1];
  const occ = [true, true, true, false, true, true, true, false, true];
  let deck = deckWith(bits, occ);
  check(!slotCheck('buffer', deck, 4).ok, 'BUFFER: the target starts locked (left neighbour dark)');
  deck = placeCard(deck, 3, { uid: 50, item: 'a' }).deck;
  check(deck.slots[3].bit === 1, 'BUFFER: captchalogue into slot 3 lights it');
  check(!slotCheck('buffer', deck, 4).ok, 'BUFFER: one action later the target is still locked (it read the old bit)');
  deck = placeCard(deck, 7, { uid: 51, item: 'b' }).deck;
  check(slotCheck('buffer', deck, 4).ok, 'BUFFER: the next deck action unlocks the target');
}
{
  // AND wrap: bits[N-1] = 1 and bits[1] = 1 make slot 0 fetchable (its neighbours are slot N-1 and slot 1).
  const bits = new Array(N).fill(0);
  bits[N - 1] = 1;
  bits[1] = 1;
  const got = fetchableIndices('and', deckWith(bits, allOccupied(N)));
  check(got.includes(0), `AND wrap: slot 0 fetchable from neighbours ${N - 1} and 1 (fetchable: [${got}])`);
  check(ringLeft(0, N) === N - 1 && ringRight(N - 1, N) === 0, 'ring: left of 0 is N-1, right of N-1 is 0');
}
{
  // Empty slots keep their bits: over random action sequences only the acted slot's bit changes.
  const rng = rngFrom(23);
  let violations = 0, steps = 0;
  for (let run = 0; run < 300; run++) {
    const gate = GATE_KEYS[run % GATE_KEYS.length];
    let deck = seed(newDeck(N));
    for (let k = 0; k < 30; k++) {
      const before = bitsOf(deck);
      const r = rng();
      let target = -1;
      let next = null;
      if (deck.hand.length && r < 0.4) {
        target = Math.floor(rng() * N);
        const res = captchalogueFromHand(deck, Math.floor(rng() * deck.hand.length), target);
        if (res.ok) next = res.deck; else target = -1;
      } else if (r < 0.7) {
        const f = fetchableIndices(gate, deck);
        if (f.length) {
          target = f[Math.floor(rng() * f.length)];
          const res = fetchSlot(gate, deck, target, { toHand: !handFull(deck) });
          if (res.ok) next = res.deck; else target = -1;
        }
      } else {
        const res = pickup(deck, { uid: 1000 + k, item: `p${k}` }, rng() < 0.5 ? 'slot' : 'hand');
        if (res.ok) { next = res.deck; target = res.slot ?? -1; }
      }
      if (!next) continue;
      steps += 1;
      const after = bitsOf(next);
      for (let j = 0; j < N; j++) {
        if (j === target) { if (after[j] !== before[j] ^ 1) violations += 1; }
        else if (after[j] !== before[j]) violations += 1;
      }
      deck = next;
    }
  }
  check(violations === 0, `empty slots keep their bits: only the acted slot flips (${steps} actions)`);
}

// ---- (c) random play: averages ----
// The spec's expected values (lit slots of 9, for random bits): OR/NAND 6.75, XOR/XNOR/NOT/BUFFER 4.5, AND/NOR 2.25.
const EXPECT = { or: 6.75, nand: 6.75, xor: 4.5, xnor: 4.5, not: 4.5, buffer: 4.5, and: 2.25, nor: 2.25 };
const fetchableStates = [];   // per gate, for (d)

// One random-play run: the deck starts empty and takes captchalogues, fetches and swaps. Returns the sampled states.
function playRun(gate, rng, steps, uidRef) {
  let deck = seed(newDeck(N));
  const samples = [];
  for (let k = 0; k < steps; k++) {
    const r = rng();
    const fetchable = fetchableIndices(gate, deck);
    if (deck.hand.length && r < 0.35) {
      const res = captchalogueFromHand(deck, Math.floor(rng() * deck.hand.length), Math.floor(rng() * N));
      if (res.ok) deck = res.deck;
    } else if (fetchable.length && r < 0.7) {
      const i = fetchable[Math.floor(rng() * fetchable.length)];
      const res = fetchSlot(gate, deck, i, { toHand: !handFull(deck) });
      if (res.ok) deck = res.deck;
    } else {
      uidRef.n += 1;
      const res = pickup(deck, { uid: uidRef.n, item: `c${uidRef.n}` }, rng() < 0.5 ? 'slot' : 'hand');
      if (res.ok) deck = res.deck;
    }
    samples.push(deck);
  }
  return samples;
}

const table = [];
let playDeadEnds = 0, playStates = 0;
for (const gate of GATE_KEYS) {
  const rng = rngFrom(1000 + GATE_KEYS.indexOf(gate));
  const uidRef = { n: 0 };
  let litSum = 0, fetchSum = 0, nothing = 0, count = 0;
  for (let run = 0; run < RUNS; run++) {
    for (const deck of playRun(gate, rng, STEPS, uidRef)) {
      let lit = 0;
      for (let i = 0; i < N; i++) lit += gateOutput(gate, neighbourVals(deck, i));
      const fetch = fetchableIndices(gate, deck).length;
      litSum += lit;
      fetchSum += fetch;
      if (fetch === 0) nothing += 1;
      count += 1;
      playStates += 1;
      if (isFull(deck) && deck.hand.length === 0 && fetch === 0) playDeadEnds += 1;
    }
  }
  table.push({ gate, lit: litSum / count, fetch: fetchSum / count, nothing: nothing / count, expect: EXPECT[gate] });
}
function neighbourVals(deck, i) {
  const n = deck.slots.length;
  const l = ringLeft(i, n);
  const r = ringRight(i, n);
  return { L: deck.slots[l].bit, R: deck.slots[r].bit, prevL: deck.prevBits[l] ?? deck.slots[l].bit };
}

// Information, not a failure: the expected values assume uniform random bits; real play drifts from them.
console.log('\nRandom play (per gate, every sampled state of the run). Information only:');
console.log('gate     lit of 9 (expect)   fetchable of 9   nothing fetchable');
for (const row of table) {
  const pad = (s, n) => String(s).padEnd(n);
  console.log(`${pad(row.gate.toUpperCase(), 8)} ${pad(`${row.lit.toFixed(2)} (${row.expect.toFixed(2)})`, 19)} ${pad(row.fetch.toFixed(2), 16)} ${(row.nothing * 100).toFixed(1)}%`);
}

// ---- (d) no hard lock ----
// A deck action: a fetch of a fetchable occupied slot (into a hand, or straight out), or a hand card captchalogued into
// a slot (an empty one, or a swap when full). Checked with the real functions on random states.
// A hand card always has an action (an empty slot takes it, a full deck swaps it), so that is a hard check. A full deck
// with an empty hand and nothing lit has no deck action: it is a player-made dead end (the map cannot refuse a
// pickup into it, and nothing is fetchable). That is counted and reported as information, not a failure.
{
  let handStates = 0, handLocked = 0, fullStates = 0, fullDead = 0;
  for (const gate of GATE_KEYS) {
    const rng = rngFrom(77 + GATE_KEYS.indexOf(gate));
    for (let k = 0; k < RUNS; k++) {
      const bits = Array.from({ length: N }, () => (rng() < 0.5 ? 1 : 0));
      const occ = Array.from({ length: N }, () => rng() < 0.75);
      const hand = Array.from({ length: Math.floor(rng() * (HAND_SIZE + 1)) }, (_, h) => ({ uid: 500 + h, item: `h${h}` }));
      const deck = { ...deckWith(bits, occ), hand };
      if (hand.length > 0) {
        handStates += 1;
        let action = false;
        for (let i = 0; i < N && !action; i++) if (captchalogueFromHand(deck, 0, i).ok) action = true;
        if (!action) handLocked += 1;
      } else if (isFull(deck)) {
        fullStates += 1;
        if (fetchableIndices(gate, deck).length === 0) fullDead += 1;
      }
    }
  }
  check(handLocked === 0, `no hard lock: a hand card always has a deck action (${handStates} states with a hand card, ${handLocked} without)`);
  console.log(`info: full deck, empty hand, nothing fetchable: ${fullDead} of ${fullStates} random full-deck states; in random play ${playDeadEnds} of ${playStates} sampled states`);
}

// Sanity: placeCard refuses an occupied slot of a deck that is not full (the swap rule).
{
  const deck = deckWith([1, 0, 1, 0, 1, 0, 1, 0, 1], [true, true, false, true, true, true, true, true, true]);
  check(!placeCard(deck, 0, { uid: 9, item: 'z' }).ok, 'swap refused while the deck has an empty slot');
  const full = deckWith([1, 0, 1, 0, 1, 0, 1, 0, 1], allOccupied(N));
  const swapped = placeCard(full, 0, { uid: 9, item: 'z' });
  check(swapped.ok && swapped.displaced && swapped.displaced.item === 'item0', 'swap allowed in a full deck; the old card comes back');
  check(takeFromHand(full, 0).ok === false, 'takeFromHand refuses an empty hand');
  check(isFull(full) && !isFull(deck), 'isFull tells a full deck from one with a gap');
  check(HAND_SIZE === 2, 'two hands');
}

console.log(failures ? `\n${failures} failure(s).` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);
