// sylladexSprite.js: the doom aspect's sprite, the POV character's sylladex (see src/sprites/doom.ts).
// Exports renderSylladex(container, config), called by leftSprite.js for a { type: 'inventory' } config.
//
// It is the Switch game's sylladex look (docs/game-switch-map-sylladex.md, the example_sylladex reference):
// - Closed: the sprite corner. For a binary deck with a gate, the three modus cards stacked (array at the back, binary in
//   the middle, the gate on top). Other decks: the deck's two fetchable cards, one behind the other, drawn with the game's
//   card art in the character's fetch modus colours (Tyson's pink and orange queuestack cards, Austine's blue array cards...).
// - Hovering (or focusing, or tapping) the corner pops the sylladex bar up along the bottom of the window, over the page
//   (fixed, nothing moves): the "sylladex :: captchalogue deck" strip and the deck count, then the deck, then the potions.
//   Moving off the corner and the bar folds it away, unless it was clicked: a click (on the corner or in the bar) pins
//   it open until the corner is clicked again, a click lands outside the sprite, or Escape is pressed.
// - A binary deck (the game's gates, docs/game-switch-map-sylladex.md): the slots in ring order, as many per row as the
//   deck's columns (its grid, 3 per row when unknown), each with its number and its big bit (1 white face, 0 black face); fetchable slots are lit, locked
//   ones dimmed, empty slots show their bit; then the hand.
// - On the Switch game's page the binary deck is live: a click selects a slot or a hand card, the side column offers
//   FETCH / USE / DROP (or CAPTCHALOGUE for a hand card, then a slot to put it in). The game runs the real action
//   (gameBridge.js -> mapStrifeBridge.js) and answers; the status line shows its message, a refused slot shakes.
//   Other pages stay display-only.
//
// Where the deck comes from:
// - Pages that embed the Switch game: window.__switchGameSylladex, kept live by gameBridge.js (the playing
//   character's modus, capacity, items and potions; for a binary deck also the gate, palette, slots and hand).
// - Other pages: the config's items, maxSlots and modus; or, with a gate, its items placed in ring order over bits.
// Card art: public/games/switch/images/sylladex/cards/ (the game's); modus cards: .../sylladex/modi/. Looks:
// public/styles/05-sylladex.css. Nothing is set as a style attribute (CSP): colours and z-order go through CSSOM.
var CARD_ART = '/games/switch/images/sylladex/cards/';
var MODUS_ART = '/games/switch/images/sylladex/modi/';
// The game's card palettes (map/sylladex/ui/kit.js PALETTES): frame, shade, ink, the queue band, and the card image.
var PALETTES = {
  array: { frame: '#06b6ff', shade: '#1193d6', ink: '#ffffff', img: 'array' },
  stack: { frame: '#ff067c', shade: '#9a2446', ink: '#b7fffd', img: 'stack' },
  queue: { frame: '#ff067c', shade: '#9a2446', ink: '#b7fffd', band: '#ff6000', img: 'queue' },
  tree: { frame: '#96ff00', shade: '#7ca619', ink: '#f86659', img: 'tree' },
  encryption: { frame: '#4b4b4b', shade: '#303131', ink: '#45f200', deck: '#101010', img: 'encryption' },
  wallet: { frame: '#8a5520', shade: '#673218', ink: '#dfaa75', img: 'wallet' },
  memory: { frame: '#b949ff', shade: '#9c29e4', ink: '#ffffff', img: 'memory' },
  pair: { frame: '#9a002a', shade: '#350018', ink: '#b88142', img: 'pair' }
};
// Fetch modus (the game's SYLLADEX_MODUS values, plus the page configs' stack / queue / array) to its card palette.
var MODUS_PALETTE = { queuestack: 'queue', queue: 'queue', stack: 'stack', array: 'array', tree: 'tree',
  encryption: 'encryption', wallet: 'wallet', memory: 'memory', pair: 'pair' };
