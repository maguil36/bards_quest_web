// sylladex.test.mjs: the battlefield sylladex. The deck rules are the Switch game's (binary.js); these tests check what
// the fight does with them: the cards that rain down, Abuse taking one, the item button eating, throwing, fetching and
// putting back, jams, that no blow takes a card, and that no card is lost or doubled.
import { test, eq, ok, near, run, inStance } from './kit.mjs';
import { createWorld, step, emptyInput, DT } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { createRng } from '../sim/rng.js';
import { groundAt } from '../sim/ground.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { hurtPlayer } from '../sim/combat.js';
import { hurtStatue } from '../sim/field.js';
import { rainCards, updateSylladex, fetchable, nextFetch, forgetPress, deckAction } from '../sim/sylladex.js';
import { CARDS, THROWN, FALLING } from '../data/cards.js';
import { ENEMIES } from '../data/enemies.js';
import { TUNING } from '../data/tuning.js';
import { WEAPONS } from '../data/weapons.js';
import { SYLLADEX_ITEMS, START_DECKS } from '../../switch/map/sylladex/items.js';
import { SYLLADEX_CAPACITY, SYLLADEX_GATE } from '../../switch/map/sylladex/modi.js';
import { startDeckOf, fetchSlot, isJammed, fetchableIndices, emptyIndex, newDeck } from '../../switch/map/sylladex/binary.js';
import { rowView, initials, cardPrompt, cardToast } from '../ui/sylladexHud.js';
import { fill } from '../input/bindings.js';

const GATE = SYLLADEX_GATE.alexis;
const LIE = 0.06;   // m a landed card lies over the floor (sim/sylladex.js LIES)
const SEED = 21;

const fresh = (seed = SEED) => createWorld({ seed, scenario: 'empty' });
// A world where nothing gets in the way of the cards: no enemy acts, and no blow can hurt her.
const calm = (seed = SEED) => { const w = fresh(seed); w.debug.god = true; w.debug.freezeAI = true; return w; };
const ofType = (evs, type) => evs.filter((e) => e.type === type);

// One fixed step with an input. Returns the events of that step, copied.
function frame(w, extra = {}) {
  step(w, { ...emptyInput(), ...extra });
  return w.events.map((e) => ({ ...e }));
}
// `n` steps, the input for each one given by inputAt(i). Returns every event, in order.
function playSteps(w, n, inputAt = () => ({})) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(...frame(w, inputAt(i)));
  return out;
}
// The item button tapped: pressed on step 0, held for four steps, then let go on the fifth.
const TAP = (i) => (i < 4 ? { pressed: i === 0 ? { item: true } : {}, held: { item: true } } : {});
const tap = (w) => playSteps(w, 5, TAP);
// Held for longer than CARDS.hold, then let go.
const HOLD_STEPS = Math.ceil(CARDS.hold / DT) + 10;
const HOLD = (i) => (i <= HOLD_STEPS ? { pressed: i === 0 ? { item: true } : {}, held: { item: true } } : {});
const hold = (w) => playSteps(w, HOLD_STEPS + 1, HOLD);
const abusePress = (w) => frame(w, { pressed: { abuse: true } });

// Her deck, set by hand: the slots and the hand as START_DECKS writes them. Clears the field of anything it held.
// (The fight starts her with the Switch deck, the jawbreaker in her hand moved into slot 1: setDeck gives the old 5 cards back.)
function setDeck(w, slots, hand = []) {
  const { deck, nextUid } = startDeckOf(SYLLADEX_CAPACITY.alexis, { slots, hand });
  w.sylladex.deck = deck;
  w.sylladex.nextUid = nextUid;
}
const setHand = (w, ...items) => { w.sylladex.deck.hand = items.map((item) => ({ uid: w.sylladex.nextUid++, item })); };
// A card lying on the field (or in the air), as the sim would have it.
function dropCard(w, item, pos, { landed = true, since = w.time - 5 } = {}) {
  const s = w.sylladex;
  const c = { id: s.nextCard++, item, pos: v(pos.x, pos.y, pos.z), vel: v(), landed, since };
  s.cards.push(c);
  return c;
}
// A landed card in her reach, a metre in front of her feet.
const inReachCard = (w, item = 'coldPizza') => dropCard(w, item, v(1, LIE, 0));
const cardsIn = (w) => w.sylladex.deck.slots.filter((s) => s.item).length + w.sylladex.deck.hand.length;
const flying = (w) => w.projectiles.filter((p) => p.item && !p.dead);

// An enemy in front of her, broken and so open to an Abuse.
function brokenPawn(w, dist = 1.2) {
  const e = spawnEnemy(w, 'pawn', v(0, 0, -dist));
  e.hp = e.maxHp * TUNING.abuse.brokenAt;
  e.broken = true;
  w.debug.freezeAI = true;
  return e;
}

// ---------- the deck and the field ----------

test('a new world gives her the Switch starting deck, with her hands free and nothing on the field', () => {
  const w = fresh();
  const { deck } = w.sylladex;
  eq(deck.slots.length, SYLLADEX_CAPACITY.alexis, 'one ring slot per deck place');
  eq(deck.slots.length, 18, 'a 6 by 3 grid');
  // The Switch hand card (the jawbreaker) goes into the first empty slot, so her hands start empty.
  const want = deck.slots.map((_, i) => START_DECKS.alexis.slots[i] ?? null);
  want[1] = 'jawbreaker';
  for (let i = 0; i < deck.slots.length; i++) {
    eq(deck.slots[i].item, want[i], `slot ${i}`);
  }
  eq(deck.hand.length, 0, 'hands free');
  eq(w.sylladex.pickupTo, 'slot', 'pickups go to a slot first');
  eq(w.sylladex.cards.length, 0, 'no card on the field in the empty arena');
  eq(flying(w).length, 0, 'nothing in the air');
});

