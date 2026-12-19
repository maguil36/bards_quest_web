// binaryPage.js: the sylladex page of every character (the binary + logic gate fetch modus). Built on the kit (pageFrame,
// captchaCard, pixelButton, modusBadge); the parts are in binaryParts.js. It reads gs.sylladexView, gs.sylladexPreview and
// acts only through gs.sylladexAction. The UI state of each character (selection, captchalogue mode, the open back, the
// shake) is kept here, so it survives the re-renders. Looks: css/switch-sylladex-binary.css.
// Design: docs/game-switch-map-sylladex.md.
import { pageFrame, placeholderCard, modusBadge, pixelButton } from './kit.js';
import { ringLeft, ringRight } from '../binary.js';
import { el, itemCard, emptyCard, gateLine, makeWireLayer, drawWires, modusBack, recipeBack, cookbookBack } from './binaryParts.js';

// Per character: sel ({ slot } | { hand } | null), captch (hand index in captchalogue mode, or null), flip (null | 'modus'
// | 'recipe' | 'cookbook'), shake (the next render shakes the selected card), message (the last action's reply).
const UI = {};

function stateOf(charId) {
  if (!UI[charId]) UI[charId] = { sel: null, captch: null, flip: null, shake: false, message: '' };
  return UI[charId];
}

// Marks the slots whose fetchability a previewed action would change: an up arrow (unlock) or a down arrow (lock).
function markPreview(cells, preview) {
  cells.forEach((c) => c?.classList.remove('is-will-unlock', 'is-will-lock'));
  if (!preview?.ok) return;
  for (const i of preview.unlock) cells[i]?.classList.add('is-will-unlock');
  for (const i of preview.lock) cells[i]?.classList.add('is-will-lock');
}