// The binary fetch modi (the game's gates): the rule line, and the gate's palette (frame / shade / ink) for a deck
// that gives none. The rule is the corner's tooltip.
var GATES = {
  not: { label: 'NOT', rule: 'a card can be fetched when the slot before it is empty', frame: '#0f8b8d', shade: '#0a5c5e', ink: '#ffffff' },
  and: { label: 'AND', rule: 'a card can be fetched when both neighbours hold cards', frame: '#e0607a', shade: '#a8435a', ink: '#ffffff' },
  or: { label: 'OR', rule: 'a card can be fetched when a neighbour holds a card', frame: '#f0aa38', shade: '#b47a22', ink: '#ffffff' },
  nor: { label: 'NOR', rule: 'a card can be fetched when both neighbours are empty', frame: '#8a6cb4', shade: '#5f4a80', ink: '#ffffff' },
  xor: { label: 'XOR', rule: 'a card can be fetched when one neighbour is full and the other empty', frame: '#ff1f5a', shade: '#a80f3c', ink: '#ffffff' },
  xnor: { label: 'XNOR', rule: 'a card can be fetched when both neighbours are full or both are empty', frame: '#5878c2', shade: '#3c548a', ink: '#ffffff' },
  nand: { label: 'NAND', rule: 'a card can be fetched unless both neighbours hold cards', frame: '#e6d79a', shade: '#a8995c', ink: '#3d3415' },
  buffer: { label: 'BUFFER', rule: 'a card can be fetched when the slot before it held a card one action ago', frame: '#8ea38a', shade: '#5f725c', ink: '#ffffff' }
};
var CODE_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!?';

// The page's view of the live binary deck, kept across re-renders: the selected slot or hand card ({ slot } or
// { hand }), the captchalogue mode (the hand card being placed, or null), the status message, the slot to shake (for
// one render), and the control that had keyboard focus (so the bar keeps it). A new character starts it fresh.
var UI = freshUI('');
// The container drawn last. A click pins the bar open (container.dataset.sylladexPinned): it stays open when the
// pointer leaves, until the corner is clicked again, a click lands outside the sprite, or Escape is pressed.
var lastContainer = null;
function unpin(container) {
  if (!container) return;
  container.dataset.sylladexPinned = '';
  container.dataset.sylladexOpen = '';
  var r = container.querySelector('.syl-sprite');
  if (r) r.classList.remove('is-open');
}
document.addEventListener('pointerdown', function (e) {
  var c = lastContainer;
  if (!c || c.dataset.sylladexPinned !== '1') return;
  var r = c.querySelector('.syl-sprite');
  if (r && r.contains(e.target)) return;
  unpin(c);
}, true);
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && lastContainer && lastContainer.dataset.sylladexOpen === '1') unpin(lastContainer);
});
function freshUI(character) {
  return { character: character, sel: null, captch: null, message: '', shake: -1, focus: '' };
}

function el(tag, cls, text) {
  var node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}
function setVars(node, vars) {
  Object.keys(vars).forEach(function (k) { if (vars[k]) node.style.setProperty(k, vars[k]); });
}
function initials(name) {
  var words = String(name || '').split(/[^A-Za-z0-9]+/).filter(Boolean);
  if (!words.length) return '?';
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
}
// The same 8-character captcha code the game makes (mapStrife.js captchaCode), for cards a page gives no code.
function captchaCode(id) {
  var h = 2166136261, code = '', s = String(id);
  for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  for (var j = 0; j < 8; j++) { code += CODE_CHARS[h % CODE_CHARS.length]; h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0; }
  return code;
}
function gateOf(gate) {
  return Object.prototype.hasOwnProperty.call(GATES, gate) ? gate : '';
}

// Whether the slot at ring position i is fetchable under the gate: L and R are the bits of its left and right
// neighbours (one-input gates read L). prev is the bits before the last action (only BUFFER reads it).
// Grace (the game's graceOf): while a deck holds at most this many cards, every card is fetchable. AND gets two, the rest one.
var GRACE = { and: 2 };
function fetchableOf(gate, bits, prev, i, held) {
  if (held <= (GRACE[gate] || 1)) return true;
  var n = bits.length, L = bits[(i - 1 + n) % n], R = bits[(i + 1) % n];
  switch (gate) {
    case 'not': return L === 0;
    case 'and': return L === 1 && R === 1;
    case 'or': return L === 1 || R === 1;
    case 'nor': return L === 0 && R === 0;
    case 'xor': return L !== R;
    case 'xnor': return L === R;
    case 'nand': return !(L === 1 && R === 1);
    case 'buffer': return prev[(i - 1 + n) % n] === 1;
  }
  return false;
}

function binaryDeck(o) {
  var items = [];
  o.slots.forEach(function (s) { if (!s.empty) items.push(s.item); });
  return { modus: 'binary', gate: o.gate, palette: o.palette || null, capacity: o.capacity || o.slots.length,
    cols: o.cols || 0, items: items, potions: o.potions, slots: o.slots, hand: o.hand, live: !!o.live, character: o.character || '' };
}

