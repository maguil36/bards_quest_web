// sylladexState.js: the sylladex decks on the GameState. A method object (sylladexMethods) that mapCharacters.js mixes into
// GameState, so `this` is the GameState. Every character has a binary deck (map/sylladex/binary.js): the state is
// gs.sylladexMeta[charId] = { slots, prevBits, hand, pickupTo, log, nextUid } (saved). Slots are { item, bit, uid,
// restrictedTo? } (item null when empty); the hand is [{ uid, item, restrictedTo? }]. A slot's bit is 1 when it holds a
// card, 0 when empty. gs.inventory[charId] is a mirror (slot items in ring order, then the hand) for the quest checks.
// Isabela's deck is the same, with her tokens as items (pairDeck.js). The jam rule (jamCheck) runs after every change to
// a deck. Design: docs/game-switch-map-sylladex.md.

import { CHARACTER_STATS } from '../../battle/battleCombatData.js';
import { captchaCode } from '../mapStrife.js';
import { SYLLADEX_MODUS, SYLLADEX_GATE, SYLLADEX_CAPACITY, SYLLADEX_GRID, HAND_SIZE, SYLLADEX_PALETTES } from './modi.js';
import { SYLLADEX_ITEMS, START_DECKS , ITEM_HOLDERS, holderMessage } from './items.js';
import {
  newDeck, seed, slotCheck, fetchableIndices, fetchSlot, captchalogueFromHand, takeFromHand, pickup, fetchChanges,
  logLine, gateLabel, isFull, emptyIndex, isJammed, jamDeck, startDeckOf
} from './binary.js';

const DECK_CHARS = Object.keys(SYLLADEX_MODUS);

// Eating an item: heals the holder by `fraction` of their max HP, capped at max. Returns the HP healed, or null when
// there is no such holder. Shared by the sylladex USE action and Isabela's usePairItem (pairDeck.js).
export function healHolder(gs, charId, fraction) {
  const stats = CHARACTER_STATS[charId];
  const max = stats?.maxHp || gs.characters?.[charId]?.currentHp || 100;
  const state = gs.characters?.[charId];
  if (!state) return null;
  const before = Number(state.currentHp) || 0;
  const healed = Math.max(0, Math.min(max - before, Math.round(fraction * max)));
  state.currentHp = before + healed;
  return healed;
}

// Two letters for a card: the first letters of the first two words ("Compass to the Queen" -> "CT").
function initialsOf(name) {
  const words = String(name).split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : String(name).slice(0, 2)).toUpperCase();
}

const refuseWith = (deck, reason) => ({ ok: false, reason, deck });

// The sentence a jam adds to an action's message ('' when the deck did not jam; see jamCheck).
const jamText = (jam) => (jam ? jam.text : '');

