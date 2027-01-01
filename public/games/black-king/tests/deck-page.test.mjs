// deck-page.test.mjs: the Sylladex page's buttons in the fight (sim/sylladex.js deckAction). The page works while the fight
// stands still: each button follows the Switch game's rules and words, a refused one changes nothing, and what it does
// reaches the fight with the next step (world.startEvents), not in world.events.
import { test, eq, ok, near } from './kit.mjs';
import { createWorld, step, emptyInput } from '../sim/world.js';
import { createRng } from '../sim/rng.js';
import { deckAction, fetchable } from '../sim/sylladex.js';
import { SYLLADEX_CAPACITY, SYLLADEX_GATE } from '../../switch/map/sylladex/modi.js';
import { startDeckOf, slotCheck } from '../../switch/map/sylladex/binary.js';
import { SYLLADEX_ITEMS, START_DECKS } from '../../switch/map/sylladex/items.js';

const GATE = SYLLADEX_GATE.alexis, N = SYLLADEX_CAPACITY.alexis;
// A calm world: nothing hurts her, nothing acts. Her deck is set by hand, as the start decks write it.
const calm = (seed = 21) => { const w = createWorld({ seed, scenario: 'empty' }); w.debug.god = true; w.debug.freezeAI = true; return w; };
function setDeck(w, slots, hand = []) {
  const { deck, nextUid } = startDeckOf(N, { slots, hand });
  w.sylladex.deck = deck;
  w.sylladex.nextUid = nextUid;
}
// Two fetchable cards (slots 0 and 2) and one locked one (slot 1, between them).
const LAYOUT = { 0: 'coldPizza', 1: 'herbalTea', 2: 'yoyo' };
// What the page can see of the fight, as one string: any change to it shows.
const snap = (w) => JSON.stringify({
  slots: w.sylladex.deck.slots.map((s) => s.item), hand: w.sylladex.deck.hand.map((c) => c.item),
  cards: w.sylladex.cards.map((c) => [c.item, c.pos.x, c.pos.z]), hp: w.player.hp, pickupTo: w.sylladex.pickupTo,
  log: w.sylladex.log, flying: w.projectiles.length, events: w.events.map((e) => e.type), waiting: w.startEvents.map((e) => e.type)
});
const onDeck = (w) => w.sylladex.deck.slots.filter((s) => s.item).length + w.sylladex.deck.hand.length;

test('a fetch takes a fetchable card into a hand, and its slot is empty after', () => {
  const w = calm();
  setDeck(w, LAYOUT);
  const slot = fetchable(w.sylladex.deck)[0];
  ok(slot !== undefined, 'a fetchable slot');
  const card = w.sylladex.deck.slots[slot].item;
  const r = deckAction(w, 'fetch', { slot });
  eq(r.ok, true, 'ok');
  eq(w.sylladex.deck.hand.map((c) => c.item).join(','), card, 'the card is in her hand');
  eq(w.sylladex.deck.slots[slot].item, null, 'its slot is empty');
  ok(r.message.startsWith('Fetched the '), `message: ${r.message}`);
  ok(typeof r.log === 'string' && r.log.length > 0, 'the log line is set');
});

test('a fetch from a locked slot is refused with the gate\'s reason, and changes nothing', () => {
  const w = calm();
  setDeck(w, LAYOUT);
  const before = snap(w);
  const r = deckAction(w, 'fetch', { slot: 1 });
  eq(r.ok, false, 'refused');
  eq(r.message, slotCheck(GATE, w.sylladex.deck, 1).reason, 'the gate says why');
  eq(snap(w), before, 'nothing changed');
});

test('a fetch from an empty slot is refused, and a fetch with both hands full is refused', () => {
  const w = calm();
  setDeck(w, LAYOUT);
  const before = snap(w);
  const empty = deckAction(w, 'fetch', { slot: 5 });
  eq(empty.ok, false, 'empty: refused');
  eq(empty.message, 'Nothing there.', 'empty: said');
  eq(snap(w), before, 'empty: nothing changed');

  setDeck(w, LAYOUT, ['jawbreaker', 'jawbreaker']);
  const full = snap(w);
  const r = deckAction(w, 'fetch', { slot: 0 });
  eq(r.ok, false, 'hands full: refused');
  ok(r.message.startsWith('Both hands are full'), `hands full: said (${r.message})`);
  eq(snap(w), full, 'hands full: nothing changed');
});