// A page's own binary deck (doom config with a gate): the items fill the first slots in ring order; the bits are
// the config's when it gives them, else the occupancy (1 on every slot that holds an item, 0 on the rest); items past
// the deck size go to the hand.
function doomBinary(config) {
  var gate = gateOf(config.gate);
  var bits = Array.isArray(config.bits) && config.bits.length ? config.bits : null;
  var n = bits ? bits.length : (config.maxSlots || 9);
  var given = (config.items || []).map(function (it) {
    return { name: String(it.name || ''), code: it.code ? String(it.code).slice(0, 8) : captchaCode(it.name) };
  });
  var b = [], i;
  for (i = 0; i < n; i++) b.push(bits ? (bits[i] === 1 ? 1 : 0) : (i < given.length ? 1 : 0));
  var slots = [];
  for (i = 0; i < n; i++) {
    if (i < given.length) slots.push({ empty: false, bit: b[i], fetchable: fetchableOf(gate, b, b, i, Math.min(given.length, n)), item: given[i] });
    else slots.push({ empty: true, bit: b[i], fetchable: false });
  }
  return binaryDeck({ gate: gate, palette: null, capacity: n, slots: slots, hand: given.slice(n), potions: [] });
}

function deck(config) {
  var live = window.__switchGameSylladex;
  if (live && live.modus === 'binary') {
    return binaryDeck({
      live: typeof window.__switchSylladexAction === 'function',
      character: live.character,
      gate: gateOf(live.gate),
      palette: live.palette,
      capacity: live.capacity,
      cols: live.cols,
      slots: (live.slots || []).map(function (s) {
        if (s.empty) return { empty: true, bit: s.bit === 1 ? 1 : 0, fetchable: false };
        return { empty: false, bit: s.bit === 1 ? 1 : 0, fetchable: !!s.fetchable,
          item: { name: s.name, code: s.code, juju: !!s.juju, use: !!s.use } };
      }),
      hand: (live.hand || []).map(function (c) { return { name: c.name, code: c.code, juju: c.juju, use: !!c.use }; }),
      potions: (live.potions || []).map(function (c) { return { name: c.name, code: c.code, count: c.count }; })
    });
  }
  if (live) {
    return {
      modus: live.modus || 'stack',
      capacity: live.capacity,
      items: live.items.map(function (c) { return { name: c.name, code: c.code, juju: c.juju }; }),
      potions: live.potions.map(function (c) { return { name: c.name, code: c.code, count: c.count }; })
    };
  }
  if (gateOf(config.gate)) return doomBinary(config);
  var items = (config.items || []).map(function (it) {
    return { name: String(it.name || ''), code: it.code ? String(it.code).slice(0, 8) : captchaCode(it.name) };
  });
  return { modus: config.modus || 'stack', capacity: config.maxSlots || 8, items: items, potions: [] };
}

// The gate's colours: the deck's palette from the game, else the gate's own. The deck behind the cards is the shade.
function binaryPalette(d) {
  var g = GATES[d.gate] || null, p = d.palette || {};
  var fallback = PALETTES.stack;
  var shade = p.shade || (g && g.shade) || fallback.shade;
  return {
    frame: p.frame || (g && g.frame) || fallback.frame,
    shade: shade,
    ink: p.ink || (g && g.ink) || fallback.ink,
    img: g ? d.gate : 'stack',
    deck: shade
  };
}

// The data order of the legacy modi: a stack newest first (its top), every other modus oldest first.
function listed(d) {
  return d.modus === 'stack' ? d.items.slice().reverse() : d.items.slice();
}
// The two cards for the sprite corner, [back, front]: the ones the modus can fetch first. A stack: its top two. A
// queuestack: the queue end (oldest) behind the stack end (newest). A queue: its oldest two. Others: the first two.
function cornerCards(d) {
  var it = d.items, n = it.length;
  if (!n) return [];
  if (n === 1) return [it[0]];
  if (d.modus === 'stack') return [it[n - 2], it[n - 1]];
  if (d.modus === 'queuestack') return [it[0], it[n - 1]];
  return [it[1], it[0]];
}