export const sylladexMethods = {
  // A new, empty, seeded deck for a character (the saved shape).
  freshDeckMeta(charId) {
    return { ...seed(newDeck(SYLLADEX_CAPACITY[charId] || 9)), pickupTo: 'slot', log: '', nextUid: 1 };
  },

  // The deck state of one character (created when missing). Never null for a sylladex character.
  sylladexMetaFor(charId) {
    if (!this.sylladexMeta || typeof this.sylladexMeta !== 'object') this.sylladexMeta = {};
    if (!this.sylladexMeta[charId]) this.sylladexMeta[charId] = this.freshDeckMeta(charId);
    return this.sylladexMeta[charId];
  },

  // The pure deck of a character: { slots, prevBits, hand } (the engine copies before it changes anything).
  deckOf(charId) {
    const meta = this.sylladexMetaFor(charId);
    return { slots: meta.slots, prevBits: meta.prevBits, hand: meta.hand };
  },

  // Stores a deck the engine returned, and mirrors the cards into gs.inventory. No jam check (see commitDeck).
  storeDeck(charId, deck) {
    const meta = this.sylladexMetaFor(charId);
    meta.slots = deck.slots;
    meta.prevBits = deck.prevBits;
    meta.hand = deck.hand;
    this.syncSylladexInventory(charId);
  },

  // Stores a deck after a change and runs the jam rule (jamCheck). Returns the jam, or null when the deck did not jam.
  commitDeck(charId, deck) {
    this.storeDeck(charId, deck);
    return this.jamCheck(charId);
  },

  // Checks every deck for a jam. Called once the floors exist (setupFloorItems, after a new game's start or a load), since
  // a jam spills onto the floor.
  jamCheckAll() {
    for (const charId of DECK_CHARS) this.jamCheck(charId);
  },

  // The jam rule, checked after every change to a deck (commitDeck: every action, a pickup, a chest or a reward; and
  // jamCheckAll at the start and the load). A deck that holds cards in its slots with none fetchable jams: every slot card spills onto the
  // floor, the slots empty (all bits 0) and the hands stay as they are. Returns { count, label, text } when it jammed
  // (text is the sentence the action's message gets), else null. The log gets `jammed: spilled {n} cards`. A deck with no
  // floor to spill onto cannot jam (nothing is lost).
  jamCheck(charId) {
    const gate = SYLLADEX_GATE[charId];
    if (!gate) return null;
    const deck = this.deckOf(charId);
    if (!isJammed(gate, deck)) return null;
    const spot = this.jamSpot(charId);
    if (!spot) return null;
    const { deck: emptied, spilled } = jamDeck(deck);
    this.storeDeck(charId, emptied);
    for (const card of spilled) {
      this.dropFloorItem(card.item, spot, card.restrictedTo ? [...card.restrictedTo, charId] : undefined);
    }
    const meta = this.sylladexMetaFor(charId);
    const note = `jammed: spilled ${spilled.length} cards`;
    meta.log = meta.log ? `${meta.log}; ${note}` : note;
    const label = gateLabel(gate);
    return {
      count: spilled.length,
      label,
      text: ` Your sylladex jammed! Nothing could get past ${label}, so every card spilled out at your feet.`
    };
  },

  // Where a jam spills: a character who is not the one on the map drops at her own tile when she has one; otherwise the
  // spill spot (the player's feet). Null when there is no floor.
  jamSpot(charId) {
    const pos = charId !== this.currentCharacter ? this.characterPositions?.[charId] : null;
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y) && pos.floor) return { floor: pos.floor, x: pos.x, y: pos.y };
    return this.sylladexDropSpot(charId);
  },

  // A new card for an item (its uid comes from the deck). Restricted cards keep their restriction.
  newCard(charId, item, restrictedTo) {
    const meta = this.sylladexMetaFor(charId);
    const card = { uid: meta.nextUid++, item: String(item) };
    if (Array.isArray(restrictedTo) && restrictedTo.length) card.restrictedTo = [...new Set(restrictedTo)];
    return card;
  },

  // gs.inventory[charId] = the deck's items in ring order, then the hand.
  syncSylladexInventory(charId) {
    if (!this.inventory || typeof this.inventory !== 'object') this.inventory = {};
    const meta = this.sylladexMetaFor(charId);
    this.inventory[charId] = [...meta.slots.filter((s) => s.item).map((s) => s.item), ...meta.hand.map((h) => h.item)];
  },

  // What the page and the messages show about an item of a character: { name, initials, description, howTo, use, juju, code }.
  // Isabela's tokens are described by pairDeck.js (pairItemInfo).
  sylladexItemInfo(charId, item) {
    if (charId === 'isabela' && typeof this.pairItemInfo === 'function') return this.pairItemInfo(item);
    const def = SYLLADEX_ITEMS[item] || {};
    const name = def.name || String(item);
    return {
      name,
      initials: initialsOf(name),
      description: def.description || '',
      howTo: def.howTo || '',
      use: def.use ? { heal: def.use.heal } : null,
      juju: !!def.juju,
      code: captchaCode(item)
    };
  },

  // A new game's deck for a character, then the seed bits. `start` is either an array (the items in order from slot 0)
  // or { slots: { <index>: item }, hand: [item] } (START_DECKS in items.js). Indices past the capacity are ignored; the
  // hand keeps at most HAND_SIZE items.
  startDeck(charId, start) {
    const { deck, nextUid } = startDeckOf(SYLLADEX_CAPACITY[charId] || 9, start);
    if (!this.sylladexMeta || typeof this.sylladexMeta !== 'object') this.sylladexMeta = {};
    this.sylladexMeta[charId] = { ...deck, pickupTo: 'slot', log: '', nextUid };
    this.syncSylladexInventory(charId);
  },

  // A new game's decks: the starting items of each character (Isabela's come from startSylladex in pairDeck.js, which
  // must run after this).
  startSylladexCards() {
    this.sylladexMeta = {};
    for (const charId of DECK_CHARS) this.startDeck(charId, START_DECKS[charId] || { slots: {}, hand: [] });
  },

  // Loads the decks from a save (called after migrateItemIds, which edits the inventory lists). A save with the new
  // shape keeps its decks. An old save (no slots) puts its items, in their old order, into the slots, then the hands,
  // and drops the rest at the character's feet (the migration; see migrateDeck).
  loadSylladexCards(data) {
    if (!data || !data.currentCharacter) return;
    if (!this.sylladexMeta || typeof this.sylladexMeta !== 'object') this.sylladexMeta = {};
    const saved = data.sylladexMeta && typeof data.sylladexMeta === 'object' ? data.sylladexMeta : {};
    for (const charId of DECK_CHARS) {
      const meta = saved[charId];
      if (meta && Array.isArray(meta.slots)) {
        this.sylladexMeta[charId] = this.restoreDeck(charId, meta);
      } else if (charId === 'isabela') {
        this.migrateDeck(charId, this.pairLegacyTokens(data.alchemy?.sylladex, this.potions));
      } else {
        const inv = Array.isArray(this.inventory?.[charId]) ? this.inventory[charId] : null;
        const oldCards = Array.isArray(meta?.cards) ? meta.cards.map((c) => c?.item) : [];
        this.migrateDeck(charId, (inv || oldCards).map(String));
      }
      this.syncSylladexInventory(charId);
    }
    if (typeof this.syncPotions === 'function') this.syncPotions();
  },

  // A saved deck of the current shape, made valid for this build: the slot count is the capacity, every bit is the
  // occupancy of its slot (prevBits = the bits), the hand is at most HAND_SIZE. Anything that does not fit drops at the character's feet (nothing is lost).
  restoreDeck(charId, saved) {
    const n = SYLLADEX_CAPACITY[charId] || 9;
    const spill = [];
    const slots = Array.from({ length: n }, (_, i) => {
      const src = saved.slots[i] || {};
      const item = typeof src.item === 'string' ? src.item : null;
      // The bit is recomputed from the occupancy (1 when the slot holds a card), whatever the save says.
      const slot = { item, bit: item ? 1 : 0, uid: item && Number.isInteger(src.uid) ? src.uid : null };
      if (item && Array.isArray(src.restrictedTo) && src.restrictedTo.length) slot.restrictedTo = [...src.restrictedTo];
      return slot;
    });
    saved.slots.slice(n).forEach((src) => { if (typeof src?.item === 'string') spill.push({ uid: src.uid, item: src.item, restrictedTo: src.restrictedTo }); });
    const hand = [];
    (Array.isArray(saved.hand) ? saved.hand : []).forEach((h) => {
      if (typeof h?.item !== 'string') return;
      const card = { uid: Number.isInteger(h.uid) ? h.uid : null, item: h.item };
      if (Array.isArray(h.restrictedTo) && h.restrictedTo.length) card.restrictedTo = [...h.restrictedTo];
      if (hand.length < HAND_SIZE) hand.push(card); else spill.push(card);
    });
    const prevBits = slots.map((s) => s.bit);
    const uids = [...slots.map((s) => s.uid), ...hand.map((h) => h.uid)].filter(Number.isInteger);
    const meta = {
      slots, prevBits, hand,
      pickupTo: saved.pickupTo === 'hand' ? 'hand' : 'slot',
      log: typeof saved.log === 'string' ? saved.log : '',
      nextUid: Math.max(Number(saved.nextUid) || 1, ...uids.map((u) => u + 1), 1)
    };
    this.sylladexMeta[charId] = meta;
    this.dropSpilled(charId, spill);
    return meta;
  },

  // The old-save migration: items in order into the slots, then the hands, then the floor. Seeds the bits.
  migrateDeck(charId, items) {
    let deck = newDeck(SYLLADEX_CAPACITY[charId] || 9);
    let nextUid = 1;
    const spill = [];
    for (const item of items) {
      const card = { uid: nextUid++, item: String(item) };
      const i = emptyIndex(deck);
      if (i >= 0) deck.slots[i] = { item: card.item, bit: 0, uid: card.uid };
      else if (deck.hand.length < HAND_SIZE) deck.hand.push(card);
      else spill.push(card);
    }
    deck = seed(deck);
    if (!this.sylladexMeta || typeof this.sylladexMeta !== 'object') this.sylladexMeta = {};
    this.sylladexMeta[charId] = { ...deck, pickupTo: 'slot', log: '', nextUid };
    this.dropSpilled(charId, spill);
    this.syncSylladexInventory(charId);
  },

  // Cards that cannot stay in a deck or hand go on the floor (spill). Nothing is lost.
  dropSpilled(charId, cards) {
    if (!cards.length) return;
    const spot = this.sylladexDropSpot(charId);
    if (!spot) return;
    for (const card of cards) this.dropFloorItem(card.item, spot, card.restrictedTo);
  },

  // Where a spilled or dropped card lands: gs.dropPosition() (FLOOR), else the character's own tile, else the party
  // leader's tile (a character who is not on the map). Null when there is no floor at all.
  sylladexDropSpot(charId) {
    const spot = typeof this.dropPosition === 'function' ? this.dropPosition() : null;
    if (spot) return spot;
    for (const id of [charId, this.currentCharacter]) {
      const pos = this.characterPositions?.[id];
      if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y) && pos.floor) return { floor: pos.floor, x: pos.x, y: pos.y };
    }
    return null;
  },

  // Puts a card on the map (gs.floorItems). The caller saves.
  dropFloorItem(item, pos, restrictedTo) {
    if (!Array.isArray(this.floorItems)) this.floorItems = [];
    let seq = 1 + this.floorItems.reduce((m, f) => {
      const n = Number(String(f.id).split(':')[1]);
      return Number.isFinite(n) && n > m ? n : m;
    }, 0);
    while (this.floorItems.some((f) => f.id === `drop:${seq}`)) seq++;
    const entry = { id: `drop:${seq}`, floor: pos.floor, x: pos.x, y: pos.y, item: String(item) };
    // A story item on the floor stays limited to its holders (ITEM_HOLDERS), whoever dropped it.
    if (ITEM_HOLDERS[String(item)]) restrictedTo = ITEM_HOLDERS[String(item)];
    if (Array.isArray(restrictedTo) && restrictedTo.length) entry.restrictedTo = [...new Set(restrictedTo)];
    this.floorItems.push(entry);
    return entry;
  },

  removeFloorItem(id) {
    if (!Array.isArray(this.floorItems)) return false;
    const k = this.floorItems.findIndex((f) => f.id === id);
    if (k < 0) return false;
    this.floorItems.splice(k, 1);
    return true;
  },

  // The view the sylladex page reads (fresh objects). Shape:
  //   { charId, modus: 'binary', gate, gateLabel, palette (the gate key), colours { frame, shade, ink }, capacity, cols, rows, count,
  //     full, fetchableCount, pickupTo, lastLog, handSize,
  //     slots: [{ index, empty, item, uid, name, initials, description, use, juju, code, bit, fetchable, inputs, output,
  //               reason, restrictedTo }],
  //     hand:  [{ index, item, uid, name, initials, description, use, juju, code, restrictedTo }] }
  // inputs is { L, R }, { L } (NOT) or { prevL } (BUFFER); output is the gate's 0 or 1; reason is '' when fetchable.
  sylladexView(charId) {
    const gate = SYLLADEX_GATE[charId];
    if (!gate) return null;
    const meta = this.sylladexMetaFor(charId);
    const deck = this.deckOf(charId);
    const slots = deck.slots.map((s, i) => {
      const c = slotCheck(gate, deck, i);
      const info = s.item ? this.sylladexItemInfo(charId, s.item) : null;
      return {
        index: i,
        empty: !s.item,
        item: s.item,
        uid: s.uid,
        name: info?.name || '',
        initials: info?.initials || '',
        description: info?.description || '',
        howTo: info?.howTo || '',
        use: info?.use || null,
        juju: !!info?.juju,
        code: info?.code || '',
        bit: s.bit,
        fetchable: c.ok,
        free: c.free,
        held: c.held,
        inputs: c.inputs,
        output: c.output,
        reason: c.reason,
        restrictedTo: s.restrictedTo ? [...s.restrictedTo] : null
      };
    });
    const hand = deck.hand.map((h, k) => {
      const info = this.sylladexItemInfo(charId, h.item);
      return {
        index: k, item: h.item, uid: h.uid, name: info.name, initials: info.initials, description: info.description,
        howTo: info.howTo, use: info.use, juju: info.juju, code: info.code, restrictedTo: h.restrictedTo ? [...h.restrictedTo] : null
      };
    });
    const count = slots.filter((s) => !s.empty).length;
    return {
      charId,
      modus: 'binary',
      gate,
      gateLabel: gateLabel(gate),
      palette: gate,
      colours: { ...SYLLADEX_PALETTES[gate] },
      capacity: slots.length,
      cols: SYLLADEX_GRID[charId]?.cols || 0,
      rows: SYLLADEX_GRID[charId]?.rows || 0,
      count,
      full: count === slots.length,
      fetchableCount: slots.filter((s) => s.fetchable).length,
      handSize: HAND_SIZE,
      pickupTo: meta.pickupTo,
      lastLog: meta.log || '',
      slots,
      hand
    };
  },

  // A deck action on the pure engine, without changing anything: { ok, reason, deck, slot, ... }. Actions:
  //   fetch {slot} (into a hand), use / drop / give {slot} (straight out of the slot) or {hand} (no deck change),
  //   captchalogue {hand, slot} (an empty slot, or a swap when full), swap {hand, slot} (full decks only).
  applyDeckAction(charId, action, args = {}) {
    const gate = SYLLADEX_GATE[charId];
    const deck = this.deckOf(charId);
    switch (action) {
      case 'fetch':
        return fetchSlot(gate, deck, args.slot, { toHand: true });
      case 'use':
      case 'drop':
      case 'give':
        if (args.hand !== undefined && args.hand !== null) return { ok: true, reason: '', deck, slot: null };
        return fetchSlot(gate, deck, args.slot, { toHand: false });
      case 'captchalogue':
        return captchalogueFromHand(deck, args.hand, args.slot);
      case 'swap':
        if (!isFull(deck)) return refuseWith(deck, 'A swap needs a full sylladex. Pick an empty slot.');
        return captchalogueFromHand(deck, args.hand, args.slot);
      default:
        return refuseWith(deck, 'Nothing happens.');
    }
  },

  // What an action would do to the locks, without doing it: { ok, reason, unlock: [slot indices], lock: [slot indices],
  // flip: the slot whose bit changes or null }. The page marks these while the cursor is on FETCH or a slot.
  sylladexPreview(charId, action, args = {}) {
    const gate = SYLLADEX_GATE[charId];
    if (!gate) return { ok: false, reason: 'Nobody has a sylladex.', unlock: [], lock: [], flip: null };
    const before = this.deckOf(charId);
    const res = this.applyDeckAction(charId, action, args);
    if (!res.ok) return { ok: false, reason: res.reason, unlock: [], lock: [], flip: null };
    const changes = fetchChanges(gate, before, res.deck);
    const flipped = res.deck.slots.findIndex((s, i) => s.bit !== before.slots[i].bit);
    return { ok: true, reason: '', unlock: changes.unlock, lock: changes.lock, flip: flipped < 0 ? null : flipped };
  },

  // Whether the item can be fetched, given or used: it is in a hand, or in a slot whose gate lets it out. Boolean.
  canFetch(charId, item) {
    const gate = SYLLADEX_GATE[charId];
    if (!gate) return false;
    const deck = this.deckOf(charId);
    if (deck.hand.some((h) => h.item === item)) return true;
    return deck.slots.some((s, i) => s.item === item && slotCheck(gate, deck, i).ok);
  },

  // Why the item cannot be fetched: '' when it can (or is in a hand), 'Not in the sylladex.' when it is not held, else the
  // gate's reason for its best slot (the first holder).
  fetchBlockReason(charId, item) {
    const gate = SYLLADEX_GATE[charId];
    if (!gate) return 'Not in the sylladex.';
    const deck = this.deckOf(charId);
    if (deck.hand.some((h) => h.item === item)) return '';
    const holders = deck.slots.map((s, i) => (s.item === item ? i : -1)).filter((i) => i >= 0);
    if (!holders.length) return 'Not in the sylladex.';
    if (holders.some((i) => slotCheck(gate, deck, i).ok)) return '';
    return slotCheck(gate, deck, holders[0]).reason;
  },

  // The power of an item the Ability Amulet's: it works only while it is in the holder's hand (deck.hand), not from a
  // slot, even a fetchable one. A character with no sylladex has no power to use.
  canUseItem(charId, item) {
    if (!SYLLADEX_GATE[charId]) return false;
    return this.deckOf(charId).hand.some((h) => h.item === item);
  },

  // Takes one card out by uid, for a use, a drop or a removal: from a hand, or fetched out of a fetchable slot (its bit
  // flips; no hand room needed). Returns the card or null. Does not save (the callers do).
  takeCardOut(charId, uid) {
    const gate = SYLLADEX_GATE[charId];
    const deck = this.deckOf(charId);
    const h = deck.hand.findIndex((c) => c.uid === uid);
    if (h >= 0) {
      const res = takeFromHand(deck, h);
      this.commitDeck(charId, res.deck);
      return res.card;
    }
    const i = deck.slots.findIndex((s) => s.uid === uid);
    if (i < 0) return null;
    const res = fetchSlot(gate, deck, i, { toHand: false });
    if (!res.ok) return null;
    this.commitDeck(charId, res.deck);
    return res.card;
  },

  // A map pickup, a chest, a quest reward or an alchemy result enters the deck: the first empty slot in ring order (or
  // a free hand first, when pickupTo is 'hand'), else a free hand. When nothing fits, a refused pickup (`refuse`) says
  // so, and anything else drops at the character's feet. Returns { ok, message, spilled } and saves.
  captchalogue(charId, item, { restrictedTo, refuse = false } = {}) {
    if (!SYLLADEX_GATE[charId]) return { ok: false, message: 'Nobody can carry that.', spilled: [] };
    // A story item only its holders may carry (ITEM_HOLDERS): refused for anyone else, whatever the source.
    const holders = ITEM_HOLDERS[String(item)];
    if (holders && !holders.includes(charId)) return { ok: false, message: holderMessage(String(item)), spilled: [] };
    if (holders) restrictedTo = holders;
    const token = charId === 'isabela' && !String(item).includes(':') ? `item:${item}` : String(item);
    const meta = this.sylladexMetaFor(charId);
    const before = this.deckOf(charId);
    const card = this.newCard(charId, token, restrictedTo);
    const name = this.sylladexItemInfo(charId, token).name;
    const res = pickup(before, card, meta.pickupTo);
    if (!res.ok) {
      if (refuse) return { ok: false, message: 'Sylladex and hands are full.', spilled: [] };
      const spot = this.sylladexDropSpot(charId);
      if (!spot) return { ok: false, message: `There is nowhere to put the ${name}.`, spilled: [] };
      this.dropFloorItem(token, spot, card.restrictedTo);
      meta.log = `The ${name} dropped at the feet: sylladex and hands are full.`;
      this.save();
      return { ok: true, message: `Sylladex and hands are full: the ${name} dropped at your feet.`, spilled: [name] };
    }
    const changes = fetchChanges(SYLLADEX_GATE[charId], before, res.deck);
    meta.log = res.where === 'slot'
      ? logLine('captchalogued', name, res.slot, res.from, res.to, changes)
      : `took the ${name} into a hand`;
    const jam = this.commitDeck(charId, res.deck);
    this.save();
    const where = res.where === 'slot' ? `into [${res.slot}]` : 'into a hand';
    return { ok: true, message: `Captchalogued the ${name} ${where}.${jamText(jam)}`, spilled: [], jam };
  },

  // Adds an item to a character's deck (chests, quest rewards, debug). Returns true when it was taken.
  addToInventory(charId, item) {
    return this.captchalogue(charId, item).ok;
  },

  // Gives an item away (quest give, the amulet hand-over): out of a hand, or straight out of a fetchable slot (which
  // flips its bit). Returns false when it is not held or is locked. Does not save (the callers do).
  removeFromInventory(charId, item) {
    const gate = SYLLADEX_GATE[charId];
    if (!gate) return false;
    const deck = this.deckOf(charId);
    const h = deck.hand.findIndex((c) => c.item === item);
    if (h >= 0) {
      this.commitDeck(charId, takeFromHand(deck, h).deck);
      return true;
    }
    const i = deck.slots.findIndex((s, k) => s.item === item && slotCheck(gate, deck, k).ok);
    if (i < 0) return false;
    this.commitDeck(charId, fetchSlot(gate, deck, i, { toHand: false }).deck);
    return true;
  },

  // The sylladex action entry point (the page calls this). Actions and args:
  //   fetch {slot}                 slot -> a hand
  //   use {slot} | {hand}          eat it (needs a use); from a slot it is fetched out first
  //   drop {slot} | {hand}         drop it at the character's feet
  //   captchalogue {hand, slot}    a hand card into an empty slot (a swap when the deck is full)
  //   swap {hand, slot}            the same, refused unless the deck is full
  //   setPickupTo {to}             'slot' (default) or 'hand'
  // Returns { ok, message, spilled, log } and saves on success.
  sylladexAction(charId, action, args = {}) {
    const gate = SYLLADEX_GATE[charId];
    if (!gate) return { ok: false, message: 'Nobody has a sylladex.', spilled: [], log: '' };
    const meta = this.sylladexMetaFor(charId);
    if (action === 'setPickupTo') {
      meta.pickupTo = args.to === 'hand' ? 'hand' : 'slot';
      this.save();
      return { ok: true, message: meta.pickupTo === 'hand' ? 'Pickups go to a hand first.' : 'Pickups go to the first empty slot first.', spilled: [], log: meta.log };
    }
    const before = this.deckOf(charId);
    const fail = (message) => ({ ok: false, message, spilled: [], log: meta.log });
    const fromHand = args.hand !== undefined && args.hand !== null;
    if (action === 'use' || action === 'drop' || action === 'give') {
      const card = fromHand ? before.hand[args.hand] : before.slots[args.slot];
      if (!card?.item) return fail('Nothing there.');
      if (action === 'use' && !this.sylladexItemInfo(charId, card.item).use) {
        return fail(`There is nothing to do with the ${this.sylladexItemInfo(charId, card.item).name}.`);
      }
    }
    if (action === 'fetch') {
      const res = this.applyDeckAction(charId, 'fetch', args);
      if (!res.ok) return fail(res.reason);
      const name = this.sylladexItemInfo(charId, res.card.item).name;
      meta.log = logLine('fetched', name, res.slot, res.from, res.to, fetchChanges(gate, before, res.deck));
      const jam = this.commitDeck(charId, res.deck);
      this.save();
      return { ok: true, message: `Fetched the ${name} into a hand.${jamText(jam)}`, spilled: [], log: meta.log };
    }
    if (action === 'use' || action === 'drop' || action === 'give') {
      const card = fromHand ? before.hand[args.hand] : before.slots[args.slot];
      const info = this.sylladexItemInfo(charId, card.item);
      let res;
      if (fromHand) res = takeFromHand(before, args.hand);
      else {
        res = this.applyDeckAction(charId, action, args);
        if (!res.ok) return fail(res.reason);
      }
      if (action === 'use') {
        const healed = healHolder(this, charId, info.use.heal);
        if (healed === null) return fail('No one to use it on.');
        meta.log = fromHand ? `ate the ${info.name}` : logLine('ate', info.name, res.slot, res.from, res.to, fetchChanges(gate, before, res.deck));
        const jam = this.commitDeck(charId, res.deck);
        this.save();
        return { ok: true, message: `Ate the ${info.name} (+${healed} HP).${jamText(jam)}`, spilled: [], log: meta.log };
      }
      const spot = this.sylladexDropSpot(charId);
      if (!spot) return fail('Nowhere to drop it here.');
      const restricted = card.restrictedTo ? [...card.restrictedTo, charId] : undefined;
      this.dropFloorItem(card.item, spot, restricted);
      meta.log = fromHand ? `dropped the ${info.name}` : logLine('dropped', info.name, res.slot, res.from, res.to, fetchChanges(gate, before, res.deck));
      const jam = this.commitDeck(charId, res.deck);
      this.save();
      return { ok: true, message: `Dropped the ${info.name} at your feet.${jamText(jam)}`, spilled: [], log: meta.log };
    }
    if (action === 'captchalogue' || action === 'swap') {
      const res = this.applyDeckAction(charId, action, args);
      if (!res.ok) return fail(res.reason);
      const name = this.sylladexItemInfo(charId, res.card.item).name;
      const changes = fetchChanges(gate, before, res.deck);
      const swapped = res.displaced ? this.sylladexItemInfo(charId, res.displaced.item).name : null;
      meta.log = logLine(swapped ? 'swapped in' : 'captchalogued', name, res.slot, res.from, res.to, changes);
      const jam = this.commitDeck(charId, res.deck);
      this.save();
      const back = swapped ? ` The ${swapped} went back to your hand.` : '';
      return { ok: true, message: `Captchalogued the ${name} into [${res.slot}].${back}${jamText(jam)}`, spilled: [], log: meta.log };
    }
    return fail('Nothing happens.');
  }
};
