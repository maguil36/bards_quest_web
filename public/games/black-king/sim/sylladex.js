// sylladex.js: Alexis's sylladex in the fight, and the cards that lie on the board. The rules of the deck are the Switch
// game's own (switch/map/sylladex/binary.js, pure functions): 18 slots in a ring under an XOR gate, so a card comes out only
// while exactly one of the slots beside it holds a card.
//
// The Abuse button beside a card takes it (abuse.js): into a free hand, else into the first empty slot. The item button,
// tapped, eats the card in her hand if it is food and throws it if it is not; with empty hands it fetches the next card the
// gate lets out. Held, it puts the card in her hand back. A deck with cards and none that can come out has jammed: all of
// them fly out onto the field and hit whoever is in the way. A hard blow shakes a card or two loose.
//
// State: world.sylladex = { deck: { slots, prevBits, hand }, nextUid, cards: [{ id, item, pos, vel, landed, since }], ... }.
// It has dice of its own, so the cards change nothing about what the enemies do.
import { SYLLADEX_ITEMS, START_DECKS } from '../../switch/map/sylladex/items.js';
import { SYLLADEX_CAPACITY, SYLLADEX_GATE } from '../../switch/map/sylladex/modi.js';
import {
  startDeckOf, pickup, fetchSlot, fetchableIndices, isJammed, jamDeck, takeFromHand, captchalogueFromHand,
  cloneDeck, emptySlot, emptyIndex
} from '../../switch/map/sylladex/binary.js';
import { CARDS, THROWN, FALLING } from '../data/cards.js';
import { TUNING } from '../data/tuning.js';
import { v, add, scale } from './vec.js';
import { emit, alive, clampTo, findEnemy } from './common.js';
import { createRng } from './rng.js';
import { groundAt } from './ground.js';
import { inReach } from './arrows.js';
import { rageFactor } from './rage.js';
import { quickDir } from './ranged.js';
import { spawnProjectile } from './projectiles.js';

const GATE = SYLLADEX_GATE.alexis, LIES = 0.06, HAND = 1.25;   // m over the floor a card lies, and over her feet she throws from

export const itemName = (item) => (SYLLADEX_ITEMS[item] ? SYLLADEX_ITEMS[item].name : item);
export const healOf = (item) => (SYLLADEX_ITEMS[item] && SYLLADEX_ITEMS[item].use ? SYLLADEX_ITEMS[item].use.heal || 0 : 0);

export function createSylladex(seed = 1) {
  const { deck, nextUid } = startDeckOf(SYLLADEX_CAPACITY.alexis, START_DECKS.alexis);
  return { deck, nextUid, cards: [], nextCard: 1, rng: createRng(seed * 7919 + 13), press: 0, down: false, tapAt: -1 };
}

// ---------- cards on the field ----------

function layCard(world, item, pos, vel = v()) {
  const s = world.sylladex, lim = TUNING.arena.half - 0.6;
  const c = { id: s.nextCard++, item, pos: v(clampTo(pos.x, lim), pos.y, clampTo(pos.z, lim)), vel, landed: false, since: world.time };
  s.cards.push(c);
  return c;
}

// Cards from the sky, round the middle of the board.
export function rainCards(world, n) {
  const s = world.sylladex;
  for (let i = 0; i < n && s.cards.length < CARDS.most; i++) {
    const a = s.rng.range(0, Math.PI * 2), r = s.rng.range(CARDS.near, CARDS.far), x = Math.cos(a) * r, z = Math.sin(a) * r;
    layCard(world, s.rng.pick(FALLING), v(x, groundAt(world, x, z) + CARDS.fall + i * 2, z), v(0, -1, 0));
  }
}

function moveCards(world, dt) {
  const lim = TUNING.arena.half - 0.6;
  for (const c of world.sylladex.cards) {
    if (!c.landed) {
      c.vel.y = Math.max(-CARDS.flutter, c.vel.y - CARDS.gravity * dt);   // it flutters: it never falls fast
      c.pos.x = clampTo(c.pos.x + c.vel.x * dt, lim); c.pos.z = clampTo(c.pos.z + c.vel.z * dt, lim);
      c.pos.y += c.vel.y * dt;
    }
    const floor = groundAt(world, c.pos.x, c.pos.z) + LIES;
    if (c.landed) c.pos.y = floor;   // a hill under it may be on the move
    else if (c.pos.y <= floor) {
      c.pos.y = floor;
      c.vel = v();
      c.landed = true;
      c.since = world.time;
      emit(world, 'cardLand', { id: c.id, item: c.item, pos: { ...c.pos } });
    }
  }
}

