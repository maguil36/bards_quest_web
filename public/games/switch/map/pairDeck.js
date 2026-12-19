// pairDeck.js: Isabela's sylladex on the GameState: her binary deck (map/sylladex/sylladexState.js, gate AND, 28 slots: a 7 x 4 grid)
// with her alchemy tokens as the items. A method object (pairDeckMethods) that mapCharacters.js mixes into GameState, so
// `this` is the GameState. The method names are the ones alchemy, potions, battle and the axe move call.
//
// "Paired" now means FETCHABLE: a card in her hand, or in a slot the AND gate lets out. A lonely card is a locked one.
// A card is added by the getting-items rule (first empty slot, else a hand, else the floor; sylladexState.js captchalogue),
// and removed by a fetch (its bit becomes 0) or from her hand (takeCardOut). pairsView() is [] (there are no pairs).
//
// gs.potions is a mirror: syncPotions() sets it to the number of potion cards of each kind after every change, so
// everything that reads gs.potions still sees the counts. sylladexCount() counts the cards.

import { POTION_IDS, POTION_MAX } from './mapGrist.js';
import {
  AXES, BLANK_TOKEN, DECK_TOKEN, KIT_ITEMS, CRAFTED_ITEMS, FOUND_ITEMS, lonelyMessage, tokenName, isItemToken
} from './mapAlchemy.js';
import { SYLLADEX_ITEMS } from './sylladex/items.js';
import { SYLLADEX_GATE } from './sylladex/modi.js';
import { slotCheck } from './sylladex/binary.js';
import { healHolder } from './sylladex/sylladexState.js';
import { captchaCode } from './mapStrife.js';

// Isabela's start cards, in order (they fill slots 0..10, then the seed bits). The blank card and the deck are first.
export const PAIR_START_TOKENS = [BLANK_TOKEN, DECK_TOKEN, 'weapon:axe', ...KIT_ITEMS.map((k) => `kit:${k.id}`)];
export const SYLLADEX_FULL_MESSAGE = "Isabela's sylladex is full";

// Every token a card may hold: items, potions, axes, the blank card and the deck.
export function isSylladexToken(token) {
  return isItemToken(token) || token === BLANK_TOKEN || token === DECK_TOKEN;
}

const DESCRIPTIONS = Object.fromEntries([...CRAFTED_ITEMS, ...FOUND_ITEMS].map((c) => [`item:${c.id}`, c.description || '']));