test('the first wave brings CARDS.start cards that fall, land on the ground and rest there', () => {
  const w = createWorld({ seed: SEED, scenario: 'wave-1' });
  w.debug.freezeAI = true; w.debug.god = true;
  frame(w);
  eq(w.sylladex.cards.length, CARDS.start, 'the first wave drops CARDS.start');
  ok(w.sylladex.cards.every((c) => !c.landed), 'they start in the air');
  ok(w.sylladex.cards.every((c) => c.pos.y > groundAt(w, c.pos.x, c.pos.z) + CARDS.fall - 1), 'high above the floor');
  const lands = [];
  for (let i = 0; i < 8 / DT; i++) lands.push(...ofType(frame(w), 'cardLand'));
  eq(lands.length, CARDS.start, 'each one lands once');
  for (const c of w.sylladex.cards) {
    ok(c.landed, `card ${c.item} landed`);
    near(c.pos.y, groundAt(w, c.pos.x, c.pos.z) + LIE, 0.02, `${c.item} rests on the ground`);
  }
});

test('a later wave brings CARDS.perWave cards, and the first wave is not repeated', () => {
  const w = createWorld({ seed: SEED, scenario: 'wave-1' });
  w.debug.freezeAI = true; w.debug.god = true;
  frame(w);
  eq(w.sylladex.cards.length, CARDS.start, 'first wave');
  // The wave's own event, as a later wave would send it (world.js delivers startEvents on the next step).
  w.startEvents.push({ type: 'waveStart', time: w.time, n: 2 });
  frame(w);
  eq(w.sylladex.cards.length, CARDS.start + CARDS.perWave, 'second wave adds CARDS.perWave');
  w.startEvents.push({ type: 'waveStart', time: w.time, n: 3 });
  frame(w);
  eq(w.sylladex.cards.length, CARDS.start + 2 * CARDS.perWave, 'and a third');
});

test('rainCards never drops more than CARDS.most cards on the field at once', () => {
  const w = fresh();
  rainCards(w, 50);
  eq(w.sylladex.cards.length, CARDS.most, 'capped at CARDS.most');
  rainCards(w, 5);
  eq(w.sylladex.cards.length, CARDS.most, 'still capped with cards on the field');
});

test('the rain uses the sylladex dice, so the world dice stay where they were', () => {
  const a = fresh(9), b = fresh(9);
  rainCards(b, 4);
  for (let i = 0; i < 180; i++) { frame(a); frame(b); }
  eq(b.rng.next(), a.rng.next(), 'the next world die matches');
});
// ---------- Abuse takes a card ----------

// Pickups go to the first empty slot first (the default): her free hands are left alone.
test('Abuse beside a landed card takes it into the first empty slot, and her free hands are left alone', () => {
  const w = calm();
  inReachCard(w, 'coldPizza');
  const slot = emptyIndex(w.sylladex.deck);
  const evs = frame(w, { pressed: { abuse: true } });
  const taken = ofType(evs, 'cardTaken');
  eq(taken.length, 1, 'one card taken');
  eq(taken[0].where, 'slot', 'into the sylladex');
  eq(taken[0].slot, slot, 'the first empty slot');
  eq(taken[0].item, 'coldPizza', 'the card that lay there');
  eq(w.sylladex.cards.length, 0, 'it is off the field');
  eq(w.sylladex.deck.slots[slot].item, 'coldPizza', 'in that slot');
  eq(w.sylladex.deck.hand.length, 0, 'her hands stay empty');
});

test('with the sylladex full, Abuse takes the card into a free hand', () => {
  const w = calm();
  w.sylladex.deck = startDeckOf(SYLLADEX_CAPACITY.alexis, {
    slots: Object.fromEntries(Array.from({ length: SYLLADEX_CAPACITY.alexis }, (_, i) => [i, 'coughDrop'])), hand: []
  }).deck;
  inReachCard(w, 'coldPizza');
  const taken = ofType(frame(w, { pressed: { abuse: true } }), 'cardTaken');
  eq(taken.length, 1, 'taken');
  eq(taken[0].where, 'hand', 'into a free hand');
  eq(w.sylladex.deck.hand.map((c) => c.item).join(','), 'coldPizza', 'in her hand');
});

test('with pickups set to the hand, Abuse takes the card into a free hand, and into a slot when both hands are full', () => {
  const free = calm();
  free.sylladex.pickupTo = 'hand';
  inReachCard(free, 'coldPizza');
  const t1 = ofType(frame(free, { pressed: { abuse: true } }), 'cardTaken');
  eq(t1[0].where, 'hand', 'a free hand first');
  eq(free.sylladex.deck.hand.map((c) => c.item).join(','), 'coldPizza', 'in her hand');

  const full = calm();
  full.sylladex.pickupTo = 'hand';
  inReachCard(full, 'coldPizza');
  setHand(full, 'jawbreaker', 'herbalTea');
  const slot = emptyIndex(full.sylladex.deck);
  const t2 = ofType(frame(full, { pressed: { abuse: true } }), 'cardTaken');
  eq(t2[0].where, 'slot', 'hands full: into the sylladex');
  eq(t2[0].slot, slot, 'the first empty slot');
  eq(full.sylladex.deck.slots[slot].item, 'coldPizza', 'in that slot');
});

test('with the sylladex and both hands full, Abuse refuses and the card stays on the field', () => {
  const w = calm();
  const full = startDeckOf(SYLLADEX_CAPACITY.alexis, {
    slots: Object.fromEntries(Array.from({ length: SYLLADEX_CAPACITY.alexis }, (_, i) => [i, 'coughDrop'])),
    hand: ['jawbreaker', 'jawbreaker']
  });
  w.sylladex.deck = full.deck;
  w.sylladex.nextUid = full.nextUid;
  const c = inReachCard(w, 'coldPizza');
  const evs = frame(w, { pressed: { abuse: true } });
  eq(ofType(evs, 'sylladexFull').length, 1, 'sylladexFull');
  eq(ofType(evs, 'cardTaken').length, 0, 'nothing taken');
  ok(w.sylladex.cards.includes(c), 'the card stays on the field');
});