// The card a press would take now, or null.
export function cardNear(world) {
  const s = world.sylladex, p = world.player;
  let best = null, dist = Infinity;
  if (!s) return null;
  for (const c of s.cards) {
    if (!c.landed || world.time - c.since < CARDS.wait || !inReach(p, c.pos)) continue;
    const d = Math.hypot(c.pos.x - p.pos.x, c.pos.y - p.pos.y, c.pos.z - p.pos.z);
    if (d <= CARDS.reach && d < dist) { dist = d; best = c; }
  }
  return best;
}

// Into a free hand, else into the first empty slot. False when there is nothing to take, or no room for it.
export function takeCard(world) {
  const s = world.sylladex, c = cardNear(world);
  if (!c) return false;
  const res = pickup(s.deck, { uid: s.nextUid, item: c.item }, 'hand');
  if (!res.ok) { emit(world, 'sylladexFull', {}); return true; }
  s.nextUid++;
  s.deck = res.deck;
  s.cards.splice(s.cards.indexOf(c), 1);
  emit(world, 'cardTaken', { item: c.item, where: res.where, slot: res.slot, pos: { ...c.pos } });
  if (res.where === 'slot') jamCheck(world);
  return true;
}

// ---------- the deck ----------

// The slot the item button would fetch from, or -1: the first the gate lets out. Under XOR it makes no difference to a jam
// which of them it is (every deck on the ring was tried).
export const nextFetch = (deck) => fetchableIndices(GATE, deck)[0] ?? -1;

export const fetchable = (deck) => fetchableIndices(GATE, deck);

function jamCheck(world) {
  const s = world.sylladex, p = world.player;
  if (!isJammed(GATE, s.deck)) return;
  const { deck, spilled } = jamDeck(s.deck), B = CARDS.burst, turn = s.rng.range(0, Math.PI * 2);
  s.deck = deck;
  emit(world, 'sylladexJam', { count: spilled.length, pos: { ...p.pos } });
  spilled.forEach((card, i) => {
    const a = turn + (i / spilled.length) * Math.PI * 2;
    shoot(world, card.item, v(Math.cos(a) * B.speed, B.up, Math.sin(a) * B.speed), { damage: B.damage, knock: B.knock, gravity: B.gravity, plain: true });
  });
}

// A card in the air that hurts: hers to throw, or out of a jam (plain: whatever is on it, it only hits). Where it ends it
// falls to the floor, to be taken again.
function shoot(world, item, vel, { damage, knock, gravity, plain = false }) {
  const p = world.player, T = plain ? {} : THROWN[item] || {};
  const pr = spawnProjectile(world, {
    owner: 'player', type: 'card', pos: add(p.pos, scale(p.up, HAND)), vel, radius: 0.3, gravity, life: 3, knock,
    damage: damage * rageFactor(p, TUNING.rage.damageMax), blast: T.blast ? { ...T.blast } : null
  });
  pr.item = item;
  pr.onEnd = (w, shot, at) => {
    const e = findEnemy(w, shot.direct);
    if (alive(e) && T.confuse) {
      e.confusedUntil = Math.max(e.confusedUntil ?? 0, w.time + T.confuse);
      emit(w, 'confused', { enemyId: e.id });
    }
    if (T.once) return;
    const back = v(shot.vel.x * -0.12, 3, shot.vel.z * -0.12);
    layCard(w, item, v(at.x, Math.max(at.y, groundAt(w, at.x, at.z) + LIES), at.z), back);
  };
}