export const pairDeckMethods = {
  // Her deck state (the saved binary deck).
  sylladex() {
    return this.sylladexMetaFor('isabela');
  },

  // Every card she holds, as the old callers read them: the deck's cards in ring order, then her hand. Each is
  // { uid, token, paired (fetchable), partnerUid: null, slot (index or null), hand (index or null) }.
  sylladexCards() {
    const deck = this.deckOf('isabela');
    const gate = SYLLADEX_GATE.isabela;
    const out = [];
    deck.slots.forEach((s, i) => {
      if (s.item) out.push({ uid: s.uid, token: s.item, paired: slotCheck(gate, deck, i).ok, partnerUid: null, slot: i, hand: null });
    });
    deck.hand.forEach((h, k) => out.push({ uid: h.uid, token: h.item, paired: true, partnerUid: null, slot: null, hand: k }));
    return out;
  },

  // Pairs no longer exist: always [].
  pairsView() {
    return [];
  },

  // Cards of a token (all of them, fetchable or not).
  sylladexCount(token) {
    return this.sylladexCards().filter((c) => c.token === token).length;
  },

  // Fetchable cards of a token.
  pairedCount(token) {
    return this.sylladexCards().filter((c) => c.token === token && c.paired).length;
  },

  isPaired(token) {
    return this.pairedCount(token) > 0;
  },

  // Distinct tokens with a fetchable card, in card order.
  pairedTokens() {
    const out = [];
    for (const c of this.sylladexCards()) {
      if (c.paired && !out.includes(c.token)) out.push(c.token);
    }
    return out;
  },

  // Distinct tokens with no fetchable card, in card order (the alchemy window shows them locked).
  lonelyItems() {
    const paired = new Set(this.pairedTokens());
    const out = [];
    for (const c of this.sylladexCards()) {
      if (!paired.has(c.token) && !out.includes(c.token)) out.push(c.token);
    }
    return out;
  },

  // Fetchable potion cards of one kind: the only ones that can be drunk in battle.
  usablePotion(id) {
    return this.pairedCount(`potion:${id}`);
  },

  // Adds a card for `token` by the getting-items rule (a full deck and hands drop it at her feet). Returns true when taken.
  addSylladexCard(token) {
    const ok = this.captchalogue('isabela', token).ok;
    this.syncPotions();
    return ok;
  },

  // Takes one card out by uid (a fetch from a fetchable slot, or from her hand). A locked card stays where it is.
  // Returns true when it went. Does not save.
  removeSylladexCard(uid) {
    if (uid === null || uid === undefined) return false;
    const gone = !!this.takeCardOut('isabela', uid);
    this.syncPotions();
    return gone;
  },

  // The uid of the newest card of a token (the highest uid; fetchable only when `pairedOnly`), or null.
  newestCardUid(token, pairedOnly = false) {
    let best = null;
    for (const c of this.sylladexCards()) {
      if (c.token === token && (!pairedOnly || c.paired) && (best === null || c.uid > best)) best = c.uid;
    }
    return best;
  },

  // Drinks one fetchable potion of the kind: its newest fetchable card leaves the deck. Returns false when none is.
  // Does not save (GameState.usePotion saves).
  usePotionCard(id) {
    const token = `potion:${id}`;
    if (!this.isPaired(token)) return false;
    return this.removeSylladexCard(this.newestCardUid(token, true));
  },

  // Sets the number of potion cards of one kind (the debug panel uses it). Adds cards, or removes the newest ones that
  // can go (a locked card stays). The loops stop when nothing changes, so they always end.
  setPotionCount(id, n) {
    const token = `potion:${id}`;
    const target = Math.max(0, Math.min(POTION_MAX, Math.floor(Number(n) || 0)));
    while (this.sylladexCount(token) < target) {
      if (!this.addSylladexCard(token)) break;
    }
    while (this.sylladexCount(token) > target) {
      const uids = this.sylladexCards().filter((c) => c.token === token).map((c) => c.uid).sort((a, b) => b - a);
      if (!uids.some((uid) => this.removeSylladexCard(uid))) break;
    }
    this.syncPotions();
  },

  // Sets gs.potions to the card counts (the mirror; see the header).
  syncPotions() {
    POTION_IDS.forEach((id) => { this.potions[id] = this.sylladexCount(`potion:${id}`); });
  },

  // A map pickup: refused when nothing fits (the caller shows the message). Returns { ok, message }. Saves.
  pickUpSylladexItem(token) {
    if (!isSylladexToken(token)) return { ok: false, message: 'That is not an item' };
    const res = this.captchalogue('isabela', token, { refuse: true });
    if (!res.ok) return { ok: false, message: SYLLADEX_FULL_MESSAGE };
    const note = this.isPaired(token) ? '' : ' It is locked until it can be fetched.';
    return { ok: true, message: `Picked up the ${tokenName(token)}.${note}${res.jam ? res.jam.text : ''}` };
  },

  // What the page shows for a token: { name, initials, description, use, juju, code }. Her items are the catalogue's.
  pairItemInfo(token) {
    const name = tokenName(token) || String(token);
    const [kind, id] = String(token || '').split(':');
    const initials = (name.split(/\s+/).filter(Boolean).length > 1
      ? name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('')
      : name.slice(0, 2)).toUpperCase();
    return {
      name,
      initials,
      description: DESCRIPTIONS[token] || (kind === 'item' ? SYLLADEX_ITEMS[id]?.description : '') || '',
      use: this.itemUse(token),
      juju: kind === 'item' ? !!SYLLADEX_ITEMS[id]?.juju : false,
      code: captchaCode(token)
    };
  },

  // The catalogue `use` of a snack-like item card (`item:<id>` with a use, e.g. Cold Pizza), or null.
  itemUse(token) {
    const [kind, id] = String(token || '').split(':');
    return kind === 'item' ? (SYLLADEX_ITEMS[id]?.use ?? null) : null;
  },

  // Eats one fetchable snack card: the card leaves her deck and she heals by the item's use. A locked card is refused.
  // Returns { ok, message }. Saves on success.
  usePairItem(token) {
    const use = this.itemUse(token);
    if (!use) return { ok: false, message: `There is nothing to do with the ${tokenName(token)}.` };
    if (!this.isPaired(token)) return { ok: false, message: lonelyMessage(token, 'used') };
    const uid = this.newestCardUid(token, true);
    const healed = healHolder(this, 'isabela', use.heal);
    if (healed === null) return { ok: false, message: 'No one to use it on.' };
    this.removeSylladexCard(uid);
    this.save();
    return { ok: true, message: `Ate the ${tokenName(token)} (+${healed} HP).` };
  },

  // Moves one fetchable axe card out of the deck into her specibus (alchemy.isabelaWeapons). Returns { ok, message }.
  // Saves on success.
  moveAxeToSpecibus(token) {
    const [kind, id] = String(token || '').split(':');
    if (kind !== 'weapon' || !AXES[id]) return { ok: false, message: 'Only an axe can go to her specibus' };
    const name = AXES[id].name;
    if (this.alchemy.isabelaWeapons.includes(id)) return { ok: false, message: `The ${name} is already in her specibus` };
    if (!this.isPaired(token)) return { ok: false, message: lonelyMessage(token, 'moved') };
    this.removeSylladexCard(this.newestCardUid(token, true));
    this.alchemy.isabelaWeapons.push(id);
    this.save();
    return { ok: true, message: `Moved the ${name} to her specibus.` };
  },

  // A new game's deck for Isabela: the start cards, then the seed bits.
  startSylladex() {
    this.startDeck('isabela', PAIR_START_TOKENS);
    this.syncPotions();
  },

  // The card tokens of an old save's sylladex, in card order (her pair deck before the binary one). An old save without
  // one gets the start cards plus one card per held potion. Used by the migration (sylladexState.js loadSylladexCards).
  pairLegacyTokens(oldSylladex, potionCounts) {
    if (oldSylladex && Array.isArray(oldSylladex.cards)) {
      return oldSylladex.cards.map((c) => String(c?.token || '')).filter(isSylladexToken);
    }
    const tokens = [...PAIR_START_TOKENS];
    for (const id of POTION_IDS) {
      const n = Math.max(0, Math.floor(Number(potionCounts?.[id]) || 0));
      for (let i = 0; i < n; i++) tokens.push(`potion:${id}`);
    }
    return tokens;
  }
};