// A framed captchalogue card (the game's card art in the modus colours), as in the game kit's captchaCard.
function framedCard(item, pal, extra) {
  var node = el('div', 'syl-card is-framed' + (extra ? ' ' + extra : ''));
  var art = el('img', 'syl-card-img');
  art.src = CARD_ART + 'card-' + pal.img + '.png';
  art.alt = '';
  art.draggable = false;
  node.append(art);
  if (pal.band) node.append(el('span', 'syl-card-band'));
  var face = el('span', 'syl-card-face');
  if (item) {
    face.append(el('span', 'syl-card-init', initials(item.name)), el('span', 'syl-card-name', item.name));
    setTip(node, item);
  } else {
    node.classList.add('is-empty');
    node.setAttribute('data-tip', 'empty sylladex');
  }
  node.append(face, el('span', 'syl-card-x', 'x1'));
  return node;
}

// A white deck-bar card (the reference deck bar's bare cards): initials, the name, a count when more than one.
function bareCard(item, isPotion) {
  var node = el('div', 'syl-card is-bare' + (isPotion ? ' is-potion' : ''));
  node.append(el('span', 'syl-card-init', initials(item.name)), el('span', 'syl-card-name', item.name));
  if (item.juju) node.append(el('span', 'syl-card-tag', 'JUJU'));
  if (item.count > 1) node.append(el('span', 'syl-card-count', 'x' + item.count));
  setTip(node, item, item.name + (item.count > 1 ? ' x' + item.count : '') + (item.code ? '  (' + item.code + ')' : ''));
  return node;
}

// The item tooltip: a fixed box shown on hover or keyboard focus (the bar clips and scrolls, so a CSS one would be cut off).
// A card's data-tip holds its name, description and how it is used (one line each, the empty ones left out).
var tipBox = null;
function setTip(node, item, head) {
  var lines = [head || (item.name + (item.code ? '  (' + item.code + ')' : '')), item.desc, item.how ? 'How to use: ' + item.how : ''];
  node.setAttribute('data-tip', lines.filter(Boolean).join('\n'));
}
function showTip(node) {
  var text = node.getAttribute('data-tip');
  if (!text) return;
  if (!tipBox) {
    tipBox = document.createElement('div');
    tipBox.className = 'syl-tip';
    tipBox.setAttribute('role', 'tooltip');
    document.body.append(tipBox);
  }
  tipBox.textContent = text;
  tipBox.hidden = false;
  var r = node.getBoundingClientRect();
  var w = tipBox.offsetWidth, h = tipBox.offsetHeight;
  var left = Math.max(6, Math.min(window.innerWidth - w - 6, r.left + r.width / 2 - w / 2));
  var top = r.bottom + 6 + h <= window.innerHeight ? r.bottom + 6 : Math.max(6, r.top - h - 6);
  tipBox.style.left = Math.round(left) + 'px';
  tipBox.style.top = Math.round(top) + 'px';
}
function hideTip() { if (tipBox) tipBox.hidden = true; }
var tipOwner = function (t) { return t && t.closest ? t.closest('[data-tip]') : null; };
document.addEventListener('pointerover', function (e) { var n = tipOwner(e.target); if (n) showTip(n); });
document.addEventListener('pointerout', function (e) { var n = tipOwner(e.target); if (n && !n.contains(e.relatedTarget)) hideTip(); });
document.addEventListener('focusin', function (e) { var n = tipOwner(e.target); if (n) showTip(n); });
document.addEventListener('focusout', function (e) { if (tipOwner(e.target)) hideTip(); });
window.addEventListener('scroll', hideTip, true);

// Makes a node act as a button: a click, or Enter / Space from the keyboard (Space does not scroll the page).
function activate(node, fn) {
  node.addEventListener('click', fn);
  node.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); }
  });
}