test('Abuse does not take a card out of reach, one still in the air, or one that only just landed', () => {
  const far = calm();
  const c1 = dropCard(far, 'coldPizza', v(3, LIE, 0));
  eq(ofType(frame(far, { pressed: { abuse: true } }), 'cardTaken').length, 0, 'out of reach');
  ok(far.sylladex.cards.includes(c1), 'still on the field (far)');

  const air = calm();
  const c2 = dropCard(air, 'coldPizza', v(1, 1.0, 0), { landed: false });
  eq(ofType(frame(air, { pressed: { abuse: true } }), 'cardTaken').length, 0, 'in the air');
  ok(air.sylladex.cards.includes(c2), 'still on the field (air)');

  const just = calm();
  const c3 = dropCard(just, 'coldPizza', v(1, LIE, 0), { since: just.time });
  eq(ofType(frame(just, { pressed: { abuse: true } }), 'cardTaken').length, 0, 'just landed');
  ok(just.sylladex.cards.includes(c3), 'still on the field (just landed)');
  // Once the wait is over the same card can be taken.
  run(just, CARDS.wait + DT);
  eq(ofType(frame(just, { pressed: { abuse: true } }), 'cardTaken').length, 1, 'taken after the wait');
});

test('Abuse on a broken enemy beside a card starts the Abuse, and the card stays', () => {
  const w = calm();
  brokenPawn(w, 1.2);
  const c = inReachCard(w, 'coldPizza');
  const evs = frame(w, { pressed: { abuse: true } });
  ok(ofType(evs, 'abuseStart').length === 1, 'the Abuse started');
  eq(ofType(evs, 'cardTaken').length, 0, 'the card was not taken');
  ok(w.sylladex.cards.includes(c), 'the card is still on the field');
});

// ---------- the item button, tapped and held ----------

test('a tap with food in hand and health missing heals the share the item gives, and eats the card', () => {
  const w = calm();
  setHand(w, 'jawbreaker');
  const heal = SYLLADEX_ITEMS.jawbreaker.use.heal;
  const p = w.player;
  p.hp = p.maxHp * 0.5;
  const evs = tap(w);
  near(p.hp, p.maxHp * (0.5 + heal), 1e-6, 'healed by heal x maxHp');
  eq(ofType(evs, 'cardEaten')[0].item, 'jawbreaker', 'the card eaten');
  eq(ofType(evs, 'heal').length, 1, 'a heal event');
  near(ofType(evs, 'heal')[0].amount, p.maxHp * heal, 1e-6, 'heal amount');
  eq(w.sylladex.deck.hand.length, 0, 'the card is gone');
});

test('a heal stops at full health', () => {
  const w = calm();
  setHand(w, 'jawbreaker');
  const p = w.player;
  p.hp = p.maxHp - 10;
  tap(w);
  eq(p.hp, p.maxHp, 'capped at the max');
});

test('a tap with food in hand at full health is refused and she keeps the card', () => {
  const w = calm();
  setHand(w, 'jawbreaker');
  const p = w.player;
  p.hp = p.maxHp;
  const evs = tap(w);
  const refused = ofType(evs, 'cardRefused');
  eq(refused.length, 1, 'refused');
  eq(refused[0].why, 'full', 'why full');
  eq(w.sylladex.deck.hand.length, 1, 'still in hand');
  eq(p.hp, p.maxHp, 'no health change');
});

test('a tap with a card that is not food throws it: a projectile with the item flies', () => {
  const w = calm();
  setHand(w, 'brassKnuckles');
  const evs = tap(w);
  eq(ofType(evs, 'cardThrown')[0].item, 'brassKnuckles', 'thrown');
  eq(w.sylladex.deck.hand.length, 0, 'out of hand');
  const pr = w.projectiles.find((p) => p.item === 'brassKnuckles');
  ok(!!pr, 'a projectile carries the item');
  ok(Math.hypot(pr.vel.x, pr.vel.y, pr.vel.z) > 1, 'it has speed');
  const before = Math.hypot(pr.pos.x, pr.pos.z);
  run(w, 0.05);
  ok(Math.hypot(pr.pos.x, pr.pos.z) > before || pr.dead, 'it moves away from her');
});

// A pawn 6 m in front of her, with hp to spare, and the item thrown at it. Returns the hp it lost, and the events.
function throwAtPawn(w, item) {
  const e = spawnEnemy(w, 'pawn', v(0, 0, -6));
  e.hp = e.maxHp = 300;
  setHand(w, item);
  const hp0 = e.hp;
  const evs = tap(w);
  evs.push(...playSteps(w, 1.2 / DT));
  return { lost: hp0 - e.hp, e, evs };
}

test('a thrown card hits an enemy 6 m ahead for its THROWN damage at zero Rage', () => {
  const w = calm();
  eq(w.player.rage, 0, 'no Rage');
  const { lost } = throwAtPawn(w, 'brassKnuckles');
  eq(lost, THROWN.brassKnuckles.damage, 'the damage in THROWN');
});

test('a thrown card with no THROWN entry hits for CARDS.damage', () => {
  const w = calm();
  ok(!THROWN.starChart && !SYLLADEX_ITEMS.starChart.use, 'star chart is a plain card');
  const { lost } = throwAtPawn(w, 'starChart');
  eq(lost, CARDS.damage, 'CARDS.damage');
});

test('a thrown card that hits falls back to the field, to be taken again', () => {
  const w = calm();
  const { lost, evs } = throwAtPawn(w, 'brassKnuckles');
  ok(lost > 0, 'it hit');
  const back = ofType(evs, 'cardLand').filter((e) => e.item === 'brassKnuckles');
  eq(back.length, 1, 'the card landed again');
  eq(w.sylladex.cards.filter((c) => c.item === 'brassKnuckles').length, 1, 'on the field');
});

test('a sprayPaint is used up when thrown, and leaves the enemy confused', () => {
  const w = calm();
  const { e, evs } = throwAtPawn(w, 'sprayPaint');
  ok(e.confusedUntil > w.time, 'confused into the future');
  ok(ofType(evs, 'confused').length >= 1, 'a confused event');
  ok(!ofType(evs, 'cardLand').some((x) => x.item === 'sprayPaint'), 'it does not land');
  run(w, 3 * CARDS.buffer);
  eq(w.sylladex.cards.filter((c) => c.item === 'sprayPaint').length, 0, 'it is not on the field');
  ok(!w.projectiles.some((p) => p.item === 'sprayPaint' && !p.dead), 'not in flight');
});

