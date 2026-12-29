// Bindings: the controls table as the input sees it. Each test puts the bindings back to the table when it ends.
import { test, eq, ok } from './kit.mjs';
import { CONTROLS } from '../data/controls.js';
import {
  keysOf, padOf, pressesFor, moveFor, padPresses, rebind, rebindPad, resetBindings, isDefault, savedBindings,
  loadBindings, onBindings, codeLabel, padLabel, label, fill, isBindableCode, isBindablePad
} from '../input/bindings.js';

const bound = (fn) => { resetBindings(); try { fn(); } finally { resetBindings(); } };
const pressesOf = (c) => (c.press ? c.press : [c.id]);

test('every control gives its press on its default key and its default pad button', () => bound(() => {
  for (const c of CONTROLS) {
    for (const code of c.keys || []) {
      if (c.move) eq(JSON.stringify(moveFor(code)), JSON.stringify(c.move), `${c.id} move on ${code}`);
      else eq(pressesFor(code).join(), pressesOf(c).join(), `${c.id} on ${code}`);
    }
    if (c.pad !== undefined && !c.move) eq(padPresses(c.pad).join(), pressesOf(c).join(), `${c.id} on pad ${c.pad}`);
  }
}));
test('no two controls share a key, and no two share a pad button', () => bound(() => {
  const codes = CONTROLS.flatMap((c) => keysOf(c.id));
  eq(new Set(codes).size, codes.length, 'keys');
  const pads = CONTROLS.map((c) => padOf(c.id)).filter((p) => p !== undefined);
  eq(new Set(pads).size, pads.length, 'pad buttons');
}));
test('ShiftRight counts as ShiftLeft', () => bound(() => {
  eq(pressesFor('ShiftRight').join(), 'avenge');
  eq(pressesFor('ShiftLeft').join(), 'avenge');
}));
test('a control with no keys (sprint) cannot get one; a slot that does not exist is refused', () => bound(() => {
  eq(rebind('sprint', 0, 'KeyQ').ok, false, 'no slot');
  eq(rebind('jump', 1, 'KeyQ').ok, false, 'slot beyond the keys');
  eq(keysOf('sprint').length, 0);
}));
test('rebind moves a key; the old key then does nothing', () => bound(() => {
  const r = rebind('jump', 0, 'KeyQ');
  eq(r.ok, true); eq(r.swapped, null, 'nothing had Q');
  eq(keysOf('jump').join(), 'KeyQ');
  eq(pressesFor('KeyQ').join(), 'jump');
  eq(pressesFor('Space').length, 0, 'Space is free now');
  eq(isDefault(), false);
}));
test('rebind onto a key another control has swaps the two', () => bound(() => {
  const r = rebind('jump', 0, 'KeyF');
  eq(r.ok, true); eq(r.swapped, 'abuse');
  eq(keysOf('jump').join(), 'KeyF');
  eq(keysOf('abuse').join(), 'Space');
  eq(label('abuse'), 'Space');
}));
test('rebind refuses the fixed controls, the codes that may not be bound, and a fixed holder', () => bound(() => {
  eq(rebind('pause', 0, 'KeyQ').ok, false, 'pause is fixed');
  eq(rebind('light', 0, 'Escape').ok, false, 'Escape');
  eq(rebind('light', 0, 'Digit3').ok, false, 'digit 3 is a weapon');
  eq(rebind('light', 0, 'F5').ok, false, 'F5');
  eq(rebind('light', 0, 'ControlLeft').ok, false, 'Ctrl');
  eq(rebind('light', 0, 'CapsLock').ok, false, 'CapsLock');
  eq(rebind('light', 0, 'KeyQ').ok, true, 'a bindable key is taken');
}));
test('rebind lets the anthem key change (its pad button is fixed, not its keys)', () => bound(() => {
  eq(rebind('anthem', 0, 'KeyG').ok, true);
  eq(keysOf('anthem').join(), 'KeyG');
}));
test('rebindPad swaps, and refuses fixed controls, the anthem D-pad and the start button', () => bound(() => {
  const r = rebindPad('jump', 1);
  eq(r.ok, true); eq(r.swapped, 'abuse');
  eq(padOf('abuse'), 0);
  eq(padPresses(1).join(), 'jump');
  eq(padPresses(0).join(), 'abuse,heal');
  eq(rebindPad('anthem', 2).ok, false, 'anthem pad is fixed');
  eq(rebindPad('pause', 2).ok, false, 'pause is fixed');
  eq(rebindPad('jump', 14).ok, false, 'D-pad left is the anthem');
  eq(rebindPad('jump', 9).ok, false, 'Start');
  eq(rebindPad('jump', 6).ok, false, 'LT');
  eq(rebindPad('forward', 0).ok, false, 'move has no button');
  ok(isBindablePad(12) && !isBindablePad(10) && !isBindablePad(14), 'the bindable pad set');
}));
test('a mouse button can take a key that a key has, and the two swap', () => bound(() => {
  const r = rebind('abuse', 0, 'Mouse1');
  eq(r.swapped, 'lock', 'the middle button was the lock');
  eq(keysOf('lock').join(), 'Tab,KeyF');
  eq(label('abuse'), 'Middle click');
}));
test('reset puts back the table, and isDefault says so', () => bound(() => {
  rebind('jump', 0, 'KeyQ');
  eq(isDefault(), false);
  resetBindings();
  eq(isDefault(), true);
  eq(keysOf('jump').join(), 'Space');
}));
test('savedBindings holds only what differs from the table, as plain JSON', () => bound(() => {
  eq(JSON.stringify(savedBindings()), '{"keys":{},"pad":{}}', 'nothing changed');
  rebind('jump', 0, 'KeyQ');
  rebindPad('abuse', 3);
  const saved = JSON.parse(JSON.stringify(savedBindings()));
  eq(JSON.stringify(saved.keys), '{"jump":["KeyQ"]}', 'keys');
  eq(JSON.stringify(saved.pad), '{"heavy":1,"abuse":3}', 'pad: abuse took Y, so heavy took B');
}));
test('a saved set loads back the same', () => bound(() => {
  rebind('jump', 0, 'KeyQ');
  rebindPad('abuse', 3);
  const saved = JSON.parse(JSON.stringify(savedBindings()));
  resetBindings();
  ok(loadBindings(saved), 'kept');
  eq(keysOf('jump').join(), 'KeyQ');
  eq(padOf('abuse'), 3);
}));
test('broken saves: unknown ids, wrong slots, codes that may not be bound, and fixed controls are ignored', () => bound(() => {
  loadBindings({ keys: { nope: ['KeyQ'], jump: ['Escape', 'KeyW'], pause: ['KeyQ'], light: ['F5'] }, pad: { nope: 1, pause: 2, jump: 14 } });
  ok(isDefault(), 'every entry was ignored');
  loadBindings({ keys: { jump: 'KeyQ' } });
  ok(isDefault(), 'not a list');
  loadBindings(null);
  ok(isDefault(), 'null');
  loadBindings('garbage');
  ok(isDefault(), 'a string');
}));
test('a saved set that leaves two controls on one key is dropped whole', () => bound(() => {
  rebind('jump', 0, 'KeyQ');
  const kept = loadBindings({ keys: { jump: ['KeyW'] } });
  eq(kept, false, 'refused');
  ok(isDefault(), 'the whole set is dropped, so back to the table');
  eq(loadBindings({ pad: { jump: 1, abuse: 1 } }), false, 'two pad buttons on one control is dropped too');
  ok(isDefault());
}));
test('onBindings is called after each change, not after a refusal, and its off stops it', () => bound(() => {
  let n = 0;
  const off = onBindings(() => { n++; });
  rebind('pause', 0, 'KeyQ');
  eq(n, 0, 'refused: no call');
  rebind('jump', 0, 'KeyQ');
  eq(n, 1, 'a change calls');
  resetBindings();
  eq(n, 2, 'reset calls');
  off();
  rebind('jump', 0, 'KeyQ');
  eq(n, 2, 'off stops it');
}));
test('labels: keys, mouse buttons and the controller read as the player sees them', () => bound(() => {
  eq(label('abuse'), 'F');
  eq(label('light'), 'Left click');
  eq(label('heavy'), 'Right click');
  eq(label('lock'), 'Tab', 'the first key');
  eq(label('anthem'), 'R');
  eq(label('sprint', true), 'RT');
  eq(label('sprint'), '', 'sprint has no key');
  eq(label('forward', true), 'Stick', 'a move with no button reads Stick');
  eq(label('jump', true), 'A');
  eq(codeLabel('Mouse1'), 'Middle click');
  eq(codeLabel('Mouse3'), 'Mouse 4');
  eq(codeLabel('Digit8'), '8');
  eq(codeLabel('KeyF'), 'F');
  eq(codeLabel('ArrowUp'), 'Up');
  eq(codeLabel('Comma'), ',');
  eq(codeLabel('Space'), 'Space');
  eq(codeLabel('ShiftLeft'), 'Shift');
  eq(padLabel(12), 'D-pad up');
  eq(padLabel(11), 'Right stick click');
  eq(padLabel(10), 'Left stick click');
  eq(padLabel(0), 'A');
}));
test('fill puts the labels into a text, for the keys or the controller', () => bound(() => {
  eq(fill('Press {abuse} now'), 'Press F now');
  eq(fill('{abuse}', true), 'B');
  eq(fill('{forward} and {back}'), 'W and S');
  eq(fill('{forward}', true), 'Stick');
  eq(fill('HOLD {anthem} + 1-5'), 'HOLD R + 1-5');
  eq(fill('{nothing} here'), '{nothing} here', 'an unknown id stays');
  rebind('abuse', 0, 'KeyQ');
  eq(fill('{abuse}'), 'Q', 'a changed key shows');
}));
test('only the codes the table allows may be bound', () => {
  for (const code of ['KeyA', 'KeyZ', 'Space', 'Tab', 'Enter', 'ShiftLeft', 'ArrowUp', 'Digit8', 'Digit0', 'Numpad5', 'Backquote', 'Slash', 'Mouse0', 'Mouse4']) {
    ok(isBindableCode(code), code);
  }
  for (const code of ['Escape', 'Digit1', 'Digit7', 'F5', 'ControlLeft', 'MetaLeft', 'AltLeft', 'CapsLock', 'ShiftRight', 'Mouse5', undefined]) {
    ok(!isBindableCode(code), code);
  }
});