// The page for a character: the frame, the scene (selected card, detail, modus badge), the status and log lines, the deck
// (the slot grid with its wires, the two hands) and the open back, if any.
export function binaryPageEl(ui, gs, char, { rerender } = {}) {
  const charId = char.id;
  const view = gs.sylladexView(charId);
  const host = el('div', 'items-page items-sylladex syl-bin-host');
  if (!view) {
    host.append(el('div', 'syl-bin-note', 'No sylladex.'));
    return host;
  }
  const gate = view.gate;
  const st = stateOf(charId);
  const refresh = () => rerender?.();
  if (st.sel && st.sel.slot !== undefined && st.sel.slot >= view.capacity) st.sel = null;
  if (st.sel && st.sel.hand !== undefined && st.sel.hand >= view.hand.length) st.sel = null;
  if (st.captch !== null && st.captch >= view.hand.length) st.captch = null;

  const frame = pageFrame({
    palette: gate, modusTitle: `binary + ${gate}`, count: view.count, capacity: view.capacity, compact: true
  });
  frame.root.classList.add('syl-bin-page');
  host.append(frame.root);
  const scene = frame.selectedSlot.parentNode;
  scene.classList.add('syl-bin-scene');

  // ---- the selected card and its detail ----
  const sel = st.sel;
  const selSlot = sel && sel.slot !== undefined ? view.slots[sel.slot] : null;
  const selHand = sel && sel.hand !== undefined ? view.hand[sel.hand] : null;
  let selCard = null;
  if (selSlot) {
    selCard = selSlot.empty
      ? emptyCard('md', selSlot.bit)
      : itemCard({
        charId, token: selSlot.item, info: selSlot, gate, size: 'md', bit: selSlot.bit,
        state: selSlot.fetchable ? 'fetchable' : 'locked', selected: true
      });
    frame.selectedSlot.append(selCard);
  } else if (selHand) {
    selCard = itemCard({ charId, token: selHand.item, info: selHand, gate, size: 'md', selected: true });
    frame.selectedSlot.append(selCard);
  } else {
    frame.selectedSlot.append(placeholderCard(gate));
  }
  if (st.shake && selCard) selCard.classList.add('is-shake');
  st.shake = false;

  const detail = frame.detailSlot;
  detail.classList.add('syl-bin-detail');
  if (selSlot) {
    const title = selSlot.empty ? `[${selSlot.index}] empty` : `[${selSlot.index}] ${selSlot.name}`;
    detail.append(el('div', 'syl-bin-detail-title', title));
    if (!selSlot.empty && selSlot.description) detail.append(el('div', 'syl-bin-detail-text', selSlot.description));
    detail.append(el('div', 'syl-bin-gateline', gateLine(gate, selSlot)));
  } else if (selHand) {
    detail.append(el('div', 'syl-bin-detail-title', `in hand: ${selHand.name}`));
    if (selHand.description) detail.append(el('div', 'syl-bin-detail-text', selHand.description));
  } else {
    detail.append(el('div', 'syl-bin-detail-text', 'Select a card in the sylladex or a hand.'));
  }

  // ---- actions (the engine decides; a refusal gives the reason in the status line) ----
  const act = (action, args) => {
    const slotBefore = args.slot !== undefined ? view.slots[args.slot] : null;
    const res = gs.sylladexAction(charId, action, args);
    st.message = res.message || '';
    if (res.ok && action === 'captchalogue') {
      st.captch = null;
      st.sel = { slot: args.slot };
    } else if (res.ok && (action === 'use' || action === 'drop') && args.hand !== undefined) {
      st.sel = null;
    }
    if (!res.ok && slotBefore && !slotBefore.empty && !slotBefore.fetchable && action !== 'captchalogue') st.shake = true;
    refresh();
  };
  const fetchButtons = (slot) => {
    const row = el('div', 'syl-bin-actions');
    const fetchBtn = pixelButton('FETCH', {
      palette: gate, disabled: slot.empty, onClick: () => act('fetch', { slot: slot.index })
    });
    fetchBtn.addEventListener('mouseenter', () => markPreview(cells, gs.sylladexPreview(charId, 'fetch', { slot: slot.index })));
    fetchBtn.addEventListener('mouseleave', () => markPreview(cells, null));
    fetchBtn.addEventListener('focus', () => markPreview(cells, gs.sylladexPreview(charId, 'fetch', { slot: slot.index })));
    fetchBtn.addEventListener('blur', () => markPreview(cells, null));
    row.append(fetchBtn);
    if (slot.use) row.append(pixelButton('USE', { palette: gate, disabled: slot.empty, onClick: () => act('use', { slot: slot.index }) }));
    row.append(pixelButton('DROP', { palette: gate, disabled: slot.empty, onClick: () => act('drop', { slot: slot.index }) }));
    if (charId === 'isabela') {
      row.append(pixelButton('RECIPE', {
        palette: gate, onClick: () => { st.flip = 'recipe'; refresh(); }
      }));
    }
    return row;
  };

  const perRow = view.capacity % 4 === 0 ? 4 : 3;
  const grid = el('div', 'syl-bin-grid');
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', 'sylladex slots in ring order');
  const cells = [];
  const wires = makeWireLayer();
  grid.append(wires);
  const cellOf = (slot) => {
    const cell = el('div', 'syl-bin-cell');
    cell.dataset.slot = String(slot.index);
    cell.setAttribute('role', 'button');
    cell.tabIndex = 0;
    cell.append(el('span', 'syl-bin-idx', `[${slot.index}]`));
    if (slot.empty) cell.append(emptyCard('sm', slot.bit));
    else {
      const state = slot.fetchable ? 'fetchable' : 'locked';
      cell.append(itemCard({ charId, token: slot.item, info: slot, gate, size: 'sm', bit: slot.bit, state }));
    }
    cell.append(el('span', 'syl-bin-mark', ''));
    const select = () => {
      if (st.captch !== null) {
        act('captchalogue', { hand: st.captch, slot: slot.index });
        return;
      }
      st.sel = { slot: slot.index };
      st.message = '';
      refresh();
    };
    cell.addEventListener('click', select);
    cell.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        select();
      }
    });
    cell.addEventListener('mouseenter', () => {
      if (st.captch !== null) markPreview(cells, gs.sylladexPreview(charId, 'captchalogue', { hand: st.captch, slot: slot.index }));
    });
    cell.addEventListener('mouseleave', () => markPreview(cells, null));
    if (sel && sel.slot === slot.index) cell.classList.add('is-selected');
    if (st.captch !== null) cell.classList.add('is-target');
    return cell;
  };
  for (const slot of view.slots) {
    const cell = cellOf(slot);
    cells.push(cell);
    grid.append(cell);
  }
  grid.style.setProperty('--bin-cols', String(perRow));

  // The detail's buttons (a slot selection only).
  if (selSlot) detail.append(fetchButtons(selSlot));

  // ---- the hands (two places, beside the grid) ----
  const hands = el('div', 'syl-bin-hands');
  for (let k = 0; k < 2; k++) {
    const box = el('div', 'syl-bin-hand');
    const card = view.hand[k];
    if (st.captch === k) box.classList.add('is-captch');
    if (!card) {
      box.append(el('div', 'syl-bin-hand-empty', 'empty hand'));
    } else {
      const shown = itemCard({ charId, token: card.item, info: card, gate, size: 'sm', selected: !!(selHand && selHand.index === k) });
      shown.tabIndex = 0;
      shown.addEventListener('click', () => { st.sel = { hand: k }; st.message = ''; refresh(); });
      box.append(shown);
      box.append(el('div', 'syl-bin-hand-name', card.name));
      if (card.use) box.append(pixelButton('USE', { palette: gate, onClick: () => act('use', { hand: k }) }));
      box.append(pixelButton('DROP', { palette: gate, onClick: () => act('drop', { hand: k }) }));
      box.append(pixelButton(st.captch === k ? 'CANCEL' : 'CAPTCHALOGUE', {
        palette: gate,
        onClick: () => {
          st.captch = st.captch === k ? null : k;
          st.message = st.captch === null ? '' : `Click a slot to put the ${card.name} back: an empty slot, or any slot when the deck is full (a swap).`;
          refresh();
        }
      }));
    }
    hands.append(box);
  }

  const body = el('div', 'syl-bin-body');
  const gridWrap = el('div', 'syl-bin-gridwrap');
  gridWrap.append(grid);
  body.append(gridWrap, hands);
  frame.deckArea.classList.add('syl-bin-deck');
  frame.deckArea.append(body);

  // The wires need the laid-out grid, so they are drawn once the page is in the document.
  const paint = () => {
    if (!grid.isConnected) return false;
    drawWires(wires, grid, cells);
    return true;
  };
  requestAnimationFrame(() => {
    if (!paint()) return;
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => { if (!paint()) ro.disconnect(); });
      ro.observe(grid);
    }
  });

  // ---- the modus card (the badge; a click flips it to the back) and Isabela's cookbook ----
  const badgeBtn = el('button', 'syl-bin-badge-btn');
  badgeBtn.type = 'button';
  badgeBtn.title = 'Modus card: pickup options and the truth table';
  badgeBtn.setAttribute('aria-label', `binary + ${gate} modus card`);
  badgeBtn.append(modusBadge(`binary-${gate}`));
  badgeBtn.addEventListener('click', () => { st.flip = st.flip === 'modus' ? null : 'modus'; refresh(); });
  frame.badgeSlot.append(badgeBtn);
  if (charId === 'isabela') {
    const strip = frame.root.querySelector('.syl-kit-deckstrip');
    strip.append(pixelButton('COOKBOOK', {
      palette: gate, onClick: () => { st.flip = st.flip === 'cookbook' ? null : 'cookbook'; refresh(); }
    }));
  }

  // ---- status and log ----
  frame.statusLine.textContent = st.message || (selSlot && !selSlot.empty && !selSlot.fetchable ? selSlot.reason : '');
  const log = el('div', 'syl-bin-log', view.lastLog || 'No action yet.');
  frame.statusLine.after(log);

  // ---- the open back (covers the scene) ----
  if (st.flip) {
    const flip = el('div', 'syl-bin-flip is-open');
    const close = () => { st.flip = null; refresh(); };
    if (st.flip === 'modus') {
      flip.append(modusBack({ gate, pickupTo: view.pickupTo, onPickup: (to) => { gs.sylladexAction(charId, 'setPickupTo', { to }); refresh(); }, onClose: close }));
    } else if (st.flip === 'recipe' && selSlot) {
      const n = view.capacity;
      flip.append(recipeBack({
        slot: selSlot, left: view.slots[ringLeft(selSlot.index, n)], right: view.slots[ringRight(selSlot.index, n)], gate, onClose: close
      }));
    } else if (st.flip === 'cookbook') {
      flip.append(cookbookBack({ gs, gate, onClose: close }));
    } else {
      flip.append(el('div', 'syl-bin-back-rule', 'Select a card first.'), pixelButton('CLOSE', { palette: gate, onClick: close }));
    }
    scene.append(flip);
  }
  return host;
}