test('use: food from a slot or from a hand heals her and is gone; the log says so', () => {
  const heal = SYLLADEX_ITEMS.coldPizza.use.heal;
  const fromSlot = calm();
  setDeck(fromSlot, LAYOUT);
  fromSlot.player.hp = fromSlot.player.maxHp * 0.5;
  const a = deckAction(fromSlot, 'use', { slot: 0 });
  eq(a.ok, true, 'slot: ok');
  eq(fromSlot.sylladex.deck.slots[0].item, null, 'slot: the card is gone');
  near(fromSlot.player.hp, fromSlot.player.maxHp * (0.5 + heal), 1e-6, 'slot: healed by its share');
  ok(a.message.startsWith('Ate the Cold Pizza'), `slot: said (${a.message})`);

  const fromHand = calm();
  setDeck(fromHand, {}, ['coldPizza']);
  fromHand.player.hp = fromHand.player.maxHp * 0.5;
  const b = deckAction(fromHand, 'use', { hand: 0 });
  eq(b.ok, true, 'hand: ok');
  eq(fromHand.sylladex.deck.hand.length, 0, 'hand: the card is gone');
  near(fromHand.player.hp, fromHand.player.maxHp * (0.5 + heal), 1e-6, 'hand: healed');
});

test('use is refused for something that is no food, at full health, and when she is dead; nothing changes', () => {
  const w = calm();
  setDeck(w, { 0: 'brassKnuckles', 2: 'coldPizza' });
  const before = snap(w);
  const notFood = deckAction(w, 'use', { slot: 0 });
  eq(notFood.ok, false, 'not food: refused');
  eq(notFood.message, `There is nothing to do with the ${SYLLADEX_ITEMS.brassKnuckles.name}.`, 'not food: said');
  eq(snap(w), before, 'not food: nothing changed');

  const full = deckAction(w, 'use', { slot: 2 });
  eq(full.ok, false, 'full health: refused');
  eq(full.message, 'Not hungry: her health is full.', 'full health: said');
  eq(snap(w), before, 'full health: nothing changed');

  w.player.hp = w.player.maxHp * 0.5;
  w.player.state = 'dead';
  const dead = deckAction(w, 'use', { slot: 2 });
  eq(dead.ok, false, 'dead: refused');
  eq(dead.message, 'Too late for that.', 'dead: said');
  eq(w.sylladex.deck.slots[2].item, 'coldPizza', 'dead: the card stays');
});

test('drop from a slot or from a hand leaves one card on the field, at her feet', () => {
  const w = calm();
  setDeck(w, LAYOUT, ['jawbreaker']);
  const p = w.player;
  const r = deckAction(w, 'drop', { slot: 0 });
  eq(r.ok, true, 'slot: ok');
  eq(w.sylladex.deck.slots[0].item, null, 'slot: out of the slot');
  eq(w.sylladex.cards.length, 1, 'slot: one card on the field');
  eq(w.sylladex.cards[0].item, 'coldPizza', 'slot: that card');
  ok(Math.hypot(w.sylladex.cards[0].pos.x - p.pos.x, w.sylladex.cards[0].pos.z - p.pos.z) < 1.5, 'slot: near her');

  const r2 = deckAction(w, 'drop', { hand: 0 });
  eq(r2.ok, true, 'hand: ok');
  eq(w.sylladex.deck.hand.length, 0, 'hand: out of her hand');
  eq(w.sylladex.cards.length, 2, 'hand: a second card on the field');
  eq(w.sylladex.cards[1].item, 'jawbreaker', 'hand: that card');
  ok(Math.hypot(w.sylladex.cards[1].pos.x - p.pos.x, w.sylladex.cards[1].pos.z - p.pos.z) < 1.5, 'hand: near her');
});

test('captchalogue puts a hand card into the slot asked for, and into a taken slot of a deck that is not full it is refused', () => {
  const w = calm();
  setDeck(w, LAYOUT, ['jawbreaker']);
  const taken = snap(w);
  const no = deckAction(w, 'captchalogue', { hand: 0, slot: 1 });
  eq(no.ok, false, 'taken slot: refused');
  ok(no.message.startsWith('Slot [1] is taken'), `taken slot: said (${no.message})`);
  eq(snap(w), taken, 'taken slot: nothing changed');

  const r = deckAction(w, 'captchalogue', { hand: 0, slot: 5 });
  eq(r.ok, true, 'empty slot: ok');
  eq(w.sylladex.deck.slots[5].item, 'jawbreaker', 'the card is in the slot asked for');
  eq(w.sylladex.deck.hand.length, 0, 'out of her hand');
  eq(w.sylladex.deck.slots[1].item, 'herbalTea', 'the other cards are where they were');
});

