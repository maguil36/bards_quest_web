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

// The deck size (the ring length). Isabela's is 4 x 3 (she starts with 11 alchemy cards); everyone else 3 x 3.
export const SYLLADEX_CAPACITY = {
  opal: 9, alexis: 9, tyson: 9, austine: 9, nicholas: 9, chloe: 9, victor: 9, isabela: 12
};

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
