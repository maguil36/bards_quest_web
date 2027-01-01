// gameBridge.js: links the page to the Switch game in its iframe (and the Black King game, which sends the same messages).
// - SWITCH_GRIST: the grist totals, kept in window.__switchGameGrist. The blood sprite shows them instead of the page's
//   authored totals.
// - SWITCH_STRIFE: the playing character's strife portfolio, kept in window.__switchGameStrife for the rage sprite
//   (strifeSprite.js). A refusal (a strife is on) is shown in the folio through window.__switchStrifeNotice.
// - window.__switchStrifeSet(weaponId): asks the game to make that weapon primary (SWITCH_STRIFE_SET).
// - SWITCH_SYLLADEX: the playing character's captchalogue deck, kept in window.__switchGameSylladex for the doom sprite
//   (sylladexSprite.js). A binary deck (modus 'binary') also carries its gate, palette, slots and hand. With a `result`
//   (the answer to an action) it is kept in window.__switchSylladexResult, once, for the sprite to read.
// - window.__switchSylladexAction(action, args): asks the game to run a sylladex action (SWITCH_SYLLADEX_ACTION): fetch,
//   use, drop (a slot or a hand card) or captchalogue (a hand card into a slot).
// - SWITCH_HEALTH: the playing character's HP, kept in window.__switchGameHealth and in localStorage (mspa:switch-health,
//   with the page it came from), then the life sprite is redrawn.
// The grist check is on the origin only. The others also need the message to come from the game's frame.

function gameWindow() {
  const frame = document.querySelector('iframe.game-iframe');
  return frame && frame.contentWindow;
}
function post(message) {
  const target = gameWindow();
  if (target) target.postMessage(message, window.location.origin);
}
// Redraws the left sprite when the page is on the given theme.
function redraw(forTheme) {
  const theme = document.documentElement.getAttribute('data-theme');
  if (theme === forTheme && typeof window.updateLeftSprite === 'function') window.updateLeftSprite();
}

const NOTICES = { combat: "Can't switch weapons mid-strife!", weapon: "That weapon can't be primary." };
const HEALTH_KEY = 'mspa:switch-health';
const HEX_COLOR = /^#[0-9a-f]{3,8}$/i;
const GATES = ['not', 'and', 'or', 'nor', 'xor', 'xnor', 'nand', 'buffer'];
const ACTIONS = ['fetch', 'use', 'drop', 'captchalogue'];

// The entries of a list that are objects, 200 at most.
function entries(list) {
  return (Array.isArray(list) ? list : []).slice(0, 200).filter((entry) => entry && typeof entry === 'object');
}
function card(c) {
  return { id: String(c.id || ''), name: String(c.name || c.id || ''), code: String(c.code || ''), juju: !!c.juju, count: Number(c.count) || 0 };
}
function hex(value) {
  return HEX_COLOR.test(String(value || '')) ? String(value) : '';
}
function sylladexPalette(p) {
  if (!p || typeof p !== 'object') return null;
  return { frame: hex(p.frame), shade: hex(p.shade), ink: hex(p.ink) };
}
// The binary deck (the game's gates): a slot is { name, code, juju, bit, fetchable } or { bit, empty: true }.
function slot(s) {
  const bit = Number(s && s.bit) === 1 ? 1 : 0;
  if (!s || s.empty) return { bit: bit, empty: true };
  return { name: String(s.name || s.id || ''), code: String(s.code || ''), juju: !!s.juju, bit: bit, fetchable: !!s.fetchable, use: !!s.use, empty: false, desc: String(s.desc || '').slice(0, 240), how: String(s.how || '').slice(0, 240) };
}
function handCard(c) {
  return { id: String(c.id || ''), name: String(c.name || c.id || ''), code: String(c.code || ''), juju: !!c.juju, count: Number(c.count) || 0, use: !!c.use, desc: String(c.desc || '').slice(0, 240), how: String(c.how || '').slice(0, 240) };
}
function slotIndex(x) {
  return Number.isInteger(x) && x >= 0 && x < 200 ? x : undefined;
}

window.__switchStrifeSet = function (weaponId) {
  post({ type: 'SWITCH_STRIFE_SET', weapon: String(weaponId) });
};

