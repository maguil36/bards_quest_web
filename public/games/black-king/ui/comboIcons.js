// comboIcons.js: a combo's inputs drawn as button icons. Tokens come from data/combos.js: L, H, (L), (H), ~ (wait for the
// beat), vH (back + heavy), ^^ (heavy still held, or ^J jump: up with it), >> (out of a sprint), >L and >H
// (with the stick pushed), ^ (in the air), 0 (in zero gravity), B (block a blow). Mouse icons on keyboard and mouse, X / Y and a stick on a controller.
import { el } from './strifeCard.js';

// A mouse with the pressed button in gold: side 'L' (left) or 'R' (right).
const MOUSE = (side) => {
  const x = side === 'L' ? 1.8 : 8.4;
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
  '^J': () => word('HOLD SPACE: GO UP WITH IT', 'Hold jump as the launcher lands: she goes up with the one she launched'),
  '^^': () => word('HOLD: GO UP WITH IT', 'Keep right click held: she goes up with the one she launched'),
  '>>': () => word('SPRINT', 'Out of a sprint'),
  '>L': () => both(keyNode({ name: 'key', text: 'W', title: 'W, or any direction' }), keyNode({ name: 'mouse-l', svg: MOUSE('L'), title: 'A direction + left click' })),
  '>H': () => both(keyNode({ name: 'key', text: 'W', title: 'W, or any direction' }), keyNode({ name: 'mouse-r', svg: MOUSE('R'), title: 'A direction + right click' })),
  L: () => keyNode({ name: 'mouse-l', svg: MOUSE('L'), title: 'Left click' }),
  H: () => keyNode({ name: 'mouse-r', svg: MOUSE('R'), title: 'Right click' }),
  '(L)': () => holdNode(keyNode({ name: 'mouse-l', svg: MOUSE('L'), title: 'Hold left click, then release' })),
  '(H)': () => holdNode(keyNode({ name: 'mouse-r', svg: MOUSE('R'), title: 'Hold right click, then release' })),
  '~': () => keyNode({ name: 'wait', svg: METRONOME, title: 'Wait for the beat: the weapon glints' }),
  vH: () => { const w = el('span', 'bk-combo-pair'); w.append(keyNode({ name: 'key', text: 'S', title: 'S' }), keyNode({ name: 'mouse-r', svg: MOUSE('R'), title: 'S + right click' })); return w; },
  '^': () => keyNode({ name: 'air', text: 'IN THE AIR', title: 'In the air' }),
  B: () => keyNode({ name: 'air', text: 'SHIFT: BLOCK A BLOW', title: 'Hold Shift and block a blow' }),
  0: () => keyNode({ name: 'air', text: 'ZERO GRAVITY', title: 'In zero gravity: double-tap jump and hold' })
};
const PAD_KEYS = {
  '^J': () => word('HOLD A: GO UP WITH IT', 'Hold jump as the launcher lands: she goes up with the one she launched'),
  '^^': () => word('HOLD Y: GO UP WITH IT', 'Keep Y held: she goes up with the one she launched'),
  '>>': () => word('SPRINT', 'Out of a sprint'),
  '>L': () => both(keyNode({ name: 'stick', svg: STICK_UP, title: 'Stick in any direction' }), keyNode({ name: 'pad-x', text: 'X', title: 'Stick + X' })),
  '>H': () => both(keyNode({ name: 'stick', svg: STICK_UP, title: 'Stick in any direction' }), keyNode({ name: 'pad-y', text: 'Y', title: 'Stick + Y' })),
  L: () => keyNode({ name: 'pad-x', text: 'X', title: 'X' }),
  H: () => keyNode({ name: 'pad-y', text: 'Y', title: 'Y' }),
  '(L)': () => holdNode(keyNode({ name: 'pad-x', text: 'X', title: 'Hold X, then release' })),
  '(H)': () => holdNode(keyNode({ name: 'pad-y', text: 'Y', title: 'Hold Y, then release' })),
  '~': () => keyNode({ name: 'wait', svg: METRONOME, title: 'Wait for the beat: the weapon glints' }),
  vH: () => { const w = el('span', 'bk-combo-pair'); w.append(keyNode({ name: 'stick', svg: STICK_DOWN, title: 'Stick down' }), keyNode({ name: 'pad-y', text: 'Y', title: 'Stick down + Y' })); return w; },
  '^': () => keyNode({ name: 'air', text: 'IN THE AIR', title: 'In the air' }),
  B: () => keyNode({ name: 'air', text: 'RB: BLOCK A BLOW', title: 'Hold RB and block a blow' }),
  0: () => keyNode({ name: 'air', text: 'ZERO GRAVITY', title: 'In zero gravity: double-tap jump and hold' })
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
