// pageSprites.js: what the comic page around the game shows of the fight. The doom aspect's sylladex sprite gets her deck
// (SWITCH_SYLLADEX) and the blood aspect's grist counter her grist (SWITCH_GRIST). The messages and their fields are the
// Switch game's own (switch/map/mapStrifeBridge.js sylladexSnapshot, switch/map/mapGrist.js broadcastGrist); the page reads
// them in src/components/GameStrifeBridge.astro, SylladexSprite.astro and GameGristBridge.astro. Only when embedded.
//
// game -> page: the two messages, sent when they change (at most every SEND_MS), and as the answer to a request.
// page -> game: SWITCH_STRIFE_REQUEST (both, now) and SWITCH_SYLLADEX_ACTION { action, slot?, hand? }, run by `act` (the same
// deck action the Sylladex page uses) and answered with the deck and a `result`, then onAct() (the page's menu redraws).
import { SYLLADEX_ITEMS } from '../../switch/map/sylladex/items.js';
import { SYLLADEX_GATE, SYLLADEX_GRID, SYLLADEX_CAPACITY, SYLLADEX_PALETTES } from '../../switch/map/sylladex/modi.js';
import { modusStack } from '../../switch/map/sylladex/ui/kit.js';
import { GRIST_TYPES } from '../../switch/map/mapGrist.js';
import { fetchable, healOf, itemName } from '../sim/sylladex.js';

const CHAR = 'alexis', GATE = SYLLADEX_GATE[CHAR];
const SEND_MS = 300;
const ACTIONS = ['fetch', 'use', 'drop', 'captchalogue'];

// What the page shows of a card: its name, its code (the captcha, '' until the Switch module has loaded), and its text.
function cardOf(item, codeOf) {
  const def = SYLLADEX_ITEMS[item] || {};
  return { id: item, name: itemName(item), code: codeOf(item), juju: !!def.juju, use: healOf(item) > 0, desc: def.description || '', how: def.howTo || '' };
}

// The SWITCH_SYLLADEX message for the fight's deck, field for field as the Switch game's bridge sends it.
export function deckSnapshot(world, codeOf = () => '') {
  const deck = world.sylladex.deck, out = new Set(fetchable(deck));
  const slots = deck.slots.map((s, i) => (s.item
    ? { ...cardOf(s.item, codeOf), bit: s.bit, fetchable: out.has(i) }
    : { bit: s.bit, empty: true }));
  const hand = deck.hand.map((c) => cardOf(c.item, codeOf));
  return {
    type: 'SWITCH_SYLLADEX', character: CHAR, modus: 'binary', gate: GATE, modi: modusStack(GATE, CHAR),
    palette: { ...SYLLADEX_PALETTES[GATE] }, capacity: SYLLADEX_CAPACITY[CHAR], cols: SYLLADEX_GRID[CHAR].cols, rows: SYLLADEX_GRID[CHAR].rows,
    slots, hand,
    items: [...slots.filter((s) => !s.empty), ...hand].map((c) => ({ id: c.id, name: c.name, code: c.code, juju: c.juju })),
    potions: []
  };
}

// The SWITCH_GRIST message: her grist, by the Switch game's names (all 21 kinds, 0 for what she has not got).
export function gristSnapshot(world) {
  const grist = {};
  for (const t of GRIST_TYPES) grist[t.name] = world.grist.held[t.id] || 0;
  return { type: 'SWITCH_GRIST', grist };
}

// Embedded only (win.parent is another window). getWorld() -> the world; act(world, action, args) -> { ok, message };
// onAct() runs after each action. `ready` settles when the codes have loaded (or failed).
export function createPageSprites({ getWorld, act, onAct = () => {}, win = window }) {
  const embedded = !!win && win.parent !== win;
  if (!embedded) return { update() {}, ready: Promise.resolve(false) };

  let codeOf = null;            // the Switch game's captchaCode, once loaded; until then a card has no code
  let codesVersion = 0;         // counts the load, so the deck is sent again with the codes
  let lastDeck = null, lastDeckVersion = -1, lastDeckKey = null, lastGristKey = null, lastAt = -Infinity;

  const post = (msg) => { try { win.parent.postMessage(msg, win.location.origin); } catch (e) { /* no page around the game */ } };
  const code = (item) => (codeOf ? codeOf(item) : '');

  // The deck is built only when its object or the codes changed (a deck is replaced, never edited, by the sim's actions).
  function sendDeck(world, force, extra) {
    const deck = world.sylladex.deck;
    if (!force && deck === lastDeck && codesVersion === lastDeckVersion) return;
    lastDeck = deck; lastDeckVersion = codesVersion;
    const msg = deckSnapshot(world, code);
    const key = JSON.stringify(msg);
    if (!force && key === lastDeckKey) return;
    lastDeckKey = key;
    post({ ...msg, ...extra });
  }

  function sendGrist(world, force) {
    const msg = gristSnapshot(world);
    const key = JSON.stringify(msg.grist);
    if (!force && key === lastGristKey) return;
    lastGristKey = key;
    post(msg);
  }

  function onMessage(event) {
    if (event.source !== win.parent || event.origin !== win.location.origin) return;
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    const world = getWorld();
    if (!world || !world.sylladex || !world.grist) return;
    if (data.type === 'SWITCH_STRIFE_REQUEST') { sendDeck(world, true); sendGrist(world, true); return; }
    if (data.type !== 'SWITCH_SYLLADEX_ACTION') return;
    const action = String(data.action || '');
    if (ACTIONS.indexOf(action) < 0) return;
    // Only whole numbers in the deck's range; anything else is bad input and ignored.
    const pick = (x) => (Number.isInteger(x) && x >= 0 && x < 200 ? x : undefined);
    const slot = pick(data.slot), hand = pick(data.hand);
    let args;
    if (action === 'fetch') args = { slot };
    else if (action === 'captchalogue') {
      if (hand === undefined || slot === undefined) return;
      args = { hand, slot };
    } else args = hand !== undefined ? { hand } : { slot };
    if (args.slot === undefined && args.hand === undefined) return;   // no card named: nothing to do
    const res = act(world, action, args) || {};
    const result = { ok: !!res.ok, message: String(res.message || ''), action };
    if (slot !== undefined) result.slot = slot;
    if (hand !== undefined) result.hand = hand;
    sendDeck(world, true, { result });
    onAct();
  }

  win.addEventListener('message', onMessage);

  // The captcha codes: the Switch module brings the battle data along, so it is loaded only here.
  const ready = import('../../switch/map/mapStrife.js').then((m) => {
    codeOf = m.captchaCode;
    codesVersion++;
    return true;
  }, () => false);

  return {
    ready,
    // Once per rendered frame. Sends what changed, at most every SEND_MS.
    update(now = performance.now()) {
      if (now - lastAt < SEND_MS) return;
      const world = getWorld();
      if (!world || !world.sylladex || !world.grist) return;
      lastAt = now;
      sendDeck(world, false);
      sendGrist(world, false);
    }
  };
}