test('pickups are set to the slot or the hand, and the page says which', () => {
  const w = calm();
  const h = deckAction(w, 'setPickupTo', { to: 'hand' });
  eq(h.ok, true, 'ok');
  eq(w.sylladex.pickupTo, 'hand', 'set to the hand');
  eq(h.message, 'Pickups go to a hand first.', 'said');
  const s = deckAction(w, 'setPickupTo', { to: 'slot' });
  eq(w.sylladex.pickupTo, 'slot', 'set to the slot');
  eq(s.message, 'Pickups go to the first empty slot first.', 'said');
  deckAction(w, 'setPickupTo', { to: 'nowhere' });
  eq(w.sylladex.pickupTo, 'slot', 'anything else is the slot');
});

test('a fetch that jams spills every card left in the slots, and the jam reaches the fight with the next step', () => {
  const w = calm();
  setDeck(w, START_DECKS.alexis.slots);
  const r = deckAction(w, 'fetch', { slot: fetchable(w.sylladex.deck)[0] });
  eq(r.ok, true, 'the fetch itself is ok');
  ok(/jammed/i.test(r.message), `the message says so (${r.message})`);
  eq(w.sylladex.deck.slots.filter((s) => s.item).length, 0, 'every slot is empty');
  eq(w.projectiles.filter((p) => p.item).length, 4, 'the four cards left fly out');
  eq(w.startEvents.filter((e) => e.type === 'sylladexJam').length, 1, 'the jam waits for the next step');
  eq(w.events.filter((e) => e.type === 'sylladexJam').length, 0, 'and is not in the events yet');
  step(w, emptyInput());
  eq(w.events.filter((e) => e.type === 'sylladexJam').length, 1, 'it comes out with the next step');
  eq(w.startEvents.length, 0, 'nothing left waiting');
});

test('what a button does reaches the fight with the next step: world.events is left as it was', () => {
  const w = calm();
  setDeck(w, {}, ['jawbreaker']);
  w.player.hp = w.player.maxHp * 0.5;
  step(w, emptyInput());
  const before = w.events.map((e) => e.type).join(',');
  const r = deckAction(w, 'use', { hand: 0 });
  eq(r.ok, true, 'ok');
  eq(w.events.map((e) => e.type).join(','), before, 'world.events unchanged');
  eq(w.startEvents.map((e) => e.type).filter((t) => t === 'cardEaten' || t === 'heal').join(','), 'cardEaten,heal', 'waiting: the eating and the heal');
  step(w, emptyInput());
  ok(w.events.some((e) => e.type === 'cardEaten'), 'the eating comes out with the next step');
  ok(w.events.some((e) => e.type === 'heal'), 'and the heal');
  eq(w.startEvents.length, 0, 'nothing left waiting');
});

test('over 500 random button presses and steps no card is lost or doubled, and no uid repeats', () => {
  const w = calm(31);
  // A mix of food and other things, so both the eating and the throwing-away paths are walked.
  setDeck(w, { 0: 'coldPizza', 1: 'jawbreaker', 2: 'yoyo', 3: 'coldPizza', 4: 'brassKnuckles', 5: 'herbalTea', 6: 'glowStick', 7: 'coughDrop' });   // a run of cards, so some are fetchable
  const rng = createRng(777);
  const s = w.sylladex;
  const count = () => onDeck(w) + s.cards.length + w.projectiles.filter((p) => p.item && !p.dead).length;
  const start = count();
  let eaten = 0, acted = 0;
  const KINDS = ['fetch', 'use', 'drop', 'captchalogue', 'setPickupTo'];
  for (let i = 0; i < 500; i++) {
    // Her health now and then, so food is eaten rather than refused.
    if (rng.next() < 0.3) w.player.hp = w.player.maxHp * 0.6;
    // Mostly a slot that holds a card, so the presses land on something.
    const used = s.deck.slots.flatMap((x, j) => (x.item ? [j] : []));
    const slot = used.length && rng.next() < 0.7 ? rng.pick(used) : Math.floor(rng.next() * N);
    const hand = Math.floor(rng.next() * 2);
    const kind = rng.pick(KINDS);
    const args = kind === 'fetch' ? { slot } : kind === 'captchalogue' ? { hand, slot }
      : kind === 'setPickupTo' ? { to: rng.next() < 0.5 ? 'hand' : 'slot' } : rng.next() < 0.5 ? { slot } : { hand };
    const r = deckAction(w, kind, args);
    if (r.ok) acted++;
    if (kind === 'use' && r.ok) eaten++;
    eq(count(), start - eaten, `press ${i} (${kind})`);
    const uids = [...s.deck.slots.filter((x) => x.item).map((x) => x.uid), ...s.deck.hand.map((c) => c.uid)];
    eq(new Set(uids).size, uids.length, `press ${i}: uids unique`);
    if (rng.next() < 0.3) {
      step(w, emptyInput());
      eq(count(), start - eaten, `press ${i}: after a step`);
    }
  }
  ok(acted > 50, `presses that did something (${acted})`);
  ok(eaten > 0, `food eaten (${eaten})`);
});
