// comboIcons.js: a combo's inputs drawn as button icons. Tokens come from data/combos.js: L, H, (L), (H), ~ (wait for the
// beat), vH (back + heavy), ^^ (heavy still held, or ^J jump: up with it), >> (out of a sprint), >L and >H
// (with the stick pushed), ^ (in the air), 0 (in zero gravity), B (block a blow; while TUNING.avenge.hold is false, the parry chip). Mouse icons on keyboard and mouse, X / Y and a stick on a controller.
// The buttons come from input/bindings.js: a mouse button draws the mouse, any other key a key cap with its name.
import { el } from './strifeCard.js';
import { TUNING } from '../data/tuning.js';
import { keysOf, label, fill } from '../input/bindings.js';

// A mouse with the pressed button in gold: side 'L' (left), 'M' (middle) or 'R' (right).
const MOUSE = (side) => {
  const x = side === 'L' ? 1.8 : side === 'R' ? 8.4 : 5.1;
  return `<svg viewBox="0 0 16 22" aria-hidden="true">
    <rect x="1.5" y="1.5" width="13" height="19" rx="6.5" fill="#fff6e0" stroke="#120a1c" stroke-width="1.6"/>
    <rect x="${x}" y="1.8" width="5.8" height="7.4" fill="#f2c14e"/>
    <path d="M8 1.5v8M1.5 9.5h13" stroke="#120a1c" stroke-width="1.4"/></svg>`;
};
const METRONOME = `<svg viewBox="0 0 16 22" aria-hidden="true">
  <path d="M3 20 L8 3 L13 20 Z" fill="#fff6e0" stroke="#120a1c" stroke-width="1.4"/>
  <path d="M8 18 L11 7" stroke="#120a1c" stroke-width="1.6"/><rect x="2" y="19" width="12" height="2" fill="#120a1c"/></svg>`;
const STICK_DOWN = `<svg viewBox="0 0 16 16" aria-hidden="true">
  <circle cx="8" cy="8" r="6.5" fill="#fff6e0" stroke="#120a1c" stroke-width="1.5"/><circle cx="8" cy="10.5" r="2.6" fill="#120a1c"/></svg>`;

const STICK_UP = STICK_DOWN.replace('cy="10.5"', 'cy="5.5"');

// A drawn key: an SVG or a short label on a chip.
function keyNode(kind) {
  const node = el('span', `bk-key bk-key-${kind.name}`);
  if (kind.svg) node.innerHTML = kind.svg;
  else node.textContent = kind.text;
  node.title = kind.title;
  return node;
}

// A key cap with its name. A long name (Left click, Shift) gets a wider cap.
function keyCap(text, title) {
  const node = keyNode({ name: 'key', text, title });
  if (text.length > 2) { node.style.width = 'auto'; node.style.padding = '0 4px'; }
  return node;
}

// The icon for the button a keyboard control is bound to: a mouse with that button in gold, or a key cap with its name.
function pressIcon(id, title) {
  const side = { Mouse0: 'L', Mouse1: 'M', Mouse2: 'R' }[keysOf(id)[0]];
  if (side) return keyNode({ name: `mouse-${side.toLowerCase()}`, svg: MOUSE(side), title });
  return keyCap(label(id), title);
}

// The controller's chip for a control: X and Y keep their round chips and colours, other buttons a key cap.
function padChip(id, title) {
  const text = label(id, true);
  if (text === 'X') return keyNode({ name: 'pad-x', text, title });
  if (text === 'Y') return keyNode({ name: 'pad-y', text, title });
  return keyCap(text, title);
}

// The hold bar under a held input: "HOLD" and a bar that reads as a charge.
function holdNode(child) {
  const wrap = el('span', 'bk-hold');
  wrap.append(child, el('span', 'bk-hold-tag', 'HOLD'), el('span', 'bk-hold-bar'));
  return wrap;
}