test('a spare bomb explodes where it lands and hurts, and is used up', () => {
  const w = calm();
  const { lost, evs } = throwAtPawn(w, 'spareBomb');
  ok(ofType(evs, 'explosion').length === 1, 'one explosion');
  ok(lost > 0, 'it hurts');
  ok(lost <= THROWN.spareBomb.blast.damage, 'no more than its blast damage');
  eq(w.sylladex.cards.filter((c) => c.item === 'spareBomb').length, 0, 'the bomb does not come back');
});

test('a tap with empty hands fetches the card the gate lets out', () => {
  const w = calm();
  w.sylladex.deck.hand = [];
  const before = fetchable(w.sylladex.deck);
  const evs = tap(w);
  const got = ofType(evs, 'cardFetched');
  eq(got.length, 1, 'one fetch');
  ok(before.includes(got[0].slot), `slot ${got[0].slot} is fetchable`);
  eq(w.sylladex.deck.hand.length, 1, 'the card is in hand');
  eq(w.sylladex.deck.hand[0].item, got[0].item, 'the fetched card is the one in hand');
});

test('an empty deck refuses a fetch with why empty', () => {
  const w = calm();
  w.sylladex.deck = newDeck(SYLLADEX_CAPACITY.alexis);
  const evs = tap(w);
  const refused = ofType(evs, 'cardRefused');
  eq(refused.length, 1, 'refused');
  eq(refused[0].why, 'empty', 'why empty');
  eq(refused[0].item, null, 'no item');
});

test('the starting deck jams when its first card is fetched: every card left spills out and lands', () => {
  const w = calm();
  setDeck(w, START_DECKS.alexis.slots);   // the five slot cards, and empty hands
  const left = w.sylladex.deck.slots.filter((s) => s.item).length - 1;
  const evs = tap(w);
  eq(ofType(evs, 'cardFetched').length, 1, 'fetched');
  const jam = ofType(evs, 'sylladexJam');
  eq(jam.length, 1, 'a jam');
  eq(jam[0].count, left, 'every remaining slot card spills');
  eq(w.sylladex.deck.slots.filter((s) => s.item).length, 0, 'the slots are empty');
  eq(flying(w).length, left, 'one projectile per spilled card');
  ok(flying(w).every((p) => p.item), 'each carries its item');
  run(w, 4);
  eq(w.sylladex.cards.length, left, 'every spilled card ends on the field');
  ok(w.sylladex.cards.every((c) => c.landed), 'all of them landed');
});

test('a jam says what was in the slots when it burst, so the row on the screen can show them', () => {
  const w = calm();
  setDeck(w, START_DECKS.alexis.slots);
  const evs = tap(w);
  const fetched = ofType(evs, 'cardFetched')[0];
  const jam = ofType(evs, 'sylladexJam');
  eq(jam.length, 1, 'a jam');
  eq(jam[0].slots.length, SYLLADEX_CAPACITY.alexis, 'one entry per slot');
  // The fetched card had already left its slot: the burst sees the rest, and an empty slot is null.
  for (let i = 0; i < SYLLADEX_CAPACITY.alexis; i++) {
    const want = i === fetched.slot ? null : START_DECKS.alexis.slots[i] ?? null;
    eq(jam[0].slots[i], want, `slot ${i}`);
  }
});

test('a spilled card hits an enemy standing in its way', () => {
  const w = calm();
  setDeck(w, START_DECKS.alexis.slots);
  tap(w);
  const pr = flying(w)[0];
  ok(!!pr, 'a spilled card in the air');
  // Put the enemy where that card will be as it passes, 1.5 m out along its flight (body centre at 0.8 m).
  const flat = Math.hypot(pr.vel.x, pr.vel.z) || 1;
  const t = 1.5 / flat;
  const ux = pr.vel.x / flat, uz = pr.vel.z / flat;
  const y = pr.pos.y + pr.vel.y * t - 0.5 * pr.gravity * t * t;
  const e = spawnEnemy(w, 'pawn', v(pr.pos.x + ux * 1.5, y - 0.8, pr.pos.z + uz * 1.5));
  e.hp = e.maxHp = 200;
  const hp0 = e.hp;
  playSteps(w, 0.6 / DT);
  ok(e.hp < hp0, `the enemy was hit (${hp0} -> ${e.hp})`);
  eq(hp0 - e.hp, CARDS.burst.damage, 'hit for the burst damage');
});

// Every way to pick k of the n slots, in order.
function* picks(n, k, from = 0, acc = []) {
  if (acc.length === k) { yield acc; return; }
  for (let i = from; i < n; i++) yield* picks(n, k, i + 1, [...acc, i]);
}

test('the next card is the first one the gate lets out, and which one it is never decides about a jam', () => {
  // Every layout of 3 or 4 cards on the ring. (All 262,143 decks were tried once: the same.)
  const N = SYLLADEX_CAPACITY.alexis;
  let layouts = 0;
  for (const k of [3, 4]) for (const slots of picks(N, k)) {
    const { deck } = startDeckOf(N, { slots: Object.fromEntries(slots.map((i) => [i, 'coughDrop'])), hand: [] });
    const all = fetchableIndices(GATE, deck);
    eq(nextFetch(deck), all[0] ?? -1, `next of ${slots}`);
    if (all.length < 2) continue;
    layouts++;
    eq(new Set(all.map((i) => isJammed(GATE, fetchSlot(GATE, deck, i).deck))).size, 1, `jams of ${slots}`);
  }
  ok(layouts > 1000, `layouts with a choice (${layouts})`);
});

test('holding the item button puts the card in hand into the first empty slot and does not use it', () => {
  const w = calm();
  const p = w.player;
  p.hp = p.maxHp * 0.5;
  setHand(w, 'jawbreaker');
  const slot = emptyIndex(w.sylladex.deck);
  const evs = hold(w);
  const stored = ofType(evs, 'cardStored');
  eq(stored.length, 1, 'stored');
  eq(stored[0].item, 'jawbreaker', 'the card in hand');
  eq(stored[0].slot, slot, 'the first empty slot');
  eq(w.sylladex.deck.slots[slot].item, 'jawbreaker', 'it is in that slot');
  eq(w.sylladex.deck.hand.length, 0, 'the hand is empty');
  eq(ofType(evs, 'cardEaten').length, 0, 'not eaten');
  eq(ofType(evs, 'cardThrown').length, 0, 'not thrown');
  eq(p.hp, p.maxHp * 0.5, 'no health change');
});