// One slot of a binary deck: the gate's captchalogue card (the game's card art, framed), with its bit drawn big on
// the face: 1 a white face with a dark digit and the item in the gate colour; 0 a black face with a white digit and
// the item in grey. The number is the ring index from 0, as the game shows it. With a live view, it is a button.
function slotCard(s, i, gate, view) {
  var state = s.empty ? 'is-empty' : (s.fetchable ? 'is-lit' : 'is-locked');
  var node = el('div', 'syl-slot ' + (s.bit ? 'is-bit-1' : 'is-bit-0') + ' ' + state);
  var art = el('img', 'syl-card-img');
  art.src = CARD_ART + 'card-' + gate + '.png';
  art.alt = '';
  art.draggable = false;
  var face = el('span', 'syl-slot-face');
  face.append(el('span', 'syl-slot-no', '[' + i + ']'), el('span', 'syl-slot-bit', s.bit ? '1' : '0'),
    el('span', 'syl-slot-name', s.empty ? '' : s.item.name));
  node.append(art, face);
  var status = s.empty ? 'empty' : (s.item.name + (s.item.code ? ' (' + s.item.code + ')' : '') + (s.fetchable ? ', fetchable' : ', locked'));
  node.setAttribute('data-tip', 'slot [' + i + ']: bit ' + s.bit + ', ' + status + (s.empty ? '' : (s.item.desc ? '\n' + s.item.desc : '') + (s.item.how ? '\nHow to use: ' + s.item.how : '')));
  if (view) {
    node.classList.add('is-clickable');
    node.setAttribute('role', 'button');
    node.tabIndex = 0;
    node.dataset.key = 'slot:' + i;
    if (view.captch !== null) node.classList.add('is-target');
    if (view.sel && view.sel.slot === i) node.classList.add('is-selected');
    if (view.shake === i) node.classList.add('is-shake');
    activate(node, function () { view.slot(i, node); });
  }
  return node;
}

// A card in a binary deck's hand: no bit, the item in grey. With a live view, it is a button.
function handCard(item, view, k) {
  var node = el('div', 'syl-hand-card');
  node.append(el('span', 'syl-hand-init', initials(item.name)), el('span', 'syl-hand-name', item.name));
  setTip(node, item);
  if (view) {
    node.classList.add('is-clickable');
    node.setAttribute('role', 'button');
    node.tabIndex = 0;
    node.dataset.key = 'hand:' + k;
    if (view.sel && view.sel.hand === k) node.classList.add('is-selected');
    activate(node, function () { view.hand(k, node); });
  }
  return node;
}

function actButton(label, fn) {
  var b = el('button', 'syl-btn', label);
  b.type = 'button';
  b.addEventListener('click', fn);
  return b;
}

// The live bar's action column: the status line (the game's answer, else a hint), the selection's title, and the
// buttons for it. In captchalogue mode only CANCEL.
function actColumn(d, view) {
  var col = el('div', 'syl-act');
  var hint = '';
  if (!UI.message) {
    if (UI.captch !== null) hint = 'Pick a slot for the ' + ((d.hand[UI.captch] || {}).name || 'card') + '.';
    else if (!UI.sel) hint = 'Click a card.';
  }
  col.append(el('div', 'syl-act-status', UI.message || hint));
  var heading = '';
  var buttons = el('div', 'syl-act-buttons');
  if (UI.captch !== null) {
    buttons.append(actButton('CANCEL', view.cancel));
  } else if (UI.sel && UI.sel.slot !== undefined) {
    var i = UI.sel.slot, s = d.slots[i];
    if (s && s.empty) heading = '[' + i + '] empty';
    else if (s) {
      heading = '[' + i + '] ' + s.item.name + (s.fetchable ? ' (fetchable)' : ' (locked)');
      buttons.append(actButton('FETCH', function () { view.act('fetch', { slot: i }); }));
      if (s.item.use) buttons.append(actButton('USE', function () { view.act('use', { slot: i }); }));
      buttons.append(actButton('DROP', function () { view.act('drop', { slot: i }); }));
    }
  } else if (UI.sel) {
    var k = UI.sel.hand, c = d.hand[k];
    if (c) {
      heading = 'in hand: ' + c.name;
      buttons.append(actButton('CAPTCHALOGUE', function () { view.start(k); }));
      if (c.use) buttons.append(actButton('USE', function () { view.act('use', { hand: k }); }));
      buttons.append(actButton('DROP', function () { view.act('drop', { hand: k }); }));
    }
  }
  col.append(el('div', 'syl-act-title', heading), buttons);
  return col;
}

// The binary deck's body: the slots (the deck's columns, or 3 a row, 4 for a 12-slot deck, when there are none), the
// hand. Live (a view), the slots and hand are buttons and the action column sits on the right.
function binaryBody(d, view) {
  var wrap = el('div', 'syl-binary' + (view ? ' is-live' : ''));
  var col = view ? el('div', 'syl-binary-deck') : wrap;
  var grid = el('div', 'syl-slots');
  setVars(grid, { '--syl-cols': String(d.cols > 0 ? d.cols : (d.slots.length === 12 ? 4 : 3)) });
  d.slots.forEach(function (s, i) { grid.append(slotCard(s, i, d.gate, view)); });
  col.append(grid);
  col.append(el('div', 'syl-hand-label', 'hand'));
  var hand = el('div', 'syl-hand');
  if (!d.hand.length) hand.append(el('div', 'syl-deck-empty', 'empty'));
  d.hand.forEach(function (item, k) { hand.append(handCard(item, view, k)); });
  col.append(hand);
  if (view) wrap.append(col, actColumn(d, view));
  return wrap;
}

