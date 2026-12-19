// index.js: the sylladex page of a character. Every character gets the binary + logic gate page (binaryPage.js), the gate
// set by map/sylladex/modi.js. It is called as page(ui, gs, char, { rerender }) and reads only gs.sylladexView and friends.
// Design: docs/game-switch-map-sylladex.md.
import { binaryPageEl } from './binaryPage.js';

export function sylladexPageFor(charId) {
  return charId ? binaryPageEl : null;
}