// A light swing from step 0 with the item button held from the same step, let go on step `release` (or never). Returns the
// step her swing ended on, and the events and the step each event came on.
function swingWithHold(w, end, release) {
  const log = [];
  frame(w, { pressed: { light: true, item: true }, held: { light: true, item: true } });
  for (let i = 1; i <= end + 60; i++) {
    const held = release === null || i < release;
    const evs = frame(w, held ? { held: { item: true } } : {});
    for (const e of evs) log.push({ i, e });
  }
  return log;
}

test('a hold of the item button puts the card back on the step she is free, not during her swing', () => {
  const { end } = swingEnd('jawbreaker');
  const w = calm();
  setHand(w, 'jawbreaker');
  // The button is held long enough by step ~21, but she is busy until the swing ends: the card waits for her.
  const stored = swingWithHold(w, end, null).filter((x) => x.e.type === 'cardStored');
  eq(stored.length, 1, 'stored once');
  ok(stored[0].i >= end, `not stored while swinging (step ${stored[0].i}, swing ends at ${end})`);
  ok(stored[0].i - end <= 1, `stored as she is free (step ${stored[0].i}, swing ends at ${end})`);
  eq(w.sylladex.deck.hand.length, 0, 'the card left her hand');
});

test('a hold long enough but let go in her swing still puts the card back once she is free, and is no tap', () => {
  const { end } = swingEnd('jawbreaker');
  const w = calm();
  setHand(w, 'jawbreaker');
  w.player.hp = w.player.maxHp * 0.5;   // a tap would eat it: that must not happen either
  // Held past CARDS.hold (21 steps) and let go 3 steps before she is free: still in the swing.
  ok(end - 3 > Math.ceil(CARDS.hold / DT), 'the button was held past CARDS.hold before she was free');
  const log = swingWithHold(w, end, end - 3);
  const stored = log.filter((x) => x.e.type === 'cardStored');
  eq(stored.length, 1, 'stored once');
  ok(stored[0].i >= end && stored[0].i - end <= 1, `as she is free (step ${stored[0].i}, swing ends at ${end})`);
  eq(log.filter((x) => x.e.type === 'cardEaten' || x.e.type === 'cardThrown' || x.e.type === 'cardFetched').length, 0, 'no tap');
  eq(w.sylladex.deck.hand.length, 0, 'out of her hand');
});

// ---------- no blow takes a card ----------

// Her health hit by `amount`, then the sylladex reads it (world.events between steps is only seen by updateSylladex).
function hurtBy(w, amount) {
  const p = w.player;
  p.invuln = 0;
  p.state = 'free';
  w.debug.god = false;
  w.events.length = 0;
  hurtPlayer(w, { amount, from: v(), sourceId: null, projectile: false });
  updateSylladex(w, emptyInput(), DT);
  w.debug.god = true;
}

test('no blow takes a card: a hurt of 20, 34 or 90 leaves every card in the slots and in her hand', () => {
  for (const amount of [20, 34, 90]) {
    const w = calm();
    // Ten cards in the slots, and one in her hand.
    setDeck(w, Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, 'coughDrop'])));
    setHand(w, 'jawbreaker');
    const before = cardsIn(w), slotsBefore = w.sylladex.deck.slots.filter((s) => s.item).length;
    hurtBy(w, amount);
    eq(ofType(w.events, 'playerHurt').length, 1, `a hurt of ${amount} lands`);
    eq(cardsIn(w), before, `a hurt of ${amount}: every card stays`);
    eq(w.sylladex.deck.slots.filter((s) => s.item).length, slotsBefore, `a hurt of ${amount}: the slots keep theirs`);
    eq(w.sylladex.deck.hand.length, 1, `a hurt of ${amount}: the hand keeps its card`);
    eq(w.sylladex.cards.length, 0, `a hurt of ${amount}: none on the board`);
  }
});

test('a hit of 40 from any enemy type takes no card', () => {
  for (const type of Object.keys(ENEMIES)) {
    const w = calm(), e = spawnEnemy(w, type, v(0, 0, -2));
    setHand(w, 'jawbreaker');
    const before = cardsIn(w);
    w.player.invuln = 0;
    w.debug.god = false;
    w.events.length = 0;
    hurtPlayer(w, { amount: 40, from: { ...e.pos }, sourceId: e.id });
    eq(ofType(w.events, 'playerHurt').length, 1, `the ${type} hits her`);
    updateSylladex(w, emptyInput(), DT);
    eq(cardsIn(w), before, `the ${type}: every card stays`);
    eq(w.sylladex.cards.length, 0, `the ${type}: none on the board`);
  }
});

test('a guard broken by a pawn or by a rook takes no card', () => {
  const broken = (type) => {
    const w = calm(), e = spawnEnemy(w, type, v(0, 0, -2)), before = cardsIn(w), p = w.player;
    w.debug.god = false;
    inStance(w, 5);
    p.blockTime = WEAPONS[p.weapon].guard.window;   // too late to parry
    p.guard = 0.01;
    w.events.length = 0;
    hurtPlayer(w, { amount: 10, from: { ...e.pos }, sourceId: e.id });
    eq(ofType(w.events, 'guardBreak').length, 1, `the ${type} breaks her guard`);
    updateSylladex(w, emptyInput(), DT);
    return [before - cardsIn(w), w.sylladex.cards.length];
  };
  for (const type of ['pawn', 'rook']) {
    const [gone, board] = broken(type);
    eq(gone, 0, `a ${type} breaks her guard: every card stays`);
    eq(board, 0, `a ${type} breaks her guard: none on the board`);
  }
});

test('her death by a blow takes no card either', () => {
  const w = calm();
  setHand(w, 'jawbreaker');
  const before = cardsIn(w);
  w.player.hp = 1;
  hurtBy(w, 40);
  eq(w.player.state, 'dead', 'she dies');
  eq(cardsIn(w), before, 'every card stays');
  eq(w.sylladex.cards.length, 0, 'none on the board');
});