function useHand(world) {
  const s = world.sylladex, p = world.player, i = s.deck.hand.length - 1, item = s.deck.hand[i].item, heal = healOf(item);
  if (heal && p.hp >= p.maxHp) { emit(world, 'cardRefused', { item, why: 'full' }); return; }
  s.deck = takeFromHand(s.deck, i).deck;
  if (heal) {
    const gain = Math.min(p.maxHp - p.hp, p.maxHp * heal);
    p.hp += gain;
    emit(world, 'cardEaten', { item });
    emit(world, 'heal', { amount: gain });
    return;
  }
  const T = THROWN[item] || {}, dir = quickDir(world, p, p.look || p.facing);
  const flat = Math.hypot(dir.x, dir.z);
  if (flat > 1e-3 && p.up.y > 0.9) p.facing = v(dir.x / flat, 0, dir.z / flat);
  emit(world, 'cardThrown', { item });
  shoot(world, item, scale(dir, CARDS.speed), { damage: T.damage ?? CARDS.damage, knock: T.knock ?? CARDS.knock, gravity: CARDS.drop });
}

function fetch(world) {
  const s = world.sylladex, i = nextFetch(s.deck);
  if (i < 0) { emit(world, 'cardRefused', { item: null, why: 'empty' }); return; }
  const res = fetchSlot(GATE, s.deck, i);
  s.deck = res.deck;
  emit(world, 'cardFetched', { item: res.card.item, slot: i });
  jamCheck(world);
}

function putBack(world) {
  const s = world.sylladex, slot = emptyIndex(s.deck);
  if (!s.deck.hand.length || slot < 0) return;
  const res = captchalogueFromHand(s.deck, s.deck.hand.length - 1, slot);
  s.deck = res.deck;
  emit(world, 'cardStored', { item: res.card.item, slot });
  jamCheck(world);
}

// One card out of her hand, or out of any slot (no gate asks when it is knocked out of her).
function shakeLoose(world, n) {
  const s = world.sylladex, p = world.player;
  let count = 0;
  for (; count < n; count++) {
    let item = null;
    if (s.deck.hand.length) {
      const res = takeFromHand(s.deck, s.deck.hand.length - 1);
      s.deck = res.deck; item = res.card.item;
    } else {
      const full = s.deck.slots.flatMap((slot, i) => (slot.item ? [i] : []));
      if (!full.length) break;
      const i = s.rng.pick(full), deck = cloneDeck(s.deck);
      item = deck.slots[i].item;
      deck.slots[i] = emptySlot();
      s.deck = deck;
    }
    const a = s.rng.range(0, Math.PI * 2), away = s.rng.range(2.5, 4.5);
    layCard(world, item, add(p.pos, scale(p.up, 1)), v(Math.cos(a) * away, 5, Math.sin(a) * away));
  }
  if (!count) return;
  emit(world, 'cardsLoose', { count });
  if (p.state !== 'dead') jamCheck(world);   // what is left may have no way out any more
}

const freeHanded = (p) => p.state === 'free' && !p.attack && !p.staged && !p.motifHold;

// Once a step, after everything else has happened in it.
export function updateSylladex(world, input, dt) {
  const s = world.sylladex, p = world.player;
  if (!s) return;
  for (let i = 0, n = world.events.length; i < n; i++) {
    const e = world.events[i];
    if (e.type === 'waveStart') { rainCards(world, s.rained ? CARDS.perWave : CARDS.start); s.rained = true; }
    else if (e.type === 'statueBreak') layCard(world, s.rng.pick(FALLING), v(e.pos.x, e.pos.y + 2, e.pos.z), v(s.rng.range(-2, 2), 6, s.rng.range(-2, 2)));
    else if (e.type === 'playerHurt') shakeLoose(world, CARDS.loose.filter((least) => e.amount >= least).length);
    else if (e.type === 'guardBreak' && p.state !== 'dead') shakeLoose(world, 1);
  }
  moveCards(world, dt);
  // A tap acts when the button is let go, a hold as soon as it is long enough. With empty hands there is nothing to put
  // back, so a press fetches at once.
  if (input.pressed.item) { s.down = true; s.press = 0; if (!s.deck.hand.length) { s.down = false; s.tapAt = world.time; } }
  if (s.down) {
    s.press += dt;
    if (s.press >= CARDS.hold) { s.down = false; if (freeHanded(p)) putBack(world); }
    else if (!input.held.item) { s.down = false; s.tapAt = world.time; }
  }
  if (s.tapAt >= 0 && world.time - s.tapAt > CARDS.buffer) s.tapAt = -1;
  if (s.tapAt < 0 || !freeHanded(p)) return;
  s.tapAt = -1;
  if (s.deck.hand.length) useHand(world); else fetch(world);
}
