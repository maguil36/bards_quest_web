// bindings.js: which button each control is bound to now, for the Black King. data/controls.js is the table; the logic
// is the shared factory (shared/bindings.js), and this file is its one instance for this game.
import { CONTROLS } from '../data/controls.js';
import { createBindings } from '../../shared/bindings.js';

const B = createBindings(CONTROLS);

export const {
  isBindableCode, isBindablePad, keysOf, padOf, pressesFor, moveFor, padPresses, rebind, rebindPad, resetBindings,
  isDefault, savedBindings, loadBindings, onBindings, codeLabel, padLabel, label, fill, slotOf, tableKey, inTable
} = B;
export default B;