// The keyboard and mouse icon for one token. The controller icon for the same token is in PAD.
const both = (a, b) => { const w = el('span', 'bk-combo-pair'); w.append(a, b); return w; };
const word = (text, title) => keyNode({ name: 'air', text, title });
const MOUSE_KEYS = {
  '^J': () => word(`HOLD ${label('jump').toUpperCase()}: GO UP WITH IT`, 'Hold jump as the launcher lands: she goes up with the one she launched'),
  '^^': () => word('HOLD: GO UP WITH IT', fill('Keep {heavy} held: she goes up with the one she launched')),
  '>>': () => word('SPRINT', 'Out of a sprint'),
  '>L': () => both(keyCap(label('forward'), fill('{forward}, or any direction')), pressIcon('light', fill('A direction + {light}'))),
  '>H': () => both(keyCap(label('forward'), fill('{forward}, or any direction')), pressIcon('heavy', fill('A direction + {heavy}'))),
  L: () => pressIcon('light', fill('{light}')),
  H: () => pressIcon('heavy', fill('{heavy}')),
  '(L)': () => holdNode(pressIcon('light', fill('Hold {light}, then release'))),
  '(H)': () => holdNode(pressIcon('heavy', fill('Hold {heavy}, then release'))),
  '~': () => keyNode({ name: 'wait', svg: METRONOME, title: 'Wait for the beat: the weapon glints' }),
  vH: () => { const w = el('span', 'bk-combo-pair'); w.append(keyCap(label('back'), label('back')), pressIcon('heavy', fill('{back} + {heavy}'))); return w; },
  '^': () => keyNode({ name: 'air', text: 'IN THE AIR', title: 'In the air' }),
  B: () => (TUNING.avenge.hold
    ? keyNode({ name: 'air', text: `${label('avenge').toUpperCase()}: BLOCK A BLOW`, title: fill('Hold {avenge} and block a blow') })
    : keyNode({ name: 'air', text: 'PARRY A ROOK', title: fill('Move toward it and {light} as it glints red') })),
  0: () => keyNode({ name: 'air', text: 'ZERO GRAVITY', title: fill('In zero gravity: double-tap {jump} and hold') })
};
const PAD_KEYS = {
  '^J': () => word(`HOLD ${label('jump', true).toUpperCase()}: GO UP WITH IT`, 'Hold jump as the launcher lands: she goes up with the one she launched'),
  '^^': () => word(`HOLD ${label('heavy', true).toUpperCase()}: GO UP WITH IT`, fill('Keep {heavy} held: she goes up with the one she launched', true)),
  '>>': () => word('SPRINT', 'Out of a sprint'),
  '>L': () => both(keyNode({ name: 'stick', svg: STICK_UP, title: 'Stick in any direction' }), padChip('light', fill('Stick + {light}', true))),
  '>H': () => both(keyNode({ name: 'stick', svg: STICK_UP, title: 'Stick in any direction' }), padChip('heavy', fill('Stick + {heavy}', true))),
  L: () => padChip('light', fill('{light}', true)),
  H: () => padChip('heavy', fill('{heavy}', true)),
  '(L)': () => holdNode(padChip('light', fill('Hold {light}, then release', true))),
  '(H)': () => holdNode(padChip('heavy', fill('Hold {heavy}, then release', true))),
  '~': () => keyNode({ name: 'wait', svg: METRONOME, title: 'Wait for the beat: the weapon glints' }),
  vH: () => { const w = el('span', 'bk-combo-pair'); w.append(keyNode({ name: 'stick', svg: STICK_DOWN, title: 'Stick down' }), padChip('heavy', fill('Stick down + {heavy}', true))); return w; },
  '^': () => keyNode({ name: 'air', text: 'IN THE AIR', title: 'In the air' }),
  B: () => (TUNING.avenge.hold
    ? keyNode({ name: 'air', text: `${label('avenge', true).toUpperCase()}: BLOCK A BLOW`, title: fill('Hold {avenge} and block a blow', true) })
    : keyNode({ name: 'air', text: 'PARRY A ROOK', title: fill('Left stick toward it and {light} as it glints red', true) })),
  0: () => keyNode({ name: 'air', text: 'ZERO GRAVITY', title: fill('In zero gravity: double-tap {jump} and hold', true) })
};

// The inputs of one combo as a row of icons. gamepad: draw the controller's buttons.
export function inputIcons(tokens, gamepad = false) {
  const row = el('span', 'bk-combo-keys');
  const table = gamepad ? PAD_KEYS : MOUSE_KEYS;
  for (const t of tokens) {
    const make = table[t];
    row.append(make ? make() : keyNode({ name: 'text', text: t, title: t }));
  }
  return row;
}