test('half a minute of a real rook hitting her takes no card', () => {
  const w = fresh(), before = cardsIn(w);
  spawnEnemy(w, 'rook', v(0, 0, -4));
  let hard = 0;
  playSteps(w, 30 / DT, () => { w.player.hp = w.player.maxHp; hard += ofType(w.events, 'playerHurt').filter((e) => e.by === 'rook' && e.amount >= 20).length; return {}; });
  ok(hard >= 3, `it hit her hard ${hard} times`);
  eq(cardsIn(w), before, 'every card is where it was');
  eq(w.sylladex.cards.length, 0, 'and none lies on the board');
});

test('a statue breaking drops one card at the statue', () => {
  const w = calm();
  const s = w.field.statues[0];
  w.events.length = 0;
  hurtStatue(w, s, 1e6);
  updateSylladex(w, emptyInput(), DT);
  eq(w.sylladex.cards.length, 1, 'one card');
  ok(FALLING.includes(w.sylladex.cards[0].item), 'a card from the falling list');
  near(w.sylladex.cards[0].pos.x, s.x, 1.5, 'near the statue (x)');
  near(w.sylladex.cards[0].pos.z, s.z, 1.5, 'near the statue (z)');
});

// ---------- the ledger ----------

test('no card is ever lost or doubled over a minute of random taps, holds, pick-ups and blows', () => {
  const w = calm(11);
  const s = w.sylladex, rng = createRng(4242);
  const deckCount = () => cardsIn(w) + s.cards.length + flying(w).length;
  const start = deckCount();
  const onceItems = new Set(Object.keys(THROWN).filter((k) => THROWN[k].once));
  const seen = new Set(), thrownOnce = new Set();
  let rained = 0, statueDrops = 0, eaten = 0, throws = 0, pickups = 0;
  // Spare-bomb and spray-paint shots are used up once they end, so they count as used, not as lost.
  const absorb = (evs) => {
    for (const e of evs) {
      if (e.type === 'cardEaten') eaten++;
      if (e.type === 'statueBreak') statueDrops++;
      if (e.type === 'cardThrown') throws++;
      if (e.type === 'cardTaken' || e.type === 'cardFetched') pickups++;
    }
    for (const pr of w.projectiles) {
      if (!pr.item || seen.has(pr)) continue;
      seen.add(pr);
      if (onceItems.has(pr.item) && evs.some((e) => e.type === 'cardThrown' && e.item === pr.item)) thrownOnce.add(pr);
    }
  };
  // One action at a time: a tap or a hold runs its steps, then the next starts (so a jam and a throw never share a step).
  let plan = null, planAt = 0;
  for (let i = 0; i < 60 / DT; i++) {
    if (i % 200 === 0 && s.cards.length) {
      // She walks to a card now and then, so pick-ups happen.
      const c = s.cards[Math.floor(rng.next() * s.cards.length)];
      w.player.pos = v(c.pos.x, groundAt(w, c.pos.x, c.pos.z), c.pos.z);
    }
    // Hurt now and then, so food in hand is eaten rather than refused.
    if (i % 300 === 0) w.player.hp = w.player.maxHp * 0.6;
    let input = {};
    if (plan) {
      input = plan.inputAt(planAt++);
      if (planAt >= plan.n) plan = null;
    } else {
      const r = rng.next();
      if (r < 0.02) { plan = { n: 5, inputAt: TAP }; planAt = 0; }
      else if (r < 0.03) { plan = { n: HOLD_STEPS + 1, inputAt: HOLD }; planAt = 0; }
      else if (r < 0.05) input = { pressed: { abuse: true } };
    }
    // Rain, a blow and a statue, now and then, between steps.
    const rain = rng.next(), blow = rng.next(), statue = rng.next();
    if (rain < 0.003) {
      const before = s.cards.length;
      rainCards(w, 1 + Math.floor(rng.next() * 3));
      rained += s.cards.length - before;
    }
    if (blow < 0.003) {
      w.events.length = 0;
      w.events.push({ type: 'playerHurt', time: w.time, amount: rng.range(0, 40) });
      updateSylladex(w, emptyInput(), DT);
      absorb(w.events.slice());
    }
    const standing = w.field.statues.filter((st) => st.brokenAt === null);
    if (statue < 0.001 && standing.length) {
      w.events.length = 0;
      hurtStatue(w, standing[0], 1e6);
      updateSylladex(w, emptyInput(), DT);
      absorb(w.events.slice());
    }
    const evs = frame(w, input);
    absorb(evs);
    const used = thrownOnce.size - [...thrownOnce].filter((p) => !p.dead).length;
    const expected = start + rained + statueDrops - eaten - used;
    eq(deckCount(), expected, `step ${i}: cards on the books`);
  }
  ok(throws > 5, `throws happened (${throws})`);
  ok(pickups > 5, `pick-ups happened (${pickups})`);
  ok(eaten > 0, `food was eaten (${eaten})`);
});

// ---------- when she can use the item button ----------

// The step index a light swing from a fresh world ends on (her attack leaves p.attack): the same seed gives the same swing.
// With a card in her hands the swing is cut short once its hit is over (her hands take over, sim/combat.js), so it ends
// earlier: `item` is the card, when there is one.
function swingEnd(item = null) {
  const w = calm();
  if (item) setHand(w, item);
  frame(w, { pressed: { light: true }, held: { light: true } });
  let i = 0, started = false;
  for (i = 1; i < 400; i++) {
    frame(w);
    if (w.player.attack) started = true;
    if (started && !w.player.attack) return { end: i, w };
  }
  throw new Error('the swing never ended');
}

test('a press let go in the last CARDS.buffer of a swing comes out when she is free', () => {
  const { end } = swingEnd('brassKnuckles');
  const w = calm();
  setHand(w, 'brassKnuckles');
  // The swing starts on step 0; the button is let go `lead` steps before it ends, within the buffer.
  const lead = Math.round(CARDS.buffer / 2 / DT);
  const release = end - lead;
  frame(w, { pressed: { light: true }, held: { light: true } });
  let thrownAt = -1;
  for (let i = 1; i <= end + 2; i++) {
    const input = i >= release - 4 && i < release ? { held: { item: true }, pressed: i === release - 4 ? { item: true } : {} } : {};
    const evs = frame(w, input);
    if (thrownAt < 0 && evs.some((e) => e.type === 'cardThrown')) thrownAt = i;
  }
  ok(thrownAt >= 0, 'thrown');
  ok(thrownAt >= end, `not thrown while attacking (step ${thrownAt}, swing ends at ${end})`);
  ok(thrownAt - end <= 1, `thrown as she is free (step ${thrownAt}, swing ends at ${end})`);
  eq(w.sylladex.deck.hand.length, 0, 'the card left her hand');
});

