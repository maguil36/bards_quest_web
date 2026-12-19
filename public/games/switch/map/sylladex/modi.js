// modi.js: the tables of the sylladex fetch modi. Every character's deck is a binary ring of slots under one logic gate
// (map/sylladex/binary.js holds the rules). Pure data: no DOM, no GameState.
// Design: docs/game-switch-map-sylladex.md.

// Every character's modus is the binary deck. The gate says which slots can be fetched (see GATE_RULES in binary.js).
export const SYLLADEX_MODUS = {
  opal: 'binary', alexis: 'binary', tyson: 'binary', austine: 'binary', nicholas: 'binary',
  chloe: 'binary', victor: 'binary', isabela: 'binary'
};

export const SYLLADEX_GATE = {
  opal: 'not', isabela: 'and', tyson: 'or', chloe: 'nor', alexis: 'xor', austine: 'xnor', nicholas: 'nand', victor: 'buffer'
};

// The deck grid. Columns = the letters in the name; rows = the vowels in the name, counting a, e, i, o, u and y (Y
// counts, so Tyson is 5 x 2). The deck size (capacity) is columns x rows. The ring is the slots in reading order.
export function sylladexGrid(name) {
  const s = String(name);
  const cols = (s.match(/[a-z]/gi) || []).length;
  const rows = Math.max(1, (s.match(/[aeiouy]/gi) || []).length);
  return { cols, rows };
}

export const SYLLADEX_GRID = {
  opal: sylladexGrid('opal'),
  tyson: sylladexGrid('tyson'),
  chloe: sylladexGrid('chloe'),
  victor: sylladexGrid('victor'),
  alexis: sylladexGrid('alexis'),
  nicholas: sylladexGrid('nicholas'),
  isabela: sylladexGrid('isabela'),
  austine: sylladexGrid('austine')
};

// The deck size (the ring length): columns x rows of each character's grid.
export const SYLLADEX_CAPACITY = Object.fromEntries(
  Object.entries(SYLLADEX_GRID).map(([id, g]) => [id, g.cols * g.rows])
);

// The most cards a character holds in hands at once (the two hands).
export const HAND_SIZE = 2;

// The colours of each gate's cards and modus card: frame, shade and ink (the ink is the text and symbol colour).
export const SYLLADEX_PALETTES = {
  not: { frame: '#0f8b8d', shade: '#0a5c5e', ink: '#ffffff' },
  and: { frame: '#e0607a', shade: '#a8435a', ink: '#ffffff' },
  or: { frame: '#f0aa38', shade: '#b47a22', ink: '#ffffff' },
  nor: { frame: '#8a6cb4', shade: '#5f4a80', ink: '#ffffff' },
  xor: { frame: '#ff1f5a', shade: '#a80f3c', ink: '#ffffff' },
  xnor: { frame: '#5878c2', shade: '#3c548a', ink: '#ffffff' },
  nand: { frame: '#e6d79a', shade: '#a8995c', ink: '#3d3415' },
  buffer: { frame: '#8ea38a', shade: '#5f725c', ink: '#ffffff' }
};
