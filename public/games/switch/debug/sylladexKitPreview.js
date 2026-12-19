// sylladexKitPreview.js: renders every captchalogue card variant in every palette (the array and recipe cards and the eight
// binary gates), the eight binary modus badges, the pixel buttons, and a sample binary page (binaryPage.js) over a dummy
// deck. Open debug/sylladex-kit-preview.html to check the look.
import { PALETTES, captchaCard, pixelButton, modusBadge } from '../map/sylladex/ui/kit.js';
import { binaryPageEl } from '../map/sylladex/ui/binaryPage.js';
import { newDeck, seed, fetchSlot, captchalogueFromHand, takeFromHand, slotCheck } from '../map/sylladex/binary.js';
import { SYLLADEX_PALETTES } from '../map/sylladex/modi.js';

const root = document.getElementById('kitPreview');

const PALETTE_KEYS = ['array', 'recipe', 'not', 'and', 'or', 'nor', 'xor', 'xnor', 'nand', 'buffer'];
const GATES = ['not', 'and', 'or', 'nor', 'xor', 'xnor', 'nand', 'buffer'];
const SIZES = ['sm', 'md', 'lg'];
const VARIANTS = [
  ['plain', {}],
  ['selected', { selected: true }],
  ['dim', { dim: true }],
  ['locked', { locked: true }],
  ['facedown', { facedown: true, dot: '#9b2df2' }],
  ['punched', { punched: true }],
  ['band', { band: '#ff7a00' }],
  ['bare', { bare: true }]
];

function heading(text) {
  const h = document.createElement('h2');
  h.textContent = text;
  return h;
}

function row() {
  const r = document.createElement('div');
  r.className = 'syl-kit-preview-row';
  return r;
}

function labelled(node, text) {
  const cell = document.createElement('div');
  cell.className = 'syl-kit-preview-cell';
  const label = document.createElement('span');
  label.className = 'syl-kit-preview-label';
  label.textContent = text;
  cell.append(node, label);
  return cell;
}

// Card variants: every palette, every size, every variant.
root.append(heading('captchalogue cards: palette x size x variant'));
for (const palette of PALETTE_KEYS) {
  root.append(heading(`palette: ${palette}`));
  for (const size of SIZES) {
    const r = row();
    for (const [name, flags] of VARIANTS) {
      r.append(labelled(captchaCard({ initials: 'KN', name: 'knife', palette, size, ...flags }), `${size} ${name}`));
    }
    root.append(r);
  }
}

// Palette swatches (the raw colours: frame, shade, ink).
root.append(heading('palette values (frame, shade, ink)'));
const swatches = row();
for (const key of PALETTE_KEYS) {
  const pal = PALETTES[key];
  swatches.append(labelled(captchaCard({ initials: '', name: key, palette: key, size: 'sm' }), `${key} ${pal.frame} ${pal.shade}`));
}
root.append(swatches);

// The modus badges: array, binary and the eight gates (every character carries array + binary + its gate).
root.append(heading('modus badges'));
const badgeRow = row();
for (const key of ['array', 'binary', ...GATES]) badgeRow.append(labelled(modusBadge(key), key));
root.append(badgeRow);

// Pixel buttons: each gate, enabled and disabled.
root.append(heading('pixel buttons'));
const buttons = row();
const buttonStatus = document.createElement('span');
buttonStatus.className = 'syl-kit-preview-label';
buttonStatus.textContent = 'click a button';
for (const gate of ['not', 'and', 'or', 'buffer']) {
  buttons.append(pixelButton(`${gate} fetch`, {
    palette: gate,
    onClick: () => { buttonStatus.textContent = `clicked ${gate}`; }
  }));
}
buttons.append(pixelButton('disabled', { disabled: true }), buttonStatus);
root.append(buttons);

// A sample binary page (AND gate, 9 slots) over a dummy deck, driven by a small stand-in for the GameState: the page
// reads gs.sylladexView, gs.sylladexPreview, gs.sylladexAction and gs.pairedTokens / sylladexCount (Isabela's cookbook).
root.append(heading('binary page (AND, dummy deck of 9; the real page, a stand-in for the game state)'));
const names = ['Star Chart', 'Moon Rock', 'Telescope', 'Comet Candy', 'Spray Paint', 'Pencil', 'Notebook'];
function dummyGame(gate) {
  let deck = newDeck(9);
  names.slice(0, 7).forEach((name, i) => { deck.slots[i] = { item: name, bit: 0, uid: i + 1 }; });
  deck = seed(deck);
  deck.hand = [{ uid: 20, item: 'Duct Tape' }];
  const meta = { log: '', pickupTo: 'slot' };
  const info = (item) => ({ name: item, initials: item.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase(), description: 'A dummy card for the preview.', use: null, code: '' });
  return {
    sylladexView() {
      const slots = deck.slots.map((s, i) => {
        const c = slotCheck(gate, deck, i);
        return { index: i, empty: !s.item, item: s.item, bit: s.bit, fetchable: c.ok, inputs: c.inputs, output: c.output, reason: c.reason,
          ...(s.item ? info(s.item) : { name: '', initials: '', description: '', use: null }) };
      });
      const hand = deck.hand.map((h, k) => ({ index: k, item: h.item, ...info(h.item), name: h.item }));
      return { gate, gateLabel: gate.toUpperCase(), capacity: 9, count: slots.filter((s) => !s.empty).length, slots, hand, pickupTo: meta.pickupTo, lastLog: meta.log, colours: SYLLADEX_PALETTES[gate] };
    },
    sylladexPreview(_c, action, args) {
      const before = deck;
      const res = action === 'fetch' ? fetchSlot(gate, before, args.slot) : { ok: false };
      if (!res.ok) return { ok: false, unlock: [], lock: [] };
      const unlock = [];
      const lock = [];
      before.slots.forEach((_, i) => {
        const a = slotCheck(gate, before, i).ok;
        const b = slotCheck(gate, res.deck, i).ok;
        if (!a && b) unlock.push(i);
        if (a && !b) lock.push(i);
      });
      return { ok: true, unlock, lock };
    },
    sylladexAction(_c, action, args) {
      if (action === 'setPickupTo') { meta.pickupTo = args.to; return { ok: true, message: '' }; }
      let res;
      if (action === 'fetch') res = fetchSlot(gate, deck, args.slot);
      else if (action === 'drop' && args.hand !== undefined) { deck = takeFromHand(deck, args.hand).deck; return { ok: true, message: 'Dropped.' }; }
      else if (action === 'captchalogue') res = captchalogueFromHand(deck, args.hand, args.slot);
      else res = { ok: false, reason: 'Not in the preview.' };
      if (!res.ok) return { ok: false, message: res.reason };
      deck = res.deck;
      meta.log = `preview: ${action} ${args.slot ?? ''}`;
      return { ok: true, message: `Done: ${action}.` };
    },
    pairedTokens() { return []; },
    sylladexCount() { return 0; }
  };
}
const demo = dummyGame('and');
let sample = null;
const showSample = () => {
  const next = binaryPageEl(null, demo, { id: 'preview', name: 'Preview' }, { rerender: showSample });
  next.classList.add('syl-kit-preview-frame');
  if (sample) sample.replaceWith(next); else root.append(next);
  sample = next;
};
showSample();
