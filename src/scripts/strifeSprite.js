// strifeSprite.js: the rage aspect's sprite, the POV character's strife portfolio (see src/sprites/rage.ts).
// Exports render(container, config, pov), called by leftSprite.js for a { type: 'strife' } config.
//
// Closed, it is only the PRIMARY weapon's strife card in the 72px sprite corner. Hovering (or focusing, or tapping)
// opens the strife portfolio over the page, without moving anything. The folio copies
// reference-images/strifeportfolio.jpg: the frame is StrifeportfolioFrame.webp (474 x 328), the character's
// strife cards are slid diagonally into the stage's pockets (the dotted stripes), so each card's lower-right corner is
// tucked in, and the stage's stepped corners cut off whatever reaches them. The strip under the title holds every
// weapon's art. The first card and the first strip slot are PRIMARY: dragging a weapon (a strip slot, or a card that
// holds one weapon) onto either makes it primary. Keyboard: Enter on a strip slot does the same.
//
// Where the portfolio comes from:
// - Pages that embed the Switch game: window.__switchGameStrife, kept live by gameBridge.js. A drop asks the
//   game to change the playing character's weapon (window.__switchStrifeSet); the game refuses during a strife.
// - Other pages: the config's cards, else characterStrife[pov]. A drop is remembered per character in localStorage.
// Looks come from classes in public/styles/02-base-layout.css (.strife-sprite and below). Positions computed here are
// set through the style object (CSSOM), never as style attributes.
import { characterStrife, kindIconPaths } from '../sprites/rage';

var PRIMARY_KEY = 'mspa:strife-primary:';
var DRAG_START_PX = 4;

// Frame geometry, in pixels of StrifeportfolioFrame.webp (measured from the reference image).
var FRAME_W = 474;
var STAGE = { x: 25, y: 22, w: 425, h: 237, leg: 72, step: 7 };
var POCKET = { x0: 154, every: 72 };          // stripe k: 7px squares at (x0 + every*k - 7j, stage.y + 7j)
var STRIP = { x: 61, y: 286, every: 24, size: 21, slots: 16 };
var CARD = { w: 296, h: 376, tuck: 485 };      // template size; the pocket hides the part where x + y > tuck