test('a press let go too long before the end of a swing is dropped, not kept for later', () => {
  const { end } = swingEnd('brassKnuckles');
  const w = calm();
  setHand(w, 'brassKnuckles');
  // Let go well before the buffer runs out.
  const release = end - Math.round((CARDS.buffer + 0.2) / DT);
  frame(w, { pressed: { light: true }, held: { light: true } });
  const thrown = [];
  for (let i = 1; i <= end + 60; i++) {
    const input = i >= release - 4 && i < release ? { held: { item: true }, pressed: i === release - 4 ? { item: true } : {} } : {};
    const evs = frame(w, input);
    if (evs.some((e) => e.type === 'cardThrown')) thrown.push(i);
  }
  eq(thrown.length, 0, 'nothing thrown after the swing');
  eq(w.sylladex.deck.hand.length, 1, 'the card is still in hand');
});

test('she cannot use a card while hurt, and the press waits until she is free', () => {
  const w = calm();
  setHand(w, 'brassKnuckles');
  w.player.state = 'hurt';
  w.player.stateTime = 0;
  let freeAt = -1, throwAt = -1, thrown = 0;
  for (let i = 0; i < 0.5 / DT; i++) {
    const evs = frame(w, i < 4 ? TAP(i) : {});
    if (freeAt < 0 && w.player.state === 'free') freeAt = i;
    if (evs.some((e) => e.type === 'cardThrown')) { thrown++; throwAt = i; }
    // Nothing is thrown while she is still hurt.
    if (freeAt < 0) eq(thrown, 0, `no throw while hurt (step ${i})`);
  }
  eq(thrown, 1, 'thrown once');
  ok(freeAt >= 0, 'she became free');
  eq(throwAt, freeAt, 'thrown on the step she is free');
});

test('she cannot use a card while dead', () => {
  const w = calm();
  setHand(w, 'brassKnuckles');
  w.player.state = 'dead';
  const evs = [];
  for (let i = 0; i < 1 / DT; i++) evs.push(...frame(w, TAP(i)));
  eq(evs.filter((e) => e.type === 'cardThrown').length, 0, 'nothing thrown');
  eq(w.sylladex.deck.hand.length, 1, 'the card is still in hand');
});

test('she cannot use a card while a fraymotif holds her (motifHold or staged)', () => {
  for (const flag of ['motifHold', 'staged']) {
    const w = calm();
    setHand(w, 'brassKnuckles');
    if (flag === 'motifHold') w.player.motifHold = 'test-motif';
    else w.player.staged = true;
    const evs = [];
    for (let i = 0; i < 1 / DT; i++) evs.push(...frame(w, TAP(i)));
    eq(evs.filter((e) => e.type === 'cardThrown').length, 0, `${flag}: nothing thrown`);
    eq(w.sylladex.deck.hand.length, 1, `${flag}: the card is still in hand`);
    // Let go, and the press from before has run out: nothing comes out later either.
    w.player.motifHold = null;
    w.player.staged = false;
    const later = playSteps(w, 1 / DT);
    eq(later.filter((e) => e.type === 'cardThrown').length, 0, `${flag}: nothing thrown after`);
  }
});

// ---------- the HUD's pure helpers ----------

// The row on the screen: what went in or out of a slot on a step (rowView), and the letters a card shows (initials).
test('the row shows a card that went into a slot, and nothing for a card that went into a hand', () => {
  eq(rowView([{ type: 'cardTaken', where: 'slot', slot: 4, item: 'coldPizza' }]).way, 'in', 'taken into a slot');
  eq(rowView([{ type: 'cardTaken', where: 'slot', slot: 4, item: 'coldPizza' }]).slot, 4, 'at that slot');
  eq(rowView([{ type: 'cardTaken', where: 'hand', slot: null, item: 'coldPizza' }]), null, 'into a hand: no row');
  eq(rowView([{ type: 'cardStored', slot: 2, item: 'jawbreaker' }]).way, 'in', 'stored back');
});

test('the row shows a card that came out of a slot, and a jam shows what the slots held', () => {
  const out = rowView([{ type: 'cardFetched', slot: 7, item: 'brassKnuckles' }]);
  eq(out.way, 'out', 'fetched: out');
  eq(out.item, 'brassKnuckles', 'the item');
  eq(out.burst, null, 'no burst');
  const slots = Array.from({ length: SYLLADEX_CAPACITY.alexis }, (_, i) => (i === 3 ? 'coughDrop' : null));
  const jam = rowView([{ type: 'cardFetched', slot: 7, item: 'brassKnuckles' }, { type: 'sylladexJam', count: 1, slots }]);
  eq(jam.burst, slots, 'the burst is what the slots held');
  eq(rowView([{ type: 'sylladexJam', count: 1, slots }]), null, 'a jam alone shows no row');
});

test('a card shows two letters: the first two of one name, or of the first two words', () => {
  eq(initials('Jawbreaker'), 'JA', 'one word');
  eq(initials('Spray Paint'), 'SP', 'two words');
});

test('a weapon reached for with hands full says so, and names the card to put away; other reasons say nothing', () => {
  const w = calm();
  setHand(w, 'coldPizza');
  const pad = {};
  const [text, secs] = cardToast({ type: 'locked', weapon: 'axe', why: 'hands' }, w, pad);
  eq(text, `HANDS FULL: FISTKIND ONLY\nHOLD ${fill('{item}', pad).toUpperCase()} TO PUT THE COLD PIZZA AWAY`, 'the words');
  eq(secs, 2.2, 'shown for 2.2 s');
  eq(cardToast({ type: 'locked', weapon: 'axe', why: 'missing' }, w, pad), null, 'missing: no toast');
  eq(cardToast({ type: 'locked', weapon: null, why: 'missing' }, w, pad), null, 'the wheel, missing: no toast');
  w.sylladex.deck.hand = [];
  eq(cardToast({ type: 'locked', weapon: 'axe', why: 'hands' }, w, pad), null, 'hands empty: no toast');
});