// Sends a sylladex action to the game (the page's bridge; a no-op where there is none).
function sendAction(action, args) {
  var fn = window.__switchSylladexAction;
  if (typeof fn === 'function') fn(action, args);
}
// Takes the game's answer to the last action (once) into UI: the message, the selection, the captchalogue mode, a shake.
function applyResult() {
  var r = window.__switchSylladexResult;
  if (!r) return;
  delete window.__switchSylladexResult;
  UI.message = r.message;
  var slot = typeof r.slot === 'number' ? r.slot : undefined;
  if (r.ok && r.action === 'captchalogue') {
    UI.captch = null;
    UI.sel = slot !== undefined ? { slot: slot } : null;
  } else if (r.ok && (r.action === 'fetch' || r.action === 'use' || r.action === 'drop')) {
    UI.sel = null;
  } else if (!r.ok && slot !== undefined && r.action !== 'captchalogue') {
    UI.shake = slot;
  }
}
// Remembers which control had keyboard focus, so the re-render puts the focus back on it.
function remember(node, key) {
  if (document.activeElement === node) UI.focus = key;
}

export function renderSylladex(container, config) {
  var d = deck(config || {});
  var binary = d.modus === 'binary';
  var pal = binary ? binaryPalette(d) : (PALETTES[MODUS_PALETTE[d.modus]] || PALETTES.stack);
  var wasOpen = container.dataset.sylladexOpen === '1' || container.dataset.sylladexPinned === '1';
  lastContainer = container;
  function again() { renderSylladex(container, config); }

  // The live deck: a new character starts the view fresh; the game's answer is taken; a selection that no longer
  // exists is dropped. The shake lasts this one render.
  if (d.live && d.character !== UI.character) UI = freshUI(d.character);
  applyResult();
  if (d.live) {
    if (UI.sel && (UI.sel.slot !== undefined ? UI.sel.slot >= d.slots.length : UI.sel.hand >= d.hand.length)) UI.sel = null;
    if (UI.captch !== null && UI.captch >= d.hand.length) UI.captch = null;
  }
  var shake = UI.shake;
  UI.shake = -1;

  var view = null;
  if (d.live) {
    view = {
      sel: UI.sel,
      captch: UI.captch,
      shake: shake,
      slot: function (i, node) {
        remember(node, 'slot:' + i);
        if (UI.captch !== null) { sendAction('captchalogue', { hand: UI.captch, slot: i }); return; }
        UI.sel = (UI.sel && UI.sel.slot === i) ? null : { slot: i };
        UI.message = '';
        again();
      },
      hand: function (k, node) {
        remember(node, 'hand:' + k);
        UI.sel = (UI.sel && UI.sel.hand === k) ? null : { hand: k };
        UI.captch = null;
        UI.message = '';
        again();
      },
      act: function (action, args) {
        UI.message = 'Waiting for the game...';
        sendAction(action, args);
        again();
      },
      start: function (k) { UI.captch = k; UI.message = ''; again(); },
      cancel: function () { UI.captch = null; again(); }
    };
  }

  // A redraw of a bar that is already open does not slide it up again (no flicker on every click).
  var root = el('div', 'syl-sprite' + (wasOpen ? ' is-steady' : ''));
  setVars(root, { '--syl-frame': pal.frame, '--syl-shade': pal.shade, '--syl-ink': pal.ink,
    '--syl-band': pal.band, '--syl-deck': pal.deck || pal.frame });

  // The corner: a binary deck with a gate shows its three modus cards (array at the back, binary, the gate on top);
  // other decks, the two fetchable cards, the second behind and up-left of the first.
  var mini = el('button', 'syl-mini');
  mini.type = 'button';
  if (binary && gateOf(d.gate)) {
    var gateName = d.gate.charAt(0).toUpperCase() + d.gate.slice(1);
    // Isabela carries her cookbook (the recipe modus) in place of the array.
    var first = d.character === 'isabela' ? 'recipe' : 'array';
    mini.setAttribute('aria-label', 'Sylladex (' + first + ' + binary + ' + d.gate + ' modus): ' + d.items.length + ' of ' + d.capacity + ' cards. Hover or press to open.');
    mini.title = [
      first === 'recipe' ? 'recipe: your cookbook; neighbours combine into recipes.' : 'array: a grid in reading order; the last slot wraps to the first.',
      "binary: a slot's bit is 1 when it holds a card, 0 when empty.",
      GATES[d.gate].label + ': ' + GATES[d.gate].rule + '.'
    ].join('\n');
    [[first === 'recipe' ? 'RecipeModus' : 'ArrayModus', 'is-m0'], ['BinaryModus', 'is-m1'], [gateName + 'Modus', 'is-m2']].forEach(function (m) {
      var img = el('img', 'syl-mini-modus ' + m[1]);
      img.src = MODUS_ART + m[0] + '.png';
      img.alt = '';
      img.draggable = false;
      mini.append(img);
    });
  } else {
    mini.setAttribute('aria-label', 'Sylladex: ' + d.items.length + ' of ' + d.capacity + ' cards. Hover or press to open.');
    var pair = cornerCards(d);
    if (!pair.length) mini.append(framedCard(null, pal, 'is-front'));
    pair.forEach(function (item, i) {
      mini.append(framedCard(item, pal, pair.length > 1 && i === 0 ? 'is-back' : 'is-front'));
    });
  }

  // The bar: the strip, then the deck, then the potions.
  var bar = el('div', 'syl-bar');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Sylladex');
  var strip = el('div', 'syl-strip');
  strip.append(
    el('span', 'syl-strip-title', 'sylladex :: captchalogue deck'),
    el('span', 'syl-strip-count', d.items.length + '/' + d.capacity + (d.potions.length ? '  +' + d.potions.length + ' potion' + (d.potions.length > 1 ? 's' : '') : ''))
  );
  var cards = el('div', 'syl-deck');
  if (binary) {
    cards.append(binaryBody(d, view));
  } else {
    var items = listed(d);
    if (!items.length && !d.potions.length) cards.append(el('div', 'syl-deck-empty', 'the sylladex is empty.'));
    items.forEach(function (item) { cards.append(bareCard(item, false)); });
  }
  if (d.potions.length) {
    cards.append(el('div', 'syl-deck-gap', 'potions'));
    d.potions.forEach(function (p) { cards.append(bareCard(p, true)); });
  }
  bar.append(strip, cards);
  root.append(mini, bar);
  container.replaceChildren(root);

  // Leaving folds the bar away after a short grace, so crossing the gap between the cards and the bar keeps it up.
  // The pointer's hover is kept on the container, so a re-render inside the bar does not lose it.
  var closeTimer = 0;
  function setOpen(open) {
    clearTimeout(closeTimer);
    root.classList.toggle('is-open', open);
    container.dataset.sylladexOpen = open ? '1' : '';
  }
  setOpen(wasOpen);
  root.addEventListener('mouseenter', function () { container.dataset.sylladexHover = '1'; setOpen(true); });
  root.addEventListener('mouseleave', function () {
    container.dataset.sylladexHover = '';
    clearTimeout(closeTimer);
    if (container.dataset.sylladexPinned === '1') return;
    closeTimer = setTimeout(function () { if (container.dataset.sylladexPinned !== '1') setOpen(false); }, 250);
  });
  // Any click inside the sprite (the bar included) pins it open.
  root.addEventListener('click', function () { container.dataset.sylladexPinned = '1'; setOpen(true); });
  root.addEventListener('focusin', function () { setOpen(true); });
  // Clicking inside the bar on a plain spot moves the focus to the page; that is not leaving the bar.
  root.addEventListener('focusout', function (e) {
    if (!root.contains(e.relatedTarget) && container.dataset.sylladexHover !== '1' && container.dataset.sylladexPinned !== '1') setOpen(false);
  });
  // The corner: a click on a pinned bar closes it; otherwise the click pins it open (the root's click handler).
  mini.addEventListener('click', function (e) {
    if (container.dataset.sylladexPinned === '1') { e.stopPropagation(); unpin(container); }
  });

  if (UI.focus) {
    var target = root.querySelector('[data-key="' + UI.focus + '"]');
    if (target) target.focus();
    UI.focus = '';
  }
}