function el(tag, cls, text) {
  var node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
function img(src, cls) {
  var node = el('img', cls);
  node.src = src;
  node.alt = '';
  node.draggable = false;
  return node;
}
function px(node, left, top, width, height) {
  node.style.left = left + 'px';
  node.style.top = top + 'px';
  if (width !== undefined) node.style.width = width + 'px';
  if (height !== undefined) node.style.height = height + 'px';
}
function weaponArt(id) { return '/images/rage/weapons/' + id + '.webp'; }
function capital(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
function storedPrimary(who) { try { return localStorage.getItem(PRIMARY_KEY + who); } catch (e) { return null; } }
function storePrimary(who, id) { try { localStorage.setItem(PRIMARY_KEY + who, id); } catch (e) { /* private mode */ } }

// { who, cards, primary, canChoose, locked, live }
function portfolio(config, pov, characterStrife) {
  var live = window.__switchGameStrife;
  if (live && Array.isArray(live.cards) && live.cards.length) {
    return { who: live.character, cards: live.cards, primary: live.primary, canChoose: !!live.canChoose, locked: !!live.locked, live: true };
  }
  var who = String(config.pov || pov || 'redacted').toLowerCase();
  var cards = config.cards || characterStrife[who] || characterStrife.redacted || [];
  var ids = [];
  cards.forEach(function (c) { c.weapons.forEach(function (w) { ids.push(w.id); }); });
  var primary = storedPrimary(who);
  if (ids.indexOf(primary) < 0) primary = ids.indexOf(config.primary) >= 0 ? config.primary : ids[0];
  return { who: who, cards: cards, primary: primary, canChoose: ids.length > 1, locked: false, live: false };
}

// The primary weapon's card first, the primary weapon first within it; the rest keep the deck order.
function ordered(cards, primary) {
  var first = null, rest = [];
  cards.forEach(function (c) {
    if (!first && c.weapons.some(function (w) { return w.id === primary; })) first = c;
    else rest.push(c);
  });
  if (!first) return cards.slice();
  var weapons = first.weapons.filter(function (w) { return w.id === primary; })
    .concat(first.weapons.filter(function (w) { return w.id !== primary; }));
  return [{ kind: first.kind, weapons: weapons }].concat(rest);
}

// A strife card on the Strifecard template: kind silhouette in the window, up to three of its weapons in the side
// slots, the kind word just left of the printed "kind".
function cardEl(card, kindIconPaths, width) {
  var node = el('div', 'strife-card');
  node.style.width = width + 'px';
  var win = el('div', 'strife-card-window');
  win.append(img(kindIconPaths[card.kind] || kindIconPaths.fist));
  node.append(win);
  card.weapons.slice(0, 3).forEach(function (w, i) {
    var side = el('div', 'strife-card-side strife-card-side--' + (i + 1));
    side.append(img(weaponArt(w.id)));
    node.append(side);
  });
  node.append(el('div', 'strife-card-label' + (card.kind.length > 6 ? ' is-long' : ''), card.kind));
  node.title = card.kind + 'kind: ' + card.weapons.map(function (w) { return w.name; }).join(', ');
  return node;
}

// Where each card sits on the stage (frame pixels) and its size, for n cards. Cards alternate between an upper and
// a lower row from left to right, so they run diagonally like the reference. Then each card is nudged along the
// diagonal so its tuck line falls on a pocket stripe.
function cardLayout(n) {
  var s = n <= 4 ? 0.355 : 0.27;
  var w = Math.round(CARD.w * s), h = Math.round(CARD.h * s);
  var spots = [];
  if (n === 1) {
    spots.push({ x: STAGE.x + (STAGE.w - w) / 2 - 20, y: STAGE.y + (STAGE.h - h) / 2 });
  } else {
    var pad = n <= 4 ? 58 : 40, padRight = n <= 4 ? 70 : 40, padY = n <= 4 ? 33 : 22;
    var xa = STAGE.x + pad, xb = STAGE.x + STAGE.w - w - padRight;
    var y0 = STAGE.y + padY, y1 = STAGE.y + STAGE.h - h - padY - (n <= 4 ? 1 : 0);
    for (var i = 0; i < n; i++) spots.push({ x: xa + i * (xb - xa) / (n - 1), y: i % 2 ? y1 : y0 });
  }
  return spots.map(function (p) {
    var tuck = CARD.tuck * s;
    var k = Math.round((p.x + p.y + tuck - STAGE.y - POCKET.x0) / POCKET.every);
    var delta = POCKET.x0 + POCKET.every * k + STAGE.y - (p.x + p.y + tuck);
    var x = Math.round(p.x + delta / 2), y = Math.round(p.y + delta - Math.round(delta / 2));
    return { x: x, y: y, w: w, h: h, a: POCKET.x0 + POCKET.every * k };
  });
}

// The visible part of a card in its pocket: everything left of the stripe, a 7px staircase (card-local pixels).
function pocketClip(spot) {
  var pts = ['0px 0px'];
  var j0 = Math.floor((spot.y - STAGE.y) / STAGE.step), j1 = Math.floor((spot.y + spot.h - 1 - STAGE.y) / STAGE.step);
  for (var j = j0; j <= j1; j++) {
    var top = Math.max(STAGE.y + STAGE.step * j - spot.y, 0), bottom = Math.min(STAGE.y + STAGE.step * (j + 1) - spot.y, spot.h);
    var right = Math.max(0, Math.min(spot.a - STAGE.step * j - spot.x, spot.w));
    pts.push(right + 'px ' + top + 'px', right + 'px ' + bottom + 'px');
  }
  pts.push('0px ' + spot.h + 'px');
  return 'polygon(' + pts.join(', ') + ')';
}

// The stage's outline with its stepped corners (stage-local pixels): cards that reach a corner are cut off by it.
var stageClip = (function () {
  var W = STAGE.w, H = STAGE.h, L = STAGE.leg, S = STAGE.step, pts = [];
  var cut = function (r) { return Math.max(0, L - S * Math.floor(r / S)); };
  var blocks = Math.ceil(L / S);
  // top-right corner, going down
  for (var b = 0; b < blocks; b++) pts.push((W - cut(b * S)) + 'px ' + (b * S) + 'px', (W - cut(b * S)) + 'px ' + Math.min(L, b * S + S) + 'px');
  pts.push(W + 'px ' + L + 'px', W + 'px ' + (H - L) + 'px');
  // bottom-right, going down
  for (b = blocks - 1; b >= 0; b--) pts.push((W - cut(b * S)) + 'px ' + (H - Math.min(L, b * S + S)) + 'px', (W - cut(b * S)) + 'px ' + (H - b * S) + 'px');
  // bottom-left, going up
  for (b = 0; b < blocks; b++) pts.push(cut(b * S) + 'px ' + (H - b * S) + 'px', cut(b * S) + 'px ' + (H - Math.min(L, b * S + S)) + 'px');
  pts.push('0px ' + (H - L) + 'px', '0px ' + L + 'px');
  // top-left, going up
  for (b = blocks - 1; b >= 0; b--) pts.push(cut(b * S) + 'px ' + Math.min(L, b * S + S) + 'px', cut(b * S) + 'px ' + (b * S) + 'px');
  return 'polygon(' + pts.join(', ') + ')';
})();

function noticeText(p) {
  var notice = window.__switchStrifeNotice;
  if (notice && notice.until > Date.now()) return { text: notice.text, alert: true };
  if (p.locked) return { text: 'locked: a strife is on', alert: false };
  return null;
}

export function render(container, config, pov) {
  // A drag is going on: redraw when it ends.
  if (container.dataset.strifeDragging === '1') {
    container.dataset.strifePending = '1';
    return;
  }
  var p = portfolio(config, pov, characterStrife);
  var cards = ordered(p.cards, p.primary);
  if (!cards.length || !cards[0].weapons.length) { container.innerHTML = ''; return; }
  var primary = cards[0].weapons[0];
  var movable = p.canChoose && !p.locked;

  var root = el('div', 'strife-sprite' + (p.locked ? ' is-locked' : '') + (movable ? ' is-movable' : ''));
  if (container.dataset.strifeOpen === '1') root.classList.add('is-open');

  // Closed: only the primary strife card.
  var mini = el('button', 'strife-mini');
  mini.type = 'button';
  mini.setAttribute('aria-label', capital(p.who) + "'s strife portfolio: " + primary.name + ' (' + cards[0].kind + 'kind)');
  mini.append(cardEl(cards[0], kindIconPaths, Math.round(72 * CARD.w / CARD.h)));

  // Open: the folio.
  var folio = el('div', 'strife-folio');
  folio.setAttribute('role', 'group');
  folio.setAttribute('aria-label', capital(p.who) + "'s strife portfolio");
  folio.append(img('/images/rage/StrifeportfolioFrame.webp', 'strife-folio-frame'));

  var stage = el('div', 'strife-folio-stage');
  px(stage, STAGE.x, STAGE.y, STAGE.w, STAGE.h);
  stage.style.clipPath = stageClip;
  var spots = cardLayout(cards.length);
  cards.forEach(function (card, i) {
    var spot = spots[i];
    var node = cardEl(card, kindIconPaths, spot.w);
    node.classList.add('strife-folio-card');
    px(node, spot.x - STAGE.x, spot.y - STAGE.y);
    node.style.clipPath = pocketClip(spot);
    // A one-weapon card carries its weapon (Alexis's cards); a card with many is the whole specibus (Isabela's axes).
    if (card.weapons.length === 1) node.dataset.weapon = card.weapons[0].id;
    if (i === 0) node.dataset.strifeDrop = '1';
    stage.append(node);
  });

  var strip = el('div', 'strife-folio-strip');
  var slot = 0;
  cards.forEach(function (card) {
    card.weapons.forEach(function (w) {
      if (slot >= STRIP.slots) return;
      var chip = el('button', 'strife-folio-slot');
      chip.type = 'button';
      chip.title = w.name + ' (' + card.kind + 'kind)';
      chip.dataset.weapon = w.id;
      if (slot === 0) chip.dataset.strifeDrop = '1';
      px(chip, STRIP.x + STRIP.every * slot, STRIP.y, STRIP.size, STRIP.size);
      chip.append(img(weaponArt(w.id)));
      strip.append(chip);
      slot++;
    });
  });

  folio.append(stage, strip);
  var notice = noticeText(p);
  if (notice) folio.append(el('div', 'strife-folio-notice' + (notice.alert ? ' is-alert' : ''), notice.text));
  root.append(mini, folio);
  container.replaceChildren(root);

  var drops = Array.prototype.slice.call(folio.querySelectorAll('[data-strife-drop]'));

  // ---- open and close ----
  function fit() {
    var rect = container.getBoundingClientRect();
    var room = Math.max(160, document.documentElement.clientWidth - Math.max(rect.left, 0) - 8);
    var scale = Math.min(1, room / FRAME_W);
    // The mobile layout opens the folio downwards from its top (the frame is 328px high), so it must fit the height below.
    if (document.documentElement.dataset.layout === 'mobile') {
      scale = Math.min(scale, Math.max(0.5, (window.innerHeight - rect.top - 8) / 328));
    }
    folio.style.setProperty('--strife-scale', String(scale));
  }
  function setOpen(open) {
    if (open) fit();
    root.classList.toggle('is-open', open);
    container.dataset.strifeOpen = open ? '1' : '';
  }
  if (root.classList.contains('is-open')) fit();
  root.addEventListener('mouseenter', function () { setOpen(true); });
  root.addEventListener('mouseleave', function () { if (container.dataset.strifeDragging !== '1') setOpen(false); });
  root.addEventListener('focusin', function () { setOpen(true); });
  root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) setOpen(false); });
  mini.addEventListener('click', function () { setOpen(!root.classList.contains('is-open')); });

  // ---- choosing the primary weapon ----
  function redraw() {
    if (typeof window.updateLeftSprite === 'function') window.updateLeftSprite();
  }
  function flash(text) {
    window.__switchStrifeNotice = { text: text, until: Date.now() + 2500 };
    redraw();
  }
  function choose(id) {
    if (id === primary.id) return;
    if (p.live) {
      if (p.locked) return flash("can't switch weapons mid-strife!");
      if (typeof window.__switchStrifeSet === 'function') window.__switchStrifeSet(id);
      return;
    }
    storePrimary(p.who, id);
    redraw();
  }

  root.addEventListener('keydown', function (e) {
    var id = e.target && e.target.dataset && e.target.dataset.weapon;
    if (!id || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    if (movable) choose(id); else if (p.locked) flash("can't switch weapons mid-strife!");
  });

  // Pointer drag (mouse, pen and touch alike): a ghost of the weapon follows the pointer; drop it on PRIMARY
  // (the first card or the first strip slot).
  var drag = null;
  function overDrop(e) {
    return drops.some(function (d) {
      var r = d.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });
  }
  folio.addEventListener('pointerdown', function (e) {
    var source = e.target.closest('[data-weapon]');
    if (!source || e.button > 0) return;
    if (!movable) { if (p.locked) flash("can't switch weapons mid-strife!"); return; }
    drag = { id: source.dataset.weapon, x: e.clientX, y: e.clientY, ghost: null, pointer: e.pointerId };
    source.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  folio.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.pointer) return;
    if (!drag.ghost) {
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < DRAG_START_PX) return;
      drag.ghost = img(weaponArt(drag.id), 'strife-ghost');
      document.body.append(drag.ghost);
      container.dataset.strifeDragging = '1';
      root.classList.add('is-dragging');
    }
    drag.ghost.style.left = e.clientX + 'px';
    drag.ghost.style.top = e.clientY + 'px';
    root.classList.toggle('is-over', overDrop(e));
  });
  function endDrag(e, cancelled) {
    if (!drag || e.pointerId !== drag.pointer) return;
    var d = drag;
    drag = null;
    if (d.ghost) d.ghost.remove();
    root.classList.remove('is-dragging', 'is-over');
    var pending = container.dataset.strifePending === '1';
    container.dataset.strifeDragging = '';
    container.dataset.strifePending = '';
    if (!root.matches(':hover')) setOpen(false);
    if (d.ghost && !cancelled && overDrop(e)) choose(d.id);
    else if (pending) redraw();
  }
  folio.addEventListener('pointerup', function (e) { endDrag(e, false); });
  folio.addEventListener('pointercancel', function (e) { endDrag(e, true); });
}