test('the prompt names the card in reach and is empty while a motif is armed or ends, or she is busy', () => {
  const w = calm();
  const pad = {};
  eq(cardPrompt(w, pad), '', 'nothing in reach: empty');
  inReachCard(w, 'coldPizza');
  const prompt = cardPrompt(w, pad);
  ok(prompt.endsWith('PICK UP COLD PIZZA'), `names the card: ${prompt}`);
  eq(cardPrompt(w, pad, true), '', 'busy: empty');
  w.motif = { id: 'some-motif', data: {} };
  eq(cardPrompt(w, pad), prompt, 'a motif counts down: she can still take cards');
  w.motif.armed = true;
  eq(cardPrompt(w, pad), '', 'a motif is armed: empty');
  w.motif = { id: 'some-motif', ending: true, data: {} };
  eq(cardPrompt(w, pad), '', 'a motif ends: empty');
  w.motif = null;
  w.player.state = 'abuse';
  eq(cardPrompt(w, pad), '', 'in an Abuse: empty');
});

test('each sylladex event has its toast, and the others have none', () => {
  eq(cardToast({ type: 'sylladexJam' })[0], 'SYLLADEX JAMMED!', 'jam');
  eq(cardToast({ type: 'sylladexFull' })[0], 'SYLLADEX FULL', 'full');
  eq(cardToast({ type: 'cardRefused', why: 'full' })[0], 'NOT HUNGRY', 'refused, full');
  eq(cardToast({ type: 'cardRefused', why: 'empty' })[0], 'SYLLADEX EMPTY', 'refused, empty');
  eq(cardToast({ type: 'cardTaken' }), null, 'no toast for a pick-up');
  ok(cardToast({ type: 'sylladexJam' })[1] > 0, 'the toast lasts a while');
});

// ---------- a full sylladex, a paused press, and a card that leaves her hand ----------

// Every one of the 18 slots holds a card.
const fullSlots = () => Object.fromEntries(Array.from({ length: SYLLADEX_CAPACITY.alexis }, (_, i) => [i, 'coughDrop']));

test('holding the item button with all 18 slots full says the sylladex is full, and the card stays in her hand', () => {
  const w = calm();
  setDeck(w, fullSlots(), ['jawbreaker']);
  const evs = hold(w);
  eq(ofType(evs, 'sylladexFull').length, 1, 'sylladexFull, once');
  eq(w.sylladex.deck.hand.length, 1, 'the card stays in her hand');
  eq(ofType(evs, 'cardStored').length, 0, 'not stored');
});

test('with her hands full and no slot free, the toast says to tap the button to eat or to throw the card', () => {
  const pad = {};
  const G = fill('{item}', pad).toUpperCase();
  const w = calm();
  setDeck(w, fullSlots(), ['coldPizza']);
  eq(cardToast({ type: 'locked', weapon: 'axe', why: 'hands' }, w, pad)[0],
    `HANDS FULL: FISTKIND ONLY\nTAP ${G} TO EAT THE COLD PIZZA`, 'food: eat');
  setDeck(w, fullSlots(), ['brassKnuckles']);
  eq(cardToast({ type: 'locked', weapon: 'axe', why: 'hands' }, w, pad)[0],
    `HANDS FULL: FISTKIND ONLY\nTAP ${G} TO THROW THE BRASS KNUCKLES`, 'not food: throw');
});

test('a press that was on when the game paused is forgotten: letting go after it throws nothing and puts nothing back', () => {
  // A tap: pressed, the game pauses, the button is let go.
  const tapped = calm();
  setHand(tapped, 'brassKnuckles');
  frame(tapped, { pressed: { item: true }, held: { item: true } });
  forgetPress(tapped);
  const tapEvs = playSteps(tapped, 1 / DT);
  eq(ofType(tapEvs, 'cardThrown').length, 0, 'the tap: nothing thrown');
  eq(tapped.sylladex.deck.hand.length, 1, 'the tap: still in hand');

  // A hold: pressed, held a little, the game pauses, held on past CARDS.hold, then let go.
  const held = calm();
  setHand(held, 'brassKnuckles');
  frame(held, { pressed: { item: true }, held: { item: true } });
  playSteps(held, 10, () => ({ held: { item: true } }));
  forgetPress(held);
  const holdEvs = playSteps(held, HOLD_STEPS, () => ({ held: { item: true } }));
  eq(ofType(holdEvs, 'cardStored').length, 0, 'the hold: nothing put back');
  eq(held.sylladex.deck.hand.length, 1, 'the hold: still in hand');
});

test('a press stays on the card it was made on: if that card leaves her hand, letting go does nothing', () => {
  // The page moves the card away while the button is down.
  const moved = calm();
  setHand(moved, 'brassKnuckles');
  frame(moved, { pressed: { item: true }, held: { item: true } });
  eq(moved.sylladex.down, moved.sylladex.deck.hand[0].uid, 'the press is on the card in hand (its uid)');
  deckAction(moved, 'drop', { hand: 0 });
  const movedEvs = playSteps(moved, 1 / DT);
  eq(ofType(movedEvs, 'cardThrown').length + ofType(movedEvs, 'cardFetched').length + ofType(movedEvs, 'cardStored').length, 0, 'moved: no act on release');
  eq(moved.sylladex.deck.hand.length, 0, 'moved: the hand stays empty');

  // Another card takes its place in the hand while the button is down.
  const swapped = calm();
  setHand(swapped, 'brassKnuckles');
  frame(swapped, { pressed: { item: true }, held: { item: true } });
  swapped.sylladex.deck.hand = [{ uid: 999, item: 'coldPizza' }];
  const swapEvs = playSteps(swapped, 1 / DT);
  eq(ofType(swapEvs, 'cardThrown').length, 0, 'swapped: the new card is not thrown');
  eq(ofType(swapEvs, 'cardEaten').length, 0, 'swapped: the new card is not eaten');
  eq(swapped.sylladex.deck.hand[0].item, 'coldPizza', 'swapped: the new card is still in hand');
});