// A sylladex action for the game's binary deck (the bar in sylladexSprite.js): fetch, use, drop, captchalogue.
window.__switchSylladexAction = function (action, args) {
  const a = String(action || '');
  if (ACTIONS.indexOf(a) < 0) return;
  args = args || {};
  const slotNo = slotIndex(args.slot), hand = slotIndex(args.hand);
  post({ type: 'SWITCH_SYLLADEX_ACTION', action: a, slot: slotNo, hand: hand });
};

window.addEventListener('message', function (event) {
  if (event.origin !== window.location.origin) return;

  const grist = event.data;
  if (grist && grist.type === 'SWITCH_GRIST' && grist.grist && typeof grist.grist === 'object') {
    // Keep the numeric amounts only: { Build: 50, Ruby: 1600, ... }
    const totals = {};
    Object.keys(grist.grist).forEach(function (name) {
      const amount = Number(grist.grist[name]);
      if (isFinite(amount)) totals[name] = Math.max(0, Math.floor(amount));
    });
    window.__switchGameGrist = totals;
    redraw('blood');
    return;
  }

  if (!event.source || event.source !== gameWindow()) return;
  const data = event.data;

  if (data && data.type === 'SWITCH_HEALTH') {
    const maxHp = Math.max(0, Number(data.maxHp) || 0);
    const hp = Math.max(0, Math.min(maxHp, Number(data.hp) || 0));
    const health = {
      character: String(data.character || ''),
      name: String(data.name || ''),
      color: HEX_COLOR.test(String(data.color || '')) ? String(data.color) : '#f10bd2',
      hp: hp,
      maxHp: maxHp,
      page: Number(window.__mspaCurrentPage) || 0
    };
    window.__switchGameHealth = health;
    try { localStorage.setItem(HEALTH_KEY, JSON.stringify(health)); } catch (e) { /* storage is off */ }
    redraw('life');
    return;
  }

  if (data && data.type === 'SWITCH_SYLLADEX' && Array.isArray(data.items)) {
    window.__switchGameSylladex = {
      character: String(data.character || ''),
      modus: /^[a-z]{2,16}$/.test(String(data.modus || '')) ? String(data.modus) : 'stack',
      gate: GATES.indexOf(String(data.gate || '')) >= 0 ? String(data.gate) : '',
      palette: sylladexPalette(data.palette),
      capacity: Math.max(0, Math.min(200, Number(data.capacity) || 0)),
      cols: Number.isInteger(data.cols) && data.cols >= 1 && data.cols <= 12 ? data.cols : 0,
      rows: Number.isInteger(data.rows) && data.rows >= 1 && data.rows <= 12 ? data.rows : 0,
      items: entries(data.items).map(card),
      potions: entries(data.potions).map(card),
      slots: (Array.isArray(data.slots) ? data.slots : []).slice(0, 200).map(slot),
      hand: entries(data.hand).map(handCard)
    };
    if (data.result && typeof data.result === 'object') {
      const r = data.result;
      const ra = String(r.action || '');
      window.__switchSylladexResult = {
        ok: !!r.ok,
        message: String(r.message || '').slice(0, 200),
        action: ACTIONS.indexOf(ra) >= 0 ? ra : '',
        slot: slotIndex(r.slot),
        hand: slotIndex(r.hand)
      };
    }
    redraw('doom');
    return;
  }

  if (!data || data.type !== 'SWITCH_STRIFE' || !Array.isArray(data.cards)) return;

  window.__switchGameStrife = {
    character: String(data.character || ''),
    primary: String(data.primary || ''),
    canChoose: !!data.canChoose,
    locked: !!data.locked,
    cards: entries(data.cards).map(function (c) {
      return {
        kind: String(c.kind || 'fist'),
        weapons: entries(c.weapons).map(function (w) { return { id: String(w.id), name: String(w.name || w.id) }; })
      };
    })
  };
  if (data.refused) window.__switchStrifeNotice = { text: NOTICES[data.refused] || NOTICES.weapon, until: Date.now() + 2500 };
  redraw('rage');
});

// Asks the game for its portfolio once it has loaded (it also sends it on its own). A frame that loaded before this
// script ran gets the request at once; a second request is harmless.
const frame = document.querySelector('iframe.game-iframe');
if (frame) {
  const askLater = function () { setTimeout(function () { post({ type: 'SWITCH_STRIFE_REQUEST' }); }, 1500); };
  frame.addEventListener('load', askLater);
  const doc = frame.contentDocument;
  if (doc && doc.readyState === 'complete' && frame.contentWindow.location.href !== 'about:blank') askLater();
}
